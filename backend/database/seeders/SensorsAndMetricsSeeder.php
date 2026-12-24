<?php

namespace Database\Seeders;

use Illuminate\Database\Seeder;
use App\Models\Sensor;
use App\Models\Metric;
use App\Models\MetricUnit;
use App\Models\MetricJsonKey;

class SensorsAndMetricsSeeder extends Seeder
{
    public function run(): void
    {
        // Catálogo de Métricas Generales por Contexto y sus Subvariables de Unidades
        $generalMetricsCatalog = [
            [
                'name' => 'Temperatura',
                'name_en' => 'Temperature',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Grados Celsius',
                        'name_en' => 'Degrees Celsius',
                        'unit' => '°C',
                        'min_expected' => -10,
                        'max_expected' => 50,
                        'keys' => [
                            ['key' => 'degrees_celsius', 'is_standard' => true],
                            ['key' => 'temp', 'is_standard' => false],
                            ['key' => 'temperature', 'is_standard' => false],
                            ['key' => 'temp_c', 'is_standard' => false]
                        ]
                    ],
                    [
                        'name' => 'Kelvin',
                        'name_en' => 'Kelvin',
                        'unit' => 'K',
                        'min_expected' => 233.15,
                        'max_expected' => 323.15,
                        'keys' => [
                            ['key' => 'kelvin', 'is_standard' => true],
                            ['key' => 'temp_k', 'is_standard' => false]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Distancia / Longitud',
                'name_en' => 'Distance / Length',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Metro',
                        'name_en' => 'Meter',
                        'unit' => 'm',
                        'min_expected' => 0,
                        'max_expected' => 100,
                        'keys' => [
                            ['key' => 'meter', 'is_standard' => true],
                            ['key' => 'dist', 'is_standard' => false],
                            ['key' => 'distance', 'is_standard' => false]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Masa / Peso',
                'name_en' => 'Mass / Weight',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Kilogramo',
                        'name_en' => 'Kilogram',
                        'unit' => 'kg',
                        'min_expected' => 0,
                        'max_expected' => 1000,
                        'keys' => [
                            ['key' => 'kilogram', 'is_standard' => true],
                            ['key' => 'weight', 'is_standard' => false],
                            ['key' => 'mass', 'is_standard' => false]
                        ]
                    ],
                    [
                        'name' => 'Gramo',
                        'name_en' => 'Gram',
                        'unit' => 'g',
                        'min_expected' => 0,
                        'max_expected' => 5000,
                        'keys' => [
                            ['key' => 'gram', 'is_standard' => true]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Tiempo',
                'name_en' => 'Time',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Segundo',
                        'name_en' => 'Second',
                        'unit' => 's',
                        'min_expected' => 0,
                        'max_expected' => 86400,
                        'keys' => [
                            ['key' => 'second', 'is_standard' => true],
                            ['key' => 'time', 'is_standard' => false],
                            ['key' => 'uptime', 'is_standard' => false]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Corriente Eléctrica',
                'name_en' => 'Electric Current',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Amperio',
                        'name_en' => 'Ampere',
                        'unit' => 'A',
                        'min_expected' => 0,
                        'max_expected' => 30,
                        'keys' => [
                            ['key' => 'ampere', 'is_standard' => true],
                            ['key' => 'current', 'is_standard' => false]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Presión',
                'name_en' => 'Pressure',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Pascal',
                        'name_en' => 'Pascal',
                        'unit' => 'Pa',
                        'min_expected' => 80000,
                        'max_expected' => 120000,
                        'keys' => [
                            ['key' => 'pascal', 'is_standard' => true],
                            ['key' => 'press', 'is_standard' => false],
                            ['key' => 'pressure', 'is_standard' => false]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Tensión Eléctrica',
                'name_en' => 'Electric Voltage',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Voltio',
                        'name_en' => 'Volt',
                        'unit' => 'V',
                        'min_expected' => 0,
                        'max_expected' => 250,
                        'keys' => [
                            ['key' => 'volt', 'is_standard' => true],
                            ['key' => 'voltage', 'is_standard' => false]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Resistencia Eléctrica',
                'name_en' => 'Electrical Resistance',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Ohmio',
                        'name_en' => 'Ohm',
                        'unit' => 'Ohm',
                        'min_expected' => 0,
                        'max_expected' => 1000000,
                        'keys' => [
                            ['key' => 'ohm', 'is_standard' => true],
                            ['key' => 'resistance', 'is_standard' => false]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Área',
                'name_en' => 'Area',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Metro Cuadrado',
                        'name_en' => 'Square Meter',
                        'unit' => 'm²',
                        'min_expected' => 0,
                        'max_expected' => 10000,
                        'keys' => [
                            ['key' => 'square_meter', 'is_standard' => true],
                            ['key' => 'area', 'is_standard' => false]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Volumen',
                'name_en' => 'Volume',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Metro Cúbico',
                        'name_en' => 'Cubic Meter',
                        'unit' => 'm³',
                        'min_expected' => 0,
                        'max_expected' => 10000,
                        'keys' => [
                            ['key' => 'cubic_meter', 'is_standard' => true],
                            ['key' => 'vol', 'is_standard' => false]
                        ]
                    ],
                    [
                        'name' => 'Litro',
                        'name_en' => 'Liter',
                        'unit' => 'L',
                        'min_expected' => 0,
                        'max_expected' => 1000,
                        'keys' => [
                            ['key' => 'liter', 'is_standard' => true]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Velocidad',
                'name_en' => 'Velocity',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Metros por Segundo',
                        'name_en' => 'Meters per Second',
                        'unit' => 'm/s',
                        'min_expected' => 0,
                        'max_expected' => 50,
                        'keys' => [
                            ['key' => 'meter_per_second', 'is_standard' => true],
                            ['key' => 'speed', 'is_standard' => false],
                            ['key' => 'wind_speed', 'is_standard' => false]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Humedad Relativa',
                'name_en' => 'Relative Humidity',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Porcentaje Humedad',
                        'name_en' => 'Percentage Humidity',
                        'unit' => '%RH',
                        'min_expected' => 0,
                        'max_expected' => 100,
                        'keys' => [
                            ['key' => 'relative_humidity', 'is_standard' => true],
                            ['key' => 'hum', 'is_standard' => false],
                            ['key' => 'humidity', 'is_standard' => false]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Calidad del Aire',
                'name_en' => 'Air Quality',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Índice AQI',
                        'name_en' => 'AQI Index',
                        'unit' => 'AQI',
                        'min_expected' => 0,
                        'max_expected' => 500,
                        'keys' => [
                            ['key' => 'aqi', 'is_standard' => true],
                            ['key' => 'air_quality', 'is_standard' => false]
                        ]
                    ],
                    [
                        'name' => 'Dióxido de Carbono',
                        'name_en' => 'Carbon Dioxide',
                        'unit' => 'ppm',
                        'min_expected' => 350,
                        'max_expected' => 2000,
                        'keys' => [
                            ['key' => 'co2', 'is_standard' => true],
                            ['key' => 'carbon_dioxide', 'is_standard' => false]
                        ]
                    ]
                ]
            ],
            [
                'name' => 'Humedad del Suelo',
                'name_en' => 'Soil Moisture',
                'symbol_image' => '/symbols/default.webp',
                'units' => [
                    [
                        'name' => 'Porcentaje Humedad Suelo',
                        'name_en' => 'Soil Moisture Percentage',
                        'unit' => '%',
                        'min_expected' => 0,
                        'max_expected' => 100,
                        'keys' => [
                            ['key' => 'soil_hum', 'is_standard' => true],
                            ['key' => 'soil', 'is_standard' => false],
                            ['key' => 'moisture', 'is_standard' => false]
                        ]
                    ]
                ]
            ]
        ];

        $createdMetrics = [];

        foreach ($generalMetricsCatalog as $m) {
            $metric = Metric::firstOrCreate(
                ['name' => $m['name']],
                [
                    'name_en' => $m['name_en'],
                    'unit' => $m['units'][0]['unit'] ?? '',
                    'symbol_image' => $m['symbol_image']
                ]
            );

            $metric->update([
                'name_en' => $m['name_en'],
                'symbol_image' => $m['symbol_image']
            ]);

            foreach ($m['units'] as $u) {
                $unitModel = MetricUnit::firstOrCreate(
                    [
                        'metric_id' => $metric->id,
                        'unit'      => $u['unit']
                    ],
                    [
                        'name'         => $u['name'],
                        'name_en'      => $u['name_en'],
                        'min_expected' => $u['min_expected'] ?? null,
                        'max_expected' => $u['max_expected'] ?? null
                    ]
                );

                $unitModel->update([
                    'name'         => $u['name'],
                    'name_en'      => $u['name_en'],
                    'min_expected' => $u['min_expected'] ?? null,
                    'max_expected' => $u['max_expected'] ?? null
                ]);

                foreach ($u['keys'] as $k) {
                    MetricJsonKey::firstOrCreate(
                        ['metric_id' => $metric->id, 'key_name' => $k['key']],
                        ['metric_unit_id' => $unitModel->id, 'is_standard' => $k['is_standard']]
                    );
                }
            }

            $createdMetrics[$m['name']] = $metric;
        }

        // Crear Sensores de Ejemplo y asociar sus Métricas
        $sensorsData = [
            [
                'name' => 'DHT22',
                'name_en' => 'DHT22',
                'brand' => 'Aosong',
                'description' => 'Sensor digital de alta precisión para medir temperatura y humedad ambiental.',
                'metric_names' => ['Temperatura', 'Humedad Relativa']
            ],
            [
                'name' => 'BME280',
                'name_en' => 'BME280',
                'brand' => 'Bosch',
                'description' => 'Sensor ambiental 3-en-1 para temperatura, humedad y presión atmosférica.',
                'metric_names' => ['Temperatura', 'Humedad Relativa', 'Presión']
            ],
            [
                'name' => 'MH-Z19B',
                'name_en' => 'MH-Z19B',
                'brand' => 'Winsen',
                'description' => 'Sensor NDIR para medición de concentración de dióxido de carbono (CO2).',
                'metric_names' => ['Calidad del Aire']
            ],
            [
                'name' => 'Capacitive Soil v1.2',
                'name_en' => 'Capacitive Soil v1.2',
                'brand' => 'Generic',
                'description' => 'Sensor capacitivo de humedad del suelo resistente a corrosión.',
                'metric_names' => ['Humedad del Suelo']
            ],
            [
                'name' => 'MQ-135',
                'name_en' => 'MQ-135',
                'brand' => 'Zhengzhou',
                'description' => 'Sensor de calidad del aire para detección de gases y CO2.',
                'metric_names' => ['Calidad del Aire']
            ]
        ];

        foreach ($sensorsData as $s) {
            $sensor = Sensor::firstOrCreate(
                ['name' => $s['name']],
                [
                    'name_en' => $s['name_en'],
                    'brand' => $s['brand'],
                    'description' => $s['description']
                ]
            );

            $sensor->update(['name_en' => $s['name_en']]);

            $metricIds = [];
            foreach ($s['metric_names'] as $metricName) {
                if (isset($createdMetrics[$metricName])) {
                    $metricIds[] = $createdMetrics[$metricName]->id;
                }
            }

            if (!empty($metricIds)) {
                $sensor->metrics()->sync($metricIds);
            }
        }
    }
}
