import React, { useState, useMemo } from 'react';

export const formatDecimalValue = (val) => {
  if (val === null || val === undefined || val === '' || typeof val === 'symbol') return val;
  const num = Number(val);
  if (isNaN(num)) return val;
  const rounded = Math.round((num + Number.EPSILON) * 100) / 100;
  return String(rounded);
};

export const normalizeSourceUnit = (sourceUnit) => {
  if (!sourceUnit || typeof sourceUnit !== 'string') return '';
  return sourceUnit.trim();
};

export const classifyUnit = (unit) => {
  return (unit || '').trim();
};

export const directConvert = (val, fromUnit, toUnit) => {
  const num = Number(val);
  return isNaN(num) ? val : num;
};

export const getStorageBaseUnit = (metricItem, rawVal) => {
  if (!metricItem) return '';
  return (metricItem?.unidad || metricItem?.unit || '').trim();
};

export const getMetricFamilyKey = (metricItem) => {
  if (!metricItem) return '';
  return String(metricItem?.data_type || metricItem?.clave_mqtt || metricItem?.tipo || '').trim().toLowerCase();
};

export const evaluateFormula = (val, formula) => {
  if (val === null || val === undefined || val === '' || isNaN(val)) return val;
  if (!formula || typeof formula !== 'string' || formula.trim() === '') return val;
  try {
    const cleanFormula = formula.trim().toLowerCase();
    const num = Number(val);
    const expr = cleanFormula.replace(/\bval\b|\bx\b|\bv\b/g, `(${num})`);
    if (!/^[0-9\s\.\+\-\*\/\%\(\)]+$/.test(expr)) {
      return num;
    }
    const result = Function(`"use strict"; return (${expr})`)();
    return typeof result === 'number' && !isNaN(result) ? result : num;
  } catch (err) {
    return Number(val);
  }
};

export const getAvailableUnitsForMetric = (metricItem, presets = []) => {
  if (!metricItem) return [];

  const currentUnit = (metricItem.unidad || metricItem.unit || '').trim();

  let rawUnits = Array.isArray(metricItem.available_units) && metricItem.available_units.length > 0
    ? metricItem.available_units
    : (Array.isArray(metricItem.units) && metricItem.units.length > 0 ? metricItem.units : []);

  const normTipo = String(metricItem.tipo || metricItem.nombre || metricItem.name || metricItem.data_type || '').trim().toLowerCase();
  const matchedPreset = presets.find(m =>
    m && (
      (metricItem.metric_id && String(m.id) === String(metricItem.metric_id)) ||
      (m.name && m.name.trim().toLowerCase() === normTipo) ||
      (m.name_es && m.name_es.trim().toLowerCase() === normTipo) ||
      (m.name_en && m.name_en.trim().toLowerCase() === normTipo)
    )
  );

  if (!rawUnits || rawUnits.length === 0) {
    if (matchedPreset && Array.isArray(matchedPreset.units)) {
      rawUnits = matchedPreset.units;
    }
  }

  if (!rawUnits || rawUnits.length === 0) {
    return currentUnit ? [{ id: 'current', name: currentUnit, unit: currentUnit, output_formula: null, input_formula: null }] : [];
  }

  const baseUnitSymbol = (metricItem.base_unit || matchedPreset?.base_unit || '').trim().toLowerCase();

  const validUnits = rawUnits.filter(u => {
    if (!u) return false;
    const uSymbol = (u.unit || u.name || '').trim().toLowerCase();
    const isCurrent = Boolean(currentUnit && (uSymbol === currentUnit.toLowerCase() || (u.unit && u.unit.trim().toLowerCase() === currentUnit.toLowerCase())));
    const isBase = Boolean(
      u.is_universal ||
      u.is_base ||
      (baseUnitSymbol && (uSymbol === baseUnitSymbol || (u.unit && u.unit.trim().toLowerCase() === baseUnitSymbol)))
    );

    const hasInput = Boolean(u.input_formula && typeof u.input_formula === 'string' && u.input_formula.trim() !== '');
    const hasOutput = Boolean(u.output_formula && typeof u.output_formula === 'string' && u.output_formula.trim() !== '');
    const hasBothFormulas = hasInput && hasOutput;

    // Regla estricta:
    // 1. La unidad actual del nodo (isCurrent) se incluye para ver el dato crudo nativo.
    // 2. La unidad base / universal (isBase) se incluye siempre como referencia universal.
    // 3. Cualquier otra unidad secundaria DEBE tener obligatoriamente TANTO la fórmula de ingesta COMO la de salida.
    // Si solo tiene una de las dos (ej. solo ingesta), se excluye y no se muestra en el cambio.
    if (isCurrent || isBase) return true;
    return hasBothFormulas;
  });

  return validUnits.length > 0
    ? validUnits
    : (currentUnit ? [{ id: 'current', name: currentUnit, unit: currentUnit, output_formula: null, input_formula: null }] : []);
};

