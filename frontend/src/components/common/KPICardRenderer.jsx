import React, { useMemo, useState, useRef, useEffect, useLayoutEffect, useCallback } from 'react';
import {
  getAvailableUnitsForMetric,
  getMetricItemUnitKey,
  resolveConvertedValueAndUnit,
  canConvertUnits
} from '../../utils/unitConverter';

// Reconciliación DOM ultra-rápida en el sitio (in-place) para evitar parpadeos y permitir transiciones fluidas de CSS
function updateDOMInPlace(currentRoot, newRoot) {
  if (!currentRoot || !newRoot) return;

  function reconcile(curr, next) {
    if (curr.nodeType !== next.nodeType || curr.nodeName !== next.nodeName) {
      curr.parentNode?.replaceChild(next.cloneNode(true), curr);
      return;
    }

    if (curr.nodeType === 3 /* Node.TEXT_NODE */) {
      if (curr.nodeValue !== next.nodeValue) {
        curr.nodeValue = next.nodeValue;
      }
      return;
    }

    if (curr.nodeType === 1 /* Node.ELEMENT_NODE */) {
      if (curr.tagName === 'SCRIPT') return;

      const nextAttrs = next.attributes;
      for (let i = 0; i < nextAttrs.length; i++) {
        const attr = nextAttrs[i];
        if (attr.name === 'style') {
          const currStyle = curr.getAttribute('style') || '';
          const nextStyle = attr.value || '';
          if (currStyle !== nextStyle) {
            // Preservar altura y transiciones en columnas de barras (.bar-pillar) para evitar saltos a 0px
            if (curr.classList && curr.classList.contains('bar-pillar') && curr.style.height && !nextStyle.includes('height:')) {
              const currentHeight = curr.style.height;
              const currentTransition = curr.style.transition;
              curr.setAttribute('style', nextStyle);
              if (currentHeight) curr.style.height = currentHeight;
              if (currentTransition) curr.style.transition = currentTransition;
            } else if (curr.id === 'windSectorGroup' && curr.style.transform && !nextStyle.includes('transform:')) {
              const currentTransform = curr.style.transform;
              const currentOrigin = curr.style.transformOrigin;
              const currentTransition = curr.style.transition;
              curr.setAttribute('style', nextStyle);
              if (currentTransform) curr.style.transform = currentTransform;
              if (currentOrigin) curr.style.transformOrigin = currentOrigin;
              if (currentTransition) curr.style.transition = currentTransition;
            } else {
              curr.setAttribute('style', nextStyle);
            }
          }
        } else if (curr.getAttribute(attr.name) !== attr.value) {
          curr.setAttribute(attr.name, attr.value);
        }
      }

      const currAttrs = curr.attributes;
      for (let i = currAttrs.length - 1; i >= 0; i--) {
        const attrName = currAttrs[i].name;
        if (!next.hasAttribute(attrName)) {
          curr.removeAttribute(attrName);
        }
      }

      const currChildren = Array.from(curr.childNodes);
      const nextChildren = Array.from(next.childNodes);
      const maxLen = Math.max(currChildren.length, nextChildren.length);

      for (let i = 0; i < maxLen; i++) {
        const cChild = currChildren[i];
        const nChild = nextChildren[i];

        if (!cChild && nChild) {
          curr.appendChild(nChild.cloneNode(true));
        } else if (cChild && !nChild) {
          curr.removeChild(cChild);
        } else if (cChild && nChild) {
          reconcile(cChild, nChild);
        }
      }
    }
  }

  const currFirst = currentRoot.firstElementChild;
  const nextFirst = newRoot.firstElementChild;

  if (!currFirst && nextFirst) {
    currentRoot.appendChild(nextFirst.cloneNode(true));
  } else if (currFirst && nextFirst) {
    reconcile(currFirst, nextFirst);
  } else {
    currentRoot.innerHTML = newRoot.innerHTML;
  }
}

// Helper UnitSwitcherBadge para renderizar las flechas de cambio de unidad en plantillas
const LocalUnitSwitcherBadge = ({ metricItem, selectedUnitMap, setSelectedUnitMap, presets, isEn, textColor = '#1e293b' }) => {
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

  if (!hasConversionUnits) {
    return <span style={{ color: textColor, fontWeight: 800 }}>{currentUnitSymbol}</span>;
  }

  const currentIdx = (() => {
    if (selectedUnitObj) {
      const idx = availableUnits.findIndex(u => u.unit === selectedUnitObj.unit || u.id === selectedUnitObj.id);
      return idx >= 0 ? idx : 0;
    }
    const idx = availableUnits.findIndex(u => u.unit === currentUnitSymbol || u.unit === metricItem?.unidad);
    return idx >= 0 ? idx : 0;
  })();

  const goTo = (newIdx) => {
    const target = availableUnits[newIdx];
    if (!target) return;
    const targetKey = uniqueKey || metricKey;
    setSelectedUnitMap(prev => ({ ...prev, [targetKey]: target }));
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

  return (
    <span
      className="unit-switcher-container"
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        userSelect: 'none',
        position: 'relative',
        paddingRight: isHovered ? '14px' : '0px',
        cursor: 'pointer',
        transition: 'padding-right 0.15s ease'
      }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={(e) => e.stopPropagation()}
    >
      <span style={{ color: textColor, fontWeight: 800, whiteSpace: 'nowrap' }}>
        {currentUnitSymbol}
      </span>

      {isHovered && (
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
            width: '12px',
            lineHeight: 1,
            zIndex: 10
          }}
        >
          <span
            role="button"
            tabIndex={0}
            onClick={goPrev}
            style={{ cursor: 'pointer', color: textColor, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '10px', width: '12px' }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" width="10" height="10">
              <polyline points="18 15 12 9 6 15" />
            </svg>
          </span>
          <span
            role="button"
            tabIndex={0}
            onClick={goNext}
            style={{ cursor: 'pointer', color: textColor, display: 'flex', alignItems: 'center', justifyContent: 'center', height: '10px', width: '12px' }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round" width="10" height="10">
              <polyline points="6 9 12 15 18 9" />
            </svg>
          </span>
        </span>
      )}
    </span>
  );
};

