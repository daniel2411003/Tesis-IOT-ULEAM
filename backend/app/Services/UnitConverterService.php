<?php

namespace App\Services;

use Throwable;
use Symfony\Component\ExpressionLanguage\ExpressionLanguage;

class UnitConverterService
{
    private static ?ExpressionLanguage $expressionLanguage = null;

    /**
     * Instancia singleton de Symfony ExpressionLanguage.
     */
    private static function getExpressionLanguage(): ?ExpressionLanguage
    {
        if (self::$expressionLanguage === null) {
            if (class_exists(ExpressionLanguage::class)) {
                self::$expressionLanguage = new ExpressionLanguage();
            }
        }
        return self::$expressionLanguage;
    }

    /**
     * Sanitiza una fórmula eliminando cualquier carácter alfabético distinto a 'x' o 'X'.
     */
    public static function sanitizeFormula(?string $formula): ?string
    {
        if ($formula === null || trim($formula) === '') {
            return null;
        }
        $cleaned = preg_replace('/[a-wy-zA-WY-Z]/', '', $formula);
        $trimmed = trim($cleaned);
        return $trimmed !== '' ? $trimmed : null;
    }

    /**
     * Evalúa una fórmula matemática con la variable x.
     * Si la fórmula es nula, vacía o inválida, o si ocurre un error en la evaluación,
     * retorna el valor original de $x sin alterar (Regla de Fallback/Seguridad).
     *
     * @param string|null $formula Ej: "(x - 32) * 5 / 9", "x + 273.15", "x * 1.8 + 32"
     * @param float|int|string $x Valor numérico a evaluar
     * @return float|int
     */
    public static function evaluateFormula(?string $formula, float|int|string $x): float|int
    {
        $cleanFormula = self::sanitizeFormula($formula);
        if ($cleanFormula === null) {
            return is_numeric($x) ? (float)$x : 0;
        }

        $val = is_numeric($x) ? (float)$x : 0;

        // 1. Evaluar con Symfony ExpressionLanguage
        $el = self::getExpressionLanguage();
        if ($el !== null) {
            try {
                $result = $el->evaluate($cleanFormula, ['x' => $val, 'X' => $val]);
                if (is_numeric($result)) {
                    return (float)$result;
                }
            } catch (Throwable $e) {
                // Fallback en caso de sintaxis de fórmula errónea o inválida
            }
        }

        // 2. Fallback secundario de seguridad para expresiones matemáticas básicas si ExpressionLanguage no estuviese cargado
        try {
            $expr = str_replace(['X', 'x'], (string)$val, strtolower($cleanFormula));
            $sanitized = preg_replace('/[^0-9\.\+\-\*\/\(\)\s]/', '', $expr);
            if (!empty($sanitized)) {
                $result = @eval("return ({$sanitized});");
                if (is_numeric($result)) {
                    return (float)$result;
                }
            }
        } catch (Throwable $e) {
            // Regla de fallback estricta: retornar valor original x
        }

        return $val;
    }

    /**
     * Convierte el dato recibido desde el sensor a la Unidad Base y opcionalmente a la unidad de destino configurada.
     */
    public static function convertInput(?string $formula, float|int|string $x): float|int
    {
        return self::evaluateFormula($formula, $x);
    }

    /**
     * Convierte el dato encadenando la unidad origen (ej. °F) -> Base Universal -> Unidad Seleccionada del Nodo (ej. °C).
     * REGLAS DE GUARDADO EN BD:
     * 1. Si Origen es 'Normal' / Dato crudo: NO realiza ninguna fórmula ni conversión (retorna rawValue).
     * 2. Si la unidad de origen es igual a la unidad del nodo (ej. Origen °C y Nodo °C): NO realiza conversión (retorna rawValue).
     * 3. Si la unidad de origen NO tiene formula de ingesta (input_formula): NO realiza conversión (retorna rawValue).
     * 4. Únicamente si la unidad de origen posee input_formula realiza: Origen (input_formula) -> Base -> Nodo (output_formula si existe).
     */
    public static function convertChainedSourceToStorage(
        float|int|string $rawValue,
        mixed $sourceMetricUnit = null,
        mixed $targetMetricUnit = null
    ): float|int {
        if (!is_numeric($rawValue)) return 0;
        $val = (float)$rawValue;

        if (!$sourceMetricUnit) {
            return $val;
        }

        // 1. Si la unidad de origen es identica a la unidad de destino, no requiere conversion
        $sName = strtolower(trim(is_object($sourceMetricUnit) ? ($sourceMetricUnit->unit ?? $sourceMetricUnit->name ?? '') : (string)$sourceMetricUnit));
        $tName = strtolower(trim(is_object($targetMetricUnit) ? ($targetMetricUnit->unit ?? $targetMetricUnit->name ?? '') : (string)$targetMetricUnit));

        if (!empty($sName) && !empty($tName) && $sName === $tName) {
            return $val;
        }

        // 2. Paso 1: Evaluar fórmula de ingesta (input_formula) si la unidad de origen la posee
        $inputFormula  = is_object($sourceMetricUnit) ? ($sourceMetricUnit->input_formula ?? null) : null;
        $hasInput = (!empty($inputFormula) && trim($inputFormula) !== '');

        if ($hasInput) {
            $valInBase = self::evaluateFormula($inputFormula, $val);
        } else {
            $valInBase = $val;
        }

        // 3. Paso 2: Si la unidad destino (nodo) tiene fórmula de salida, aplicar fórmula de salida
        if ($targetMetricUnit && is_object($targetMetricUnit)) {
            $tOutput = $targetMetricUnit->output_formula ?? null;
            if (!empty($tOutput) && trim($tOutput) !== '') {
                return self::evaluateFormula($tOutput, $valInBase);
            }
        }

        return $valInBase;
    }