export const canConvertUnits = (metricItem, presets = []) => {
  if (!metricItem) return false;
  const units = getAvailableUnitsForMetric(metricItem, presets);
  return units.length > 1;
};

export const isMetricNamedString = (metricItem, presets = []) => {
  if (!metricItem) return false;

  const candidates = [
    metricItem.metric_name,
    metricItem.metrica?.name,
    metricItem.metrica?.nombre,
    metricItem.metric?.name,
    metricItem.metric?.nombre
  ];

  if (Array.isArray(presets) && presets.length > 0 && metricItem.metric_id) {
    const p = presets.find(pr => pr && String(pr.id) === String(metricItem.metric_id));
    if (p) {
      candidates.push(p.name, p.nombre);
    }
  }

  for (const c of candidates) {
    if (c && String(c).trim().toLowerCase() === 'string') {
      return true;
    }
  }

  if (metricItem.is_string && (!metricItem.alias || metricItem.alias === metricItem.tipo)) {
    const s = String(metricItem.metric_name || metricItem.tipo || '').trim().toLowerCase();
    if (s === 'string') return true;
  }

  return false;
};

export const isGenericStringDataMetric = (metricItem, presets = []) => {
  if (!metricItem) return false;

  // Si tiene valor de datos textuales no numéricos (ej. 'ON', 'OFF', 'Activo')
  if (metricItem.valor !== undefined && metricItem.valor !== null && metricItem.valor !== '' && metricItem.valor !== '--') {
    if (typeof metricItem.valor === 'string' && isNaN(Number(metricItem.valor.trim()))) {
      return true;
    }
  }

  // Si su data_type es string o texto
  const dt = String(metricItem.data_type || '').trim().toLowerCase();
  if (dt === 'string' || dt === 'texto' || dt === 'text') {
    return true;
  }

  // Si el tipo es texto o cadena
  const t = String(metricItem.tipo || metricItem.tipo_es || metricItem.tipo_en || '').trim().toLowerCase();
  if (t === 'texto' || t === 'cadena' || t === 'text') {
    return true;
  }

  // Si viene marcado como is_string desde el backend pero no es la métrica con nombre 'String'
  if (metricItem.is_string && !isMetricNamedString(metricItem, presets)) {
    return true;
  }

  return false;
};

export const isStringMetric = (metricItem, presets = []) => {
  if (!metricItem) return false;

  // 1. Si viene marcado explícitamente como string desde el backend (por su modelo o configuración)
  if (metricItem.is_string === true || metricItem.is_string === 1 || metricItem.is_string === '1') {
    return true;
  }

  // 2. Si la clave json o clave mqtt es una clave ficticia/dummy (ej. 'vacio' o 'dummy')
  const jk = String(metricItem.json_key || metricItem.clave_mqtt || metricItem.data_type || '').trim().toLowerCase();
  if (jk === 'vacio' || jk === 'dummy') {
    return true;
  }

  // 3. Si su nombre o tipo es String, texto o cadena
  return isMetricNamedString(metricItem, presets) || isGenericStringDataMetric(metricItem, presets);
};

