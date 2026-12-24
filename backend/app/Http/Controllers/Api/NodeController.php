<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Node;
use App\Models\Sensor;
use App\Models\Metric;
use App\Models\MetricUnit;
use App\Models\MetricJsonKey;
use App\Models\NodeSensorMetric;
use App\Models\Lectura;
use App\Models\Category;
use App\Services\TranslationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Cache;

class NodeController extends Controller
{
    private function canSeeCredentials(Request $request): bool
    {
        if (auth('sanctum')->check()) {
            return true;
        }
        $clientIp = $request->ip();
        return in_array($clientIp, ['127.0.0.1', '::1', 'localhost']);
    }

    private function processBilingualNode(array $data, string $lang): array
    {
        $isEn = str_starts_with(strtolower($lang), 'en');

        if (isset($data['nombre'])) {
            if ($isEn) {
                $data['nombre_en'] = $data['nombre'];
                $trans = TranslationService::translate($data['nombre'], 'en', 'es');
                $data['nombre'] = !empty($trans) ? $trans : $data['nombre'];
            } else {
                $trans = TranslationService::translate($data['nombre'], 'es', 'en');
                $data['nombre_en'] = !empty($trans) ? $trans : $data['nombre'];
            }
        }

        return $data;
    }

    private function validateNoDuplicateJsonKeysInSameTopic(Request $request)
    {
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $seen = [];

        if ($request->has('sensors') && is_array($request->sensors)) {
            foreach ($request->sensors as $sData) {
                $sensorName = trim($sData['name'] ?? ($sData['sensor_name'] ?? 'Sensor'));
                $sensorSubtopic = isset($sData['subtopic']) && trim($sData['subtopic']) !== '' 
                    ? strtolower(trim(trim($sData['subtopic']), '/ ')) 
                    : null;
                $subtopicScope = $sensorSubtopic ?: '__macro__';
                $topicLabel = $sensorSubtopic ? "/$sensorSubtopic" : ($isEn ? 'Macro Topic' : 'Topic Macro');

                if (!empty($sData['metrics']) && is_array($sData['metrics'])) {
                    foreach ($sData['metrics'] as $mData) {
                        $rawKey = trim($mData['json_key'] ?? ($mData['data_type'] ?? ''));
                        $rawKey = preg_replace('/\s+/', '_', $rawKey);
                        if (empty($rawKey)) continue;

                        $normKey = strtolower($rawKey);
                        $composite = $subtopicScope . '::' . $normKey;

                        if (isset($seen[$composite])) {
                            $prev = $seen[$composite];
                            $msg = $isEn
                                ? "The JSON key '{$rawKey}' is assigned to multiple metrics under the same topic context ({$topicLabel}): sensor '{$prev['sensor']}' and '{$sensorName}'. Metrics sharing the same topic or subtopic must have distinct JSON keys."
                                : "La clave JSON '{$rawKey}' está repetida en el mismo contexto de topic ({$topicLabel}): sensor '{$prev['sensor']}' y '{$sensorName}'. Las métricas bajo el mismo topic o subtopic deben tener claves JSON distintas.";

                            throw \Illuminate\Validation\ValidationException::withMessages([
                                'sensors' => [$msg]
                            ]);
                        }

                        $seen[$composite] = [
                            'sensor' => $sensorName,
                            'key' => $rawKey
                        ];
                    }
                }
            }
        }

        if ($request->has('lecturas') && is_array($request->lecturas)) {
            foreach ($request->lecturas as $lData) {
                $sensorName = trim($lData['sensor'] ?? 'Sensor');
                $sensorSubtopic = isset($lData['subtopic']) && trim($lData['subtopic']) !== '' 
                    ? strtolower(trim(trim($lData['subtopic']), '/ ')) 
                    : null;
                $subtopicScope = $sensorSubtopic ?: '__macro__';
                $topicLabel = $sensorSubtopic ? "/$sensorSubtopic" : ($isEn ? 'Macro Topic' : 'Topic Macro');

                $rawKey = trim($lData['data_type'] ?? ($lData['json_key'] ?? ''));
                $rawKey = preg_replace('/\s+/', '_', $rawKey);
                if (empty($rawKey)) continue;

                $normKey = strtolower($rawKey);
                $composite = $subtopicScope . '::' . $normKey;

                if (isset($seen[$composite])) {
                    $prev = $seen[$composite];
                    $msg = $isEn
                        ? "The JSON key '{$rawKey}' is assigned to multiple metrics under the same topic context ({$topicLabel}): sensor '{$prev['sensor']}' and '{$sensorName}'."
                        : "La clave JSON '{$rawKey}' está repetida en el mismo contexto de topic ({$topicLabel}): sensor '{$prev['sensor']}' y '{$sensorName}'.";

                    throw \Illuminate\Validation\ValidationException::withMessages([
                        'lecturas' => [$msg]
                    ]);
                }

                $seen[$composite] = [
                    'sensor' => $sensorName,
                    'key' => $rawKey
                ];
            }
        }
    }

    private function saveNodeSensorsAndMetrics(Node $node, Request $request)
    {
        $this->validateNoDuplicateJsonKeysInSameTopic($request);

        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        // Mapear métricas previas con sus metadatos antes de actualizar para relincar lecturas históricas
        $oldMetrics = NodeSensorMetric::where('node_id', $node->id)->get();
        $oldMetricsMap = [];
        foreach ($oldMetrics as $om) {
            $oldMetricsMap[$om->id] = [
                'json_key'  => strtolower(trim($om->json_key ?? '')),
                'sensor_id' => $om->sensor_id,
                'metric_id' => $om->metric_id
            ];
        }
        $oldNsmIds = $oldMetrics->pluck('id')->toArray();

        $processedKeys = [];
        $usedNodeJsonKeys = [];

        // 1. Structured 'sensors' array from new UI
        if ($request->has('sensors') && is_array($request->sensors)) {
            foreach ($request->sensors as $sData) {
                $sensorName = trim($sData['name'] ?? ($sData['sensor_name'] ?? ''));
                if (empty($sensorName)) continue;
                $sensorSubtopic = isset($sData['subtopic']) && trim($sData['subtopic']) !== '' ? trim(trim($sData['subtopic']), '/ ') : null;
                if ($sensorSubtopic === '') $sensorSubtopic = null;

                // Look up sensor by ID first (most reliable)
                $sensorId = $sData['sensor_id'] ?? ($sData['id'] ?? null);
                $sensor = null;
                if (!empty($sensorId)) {
                    $sensor = Sensor::find($sensorId);
                }

                if ($sensor) {
                    $isCustom = !empty($sData['is_custom']) || (isset($sData['brand']) && in_array($sData['brand'], ['Sensor Personalizado', 'Custom Sensor']));
                    if ($isCustom || empty($sensor->description) || str_starts_with($sensor->description, 'Nodo de la Estación') || str_starts_with($sensor->description, 'Station Node')) {
                        $sensorDescription = !empty($sData['description']) ? $sData['description'] : "Nodo de la Estación ({$node->nombre})";
                        $sensor->update(['description' => $sensorDescription]);
                    }
                } else {
                    if ($isEn) {
                        $sNameEn = $sensorName;
                        $sNameEs = TranslationService::translate($sensorName, 'en', 'es') ?: $sensorName;
                    } else {
                        $sNameEs = $sensorName;
                        $sNameEn = TranslationService::translate($sensorName, 'es', 'en') ?: $sensorName;
                    }

                    // Generate unique sensor code
                    $baseSlug = \Illuminate\Support\Str::slug($sNameEs ?? 'SEN');
                    $cleanPrefix = strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $baseSlug), 0, 5));
                    if (empty($cleanPrefix)) {
                        $cleanPrefix = 'SEN';
                    }

                    do {
                        $random = strtoupper(\Illuminate\Support\Str::random(4));
                        $generatedCode = "{$cleanPrefix}-{$random}";
                        $codeExists = Sensor::where('code', $generatedCode)->exists();
                    } while ($codeExists);

                    $sensorDescription = !empty($sData['description'])
                        ? $sData['description']
                        : "Nodo de la Estación ({$node->nombre})";

                    $sensor = Sensor::create([
                        'name' => $sNameEs,
                        'name_en' => $sNameEn,
                        'code' => $generatedCode,
                        'brand' => $sData['brand'] ?? null,
                        'description' => $sensorDescription
                    ]);
                }

