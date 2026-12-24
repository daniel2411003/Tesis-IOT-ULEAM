<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Lectura;
use App\Models\Node;
use App\Models\SubvariableTemplate;
use Illuminate\Http\Request;
use Carbon\Carbon;
use App\Events\LecturaRecibida;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Cache;

use App\Services\UnitConverterService;

class LecturaController extends Controller
{
    /**
     * Recibe lecturas desde el script MQTT_LISTENER.py
     */
    public function store(Request $request)
    {
        // 1. Validar autorización de servicio interno (localhost, Sanctum o cabecera X-Internal-Secret)
        $internalSecret = $request->header('X-Internal-Secret') ?: $request->header('x-internal-secret');
        $expectedSecret = env('INTERNAL_API_SECRET', 'tesis_iot_internal_secret_2026');
        $clientIp = $request->ip();
        $isLocalhost = in_array($clientIp, ['127.0.0.1', '::1', 'localhost']);
        
        $isAuthorized = $isLocalhost || 
                        auth('sanctum')->check() || 
                        (!empty($internalSecret) && hash_equals($expectedSecret, $internalSecret));

        if (!$isAuthorized) {
            return response()->json(['error' => 'No autorizado para enviar lecturas de telemetría.'], 401);
        }

        // 2. Validar payload
        $payload = $request->all();
        if (!$payload || !isset($payload['Sensor'])) {
            return response()->json(['error' => 'Payload inválido, falta Sensor'], 400);
        }

        // 3. Verificar que el nodo esté previamente registrado en el sistema
        $node = Node::where('serial_number', $payload['Sensor'])->first();
        if (!$node) {
            return response()->json(['error' => "El nodo con identificador '{$payload['Sensor']}' no está registrado en el sistema."], 404);
        }

        $savedData = [];
        
        $incomingTopic = $payload['topic'] ?? ($payload['_mqtt_topic'] ?? null);
        $detectedSubtopic = null;
        if ($incomingTopic && !empty($node->topic_data)) {
            $macroPrefix = rtrim($node->topic_data, '/');
            if (str_starts_with($incomingTopic, $macroPrefix)) {
                $suffix = substr($incomingTopic, strlen($macroPrefix));
                $cleanSuffix = trim($suffix, '/ ');
                if ($cleanSuffix !== '') {
                    $detectedSubtopic = $cleanSuffix;
                }
            }
        }

        // Extraer timestamp exacto enviado en el paquete de telemetría (o fallback a hora actual)
        $storeTimestamp = null;
        if (!empty($payload['dateTime'])) {
            try {
                $storeTimestamp = \Carbon\Carbon::parse($payload['dateTime'], 'America/Guayaquil');
            } catch (\Throwable $e) {}
        }
        if (!$storeTimestamp && !empty($payload['timestamp'])) {
            try {
                $rawTs = (int)$payload['timestamp'];
                if ($rawTs > 1e11) {
                    $rawTs = (int)($rawTs / 1000);
                }
                $storeTimestamp = \Carbon\Carbon::createFromTimestamp($rawTs, 'America/Guayaquil');
            } catch (\Throwable $e) {}
        }
        if (!$storeTimestamp) {
            $storeTimestamp = \Carbon\Carbon::now('America/Guayaquil');
        }
        $effectiveTs = $storeTimestamp->timestamp;

        // Respetar estrictamente save_frequency configurado en el nodo para guardado en BD por sensor/subtopic
        $subKey = $detectedSubtopic ? '_' . preg_replace('/[^a-zA-Z0-9_]/', '_', $detectedSubtopic) : '';
        $cacheKey = 'last_save_time_node_' . $node->id . $subKey;
        $now = time();
        \Illuminate\Support\Facades\Cache::put('node_live_last_seen_' . $node->id, $now, 86400);
        $evalTime = (abs($now - $effectiveTs) <= 300) ? $effectiveTs : $now;
        $frequency = (int)($node->save_frequency ?? 30);
        $shouldSave = false;

        if ($frequency > 0) {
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
                    $lastSaveTime = \Carbon\Carbon::parse($lastLectura->created_at)->timestamp;
                }
            }

