<?php

namespace App\Services;

use App\Models\Node;
use App\Models\Lectura;
use App\Models\MetricUnit;
use App\Events\LecturaRecibida;
use Illuminate\Support\Facades\Http;
use Illuminate\Support\Facades\Log;
use Illuminate\Support\Facades\Cache;
use Carbon\Carbon;
use Throwable;

class ExternalApiIngestionService
{
    /**
     * Consulta la API REST configurada en el nodo (ej. rt.ambientweather.net)
     * e ingesta la telemetría realizando la conversión de unidades según source_unit.
     *
     * @param Node $node
     * @return array
     */
    public static function pollNode(Node $node): array
    {
        if (($node->protocolo ?? 'mqtt') !== 'api_rest' || empty($node->url_api)) {
            return [
                'status' => 'skipped',
                'message' => "El nodo {$node->serial_number} no está configurado como API REST o no tiene URL API."
            ];
        }

        try {
            $url = $node->url_api;
            $queryParams = [];
            $headers = [];

            $urlLower = strtolower($url);
            $isWeatherLink = str_contains($urlLower, 'weatherlink.com');
            $isAmbientWeather = str_contains($urlLower, 'ambientweather.net');

            if ($isWeatherLink) {
                // WeatherLink API Secret se almacena en application_key o api_key
                $apiSecret = $node->application_key ?: $node->api_key;

                // Extraer api-key de la URL si no viene explícita en el modelo
                $effectiveApiKey = $node->api_key;
                if (preg_match('/[?&]api-key=([^&]+)/i', $url, $mKey)) {
                    $effectiveApiKey = $mKey[1];
                }

                if (!empty($apiSecret)) {
                    // Modern WeatherLink auth: Header X-Api-Secret
                    $headers['X-Api-Secret'] = $apiSecret;

                    // Legacy WeatherLink auth: Timestamp t y firma HMAC-SHA256
                    $t = time();
                    $queryParams['t'] = $t;

                    if (preg_match('/\/v2\/current\/(\d+)/i', $url, $mStation) && !empty($effectiveApiKey)) {
                        $stationId = $mStation[1];
                        $messageToHash = "api-key{$effectiveApiKey}station-id{$stationId}t{$t}";
                        $queryParams['api-signature'] = hash_hmac('sha256', $messageToHash, $apiSecret);
                    }
                }

                if (!empty($effectiveApiKey) && !str_contains($url, 'api-key=')) {
                    $queryParams['api-key'] = $effectiveApiKey;
                }
            } elseif ($isAmbientWeather) {
                if (!empty($node->api_key) && !str_contains($url, 'apiKey=')) {
                    $queryParams['apiKey'] = $node->api_key;
                }
                if (!empty($node->application_key) && !str_contains($url, 'applicationKey=')) {
                    $queryParams['applicationKey'] = $node->application_key;
                }
            } else {
                // API REST Genérica: solo pasar queryParams si se definieron y no están en la URL
                if (!empty($node->api_key) && !str_contains($url, 'apiKey=') && !str_contains($url, 'api-key=')) {
                    $queryParams['apiKey'] = $node->api_key;
                }
                if (!empty($node->application_key) && !str_contains($url, 'applicationKey=') && !str_contains($url, 'secret=')) {
                    $queryParams['applicationKey'] = $node->application_key;
                }
            }

            $response = Http::withHeaders($headers)->timeout(10)->get($url, $queryParams);

            if (!$response->successful()) {
                Log::warning("API REST Polling falló para nodo {$node->serial_number}: HTTP {$response->status()} - {$response->body()}");
                return [
                    'status' => 'error',
                    'message' => "Error de respuesta de la API externa: HTTP {$response->status()}"
                ];
            }

            $jsonData = $response->json();
            if (empty($jsonData)) {
                return ['status' => 'empty', 'message' => 'Respuesta JSON vacía de la API externa'];
            }

            // Normalización universal del objeto JSON retornado
            $readingsMap = [];

            // 1. Estructura Davis WeatherLink (sensors -> data -> [ { temp: ..., hum: ... } ])
            if (is_array($jsonData) && isset($jsonData['sensors']) && is_array($jsonData['sensors'])) {
                foreach ($jsonData['sensors'] as $sensor) {
                    if (isset($sensor['data']) && is_array($sensor['data'])) {
                        foreach ($sensor['data'] as $reading) {
                            if (is_array($reading)) {
                                $readingsMap = array_merge($readingsMap, $reading);
                            }
                        }
                    }
                }
            }
            // 2. Estructura Ambient Weather (array con [0]['lastData'])
            elseif (is_array($jsonData) && isset($jsonData[0]) && is_array($jsonData[0])) {
                $firstDevice = $jsonData[0];
                $readingsMap = $firstDevice['lastData'] ?? $firstDevice;
            }
            // 3. Objeto con 'lastData' o 'data' directo
            elseif (is_array($jsonData) && (isset($jsonData['lastData']) || isset($jsonData['data']))) {
                $sub = $jsonData['lastData'] ?? $jsonData['data'];
                if (is_array($sub)) {
                    $readingsMap = isset($sub[0]) && is_array($sub[0]) ? $sub[0] : $sub;
                } else {
                    $readingsMap = $jsonData;
                }
            }
            // 4. Formato plano directo
            elseif (is_array($jsonData)) {
                $readingsMap = $jsonData;
            } elseif (is_object($jsonData)) {
                $readingsMap = (array)$jsonData;
            }

            if (empty($readingsMap) || !is_array($readingsMap)) {
                return ['status' => 'empty', 'message' => 'No se encontraron claves de datos en la respuesta API.'];
            }

            return self::processAndSaveReadings($node, $readingsMap);

        } catch (Throwable $e) {
            Log::error("Excepción consultando API REST para nodo {$node->serial_number}: {$e->getMessage()}");
            return [
                'status' => 'error',
                'message' => "Excepción durante la consulta API: {$e->getMessage()}"
            ];
        }
    }