export const shouldHideMetricFromCharts = (metricItem, chartLayoutMode = 'single', presets = []) => {
  if (!metricItem) return false;
  return isStringMetric(metricItem, presets);
};

export const getUnitSymbolForClass = (targetClass, defaultSymbol, metricItem, presets = []) => {
  return defaultSymbol;
};

export const getMetricItemUnitKey = (metricItem) => {
  if (!metricItem) return '';
  if (typeof metricItem === 'string') return metricItem.toLowerCase();
  const sub = String(metricItem.subtopic || '').trim().replace(/^\/+|\/+$/g, '');
  const rawKey = String(metricItem.data_type || metricItem.clave_mqtt || metricItem.tipo || '').trim();
  if (sub && rawKey) return `${sub}::${rawKey}`.toLowerCase();
  if (metricItem.id !== undefined && metricItem.id !== null && metricItem.id !== '') {
    return `nsm_${metricItem.id}`.toLowerCase();
  }
  if (metricItem.nsm_id !== undefined && metricItem.nsm_id !== null && metricItem.nsm_id !== '') {
    return `nsm_${metricItem.nsm_id}`.toLowerCase();
  }
  if (metricItem.sensor_id && rawKey) return `sensor_${metricItem.sensor_id}::${rawKey}`.toLowerCase();
  return rawKey.toLowerCase();
};

