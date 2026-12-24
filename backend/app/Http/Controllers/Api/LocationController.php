<?php

namespace App\Http\Controllers\Api;

use App\Http\Controllers\Controller;
use App\Models\Location;
use App\Services\TranslationService;
use Illuminate\Http\Request;
use Illuminate\Support\Facades\DB;
use Illuminate\Support\Facades\Schema;
use Illuminate\Support\Facades\Cache;
use Illuminate\Support\Facades\Log;

class LocationController extends Controller
{
    private function processBilingualData(array $data, string $lang, Request $request = null): array
    {
        $isEn = str_starts_with(strtolower($lang), 'en');

        $nombreInput = $data['nombre'] ?? '';
        $descInput = $data['descripcion'] ?? '';

        if ($request && $request->has('nombre_es')) {
            $data['nombre'] = $request->input('nombre_es');
        }
        if ($request && $request->has('nombre_en')) {
            $data['nombre_en'] = $request->input('nombre_en');
        }
        if ($request && $request->has('descripcion_es')) {
            $data['descripcion'] = $request->input('descripcion_es');
        }
        if ($request && $request->has('descripcion_en')) {
            $data['descripcion_en'] = $request->input('descripcion_en');
        }

        if ($isEn) {
            // Input was received in English
            if (!empty($nombreInput) && empty($data['nombre_en'])) {
                $data['nombre_en'] = $nombreInput;
            }
            if (!empty($nombreInput) && (empty($data['nombre']) || $data['nombre'] === $nombreInput)) {
                $transEs = TranslationService::translate($nombreInput, 'en', 'es');
                $data['nombre'] = !empty($transEs) ? $transEs : $nombreInput;
            }

            if (!empty($descInput) && empty($data['descripcion_en'])) {
                $data['descripcion_en'] = $descInput;
            }
            if (!empty($descInput) && (empty($data['descripcion']) || $data['descripcion'] === $descInput)) {
                $transDescEs = TranslationService::translate($descInput, 'en', 'es');
                $data['descripcion'] = !empty($transDescEs) ? $transDescEs : $descInput;
            }
        } else {
            // Input was received in Spanish
            if (!empty($nombreInput) && (empty($data['nombre_en']) || $data['nombre_en'] === $nombreInput)) {
                $transEn = TranslationService::translate($nombreInput, 'es', 'en');
                $data['nombre_en'] = !empty($transEn) ? $transEn : $nombreInput;
            }
            if (!empty($descInput) && (empty($data['descripcion_en']) || $data['descripcion_en'] === $descInput)) {
                $transDescEn = TranslationService::translate($descInput, 'es', 'en');
                $data['descripcion_en'] = !empty($transDescEn) ? $transDescEn : $descInput;
            }
        }

        return $data;
    }

    public function index(Request $request)
    {
        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $isEn = str_starts_with($lang, 'en');

        $locations = Location::all()->map(function ($loc) use ($isEn) {
            $data = $loc->toArray();
            $data['nombre_es'] = $loc->nombre;
            $data['descripcion_es'] = $loc->descripcion;
            $data['nombre_en'] = !empty($loc->nombre_en) ? $loc->nombre_en : $loc->nombre;
            $data['descripcion_en'] = !empty($loc->descripcion_en) ? $loc->descripcion_en : $loc->descripcion;

            if ($isEn) {
                $data['nombre'] = $data['nombre_en'];
                $data['descripcion'] = $data['descripcion_en'];
            } else {
                $data['nombre'] = $loc->nombre;
                $data['descripcion'] = $loc->descripcion;
            }

            return $data;
        });

        return response()->json($locations);
    }

    public function store(Request $request)
    {
        $validated = $request->validate([
            'nombre' => 'required|string',
            'descripcion' => 'nullable|string',
            'latitud' => 'required|numeric',
            'longitud' => 'required|numeric'
        ]);

        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $payload = $this->processBilingualData($validated, $lang, $request);

        $location = Location::create($payload);

        $isEn = str_starts_with($lang, 'en');
        $resp = $location->toArray();
        $resp['nombre_es'] = $location->nombre;
        $resp['descripcion_es'] = $location->descripcion;
        $resp['nombre_en'] = !empty($location->nombre_en) ? $location->nombre_en : $location->nombre;
        $resp['descripcion_en'] = !empty($location->descripcion_en) ? $location->descripcion_en : $location->descripcion;

        if ($isEn) {
            $resp['nombre'] = $resp['nombre_en'];
            $resp['descripcion'] = $resp['descripcion_en'];
        } else {
            $resp['nombre'] = $location->nombre;
            $resp['descripcion'] = $location->descripcion;
        }

        return response()->json($resp, 201);
    }

    public function show($id)
    {
        $location = Location::findOrFail($id);
        return response()->json($location);
    }

