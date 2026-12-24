<?php

namespace App\Console\Commands;

use Illuminate\Console\Command;
use PhpMqtt\Client\MqttClient;
use PhpMqtt\Client\ConnectionSettings;
use App\Models\Node;
use App\Models\SubvariableTemplate;
use App\Models\Lectura;
use App\Events\LecturaRecibida;
use Carbon\Carbon;
use Exception;

class SubscribeToMqttCommand extends Command
{
    /**
     * The name and signature of the console command.
     *
     * @var string
     */
    protected $signature = 'mqtt:subscribe';

    /**
     * The console command description.
     *
     * @var string
     */
    protected $description = 'Se suscribe al broker MQTT y procesa la telemetría en tiempo real según la configuración de los nodos.';

    /**
     * Execute the console command.
     */
    public function handle()
    {
        $this->info("Iniciando servicio de suscripción MQTT central...");

        $server = env('MQTT_HOST', 'broker.hivemq.com');
        $port = (int)env('MQTT_PORT', 1883);
        $clientId = 'laravel_mqtt_master_' . uniqid();

        try {
            $mqtt = new MqttClient($server, $port, $clientId);
            $settings = (new ConnectionSettings)
                ->setKeepAliveInterval(60)
                ->setConnectTimeout(10);

            $mqtt->connect($settings, true);
            $this->info("✅ Conectado exitosamente al broker {$server}:{$port}");

            $mqtt->subscribe('iot_uleam/#', function ($topic, $message) {
                $this->info("📥 Mensaje recibido en topic '{$topic}': {$message}");
                $this->processPayload($topic, $message);
            }, 0);

            $mqtt->loop(true);

        } catch (Exception $e) {
            $this->error("❌ Error en conexión MQTT: " . $e->getMessage());
            return 1;
        }

        return 0;
    }

