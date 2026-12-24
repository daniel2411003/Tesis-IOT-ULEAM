<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Node;
use App\Models\NodeAlert;
use App\Models\Lectura;
use App\Models\SubvariableTemplate;
use Carbon\Carbon;
use Illuminate\Http\Request;
use App\Services\UnitConverterService;

class NodeHealthController extends Controller
{
    /**
     * Verificar la salud de todos los nodos activos.
     * Genera alertas por:
     * 1. Nodo offline (sin datos por 5+ minutos)
     * 2. Nodo inestable (>30% de lecturas fuera de rango en el intervalo configurado)
     */
    public function check()
    {
        $nodes = Node::where('estado', true)
            ->with(['nodeSensorMetrics.metric', 'lecturas' => function ($q) {
                $q->latest('created_at')->limit(1);
            }])
            ->get();

        $alertsCreated = 0;
        $now = Carbon::now();

        foreach ($nodes as $node) {
            // ── 1. CHECK OFFLINE ──
            $alertsCreated += $this->checkOffline($node, $now);

            // ── 2. CHECK INSTABILITY ──
            $alertsCreated += $this->checkInstability($node, $now);
        }

        return response()->json([
            'message' => "Health check completado. {$alertsCreated} alertas generadas.",
            'alerts_created' => $alertsCreated,
            'nodes_checked' => $nodes->count(),
            'checked_at' => $now->toDateTimeString()
        ]);
    }

    /**
     * Verifica si un nodo está offline según su live_frequency configurada (con 60s de margen).
     */
    private function checkOffline(Node $node, Carbon $now): int
    {
        $lastReading = $node->lecturas->first();
        $timeoutSeconds = ($node->live_frequency && $node->live_frequency > 0)
            ? (int) $node->live_frequency
            : 300;

        // Si no hay lecturas ni señal en vivo reciente, considerar offline
        $lastLiveTs = \Illuminate\Support\Facades\Cache::get('node_live_last_seen_' . $node->id);
        $lastLiveTime = $lastLiveTs ? Carbon::createFromTimestamp((int) $lastLiveTs) : null;
        $lastDbTime = $lastReading ? Carbon::parse($lastReading->created_at) : null;

        $effectiveLastTime = null;
        if ($lastDbTime && $lastLiveTime) {
            $effectiveLastTime = $lastLiveTime->greaterThan($lastDbTime) ? $lastLiveTime : $lastDbTime;
        } else {
            $effectiveLastTime = $lastLiveTime ?? $lastDbTime;
        }

        $isOffline = true;
        $secondsSinceLastReading = null;
        if ($effectiveLastTime) {
            $secondsSinceLastReading = $effectiveLastTime->diffInSeconds($now);
            $isOffline = $secondsSinceLastReading > ($timeoutSeconds + 60);
        }

        if (!$isOffline) {
            // Si el nodo volvió a estar online, resolver alertas existentes
            NodeAlert::where('node_id', $node->id)
                ->where('type', 'offline')
                ->whereNull('resolved_at')
                ->update(['resolved_at' => $now]);
            return 0;
        }

        // Verificar si ya existe una alerta offline no resuelta para este nodo
        $existingAlert = NodeAlert::where('node_id', $node->id)
            ->where('type', 'offline')
            ->whereNull('resolved_at')
            ->first();

        if ($existingAlert) {
            return 0; // Ya hay una alerta activa, no duplicar
        }

        // Crear nueva alerta
        $minutesAgo = $secondsSinceLastReading !== null
            ? round($secondsSinceLastReading / 60, 1)
            : 999;

        $nodeNameEs = $node->nombre ?: $node->serial_number;
        $nodeNameEn = !empty($node->nombre_en) ? $node->nombre_en : $nodeNameEs;
        $lastReadingStr = $lastReading ? Carbon::parse($lastReading->created_at)->format('d/m/Y H:i:s') : 'Nunca';
        $lastReadingStrEn = $lastReading ? Carbon::parse($lastReading->created_at)->format('d/m/Y H:i:s') : 'Never';

        $totalMins = $secondsSinceLastReading !== null ? (int) floor($secondsSinceLastReading / 60) : null;
        if ($totalMins === null) {
            $durationEs = 'más de 999 minutos';
            $durationEn = 'more than 999 minutes';
        } elseif ($totalMins < 60) {
            $durationEs = $totalMins === 1 ? '1 minuto' : "{$totalMins} minutos";
            $durationEn = $totalMins === 1 ? '1 minute' : "{$totalMins} minutes";
        } elseif ($totalMins < 1440) {
            $hrs = intdiv($totalMins, 60);
            $rem = $totalMins % 60;
            $hrLabelEs = $hrs === 1 ? '1 hora' : "{$hrs} horas";
            $hrLabelEn = $hrs === 1 ? '1 hour' : "{$hrs} hours";
            $durationEs = $rem > 0 ? "{$hrLabelEs} con {$rem} minutos" : $hrLabelEs;
            $durationEn = $rem > 0 ? "{$hrLabelEn} and {$rem} minutes" : $hrLabelEn;
        } else {
            $days = intdiv($totalMins, 1440);
            $durationEs = $days === 1 ? '1 día' : "{$days} días";
            $durationEn = $days === 1 ? '1 day' : "{$days} days";
        }

        $messageEs = $totalMins === null
            ? "El nodo \"{$nodeNameEs}\" aún no ha enviado ninguna lectura."
            : "El nodo \"{$nodeNameEs}\" no ha enviado datos en {$durationEs}. Última lectura: {$lastReadingStr}";
        $messageEn = $totalMins === null
            ? "Node \"{$nodeNameEn}\" has not sent any readings yet."
            : "Node \"{$nodeNameEn}\" has not sent data for {$durationEn}. Last reading: {$lastReadingStrEn}";

        NodeAlert::create([
            'node_id' => $node->id,
            'type' => 'offline',
            'title' => "Nodo sin conexión: {$nodeNameEs}",
            'title_en' => "Node offline: {$nodeNameEn}",
            'message' => $messageEs,
            'message_en' => $messageEn,
            'severity' => 'critical',
            'metadata' => [
                'last_reading_at' => $lastReading ? $lastReading->created_at->toDateTimeString() : null,
                'minutes_offline' => $minutesAgo
            ]
        ]);

        return 1;
    }

