<?php

use Illuminate\Database\Migrations\Migration;
use Illuminate\Support\Facades\DB;
use App\Models\Metric;
use App\Models\MetricUnit;
use App\Models\MetricJsonKey;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        // Mapa de conversión de métricas antiguas a Contextos Generales y Subvariables
        $conversionMap = [
            'Metro (Distancia / Longitud)' => ['general' => 'Distancia / Longitud', 'unit_name' => 'Metro', 'unit' => 'm', 'min' => 0, 'max' => 100],
            'Kilogramo (Masa)' => ['general' => 'Masa / Peso', 'unit_name' => 'Kilogramo', 'unit' => 'kg', 'min' => 0, 'max' => 1000],
            'Gramo (Masa)' => ['general' => 'Masa / Peso', 'unit_name' => 'Gramo', 'unit' => 'g', 'min' => 0, 'max' => 5000],
            'Segundo (Tiempo)' => ['general' => 'Tiempo', 'unit_name' => 'Segundo', 'unit' => 's', 'min' => 0, 'max' => 86400],
            'Amperio (Corriente Eléctrica)' => ['general' => 'Corriente Eléctrica', 'unit_name' => 'Amperio', 'unit' => 'A', 'min' => 0, 'max' => 30],
            'Kelvin (Temperatura Absoluta)' => ['general' => 'Temperatura', 'unit_name' => 'Kelvin', 'unit' => 'K', 'min' => 233.15, 'max' => 323.15],
            'Grados Celsius (Temperatura)' => ['general' => 'Temperatura', 'unit_name' => 'Grados Celsius', 'unit' => '°C', 'min' => -10, 'max' => 50],
            'Pascal (Presión)' => ['general' => 'Presión', 'unit_name' => 'Pascal', 'unit' => 'Pa', 'min' => 80000, 'max' => 120000],
            'Voltio (Tensión Eléctrica)' => ['general' => 'Tensión Eléctrica', 'unit_name' => 'Voltio', 'unit' => 'V', 'min' => 0, 'max' => 250],
            'Ohmio (Resistencia Eléctrica)' => ['general' => 'Resistencia Eléctrica', 'unit_name' => 'Ohmio', 'unit' => 'Ohm', 'min' => 0, 'max' => 1000000],
            'Metro Cuadrado (Área)' => ['general' => 'Área', 'unit_name' => 'Metro Cuadrado', 'unit' => 'm²', 'min' => 0, 'max' => 10000],
            'Metro Cúbico (Volumen)' => ['general' => 'Volumen', 'unit_name' => 'Metro Cúbico', 'unit' => 'm³', 'min' => 0, 'max' => 10000],
            'Litro (Volumen)' => ['general' => 'Volumen', 'unit_name' => 'Litro', 'unit' => 'L', 'min' => 0, 'max' => 1000],
            'Metros por Segundo (Velocidad)' => ['general' => 'Velocidad', 'unit_name' => 'Metros por Segundo', 'unit' => 'm/s', 'min' => 0, 'max' => 50],
            'Humedad Relativa Ambiental' => ['general' => 'Humedad Relativa', 'unit_name' => 'Porcentaje Humedad', 'unit' => '%RH', 'min' => 0, 'max' => 100],
            'Dióxido de Carbono (CO2)' => ['general' => 'Calidad del Aire', 'unit_name' => 'Dióxido de Carbono', 'unit' => 'ppm', 'min' => 350, 'max' => 2000],
            'Índice de Calidad del Aire' => ['general' => 'Calidad del Aire', 'unit_name' => 'Índice AQI', 'unit' => 'AQI', 'min' => 0, 'max' => 500],
            'Humedad del Suelo' => ['general' => 'Humedad del Suelo', 'unit_name' => 'Porcentaje Humedad Suelo', 'unit' => '%', 'min' => 0, 'max' => 100],
        ];

        // Obtener todas las métricas actuales
        $metrics = Metric::all();
        $generalMetricMap = []; // 'Nombre General' => Metric Model

        foreach ($metrics as $m) {
            $oldName = trim($m->name);

            // Determinar Contexto General y Datos de Unidad
            if (isset($conversionMap[$oldName])) {
                $info = $conversionMap[$oldName];
                $generalName = $info['general'];
                $unitName = $info['unit_name'];
                $unitSymbol = $info['unit'];
                $minExp = $info['min'];
                $maxExp = $info['max'];
            } elseif (preg_match('/^(.*?)\s*\((.*?)\)$/', $oldName, $matches)) {
                // Formato tipo "Subvariable (Contexto General)"
                $unitName = trim($matches[1]);
                $generalName = trim($matches[2]);
                $unitSymbol = $m->unit ?: 'u';
                $minExp = $m->min_expected;
                $maxExp = $m->max_expected;
            } else {
                // Métrica sin paréntesis
                $generalName = $oldName;
                $unitName = $oldName;
                $unitSymbol = $m->unit ?: 'u';
                $minExp = $m->min_expected;
                $maxExp = $m->max_expected;
            }

            // Buscar si ya creamos/renombramos la métrica general
            if (!isset($generalMetricMap[$generalName])) {
                // Reutilizamos la métrica actual como la métrica general
                $m->update([
                    'name' => $generalName,
                    'name_en' => $generalName,
                    'unit' => $unitSymbol,
                    'symbol_image' => $m->symbol_image ?: '/symbols/default.webp'
                ]);
                $generalMetricMap[$generalName] = $m;
                $targetMetric = $m;
            } else {
                $targetMetric = $generalMetricMap[$generalName];
            }

            // Crear o actualizar la subvariable / unidad en metric_units
            $unitModel = MetricUnit::firstOrCreate(
                [
                    'metric_id' => $targetMetric->id,
                    'unit'      => $unitSymbol
                ],
                [
                    'name'         => $unitName,
                    'name_en'      => $unitName,
                    'min_expected' => $minExp,
                    'max_expected' => $maxExp
                ]
            );

            // Reasignar claves JSON de la métrica antigua a la métrica general y a esta unidad
            MetricJsonKey::where('metric_id', $m->id)->update([
                'metric_id'      => $targetMetric->id,
                'metric_unit_id' => $unitModel->id
            ]);

            // Reasignar referencias en node_sensor_metric
            if (DB::getSchemaBuilder()->hasTable('node_sensor_metric')) {
                DB::table('node_sensor_metric')
                    ->where('metric_id', $m->id)
                    ->update(['metric_id' => $targetMetric->id]);
            }

            // Reasignar referencias en metric_sensor
            if (DB::getSchemaBuilder()->hasTable('metric_sensor')) {
                DB::table('metric_sensor')
                    ->where('metric_id', $m->id)
                    ->update(['metric_id' => $targetMetric->id]);
            }

            // Si se fusionó con otra métrica general anterior, eliminar la fila duplicada
            if ($m->id !== $targetMetric->id) {
                $m->delete();
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
        // No revert operation required for data cleanup
    }
};