    /**
     * Procesa y almacena las lecturas respetando la frecuencia configurada para cada nodo.
     */
    protected function processPayload($topic, $message)
    {
        $payload = json_decode($message, true);
        if (!$payload || !isset($payload['Sensor'])) {
            return;
        }

        $node = Node::where('serial_number', $payload['Sensor'])->first();
        if (!$node) {
            $this->warn("⚠️ Nodo no encontrado en BD para el serial: " . $payload['Sensor'] . ". Emitiendo sólo a WebSockets para prueba.");
            $node = new Node(['serial_number' => $payload['Sensor']]);
        }

        $detectedSubtopic = null;
        if (!empty($node->topic_data)) {
            $macroPrefix = rtrim($node->topic_data, '/');
            if (str_starts_with($topic, $macroPrefix)) {
                $suffix = substr($topic, strlen($macroPrefix));
                $cleanSuffix = trim($suffix, '/ ');
                if ($cleanSuffix !== '') {
                    $detectedSubtopic = $cleanSuffix;
                }
            }
        }
        if (!$detectedSubtopic && str_contains($topic, '/')) {
            $parts = explode('/', trim($topic, '/'));
            if (count($parts) >= 2) {
                $potentialSub = end($parts);
                if ($node->exists) {
                    $hasSub = $node->nodeSensorMetrics()
                        ->where(function($q) use ($potentialSub) {
                            $q->where('subtopic', $potentialSub)
                              ->orWhere('subtopic', '/' . $potentialSub)
                              ->orWhereRaw("TRIM(BOTH '/' FROM subtopic) = ?", [$potentialSub]);
                        })->exists();
                    if ($hasSub) {
                        $detectedSubtopic = $potentialSub;
                    }
                }
            }
        }

        $savedData = [];
        
        $subKey = $detectedSubtopic ? '_' . preg_replace('/[^a-zA-Z0-9_]/', '_', $detectedSubtopic) : '';
        $cacheKey = 'last_save_time_node_' . $node->id . $subKey;
        $now = time();
        $frequency = (int)($node->save_frequency ?? 30);
        $shouldSave = false;

        if ($node->exists && $frequency > 0) {
            $lastSaveTime = null;
            if (\Illuminate\Support\Facades\Cache::has($cacheKey)) {
                $lastSaveTime = (int)\Illuminate\Support\Facades\Cache::get($cacheKey);
            } else {
                $query = Lectura::where('node_id', $node->id);
                if ($detectedSubtopic) {
                    $matchingNsmIds = $node->nodeSensorMetrics()
                        ->where(function ($q) use ($detectedSubtopic) {
                            $q->where('subtopic', $detectedSubtopic)
                              ->orWhere('subtopic', '/' . $detectedSubtopic);
                        })
                        ->pluck('id');
                    if ($matchingNsmIds->isNotEmpty()) {
                        $query->whereIn('node_sensor_metric_id', $matchingNsmIds);
                    }
                }
                $lastLectura = $query->latest('created_at')->first();
                if ($lastLectura) {
                    $lastSaveTime = Carbon::parse($lastLectura->created_at)->timestamp;
                }
            }

            if ($lastSaveTime === null || ($now - $lastSaveTime) >= $frequency) {
                $shouldSave = true;
                \Illuminate\Support\Facades\Cache::put($cacheKey, $now, max($frequency * 10, 86400));
            } else {
                \Illuminate\Support\Facades\Cache::put($cacheKey, $lastSaveTime, max($frequency * 10, 86400));
            }
        }
        
        foreach ($payload as $key => $value) {
            if (in_array($key, ['Sensor', 'timestamp', 'dateTime'])) {
                continue;
            }

            $normKey = strtolower(trim($key));
            $nsm = null;
            if ($node->exists) {
                if ($detectedSubtopic !== null) {
                    $cleanSub = trim($detectedSubtopic, '/ ');
                    $nsm = $node->nodeSensorMetrics()
                        ->where(function ($q) use ($key, $normKey) {
                            $q->where('json_key', $key)
                              ->orWhereRaw('LOWER(json_key) = ?', [$normKey]);
                        })
                        ->where(function ($q) use ($cleanSub) {
                            $q->where('subtopic', $cleanSub)
                              ->orWhere('subtopic', '/' . $cleanSub)
                              ->orWhereRaw("TRIM(BOTH '/' FROM subtopic) = ?", [$cleanSub]);
                        })
                        ->first();
                }
                if (!$nsm) {
                    $nsm = $node->nodeSensorMetrics()->where(function ($q) use ($key, $normKey) {
                        $q->where('json_key', $key)->orWhereRaw('LOWER(json_key) = ?', [$normKey]);
                    })->first();
                }
            }
            $subvariable = SubvariableTemplate::where('clave_mqtt', $key)->first();
            
            $convertedVal = is_numeric($value) ? (float)$value : $value;

            if ($nsm && is_numeric($value)) {
                $sourceUnit = trim($nsm->source_unit ?? 'Normal');
                if (strtolower($sourceUnit) !== 'normal') {
                    $sourceMetricUnit = $nsm->metricUnit;
                    if (!$sourceMetricUnit || (strtolower($sourceMetricUnit->name) !== strtolower($sourceUnit) && strtolower($sourceMetricUnit->unit) !== strtolower($sourceUnit))) {
                        $findSource = \App\Models\MetricUnit::where('metric_id', $nsm->metric_id)
                            ->where(function ($q) use ($sourceUnit) {
                                $q->where('name', 'ILIKE', $sourceUnit)
                                  ->orWhere('name_en', 'ILIKE', $sourceUnit)
                                  ->orWhere('unit', 'ILIKE', $sourceUnit);
                            })->first();
                        if (!$findSource) {
                            $findSource = \App\Models\MetricUnit::where(function ($q) use ($sourceUnit) {
                                $q->where('name', 'ILIKE', $sourceUnit)
                                  ->orWhere('name_en', 'ILIKE', $sourceUnit)
                                  ->orWhere('unit', 'ILIKE', $sourceUnit);
                            })->first();
                        }
                        if ($findSource) $sourceMetricUnit = $findSource;
                    }

                    $targetMetricUnit = $nsm->metricUnit;
                    $convertedVal = \App\Services\UnitConverterService::convertChainedSourceToStorage(
                        (float)$value,
                        $sourceMetricUnit,
                        $targetMetricUnit
                    );
                }
            }

            if ($node->exists && $shouldSave) {
                if ($nsm) {
                    Lectura::create([
                        'node_id' => $node->id,
                        'node_sensor_metric_id' => $nsm->id,
                        'valor' => $convertedVal
                    ]);
                } elseif ($subvariable) {
                    Lectura::create([
                        'node_id' => $node->id,
                        'subvariable_id' => $subvariable->id,
                        'valor' => $convertedVal
                    ]);
                }
            }
            $savedData[$key] = $convertedVal;
            if ($detectedSubtopic) {
                $savedData["{$detectedSubtopic}/{$key}"] = $convertedVal;
                $savedData["{$detectedSubtopic}::{$key}"] = $convertedVal;
                $savedData["{$key}_{$detectedSubtopic}"] = $convertedVal;
            }
            if ($nsm) {
                $savedData["nsm_{$nsm->id}"] = $convertedVal;
                $savedData["sensor_{$nsm->sensor_id}_{$key}"] = $convertedVal;
                if (!empty($nsm->json_key)) {
                    $savedData[$nsm->json_key] = $convertedVal;
                }
            }
        }
        
        if (!empty($savedData)) {
            $dt = $payload['dateTime'] ?? now()->toDateTimeString();
            $savedData['timestamp'] = $payload['timestamp'] ?? time();
            $savedData['dateTime'] = $dt;
            $savedData['shortTime'] = Carbon::parse($dt)->format('H:i:s');
            $savedData['is_saved'] = $shouldSave;
            $savedData['isLive'] = true;
            $savedData['is_live'] = true;

            // Si se guardó en BD, invalidar caché para que las consultas de recientes muestren el dato de inmediato
            if ($shouldSave) {
                $rVer = (int)\Illuminate\Support\Facades\Cache::get('recent_ver_node_' . $node->serial_number, 1);
                $newRVer = $rVer + 1;
                \Illuminate\Support\Facades\Cache::put('recent_ver_node_' . $node->serial_number, $newRVer, 86400);
                if ($node->id) {
                    \Illuminate\Support\Facades\Cache::put('recent_ver_node_' . $node->id, $newRVer, 86400);
                }
                foreach ([50, 100, 300] as $lim) {
                    \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->serial_number . '_' . $lim . '_v' . $rVer);
                    \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->serial_number . '_' . $lim . '_v' . $newRVer);
                    if ($node->id) {
                        \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->id . '_' . $lim . '_v' . $rVer);
                        \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->id . '_' . $lim . '_v' . $newRVer);
                    }
                }
            }

            // Guardar en memoria caché para buffer en vivo
            $bufferKey = 'live_buffer_node_' . $node->serial_number;
            $currentBuffer = \Illuminate\Support\Facades\Cache::get($bufferKey, []);
            $shouldAppend = true;
            if (!empty($currentBuffer)) {
                $lastIdx = count($currentBuffer) - 1;
                if (isset($currentBuffer[$lastIdx]['dateTime']) && $currentBuffer[$lastIdx]['dateTime'] === $savedData['dateTime']) {
                    $shouldAppend = false;
                    $currentBuffer[$lastIdx] = array_merge($currentBuffer[$lastIdx], $savedData);
                }
            }
            if ($shouldAppend) {
                $currentBuffer[] = $savedData;
                if (count($currentBuffer) > 20) {
                    $currentBuffer = array_slice($currentBuffer, -20);
                }
                \Illuminate\Support\Facades\Cache::put($bufferKey, $currentBuffer, 600);
            }

            // Actualizar marca de última recepción en vivo
            \Illuminate\Support\Facades\Cache::put('node_last_seen_' . $node->id, time(), 86400);

            // Broadcast event to Frontend
            event(new LecturaRecibida($node, $savedData));
            $this->info("✅ Evento emitido para el nodo: " . $node->serial_number);
        }
    }
}