    /**
     * Convierte el dato guardado en la BD (en Unidad Base) a la unidad de destino para visualización en dashboard/API.
     */
    public static function convertOutput(?string $formula, float|int|string $x): float|int
    {
        return self::evaluateFormula($formula, $x);
    }

    /**
     * Convierte de una unidad origen a una unidad destino directamente en PHP.
     */
    public static function directConvert(float|int|string $val, ?string $fromUnit, ?string $toUnit): float
    {
        if (!is_numeric($val)) return 0.0;
        $num = (float)$val;
        if (empty($fromUnit) || empty($toUnit)) return $num;

        $from = self::classifyUnit($fromUnit);
        $to = self::classifyUnit($toUnit);

        if ($from === $to) return $num;

        // Temperature
        if ($from === 'F') {
            if ($to === 'C') return ($num - 32) * 5 / 9;
            if ($to === 'K') return ($num - 32) * 5 / 9 + 273.15;
        }
        if ($from === 'C') {
            if ($to === 'F') return $num * 9 / 5 + 32;
            if ($to === 'K') return $num + 273.15;
        }
        if ($from === 'K') {
            if ($to === 'C') return $num - 273.15;
            if ($to === 'F') return ($num - 273.15) * 9 / 5 + 32;
        }

        // Pressure
        if ($from === 'hPa') {
            if ($to === 'bar') return $num / 1000;
            if ($to === 'psi') return $num * 0.0145038;
        }
        if ($from === 'bar') {
            if ($to === 'hPa') return $num * 1000;
            if ($to === 'psi') return $num * 14.5038;
        }
        if ($from === 'psi') {
            if ($to === 'hPa') return $num / 0.0145038;
            if ($to === 'bar') return $num / 14.5038;
        }

        // Speed
        if ($from === 'ms') {
            if ($to === 'kmh') return $num * 3.6;
            if ($to === 'mph') return $num * 2.23694;
        }
        if ($from === 'kmh') {
            if ($to === 'ms') return $num / 3.6;
            if ($to === 'mph') return $num * 0.621371;
        }
        if ($from === 'mph') {
            if ($to === 'ms') return $num / 2.23694;
            if ($to === 'kmh') return $num / 0.621371;
        }

        return $num;
    }

    /**
     * Determina la Unidad Base almacenada en BD para un métrica / NSM (Kelvin K para temperatura).
     */
    public static function getStorageBaseUnit($nsmOrMetric): string
    {
        $key = '';
        $unit = '';
        if (is_object($nsmOrMetric)) {
            $key = strtolower(trim((string)($nsmOrMetric->json_key ?? $nsmOrMetric->clave_mqtt ?? $nsmOrMetric->name ?? $nsmOrMetric->tipo ?? '')));
            $unit = strtolower(trim((string)($nsmOrMetric->source_unit ?? $nsmOrMetric->unit ?? $nsmOrMetric->unidad ?? '')));
            if (empty($unit) && isset($nsmOrMetric->metric) && is_object($nsmOrMetric->metric)) {
                $unit = strtolower(trim((string)($nsmOrMetric->metric->unit ?? '')));
            }
        }
        
        $isTemp = str_contains($key, 'temp') || str_contains($unit, '°c') || str_contains($unit, '°f') || str_contains($unit, 'k') || str_contains($unit, 'celsius') || str_contains($unit, 'fahrenheit');
        if ($isTemp) return 'K';

        $isPress = str_contains($key, 'pres') || str_contains($unit, 'hpa') || str_contains($unit, 'bar') || str_contains($unit, 'psi');
        if ($isPress) return 'hPa';

        $isSpeed = str_contains($key, 'viento') || str_contains($key, 'wind') || str_contains($unit, 'm/s') || str_contains($unit, 'km/h') || str_contains($unit, 'mph');
        if ($isSpeed) return 'm/s';

        return $unit ?: '°C';
    }

    private static function classifyUnit(?string $unit): string
    {
        $u = strtolower(trim((string)$unit));
        if (in_array($u, ['°f', 'fahrenheit', 'f', 'deg f', 'degf', 'tempf', 'tempinf'])) return 'F';
        if (in_array($u, ['°c', 'celsius', 'c', 'grados celsius', 'grados centígrados', 'centigrados', 'centígrados', 'deg c', 'degc'])) return 'C';
        if (in_array($u, ['k', 'kelvin', '°k', '°kelvin', 'grados kelvin', 'deg k', 'degk'])) return 'K';
        if (in_array($u, ['hpa', 'hectopascal', 'hectopascales'])) return 'hPa';
        if (in_array($u, ['bar', 'bares'])) return 'bar';
        if (in_array($u, ['psi'])) return 'psi';
        if (in_array($u, ['m/s', 'ms'])) return 'ms';
        if (in_array($u, ['km/h', 'kmh'])) return 'kmh';
        if (in_array($u, ['mph'])) return 'mph';
        if (in_array($u, ['%', '%rh', 'rh', 'porcentaje'])) return 'pct';
        return $u;
    }
}