export const resolveConvertedValueAndUnit = (rawVal, metricItem, selectedUnitMap, presets = [], isAlreadyInBase = false) => {
  if (rawVal === null || rawVal === undefined || rawVal === '' || rawVal === '--') {
    return { valStr: '--', unitStr: metricItem?.unidad || metricItem?.unit || '' };
  }

  // Si la métrica es de tipo String o contiene texto crudo (ej. modelo de sensor, nombres, estados)
  if (isStringMetric(metricItem) || (isNaN(rawVal) && typeof rawVal === 'string')) {
    return { valStr: String(rawVal), unitStr: metricItem?.unidad || metricItem?.unit || '' };
  }

  if (isNaN(rawVal)) {
    return { valStr: '--', unitStr: metricItem?.unidad || metricItem?.unit || '' };
  }

  const baseUnit = (metricItem?.unidad || metricItem?.unit || '').trim();
  const uniqueKey = getMetricItemUnitKey(metricItem);
  const metricKey = String(metricItem?.data_type || metricItem?.clave_mqtt || metricItem?.tipo || '').trim().toLowerCase();
  const sub = String(metricItem?.subtopic || '').trim().replace(/^\/+|\/+$/g, '');

  const availableUnits = getAvailableUnitsForMetric(metricItem, presets);

  let targetUnitObj = null;
  if (selectedUnitMap) {
    if (uniqueKey && selectedUnitMap[uniqueKey]) {
      targetUnitObj = selectedUnitMap[uniqueKey];
    } else if (!sub && metricKey && selectedUnitMap[metricKey]) {
      targetUnitObj = selectedUnitMap[metricKey];
    }
  }
  if (!targetUnitObj && availableUnits.length > 0) {
    targetUnitObj = availableUnits.find(u =>
      (u.unit && u.unit.trim().toLowerCase() === baseUnit.toLowerCase()) ||
      (u.name && u.name.trim().toLowerCase() === baseUnit.toLowerCase())
    ) || availableUnits[0];
  }

  const targetUnitSymbol = targetUnitObj
    ? (targetUnitObj.unit || targetUnitObj.name || baseUnit)
    : baseUnit;

  let valInBase = Number(rawVal);

  // 1. Encontrar el objeto de la unidad actual configurada en el nodo
  const matchedPreset = presets.find(m =>
    m && (
      (metricItem.metric_id && String(m.id) === String(metricItem.metric_id)) ||
      (m.name && m.name.trim().toLowerCase() === metricKey) ||
      (m.name_es && m.name_es.trim().toLowerCase() === metricKey) ||
      (m.name_en && m.name_en.trim().toLowerCase() === metricKey)
    )
  );
  const baseUnitSymbol = (metricItem.base_unit || matchedPreset?.base_unit || '').trim().toLowerCase();

  const nodeUnitObj = availableUnits.find(u =>
    (u.unit && u.unit.trim().toLowerCase() === baseUnit.toLowerCase()) ||
    (u.name && u.name.trim().toLowerCase() === baseUnit.toLowerCase())
  );

  const isNodeBase = Boolean(
    nodeUnitObj?.is_universal ||
    nodeUnitObj?.is_base ||
    (baseUnitSymbol && baseUnit.toLowerCase() === baseUnitSymbol)
  );

  // Para convertir desde la unidad del nodo a la base universal (si el nodo no está ya en la base),
  // debe poseer obligatoriamente AMBAS fórmulas o su fórmula de ingesta válida
  const nodeHasInput = Boolean(nodeUnitObj?.input_formula && typeof nodeUnitObj.input_formula === 'string' && nodeUnitObj.input_formula.trim() !== '');
  const nodeHasOutput = Boolean(nodeUnitObj?.output_formula && typeof nodeUnitObj.output_formula === 'string' && nodeUnitObj.output_formula.trim() !== '');
  const nodeHasBoth = nodeHasInput && nodeHasOutput;

  if (!isNodeBase && nodeUnitObj && (nodeHasBoth || nodeHasInput)) {
    valInBase = evaluateFormula(Number(rawVal), nodeUnitObj.input_formula);
  }

  let converted = valInBase;

  // 2. Si la unidad de destino seleccionada es diferente
  if (targetUnitObj) {
    const targetSymbol = (targetUnitObj.unit || targetUnitObj.name || '').trim().toLowerCase();
    const nodeSymbol = baseUnit.toLowerCase();

    const isTargetBase = Boolean(
      targetUnitObj.is_universal ||
      targetUnitObj.is_base ||
      (baseUnitSymbol && (targetSymbol === baseUnitSymbol || (targetUnitObj.unit && targetUnitObj.unit.trim().toLowerCase() === baseUnitSymbol)))
    );

    if (targetSymbol === nodeSymbol) {
      // Si el usuario está en la unidad propia del nodo, mantener el dato sin alterar
      converted = Number(rawVal);
    } else if (isTargetBase) {
      // Si el destino es la unidad base universal, ya fue convertida a valInBase
      converted = valInBase;
    } else {
      const targetHasInput = Boolean(targetUnitObj.input_formula && typeof targetUnitObj.input_formula === 'string' && targetUnitObj.input_formula.trim() !== '');
      const targetHasOutput = Boolean(targetUnitObj.output_formula && typeof targetUnitObj.output_formula === 'string' && targetUnitObj.output_formula.trim() !== '');
      const targetHasBoth = targetHasInput && targetHasOutput;

      if (targetHasBoth || targetHasOutput) {
        converted = evaluateFormula(valInBase, targetUnitObj.output_formula);
      } else {
        // Si no tiene obligatoriamente AMBAS fórmulas (ingesta y salida), NO mostrar la unidad transformada
        converted = Number(rawVal);
        return {
          valStr: formatDecimalValue(converted) !== null ? String(formatDecimalValue(converted)) : String(converted),
          unitStr: baseUnit
        };
      }
    }
  }

  const formatted = formatDecimalValue(converted);

  return {
    valStr: formatted !== null ? String(formatted) : String(converted),
    unitStr: targetUnitSymbol
  };
};

