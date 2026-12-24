<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Sensor;
use App\Models\Metric;
use App\Models\Node;
use App\Models\NodeSensorMetric;
use App\Services\TranslationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class SensorController extends Controller
{
    public function index(Request $request)
    {
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $query = Sensor::with(['metrics.units.jsonKeys', 'metrics.jsonKeys']);

        if ($request->has('name') && !empty($request->name)) {
            $search = trim($request->name);
            $query->where(function($q) use ($search) {
                $q->where('name', 'ILIKE', '%' . $search . '%')
                  ->orWhere('name', 'LIKE', '%' . $search . '%')
                  ->orWhere('name_en', 'ILIKE', '%' . $search . '%')
                  ->orWhere('name_en', 'LIKE', '%' . $search . '%')
                  ->orWhere('code', 'ILIKE', '%' . $search . '%')
                  ->orWhere('code', 'LIKE', '%' . $search . '%')
                  ->orWhere('brand', 'ILIKE', '%' . $search . '%')
                  ->orWhere('brand', 'LIKE', '%' . $search . '%');
            });
        }

        $sensors = $query->get();

        $mapped = $sensors->map(function ($s) use ($isEn) {
            $nameLocalized = $isEn ? (!empty($s->name_en) ? $s->name_en : $s->name) : $s->name;

            $metrics = $s->metrics->map(function ($m) use ($isEn) {
                $mNameLocalized = $isEn ? (!empty($m->name_en) ? $m->name_en : $m->name) : $m->name;
                return [
                    'id' => $m->id,
                    'name' => $mNameLocalized,
                    'name_es' => $m->name,
                    'name_en' => $m->name_en ?: $m->name,
                    'unit' => $m->unit,
                    'symbol_image' => $m->symbol_image,
                    'min_expected' => $m->min_expected,
                    'max_expected' => $m->max_expected,
                    'units' => $m->units,
                    'json_keys' => $m->jsonKeys
                ];
            });

            return [
                'id' => $s->id,
                'name' => $nameLocalized,
                'name_es' => $s->name,
                'name_en' => $s->name_en ?: $s->name,
                'code' => $s->code,
                'brand' => $s->brand,
                'description' => $s->description,
                'image' => $s->image,
                'metrics' => $metrics
            ];
        });

        return response()->json($mapped);
    }

    private function generateUniqueSensorCode(?string $sensorName = null, ?int $ignoreId = null): string
    {
        $baseSlug = \Illuminate\Support\Str::slug($sensorName ?? 'SEN');
        $cleanPrefix = strtoupper(substr(preg_replace('/[^A-Za-z0-9]/', '', $baseSlug), 0, 5));
        if (empty($cleanPrefix)) {
            $cleanPrefix = 'SEN';
        }

        do {
            $random = strtoupper(\Illuminate\Support\Str::random(4));
            $code = "{$cleanPrefix}-{$random}";
            $query = Sensor::where('code', $code);
            if ($ignoreId) {
                $query->where('id', '!=', $ignoreId);
            }
        } while ($query->exists());

        return $code;
    }

    private function processSensorImage(Request $request, Sensor $sensor)
    {
        if ($request->has('remove_image') && $request->remove_image) {
            if ($sensor->image) {
                $oldPath = public_path(ltrim($sensor->image, '/'));
                if (file_exists($oldPath) && is_file($oldPath)) {
                    @unlink($oldPath);
                }
            }
            $sensor->update(['image' => null]);
            return;
        }

        if ($request->has('image_base64') && !empty($request->image_base64)) {
            $base64Str = $request->image_base64;
            if (preg_match('/^data:image\/(\w+);base64,/', $base64Str, $type)) {
                $data = substr($base64Str, strpos($base64Str, ',') + 1);
                $ext = strtolower($type[1]);
                $data = base64_decode($data);

                if ($data !== false) {
                    $dir = public_path('sensors_images');
                    if (!file_exists($dir)) {
                        mkdir($dir, 0755, true);
                    }

                    if ($sensor->image) {
                        $oldPath = public_path(ltrim($sensor->image, '/'));
                        if (file_exists($oldPath) && is_file($oldPath)) {
                            @unlink($oldPath);
                        }
                    }

                    $filename = 'sensor_' . $sensor->id . '_' . time() . '.' . $ext;
                    file_put_contents($dir . DIRECTORY_SEPARATOR . $filename, $data);
                    $sensor->update(['image' => '/sensors_images/' . $filename]);
                }
            }
        }
    }

    public function store(Request $request)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'nullable|string|max:255|unique:sensors,code',
            'brand' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'metric_ids' => 'nullable|array',
            'metric_ids.*' => 'exists:metrics,id'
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

        $code = trim($request->code ?? '');
        if (empty($code)) {
            $code = $this->generateUniqueSensorCode($nameEs);
        }

        $sensor = Sensor::create([
            'name' => $nameEs,
            'name_en' => $nameEn,
            'code' => $code,
            'brand' => $request->brand,
            'description' => $request->description
        ]);

        $this->processSensorImage($request, $sensor);

        if ($request->has('metric_ids') && is_array($request->metric_ids)) {
            $sensor->metrics()->sync($request->metric_ids);
        }

        $sensor->load(['metrics.units.jsonKeys', 'metrics.jsonKeys']);

        $nameLocalized = $isEn ? (!empty($sensor->name_en) ? $sensor->name_en : $sensor->name) : $sensor->name;

        return response()->json([
            'id' => $sensor->id,
            'name' => $nameLocalized,
            'name_es' => $sensor->name,
            'name_en' => $sensor->name_en,
            'code' => $sensor->code,
            'brand' => $sensor->brand,
            'description' => $sensor->description,
            'image' => $sensor->image,
            'metrics' => $sensor->metrics
        ], 201);
    }

    public function show(Request $request, $id)
    {
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $sensor = Sensor::with(['metrics.units.jsonKeys', 'metrics.jsonKeys'])->findOrFail($id);
        $nameLocalized = $isEn ? (!empty($sensor->name_en) ? $sensor->name_en : $sensor->name) : $sensor->name;

        return response()->json([
            'id' => $sensor->id,
            'name' => $nameLocalized,
            'name_es' => $sensor->name,
            'name_en' => $sensor->name_en,
            'code' => $sensor->code,
            'brand' => $sensor->brand,
            'description' => $sensor->description,
            'image' => $sensor->image,
            'metrics' => $sensor->metrics
        ]);
    }

    public function update(Request $request, $id)
    {
        $request->validate([
            'name' => 'required|string|max:255',
            'code' => 'nullable|string|max:255|unique:sensors,code,' . $id,
            'brand' => 'nullable|string|max:255',
            'description' => 'nullable|string',
            'metric_ids' => 'nullable|array'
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

        $sensor = Sensor::findOrFail($id);

        $code = trim($request->code ?? '');
        if (empty($code)) {
            $code = $sensor->code ?: $this->generateUniqueSensorCode($nameEs, $sensor->id);
        }

        $sensor->update([
            'name' => $nameEs,
            'name_en' => $nameEn,
            'code' => $code,
            'brand' => $request->brand,
            'description' => $request->description
        ]);

        $this->processSensorImage($request, $sensor);

        if ($request->has('metric_ids')) {
            $sensor->metrics()->sync($request->metric_ids);
        }

        $sensor->load(['metrics.units.jsonKeys', 'metrics.jsonKeys']);

        return response()->json([
            'id' => $sensor->id,
            'name' => $isEn ? ($sensor->name_en ?: $sensor->name) : $sensor->name,
            'name_es' => $sensor->name,
            'name_en' => $sensor->name_en,
            'code' => $sensor->code,
            'brand' => $sensor->brand,
            'description' => $sensor->description,
            'image' => $sensor->image,
            'metrics' => $sensor->metrics
        ]);
    }

    public function truncateAll()
    {
        try {
            DB::beginTransaction();

            $driver = DB::getDriverName();

            // Verificar si existen nodos vinculados a sensores antes de vaciar
            if (Schema::hasTable('node_sensor_metric') && DB::table('node_sensor_metric')->exists()) {
                DB::rollBack();
                return response()->json([
                    'message' => 'No se pueden vaciar los sensores porque existen nodos vinculados a ellos. Desvincula o elimina los nodos primero.'
                ], 409);
            }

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
            if (Schema::hasTable('sensors')) {
                DB::table('sensors')->delete();
            }

            // 3. Reiniciar secuencias según el motor
            $tables = ['sensors', 'metric_sensor', 'node_sensor_metric'];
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

            // Limpiar imágenes subidas de sensores
            $dir = public_path('sensors_images');
            if (file_exists($dir) && is_dir($dir)) {
                $files = glob($dir . '/*');
                foreach ($files as $file) {
                    if (is_file($file)) {
                        @unlink($file);
                    }
                }
            }

            Cache::flush();

            return response()->json([
                'success' => true,
                'message' => 'Todos los sensores y datos relacionados han sido eliminados correctamente.'
            ]);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Error en truncateAll de SensorController: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'error'   => 'Error al vaciar sensores: ' . $e->getMessage()
            ], 500);
        }
    }

    public function destroyBatch(Request $request)
    {
        $ids = $request->input('ids', []);
        if (!is_array($ids) || count($ids) === 0) {
            return response()->json([
                'success' => false,
                'error'   => 'No se especificaron sensores para eliminar.'
            ], 200);
        }

        // Validar si alguno está ocupado por un nodo
        $occupied = NodeSensorMetric::whereIn('sensor_id', $ids)
            ->with(['sensor', 'node'])
            ->get();
        if ($occupied->count() > 0) {
            $sensorNames = $occupied->pluck('sensor.name')->filter()->unique()->values()->all();
            $namesStr = implode(', ', array_slice($sensorNames, 0, 3));
            if (count($sensorNames) > 3) $namesStr .= '...';
            return response()->json([
                'success' => false,
                'error'   => "No se pueden eliminar los sensores seleccionados porque algunos ({$namesStr}) están asignados a nodos activos."
            ], 200);
        }

        $sensors = Sensor::whereIn('id', $ids)->get();
        foreach ($sensors as $sensor) {
            if ($sensor->image) {
                $oldPath = public_path(ltrim($sensor->image, '/'));
                if (file_exists($oldPath) && is_file($oldPath)) {
                    @unlink($oldPath);
                }
            }
            $sensor->delete();
        }

        Cache::flush();
        return response()->json([
            'success' => true,
            'message' => 'Sensores seleccionados eliminados correctamente.'
        ]);
    }

    public function destroy($id)
    {
        $sensor = Sensor::findOrFail($id);

        // Validar si algún nodo está usando este sensor
        $linkedNodes = Node::whereHas('nodeSensorMetrics', function($q) use ($sensor) {
            $q->where('sensor_id', $sensor->id);
        })->pluck('nombre')->unique()->toArray();

        if (count($linkedNodes) > 0) {
            $nodeNames = implode(', ', array_slice($linkedNodes, 0, 3));
            if (count($linkedNodes) > 3) $nodeNames .= '...';
            return response()->json([
                'success' => false,
                'error'   => "No se puede eliminar el sensor '{$sensor->name}' porque está siendo utilizado por uno o más nodos ({$nodeNames})."
            ], 200);
        }

        if ($sensor->image) {
            $oldPath = public_path(ltrim($sensor->image, '/'));
            if (file_exists($oldPath) && is_file($oldPath)) {
                @unlink($oldPath);
            }
        }

        $sensor->delete();
        return response()->json([
            'success' => true,
            'message' => 'Sensor eliminado correctamente.'
        ]);
    }
}