    /**
     * Procesamiento de claves y valores con conversión de unidades según source_unit / input_mode.
     *
     * @param Node $node
     * @param array $readingsMap
     * @return array
     */
    public static function processAndSaveReadings(Node $node, array $readingsMap): array
    {
        $savedData = [];
        $cacheKey = 'last_save_time_node_' . $node->id;
        $now = time();
        $frequency = (int)($node->save_frequency ?? 30);
        $shouldSave = false;

        if ($node->exists && $frequency > 0) {
            $lastSaveTime = null;
            if (Cache::has($cacheKey)) {
                $lastSaveTime = (int)Cache::get($cacheKey);
            } else {
                $lastLectura = Lectura::where('node_id', $node->id)->latest('created_at')->first();
                if ($lastLectura) {
                    $lastSaveTime = Carbon::parse($lastLectura->created_at)->timestamp;
                }
            }

            if ($lastSaveTime === null || ($now - $lastSaveTime) >= $frequency) {
                $shouldSave = true;
                Cache::put($cacheKey, $now, max($frequency * 10, 86400));
            } else {
                Cache::put($cacheKey, $lastSaveTime, max($frequency * 10, 86400));
            }
        }

        foreach ($readingsMap as $key => $value) {
            if (in_array($key, ['Sensor', 'timestamp', 'dateTime', 'macAddress', 'info', 'lastData', 'coords'])) {
                continue;
            }

            if (!is_numeric($value)) {
                continue;
            }

            $rawValue = (float)$value;
            $normKey = strtolower(trim($key));
            $nsm = $node->nodeSensorMetrics()
                ->where(function ($q) use ($key, $normKey) {
                    $q->where('json_key', $key)
                      ->orWhereRaw('LOWER(json_key) = ?', [$normKey]);
                })->first();

            if (!$nsm) {
                $nsm = $node->nodeSensorMetrics()->where('json_key', 'LIKE', "%$key%")->first();
            }

            if ($nsm) {
                $convertedVal = $rawValue;
                $sourceUnit = trim($nsm->source_unit ?? 'Normal');

                // Si source_unit NO es 'Normal', buscar la fórmula de conversión de la subvariable correspondiente
                if (strtolower($sourceUnit) !== 'normal') {
                    $sourceMetricUnit = $nsm->metricUnit;
                    if (!$sourceMetricUnit || (strtolower($sourceMetricUnit->name) !== strtolower($sourceUnit) && strtolower($sourceMetricUnit->unit) !== strtolower($sourceUnit))) {
                        $findSource = MetricUnit::where('metric_id', $nsm->metric_id)
                            ->where(function ($q) use ($sourceUnit) {
                                $q->where('name', 'ILIKE', $sourceUnit)
                                  ->orWhere('name_en', 'ILIKE', $sourceUnit)
                                  ->orWhere('unit', 'ILIKE', $sourceUnit);
                            })->first();

                        if (!$findSource) {
                            $findSource = MetricUnit::where(function ($q) use ($sourceUnit) {
                                $q->where('name', 'ILIKE', $sourceUnit)
                                  ->orWhere('name_en', 'ILIKE', $sourceUnit)
                                  ->orWhere('unit', 'ILIKE', $sourceUnit);
                            })->first();
                        }

                        if ($findSource) {
                            $sourceMetricUnit = $findSource;
                        }
                    }

                    $targetMetricUnit = $nsm->metricUnit;
                    $convertedVal = UnitConverterService::convertChainedSourceToStorage(
                        $rawValue,
                        $sourceMetricUnit,
                        $targetMetricUnit
                    );
                }

                if ($shouldSave) {
                    Lectura::create([
                        'node_id'               => $node->id,
                        'node_sensor_metric_id' => $nsm->id,
                        'valor'                 => $convertedVal
                    ]);
                }

                $savedData[$key] = $convertedVal;
                if (!empty($nsm->json_key)) {
                    $savedData[$nsm->json_key] = $convertedVal;
                }
            }
        }

        if (!empty($savedData)) {
            $savedData['Sensor'] = $node->serial_number;
            $savedData['timestamp'] = time();
            $savedData['dateTime'] = now()->toDateTimeString();
            $savedData['is_saved'] = $shouldSave;
            $savedData['isLive'] = true;
            $savedData['is_live'] = true;

            // Guardar en memoria caché para buffer en vivo
            $bufferKey = 'live_buffer_node_' . $node->serial_number;
            $currentBuffer = Cache::get($bufferKey, []);
            $shouldAppend = true;
            if (!empty($currentBuffer)) {
                $last = end($currentBuffer);
                if (isset($last['dateTime']) && $last['dateTime'] === $savedData['dateTime']) {
                    $shouldAppend = false;
                }
            }
            if ($shouldAppend) {
                $currentBuffer[] = $savedData;
                if (count($currentBuffer) > 20) {
                    $currentBuffer = array_slice($currentBuffer, -20);
                }
                Cache::put($bufferKey, $currentBuffer, 600);
            }

            // Actualizar marca de última recepción en vivo
            Cache::put('node_last_seen_' . $node->id, time(), 86400);

            // Transmitir por WebSockets (Reverb)
            try {
                event(new LecturaRecibida($node, $savedData));
            } catch (Throwable $e) {
                Log::warning("No se pudo transmitir evento WebSocket para nodo REST {$node->serial_number}: " . $e->getMessage());
            }
        }

        return [
            'status' => 'success',
            'saved' => $shouldSave,
            'readings_processed' => count($savedData),
            'data' => $savedData
        ];
    }
}