export const UnitSwitcherBadge = ({ metricItem, selectedUnitMap, setSelectedUnitMap, presets = [], isEn, withParentheses = false, unitColor, onGlobalChange }) => {
  const [isHovered, setIsHovered] = useState(false);

  const availableUnits = useMemo(() => {
    return getAvailableUnitsForMetric(metricItem, presets);
  }, [metricItem, presets]);

  const uniqueKey = getMetricItemUnitKey(metricItem);
  const metricKey = String(metricItem?.data_type || metricItem?.clave_mqtt || metricItem?.tipo || '').trim().toLowerCase();
  const sub = String(metricItem?.subtopic || '').trim().replace(/^\/+|\/+$/g, '');
  const selectedUnitObj = selectedUnitMap ? (selectedUnitMap[uniqueKey] || (!sub ? selectedUnitMap[metricKey] : null)) : null;
  const currentUnitSymbol = selectedUnitObj ? (selectedUnitObj.unit || selectedUnitObj.name) : (metricItem?.unidad || metricItem?.unit || '');

  const hasConversionUnits = Boolean(availableUnits && availableUnits.length > 1);

  const currentIdx = useMemo(() => {
    if (!hasConversionUnits) return 0;
    if (selectedUnitObj) {
      const idx = availableUnits.findIndex(u => u.unit === selectedUnitObj.unit || u.id === selectedUnitObj.id);
      return idx >= 0 ? idx : 0;
    }
    const idx = availableUnits.findIndex(u => u.unit === currentUnitSymbol || u.unit === metricItem?.unidad);
    return idx >= 0 ? idx : 0;
  }, [availableUnits, selectedUnitObj, currentUnitSymbol, metricItem, hasConversionUnits]);

  const goTo = (newIdx) => {
    const target = availableUnits[newIdx];
    if (!target) return;
    if (onGlobalChange) {
      onGlobalChange(target);
    } else if (setSelectedUnitMap) {
      setSelectedUnitMap(prev => {
        const nextMap = { ...prev };
        if (uniqueKey) {
          nextMap[uniqueKey] = target;
        } else if (metricKey) {
          nextMap[metricKey] = target;
        }
        return nextMap;
      });
    }
  };

  const goPrev = (e) => {
    e.stopPropagation();
    const newIdx = (currentIdx - 1 + availableUnits.length) % availableUnits.length;
    goTo(newIdx);
  };

  const goNext = (e) => {
    e.stopPropagation();
    const newIdx = (currentIdx + 1) % availableUnits.length;
    goTo(newIdx);
  };

  const displaySymbol = withParentheses ? `(${currentUnitSymbol})` : currentUnitSymbol;
  const textColor = unitColor || '#4A4A49';

  if (!hasConversionUnits) {
    return <span style={{ color: textColor, fontWeight: 800 }}>{displaySymbol}</span>;
  }

  return (
    <span
      className="unit-switcher-container"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        userSelect: 'none',
        position: 'relative',
        paddingRight: hasConversionUnits ? (isHovered ? '14px' : '0px') : '0px',
        cursor: 'pointer',
        transition: 'padding-right 0.15s ease'
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={(e) => e.stopPropagation()}
    >
      <span
        style={{
          color: textColor,
          fontWeight: 800,
          fontSize: 'inherit',
          whiteSpace: 'nowrap'
        }}
      >
        {displaySymbol}
      </span>

      {hasConversionUnits && isHovered && (
        <span
          style={{
            position: 'absolute',
            right: '0px',
            top: '50%',
            transform: 'translateY(-50%)',
            display: 'inline-flex',
            flexDirection: 'column',
            justifyContent: 'center',
            alignItems: 'center',
            gap: '0px',
            marginLeft: '2px',
            lineHeight: 1
          }}
        >
          <button
            type="button"
            onClick={goNext}
            title={isEn ? "Switch unit" : "Cambiar unidad"}
            style={{
              background: 'none',
              border: 'none',
              padding: '0 1px',
              margin: 0,
              cursor: 'pointer',
              color: textColor,
              opacity: 0.8,
              fontSize: '10px',
              height: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'opacity 0.1s ease'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.8'; }}
          >
            ▲
          </button>
          <button
            type="button"
            onClick={goPrev}
            title={isEn ? "Switch unit" : "Cambiar unidad"}
            style={{
              background: 'none',
              border: 'none',
              padding: '0 1px',
              margin: 0,
              cursor: 'pointer',
              color: textColor,
              opacity: 0.8,
              fontSize: '10px',
              height: '10px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'opacity 0.1s ease'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; }}
            onMouseLeave={(e) => { e.currentTarget.style.opacity = '0.8'; }}
          >
            ▼
          </button>
        </span>
      )}
    </span>
  );
};