                if (!empty($sData['metrics']) && is_array($sData['metrics'])) {
                    foreach ($sData['metrics'] as $mData) {
                        $metricName = trim($mData['name'] ?? ($mData['metric_name'] ?? ''));
                        $jsonKey = trim($mData['json_key'] ?? ($mData['data_type'] ?? ''));
                        // Replace spaces with underscores in json_key
                        $jsonKey = preg_replace('/\s+/', '_', $jsonKey);
                        if (empty($metricName) || empty($jsonKey)) continue;

                        $unit = trim($mData['unit'] ?? ($mData['unidad'] ?? ''));
                        $symbolImage = $mData['symbol_image'] ?? ($mData['icono'] ?? '/symbols/default.webp');

                        // Look up metric by ID first (most reliable), then by name
                        $metricId = $mData['metric_id'] ?? null;
                        $metric = null;
                        if (!empty($metricId)) {
                            $metric = Metric::find($metricId);
                        }
                        if (!$metric) {
                            $metric = Metric::where('name', 'ILIKE', $metricName)
                                ->orWhere('name_en', 'ILIKE', $metricName)
                                ->orWhere('name', 'LIKE', $metricName)
                                ->orWhere('name_en', 'LIKE', $metricName)
                                ->first();
                        }

                        if (!$metric) {
                            if ($isEn) {
                                $mNameEn = $metricName;
                                $mNameEs = TranslationService::translate($metricName, 'en', 'es') ?: $metricName;
                            } else {
                                $mNameEs = $metricName;
                                $mNameEn = TranslationService::translate($metricName, 'es', 'en') ?: $metricName;
                            }

                            $metric = Metric::create([
                                'name' => $mNameEs,
                                'name_en' => $mNameEn,
                                'unit' => $unit ?: 'unidad',
                                'symbol_image' => $symbolImage
                            ]);
                        }

                        $existingKey = MetricJsonKey::where('metric_id', $metric->id)
                            ->whereRaw('LOWER(key_name) = ?', [strtolower($jsonKey)])
                            ->first();
                        if ($existingKey) {
                            $existingKey->update(['key_name' => $jsonKey]);
                        } else {
                            MetricJsonKey::create([
                                'metric_id' => $metric->id,
                                'key_name' => $jsonKey,
                                'is_standard' => false
                            ]);
                        }

                        $sensor->metrics()->syncWithoutDetaching([$metric->id]);

                        $minExpected = (isset($mData['min_expected']) && $mData['min_expected'] !== '') ? floatval($mData['min_expected']) : null;
                        $maxExpected = (isset($mData['max_expected']) && $mData['max_expected'] !== '') ? floatval($mData['max_expected']) : null;

                        $metricUnitId = $mData['metric_unit_id'] ?? ($mData['selected_unit_id'] ?? ($mData['unit_id'] ?? null));
                        if (!empty($metricUnitId)) {
                            $unitModel = MetricUnit::find($metricUnitId);
                            if (!$unitModel || $unitModel->metric_id != $metric->id) {
                                $metricUnitId = null;
                            }
                        }
                        if (!$metricUnitId && $metric) {
                            if (!empty($unit)) {
                                $u = MetricUnit::where('metric_id', $metric->id)->where('unit', $unit)->first();
                                if ($u) $metricUnitId = $u->id;
                            }
                            if (!$metricUnitId) {
                                $uFirst = MetricUnit::where('metric_id', $metric->id)->first();
                                if ($uFirst) $metricUnitId = $uFirst->id;
                            }
                        }

                        if ($metricUnitId) {
                            $existingUnitKey = MetricJsonKey::where('metric_id', $metric->id)
                                ->whereRaw('LOWER(key_name) = ?', [strtolower($jsonKey)])
                                ->first();
                            if ($existingUnitKey) {
                                $existingUnitKey->update(['key_name' => $jsonKey, 'metric_unit_id' => $metricUnitId]);
                            } else {
                                MetricJsonKey::create([
                                    'metric_id' => $metric->id,
                                    'metric_unit_id' => $metricUnitId,
                                    'key_name' => $jsonKey,
                                    'is_standard' => false
                                ]);
                            }
                        }

                        // Si los sensores tienen diferente subtópico, no colisionan porque pertenecen a topics MQTT distintos
                        $subtopicScope = $sensorSubtopic ?: '__macro__';
                        $scopedKey = $subtopicScope . '::' . $jsonKey;
                        $finalJsonKey = $jsonKey;
                        $usedNodeJsonKeys[] = $subtopicScope . '::' . $finalJsonKey;

                        $dedupKey = $sensor->id . '_' . ($metricUnitId ?: $metric->id) . '_' . $finalJsonKey . '_' . $subtopicScope;
                        if (isset($processedKeys[$dedupKey])) {
                            continue;
                        }
                        $processedKeys[$dedupKey] = true;
                        $sourceUnit = trim($mData['source_unit'] ?? ($mData['input_mode'] ?? 'Normal'));
                        if (empty($sourceUnit)) $sourceUnit = 'Normal';
                        $alias = isset($mData['alias']) && trim($mData['alias']) !== '' ? trim($mData['alias']) : null;
                        $description = isset($mData['description']) && trim($mData['description']) !== '' ? trim($mData['description']) : (isset($mData['descripcion']) && trim($mData['descripcion']) !== '' ? trim($mData['descripcion']) : null);

                        $plantillaId = isset($mData['plantilla_id']) && !empty($mData['plantilla_id']) ? intval($mData['plantilla_id']) : null;

                        NodeSensorMetric::create([
                            'node_id'        => $node->id,
                            'sensor_id'      => $sensor->id,
                            'metric_id'      => $metric->id,
                            'metric_unit_id' => $metricUnitId,
                            'source_unit'    => $sourceUnit,
                            'json_key'       => $finalJsonKey,
                            'subtopic'       => $sensorSubtopic,
                            'alias'          => $alias,
                            'description'    => $description,
                            'min_expected'   => $minExpected,
                            'max_expected'   => $maxExpected,
                            'plantilla_id'   => $plantillaId,
                            'is_simulated'   => !empty($mData['is_simulated'])
                        ]);
                    }
                }
            }
        }
        // 2. Legacy 'lecturas' array fallback
        elseif ($request->has('lecturas') && is_array($request->lecturas)) {
            foreach ($request->lecturas as $lectura) {
                $sensorName = trim($lectura['sensor'] ?? 'Sensor General');
                $metricName = trim($lectura['tipo'] ?? 'Métrica');
                $jsonKey = strtolower(trim($lectura['data_type'] ?? ''));

                if (empty($jsonKey)) continue;

                $sensor = Sensor::where('name', 'ILIKE', $sensorName)
                    ->orWhere('name_en', 'ILIKE', $sensorName)
                    ->orWhere('name', 'LIKE', $sensorName)
                    ->orWhere('name_en', 'LIKE', $sensorName)
                    ->first();

                if (!$sensor) {
                    $sensor = Sensor::create([
                        'name' => $sensorName,
                        'name_en' => TranslationService::translate($sensorName, 'es', 'en') ?: $sensorName,
                        'description' => "Nodo de la Estación ({$node->nombre})"
                    ]);
                }

                $metric = Metric::where('name', 'ILIKE', $metricName)
                    ->orWhere('name_en', 'ILIKE', $metricName)
                    ->orWhere('name', 'LIKE', $metricName)
                    ->orWhere('name_en', 'LIKE', $metricName)
                    ->first();

                if (!$metric) {
                    $metric = Metric::create([
                        'name' => $metricName,
                        'name_en' => TranslationService::translate($metricName, 'es', 'en') ?: $metricName,
                        'unit' => $lectura['unidad'] ?? 'unidad',
                        'symbol_image' => $lectura['symbol_image'] ?? '/symbols/default.webp'
                    ]);
                }

                MetricJsonKey::firstOrCreate(
                    ['metric_id' => $metric->id, 'key_name' => $jsonKey],
                    ['is_standard' => false]
                );

                $sensor->metrics()->syncWithoutDetaching([$metric->id]);

                $minExp = (isset($lectura['min_expected']) && $lectura['min_expected'] !== '') ? floatval($lectura['min_expected']) : null;
                $maxExp = (isset($lectura['max_expected']) && $lectura['max_expected'] !== '') ? floatval($lectura['max_expected']) : null;

                $finalJsonKey = $jsonKey;
                $dupIndex = 1;
                while (in_array($finalJsonKey, $usedNodeJsonKeys)) {
                    $sSlug = strtolower(preg_replace('/[^a-z0-9]+/', '_', trim($sensor->name)));
                    if ($dupIndex === 1 && !empty($sSlug)) {
                        $finalJsonKey = $jsonKey . '_' . $sSlug;
                    } else {
                        $finalJsonKey = $jsonKey . '_' . $dupIndex;
                    }
                    $dupIndex++;
                }
                $usedNodeJsonKeys[] = $finalJsonKey;

                $lectAlias = isset($lectura['alias']) && trim($lectura['alias']) !== '' ? trim($lectura['alias']) : null;
                $plantillaId = isset($lectura['plantilla_id']) && !empty($lectura['plantilla_id']) ? intval($lectura['plantilla_id']) : null;
                NodeSensorMetric::create([
                    'node_id'      => $node->id,
                    'sensor_id'    => $sensor->id,
                    'metric_id'    => $metric->id,
                    'json_key'     => $finalJsonKey,
                    'alias'        => $lectAlias,
                    'min_expected' => $minExp,
                    'max_expected' => $maxExp,
                    'plantilla_id' => $plantillaId,
                    'is_simulated' => !empty($lectura['is_simulated'])
                ]);
            }
        }

        // Obtener los NSM recién creados
        // Aplicar migraciones de json_key en $oldMetricsMap antes de emparejar lecturas
        if ($request->has('json_key_migrations') && is_array($request->json_key_migrations)) {
            foreach ($request->json_key_migrations as $mig) {
                $oldKey = strtolower(trim((string)($mig['old_key'] ?? '')));
                $newKey = strtolower(trim((string)($mig['new_key'] ?? '')));
                $action = $mig['action'] ?? 'transfer';
                if ($oldKey !== '' && $oldKey !== $newKey && $action === 'transfer' && $newKey !== '') {
                    foreach ($oldMetricsMap as $oldId => &$meta) {
                        if (strtolower(trim((string)($meta['json_key'] ?? ''))) === $oldKey) {
                            $meta['json_key'] = $newKey;
                        }
                    }
                    unset($meta);
                }
            }
        }

        $allActiveNsms = NodeSensorMetric::where('node_id', $node->id)->get();

        // 1. Relincar lecturas desde los viejos IDs de NSM a los nuevos IDs correspondientes por json_key y sensor_id
        $relinkedOldIds = [];
        foreach ($oldMetricsMap as $oldId => $meta) {
            $matchingNewNsm = $allActiveNsms->first(function ($nm) use ($meta, $oldNsmIds) {
                return !in_array($nm->id, $oldNsmIds) &&
                       strtolower(trim($nm->json_key ?? '')) === $meta['json_key'] &&
                       $nm->sensor_id == $meta['sensor_id'];
            });

            if (!$matchingNewNsm) {
                $matchingNewNsm = $allActiveNsms->first(function ($nm) use ($meta, $oldNsmIds) {
                    return !in_array($nm->id, $oldNsmIds) &&
                           strtolower(trim($nm->json_key ?? '')) === $meta['json_key'];
                });
            }

            if ($matchingNewNsm) {
                Lectura::where('node_id', $node->id)
                    ->where('node_sensor_metric_id', $oldId)
                    ->update(['node_sensor_metric_id' => $matchingNewNsm->id]);
                $relinkedOldIds[] = $oldId;
            }
        }

        // 2. Si se eliminó una métrica de la interfaz, borrar sus lecturas históricas asociadas y limpiar el NSM viejo
        if (!empty($oldNsmIds)) {
            $unmatchedOldIds = array_diff($oldNsmIds, $relinkedOldIds);
            if (!empty($unmatchedOldIds)) {
                Lectura::where('node_id', $node->id)
                    ->whereIn('node_sensor_metric_id', $unmatchedOldIds)
                    ->delete();
            }

            NodeSensorMetric::whereIn('id', $oldNsmIds)->delete();
        }
    }

    public function count()
    {
        $count = Cache::remember('nodes_count', 86400, fn() => Node::count());
        return response()->json(['count' => $count]);
    }

    public function index(Request $request)
    {
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');
        $showCreds = $request->boolean('include_credentials') && auth('sanctum')->check();
        $isSummary = $request->boolean('summary');

        $categories = Category::all();

        $catQuery = $request->query('categoria');
        $nodeIdQuery = $request->query('id');

        if ($isSummary) {
            $query = Node::with(['location']);
        } else {
            $query = Node::with(['nodeSensorMetrics.sensor', 'nodeSensorMetrics.latestLectura', 'nodeSensorMetrics.metricUnit', 'nodeSensorMetrics.metric.units.jsonKeys', 'nodeSensorMetrics.metric.jsonKeys', 'nodeSensorMetrics.plantilla', 'nodeSensorMetrics.metric.plantilla', 'location', 'latestLectura']);
        }

        $authUser = auth('sanctum')->user();
        if ($request->bearerToken() && !$authUser) {
            return response()->json(['message' => 'Unauthenticated.'], 401);
        }
        if ($authUser) {
            $authUser->loadMissing('role');
            $roleName = strtolower(trim($authUser->role->nombre ?? $authUser->role->name ?? ''));
            if (str_contains($roleName, 'estudiante') || str_contains($roleName, 'student')) {
                $query->where('user_id', $authUser->id);
            }
        }

        if (!empty($catQuery)) {
            $catNorm = strtolower(trim($catQuery));
            $catObj = $categories->first(function($c) use ($catNorm) {
                return strtolower(trim($c->nombre ?? '')) === $catNorm ||
                       strtolower(trim($c->nombre_en ?? '')) === $catNorm ||
                       strtolower(trim($c->nombre_es ?? '')) === $catNorm;
            });

            $validCatNames = array_filter([
                $catQuery,
                $catObj ? $catObj->nombre : null,
                $catObj ? $catObj->nombre_en : null,
                $catObj ? $catObj->nombre_es : null,
            ]);

            $query->whereIn('categoria', array_unique($validCatNames));
        }

        if (!empty($nodeIdQuery)) {
            $query->where('id', $nodeIdQuery);
        }

        $nodes = $query->get();

        if ($isSummary) {
            $summaryMapped = $nodes->map(function ($node) use ($isEn, $categories) {
                $nombreLocalized = $isEn ? (!empty($node->nombre_en) ? $node->nombre_en : $node->nombre) : $node->nombre;

                $catEs = $node->categoria;
                $catObj = $categories->first(fn($c) => $c->nombre === $catEs || $c->nombre_en === $catEs);
                $catEn = $catObj && !empty($catObj->nombre_en) ? $catObj->nombre_en : ($isEn ? (TranslationService::translate($catEs, 'es', 'en') ?? $catEs) : $catEs);
                $categoriaLocalized = $isEn ? (!empty($catEn) ? $catEn : $catEs) : $catEs;

                $locEs = $node->location->nombre ?? 'Campus Uleam Manta';
                $locEn = $node->location->nombre_en ?? ($isEn ? (TranslationService::translate($locEs, 'es', 'en') ?? $locEs) : $locEs);
                $ubicacionLocalized = $isEn ? (!empty($locEn) ? $locEn : $locEs) : $locEs;

                return [
                    'id' => (string)$node->id,
                    'nombre' => $nombreLocalized,
                    'nombre_es' => $node->nombre,
                    'nombre_en' => $node->nombre_en ?? $node->nombre,
                    'serial_number' => $node->serial_number,
                    'ubicacion_id' => (string)$node->location_id,
            'user_id' => $node->user_id,
                'user_id' => $node->user_id,
                    'ubicacion_nombre' => $ubicacionLocalized,
                    'ubicacion_nombre_es' => $locEs,
                    'ubicacion_nombre_en' => $locEn,
                    'latitud' => $node->location->latitud ?? '-0.951389',
                    'longitud' => $node->location->longitud ?? '-80.702476',
                    'categoria' => $categoriaLocalized,
                    'categoria_es' => $catEs,
                    'categoria_en' => $catEn,
                    'estado' => (bool)$node->estado,
                    'protocolo' => $node->protocolo ?? 'mqtt',
                    'save_frequency' => (int)($node->save_frequency ?? 30),
                    'live_frequency' => (int)($node->live_frequency ?? 60),
                    'is_summary' => true,
                ];
            });

            return response()->json($summaryMapped);
        }

        $mapped = $nodes->map(function ($node) use ($showCreds, $isEn, $categories) {
            $nombreLocalized = $isEn ? (!empty($node->nombre_en) ? $node->nombre_en : $node->nombre) : $node->nombre;

            $catEs = $node->categoria;
            $catObj = $categories->first(fn($c) => $c->nombre === $catEs || $c->nombre_en === $catEs);
            $catEn = $catObj && !empty($catObj->nombre_en) ? $catObj->nombre_en : ($isEn ? (TranslationService::translate($catEs, 'es', 'en') ?? $catEs) : $catEs);
            $categoriaLocalized = $isEn ? (!empty($catEn) ? $catEn : $catEs) : $catEs;

            $locEs = $node->location->nombre ?? 'Campus Uleam Manta';
            $locEn = $node->location->nombre_en ?? ($isEn ? (TranslationService::translate($locEs, 'es', 'en') ?? $locEs) : $locEs);
            $ubicacionLocalized = $isEn ? (!empty($locEn) ? $locEn : $locEs) : $locEs;

            $lecturas = $node->nodeSensorMetrics->map(function ($nsm) use ($isEn) {
                $sensorName = $nsm->sensor ? ($isEn ? ($nsm->sensor->name_en ?: $nsm->sensor->name) : $nsm->sensor->name) : 'Sensor Integrado';
                $metricName = $nsm->metric ? ($isEn ? ($nsm->metric->name_en ?: $nsm->metric->name) : $nsm->metric->name) : 'Métrica';
                $mUnitObj = $nsm->metricUnit;
                $unitStr = $mUnitObj ? $mUnitObj->unit : ($nsm->metric ? $nsm->metric->unit : '');
                $symbolImage = $nsm->metric ? $nsm->metric->symbol_image : '/symbols/default.webp';
                $selectedUnitId = $nsm->metric_unit_id ?: ($mUnitObj ? $mUnitObj->id : null);

                return [
                    'id' => $nsm->id,
                    'nsm_id' => $nsm->id,
                    'sensor' => $sensorName,
                    'sensor_id' => $nsm->sensor_id,
                    'metric_id' => $nsm->metric_id,
                    'metric_unit_id' => $selectedUnitId,
                    'selected_unit_id' => $selectedUnitId,
                    'data_type' => $nsm->json_key,
                    'subtopic' => $nsm->subtopic ? trim($nsm->subtopic, '/ ') : '',
                    'valor' => $nsm->latestLectura ? $nsm->latestLectura->valor : null,
                    'fecha' => $nsm->latestLectura ? $nsm->latestLectura->created_at : null,
                    'tipo' => $nsm->alias ?: $metricName,
                    'tipo_es' => $nsm->alias ?: ($nsm->metric ? $nsm->metric->name : $metricName),
                    'tipo_en' => $nsm->alias ?: ($nsm->metric ? ($nsm->metric->name_en ?: $nsm->metric->name) : $metricName),
                    'alias' => $nsm->alias,
                    'description' => $nsm->description,
                    'unidad' => $unitStr,
                    'source_unit' => $nsm->source_unit ?? 'Normal',
                    'input_mode'  => $nsm->source_unit ?? 'Normal',
                    'symbol_image' => $symbolImage,
                    'icono' => $symbolImage,
                    'min_expected' => $nsm->min_expected !== null ? $nsm->min_expected : ($mUnitObj && $mUnitObj->min_expected !== null ? $mUnitObj->min_expected : ($nsm->metric ? $nsm->metric->min_expected : null)),
                    'max_expected' => $nsm->max_expected !== null ? $nsm->max_expected : ($mUnitObj && $mUnitObj->max_expected !== null ? $mUnitObj->max_expected : ($nsm->metric ? $nsm->metric->max_expected : null)),
                    'plantilla_id' => $nsm->plantilla_id ?: ($nsm->metric ? $nsm->metric->plantilla_id : null),
                            'is_simulated' => (bool)($nsm->is_simulated ?? false),
                    'plantilla'    => $nsm->plantilla ?: ($nsm->metric ? $nsm->metric->plantilla : null),
                    'metric_name'  => $nsm->metric ? $nsm->metric->name : null,
                    'is_string'    => ($nsm->metric && in_array(strtolower(trim($nsm->metric->name)), ['string', 'texto', 'cadena'])),
                    'available_units' => $nsm->metric && $nsm->metric->relationLoaded('units') ? $nsm->metric->units : ($nsm->metric ? $nsm->metric->units()->get() : [])
                ];
            });

            $sensorCards = $node->nodeSensorMetrics->groupBy('sensor_id')->map(function ($group) use ($isEn) {
                $firstNsm = $group->first();
                $sensor = $firstNsm ? $firstNsm->sensor : null;
                $sName = $sensor ? ($isEn ? ($sensor->name_en ?: $sensor->name) : $sensor->name) : 'Sensor';

                return [
                    'id' => $sensor ? $sensor->id : null,
                    'name' => $sName,
                    'name_es' => $sensor ? $sensor->name : '',
                    'name_en' => $sensor ? ($sensor->name_en ?: $sensor->name) : '',
                    'brand' => $sensor ? $sensor->brand : '',
                    'description' => $sensor ? $sensor->description : '',
                    'subtopic' => $firstNsm && $firstNsm->subtopic ? trim($firstNsm->subtopic, '/ ') : '',
                    'metrics' => $group->map(function ($nsm) use ($isEn) {
                        $m = $nsm->metric;
                        $mUnitObj = $nsm->metricUnit;
                        $selectedUnitId = $nsm->metric_unit_id ?: ($mUnitObj ? $mUnitObj->id : null);
                        $unitStr = $mUnitObj ? $mUnitObj->unit : ($m ? $m->unit : '');
                        $mName = $m ? ($isEn ? ($m->name_en ?: $m->name) : $m->name) : '';

                        $availableKeys = $m ? $m->jsonKeys->map(fn($k) => [
                            'id' => $k->id,
                            'key_name' => $k->key_name,
                            'is_standard' => (bool)$k->is_standard
                        ])->values()->toArray() : [];
                        $availableUnits = $m && $m->units ? $m->units->map(fn($u) => [
                            'id' => $u->id,
                            'name' => $isEn ? ($u->name_en ?: $u->name) : $u->name,
                            'name_es' => $u->name,
                            'name_en' => $u->name_en ?: $u->name,
                            'unit' => $u->unit,
                            'min_expected' => $u->min_expected,
                            'max_expected' => $u->max_expected,
                            'json_keys' => $u->jsonKeys
                        ])->values()->toArray() : [];

                        $minExp = $nsm->min_expected !== null ? $nsm->min_expected : ($mUnitObj && $mUnitObj->min_expected !== null ? $mUnitObj->min_expected : ($m ? $m->min_expected : null));
                        $maxExp = $nsm->max_expected !== null ? $nsm->max_expected : ($mUnitObj && $mUnitObj->max_expected !== null ? $mUnitObj->max_expected : ($m ? $m->max_expected : null));

                        return [
                            'id' => $nsm->id,
                            'nsm_id' => $nsm->id,
                            'name' => $mName,
                            'name_es' => $m ? $m->name : '',
                            'name_en' => $m ? ($m->name_en ?: $m->name) : '',
                            'alias' => $nsm->alias,
                            'description' => $nsm->description,
                            'unit' => $unitStr,
                            'symbol_image' => $m ? $m->symbol_image : '/symbols/default.webp',
                            'json_key' => $nsm->json_key,
                            'subtopic' => $nsm->subtopic ? trim($nsm->subtopic, '/ ') : '',
                            'valor' => $nsm->latestLectura ? $nsm->latestLectura->valor : null,
                            'fecha' => $nsm->latestLectura ? $nsm->latestLectura->created_at : null,
                            'source_unit' => $nsm->source_unit ?? 'Normal',
                            'input_mode' => $nsm->source_unit ?? 'Normal',
                            'min_expected' => $minExp,
                            'max_expected' => $maxExp,
                            'plantilla_id' => $nsm->plantilla_id ?: ($m ? $m->metric->plantilla_id ?? $m->plantilla_id : null),
                            'is_simulated' => (bool)($nsm->is_simulated ?? false),
                            'plantilla' => $nsm->plantilla ?: ($m ? $m->plantilla : null),
                            'metric_name' => $m ? $m->name : null,
                            'is_string' => ($m && in_array(strtolower(trim($m->name)), ['string', 'texto', 'cadena'])),
                            'available_units' => $availableUnits,
                        ];
                    })->values()
                ];
            })->values();

            $saveFreq = (int)($node->save_frequency ?? 30);
            $liveFreq = (int)($node->live_frequency ?? 60);
            $effectiveFreq = max($saveFreq, $liveFreq);

            $lastSeenTs = 0;
            $cacheSeen = \Illuminate\Support\Facades\Cache::get('node_last_seen_' . $node->id);
            if ($cacheSeen) {
                $lastSeenTs = max($lastSeenTs, (int)$cacheSeen);
            }

            $liveBuf = \Illuminate\Support\Facades\Cache::get('live_buffer_node_' . $node->serial_number, []);
            if (!empty($liveBuf)) {
                $lastItem = end($liveBuf);
                if (isset($lastItem['timestamp'])) {
                    $lastSeenTs = max($lastSeenTs, (int)$lastItem['timestamp']);
                }
            }

            if ($node->latestLectura) {
                $lastDbTs = \Carbon\Carbon::parse($node->latestLectura->created_at)->timestamp;
                $lastSeenTs = max($lastSeenTs, $lastDbTs);
            }

            $isOnline = ($lastSeenTs > 0) && ((time() - $lastSeenTs) <= ($effectiveFreq + 60));

            return [
                'id' => (string)$node->id,
                'nombre' => $nombreLocalized,
                'nombre_es' => $node->nombre,
                'nombre_en' => $node->nombre_en ?? $node->nombre,
                'serial_number' => $node->serial_number,
                'ubicacion_id' => (string)$node->location_id,
            'user_id' => $node->user_id,
                'user_id' => $node->user_id,
                'ubicacion_nombre' => $ubicacionLocalized,
                'ubicacion_nombre_es' => $locEs,
                'ubicacion_nombre_en' => $locEn,
                'latitud' => $node->location->latitud ?? '-0.951389',
                'longitud' => $node->location->longitud ?? '-80.702476',
                'categoria' => $categoriaLocalized,
                'categoria_es' => $catEs,
                'categoria_en' => $catEn,
                'lecturas' => $lecturas->toArray(),
                'sensor_cards' => $sensorCards->toArray(),
                'estado' => (bool)$node->estado,
                'protocolo' => $node->protocolo ?? 'mqtt',
                'url_api' => $showCreds ? $node->url_api : null,
                'application_key' => $showCreds ? $node->application_key : null,
                'api_key' => $showCreds ? $node->api_key : null,
                'is_online' => $isOnline,
                'has_data' => $node->latestLectura !== null,
                'broker' => $showCreds ? $node->broker : null,
                'port' => $showCreds ? $node->port : null,
                'topic_data' => $showCreds ? $node->topic_data : null,
                'client_id' => $showCreds ? $node->client_id : null,
                'username' => $showCreds ? $node->username : null,
                'password' => $showCreds ? $node->password : null,
                'location_slug' => $showCreds ? $node->location_slug : null,
                'use_mqtt_v5' => $showCreds ? $node->use_mqtt_v5 : null,
                'is_simulated' => $showCreds ? $node->is_simulated : null,
                'save_frequency' => (int)($node->save_frequency ?? 30),
                'live_frequency' => (int)($node->live_frequency ?? 60),
                'instability_alert_interval' => $showCreds ? $node->instability_alert_interval : null,
                'plantilla_id' => $node->plantilla_id,
                'plantilla' => $node->plantilla
            ];
        });

        return response()->json($mapped);
    }

    public function internalIndex(Request $request)
    {
        $clientIp = $request->ip();
        $isLocalhost = in_array($clientIp, ['127.0.0.1', '::1', 'localhost']);
        $internalSecret = $request->header('X-Internal-Secret');
        $expectedSecret = env('INTERNAL_API_SECRET', config('app.key'));

        $isAuthorized = $isLocalhost || (!empty($internalSecret) && !empty($expectedSecret) && hash_equals($expectedSecret, $internalSecret));

        if (!$isAuthorized && !auth('sanctum')->check()) {
            return response()->json(['message' => 'No autorizado para acceder a configuración interna de MQTT.'], 403);
        }

        $nodes = Node::with(['nodeSensorMetrics.sensor', 'nodeSensorMetrics.metric', 'location', 'latestLectura'])->get();

        $mapped = $nodes->map(function ($node) {
            $lecturas = $node->nodeSensorMetrics->map(function ($nsm) {
                $m = $nsm->metric;
                $mUnitObj = $nsm->metricUnit;
                $minExp = $nsm->min_expected !== null ? $nsm->min_expected : ($mUnitObj && $mUnitObj->min_expected !== null ? $mUnitObj->min_expected : ($m ? $m->min_expected : null));
                $maxExp = $nsm->max_expected !== null ? $nsm->max_expected : ($mUnitObj && $mUnitObj->max_expected !== null ? $mUnitObj->max_expected : ($m ? $m->max_expected : null));

                return [
                    'id' => $nsm->id,
                    'nsm_id' => $nsm->id,
                    'sensor_id' => $nsm->sensor_id,
                    'sensor' => $nsm->sensor ? $nsm->sensor->name : 'Sensor Integrado',
                    'data_type' => $nsm->json_key,
                    'subtopic' => $nsm->subtopic ? trim($nsm->subtopic, '/ ') : null,
                    'tipo' => $nsm->alias ?: ($m ? $m->name : 'Métrica'),
                    'tipo_es' => $nsm->alias ?: ($m ? $m->name : 'Métrica'),
                    'tipo_en' => $nsm->alias ?: ($m ? ($m->name_en ?: $m->name) : 'Métrica'),
                    'alias' => $nsm->alias,
                    'metric_name' => $m ? $m->name : null,
                    'is_string' => ($m && in_array(strtolower(trim($m->name)), ['string', 'texto', 'cadena'])),
                    'unidad' => $mUnitObj ? $mUnitObj->unit : ($m ? $m->unit : ''),
                    'min_expected' => $minExp !== null ? (float)$minExp : null,
                    'max_expected' => $maxExp !== null ? (float)$maxExp : null,
                    'source_unit' => $nsm->source_unit ?? 'Normal',
                    'input_mode'  => $nsm->source_unit ?? 'Normal',
                    'symbol_image' => $m ? $m->symbol_image : '/symbols/default.webp',
                    'available_units' => $m && $m->relationLoaded('units') ? $m->units : ($m ? $m->units()->get() : []),
                    'is_simulated' => (bool)($nsm->is_simulated ?? false)
                ];
            });

            $subtopics = $node->nodeSensorMetrics
                ->pluck('subtopic')
                ->filter()
                ->map(fn($st) => trim($st, '/ '))
                ->unique()
                ->values()
                ->toArray();

            $saveFreq = (int)($node->save_frequency ?? 30);
            $liveFreq = (int)($node->live_frequency ?? 60);
            $effectiveFreq = max($saveFreq, $liveFreq);

            $lastSeenTs = 0;
            $cacheSeen = \Illuminate\Support\Facades\Cache::get('node_last_seen_' . $node->id);
            if ($cacheSeen) {
                $lastSeenTs = max($lastSeenTs, (int)$cacheSeen);
            }

            $liveBuf = \Illuminate\Support\Facades\Cache::get('live_buffer_node_' . $node->serial_number, []);
            if (!empty($liveBuf)) {
                $lastItem = end($liveBuf);
                if (isset($lastItem['timestamp'])) {
                    $lastSeenTs = max($lastSeenTs, (int)$lastItem['timestamp']);
                }
            }

            if ($node->latestLectura) {
                $lastDbTs = \Carbon\Carbon::parse($node->latestLectura->created_at)->timestamp;
                $lastSeenTs = max($lastSeenTs, $lastDbTs);
            }

            $isOnline = ($lastSeenTs > 0) && ((time() - $lastSeenTs) <= ($effectiveFreq + 60));

            return [
                'id' => (string)$node->id,
                'nombre' => $node->nombre,
                'serial_number' => $node->serial_number,
                'ubicacion_id' => (string)$node->location_id,
            'user_id' => $node->user_id,
                'user_id' => $node->user_id,
                'ubicacion_nombre' => $node->location->nombre ?? 'Campus Uleam Manta',
                'latitud' => $node->location->latitud ?? '-0.951389',
                'longitud' => $node->location->longitud ?? '-80.702476',
                'categoria' => $node->categoria,
                'lecturas' => $lecturas,
                'estado' => $node->estado,
                'protocolo' => $node->protocolo ?? 'mqtt',
                'url_api' => $node->url_api,
                'application_key' => $node->application_key,
                'api_key' => $node->api_key,
                'is_online' => $isOnline,
                'broker' => $node->broker,
                'port' => $node->port,
                'topic_data' => $node->topic_data,
                'subtopics' => $subtopics,
                'client_id' => $node->client_id,
                'username' => $node->username,
                'password' => $node->password,
                'location_slug' => $node->location_slug,
                'use_mqtt_v5' => $node->use_mqtt_v5,
                'is_simulated' => $node->is_simulated,
                'save_frequency' => $node->save_frequency,
                'live_frequency' => $node->live_frequency ?? 60,
                'instability_alert_interval' => $node->instability_alert_interval
            ];
        });

        return response()->json($mapped);
    }

    public function store(Request $request)
    {
        $request->validate([
            'nombre' => 'required|string',
            'serial_number' => 'required|string|unique:nodes,serial_number',
            'ubicacion_id' => 'required',
            'categoria' => 'required|string',
            'sensors' => 'nullable|array',
            'lecturas' => 'nullable|array',
            'protocolo' => 'nullable|string|in:mqtt,api_rest',
            'url_api' => 'nullable|string',
            'application_key' => 'nullable|string',
            'api_key' => 'nullable|string',
            'broker' => 'nullable|string',
            'port' => 'nullable|numeric',
            'topic_data' => 'nullable|string',
            'client_id' => 'nullable|string',
            'username' => 'nullable|string',
            'password' => 'nullable|string',
            'location_slug' => 'nullable|string',
            'use_mqtt_v5' => 'boolean',
            'is_simulated' => 'boolean',
            'save_frequency' => 'nullable|integer|min:0',
            'live_frequency' => 'nullable|integer|min:60|max:600',
            'instability_alert_interval' => 'nullable|integer|min:30',
            'estado' => 'nullable|boolean',
            'plantilla_id' => 'nullable|exists:plantillas,id',
            'user_id' => 'nullable|exists:users,id'
        ]);

        $this->validateNoDuplicateJsonKeysInSameTopic($request);

        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));

        $isApiRest = ($request->protocolo ?? 'mqtt') === 'api_rest';

        $authUser = auth('sanctum')->user();
        $assignedUserId = $request->input('user_id') ?: null;
        if ($authUser) {
            $authUser->loadMissing('role');
            $roleName = strtolower(trim($authUser->role->nombre ?? $authUser->role->name ?? ''));
            if (str_contains($roleName, 'estudiante') || str_contains($roleName, 'student')) {
                $assignedUserId = $authUser->id;
            }
        }

        $nodeData = [
            'nombre' => $request->nombre,
            'serial_number' => $request->serial_number,
            'categoria' => $request->categoria,
            'location_id' => $request->ubicacion_id,
            'user_id' => $assignedUserId,
            'estado' => $request->has('estado') ? $request->boolean('estado') : true,
            'protocolo' => $request->protocolo ?? 'mqtt',
            'url_api' => $isApiRest ? $request->url_api : null,
            'application_key' => $isApiRest ? $request->application_key : null,
            'api_key' => $isApiRest ? $request->api_key : null,
            'broker' => $isApiRest ? null : $request->broker,
            'port' => $isApiRest ? null : $request->port,
            'topic_data' => $isApiRest ? null : $request->topic_data,
            'client_id' => $isApiRest ? null : $request->client_id,
            'username' => $isApiRest ? null : $request->username,
            'password' => $isApiRest ? null : $request->password,
            'location_slug' => $request->location_slug,
            'use_mqtt_v5' => $isApiRest ? false : $request->boolean('use_mqtt_v5'),
            'is_simulated' => $request->boolean('is_simulated'),
            'save_frequency' => $request->has('save_frequency') ? (int)$request->save_frequency : 30,
            'live_frequency' => $request->live_frequency ?? 60,
            'instability_alert_interval' => $request->instability_alert_interval ?? 300,
            'plantilla_id' => $request->plantilla_id
        ];

        $nodeData = $this->processBilingualNode($nodeData, $lang);

        $node = Node::create($nodeData);

        $this->saveNodeSensorsAndMetrics($node, $request);

        if ($request->has('json_key_migrations') && is_array($request->json_key_migrations)) {
            foreach ($request->json_key_migrations as $mig) {
                $oldKey = trim((string)($mig['old_key'] ?? ''));
                $newKey = trim((string)($mig['new_key'] ?? ''));
                $action = $mig['action'] ?? 'transfer';
                if ($oldKey !== '' && $oldKey !== $newKey && $action === 'delete') {
                    $nsmIds = \DB::table('node_sensor_metric')
                        ->where('node_id', $node->id)
                        ->where('json_key', $oldKey)
                        ->pluck('id');
                    if ($nsmIds->isNotEmpty()) {
                        \App\Models\Lectura::where('node_id', $node->id)
                            ->whereIn('node_sensor_metric_id', $nsmIds)
                            ->delete();
                    }
                }
            }
        }

        Cache::forget('nodes_count');
        Cache::forget('categories_nodos_counts');

        return response()->json($node->load('nodeSensorMetrics.sensor', 'nodeSensorMetrics.metric'), 201);
    }

    public function show(Request $request, $id)
    {
        $isPublic = $request->boolean('public');
        $showCreds = !$isPublic && $this->canSeeCredentials($request);
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $relations = $isPublic
            ? [
                'nodeSensorMetrics.sensor',
                'nodeSensorMetrics.metricUnit',
                'nodeSensorMetrics.metric.units',
                'nodeSensorMetrics.plantilla',
                'nodeSensorMetrics.metric.plantilla',
                'location',
            ]
            : [
                'nodeSensorMetrics.sensor',
                'nodeSensorMetrics.metricUnit',
                'nodeSensorMetrics.metric.units.jsonKeys',
                'nodeSensorMetrics.metric.jsonKeys',
                'nodeSensorMetrics.plantilla',
                'nodeSensorMetrics.metric.plantilla',
                'location',
            ];

        $node = Node::with($relations)->findOrFail($id);

        $lecturas = $node->nodeSensorMetrics->map(function ($nsm) use ($isEn) {
            $sensorName = $nsm->sensor ? ($isEn ? ($nsm->sensor->name_en ?: $nsm->sensor->name) : $nsm->sensor->name) : 'Sensor Integrado';
            $metricName = $nsm->metric ? ($isEn ? ($nsm->metric->name_en ?: $nsm->metric->name) : $nsm->metric->name) : 'Métrica';
            $mUnitObj = $nsm->metricUnit;
            $unitStr = $mUnitObj ? $mUnitObj->unit : ($nsm->metric ? $nsm->metric->unit : '');
            $symbolImage = $nsm->metric ? $nsm->metric->symbol_image : '/symbols/default.webp';
            $selectedUnitId = $nsm->metric_unit_id ?: ($mUnitObj ? $mUnitObj->id : null);

            return [
                'id' => $nsm->id,
                'nsm_id' => $nsm->id,
                'sensor' => $sensorName,
                'sensor_id' => $nsm->sensor_id,
                'metric_id' => $nsm->metric_id,
                'metric_unit_id' => $selectedUnitId,
                'selected_unit_id' => $selectedUnitId,
                'data_type' => $nsm->json_key,
                'subtopic' => $nsm->subtopic ? trim($nsm->subtopic, '/ ') : '',
                'source_unit' => $nsm->source_unit ?? 'Normal',
                'input_mode' => $nsm->source_unit ?? 'Normal',
                'tipo' => $nsm->alias ?: $metricName,
                'tipo_es' => $nsm->alias ?: ($nsm->metric ? $nsm->metric->name : $metricName),
                'tipo_en' => $nsm->alias ?: ($nsm->metric ? ($nsm->metric->name_en ?: $nsm->metric->name) : $metricName),
                'alias' => $nsm->alias,
                'description' => $nsm->description,
                'unidad' => $unitStr,
                'symbol_image' => $symbolImage,
                'icono' => $symbolImage,
                'min_expected' => $nsm->min_expected !== null ? $nsm->min_expected : ($mUnitObj && $mUnitObj->min_expected !== null ? $mUnitObj->min_expected : ($nsm->metric ? $nsm->metric->min_expected : null)),
                'max_expected' => $nsm->max_expected !== null ? $nsm->max_expected : ($mUnitObj && $mUnitObj->max_expected !== null ? $mUnitObj->max_expected : ($nsm->metric ? $nsm->metric->max_expected : null)),
                'plantilla_id' => $nsm->plantilla_id ?: ($nsm->metric ? $nsm->metric->plantilla_id : null),
                            'is_simulated' => (bool)($nsm->is_simulated ?? false),
                'plantilla'    => $nsm->plantilla ?: ($nsm->metric ? $nsm->metric->plantilla : null),
                'metric_name'  => $nsm->metric ? $nsm->metric->name : null,
                'is_string'    => ($nsm->metric && in_array(strtolower(trim($nsm->metric->name)), ['string', 'texto', 'cadena'])),
                'available_units' => $nsm->metric && $nsm->metric->relationLoaded('units') ? $nsm->metric->units : ($nsm->metric ? $nsm->metric->units()->get() : [])
            ];
        });

        $sensorCards = $isPublic ? collect([]) : $node->nodeSensorMetrics->groupBy('sensor_id')->map(function ($group) use ($isEn) {
            $firstNsm = $group->first();
            $sensor = $firstNsm ? $firstNsm->sensor : null;
            $sName = $sensor ? ($isEn ? ($sensor->name_en ?: $sensor->name) : $sensor->name) : 'Sensor';

            return [
                'id' => $sensor ? $sensor->id : null,
                'name' => $sName,
                'name_es' => $sensor ? $sensor->name : '',
                'name_en' => $sensor ? ($sensor->name_en ?: $sensor->name) : '',
                'code' => $sensor ? $sensor->code : '',
                'brand' => $sensor ? $sensor->brand : '',
                'description' => $sensor ? $sensor->description : '',
                'subtopic' => $firstNsm && $firstNsm->subtopic ? trim($firstNsm->subtopic, '/ ') : '',
                'metrics' => $group->map(function ($nsm) use ($isEn) {
                    $m = $nsm->metric;
                    $mUnitObj = $nsm->metricUnit;
                    $selectedUnitId = $nsm->metric_unit_id ?: ($mUnitObj ? $mUnitObj->id : null);
                    $unitStr = $mUnitObj ? $mUnitObj->unit : ($m ? $m->unit : '');
                    $mName = $m ? ($isEn ? ($m->name_en ?: $m->name) : $m->name) : '';

                    $availableKeys = $m ? $m->jsonKeys->map(fn($k) => [
                        'id' => $k->id,
                        'key_name' => $k->key_name,
                        'is_standard' => (bool)$k->is_standard
                    ])->values()->toArray() : [];
                    $availableUnits = $m && $m->units ? $m->units->map(fn($u) => [
                        'id' => $u->id,
                        'name' => $isEn ? ($u->name_en ?: $u->name) : $u->name,
                        'name_es' => $u->name,
                        'name_en' => $u->name_en ?: $u->name,
                        'unit' => $u->unit,
                        'min_expected' => $u->min_expected,
                        'max_expected' => $u->max_expected,
                        'json_keys' => $u->jsonKeys
                    ])->values()->toArray() : [];

                    $minExp = $nsm->min_expected !== null ? $nsm->min_expected : ($mUnitObj && $mUnitObj->min_expected !== null ? $mUnitObj->min_expected : ($m ? $m->min_expected : null));
                    $maxExp = $nsm->max_expected !== null ? $nsm->max_expected : ($mUnitObj && $mUnitObj->max_expected !== null ? $mUnitObj->max_expected : ($m ? $m->max_expected : null));

                    return [
                        'id' => $nsm->id,
                        'metric_id' => $nsm->metric_id,
                        'metric_unit_id' => $selectedUnitId,
                        'selected_unit_id' => $selectedUnitId,
                        'name' => $mName,
                        'name_es' => $m ? $m->name : '',
                        'name_en' => $m ? ($m->name_en ?: $m->name) : '',
                        'alias' => $nsm->alias,
                        'description' => $nsm->description,
                        'unit' => $unitStr,
                        'symbol_image' => $m ? $m->symbol_image : '/symbols/default.webp',
                        'json_key' => $nsm->json_key,
                        'subtopic' => $nsm->subtopic ? trim($nsm->subtopic, '/ ') : '',
                        'source_unit' => $nsm->source_unit ?? 'Normal',
                        'input_mode' => $nsm->source_unit ?? 'Normal',
                        'min_expected' => $minExp,
                        'max_expected' => $maxExp,
                        'plantilla_id' => $nsm->plantilla_id ?: ($m ? $m->metric->plantilla_id ?? $m->plantilla_id : null),
                            'is_simulated' => (bool)($nsm->is_simulated ?? false),
                        'plantilla' => $nsm->plantilla ?: ($m ? $m->plantilla : null),
                        'available_units' => $availableUnits,
                        'available_keys' => $availableKeys
                    ];
                })->values()
            ];
        })->values();

        $nombreLocalized = $isEn ? ($node->nombre_en ?: $node->nombre) : $node->nombre;
        $locEs = $node->location->nombre ?? 'Campus Uleam Manta';
        $locEn = $node->location->nombre_en ?? $locEs;
        $ubicacionLocalized = $isEn ? (!empty($locEn) ? $locEn : $locEs) : $locEs;

        return response()->json([
            'id' => (string)$node->id,
            'nombre' => $nombreLocalized,
            'nombre_es' => $node->nombre,
            'nombre_en' => $node->nombre_en ?? $node->nombre,
            'serial_number' => $node->serial_number,
            'ubicacion_id' => (string)$node->location_id,
            'user_id' => $node->user_id,
            'ubicacion_nombre' => $ubicacionLocalized,
            'ubicacion_nombre_es' => $locEs,
            'ubicacion_nombre_en' => $locEn,
            'latitud' => $node->location->latitud ?? '-0.951389',
            'longitud' => $node->location->longitud ?? '-80.702476',
            'categoria' => $node->categoria,
            'categoria_es' => $node->categoria,
            'lecturas' => $lecturas,
            'sensor_cards' => $sensorCards,
            'estado' => (bool)$node->estado,
            'protocolo' => $node->protocolo ?? 'mqtt',
            'url_api' => $showCreds ? $node->url_api : null,
            'application_key' => $showCreds ? $node->application_key : null,
            'api_key' => $showCreds ? $node->api_key : null,
            'broker' => $showCreds ? $node->broker : null,
            'port' => $showCreds ? $node->port : null,
            'topic_data' => $showCreds ? $node->topic_data : null,
            'client_id' => $showCreds ? $node->client_id : null,
            'username' => $showCreds ? $node->username : null,
            'password' => $showCreds ? $node->password : null,
            'location_slug' => $showCreds ? $node->location_slug : null,
            'use_mqtt_v5' => $showCreds ? $node->use_mqtt_v5 : null,
            'is_simulated' => $showCreds ? $node->is_simulated : null,
            'save_frequency' => (int)($node->save_frequency ?? 30),
            'live_frequency' => (int)($node->live_frequency ?? 60),
            'instability_alert_interval' => $showCreds ? $node->instability_alert_interval : null,
            'plantilla_id' => $node->plantilla_id,
            'is_summary' => false,
        ]);
    }

    public function update(Request $request, $id)
    {
        $request->validate([
            'nombre' => 'required|string',
            'serial_number' => 'required|string|unique:nodes,serial_number,' . $id,
            'ubicacion_id' => 'required',
            'categoria' => 'required|string',
            'sensors' => 'nullable|array',
            'lecturas' => 'nullable|array',
            'protocolo' => 'nullable|string|in:mqtt,api_rest',
            'url_api' => 'nullable|string',
            'application_key' => 'nullable|string',
            'api_key' => 'nullable|string',
            'broker' => 'nullable|string',
            'port' => 'nullable|numeric',
            'topic_data' => 'nullable|string',
            'client_id' => 'nullable|string',
            'username' => 'nullable|string',
            'password' => 'nullable|string',
            'location_slug' => 'nullable|string',
            'use_mqtt_v5' => 'boolean',
            'is_simulated' => 'boolean',
            'save_frequency' => 'nullable|integer|min:0',
            'live_frequency' => 'nullable|integer|min:60|max:600',
            'instability_alert_interval' => 'nullable|integer|min:30',
            'estado' => 'nullable|boolean',
            'plantilla_id' => 'nullable|exists:plantillas,id',
            'user_id' => 'nullable|exists:users,id'
        ]);

        $this->validateNoDuplicateJsonKeysInSameTopic($request);

        $node = Node::findOrFail($id);
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));

        $selectedProtocol = $request->protocolo ?? ($node->protocolo ?? 'mqtt');
        $isApiRest = $selectedProtocol === 'api_rest';

        $authUser = auth('sanctum')->user();
        $assignedUserId = $request->input('user_id') ?: null;
        if ($authUser) {
            $authUser->loadMissing('role');
            $roleName = strtolower(trim($authUser->role->nombre ?? $authUser->role->name ?? ''));
            if (str_contains($roleName, 'estudiante') || str_contains($roleName, 'student')) {
                $assignedUserId = $authUser->id;
            }
        }

        $nodeData = [
            'nombre' => $request->nombre,
            'serial_number' => $request->serial_number,
            'categoria' => $request->categoria,
            'location_id' => $request->ubicacion_id,
            'user_id' => $assignedUserId,
            'estado' => $request->has('estado') ? $request->boolean('estado') : $node->estado,
            'protocolo' => $selectedProtocol,
            'url_api' => $isApiRest ? $request->url_api : null,
            'application_key' => $isApiRest ? ($request->has('application_key') ? ($request->application_key ?: null) : $node->application_key) : null,
            'api_key' => $isApiRest ? ($request->has('api_key') ? ($request->api_key ?: null) : $node->api_key) : null,
            'broker' => $isApiRest ? null : $request->broker,
            'port' => $isApiRest ? null : $request->port,
            'topic_data' => $isApiRest ? null : $request->topic_data,
            'client_id' => $isApiRest ? null : $request->client_id,
            'username' => $isApiRest ? null : $request->username,
            'password' => $isApiRest ? null : ($request->has('password') ? ($request->password ?: null) : $node->password),
            'location_slug' => $request->location_slug,
            'use_mqtt_v5' => $isApiRest ? false : $request->boolean('use_mqtt_v5'),
            'is_simulated' => $request->boolean('is_simulated'),
            'save_frequency' => $request->has('save_frequency') ? (int)$request->save_frequency : 30,
            'live_frequency' => $request->live_frequency ?? 60,
            'instability_alert_interval' => $request->instability_alert_interval ?? 300,
            'plantilla_id' => $request->has('plantilla_id') ? $request->plantilla_id : $node->plantilla_id
        ];

        $nodeData = $this->processBilingualNode($nodeData, $lang);

        $oldSaveFreq = (int)$node->save_frequency;
        $node->update($nodeData);

        if ($request->has('migrate_keys') && is_array($request->migrate_keys)) {
            foreach ($request->migrate_keys as $mk) {
                if (!empty($mk['from']) && !empty($mk['to']) && $mk['from'] !== $mk['to']) {
                    Lectura::where('node_id', $node->id)
                        ->where('data_type', $mk['from'])
                        ->update(['data_type' => $mk['to']]);
                }
            }
        }

        if ($oldSaveFreq !== (int)($node->save_frequency)) {
            \Illuminate\Support\Facades\Cache::forget('last_save_time_node_' . $node->id);
        }

        $this->saveNodeSensorsAndMetrics($node, $request);

        if ($request->has('json_key_migrations') && is_array($request->json_key_migrations)) {
            foreach ($request->json_key_migrations as $mig) {
                $oldKey = trim((string)($mig['old_key'] ?? ''));
                $newKey = trim((string)($mig['new_key'] ?? ''));
                $action = $mig['action'] ?? 'transfer';
                if ($oldKey !== '' && $oldKey !== $newKey && $action === 'delete') {
                    $nsmIds = \DB::table('node_sensor_metric')
                        ->where('node_id', $node->id)
                        ->where('json_key', $oldKey)
                        ->pluck('id');
                    if ($nsmIds->isNotEmpty()) {
                        \App\Models\Lectura::where('node_id', $node->id)
                            ->whereIn('node_sensor_metric_id', $nsmIds)
                            ->delete();
                    }
                }
            }
        }

        Cache::forget('nodes_count');
        Cache::forget('categories_nodos_counts');

        return response()->json($node->load('nodeSensorMetrics.sensor', 'nodeSensorMetrics.metric'));
    }

    public function destroy($id)
    {
        $node = Node::findOrFail($id);
        $node->delete();

        if ($request->has('json_key_migrations') && is_array($request->json_key_migrations)) {
            foreach ($request->json_key_migrations as $mig) {
                $oldKey = trim((string)($mig['old_key'] ?? ''));
                $newKey = trim((string)($mig['new_key'] ?? ''));
                $action = $mig['action'] ?? 'transfer';
                if ($oldKey !== '' && $oldKey !== $newKey && $action === 'delete') {
                    $nsmIds = \DB::table('node_sensor_metric')
                        ->where('node_id', $node->id)
                        ->where('json_key', $oldKey)
                        ->pluck('id');
                    if ($nsmIds->isNotEmpty()) {
                        \App\Models\Lectura::where('node_id', $node->id)
                            ->whereIn('node_sensor_metric_id', $nsmIds)
                            ->delete();
                    }
                }
            }
        }

        Cache::forget('nodes_count');
        Cache::forget('categories_nodos_counts');

        return response()->json(['message' => 'Nodo eliminado correctamente.']);
    }
    public function pollApiNode($id)
    {
        $node = Node::findOrFail($id);
        $res = \App\Services\ExternalApiIngestionService::pollNode($node);
        return response()->json($res);
    }
}

