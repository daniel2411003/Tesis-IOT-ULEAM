<?php

use Illuminate\Database\Migrations\Migration;
use App\Models\Metric;
use App\Models\MetricUnit;
use App\Services\TranslationService;

return new class extends Migration
{
    /**
     * Run the migrations.
     */
    public function up(): void
    {
        $metricTranslations = [
            'Temperatura' => 'Temperature',
            'Humedad Relativa' => 'Relative Humidity',
            'Calidad del Aire' => 'Air Quality',
            'Humedad del Suelo' => 'Soil Moisture',
            'Distancia / Longitud' => 'Distance / Length',
            'Masa / Peso' => 'Mass / Weight',
            'Tiempo' => 'Time',
            'Corriente Eléctrica' => 'Electric Current',
            'Presión' => 'Pressure',
            'Tensión Eléctrica' => 'Electric Voltage',
            'Resistencia Eléctrica' => 'Electrical Resistance',
            'Área' => 'Area',
            'Volumen' => 'Volume',
            'Velocidad' => 'Speed',
        ];

        foreach (Metric::all() as $m) {
            $nameEs = trim($m->name);
            $nameEn = $metricTranslations[$nameEs] ?? TranslationService::translate($nameEs, 'es', 'en');
            if (!empty($nameEn)) {
                $m->name_en = $nameEn;
                $m->save();
            }
        }

        $unitTranslations = [
            'Grados Celsius' => 'Degrees Celsius',
            'Kelvin' => 'Kelvin',
            'Porcentaje Humedad' => 'Percentage Humidity',
            'Índice AQI' => 'AQI Index',
            'Dióxido de Carbono' => 'Carbon Dioxide',
            'Porcentaje Humedad Suelo' => 'Soil Moisture Percentage',
            'Metro' => 'Meter',
            'Kilogramo' => 'Kilogram',
            'Gramo' => 'Gram',
            'Segundo' => 'Second',
            'Amperio' => 'Ampere',
            'Pascal' => 'Pascal',
            'Voltio' => 'Volt',
            'Ohmio' => 'Ohm',
            'Metro Cuadrado' => 'Square Meter',
            'Metro Cúbico' => 'Cubic Meter',
            'Litro' => 'Liter',
            'Metros por Segundo' => 'Meters per Second',
        ];

        foreach (MetricUnit::all() as $u) {
            $nameEs = trim($u->name);
            $nameEn = $unitTranslations[$nameEs] ?? TranslationService::translate($nameEs, 'es', 'en');
            if (!empty($nameEn)) {
                $u->name_en = $nameEn;
                $u->save();
            }
        }
    }

    /**
     * Reverse the migrations.
     */
    public function down(): void
    {
    }
};
