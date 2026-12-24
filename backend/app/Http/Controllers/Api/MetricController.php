<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Metric;
use App\Models\MetricUnit;
use App\Models\MetricJsonKey;
use App\Models\Node;
use App\Models\NodeSensorMetric;
use App\Services\TranslationService;
use App\Services\UnitConverterService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class MetricController extends Controller
{
    private function formatMetricResponse(Metric $metric, bool $isEn)
    {
        $metric->load(['units.jsonKeys', 'jsonKeys']);
        $nameLocalized = $isEn ? (!empty($metric->name_en) ? $metric->name_en : $metric->name) : $metric->name;

        $firstUnit = $metric->units->first();

        // Accumulate json keys from all units plus base metric
        $allJsonKeys = collect();
        foreach ($metric->units as $u) {
            foreach ($u->jsonKeys as $jk) {
                if (!$allJsonKeys->contains('id', $jk->id)) {
                    $allJsonKeys->push($jk);
                }
            }
        }
        foreach ($metric->jsonKeys as $jk) {
            if (!$allJsonKeys->contains('id', $jk->id)) {
                $allJsonKeys->push($jk);
            }
        }

        return [
            'id'           => $metric->id,
            'name'         => $nameLocalized,
            'name_es'      => $metric->name,
            'name_en'      => $metric->name_en ?: $metric->name,
            'unit'         => $firstUnit ? $firstUnit->unit : ($metric->unit ?? ''),
            'base_unit'    => $metric->base_unit,
            'symbol_image' => $metric->symbol_image ?: '/symbols/default.webp',
            'min_expected' => $firstUnit ? $firstUnit->min_expected : $metric->min_expected,
            'max_expected' => $firstUnit ? $firstUnit->max_expected : $metric->max_expected,
            'units'        => $metric->units->map(function ($u) use ($isEn) {
                return [
                    'id'             => $u->id,
                    'name'           => $isEn ? ($u->name_en ?: $u->name) : $u->name,
                    'name_es'        => $u->name,
                    'name_en'        => $u->name_en ?: $u->name,
                    'unit'           => $u->unit,
                    'input_formula'  => $u->input_formula,
                    'output_formula' => $u->output_formula,
                    'min_expected'   => $u->min_expected,
                    'max_expected'   => $u->max_expected,
                    'json_keys'      => $u->jsonKeys
                ];
            }),
            'json_keys'    => $allJsonKeys
        ];
    }

    public function index(Request $request)
    {
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $metrics = Metric::with(['units.jsonKeys', 'jsonKeys'])->orderBy('id', 'asc')->get();

        $mapped = $metrics->map(fn($m) => $this->formatMetricResponse($m, $isEn));

        return response()->json($mapped);
    }

    public function store(Request $request)
    {
        $request->validate([
            'name'         => 'required|string|max:255',
            'base_unit'    => 'nullable|string',
            'symbol_image' => 'nullable|string',
            'units'        => 'nullable|array'
        ]);

        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');
        $rawName = trim($request->name);

        if ($isEn) {
            $nameEn = $rawName;
            $nameEs = TranslationService::translate($rawName, 'en', 'es') ?: $rawName;
        } else {
            $nameEs = $rawName;
            $nameEn = TranslationService::translate($rawName, 'es', 'en') ?: $rawName;
        }

        $symbol = $request->symbol_image ?: '/symbols/default.webp';
        $baseUnit = !empty($request->base_unit) ? trim($request->base_unit) : null;

        $metric = Metric::where('name', 'ILIKE', $nameEs)
            ->orWhere('name_en', 'ILIKE', $nameEs)
            ->orWhere('name', 'ILIKE', $nameEn)
            ->orWhere('name_en', 'ILIKE', $nameEn)
            ->first();

        if (!$metric) {
            $metric = Metric::create([
                'name'         => $nameEs,
                'name_en'      => $nameEn,
                'unit'         => '',
                'base_unit'    => $baseUnit,
                'symbol_image' => $symbol
            ]);
        } else {
            $metric->base_unit = $baseUnit;
            if ($symbol !== '/symbols/default.webp') {
                $metric->symbol_image = $symbol;
            }
            $metric->save();
        }

        // Process units / subvariables
        if ($request->has('units') && is_array($request->units)) {
            foreach ($request->units as $uData) {
                $uName = trim($uData['name'] ?? '');
                $uUnit = trim($uData['unit'] ?? '');
                if (empty($uName) && empty($uUnit)) continue;

                if ($isEn) {
                    $uNameEn = $uName;
                    $uNameEs = TranslationService::translate($uName, 'en', 'es') ?: $uName;
                } else {
                    $uNameEs = $uName;
                    $uNameEn = TranslationService::translate($uName, 'es', 'en') ?: $uName;
                }

                $minExp = isset($uData['min_expected']) && $uData['min_expected'] !== '' ? floatval($uData['min_expected']) : null;
                $maxExp = isset($uData['max_expected']) && $uData['max_expected'] !== '' ? floatval($uData['max_expected']) : null;
                $inputFormula  = UnitConverterService::sanitizeFormula($uData['input_formula'] ?? null);
                $outputFormula = UnitConverterService::sanitizeFormula($uData['output_formula'] ?? null);

                $unitModel = MetricUnit::firstOrCreate(
                    [
                        'metric_id' => $metric->id,
                        'unit'      => $uUnit
                    ],
                    [
                        'name'           => $uNameEs ?: $nameEs,
                        'name_en'        => $uNameEn ?: $nameEn,
                        'input_formula'  => $inputFormula,
                        'output_formula' => $outputFormula,
                        'min_expected'   => $minExp,
                        'max_expected'   => $maxExp
                    ]
                );

                $unitModel->update([
                    'name'           => $uNameEs ?: $nameEs,
                    'name_en'        => $uNameEn ?: $nameEn,
                    'unit'           => $uUnit,
                    'input_formula'  => $inputFormula,
                    'output_formula' => $outputFormula,
                    'min_expected'   => $minExp,
                    'max_expected'   => $maxExp
                ]);

                // Create json keys for this unit
                if (!empty($uData['json_keys']) && is_array($uData['json_keys'])) {
                    $stdKey = strtolower(trim($uData['standard_json_key'] ?? ''));
                    foreach ($uData['json_keys'] as $jkData) {
                        $keyName = is_string($jkData) ? trim($jkData) : trim($jkData['key_name'] ?? '');
                        if (empty($keyName)) continue;

                        $isStd = is_array($jkData) ? !empty($jkData['is_standard']) : (strtolower($keyName) === $stdKey);

                        MetricJsonKey::create([
                            'metric_id'      => $metric->id,
                            'metric_unit_id' => $unitModel->id,
                            'key_name'       => strtolower($keyName),
                            'is_standard'    => $isStd
                        ]);
                    }
                }
            }
        }

        return response()->json($this->formatMetricResponse($metric, $isEn), 201);
    }

    public function show(Request $request, $id)
    {
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $metric = Metric::with(['units.jsonKeys', 'jsonKeys'])->findOrFail($id);

        return response()->json($this->formatMetricResponse($metric, $isEn));
    }

    public function update(Request $request, $id)
    {
        $request->validate([
            'name'         => 'required|string|max:255',
            'base_unit'    => 'nullable|string',
            'symbol_image' => 'nullable|string',
            'units'        => 'nullable|array'
        ]);

        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');
        $rawName = trim($request->name);

        if ($isEn) {
            $nameEn = $rawName;
            $nameEs = TranslationService::translate($rawName, 'en', 'es') ?: $rawName;
        } else {
            $nameEs = $rawName;
            $nameEn = TranslationService::translate($rawName, 'es', 'en') ?: $rawName;
        }

        $metric = Metric::findOrFail($id);

        $newSymbol = $request->has('symbol_image') ? $request->symbol_image : null;
        if ($newSymbol && str_starts_with($newSymbol, 'data:')) {
            $newSymbol = null;
        }

        if ($newSymbol !== null && $newSymbol !== $metric->symbol_image) {
            if ($metric->symbol_image && str_starts_with($metric->symbol_image, '/symbols/') && $metric->symbol_image !== '/symbols/default.webp') {
                $oldPath = public_path(ltrim($metric->symbol_image, '/'));
                if (file_exists($oldPath)) {
                    @unlink($oldPath);
                }
            }
            $metric->symbol_image = $newSymbol;
        }

        $metric->name = $nameEs;
        $metric->name_en = $nameEn;
        $metric->base_unit = !empty($request->base_unit) ? trim($request->base_unit) : null;
        $metric->save();

        // Update units / subvariables if provided
        if ($request->has('units') && is_array($request->units)) {
            $existingUnitIds = $metric->units->pluck('id')->toArray();
            $incomingUnitIds = [];

            foreach ($request->units as $uData) {
                $uName = trim($uData['name'] ?? '');
                $uUnit = trim($uData['unit'] ?? '');
                if (empty($uName) && empty($uUnit)) continue;

                if ($isEn) {
                    $uNameEn = $uName;
                    $uNameEs = TranslationService::translate($uName, 'en', 'es') ?: $uName;
                } else {
                    $uNameEs = $uName;
                    $uNameEn = TranslationService::translate($uName, 'es', 'en') ?: $uName;
                }

                $minExp = isset($uData['min_expected']) && $uData['min_expected'] !== '' ? floatval($uData['min_expected']) : null;
                $maxExp = isset($uData['max_expected']) && $uData['max_expected'] !== '' ? floatval($uData['max_expected']) : null;
                $inputFormula  = UnitConverterService::sanitizeFormula($uData['input_formula'] ?? null);
                $outputFormula = UnitConverterService::sanitizeFormula($uData['output_formula'] ?? null);

                $unitId = $uData['id'] ?? null;
                if ($unitId && in_array($unitId, $existingUnitIds)) {
                    $unitModel = MetricUnit::find($unitId);
                    $unitModel->update([
                        'name'           => $uNameEs,
                        'name_en'        => $uNameEn,
                        'unit'           => $uUnit,
                        'input_formula'  => $inputFormula,
                        'output_formula' => $outputFormula,
                        'min_expected'   => $minExp,
                        'max_expected'   => $maxExp
                    ]);
                } else {
                    $unitModel = MetricUnit::create([
                        'metric_id'      => $metric->id,
                        'name'           => $uNameEs,
                        'name_en'        => $uNameEn,
                        'unit'           => $uUnit,
                        'input_formula'  => $inputFormula,
                        'output_formula' => $outputFormula,
                        'min_expected'   => $minExp,
                        'max_expected'   => $maxExp
                    ]);
                }
                $incomingUnitIds[] = $unitModel->id;

                // Sync JSON keys for this unit
                if (isset($uData['json_keys']) && is_array($uData['json_keys'])) {
                    $stdKeyName = strtolower(trim($uData['standard_json_key'] ?? ''));

                    // Remove missing keys for this unit or unassigned keys of this metric
                    $existingKeys = MetricJsonKey::where('metric_id', $metric->id)
                        ->where(function($q) use ($unitModel) {
                            $q->where('metric_unit_id', $unitModel->id)->orWhereNull('metric_unit_id');
                        })->get();

                    $incomingKeyNames = [];

                    foreach ($uData['json_keys'] as $jkData) {
                        $kName = strtolower(trim(is_string($jkData) ? $jkData : ($jkData['key_name'] ?? '')));
                        if (empty($kName)) continue;

                        $isStd = is_array($jkData) ? !empty($jkData['is_standard']) : ($kName === $stdKeyName);
                        if (empty($stdKeyName) && count($incomingKeyNames) === 0) {
                            $isStd = true; // Fallback first key is standard
                        }

                        $incomingKeyNames[] = $kName;

                        $keyObj = MetricJsonKey::firstOrCreate(
                            ['metric_id' => $metric->id, 'key_name' => $kName],
                            ['metric_unit_id' => $unitModel->id, 'is_standard' => $isStd]
                        );

                        $keyObj->update([
                            'metric_unit_id' => $unitModel->id,
                            'is_standard'    => $isStd
                        ]);
                    }

                    // Delete keys removed from this unit
                    foreach ($existingKeys as $ek) {
                        if (!in_array($ek->key_name, $incomingKeyNames)) {
                            $ek->delete();
                        }
                    }
                }
            }

            // Remove units that were deleted in the UI
            $toDelete = array_diff($existingUnitIds, $incomingUnitIds);
            if (!empty($toDelete)) {
                MetricUnit::whereIn('id', $toDelete)->delete();
            }
        }

        return response()->json($this->formatMetricResponse($metric, $isEn));
    }

    public function uploadSymbol(Request $request, $id)
    {
        $request->validate([
            'image' => 'required|file|mimes:jpeg,jpg,png,gif,webp,bmp,svg|max:5120'
        ]);

        $metric = Metric::findOrFail($id);
        $file = $request->file('image');
        $ext  = strtolower($file->getClientOriginalExtension());
        $filename = 'symbol_' . $metric->id . '_' . time() . '.webp';

        $symbolsDir = public_path('symbols');
        if (!file_exists($symbolsDir)) {
            mkdir($symbolsDir, 0755, true);
        }

        $destPath = $symbolsDir . DIRECTORY_SEPARATOR . $filename;

        if ($ext === 'svg') {
            $filename = 'symbol_' . $metric->id . '_' . time() . '.svg';
            $destPath = $symbolsDir . DIRECTORY_SEPARATOR . $filename;
            $file->move($symbolsDir, $filename);
            $publicPath = '/symbols/' . $filename;
        } elseif ($ext === 'webp') {
            $file->move($symbolsDir, $filename);
            $publicPath = '/symbols/' . $filename;
        } else {
            $tempPath = $file->getRealPath();
            $sourceImage = match($ext) {
                'jpg', 'jpeg' => imagecreatefromjpeg($tempPath),
                'png'         => imagecreatefrompng($tempPath),
                'gif'         => imagecreatefromgif($tempPath),
                'bmp'         => imagecreatefrombmp($tempPath),
                default       => imagecreatefromjpeg($tempPath),
            };

            if ($sourceImage === false) {
                return response()->json(['error' => 'No se pudo procesar la imagen.'], 422);
            }

            if ($ext === 'png') {
                $width  = imagesx($sourceImage);
                $height = imagesy($sourceImage);
                $bg = imagecreatetruecolor($width, $height);
                $white = imagecolorallocate($bg, 255, 255, 255);
                imagefill($bg, 0, 0, $white);
                imagecopy($bg, $sourceImage, 0, 0, 0, 0, $width, $height);
                imagedestroy($sourceImage);
                $sourceImage = $bg;
            }

            imagewebp($sourceImage, $destPath, 90);
            imagedestroy($sourceImage);

            $publicPath = '/symbols/' . $filename;
        }

        if ($metric->symbol_image && str_starts_with($metric->symbol_image, '/symbols/') && $metric->symbol_image !== '/symbols/default.webp') {
            $oldPath = public_path(ltrim($metric->symbol_image, '/'));
            if (file_exists($oldPath) && $oldPath !== $destPath) {
                @unlink($oldPath);
            }
        }

        $metric->update(['symbol_image' => $publicPath]);

        return response()->json([
            'symbol_image' => $publicPath,
            'message'      => 'Imagen actualizada correctamente.'
        ]);
    }

    public function truncateAll()
    {
        try {
            DB::beginTransaction();

            $driver = DB::getDriverName();

            // 1. Desvincular lecturas sin borrar historial para no bloquear ni violar restricciones
            if (Schema::hasTable('lecturas') && Schema::hasColumn('lecturas', 'node_sensor_metric_id')) {
                DB::table('lecturas')->whereNotNull('node_sensor_metric_id')->update(['node_sensor_metric_id' => null]);
            }

            // 2. Eliminar dependencias en orden inverso de claves foráneas
            if (Schema::hasTable('node_sensor_metric')) {
                DB::table('node_sensor_metric')->delete();
            }
            if (Schema::hasTable('metric_sensor')) {
                DB::table('metric_sensor')->delete();
            }
            if (Schema::hasTable('metric_json_keys')) {
                DB::table('metric_json_keys')->delete();
            }
            if (Schema::hasTable('metric_units')) {
                DB::table('metric_units')->delete();
            }
            if (Schema::hasTable('metrics')) {
                DB::table('metrics')->delete();
            }

            // 3. Reiniciar contadores de secuencias según el motor
            $tables = ['metrics', 'metric_units', 'metric_json_keys', 'node_sensor_metric', 'metric_sensor'];
            if ($driver === 'pgsql') {
                foreach ($tables as $tbl) {
                    if (Schema::hasTable($tbl)) {
                        try {
                            DB::statement("SELECT setval(pg_get_serial_sequence('{$tbl}', 'id'), 1, false);");
                        } catch (\Throwable $ignored) {
                            try {
                                DB::statement("ALTER SEQUENCE IF EXISTS {$tbl}_id_seq RESTART WITH 1;");
                            } catch (\Throwable $ignored2) {}
                        }
                    }
                }
            } elseif ($driver === 'mysql') {
                foreach ($tables as $tbl) {
                    if (Schema::hasTable($tbl)) {
                        try {
                            DB::statement("ALTER TABLE `{$tbl}` AUTO_INCREMENT = 1;");
                        } catch (\Throwable $ignored) {}
                    }
                }
            } elseif ($driver === 'sqlite') {
                try {
                    $tblList = "'" . implode("','", $tables) . "'";
                    DB::statement("DELETE FROM sqlite_sequence WHERE name IN ({$tblList});");
                } catch (\Throwable $ignored) {}
            }

            DB::commit();

            // 4. Limpiar archivos de símbolos subidos (excepto default)
            $dir = public_path('symbols');
            if (file_exists($dir) && is_dir($dir)) {
                $files = glob($dir . '/*');
                foreach ($files as $file) {
                    if (is_file($file) && basename($file) !== 'default.webp') {
                        @unlink($file);
                    }
                }
            }

            Cache::flush();

            return response()->json([
                'success' => true,
                'message' => 'Todas las métricas y datos relacionados han sido eliminados correctamente.'
            ]);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Error en truncateAll de MetricController: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'error'   => 'Error al vaciar métricas: ' . $e->getMessage()
            ], 500);
        }
    }

    public function destroyBatch(Request $request)
    {
        $ids = $request->input('ids', []);
        if (!is_array($ids) || count($ids) === 0) {
            return response()->json([
                'success' => false,
                'error'   => 'No se especificaron métricas para eliminar.'
            ], 200);
        }

        // Validar si alguna está ocupada por un nodo
        $occupied = NodeSensorMetric::whereIn('metric_id', $ids)
            ->with(['metric', 'node'])
            ->get();
        if ($occupied->count() > 0) {
            $metricNames = $occupied->pluck('metric.name')->filter()->unique()->values()->all();
            $namesStr = implode(', ', array_slice($metricNames, 0, 3));
            if (count($metricNames) > 3) $namesStr .= '...';
            return response()->json([
                'success' => false,
                'error'   => "No se pueden eliminar las métricas seleccionadas porque algunas ({$namesStr}) están asignadas a nodos activos."
            ], 200);
        }

        $metrics = Metric::whereIn('id', $ids)->get();
        foreach ($metrics as $metric) {
            if ($metric->symbol_image && str_starts_with($metric->symbol_image, '/symbols/') && $metric->symbol_image !== '/symbols/default.webp') {
                $filePath = public_path(ltrim($metric->symbol_image, '/'));
                if (file_exists($filePath)) {
                    @unlink($filePath);
                }
            }
            $metric->delete();
        }

        Cache::flush();
        return response()->json([
            'success' => true,
            'message' => 'Métricas seleccionadas eliminadas correctamente.'
        ]);
    }

    public function destroy($id)
    {
        $metric = Metric::findOrFail($id);

        // Validar si algún nodo está usando esta métrica
        $linkedNodes = Node::whereHas('nodeSensorMetrics', function($q) use ($metric) {
            $q->where('metric_id', $metric->id);
        })->pluck('nombre')->unique()->toArray();

        if (count($linkedNodes) > 0) {
            $nodeNames = implode(', ', array_slice($linkedNodes, 0, 3));
            if (count($linkedNodes) > 3) $nodeNames .= '...';
            return response()->json([
                'success' => false,
                'error'   => "No se puede eliminar la métrica '{$metric->name}' porque está siendo utilizada por uno o más nodos ({$nodeNames})."
            ], 200);
        }

        if ($metric->symbol_image && str_starts_with($metric->symbol_image, '/symbols/') && $metric->symbol_image !== '/symbols/default.webp') {
            $filePath = public_path(ltrim($metric->symbol_image, '/'));
            if (file_exists($filePath)) {
                @unlink($filePath);
            }
        }

        $metric->delete();
        return response()->json([
            'success' => true,
            'message' => 'Métrica eliminada correctamente.'
        ]);
    }
}