            if ($lastSaveTime === null || ($evalTime - $lastSaveTime) >= $frequency) {
                $shouldSave = true;
                \Illuminate\Support\Facades\Cache::put($cacheKey, $evalTime, max($frequency * 10, 86400));
            } else {
                \Illuminate\Support\Facades\Cache::put($cacheKey, $lastSaveTime, max($frequency * 10, 86400));
            }
        }

        foreach ($payload as $key => $value) {
            if (in_array($key, ['Sensor', 'timestamp', 'dateTime', 'is_saved', 'is_online', 'is_simulated', 'topic', '_mqtt_topic'])) {
                continue;
            }

            $nsm = null;
            if ($detectedSubtopic !== null) {
                $cleanSub = trim($detectedSubtopic, '/ ');
                $nsm = $node->nodeSensorMetrics()
                    ->where(function ($q) use ($key) {
                        $q->where('json_key', $key)
                          ->orWhere('json_key', 'LIKE', "%$key%");
                    })
                    ->where(function ($q) use ($cleanSub) {
                        $q->where('subtopic', $cleanSub)
                          ->orWhere('subtopic', '/' . $cleanSub)
                          ->orWhereRaw("TRIM(BOTH '/' FROM subtopic) = ?", [$cleanSub]);
                    })
                    ->first();
            }

            if (!$nsm && $detectedSubtopic === null) {
                $nsm = $node->nodeSensorMetrics()
                    ->where(function ($q) {
                        $q->whereNull('subtopic')->orWhere('subtopic', '');
                    })
                    ->where('json_key', $key)
                    ->first();
                if (!$nsm) {
                    $nsm = $node->nodeSensorMetrics()->where('json_key', $key)->first();
                }
                if (!$nsm) {
                    $nsm = $node->nodeSensorMetrics()->where('json_key', 'LIKE', "%$key%")->first();
                }
            }
            $subvariable = $node->subvariables()->where('clave_mqtt', $key)->first();
            
            $isStringMetric = false;
            if ($nsm && $nsm->metric) {
                $mName = strtolower(trim($nsm->metric->name ?? ''));
                if ($mName === 'string' || str_contains($mName, 'string') || $mName === 'texto' || $mName === 'cadena') {
                    $isStringMetric = true;
                }
            }

            $convertedVal = $value;
            $numericVal = 0.0;
            $textVal = null;

            if (!$isStringMetric && is_numeric($value)) {
                $inputFormula = null;
                if ($nsm) {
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
                        $convertedVal = UnitConverterService::convertChainedSourceToStorage(
                            (float)$value,
                            $sourceMetricUnit,
                            $targetMetricUnit
                        );
                    }
                } elseif ($subvariable) {
                    $inputFormula = $subvariable->input_formula;
                    $convertedVal = UnitConverterService::convertInput($inputFormula, (float)$value);
                }
                $numericVal = is_numeric($convertedVal) ? (float)$convertedVal : 0.0;
            } else {
                $convertedVal = (string)$value;
                $numericVal = 0.0;
                $textVal = (string)$value;
            }

            if ($node->exists && $shouldSave) {
                if ($nsm) {
                    $lectura = new Lectura([
                        'node_id' => $node->id,
                        'node_sensor_metric_id' => $nsm->id,
                        'valor' => $numericVal,
                        'valor_texto' => $textVal,
                    ]);
                    $lectura->created_at = $storeTimestamp;
                    $lectura->updated_at = $storeTimestamp;
                    $lectura->save();
                } elseif ($subvariable) {
                    $lectura = new Lectura([
                        'node_id' => $node->id,
                        'subvariable_id' => $subvariable->id,
                        'valor' => $numericVal,
                        'valor_texto' => $textVal,
                    ]);
                    $lectura->created_at = $storeTimestamp;
                    $lectura->updated_at = $storeTimestamp;
                    $lectura->save();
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
            }
        }
        
        if (!empty($savedData)) {
            $pktTs = $effectiveTs;
            $dateObj = $storeTimestamp;
            $savedData['timestamp'] = $pktTs;
            $savedData['dateTime'] = $payload['dateTime'] ?? $dateObj->format('Y-m-d H:i:s');
            $savedData['shortTime'] = $dateObj->format('H:i:s');
            $savedData['is_saved'] = $shouldSave;

            // 1. Guardar en BD según save_frequency (gestionado más arriba en $shouldSave)
            if ($shouldSave) {
                // Invalidar caché de lecturas recientes y de día completo para servir los datos nuevos en la próxima petición inmediatamente
                $rVer = (int)\Illuminate\Support\Facades\Cache::get('recent_ver_node_' . $node->serial_number, 1);
                $newRVer = $rVer + 1;
                \Illuminate\Support\Facades\Cache::put('recent_ver_node_' . $node->serial_number, $newRVer, 86400);
                if ($node->id) {
                    \Illuminate\Support\Facades\Cache::put('recent_ver_node_' . $node->id, $newRVer, 86400);
                }

                // Limpiar directamente las versiones recientes en caché para garantizar respuesta instantánea sin esperar 60s
                foreach ([50, 100, 300] as $lim) {
                    \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->serial_number . '_' . $lim . '_v' . $rVer);
                    \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->serial_number . '_' . $lim . '_v' . $newRVer);
                    if ($node->id) {
                        \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->id . '_' . $lim . '_v' . $rVer);
                        \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->id . '_' . $lim . '_v' . $newRVer);
                    }
                }

                $dVer = (int)\Illuminate\Support\Facades\Cache::get('day_ver_node_' . $node->serial_number, 1);
                \Illuminate\Support\Facades\Cache::put('day_ver_node_' . $node->serial_number, $dVer + 1, 86400);
                if ($node->id) {
                    \Illuminate\Support\Facades\Cache::put('day_ver_node_' . $node->id, $dVer + 1, 86400);
                }
            }

            // 2. Guardar en memoria caché para buffer en vivo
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
            
            // Actualizar marca de última recepción en vivo para el cálculo de is_online en el backend
            \Illuminate\Support\Facades\Cache::put('node_last_seen_' . $node->id, time(), 86400);
            
            // 3. Emitir evento por WebSockets de forma INMEDIATA en cada recepción de datos (ej. cada 5s si el simulador envía a ese ritmo)
            try {
                event(new LecturaRecibida($node, $savedData));
            } catch (\Throwable $e) {
                Log::warning("No se pudo transmitir evento WebSocket por Reverb (servidor offline): " . $e->getMessage());
            }
            Log::info("Lectura emitida en vivo por WebSockets para nodo: " . $node->serial_number . " (Guardado BD: " . ($shouldSave ? 'SI' : 'NO') . ")");

            // 4. Notificar al script MQTT_LISTENER.py en la terminal "Listener" si el nodo es de API REST
            if (($node->protocolo ?? 'mqtt') === 'api_rest') {
                try {
                    $fp = @fsockopen("udp://127.0.0.1", 8005, $errno, $errstr, 1);
                    if ($fp) {
                        $targetUrl = !empty($node->url_api) ? $node->url_api : "http://127.0.0.1:8000/api/lecturas";
                        
                        $formattedData = [
                            'Sensor' => $node->serial_number,
                            'timestamp' => $savedData['timestamp'] ?? time(),
                            'dateTime' => $savedData['dateTime'] ?? now()->toDateTimeString(),
                        ];

                        foreach ($savedData as $k => $v) {
                            if (in_array($k, ['timestamp', 'dateTime', 'is_saved', 'Sensor'])) continue;
                            $formattedData[$k] = $v;
                        }

                        $formattedData['region'] = $node->region ?? 'us915_0';
                        $formattedData['url_api'] = $targetUrl;

                        $msg = json_encode([
                            'nombre' => $node->nombre,
                            'Sensor' => $node->serial_number,
                            'protocolo' => 'api_rest',
                            'url_api' => $targetUrl,
                            'data' => $formattedData
                        ]);
                        @fwrite($fp, $msg);
                        @fclose($fp);
                    }
                } catch (\Throwable $e) {
                    // Ignorar si el listener UDP no está escuchando
                }
            }
        }

        return response()->json(['status' => 'success', 'message' => 'Lecturas guardadas y emitidas']);
    }

    /**
     * Retorna el listado histórico de lecturas para un nodo y variable específica.
     */
    public function index(Request $request)
    {
        $request->validate([
            'serial_number' => 'required',
            'clave_mqtt' => 'nullable|string',
            'node_sensor_metric_id' => 'nullable',
            'subtopic' => 'nullable|string',
            'filter_mode' => 'nullable|string|in:range,day,hour',
            'start_date' => 'nullable|date',
            'end_date' => 'nullable|date',
            'hour' => 'nullable|integer|min:0|max:23'
        ]);

        $node = Node::where('serial_number', $request->serial_number)->first();
        if (!$node) {
            return response()->json([]);
        }

        $claveMqtt = $request->clave_mqtt;
        $filterMode = $request->input('filter_mode', 'day'); // default 'day'

        $query = Lectura::where('node_id', $node->id);

        if ($request->filled('node_sensor_metric_id')) {
            $nsmId = $request->node_sensor_metric_id;
            if (is_string($nsmId) && str_starts_with($nsmId, 'nsm_')) {
                $nsmId = substr($nsmId, 4);
            }
            $query->where('node_sensor_metric_id', $nsmId);
        } elseif ($request->filled('subtopic')) {
            $sub = trim($request->subtopic, '/ ');
            $query->whereHas('nodeSensorMetric', function ($nsmQ) use ($sub) {
                $nsmQ->where('subtopic', $sub)
                     ->orWhere('subtopic', '/' . $sub)
                     ->orWhereRaw("TRIM(BOTH '/' FROM subtopic) = ?", [$sub]);
            });
        }

        if ($claveMqtt) {
            $query->where(function($q) use ($claveMqtt) {
                $q->whereHas('nodeSensorMetric', function ($nsmQ) use ($claveMqtt) {
                    $nsmQ->where('json_key', $claveMqtt);
                })->orWhereHas('subvariable', function ($subQ) use ($claveMqtt) {
                    $subQ->where('clave_mqtt', $claveMqtt);
                });
            });
        }

        $parseLocalCarbon = function($itemDate) {
            if (!$itemDate) return Carbon::now('America/Guayaquil');
            if ($itemDate instanceof Carbon) {
                return $itemDate->copy()->setTimezone('America/Guayaquil');
            }
            return Carbon::parse($itemDate)->setTimezone('America/Guayaquil');
        };

        // MODO: HORA ESPECÍFICA (Agrupación manual de X minutos en memoria)
        if ($filterMode === 'hour') {
            $dateStr = $request->input('start_date', Carbon::now('America/Guayaquil')->format('Y-m-d'));
            $hourInput = $request->has('hour') ? $request->input('hour') : Carbon::now('America/Guayaquil')->hour;
            $hourStr = str_pad((int) $hourInput, 2, '0', STR_PAD_LEFT);
            
            $start = Carbon::createFromFormat('Y-m-d H:i:s', "$dateStr $hourStr:00:00", 'America/Guayaquil');
            $end = $start->copy()->addHour();

            $intervalMinutes = (int) $request->input('interval', 5);

            $query->whereBetween('created_at', [$start, $end]);
            $lecturasRaw = $query->orderBy('created_at', 'asc')->get();

            // Agrupar en bloques de X minutos
            $grouped = $lecturasRaw->groupBy(function($item) use ($intervalMinutes, $parseLocalCarbon) {
                $d = $parseLocalCarbon($item->created_at);
                $min = (int) (floor($d->minute / $intervalMinutes) * $intervalMinutes);
                $d->minute = $min;
                $d->second = 0;
                return $d->format('Y-m-d H:i');
            });

            $lecturasMap = $grouped->map(function($items, $key) use ($intervalMinutes, $parseLocalCarbon) {
                $startCarbon = Carbon::createFromFormat('Y-m-d H:i', $key, 'America/Guayaquil');
                $endCarbon = $startCarbon->copy()->addMinutes($intervalMinutes)->subSecond();
                $label = $startCarbon->format('H:i:s') . ' - ' . $endCarbon->format('H:i:s');

                $minItem = $items->sortBy('valor')->first();
                $maxItem = $items->sortByDesc('valor')->first();

                $minAt = $minItem ? $parseLocalCarbon($minItem->created_at)->format('H:i:s') : null;
                $maxAt = $maxItem ? $parseLocalCarbon($maxItem->created_at)->format('H:i:s') : null;

                return [
                    'valor' => $items->avg('valor') !== null ? (float)$items->avg('valor') : null,
                    'min' => $items->min('valor') !== null ? (float)$items->min('valor') : null,
                    'min_at' => $minAt,
                    'max' => $items->max('valor') !== null ? (float)$items->max('valor') : null,
                    'max_at' => $maxAt,
                    'fecha' => $startCarbon->toIso8601String(),
                    'label' => $label
                ];
            })->values();

            return response()->json($lecturasMap);
        }

        // MODOS: RANGO (Días)
        if ($filterMode === 'range') {
            $startStr = $request->input('start_date', Carbon::now('America/Guayaquil')->subDays(7)->format('Y-m-d'));
            $endStr = $request->input('end_date', Carbon::now('America/Guayaquil')->format('Y-m-d'));
            
            $start = Carbon::createFromFormat('Y-m-d H:i:s', "$startStr 00:00:00", 'America/Guayaquil');
            $end = Carbon::createFromFormat('Y-m-d H:i:s', "$endStr 23:59:59", 'America/Guayaquil');
            
            $intervalMinutes = (int) $request->input('interval', 1440);

            $query->whereBetween('created_at', [$start, $end]);
            $lecturasRaw = $query->orderBy('created_at', 'asc')->get();

            if ($intervalMinutes === 0) {
                $lecturasMap = $lecturasRaw->map(function($item) use ($parseLocalCarbon) {
                    $d = $parseLocalCarbon($item->created_at);
                    return [
                        'valor' => is_numeric($item->valor) ? (float)$item->valor : $item->valor,
                        'fecha' => $d->toIso8601String(),
                        'label' => $d->format('d/m/Y H:i:s')
                    ];
                });
                return response()->json($lecturasMap);
            }

            $grouped = $lecturasRaw->groupBy(function($item) use ($startStr, $intervalMinutes, $parseLocalCarbon) {
                $d = $parseLocalCarbon($item->created_at);
                $startLocal = Carbon::createFromFormat('Y-m-d H:i:s', "$startStr 00:00:00", 'America/Guayaquil');
                $diffMinutes = $startLocal->diffInMinutes($d, false);
                if ($diffMinutes < 0) $diffMinutes = 0;
                $bucketIndex = (int) floor($diffMinutes / $intervalMinutes);
                $bucketStart = $startLocal->copy()->addMinutes($bucketIndex * $intervalMinutes);
                return $bucketStart->format('Y-m-d H:i');
            });

            $lecturasMap = $grouped->map(function($items, $key) use ($intervalMinutes, $parseLocalCarbon) {
                $startCarbon = Carbon::createFromFormat('Y-m-d H:i', $key, 'America/Guayaquil');

                $minItem = $items->sortBy('valor')->first();
                $maxItem = $items->sortByDesc('valor')->first();

                $minAt = $minItem ? $parseLocalCarbon($minItem->created_at)->format('H:i:s') : null;
                $maxAt = $maxItem ? $parseLocalCarbon($maxItem->created_at)->format('H:i:s') : null;

                $label = $intervalMinutes >= 1440 ? $startCarbon->format('d/m') : $startCarbon->format('d/m H:i');

                return [
                    'valor' => $items->avg('valor') !== null ? (float)$items->avg('valor') : null,
                    'min' => $items->min('valor') !== null ? (float)$items->min('valor') : null,
                    'min_at' => $minAt,
                    'max' => $items->max('valor') !== null ? (float)$items->max('valor') : null,
                    'max_at' => $maxAt,
                    'fecha' => $startCarbon->toIso8601String(),
                    'label' => $label
                ];
            })->values();

            return response()->json($lecturasMap);
        }

        // MODO: DÍA (Agrupación manual en memoria por X minutos)
        if ($filterMode === 'day') {
            $dateStr = $request->input('start_date', Carbon::now('America/Guayaquil')->format('Y-m-d'));
            $start = Carbon::createFromFormat('Y-m-d H:i:s', "$dateStr 00:00:00", 'America/Guayaquil');
            $end = Carbon::createFromFormat('Y-m-d H:i:s', "$dateStr 23:59:59", 'America/Guayaquil');
            
            $intervalMinutes = (int) $request->input('interval', 60);

            $query->whereBetween('created_at', [$start, $end]);
            $lecturasRaw = $query->orderBy('created_at', 'asc')->get();

            $grouped = $lecturasRaw->groupBy(function($item) use ($intervalMinutes, $parseLocalCarbon) {
                $d = $parseLocalCarbon($item->created_at);
                $minutesOfDay = $d->hour * 60 + $d->minute;
                $bucketMinutes = (int) (floor($minutesOfDay / $intervalMinutes) * $intervalMinutes);
                
                $h = (int) floor($bucketMinutes / 60);
                $m = $bucketMinutes % 60;
                
                $d->hour = $h;
                $d->minute = $m;
                $d->second = 0;
                
                return $d->format('Y-m-d H:i');
            });

            $lecturasMap = $grouped->map(function($items, $key) use ($intervalMinutes, $parseLocalCarbon) {
                $startCarbon = Carbon::createFromFormat('Y-m-d H:i', $key, 'America/Guayaquil');
                $endCarbon = $startCarbon->copy()->addMinutes($intervalMinutes)->subSecond();
                $label = $startCarbon->format('H:i:s') . ' - ' . $endCarbon->format('H:i:s');

                $minItem = $items->sortBy('valor')->first();
                $maxItem = $items->sortByDesc('valor')->first();

                $minAt = $minItem ? $parseLocalCarbon($minItem->created_at)->format('H:i:s') : null;
                $maxAt = $maxItem ? $parseLocalCarbon($maxItem->created_at)->format('H:i:s') : null;

                return [
                    'valor' => $items->avg('valor') !== null ? (float)$items->avg('valor') : null,
                    'min' => $items->min('valor') !== null ? (float)$items->min('valor') : null,
                    'min_at' => $minAt,
                    'max' => $items->max('valor') !== null ? (float)$items->max('valor') : null,
                    'max_at' => $maxAt,
                    'fecha' => $startCarbon->toIso8601String(),
                    'label' => $label
                ];
            })->values();

            return response()->json($lecturasMap);
        }
    }


    /**
     * Retorna la última lectura registrada de cada variable para un nodo específico.
     */
    public function latest(Request $request)
    {
        $request->validate([
            'node_id' => 'required'
        ]);

        $node = Node::with(['nodeSensorMetrics.metric', 'nodeSensorMetrics.metricUnit', 'subvariables'])->findOrFail($request->node_id);

        $serial = $node->serial_number ?: $node->id;
        $version = (int)(\Illuminate\Support\Facades\Cache::get('day_ver_node_' . $serial) ?: \Illuminate\Support\Facades\Cache::get('day_ver_node_' . $node->id, 1));
        $cacheKey = 'latest_node_' . $node->id . '_v' . $version;

        $latestReadings = \Illuminate\Support\Facades\Cache::remember($cacheKey, 60, function () use ($node) {
            $latestReadings = [];

            // 1. Nuevas Métricas Refactorizadas (node_sensor_metrics)
            foreach ($node->nodeSensorMetrics as $nsm) {
                $latest = Lectura::where('node_id', $node->id)
                    ->where('node_sensor_metric_id', $nsm->id)
                    ->orderBy('created_at', 'desc')
                    ->first();

                $outputFormula = $nsm->metricUnit ? $nsm->metricUnit->output_formula : null;
                $finalVal = ($latest && $latest->valor !== null)
                    ? UnitConverterService::convertOutput($outputFormula, $latest->valor)
                    : null;

                $latestReadings[] = [
                    'node_sensor_metric_id' => $nsm->id,
                    'clave_mqtt' => $nsm->json_key,
                    'nombre' => $nsm->metric ? $nsm->metric->name : 'Métrica',
                    'unidad' => $nsm->metricUnit ? $nsm->metricUnit->unit : ($nsm->metric ? $nsm->metric->unit : ''),
                    'icono' => $nsm->metric ? $nsm->metric->symbol_image : null,
                    'valor' => $finalVal !== null ? (float)$finalVal : null,
                    'fecha' => $latest ? $latest->created_at->toIso8601String() : null
                ];
            }

            // 2. Subvariables Legacy (si existen)
            foreach ($node->subvariables as $sub) {
                if (collect($latestReadings)->contains('clave_mqtt', $sub->clave_mqtt)) {
                    continue;
                }

                $latest = Lectura::where('node_id', $node->id)
                    ->where('subvariable_id', $sub->id)
                    ->orderBy('created_at', 'desc')
                    ->first();

                $outputFormula = $sub->output_formula ?? null;
                $finalVal = ($latest && $latest->valor !== null)
                    ? UnitConverterService::convertOutput($outputFormula, $latest->valor)
                    : null;

                $latestReadings[] = [
                    'subvariable_id' => $sub->id,
                    'clave_mqtt' => $sub->clave_mqtt,
                    'nombre' => $sub->nombre,
                    'unidad' => $sub->unidad,
                    'icono' => $sub->icono,
                    'valor' => $finalVal !== null ? (float)$finalVal : null,
                    'fecha' => $latest ? $latest->created_at->toIso8601String() : null
                ];
            }

            return $latestReadings;
        });

        return response()->json($latestReadings);
    }

    /**
     * Retorna las últimas N lecturas crudas fusionadas para poblar gráficos en vivo.
     */
    public function recent(Request $request)
    {
        $request->validate([
            'serial_number' => 'required'
        ]);

        $query = Node::where('serial_number', $request->serial_number);
        if (is_numeric($request->serial_number)) {
            $query->orWhere('id', (int)$request->serial_number);
        }
        $node = $query->first();
        if (!$node) {
            return response()->json([]);
        }

        // Si se solicita el buffer en vivo en tiempo real (reloj activo)
        if ($request->boolean('live') || $request->input('live') == '1') {
            $liveBuf = \Illuminate\Support\Facades\Cache::get('live_buffer_node_' . $node->serial_number, []);
            if (!empty($liveBuf)) {
                // Filtrar elementos para asegurar que pertenezcan a la ventana del buffer activo (máx 15 min / 900s)
                $now = time();
                $liveBuf = array_values(array_filter($liveBuf, function ($item) use ($now) {
                    $ts = isset($item['timestamp']) ? (int)$item['timestamp'] : null;
                    if (!$ts && isset($item['created_at'])) {
                        $ts = strtotime($item['created_at']);
                    }
                    if (!$ts && isset($item['dateTime'])) {
                        try {
                            $ts = \Carbon\Carbon::parse($item['dateTime'], 'America/Guayaquil')->timestamp;
                        } catch (\Throwable $e) {
                            $ts = strtotime(str_replace('/', '-', $item['dateTime']));
                        }
                    }
                    if ($ts && abs($now - $ts) > 86400) {
                        return true;
                    }
                    return $ts ? ($now - $ts <= 900) : true;
                }));
            }
            return response()->json($liveBuf);
        }

        $limit = (int)$request->input('limit', 100);
        if ($limit < 10) $limit = 50;
        if ($limit > 300) $limit = 300;
        $version = (int)\Illuminate\Support\Facades\Cache::get('recent_ver_node_' . $node->serial_number, 1);
        $cacheKey = 'recent_node_' . $node->serial_number . '_' . $limit . '_v' . $version;

        $result = \Illuminate\Support\Facades\Cache::remember($cacheKey, 60, function () use ($node, $limit, $request) {
            $nsms = $node->nodeSensorMetrics;
            $subvariables = $node->subvariables;
            
            $merged = [];

            // Obtener lecturas asociadas a este nodo (directas y por métricas/subvariables)
            $allLecturas = Lectura::where('node_id', $node->id)
                ->with(['nodeSensorMetric', 'subvariable'])
                ->orderBy('created_at', 'desc')
                ->limit(max(600, $limit * 10))
                ->get();

            foreach ($allLecturas as $l) {
                $date = Carbon::parse($l->created_at)->setTimezone('America/Guayaquil');
                $ts = $date->timestamp;

                // Consolidar lecturas que pertenezcan a la misma transmisión del nodo (margen de hasta 2 segundos)
                $matchedKey = null;
                foreach ($merged as $k => $row) {
                    if (abs($row['timestamp'] - $ts) <= 2) {
                        $matchedKey = $k;
                        break;
                    }
                }

                if (!$matchedKey) {
                    $key = $date->format('Y-m-d H:i:s');
                    $timeFormatted = $date->format('H:i:s');
                    $dateFormatted = $date->format('d/m/Y, H:i:s');
                    
                    $merged[$key] = [
                        'id'        => $l->id,
                        'timestamp' => $ts,
                        'dateTime'  => $dateFormatted,
                        'shortTime' => $timeFormatted,
                        'created_at' => $l->created_at
                    ];
                    $matchedKey = $key;
                } else {
                    if ($l->id > $merged[$matchedKey]['id']) {
                        $merged[$matchedKey]['id'] = $l->id;
                        $merged[$matchedKey]['created_at'] = $l->created_at;
                    }
                }

                $metricKey = null;
                $nsmSubtopic = null;
                $nsmId = null;
                $sensorId = null;
                $matchedNsm = null;

                if ($l->nodeSensorMetric) {
                    $matchedNsm = $l->nodeSensorMetric;
                } elseif ($l->node_sensor_metric_id) {
                    $matchedNsm = $nsms->firstWhere('id', $l->node_sensor_metric_id);
                    if (!$matchedNsm) {
                        $matchedNsm = \App\Models\NodeSensorMetric::find($l->node_sensor_metric_id);
                    }
                }

                if ($matchedNsm) {
                    $metricKey = $matchedNsm->json_key;
                    $nsmSubtopic = $matchedNsm->subtopic ? trim($matchedNsm->subtopic, '/ ') : null;
                    $nsmId = $matchedNsm->id;
                    $sensorId = $matchedNsm->sensor_id;
                } elseif ($l->subvariable) {
                    $metricKey = $l->subvariable->clave_mqtt;
                } elseif ($l->subvariable_id) {
                    $subObj = $subvariables->firstWhere('id', $l->subvariable_id);
                    if ($subObj) {
                        $metricKey = $subObj->clave_mqtt;
                    } else {
                        $subDb = \App\Models\SubvariableTemplate::find($l->subvariable_id);
                        if ($subDb) $metricKey = $subDb->clave_mqtt;
                    }
                } else {
                    $firstNsm = $nsms->first();
                    if ($firstNsm) {
                        $metricKey = $firstNsm->json_key;
                    }
                }

                if ($metricKey) {
                    if (!isset($merged[$matchedKey][$metricKey])) {
                        $merged[$matchedKey][$metricKey] = $l->valor;
                    }
                    if ($nsmSubtopic) {
                        $merged[$matchedKey]["{$nsmSubtopic}/{$metricKey}"] = $l->valor;
                        $merged[$matchedKey]["{$nsmSubtopic}::{$metricKey}"] = $l->valor;
                        $merged[$matchedKey]["{$metricKey}_{$nsmSubtopic}"] = $l->valor;
                    }
                    if ($nsmId) {
                        $merged[$matchedKey]["nsm_{$nsmId}"] = $l->valor;
                        $merged[$matchedKey]["nsm_{$nsmId}_{$metricKey}"] = $l->valor;
                    }
                    if ($sensorId) {
                        $merged[$matchedKey]["sensor_{$sensorId}_{$metricKey}"] = $l->valor;
                    }
                }
            }

            // Llenar claves faltantes con null
            foreach ($merged as $key => &$row) {
                foreach ($nsms as $nsm) {
                    if (!array_key_exists($nsm->json_key, $row)) {
                        $row[$nsm->json_key] = null;
                    }
                }
                foreach ($subvariables as $sub) {
                    if (!array_key_exists($sub->clave_mqtt, $row)) {
                        $row[$sub->clave_mqtt] = null;
                    }
                }
            }
            
            $res = array_values($merged);
            
            usort($res, function($a, $b) use ($merged) {
                $keyA = array_search($a, $merged);
                $keyB = array_search($b, $merged);
                return strcmp($keyA, $keyB);
            });

            if (count($res) > $limit) {
                $res = array_slice($res, -$limit);
            }

            return $res;
        });

        return response()->json($result)->header('Cache-Control', 'no-cache, no-store, must-revalidate');
    }

    /**
     * Retorna historial reciente y unificado para combinaciones específicas de nodos y variables (Dashboard Avanzado).
     */
    public function liveHistory(Request $request)
    {
        $request->validate([
            'selections' => 'required|array',
            'selections.*.serial_number' => 'required|string',
            'selections.*.clave_mqtt' => 'required|string',
            'fecha' => 'nullable|string',
        ]);

        $limit = $request->filled('fecha') ? 3000 : 50; // Todas las lecturas del día seleccionado o últimas 50
        $merged = [];
        $fecha = $request->input('fecha');

        foreach ($request->selections as $sel) {
            $node = Node::where('serial_number', $sel['serial_number'])->first();
            if (!$node) continue;

            $nsm = $node->nodeSensorMetrics()->where('json_key', $sel['clave_mqtt'])->first();
            $sub = $node->subvariables()->where('clave_mqtt', $sel['clave_mqtt'])->first();

            if (!$nsm && !$sub) continue;

            $query = Lectura::where('node_id', $node->id);

            if ($nsm) {
                $query->where('node_sensor_metric_id', $nsm->id);
            } else {
                $query->where('subvariable_id', $sub->id);
            }

            if ($fecha) {
                $query->whereDate('created_at', $fecha);
            }

            $lecturas = $query->orderBy('created_at', 'desc')
                ->limit($limit)
                ->get();

            // La clave única en la gráfica será serial_number + "_" + clave_mqtt
            $dataKey = $sel['serial_number'] . '_' . $sel['clave_mqtt'];

            foreach ($lecturas as $l) {
                $date = Carbon::parse($l->created_at)->setTimezone('America/Guayaquil');
                $timeKey = $date->format('Y-m-d H:i:s');
                if (!isset($merged[$timeKey])) {
                    $merged[$timeKey] = [
                        'time' => $date->format('H:i:s'), 
                        'fullDateTime' => $date->format('d/m/Y H:i:s'),
                        'sortTime' => $date->timestamp
                    ];
                }
                $merged[$timeKey][$dataKey] = floatval($l->valor);
            }
        }

        $rawResult = array_values($merged);
        
        // Ordenar cronológicamente ascendente
        usort($rawResult, function($a, $b) {
            return $a['sortTime'] <=> $b['sortTime'];
        });

        // Fusionar lecturas que ocurran dentro de un intervalo menor a 10 segundos (respetando la frecuencia de guardado del sensor)
        $result = [];
        foreach ($rawResult as $row) {
            if (empty($result)) {
                $result[] = $row;
            } else {
                $lastIdx = count($result) - 1;
                $prevSortTime = $result[$lastIdx]['sortTime'];
                if (($row['sortTime'] - $prevSortTime) >= 10) {
                    $result[] = $row;
                } else {
                    // Combinar métricas de la misma ráfaga en una sola marca de tiempo
                    foreach ($row as $k => $v) {
                        if ($k !== 'time' && $k !== 'fullDateTime' && $k !== 'sortTime') {
                            $result[$lastIdx][$k] = $v;
                        }
                    }
                }
            }
        }

        if (count($result) > $limit) {
            $result = array_slice($result, -$limit);
        }

        return response()->json($result);
    }

    /**
     * Purga o vacía registros de lecturas de telemetría (todas las lecturas del sistema o por nodo/rango).
     */
    public function purgeLecturas(Request $request)
    {
        $purgeType = $request->input('purge_type', 'node'); // 'all_nodes', 'node_all', 'node_range'
        $nodeId = $request->input('node_id');
        $fromDate = $request->input('from_date');
        $toDate = $request->input('to_date');

        if ($purgeType === 'all_nodes') {
            $user = $request->user();
            if ($user && !$user->relationLoaded('role')) {
                $user->load('role');
            }
            $isSuper = $user && (($user->role_id === 1) || ($user->role && $user->role->name === 'Superusuario'));
            if (!$isSuper) {
                return response()->json([
                    'success' => false,
                    'message' => 'Acceso denegado. Se requieren permisos de Superusuario para vaciar (TRUNCATE) el sistema.'
                ], 403);
            }

            $driver = DB::getDriverName();
            if ($driver === 'pgsql') {
                // En PostgreSQL: Vaciar de raíz lecturas, nodos y todas sus tablas hijas dependientes en cascada reiniciando secuencias
                DB::statement('TRUNCATE TABLE lecturas, nodes RESTART IDENTITY CASCADE;');
            } elseif ($driver === 'mysql') {
                DB::statement('SET FOREIGN_KEY_CHECKS = 0;');
                if (Schema::hasTable('lecturas')) DB::table('lecturas')->truncate();
                if (Schema::hasTable('node_alerts')) DB::table('node_alerts')->truncate();
                if (Schema::hasTable('node_sensor_metric')) DB::table('node_sensor_metric')->truncate();
                if (Schema::hasTable('node_subvariable_template')) DB::table('node_subvariable_template')->truncate();
                if (Schema::hasTable('nodes')) DB::table('nodes')->truncate();
                DB::statement('SET FOREIGN_KEY_CHECKS = 1;');
            } else {
                if (Schema::hasTable('lecturas')) DB::table('lecturas')->delete();
                if (Schema::hasTable('node_alerts')) DB::table('node_alerts')->delete();
                if (Schema::hasTable('node_sensor_metric')) DB::table('node_sensor_metric')->delete();
                if (Schema::hasTable('node_subvariable_template')) DB::table('node_subvariable_template')->delete();
                if (Schema::hasTable('nodes')) DB::table('nodes')->delete();
            }

            // Limpiar caché completa de telemetría y buffers de nodos
            Cache::flush();

            return response()->json([
                'success' => true,
                'message' => 'Todos los nodos, lecturas y tablas relacionadas han sido eliminados de forma permanente (TRUNCATE CASCADE completado).'
            ]);
        }

        if (!$nodeId) {
            return response()->json(['error' => 'Se requiere el ID del nodo para purgar sus lecturas.'], 422);
        }

        $node = Node::find($nodeId);
        if (!$node) {
            return response()->json(['error' => 'Nodo no encontrado.'], 404);
        }

        $nsmIds = $node->nodeSensorMetrics()->pluck('id')->toArray();
        $subIds = $node->subvariables()->pluck('subvariable_templates.id')->toArray();

        $query = \Illuminate\Support\Facades\DB::table('lecturas')->where(function($q) use ($node, $nsmIds, $subIds) {
            $q->where('node_id', $node->id);
            if (!empty($nsmIds)) {
                $q->orWhereIn('node_sensor_metric_id', $nsmIds);
            }
            if (!empty($subIds)) {
                $q->orWhereIn('subvariable_id', $subIds);
            }
        });

        if ($purgeType === 'node_range') {
            if ($fromDate && $toDate) {
                $query->whereBetween('created_at', [
                    Carbon::parse($fromDate)->startOfDay(),
                    Carbon::parse($toDate)->endOfDay()
                ]);
            } elseif ($fromDate) {
                $query->where('created_at', '>=', Carbon::parse($fromDate)->startOfDay());
            } elseif ($toDate) {
                $query->where('created_at', '<=', Carbon::parse($toDate)->endOfDay());
            }
        }

        $deletedCount = $query->delete();

        // Limpiar caché de buffer en vivo y versiones para este nodo
        \Illuminate\Support\Facades\Cache::forget('live_buffer_node_' . $node->serial_number);
        \Illuminate\Support\Facades\Cache::forget('live_buffer_node_' . $node->id);
        \Illuminate\Support\Facades\Cache::forget('node_last_seen_' . $node->id);

        $rVer = (int)\Illuminate\Support\Facades\Cache::get('recent_ver_node_' . $node->serial_number, 1);
        \Illuminate\Support\Facades\Cache::put('recent_ver_node_' . $node->serial_number, $rVer + 1, 86400);
        $dVer = (int)\Illuminate\Support\Facades\Cache::get('day_ver_node_' . $node->serial_number, 1);
        \Illuminate\Support\Facades\Cache::put('day_ver_node_' . $node->serial_number, $dVer + 1, 86400);

        if (is_numeric($node->id)) {
            $rVerId = (int)\Illuminate\Support\Facades\Cache::get('recent_ver_node_' . $node->id, 1);
            \Illuminate\Support\Facades\Cache::put('recent_ver_node_' . $node->id, $rVerId + 1, 86400);
            $dVerId = (int)\Illuminate\Support\Facades\Cache::get('day_ver_node_' . $node->id, 1);
            \Illuminate\Support\Facades\Cache::put('day_ver_node_' . $node->id, $dVerId + 1, 86400);
        }

        for ($v = max(1, $rVer - 5); $v <= $rVer + 5; $v++) {
            \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->serial_number . '_50_v' . $v);
            \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->serial_number . '_100_v' . $v);
            \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->serial_number . '_300_v' . $v);
            if (is_numeric($node->id)) {
                \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->id . '_50_v' . $v);
                \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->id . '_100_v' . $v);
                \Illuminate\Support\Facades\Cache::forget('recent_node_' . $node->id . '_300_v' . $v);
            }
        }

        return response()->json([
            'success' => true,
            'deleted_count' => $deletedCount,
            'message' => "Se han eliminado correctamente {$deletedCount} registros de lecturas."
        ]);
    }

    /**
     * Retorna la serie de 24 horas (00:00 a 23:55) agrupada en bloques de 5 minutos.
     * Para cada bloque de 5 minutos, toma la última lectura registrada de la BD.
     * Si no hay lectura en ese bloque de 5 minutos, sitúa el valor en 0 y hasData en false.
     */
    public function diaCompleto(Request $request)
    {
        $request->validate([
            'serial_number' => 'required',
            'date' => 'nullable|date_format:Y-m-d',
            'clave_mqtt' => 'nullable|string'
        ]);

        $query = Node::where('serial_number', $request->serial_number);
        if (is_numeric($request->serial_number)) {
            $query->orWhere('id', (int)$request->serial_number);
        }
        $node = $query->first();
        if (!$node) {
            return response()->json([]);
        }

        if ($request->filled('date')) {
            $dateStr = $request->input('date');
        } else {
            $lastLectura = Lectura::where('node_id', $node->id)->latest('created_at')->first();
            $dateStr = $lastLectura
                ? Carbon::parse($lastLectura->created_at)->setTimezone('America/Guayaquil')->format('Y-m-d')
                : Carbon::now('America/Guayaquil')->format('Y-m-d');
        }
        $startDay = Carbon::createFromFormat('Y-m-d H:i:s', "$dateStr 00:00:00", 'America/Guayaquil');
        $endDay = Carbon::createFromFormat('Y-m-d H:i:s', "$dateStr 23:59:59", 'America/Guayaquil');

        $nsms = $node->nodeSensorMetrics()->with(['metric', 'metricUnit'])->get();
        $subvariables = $node->subvariables;
        $targetClave = $request->clave_mqtt;

        $version = (int)\Illuminate\Support\Facades\Cache::get('day_ver_node_' . $node->serial_number, 1);
        $cacheKey = 'day_node_' . $node->serial_number . '_' . $dateStr . '_v' . $version . ($targetClave ? '_' . $targetClave : '');

        $points = \Illuminate\Support\Facades\Cache::remember($cacheKey, 120, function () use ($node, $startDay, $endDay, $nsms, $subvariables, $targetClave) {
            // Query lecturas del día
            $lecturasQuery = Lectura::where('node_id', $node->id)
                ->with(['nodeSensorMetric', 'subvariable'])
                ->whereBetween('created_at', [$startDay, $endDay])
                ->orderBy('created_at', 'asc');

            if ($targetClave) {
                $lecturasQuery->where(function($q) use ($targetClave) {
                    $q->whereHas('nodeSensorMetric', function ($nsmQ) use ($targetClave) {
                        $nsmQ->where('json_key', $targetClave);
                    })->orWhereHas('subvariable', function ($subQ) use ($targetClave) {
                        $subQ->where('clave_mqtt', $targetClave);
                    });
                });
            }

            $allLecturas = $lecturasQuery->get();

            // Agrupar lecturas por bloque de 5 minutos: 00:00, 00:05, ..., 23:55
            // bucketIndex = floor((hour * 60 + minute) / 5) -> 0 .. 287
            $buckets = [];
            foreach ($allLecturas as $l) {
                $date = Carbon::parse($l->created_at)->setTimezone('America/Guayaquil');
                $minuteOfDay = $date->hour * 60 + $date->minute;
                $bucketIndex = (int) floor($minuteOfDay / 5);

                $metricKey = null;
                $nsmSubtopic = null;
                $nsmId = null;
                $sensorId = null;
                if ($l->nodeSensorMetric) {
                    $metricKey = $l->nodeSensorMetric->json_key;
                    $nsmSubtopic = $l->nodeSensorMetric->subtopic ? trim($l->nodeSensorMetric->subtopic, '/ ') : null;
                    $nsmId = $l->nodeSensorMetric->id;
                    $sensorId = $l->nodeSensorMetric->sensor_id;
                } elseif ($l->subvariable) {
                    $metricKey = $l->subvariable->clave_mqtt;
                } elseif ($l->node_sensor_metric_id) {
                    $nsmObj = $nsms->firstWhere('id', $l->node_sensor_metric_id);
                    if ($nsmObj) {
                        $metricKey = $nsmObj->json_key;
                        $nsmSubtopic = $nsmObj->subtopic ? trim($nsmObj->subtopic, '/ ') : null;
                        $nsmId = $nsmObj->id;
                        $sensorId = $nsmObj->sensor_id;
                    }
                } elseif ($l->subvariable_id) {
                    $subObj = $subvariables->firstWhere('id', $l->subvariable_id);
                    if ($subObj) $metricKey = $subObj->clave_mqtt;
                }

                if ($metricKey) {
                    // Al estar ordenado por created_at ASC, sobrescribir asegura que se guarde la ÚLTIMA lectura del bloque
                    $dataItem = [
                        'valor' => is_numeric($l->valor) ? (float)$l->valor : $l->valor,
                        'realTime' => $date->format('H:i:s'),
                        'dateTime' => $date->format('d/m/Y, H:i:s'),
                        'timestamp' => $date->timestamp
                    ];
                    $buckets[$bucketIndex][$metricKey] = $dataItem;
                    if ($nsmSubtopic) {
                        $buckets[$bucketIndex]["{$nsmSubtopic}/{$metricKey}"] = $dataItem;
                        $buckets[$bucketIndex]["{$nsmSubtopic}::{$metricKey}"] = $dataItem;
                        $buckets[$bucketIndex]["{$metricKey}_{$nsmSubtopic}"] = $dataItem;
                    }
                    if ($nsmId) {
                        $buckets[$bucketIndex]["nsm_{$nsmId}"] = $dataItem;
                        $buckets[$bucketIndex]["nsm_{$nsmId}_{$metricKey}"] = $dataItem;
                    }
                    if ($sensorId) {
                        $buckets[$bucketIndex]["sensor_{$sensorId}_{$metricKey}"] = $dataItem;
                    }
                }
            }

            // Construir los 288 puntos fijos de 5 minutos
            $pts = [];
            for ($i = 0; $i < 288; $i++) {
                $totalMinutes = $i * 5;
                $h = (int) floor($totalMinutes / 60);
                $m = $totalMinutes % 60;
                $timeSlot = sprintf('%02d:%02d', $h, $m);
                $hourMark = sprintf('%02d:00', $h);
                $isHourTick = ($m === 0);

                $point = [
                    'time' => $timeSlot,
                    'hourMark' => $hourMark,
                    'isHourTick' => $isHourTick,
                    'slotIndex' => $i
                ];

                $bucketData = $buckets[$i] ?? [];

                $hasAnyMetricData = false;
                $primaryRealTime = null;
                $primaryDateTime = null;

                foreach ($nsms as $nsm) {
                    $k = $nsm->json_key;
                    $nsmSub = $nsm->subtopic ? trim($nsm->subtopic, '/ ') : null;
                    $candidateKeys = [];
                    if ($nsmSub) {
                        $candidateKeys[] = "{$nsmSub}/{$k}";
                        $candidateKeys[] = "{$nsmSub}::{$k}";
                        $candidateKeys[] = "{$k}_{$nsmSub}";
                    }
                    if ($nsm->id) {
                        $candidateKeys[] = "nsm_{$nsm->id}";
                        $candidateKeys[] = "nsm_{$nsm->id}_{$k}";
                    }
                    if (!$nsmSub) {
                        $candidateKeys[] = $k;
                    }

                    $foundData = null;
                    foreach ($candidateKeys as $ck) {
                        if (isset($bucketData[$ck])) {
                            $foundData = $bucketData[$ck];
                            break;
                        }
                    }
                    if (!$foundData && isset($bucketData[$k])) {
                        $foundData = $bucketData[$k];
                    }

                    if ($foundData) {
                        $point[$k] = $foundData['valor'];
                        $point["{$k}_hasData"] = true;
                        $point["{$k}_realTime"] = $foundData['realTime'];
                        $point["{$k}_dateTime"] = $foundData['dateTime'];
                        if ($nsmSub) {
                            $point["{$nsmSub}/{$k}"] = $foundData['valor'];
                            $point["{$nsmSub}::{$k}"] = $foundData['valor'];
                            $point["{$k}_{$nsmSub}"] = $foundData['valor'];
                            $point["{$nsmSub}/{$k}_hasData"] = true;
                            $point["{$nsmSub}/{$k}_realTime"] = $foundData['realTime'];
                            $point["{$nsmSub}/{$k}_dateTime"] = $foundData['dateTime'];
                            $point["{$nsmSub}::{$k}_realTime"] = $foundData['realTime'];
                            $point["{$nsmSub}::{$k}_dateTime"] = $foundData['dateTime'];
                        }
                        if ($nsm->id) {
                            $point["nsm_{$nsm->id}"] = $foundData['valor'];
                            $point["nsm_{$nsm->id}_hasData"] = true;
                            $point["nsm_{$nsm->id}_realTime"] = $foundData['realTime'];
                            $point["nsm_{$nsm->id}_dateTime"] = $foundData['dateTime'];
                        }
                        $hasAnyMetricData = true;
                        $primaryRealTime = $foundData['realTime'];
                        $primaryDateTime = $foundData['dateTime'];
                    } else {
                        $point[$k] = 0;
                        $point["{$k}_hasData"] = false;
                        $point["{$k}_realTime"] = null;
                        $point["{$k}_dateTime"] = null;
                        if ($nsmSub) {
                            $point["{$nsmSub}/{$k}"] = 0;
                            $point["{$nsmSub}/{$k}_hasData"] = false;
                            $point["{$nsmSub}/{$k}_realTime"] = null;
                            $point["{$nsmSub}/{$k}_dateTime"] = null;
                            $point["{$nsmSub}::{$k}_realTime"] = null;
                            $point["{$nsmSub}::{$k}_dateTime"] = null;
                        }
                        if ($nsm->id) {
                            $point["nsm_{$nsm->id}"] = 0;
                            $point["nsm_{$nsm->id}_hasData"] = false;
                            $point["nsm_{$nsm->id}_realTime"] = null;
                            $point["nsm_{$nsm->id}_dateTime"] = null;
                        }
                    }
                }

                foreach ($subvariables as $sub) {
                    $k = $sub->clave_mqtt;
                    if (isset($bucketData[$k])) {
                        $point[$k] = $bucketData[$k]['valor'];
                        $point["{$k}_hasData"] = true;
                        $point["{$k}_realTime"] = $bucketData[$k]['realTime'];
                        $point["{$k}_dateTime"] = $bucketData[$k]['dateTime'];
                        $hasAnyMetricData = true;
                        if (!$primaryRealTime) $primaryRealTime = $bucketData[$k]['realTime'];
                        if (!$primaryDateTime) $primaryDateTime = $bucketData[$k]['dateTime'];
                    } else {
                        $point[$k] = 0;
                        $point["{$k}_hasData"] = false;
                        $point["{$k}_realTime"] = null;
                        $point["{$k}_dateTime"] = null;
                    }
                }

                $point['hasData'] = $hasAnyMetricData;
                $point['realTime'] = $primaryRealTime;
                $point['dateTime'] = $primaryDateTime;

                $pts[] = $point;
            }

            return $pts;
        });

        return response()->json($points);
    }
}
