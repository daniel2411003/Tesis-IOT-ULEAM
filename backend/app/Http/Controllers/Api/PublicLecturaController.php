<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Lectura;
use App\Models\Node;
use Illuminate\Http\Request;
use Carbon\Carbon;
use Illuminate\Support\Facades\Cache;

class PublicLecturaController extends Controller
{
    /**
     * Retorna lecturas históricas agrupadas con estadísticas (Min, Max, Promedio) 
     * con una restricción de máximo 30 días para usuarios del portal público.
     */
    public function historico(Request $request)
    {
        $request->validate([
            'node_id' => 'required_without:serial_number',
            'serial_number' => 'required_without:node_id',
            'periodo' => 'nullable|string|in:24h,7d,15d,30d,90d,custom',
            'fecha_inicio' => 'nullable|date',
            'fecha_fin' => 'nullable|date',
            'intervalo' => 'nullable|integer',
            'clave_mqtt' => 'nullable|string',
            'ref_time' => 'nullable|string'
        ]);

        if ($request->filled('node_id')) {
            $node = Node::find($request->node_id);
        } else {
            $node = Node::where('serial_number', $request->serial_number)->first();
        }

        if (!$node) {
            return response()->json([
                'series' => [],
                'stats' => []
            ]);
        }

        // Definir punto de referencia de tiempo (fijado al presionar botón de rango)
        if ($request->filled('ref_time')) {
            try {
                $now = Carbon::parse($request->ref_time)->timezone('America/Guayaquil');
            } catch (\Exception $e) {
                $now = Carbon::now('America/Guayaquil');
            }
        } else {
            $now = Carbon::now('America/Guayaquil');
        }

        // Definir límite estricto de máximo 90 días atrás
        $maxLimitDate = $now->copy()->subDays(90)->startOfDay();

        $periodo = $request->input('periodo', '30d');
        $endDate = $now->copy();
        switch ($periodo) {
            case 'custom':
                try {
                    $startDate = $request->filled('fecha_inicio')
                        ? Carbon::parse($request->fecha_inicio, 'America/Guayaquil')->startOfDay()
                        : $now->copy()->subDays(7)->startOfDay();
                    $endDate = $request->filled('fecha_fin')
                        ? Carbon::parse($request->fecha_fin, 'America/Guayaquil')->endOfDay()
                        : $now->copy();
                } catch (\Exception $e) {
                    $startDate = $now->copy()->subDays(7)->startOfDay();
                    $endDate = $now->copy();
                }
                if ($endDate->gt($now)) {
                    $endDate = $now->copy();
                }
                if ($startDate->gt($endDate)) {
                    $startDate = $endDate->copy()->startOfDay();
                }
                break;
            case '24h':
                $startDate = $now->copy()->subHours(24);
                break;
            case '7d':
                $startDate = $now->copy()->subDays(7)->startOfDay();
                break;
            case '15d':
                $startDate = $now->copy()->subDays(15)->startOfDay();
                break;
            case '90d':
                $startDate = $now->copy()->subDays(90)->startOfDay();
                break;
            case '30d':
            default:
                $startDate = $now->copy()->subDays(30)->startOfDay();
                break;
        }

        // Garantizar que el rango nunca supere los 90 días de separación
        if ($periodo === 'custom') {
            $maxSpanStart = $endDate->copy()->subDays(90)->startOfDay();
            if ($startDate->lt($maxSpanStart)) {
                $startDate = $maxSpanStart;
            }
        } else if ($startDate->lt($maxLimitDate)) {
            $startDate = $maxLimitDate;
        }

        $startUtc = $startDate->copy();
        $endUtc = $endDate->copy();

        // Intervalo de agrupación en minutos (por defecto 60 min)
        $intervalMinutes = (int) $request->input('intervalo', 60);
        if ($intervalMinutes < 15) $intervalMinutes = 15;
        if ($intervalMinutes > 1440) $intervalMinutes = 1440;
        $seconds = $intervalMinutes * 60;

        $serial = $node->serial_number ?: $node->id;
        $version = (int)(Cache::get('day_ver_node_' . $serial) ?: Cache::get('day_ver_node_' . $node->id, 1));
        $clave = $request->input('clave_mqtt', 'all');
        $refSlot = floor($now->timestamp / 60) * 60; // Slot canónico de 60 segundos
        $customTag = $periodo === 'custom'
            ? '_' . $startUtc->format('Ymd') . '_' . $endUtc->format('Ymd')
            : '';
        $cacheKey = "pub_hist_{$serial}_{$periodo}{$customTag}_{$intervalMinutes}_{$clave}_{$refSlot}_v{$version}";

        if ($request->boolean('refresh')) {
            Cache::forget($cacheKey);
        }

        $cachedData = Cache::remember($cacheKey, 120, function () use ($node, $startUtc, $endUtc, $intervalMinutes, $seconds, $request) {
            $metricItems = collect([]);

            // 1. Cargar desde nodeSensorMetrics (sistema dinámico)
            $nsms = $node->nodeSensorMetrics()->with(['metric', 'metricUnit', 'sensor'])->get();
            foreach ($nsms as $nsm) {
                $metricName = $nsm->alias ?: ($nsm->metric ? ($nsm->metric->name ?? $nsm->metric->nombre ?? $nsm->json_key) : $nsm->json_key);
                $unit = $nsm->metricUnit ? $nsm->metricUnit->unit : ($nsm->metric ? ($nsm->metric->unit ?? $nsm->metric->unidad ?? '') : '');
                $icon = $nsm->metric ? ($nsm->metric->icono ?? $nsm->metric->symbol_image ?? 'general') : 'general';
                $outputFormula = $nsm->metricUnit ? $nsm->metricUnit->output_formula : null;

                $metricItems->push((object)[
                    'id' => $nsm->id,
                    'type' => 'nsm',
                    'clave_mqtt' => $nsm->json_key,
                    'subtopic' => $nsm->subtopic ? trim($nsm->subtopic, '/ ') : null,
                    'sensor_id' => $nsm->sensor_id,
                    'sensor_nombre' => $nsm->sensor ? ($nsm->sensor->name ?? $nsm->sensor->nombre ?? null) : null,
                    'nombre' => $metricName,
                    'unidad' => $unit,
                    'icono' => $icon,
                    'output_formula' => $outputFormula
                ]);
            }

            // 2. Cargar desde subvariables (sistema legacy)
            foreach ($node->subvariables as $sub) {
                if (!$metricItems->contains('clave_mqtt', $sub->clave_mqtt)) {
                    $metricItems->push((object)[
                        'id' => $sub->id,
                        'type' => 'legacy',
                        'clave_mqtt' => $sub->clave_mqtt,
                        'subtopic' => null,
                        'sensor_id' => null,
                        'sensor_nombre' => null,
                        'nombre' => $sub->nombre,
                        'unidad' => $sub->unidad,
                        'icono' => $sub->icono,
                        'output_formula' => $sub->output_formula ?? null
                    ]);
                }
            }

            if ($request->filled('clave_mqtt')) {
                $metricItems = $metricItems->where('clave_mqtt', $request->clave_mqtt);
            }

            $seriesResult = [];
            $statsResult = [];

            foreach ($metricItems as $item) {
                $clave = $item->clave_mqtt;
                $outFormula = $item->output_formula ?? null;

                $baseQuery = Lectura::where('node_id', $node->id);
                if ($item->type === 'nsm') {
                    $baseQuery->where('node_sensor_metric_id', $item->id);
                } else {
                    $baseQuery->where('subvariable_id', $item->id);
                }

                // 1. Estadísticas globales del período para esta variable
                $globalStats = (clone $baseQuery)
                    ->whereBetween('created_at', [$startUtc, $endUtc])
                    ->selectRaw('AVG(valor) as promedio, MIN(valor) as min_val, MAX(valor) as max_val, COUNT(*) as total')
                    ->first();

                $minRecord = (clone $baseQuery)
                    ->whereBetween('created_at', [$startUtc, $endUtc])
                    ->orderBy('valor', 'asc')
                    ->first();

                $maxRecord = (clone $baseQuery)
                    ->whereBetween('created_at', [$startUtc, $endUtc])
                    ->orderBy('valor', 'desc')
                    ->first();

                $convertedProm = ($globalStats && $globalStats->total > 0 && $globalStats->promedio !== null)
                    ? (float)$globalStats->promedio
                    : null;
                $convertedMin = $minRecord
                    ? (float)$minRecord->valor
                    : null;
                $convertedMax = $maxRecord
                    ? (float)$maxRecord->valor
                    : null;

                $statData = [
                    'tipo' => $item->nombre,
                    'unidad' => $item->unidad,
                    'icono' => $item->icono,
                    'promedio' => $convertedProm !== null ? (float)$convertedProm : null,
                    'min' => $convertedMin !== null ? (float)$convertedMin : null,
                    'min_fecha' => $minRecord ? Carbon::parse($minRecord->created_at)->setTimezone('America/Guayaquil')->format('d/m/Y H:i:s') : '--',
                    'max' => $convertedMax !== null ? (float)$convertedMax : null,
                    'max_fecha' => $maxRecord ? Carbon::parse($maxRecord->created_at)->setTimezone('America/Guayaquil')->format('d/m/Y H:i:s') : '--',
                    'total' => $globalStats ? (int)$globalStats->total : 0
                ];

                if ($item->type === 'nsm') {
                    $statsResult["nsm_{$item->id}"] = $statData;
                    $statsResult["{$item->id}"] = $statData;
                    if (!empty($item->subtopic)) {
                        $cleanSub = trim($item->subtopic, '/ ');
                        $statsResult["{$cleanSub}::{$clave}"] = $statData;
                        $statsResult["{$cleanSub}/{$clave}"] = $statData;
                        $statsResult["{$clave}_{$cleanSub}"] = $statData;
                    }
                    if (!empty($item->sensor_id)) {
                        $statsResult["sensor_{$item->sensor_id}_{$clave}"] = $statData;
                    }
                } else {
                    $statsResult["sub_{$item->id}"] = $statData;
                }

                if (!isset($statsResult[$clave]) || empty($item->subtopic)) {
                    $statsResult[$clave] = $statData;
                }

                // 2. Consulta agrupada en bloques de $intervalMinutes usando hora local de Ecuador (America/Guayaquil)
                $rows = (clone $baseQuery)
                    ->whereBetween('created_at', [$startUtc, $endUtc])
                    ->orderBy('created_at', 'asc')
                    ->get();

                $buckets = [];
                foreach ($rows as $l) {
                    $dt = Carbon::parse($l->created_at)->setTimezone('America/Guayaquil');
                    $timestamp = $dt->timestamp;

                    if ($intervalMinutes >= 1440) {
                        $bucketTimestamp = $dt->copy()->startOfDay()->timestamp;
                    } else {
                        $dayStart = $dt->copy()->startOfDay()->timestamp;
                        $secondsFromDayStart = $timestamp - $dayStart;
                        $bucketSeconds = floor($secondsFromDayStart / $seconds) * $seconds;
                        $bucketTimestamp = $dayStart + $bucketSeconds;
                    }

                    if (!isset($buckets[$bucketTimestamp])) {
                        $buckets[$bucketTimestamp] = ['vals' => []];
                    }
                    $convertedVal = (float)$l->valor;
                    $buckets[$bucketTimestamp]['vals'][] = $convertedVal;
                }

                $series = [];
                if ($intervalMinutes >= 1440) {
                    // Generar exactamente 30 puntos diarios (ventana continua de 30 días hasta hoy en hora de Ecuador)
                    $nowDay = Carbon::now('America/Guayaquil')->startOfDay();
                    $startDay = $nowDay->copy()->subDays(29);

                    for ($d = $startDay->copy(); $d->lte($nowDay); $d->addDay()) {
                        $ts = $d->timestamp;
                        $label = $d->format('d/m/Y');
                        $startStr = $d->copy()->startOfDay()->format('d/m/Y 00:00:00');
                        $endStr = $d->copy()->endOfDay()->format('d/m/Y 23:59:59');

                        if (isset($buckets[$ts]) && count($buckets[$ts]['vals']) > 0) {
                            $vals = $buckets[$ts]['vals'];
                            $avg = array_sum($vals) / count($vals);
                            $minVal = min($vals);
                            $maxVal = max($vals);
                            $series[] = [
                                'valor' => (float)$avg,
                                'min' => (float)$minVal,
                                'max' => (float)$maxVal,
                                'fecha' => $d->toIso8601String(),
                                'label' => $label,
                                'inicio_intervalo' => $startStr,
                                'fin_intervalo' => $endStr,
                                'has_data' => true
                            ];
                        } else {
                            // Día sin lecturas registradas: marcar sin datos
                            $series[] = [
                                'valor' => null,
                                'min' => null,
                                'max' => null,
                                'fecha' => $d->toIso8601String(),
                                'label' => $label,
                                'inicio_intervalo' => $startStr,
                                'fin_intervalo' => $endStr,
                                'has_data' => false
                            ];
                        }
                    }
                } else {
                    // Para agrupaciones intradía (1h, 5h, 12h) utilizadas en exportaciones CSV
                    ksort($buckets);
                    foreach ($buckets as $ts => $bData) {
                        if (count($bData['vals']) > 0) {
                            $bDate = Carbon::createFromTimestamp($ts, 'America/Guayaquil');
                            $bDateEnd = $bDate->copy()->addMinutes($intervalMinutes)->subSecond();
                            $label = $bDate->format('d/m/Y H:i');
                            $vals = $bData['vals'];
                            $avg = array_sum($vals) / count($vals);
                            $minVal = min($vals);
                            $maxVal = max($vals);
                            $series[] = [
                                'valor' => (float)$avg,
                                'min' => (float)$minVal,
                                'max' => (float)$maxVal,
                                'fecha' => $bDate->toIso8601String(),
                                'label' => $label,
                                'inicio_intervalo' => $bDate->format('d/m/Y H:i:s'),
                                'fin_intervalo' => $bDateEnd->format('d/m/Y H:i:s'),
                                'has_data' => true
                            ];
                        }
                    }
                }

                if ($item->type === 'nsm') {
                    $seriesResult["nsm_{$item->id}"] = $series;
                    $seriesResult["{$item->id}"] = $series;
                    if (!empty($item->subtopic)) {
                        $cleanSub = trim($item->subtopic, '/ ');
                        $seriesResult["{$cleanSub}::{$clave}"] = $series;
                        $seriesResult["{$cleanSub}/{$clave}"] = $series;
                        $seriesResult["{$clave}_{$cleanSub}"] = $series;
                    }
                    if (!empty($item->sensor_id)) {
                        $seriesResult["sensor_{$item->sensor_id}_{$clave}"] = $series;
                    }
                } else {
                    $seriesResult["sub_{$item->id}"] = $series;
                }

                if (!isset($seriesResult[$clave]) || empty($item->subtopic)) {
                    $seriesResult[$clave] = $series;
                }
            }

            return [
                'series' => $seriesResult,
                'stats' => $statsResult
            ];
        });

        return response()->json($cachedData);
    }
}