    /**
     * Verifica si un nodo tiene inestabilidad en sus lecturas.
     * Un nodo es inestable si >30% de sus lecturas recientes caen fuera del rango esperado.
     */
    private function checkInstability(Node $node, Carbon $now): int
    {
        $intervalSeconds = $node->instability_alert_interval ?? 300;
        $intervalStart = $now->copy()->subSeconds($intervalSeconds);

        $nodeSensorMetrics = $node->nodeSensorMetrics()->with(['metric', 'sensor'])->get();

        if ($nodeSensorMetrics->isEmpty()) {
            return 0;
        }

        $unstableVariables = [];

        foreach ($nodeSensorMetrics as $nsm) {
            $minExpected = $nsm->min_expected !== null ? $nsm->min_expected : ($nsm->metric ? $nsm->metric->min_expected : null);
            $maxExpected = $nsm->max_expected !== null ? $nsm->max_expected : ($nsm->metric ? $nsm->metric->max_expected : null);
            if ($minExpected === null && $maxExpected === null) {
                continue;
            }

            $metricUnitObj = $nsm->metricUnit;
            $targetUnit = $metricUnitObj ? $metricUnitObj->unit : ($nsm->metric ? $nsm->metric->unit : '°C');
            
            $storageUnit = UnitConverterService::getStorageBaseUnit($nsm);

            $readings = Lectura::where(function ($q) use ($node, $nsm) {
                $q->where('node_sensor_metric_id', $nsm->id)
                  ->orWhere(function ($q2) use ($node, $nsm) {
                      $q2->where('node_id', $node->id)->where('subvariable_id', $nsm->id);
                  });
            })
            ->where('created_at', '>=', $intervalStart)
            ->get();

            if ($readings->isEmpty()) {
                continue;
            }

            $belowMin = 0;
            $aboveMax = 0;
            foreach ($readings as $r) {
                $valInUnit = floatval($r->valor);
                if ($minExpected !== null && $valInUnit < $minExpected) {
                    $belowMin++;
                } elseif ($maxExpected !== null && $valInUnit > $maxExpected) {
                    $aboveMax++;
                }
            }
            $outOfRange = $belowMin + $aboveMax;

            $percentage = ($outOfRange / $readings->count()) * 100;

            if ($percentage > 30) {
                $baseNameEs = !empty($nsm->alias)
                    ? $nsm->alias
                    : ($nsm->metric ? $nsm->metric->name : $nsm->json_key);
                $baseNameEn = !empty($nsm->alias)
                    ? $nsm->alias
                    : ($nsm->metric ? ($nsm->metric->name_en ?: $nsm->metric->name) : $nsm->json_key);
                $sensorName = $nsm->sensor ? $nsm->sensor->name : null;
                $sensorNameEn = $nsm->sensor ? ($nsm->sensor->name_en ?: $nsm->sensor->name) : null;

                $varNameEs = $sensorName ? "{$baseNameEs} [{$sensorName}]" : $baseNameEs;
                $varNameEn = $sensorName ? "{$baseNameEn} [{$sensorName}]" : $baseNameEn;

                $direction = ($aboveMax > 0 && $belowMin > 0) ? 'both' : ($aboveMax > 0 ? 'high' : 'low');

                $unstableVariables[] = [
                    'variable' => $varNameEs,
                    'variable_en' => $varNameEn,
                    'sensor' => $sensorName,
                    'metric_label' => $baseNameEs,
                    'metric_label_en' => $baseNameEn,
                    'clave' => $nsm->json_key,
                    'direction' => $direction,
                    'out_of_range_count' => $outOfRange,
                    'total_readings' => $readings->count(),
                    'percentage' => round($percentage, 1),
                    'min_expected' => $minExpected,
                    'max_expected' => $maxExpected
                ];
            }
        }

        if (empty($unstableVariables)) {
            NodeAlert::where('node_id', $node->id)
                ->where('type', 'instability')
                ->whereNull('resolved_at')
                ->update(['resolved_at' => $now]);
            return 0;
        }

        $existingAlert = NodeAlert::where('node_id', $node->id)
            ->where('type', 'instability')
            ->whereNull('resolved_at')
            ->where('created_at', '>=', $intervalStart)
            ->first();

        if ($existingAlert) {
            return 0;
        }

        $varNamesEs = array_map(fn($v) => "{$v['variable']} ({$v['percentage']}% fuera de rango)", $unstableVariables);
        $varListEs = implode(', ', $varNamesEs);

        $varNamesEn = array_map(fn($v) => "{$v['variable_en']} ({$v['percentage']}% out of range)", $unstableVariables);
        $varListEn = implode(', ', $varNamesEn);

        $nodeNameEs = $node->nombre ?: $node->serial_number;
        $nodeNameEn = !empty($node->nombre_en) ? $node->nombre_en : $nodeNameEs;

        NodeAlert::create([
            'node_id' => $node->id,
            'type' => 'instability',
            'title' => "Inestabilidad en nodo: {$nodeNameEs}",
            'title_en' => "Instability in node: {$nodeNameEn}",
            'message' => "El nodo \"{$nodeNameEs}\" presenta inestabilidad en:",
            'message_en' => "Node \"{$nodeNameEn}\" shows instability in:",
            'severity' => 'warning',
            'metadata' => [
                'unstable_variables' => $unstableVariables,
                'interval_seconds' => $intervalSeconds
            ]
        ]);

        return 1;
    }
}