    public function update(Request $request, $id)
    {
        $validated = $request->validate([
            'nombre' => 'required|string',
            'descripcion' => 'nullable|string',
            'latitud' => 'required|numeric',
            'longitud' => 'required|numeric'
        ]);

        $location = Location::findOrFail($id);

        $lang = strtolower($request->query('lang', $request->header('Accept-Language', 'es')));
        $payload = $this->processBilingualData($validated, $lang, $request);

        $location->update($payload);

        $isEn = str_starts_with($lang, 'en');
        $resp = $location->toArray();
        $resp['nombre_es'] = $location->nombre;
        $resp['descripcion_es'] = $location->descripcion;
        $resp['nombre_en'] = !empty($location->nombre_en) ? $location->nombre_en : $location->nombre;
        $resp['descripcion_en'] = !empty($location->descripcion_en) ? $location->descripcion_en : $location->descripcion;

        if ($isEn) {
            $resp['nombre'] = $resp['nombre_en'];
            $resp['descripcion'] = $resp['descripcion_en'];
        } else {
            $resp['nombre'] = $location->nombre;
            $resp['descripcion'] = $location->descripcion;
        }

        return response()->json($resp);
    }

    public function truncateAll()
    {
        try {
            DB::beginTransaction();

            $driver = DB::getDriverName();

            // Verificar si existen nodos vinculados antes de vaciar
            if (Schema::hasTable('nodes') && Schema::hasColumn('nodes', 'location_id')) {
                if (DB::table('nodes')->whereNotNull('location_id')->exists()) {
                    DB::rollBack();
                    return response()->json([
                        'message' => 'No se pueden vaciar las ubicaciones porque existen nodos vinculados a ellas. Elimina o reasigna los nodos primero.'
                    ], 409);
                }
            }

            if (Schema::hasTable('locations')) {
                DB::table('locations')->delete();
            }

            if ($driver === 'pgsql') {
                try {
                    DB::statement("SELECT setval(pg_get_serial_sequence('locations', 'id'), 1, false);");
                } catch (\Throwable $ignored) {
                    try {
                        DB::statement("ALTER SEQUENCE IF EXISTS locations_id_seq RESTART WITH 1;");
                    } catch (\Throwable $ignored2) {}
                }
            } elseif ($driver === 'mysql') {
                try {
                    DB::statement("ALTER TABLE `locations` AUTO_INCREMENT = 1;");
                } catch (\Throwable $ignored) {}
            } elseif ($driver === 'sqlite') {
                try {
                    DB::statement("DELETE FROM sqlite_sequence WHERE name = 'locations';");
                } catch (\Throwable $ignored) {}
            }

            DB::commit();
            Cache::flush();

            return response()->json([
                'success' => true,
                'message' => 'Todas las ubicaciones han sido eliminadas correctamente.'
            ]);
        } catch (\Throwable $e) {
            DB::rollBack();
            Log::error('Error en truncateAll de LocationController: ' . $e->getMessage(), [
                'trace' => $e->getTraceAsString()
            ]);

            return response()->json([
                'success' => false,
                'error'   => 'Error al vaciar ubicaciones: ' . $e->getMessage()
            ], 500);
        }
    }

    public function destroyBatch(Request $request)
    {
        $ids = $request->input('ids', []);
        if (!is_array($ids) || count($ids) === 0) {
            return response()->json([
                'success' => false,
                'error'   => 'No se especificaron ubicaciones para eliminar.'
            ], 200);
        }

        // Validar si alguna tiene nodos vinculados
        $locationsWithNodes = Location::whereIn('id', $ids)->whereHas('nodes')->pluck('nombre')->toArray();
        if (count($locationsWithNodes) > 0) {
            $namesList = implode(', ', array_slice($locationsWithNodes, 0, 3));
            if (count($locationsWithNodes) > 3) $namesList .= '...';
            return response()->json([
                'success' => false,
                'error'   => "No se pueden eliminar las ubicaciones seleccionadas porque algunas ({$namesList}) tienen nodos vinculados."
            ], 200);
        }

        Location::whereIn('id', $ids)->delete();
        Cache::flush();

        return response()->json([
            'success' => true,
            'message' => 'Ubicaciones seleccionadas eliminadas correctamente.'
        ]);
    }

    public function destroy($id)
    {
        $location = Location::findOrFail($id);
        
        if ($location->nodes()->count() > 0) {
            return response()->json([
                'success' => false,
                'error'   => 'No se puede eliminar esta ubicación porque tiene nodos sensores vinculados a ella.'
            ], 200);
        }

        $location->delete();

        return response()->json([
            'success' => true,
            'message' => 'Ubicación eliminada correctamente.'
        ]);
    }
}