/**
 * Componente para renderizar la Tarjeta KPI de un nodo.
 * Si el nodo tiene una plantilla personalizada asignada (con HTML/CSS/JS), la procesa
 * y reemplaza los marcadores de posición (placeholders). De lo contrario, muestra
 * la tarjeta por defecto estandarizada.
 */
export default function KPICardRenderer({
  plantilla,
  data = {},
  isPreview = false,
  metricItem = null,
  selectedUnitMap = null,
  setSelectedUnitMap = null,
  presets = [],
  isEn = false,
  isLive = false,
  minHeight = null,
  showDateTime = true,
  injectAutoDateTime = false
}) {
  const {
    valor = '100',
    raw_valor = null,
    unidad = '°k',
    sensor = 'BME280',
    subtopic = '',
    variable = 'Métrica',
    fecha = '16/09/2026, 20:28:40',
    nodo_nombre = 'Nodo Principal',
    latitud = null,
    longitud = null,
    lat = null,
    lon = null,
    lng = null,
    icono = 'thermometer',
    estado = 'Óptimo',
    multiValues = {}
  } = (data || {});

  const effectiveLat = String(latitud ?? lat ?? data?.latitud ?? data?.lat ?? '-0.95067');
  const effectiveLon = String(longitud ?? lon ?? lng ?? data?.longitud ?? data?.lon ?? data?.lng ?? '-80.74526');

  const rawValForGauge = (raw_valor !== null && raw_valor !== undefined && raw_valor !== '') ? String(raw_valor) : String(valor);

  // Resolver entrada de multiValues de forma flexible (case-insensitive / sin símbolos)
  const findMultiEntry = useCallback((rawKey, mvObj) => {
    if (!rawKey || !mvObj || typeof mvObj !== 'object') return null;
    const cleanKey = String(rawKey).trim().toLowerCase();
    const normalizedKey = cleanKey.replace(/[^a-z0-9]/g, '');
    const found = Object.entries(mvObj).find(([k]) => {
      const kLower = k.toLowerCase();
      return kLower === cleanKey || kLower.replace(/[^a-z0-9]/g, '') === normalizedKey;
    });
    return found ? { key: found[0], entry: found[1] } : null;
  }, []);

  // Convertir un valor numérico de referencia (escala / eje) desde la unidad nativa del nodo a la unidad actualmente elegida
  const convertScaleValue = useCallback((rawNumber, keyOrItem = null) => {
    const num = parseFloat(rawNumber);
    if (isNaN(num)) return rawNumber;

    let targetItem = metricItem;
    if (keyOrItem && typeof keyOrItem === 'object') {
      targetItem = keyOrItem;
    } else if (typeof keyOrItem === 'string' && keyOrItem.trim() !== '') {
      const matched = findMultiEntry(keyOrItem, multiValues);
      if (matched?.entry?.metricItem) {
        targetItem = matched.entry.metricItem;
      }
    }

    if (!targetItem) return num;
    const res = resolveConvertedValueAndUnit(num, targetItem, selectedUnitMap, presets);
    const parsed = parseFloat(res.valStr);
    return isNaN(parsed) ? num : parsed;
  }, [metricItem, multiValues, selectedUnitMap, presets, findMultiEntry]);

  // Calcular rangos convertidos en la unidad activa
  const computedRanges = useMemo(() => {
    const numVal = parseFloat(valor);
    const hasNumericVal = !isNaN(numVal);

    const baseMin = metricItem?.minExpected !== undefined && metricItem?.minExpected !== null && metricItem?.minExpected !== ''
      ? parseFloat(metricItem.minExpected)
      : (metricItem?.min_expected !== undefined && metricItem?.min_expected !== null && metricItem?.min_expected !== '' ? parseFloat(metricItem.min_expected) : 0);

    const baseMax = metricItem?.maxExpected !== undefined && metricItem?.maxExpected !== null && metricItem?.maxExpected !== ''
      ? parseFloat(metricItem.maxExpected)
      : (metricItem?.max_expected !== undefined && metricItem?.max_expected !== null && metricItem?.max_expected !== '' ? parseFloat(metricItem.max_expected) : 100);

    let minRange = convertScaleValue(baseMin, metricItem);
    let maxRange = convertScaleValue(baseMax, metricItem);
    if (maxRange < minRange) {
      const tmp = minRange;
      minRange = maxRange;
      maxRange = tmp;
    }

    if (hasNumericVal) {
      if (numVal > maxRange) {
        maxRange = minRange + Math.ceil((numVal - minRange) * 1.25);
      } else if (numVal < minRange) {
        minRange = Math.floor(numVal);
      }
    }

    const rangeSpan = (maxRange - minRange) || 100;
    const midRange = minRange + (rangeSpan / 2);
    const rawPct = hasNumericVal
      ? Math.min(Math.max(((numVal - minRange) / rangeSpan) * 100, 0), 100)
      : 0;

    return { minRange, midRange, maxRange, rangeSpan, rawPct };
  }, [valor, metricItem, convertScaleValue]);

  // Click interactivo sobre la unidad dentro de la tarjeta KPI para cambiar de unidad (sincronizado con tabla y gráficos)
  const handleContainerClick = useCallback((e) => {
    if (!setSelectedUnitMap) return;
    const unitEl = e.target?.closest?.('.kpi-interactive-unit');
    if (!unitEl) return;
    e.stopPropagation();

    const targetKey = unitEl.getAttribute('data-unit-target') || '__primary__';
    let targetItem = metricItem;
    if (targetKey !== '__primary__') {
      const matched = findMultiEntry(targetKey, multiValues);
      if (matched?.entry?.metricItem) {
        targetItem = matched.entry.metricItem;
      }
    }
    if (!targetItem) return;

    const availableUnits = getAvailableUnitsForMetric(targetItem, presets);
    if (!availableUnits || availableUnits.length <= 1) return;

    const uKey = getMetricItemUnitKey(targetItem);
    const metricKey = String(targetItem?.data_type || targetItem?.clave_mqtt || targetItem?.tipo || '').trim().toLowerCase();
    const sub = String(targetItem?.subtopic || '').trim().replace(/^\/+|\/+$/g, '');
    const selectedObj = selectedUnitMap ? (selectedUnitMap[uKey] || (!sub ? selectedUnitMap[metricKey] : null)) : null;
    const currentSymbol = selectedObj ? (selectedObj.unit || selectedObj.name) : (targetItem?.unidad || targetItem?.unit || '');

    let currentIdx = 0;
    if (selectedObj) {
      const idx = availableUnits.findIndex(u => u.unit === selectedObj.unit || u.id === selectedObj.id);
      if (idx >= 0) currentIdx = idx;
    } else {
      const idx = availableUnits.findIndex(u => u.unit === currentSymbol || u.unit === targetItem?.unidad);
      if (idx >= 0) currentIdx = idx;
    }

    const nextUnit = availableUnits[(currentIdx + 1) % availableUnits.length];
    if (!nextUnit) return;

    setSelectedUnitMap(prev => {
      const nextMap = { ...prev };
      const primaryKey = uKey || metricKey;
      if (primaryKey) nextMap[primaryKey] = nextUnit;

      // Si la tarjeta agrupa múltiples variables del mismo tipo de métrica (ej. 5 barras de Temperatura), sincronizar todo el grupo
      if (Array.isArray(metricItem?.sensorLecturas) && targetItem.metric_id) {
        metricItem.sensorLecturas.forEach(sib => {
          if (sib && String(sib.metric_id) === String(targetItem.metric_id)) {
            const sibKey = getMetricItemUnitKey(sib);
            if (sibKey) nextMap[sibKey] = nextUnit;
          }
        });
      }
      return nextMap;
    });
  }, [setSelectedUnitMap, metricItem, multiValues, presets, selectedUnitMap, findMultiEntry]);

  // Procesamiento del HTML con reemplazo de plantillas / placeholders (100% genérico y editable desde la web)
  const processedHtml = useMemo(() => {
    if (!plantilla || !plantilla.html_code) return null;

    let html = plantilla.html_code;
    const mv = (multiValues && typeof multiValues === 'object') ? multiValues : {};

    const { minRange, midRange, maxRange, rangeSpan, rawPct } = computedRanges;
    const pctVal = rawPct.toFixed(1);

    // Ángulo en grados para aguja circular (0 a 360 deg)
    const angleVal = (rawPct * 3.6).toFixed(1);

    // Ángulo para tacómetro en arco de 280deg (-140deg a +140deg)
    const angleGauge280 = (-140 + (rawPct * 2.8)).toFixed(1);

    // Y-position y Height exactos para columna de mercurio de termómetro SVG (0 a 125px)
    const tempMercuryY = (150 - (rawPct * 1.25)).toFixed(1);
    const tempMercuryHeight = (rawPct * 1.25 + 10).toFixed(1);

    const formatDecimalValue = (val) => {
      if (val === null || val === undefined || isNaN(val)) return null;
      const num = Number(val);
      if (Number.isInteger(num)) return num;
      const rounded = Number(num.toFixed(1));
      return Number.isInteger(rounded) ? rounded : rounded;
    };

    // Generar 9 marcas de escala (ticks) distribuidas entre minRange y maxRange (ya convertidos a la unidad activa)
    const ticks = [];
    for (let i = 0; i < 9; i++) {
      const stepVal = minRange + (i * (rangeSpan / 8));
      const formattedStep = formatDecimalValue(stepVal);
      ticks.push(formattedStep !== null ? String(formattedStep) : String(Math.round(stepVal)));
    }

    // Placeholder dinámico para badge de vivo posicionado pegado en la esquina superior derecha
    const liveBadgeHtml = isLive
      ? '<div style="position:absolute; top:12px; right:12px; display:inline-flex; align-items:center; gap:4px; background:#f0fdf4; border:1px solid #86efac; color:#166534; padding:2px 8px; border-radius:12px; font-size:0.68rem; font-weight:800; white-space:nowrap; z-index:10;"><span style="width:6px; height:6px; background:#22c55e; border-radius:50%;"></span> EN VIVO</div>'
      : '';

    const footerLabelHtml = '';
    const descripcion = metricItem?.description || metricItem?.descripcion || sensor || '';

    const primaryCanSwitch = Boolean(setSelectedUnitMap && metricItem && canConvertUnits(metricItem, presets));
    const switchHint = isEn ? 'Click to switch unit' : 'Clic para cambiar unidad';

    // Helper para envolver unidad interactiva solo fuera de atributos HTML (sin flechas ni alteración de tamaño)
    const renderInteractiveUnit = (unitStr, targetKey, canSwitch, htmlBeforeMatch) => {
      const safeUnit = unitStr ?? '';
      if (!canSwitch || !safeUnit) return safeUnit;
      const lastTextOpen = htmlBeforeMatch.lastIndexOf('<text');
      const lastTextClose = htmlBeforeMatch.lastIndexOf('</text>');
      const insideSvgText = lastTextOpen > lastTextClose;
      if (insideSvgText) {
        return `<tspan class="kpi-interactive-unit kpi-interactive-unit-svg" data-unit-target="${targetKey}" style="cursor:pointer;">${safeUnit}</tspan>`;
      }
      return `<span class="kpi-interactive-unit" data-unit-target="${targetKey}" role="button" tabindex="0" title="${switchHint}">${safeUnit}</span>`;
    };

    // 1. Reemplazar {{UNIDAD}} y {{UNIDAD:clave}} DENTRO de etiquetas/atributos HTML (ej. data-unit="{{UNIDAD}}") con texto plano
    html = html.replace(/<[a-zA-Z][^>]*>/g, (tagStr) => {
      let updatedTag = tagStr.replace(/\{\{(?:UNIDAD|UNIT)\}\}/gi, unidad ?? '');
      updatedTag = updatedTag.replace(/\{\{(?:UNIDAD|UNIT):([a-zA-Z0-9_\-\.\s]+)\}\}/gi, (m, rawKey) => {
        const matched = findMultiEntry(rawKey, mv);
        if (matched) {
          const item = matched.entry;
          return (typeof item === 'object' ? item.unidad : '') || '';
        }
        return '';
      });
      return updatedTag;
    });

    // 2. Reemplazar placeholders escalares (excepto {{UNIDAD}} que se trata en el paso 3 para interactividad)
    const replacements = {
      '{{RAW_VALOR}}': rawValForGauge,
      '{{raw_valor}}': rawValForGauge,
      '{{VALOR_BASE}}': rawValForGauge,
      '{{valor_base}}': rawValForGauge,
      '{{VALOR}}': valor,
      '{{valor}}': valor,
      '{{SENSOR}}': sensor,
      '{{sensor}}': sensor,
      '{{SUBTOPIC}}': subtopic || sensor,
      '{{subtopic}}': subtopic || sensor,
      '{{SUBTOPICO}}': subtopic || sensor,
      '{{subtopico}}': subtopic || sensor,
      '{{DESCRIPCION}}': descripcion,
      '{{descripcion}}': descripcion,
      '{{VARIABLE}}': variable,
      '{{variable}}': variable,
      '{{FECHA}}': (showDateTime || isPreview) ? fecha : '',
      '{{fecha}}': (showDateTime || isPreview) ? fecha : '',
      '{{NODO}}': nodo_nombre,
      '{{nodo}}': nodo_nombre,
      '{{LATITUD}}': effectiveLat,
      '{{latitud}}': effectiveLat,
      '{{LAT}}': effectiveLat,
      '{{lat}}': effectiveLat,
      '{{LONGITUD}}': effectiveLon,
      '{{longitud}}': effectiveLon,
      '{{LON}}': effectiveLon,
      '{{lon}}': effectiveLon,
      '{{LNG}}': effectiveLon,
      '{{lng}}': effectiveLon,
      '{{ICONO}}': icono,
      '{{icono}}': icono,
      '{{ESTADO}}': estado,
      '{{estado}}': estado,
      '{{LIVE_BADGE}}': liveBadgeHtml,
      '{{IS_LIVE}}': isLive ? 'true' : 'false',
      '{{LANG}}': isEn ? 'en' : 'es',
      '{{IS_EN}}': isEn ? 'true' : 'false',
      '{{IS_ES}}': isEn ? 'false' : 'true',
      '{{FOOTER_LABEL}}': footerLabelHtml,
      '{{PORCENTAJE}}': pctVal,
      '{{porcentaje}}': pctVal,
      '{{ANGULO}}': angleVal,
      '{{angulo}}': angleVal,
      '{{ANGULO_280}}': angleGauge280,
      '{{angulo_280}}': angleGauge280,
      '{{TEMP_Y}}': tempMercuryY,
      '{{temp_y}}': tempMercuryY,
      '{{TEMP_HEIGHT}}': tempMercuryHeight,
      '{{temp_height}}': tempMercuryHeight,
      '{{VALOR_MIN}}': formatDecimalValue(minRange),
      '{{valor_min}}': formatDecimalValue(minRange),
      '{{VALOR_MID}}': formatDecimalValue(midRange),
      '{{valor_mid}}': formatDecimalValue(midRange),
      '{{VALOR_MAX}}': formatDecimalValue(maxRange),
      '{{valor_max}}': formatDecimalValue(maxRange),
      '{{VALOR_MIN_INT}}': Math.round(minRange),
      '{{valor_min_int}}': Math.round(minRange),
      '{{VALOR_MID_INT}}': Math.round(midRange),
      '{{valor_mid_int}}': Math.round(midRange),
      '{{VALOR_MAX_INT}}': Math.round(maxRange),
      '{{valor_max_int}}': Math.round(maxRange),
      '{{TICK_1}}': ticks[0],
      '{{TICK_2}}': ticks[1],
      '{{TICK_3}}': ticks[2],
      '{{TICK_4}}': ticks[3],
      '{{TICK_5}}': ticks[4],
      '{{TICK_6}}': ticks[5],
      '{{TICK_7}}': ticks[6],
      '{{TICK_8}}': ticks[7],
      '{{TICK_9}}': ticks[8]
    };

    Object.entries(replacements).forEach(([key, val]) => {
      html = html.replaceAll(key, val ?? '');
    });

    // 3. Reemplazo interactivo de {{UNIDAD}} / {{UNIT}} en contenido visible
    html = html.replace(/\{\{(?:UNIDAD|UNIT)\}\}/gi, (match, offset, fullStr) => {
      return renderInteractiveUnit(unidad, '__primary__', primaryCanSwitch, fullStr.slice(0, offset));
    });

    // 4. Conversión universal de valores de escala editables desde la web:
    // {{CONV:numero}} o {{CONV:numero:clave}} -> convierte un número fijo de eje (ej. 0, 20, 40, 50) a la unidad activa
    html = html.replace(/\{\{CONV:(-?\d+(?:\.\d+)?)(?::([a-zA-Z0-9_\-\.\s]+))?\}\}/gi, (match, rawNum, rawKey) => {
      const conv = convertScaleValue(rawNum, rawKey || null);
      const formatted = formatDecimalValue(conv);
      return formatted !== null ? String(formatted) : String(rawNum);
    });

    // {{CONV_INT:numero}} o {{CONV_INT:numero:clave}} -> versión entera (ideal para @property CSS --min / --max)
    html = html.replace(/\{\{CONV_INT:(-?\d+(?:\.\d+)?)(?::([a-zA-Z0-9_\-\.\s]+))?\}\}/gi, (match, rawNum, rawKey) => {
      const conv = convertScaleValue(rawNum, rawKey || null);
      return !isNaN(conv) ? String(Math.round(conv)) : String(rawNum);
    });

    // 5. Reemplazo dinámico de {{VALOR:clave}} o {{VALUE:clave}}
    html = html.replace(/\{\{(?:VALOR|VALUE):([a-zA-Z0-9_\-\.\s]+)\}\}/gi, (match, rawKey) => {
      const cleanKey = (rawKey || '').trim().toLowerCase();
      const matched = findMultiEntry(rawKey, mv);
      if (matched) {
        const item = matched.entry;
        const val = typeof item === 'object' ? item.valor : item;
        return (val !== undefined && val !== null) ? String(val) : '--';
      }
      if (cleanKey === 'sensor') return sensor || '--';
      if (cleanKey === 'subtopic' || cleanKey === 'subtopico') return subtopic || sensor || '--';
      return '--';
    });

    // 6. Reemplazo dinámico interactivo de {{UNIDAD:clave}} o {{UNIT:clave}}
    html = html.replace(/\{\{(?:UNIDAD|UNIT):([a-zA-Z0-9_\-\.\s]+)\}\}/gi, (match, rawKey, offset, fullStr) => {
      const matched = findMultiEntry(rawKey, mv);
      if (matched) {
        const item = matched.entry;
        const unit = (typeof item === 'object' ? item.unidad : '') || '';
        const itemCanSwitch = Boolean(setSelectedUnitMap && item?.metricItem && canConvertUnits(item.metricItem, presets));
        return renderInteractiveUnit(unit, matched.key, itemCanSwitch, fullStr.slice(0, offset));
      }
      return '';
    });

    // 7. Reemplazo dinámico de {{FECHA:clave}} o {{DATE:clave}}
    html = html.replace(/\{\{(?:FECHA|DATE):([a-zA-Z0-9_\-\.\s]+)\}\}/gi, (match, rawKey) => {
      if (!showDateTime && !isPreview) return '';
      const matched = findMultiEntry(rawKey, mv);
      if (matched) {
        const item = matched.entry;
        const f = typeof item === 'object' ? item.fecha : '';
        return (f !== undefined && f !== null && f !== '') ? String(f) : fecha;
      }
      return fecha;
    });

    // Calcular el valor máximo dinámico entre todas las variables para escala proporcional automática (0 a Max)
    let autoMaxVal = 0;
    Object.values(mv).forEach(item => {
      const val = typeof item === 'object' ? item.valor : item;
      const n = parseFloat(val);
      if (!isNaN(n) && n > autoMaxVal) {
        autoMaxVal = n;
      }
    });

    // 8. Reemplazo de {{PCT:clave:max}}, {{PCT100:clave:max}} o {{BAR_PCT:clave:max}}
    html = html.replace(/\{\{(PCT|PCT100|BAR_PCT):([a-zA-Z0-9_\-\.\s]+)(?::([a-zA-Z0-9_\.\s]+))?\}\}/gi, (match, tagType, rawKey, maxLimit) => {
      const cleanKey = (rawKey || '').trim().toLowerCase();
      const matched = findMultiEntry(rawKey, mv);

      if (matched) {
        const item = matched.entry;
        const val = typeof item === 'object' ? item.valor : item;
        const num = parseFloat(val) || 0;

        const parsedMax = maxLimit && !isNaN(parseFloat(maxLimit)) ? parseFloat(maxLimit) : null;
        const convertedMin = parsedMax !== null ? convertScaleValue(0, rawKey) : 0;
        const convertedMax = parsedMax !== null ? convertScaleValue(parsedMax, rawKey) : (autoMaxVal > 0 ? autoMaxVal : 100);
        const span = (convertedMax - convertedMin) || 100;

        const scaleFactor = (parsedMax !== null || tagType.toUpperCase() !== 'PCT') ? 100 : 92;
        const pct = Math.min(Math.max(((num - convertedMin) / span) * scaleFactor, 0), 100);
        return pct.toFixed(1);
      }

      // Fallback para previsualización sin datos en vivo
      if (cleanKey.includes('month') || cleanKey.includes('year') || cleanKey.includes('total')) return '92';
      if (cleanKey.includes('event') || cleanKey.includes('week')) return '45';
      return '0';
    });

    return html;
  }, [plantilla, valor, unidad, sensor, variable, fecha, nodo_nombre, effectiveLat, effectiveLon, icono, estado, isLive, metricItem, multiValues, isEn, computedRanges, convertScaleValue, findMultiEntry, setSelectedUnitMap, presets, showDateTime, isPreview]);

  const templateHasFecha = useMemo(() => {
    return Boolean(plantilla?.html_code && /\{\{(?:FECHA|DATE)(?::[^}]+)?\}\}/i.test(plantilla.html_code));
  }, [plantilla?.html_code]);

  const cardContainerRef = useRef(null);
  const lastPlantillaIdRef = useRef(null);
  const lastHtmlRef = useRef('');

  // Reconciliación DOM en tiempo real en el sitio (in-place) para evitar parpadeos y permitir transiciones fluidas de barras/diales
  useLayoutEffect(() => {
    if (!plantilla || !plantilla.html_code || !cardContainerRef.current) return;
    const container = cardContainerRef.current;

    const applyAutoDateTimeFooter = (rootParent) => {
      if (!rootParent) return;
      const cardRoot = rootParent.firstElementChild;
      if (!cardRoot) return;
      const existing = cardRoot.querySelector('.kpi-auto-datetime-footer');
      if (injectAutoDateTime && showDateTime && !isPreview && !templateHasFecha) {
        const hasValidFecha = Boolean(fecha && fecha !== '--');
        const labelText = hasValidFecha
          ? String(fecha)
          : (isEn ? 'No data received yet' : 'Aún sin datos recibidos');
        const footerHtml = hasValidFecha
          ? `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" width="12" height="12" style="flex-shrink:0;"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 12"></polyline></svg><span>${labelText}</span>`
          : `<span style="color:#94a3b8;font-style:italic;">${labelText}</span>`;
        if (existing) {
          if (existing.className !== 'kpi-auto-datetime-footer') existing.className = 'kpi-auto-datetime-footer';
          if (existing.innerHTML !== footerHtml) existing.innerHTML = footerHtml;
        } else {
          const footerEl = document.createElement('div');
          footerEl.className = 'kpi-auto-datetime-footer';
          footerEl.innerHTML = footerHtml;
          cardRoot.appendChild(footerEl);
        }
      } else if (existing) {
        existing.remove();
      }
    };

    // Si cambió de plantilla o es la primera carga inicial del contenedor:
    if (lastPlantillaIdRef.current !== plantilla.id || !container.firstElementChild) {
      container.innerHTML = processedHtml;
      applyAutoDateTimeFooter(container);
      lastPlantillaIdRef.current = plantilla.id;
      lastHtmlRef.current = processedHtml;

      // Reactivar y ejecutar cualquier tag <script> embebido en el HTML inicial
      const scriptTags = container.querySelectorAll('script');
      scriptTags.forEach(oldScript => {
        try {
          const newScript = document.createElement('script');
          Array.from(oldScript.attributes).forEach(attr => newScript.setAttribute(attr.name, attr.value));
          newScript.appendChild(document.createTextNode(oldScript.innerHTML));
          oldScript.parentNode?.replaceChild(newScript, oldScript);
        } catch (err) {
          console.warn('Error al ejecutar script embebido de plantilla KPI:', err);
        }
      });
    } else if (lastHtmlRef.current !== processedHtml) {
      // Actualización en el sitio (in-place) sin destruir elementos DOM ni resetear barras a 0px
      const temp = document.createElement('div');
      temp.innerHTML = processedHtml;
      applyAutoDateTimeFooter(temp);
      updateDOMInPlace(container, temp);
      lastHtmlRef.current = processedHtml;
    } else {
      applyAutoDateTimeFooter(container);
    }

    // Enriquecer multiValues con helper .convert(num) para cualquier js_code editado desde la web
    const enrichedMultiValues = {};
    if (multiValues && typeof multiValues === 'object') {
      Object.entries(multiValues).forEach(([k, entry]) => {
        if (entry && typeof entry === 'object') {
          enrichedMultiValues[k] = {
            ...entry,
            convert: (num) => convertScaleValue(num, entry.metricItem || k)
          };
        } else {
          enrichedMultiValues[k] = entry;
        }
      });
    }

    // Ejecutar plantilla.js_code si existe (enriquecido con datos y conversor de escalas en tiempo real)
    const enrichedData = {
      ...data,
      unidad,
      unit: unidad,
      minRange: computedRanges.minRange,
      midRange: computedRanges.midRange,
      maxRange: computedRanges.maxRange,
      convertScale: convertScaleValue,
      latitud: effectiveLat,
      longitud: effectiveLon,
      lat: effectiveLat,
      lon: effectiveLon,
      lng: effectiveLon,
      nodo_nombre: nodo_nombre,
      multiValues: enrichedMultiValues
    };

    if (plantilla.js_code && plantilla.js_code.trim()) {
      try {
        const runFn = new Function('container', 'data', 'multiValues', plantilla.js_code);
        runFn(container, enrichedData, enrichedMultiValues);
      } catch (err) {
        console.warn('Error al ejecutar js_code de plantilla KPI:', err);
      }
    }
  }, [processedHtml, plantilla?.id, plantilla?.js_code, data, effectiveLat, effectiveLon, nodo_nombre, unidad, computedRanges, convertScaleValue, multiValues, showDateTime, injectAutoDateTime, isPreview, templateHasFecha, fecha, isEn]);

  // Si tiene plantilla personalizada con HTML
  if (plantilla && plantilla.html_code) {
    return (
      <div
        className="kpi-custom-template-wrapper"
        data-lang={isEn ? 'en' : 'es'}
        style={{
          width: '100%',
          boxSizing: 'border-box',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'stretch',
          alignItems: 'stretch',
          overflow: 'hidden',
          position: 'relative',
          height: '100%',
          minHeight: minHeight ? `${minHeight}px` : '100%'
        }}
      >
        <style>{`
          ${plantilla.css_code || ''}
          .kpi-custom-card-container,
          .kpi-custom-card-container * {
            box-sizing: border-box !important;
          }
          .kpi-custom-card-container {
            width: 100% !important;
            max-width: 100% !important;
            height: 100% !important;
            min-height: 100% !important;
            margin: 0 auto !important;
            overflow: hidden !important;
            position: relative !important;
            display: flex !important;
            flex-direction: column !important;
            flex: 1 1 100% !important;
          }
          .kpi-custom-card-container > div:first-child,
          .kpi-custom-card-container > section:first-child,
          .kpi-custom-card-container > article:first-child,
          .kpi-custom-card-container > main:first-child {
            position: relative !important;
            width: 100% !important;
            max-width: 100% !important;
            height: 100% !important;
            min-height: 100% !important;
            max-height: 100% !important;
            flex: 1 1 100% !important;
            box-sizing: border-box !important;
            margin: 0 auto !important;
            display: flex !important;
            flex-direction: column !important;
            justify-content: space-between !important;
            box-shadow: 0 4px 18px rgba(15, 23, 42, 0.08), 0 1px 4px rgba(15, 23, 42, 0.04) !important;
          }
          /* Estirar y centrar secciones intermedias (cuerpo de termómetros, diales, etc.) armónicamente sin deformar fuentes */
          .kpi-custom-card-container .termometro-body,
          .kpi-custom-card-container .dial-container,
          .kpi-custom-card-container .gauge-body,
          .kpi-custom-card-container .barometro-body,
          .kpi-custom-card-container [class*="-body"] {
            flex: 1 1 auto !important;
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
          }
          /* Fijar el pie de lectura siempre en la parte inferior alineado */
          .kpi-custom-card-container .termometro-footer,
          .kpi-custom-card-container .gauge-footer,
          .kpi-custom-card-container .barometro-footer,
          .kpi-custom-card-container [class*="-footer"]:not(.kpi-auto-datetime-footer) {
            margin-top: auto !important;
          }
          /* Soporte universal bilingüe para plantillas personalizadas */
          .kpi-custom-template-wrapper[data-lang="es"] .lang-en,
          .kpi-custom-template-wrapper:not([data-lang="en"]) .lang-en {
            display: none !important;
          }
          .kpi-custom-template-wrapper[data-lang="es"] .lang-es,
          .kpi-custom-template-wrapper:not([data-lang="en"]) .lang-es {
            display: inline !important;
          }
          .kpi-custom-template-wrapper[data-lang="en"] .lang-es {
            display: none !important;
          }
          .kpi-custom-template-wrapper[data-lang="en"] .lang-en {
            display: inline !important;
          }
          /* Estandarización de títulos de cabeceras en tarjetas personalizadas */
          .kpi-custom-card-container .temp-card-header,
          .kpi-custom-card-container .gauge-header,
          .kpi-custom-card-container .compass-header {
            text-align: center !important;
            margin-bottom: 12px !important;
            width: 100% !important;
          }
          .kpi-custom-card-container .temp-card-title,
          .kpi-custom-card-container .gauge-title,
          .kpi-custom-card-container .compass-title {
            font-size: 0.88rem !important;
            font-weight: 800 !important;
            color: #334155 !important;
            letter-spacing: 0.05em !important;
            margin: 0 !important;
            text-align: center !important;
            text-transform: uppercase !important;
          }
          /* Transición suave fluida para barras y diales sin parpadeos */
          .kpi-custom-card-container .bar-pillar {
            transition: height 0.6s cubic-bezier(0.16, 1, 0.3, 1) !important;
          }
          .kpi-custom-card-container .compass-sector-group {
            transition: transform 0.6s cubic-bezier(0.4, 0, 0.2, 1) !important;
          }
          /* Unidad interactiva clicable sin alterar color, subrayado ni tamaño original */
          .kpi-custom-card-container .kpi-interactive-unit {
            cursor: pointer !important;
            display: inline !important;
            width: auto !important;
            min-width: 0 !important;
            max-width: none !important;
            padding: 0 !important;
            margin: 0 !important;
            line-height: inherit !important;
            font-size: inherit !important;
            font-weight: inherit !important;
            user-select: none;
            pointer-events: auto !important;
          }
          .kpi-custom-card-container .kpi-interactive-unit-svg {
            cursor: pointer !important;
            pointer-events: auto !important;
          }
          /* Centrado vertical limpio del cuerpo principal en plantillas personalizadas (sin dejar espacio muerto abajo cuando no hay fecha) */
          .kpi-custom-card-container > div:first-child > :nth-child(2):not(.kpi-auto-datetime-footer),
          .kpi-custom-card-container > section:first-child > :nth-child(2):not(.kpi-auto-datetime-footer),
          .kpi-custom-card-container > article:first-child > :nth-child(2):not(.kpi-auto-datetime-footer),
          .kpi-custom-card-container > main:first-child > :nth-child(2):not(.kpi-auto-datetime-footer) {
            margin-top: auto !important;
            margin-bottom: auto !important;
          }
          /* Adaptación interna limpia cuando está activa la fecha y hora (sin alterar el tamaño externo de la tarjeta ni recortar gráficas altas) */
          .kpi-custom-card-container.kpi-has-auto-datetime > div:first-child,
          .kpi-custom-card-container.kpi-has-auto-datetime > section:first-child,
          .kpi-custom-card-container.kpi-has-auto-datetime > article:first-child,
          .kpi-custom-card-container.kpi-has-auto-datetime > main:first-child {
            padding-top: 10px !important;
            padding-bottom: 8px !important;
            overflow: hidden !important;
          }
          .kpi-custom-card-container.kpi-has-auto-datetime > div:first-child > :not(.kpi-auto-datetime-footer),
          .kpi-custom-card-container.kpi-has-auto-datetime > section:first-child > :not(.kpi-auto-datetime-footer),
          .kpi-custom-card-container.kpi-has-auto-datetime > article:first-child > :not(.kpi-auto-datetime-footer),
          .kpi-custom-card-container.kpi-has-auto-datetime > main:first-child > :not(.kpi-auto-datetime-footer) {
            zoom: 0.87;
            min-height: 0 !important;
          }
          .kpi-custom-card-container.kpi-has-auto-datetime > div:first-child > :nth-last-child(2):not(:first-child):not(:nth-child(2)),
          .kpi-custom-card-container.kpi-has-auto-datetime > section:first-child > :nth-last-child(2):not(:first-child):not(:nth-child(2)),
          .kpi-custom-card-container.kpi-has-auto-datetime > article:first-child > :nth-last-child(2):not(:first-child):not(:nth-child(2)),
          .kpi-custom-card-container.kpi-has-auto-datetime > main:first-child > :nth-last-child(2):not(:first-child):not(:nth-child(2)) {
            margin-top: 0 !important;
            margin-bottom: 0 !important;
          }
          .kpi-custom-card-container .kpi-auto-datetime-footer {
            display: flex !important;
            align-items: center !important;
            justify-content: center !important;
            gap: 5px !important;
            font-size: 0.72rem !important;
            font-weight: 700 !important;
            color: #475569 !important;
            height: 22px !important;
            padding-top: 5px !important;
            margin-top: 4px !important;
            border-top: 1px solid rgba(148, 163, 184, 0.22) !important;
            width: 100% !important;
            flex-shrink: 0 !important;
            line-height: 1.15 !important;
            text-align: center !important;
            box-sizing: border-box !important;
          }
        `}</style>

        <div style={{ width: '100%', position: 'relative', height: '100%', flex: '1 1 100%', display: 'flex', flexDirection: 'column' }}>
          <div
            ref={cardContainerRef}
            onClick={handleContainerClick}
            className={`kpi-custom-card-container ${injectAutoDateTime && showDateTime && !isPreview && !templateHasFecha ? 'kpi-has-auto-datetime' : ''}`}
            data-lat={effectiveLat}
            data-lon={effectiveLon}
            data-nodo={nodo_nombre}
            style={{ width: '100%', height: '100%', flex: '1 1 100%', boxSizing: 'border-box', margin: '0 auto', overflow: 'hidden', display: 'flex', flexDirection: 'column' }}
          />
        </div>
      </div>
    );
  }

  // Tarjeta KPI por defecto (Estándar del sistema)
  return (
    <div
      className="kpi-card-default"
      style={{
        width: '100%',
        maxWidth: '460px',
        height: '100%',
        minHeight: minHeight ? `${minHeight}px` : 'auto',
        boxSizing: 'border-box',
        margin: '0 auto',
        backgroundColor: '#ffffff',
        border: '1.5px solid #2563eb33',
        borderRadius: '12px',
        padding: '1.25rem 1.5rem',
        boxShadow: '0 4px 18px rgba(15, 23, 42, 0.08), 0 1px 4px rgba(15, 23, 42, 0.04)',
        position: 'relative',
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'space-between',
        textAlign: 'center',
        gap: '12px',
        userSelect: 'none',
        transition: 'all 0.3s ease'
      }}
    >
      {/* Título de la variable */}
      <span
        style={{
          fontSize: '0.85rem',
          fontWeight: 800,
          color: '#1e3a8a',
          letterSpacing: '0.08em',
          textTransform: 'uppercase'
        }}
      >
        {variable}
      </span>

      {/* Badge del Sensor */}
      <div
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '5px',
          backgroundColor: '#eff6ff',
          border: '1px solid #bfdbfe',
          borderRadius: '6px',
          padding: '2px 8px',
          fontSize: '0.72rem',
          fontWeight: 700,
          color: '#2563eb'
        }}
      >
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12">
          <rect x="4" y="4" width="16" height="16" rx="3" />
          <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.3" />
        </svg>
        <span>{sensor}</span>
      </div>

      {/* Valor + Unidad + Ícono */}
      {(() => {
        const valStr = String(valor);
        const valLength = valStr.length;
        const dynamicFontSize = valLength > 12 ? '1.4rem' : valLength > 8 ? '1.8rem' : 'clamp(2.1rem, 5vw, 2.9rem)';
        const dynamicUnitSize = valLength > 12 ? '1.1rem' : valLength > 8 ? '1.3rem' : 'clamp(1.4rem, 3.5vw, 1.7rem)';

        return (
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '12px',
              margin: '10px 0',
              width: '100%',
              flexWrap: 'wrap',
              wordBreak: 'break-word'
            }}
          >
            <div style={{ fontSize: dynamicFontSize, fontWeight: 900, color: '#0f172a', lineHeight: 1.1 }}>
              {valor} <span style={{ fontSize: dynamicUnitSize, fontWeight: 800, color: '#1e293b' }}>{unidad}</span>
            </div>

            {/* Ícono de termómetro / sensor */}
            <div style={{ color: '#cbd5e1', display: 'flex', alignItems: 'center' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" width="38" height="38">
                <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" />
              </svg>
            </div>
          </div>
        );
      })()}

      {/* Fecha / Hora de última lectura en texto limpio */}
      {showDateTime && (
        <div
          style={{
            display: 'inline-flex',
            alignItems: 'center',
            gap: '6px',
            fontSize: '0.73rem',
            fontWeight: 700,
            color: '#64748b'
          }}
        >
          <span style={{ textTransform: 'uppercase', letterSpacing: '0.04em' }}>ÚLT. LECTURA</span>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12">
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 7 12 12 15 15" />
          </svg>
          <span>{fecha}</span>
        </div>
      )}
    </div>
  );
}
