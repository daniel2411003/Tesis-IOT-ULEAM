import { API_BASE_URL, fetchDeduplicated } from '../config/api';
import React, { useState, useEffect, useMemo, useCallback, useRef } from 'react';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import '../styles/VisualizarHistorico.css';
import EditableText from '../components/EditableText';
import ModalExportarCSV from '../components/ModalExportarCSV';
import { useLanguage } from '../context/LanguageContext';
import { usePageTitle } from '../hooks/usePageTitle';
import { formatDecimalValue, resolveConvertedValueAndUnit, UnitSwitcherBadge, directConvert, getStorageBaseUnit, shouldHideMetricFromCharts, isStringMetric } from '../utils/unitConverter';

// Mapeador de Íconos y Temas
const DYNAMIC_ICONS_PUBLIC = {
  termometro: { class: 'theme-orange', hex: '#ea580c', bg: '#fff7ed', icon: <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" /> },
  humedad: { class: 'theme-blue', hex: '#2563eb', bg: '#eff6ff', icon: <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" /> },
  presion: { class: 'theme-green', hex: '#10b981', bg: '#ecfdf5', icon: <><circle cx="12" cy="12" r="9" /><line x1="12" y1="12" x2="15" y2="9" /></> },
  viento: { class: 'theme-cyan', hex: '#06b6d4', bg: '#ecfeff', icon: <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" /> },
  lluvia: { class: 'theme-purple', hex: '#8b5cf6', bg: '#f5f3ff', icon: <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25M8 16v4m4-2v4m4-4v4" /> },
  luz: { class: 'theme-orange', hex: '#f59e0b', bg: '#fffbeb', icon: <><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></> },
  energia: { class: 'theme-blue', hex: '#6366f1', bg: '#eef2ff', icon: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /> },
  ph: { class: 'theme-green', hex: '#14b8a6', bg: '#f0fdfa', icon: <path d="M10 2v7.31L4.75 18.25A2 2 0 0 0 6.46 21.2h11.08a2 2 0 0 0 1.71-2.95L14 9.31V2" /> },
  sonido: { class: 'theme-purple', hex: '#a855f7', bg: '#faf5ff', icon: <><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /></> },
  general: { class: 'theme-red', hex: '#b91c1c', bg: '#fef2f2', icon: <><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></> }
};

const VAR_PALETTE = [
  { class: 'theme-red', hex: '#b91c1c', bg: '#fef2f2', border: '#fca5a5' },    // Solid Dark Red
  { class: 'theme-blue', hex: '#2563eb', bg: '#eff6ff', border: '#93c5fd' },   // Vibrant Blue
  { class: 'theme-green', hex: '#10b981', bg: '#ecfdf5', border: '#6ee7b7' },  // Emerald Green
  { class: 'theme-amber', hex: '#d97706', bg: '#fffbeb', border: '#fcd34d' },  // Amber Orange
  { class: 'theme-purple', hex: '#8b5cf6', bg: '#f5f3ff', border: '#c4b5fd' }, // Violet / Purple
  { class: 'theme-pink', hex: '#ec4899', bg: '#fdf2f8', border: '#fbcfe8' },   // Magenta / Pink
  { class: 'theme-cyan', hex: '#06b6d4', bg: '#ecfeff', border: '#67e8f9' }    // Cyan
];

const getTheme = (clave, icono, idx = 0) => {
  let baseTheme = null;
  if (icono && DYNAMIC_ICONS_PUBLIC[icono]) {
    baseTheme = DYNAMIC_ICONS_PUBLIC[icono];
  } else {
    const t = (clave || '').toLowerCase();
    if (t.includes('temp')) baseTheme = DYNAMIC_ICONS_PUBLIC.termometro;
    else if (t.includes('hum') || t.includes('soil')) baseTheme = DYNAMIC_ICONS_PUBLIC.humedad;
    else if (t.includes('press') || t.includes('presion')) baseTheme = DYNAMIC_ICONS_PUBLIC.presion;
    else if (t.includes('wind') || t.includes('viento')) baseTheme = DYNAMIC_ICONS_PUBLIC.viento;
    else if (t.includes('rain') || t.includes('lluvia')) baseTheme = DYNAMIC_ICONS_PUBLIC.lluvia;
    else if (t.includes('ph')) baseTheme = DYNAMIC_ICONS_PUBLIC.ph;
    else if (t.includes('oxigen') || t.includes('oxy')) baseTheme = DYNAMIC_ICONS_PUBLIC.oxigeno;
  }

  const targetIdx = (idx !== null && idx !== undefined) ? idx : 0;
  const paletteItem = VAR_PALETTE[Math.abs(targetIdx) % VAR_PALETTE.length];
  return {
    class: paletteItem.class,
    hex: paletteItem.hex,
    bg: paletteItem.bg,
    border: paletteItem.border,
    icon: baseTheme ? baseTheme.icon : DYNAMIC_ICONS_PUBLIC.general.icon
  };
};

// Helper para obtener la URL completa de la imagen del símbolo de la métrica desde la BD (backend/public/symbols/...)
const getMetricSymbolUrl = (l) => {
  const backendHost = API_BASE_URL.replace(/\/api\/?$/, '');
  const symbolImage = l?.symbol_image || l?.metric_symbol_image || l?.icono_imagen || l?.metric?.symbol_image || l?.subvariable?.symbol_image;

  if (symbolImage && typeof symbolImage === 'string' && symbolImage.trim() !== '') {
    if (symbolImage.startsWith('data:') || symbolImage.startsWith('http://') || symbolImage.startsWith('https://')) {
      return symbolImage;
    }
    const cleanPath = symbolImage.startsWith('/') ? symbolImage : `/${symbolImage}`;
    const relativePath = cleanPath.startsWith('/storage/') ? cleanPath.replace('/storage', '') : cleanPath;
    return `${backendHost}${relativePath}`;
  }

  return `${backendHost}/symbols/default.webp`;
};

const getSensorName = (l) => {
  if (!l) return '';
  if (typeof l.sensor === 'string' && l.sensor.trim()) return l.sensor.trim();
  if (l.sensor && typeof l.sensor === 'object' && (l.sensor.nombre || l.sensor.name || l.sensor.name_es || l.sensor.name_en || l.sensor.modelo)) {
    return (l.sensor.nombre || l.sensor.name || l.sensor.name_es || l.sensor.name_en || l.sensor.modelo).trim();
  }
  if (typeof l.sensor_nombre === 'string' && l.sensor_nombre.trim()) return l.sensor_nombre.trim();
  if (typeof l.sensor_name === 'string' && l.sensor_name.trim()) return l.sensor_name.trim();
  if (typeof l.sensor_modelo === 'string' && l.sensor_modelo.trim()) return l.sensor_modelo.trim();
  if (typeof l.modelo === 'string' && l.modelo.trim()) return l.modelo.trim();

  // Pattern match known sensors in string metadata
  const textToSearch = `${l.tipo || ''} ${l.nombre || ''} ${l.clave_mqtt || ''} ${l.data_type || ''}`;
  const match = textToSearch.match(/\b(MQ-\d+|DHT\d+|HC-SR\d+|HX\d+|BMP\d+|BME\d+|GPS|DS18B20)\b/i);
  if (match) return match[1].toUpperCase();

  if (l.tipo && typeof l.tipo === 'string' && l.tipo.trim()) {
    return l.tipo.trim();
  }
  return '';
};

// Obtener una clave única por métrica/lectura para evitar colisiones cuando comparten json_key entre subtopics o sensores
const getLecturaUniqueKey = (l) => {
  if (!l) return '';
  if (typeof l === 'string') return l;
  if (l.id !== undefined && l.id !== null && l.id !== '') return String(l.id);
  if (l.nsm_id !== undefined && l.nsm_id !== null && l.nsm_id !== '') return String(l.nsm_id);
  const sub = String(l.subtopic || '').trim().replace(/^\/+|\/+$/g, '');
  const rawKey = String(l.data_type || l.clave_mqtt || l.tipo || '').trim();
  if (sub && rawKey) return `${sub}::${rawKey}`;
  if (l.sensor_id && rawKey) return `sensor_${l.sensor_id}::${rawKey}`;
  const sName = getSensorName(l);
  if (sName && rawKey) return `${sName}::${rawKey}`;
  return rawKey;
};

// Helper para obtener lista ordenada de claves candidatas para una lectura (priorizando subtopic y nsm_id sobre la clave genérica)
const getCandidateKeysForLectura = (itemOrDataType) => {
  if (!itemOrDataType) return [];
  if (typeof itemOrDataType === 'string') return [itemOrDataType];

  const l = itemOrDataType;
  const rawKey = String(l.data_type || l.clave_mqtt || l.tipo || '').trim();
  const subtopic = String(l.subtopic || '').trim().replace(/^\/+|\/+$/g, '');
  const nsmId = l.id || l.nsm_id || l.node_sensor_metric_id;
  const sensorId = l.sensor_id;
  const sensorName = String(l.sensor || '').trim().toLowerCase().replace(/[^a-z0-9_]+/g, '_');

  const keys = [];
  if (subtopic && rawKey) {
    keys.push(`${subtopic}/${rawKey}`);
    keys.push(`${subtopic}::${rawKey}`);
    keys.push(`${rawKey}_${subtopic}`);
  }
  if (nsmId) {
    keys.push(`nsm_${nsmId}`);
    keys.push(String(nsmId));
    if (rawKey) {
      keys.push(`nsm_${nsmId}_${rawKey}`);
    }
  }
  if (sensorId && rawKey) {
    keys.push(`sensor_${sensorId}_${rawKey}`);
    keys.push(`sensor_${sensorId}::${rawKey}`);
  }
  if (sensorName && rawKey) {
    keys.push(`sensor_${sensorName}_${rawKey}`);
  }
  if (rawKey && !subtopic) {
    keys.push(rawKey);
  }
  return keys;
};

// Verificar si una lectura está activa en el mapa de variables activas
const isLecturaActive = (l, activeMap) => {
  if (!l || !activeMap) return false;
  const uKey = getLecturaUniqueKey(l);
  if (activeMap[uKey] !== undefined) return Boolean(activeMap[uKey]);
  if (l.id !== undefined && l.id !== null && activeMap[String(l.id)] !== undefined) return Boolean(activeMap[String(l.id)]);
  if (l.nsm_id !== undefined && l.nsm_id !== null && activeMap[String(l.nsm_id)] !== undefined) return Boolean(activeMap[String(l.nsm_id)]);
  const sub = String(l.subtopic || '').trim().replace(/^\/+|\/+$/g, '');
  if (sub && l.data_type && activeMap[`${sub}::${l.data_type}`] !== undefined) return Boolean(activeMap[`${sub}::${l.data_type}`]);
  if (sub && l.data_type && activeMap[`${sub}/${l.data_type}`] !== undefined) return Boolean(activeMap[`${sub}/${l.data_type}`]);
  if (!sub && l.data_type && activeMap[l.data_type] !== undefined) return Boolean(activeMap[l.data_type]);
  return false;
};

// Botón Marcar Todas parcial con estado neutro inicial y hover verde
const MarcarTodasBtnPartial = ({ onClick }) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [hovered, setHovered] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '6px 14px',
        borderRadius: '10px',
        border: `1.5px solid ${hovered ? '#b91c1c' : '#cbd5e1'}`,
        backgroundColor: hovered ? '#fef2f2' : '#ffffff',
        color: hovered ? '#b91c1c' : '#334155',
        fontWeight: 700,
        fontSize: '0.81rem',
        cursor: 'pointer',
        boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
        transition: 'all 0.2s ease',
        whiteSpace: 'nowrap'
      }}
    >
      <span style={{
        width: '15px',
        height: '15px',
        borderRadius: '4px',
        border: `1.5px solid ${hovered ? '#b91c1c' : '#94a3b8'}`,
        backgroundColor: hovered ? '#b91c1c' : '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: hovered ? '#ffffff' : 'transparent',
        fontSize: '10px',
        fontWeight: 900,
        transition: 'all 0.2s ease'
      }}>✓</span>
      <span>{isEn ? 'Check All' : 'Marcar Todas'}</span>
    </button>
  );
};

// Botón Desmarcar Todas con hover de borde rojo y X resaltada
const DesmarcarTodasBtn = ({ onClick }) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [hovered, setHovered] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        gap: '6px',
        padding: '6px 14px',
        borderRadius: '10px',
        border: `1.5px solid ${hovered ? '#ef4444' : '#cbd5e1'}`,
        backgroundColor: hovered ? '#fef2f2' : '#ffffff',
        color: hovered ? '#dc2626' : '#475569',
        fontWeight: 700,
        fontSize: '0.81rem',
        cursor: 'pointer',
        boxShadow: hovered ? '0 3px 10px rgba(239, 68, 68, 0.2)' : '0 2px 5px rgba(0,0,0,0.04)',
        transition: 'all 0.2s ease',
        whiteSpace: 'nowrap'
      }}
    >
      <span style={{
        width: '15px',
        height: '15px',
        borderRadius: '4px',
        border: `1.5px solid ${hovered ? '#ef4444' : '#94a3b8'}`,
        backgroundColor: hovered ? '#ef4444' : '#f1f5f9',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: hovered ? '#ffffff' : '#64748b',
        fontSize: '10px',
        fontWeight: 900,
        transition: 'all 0.2s ease'
      }}>✕</span>
      <span>{isEn ? 'Deselect All' : 'Desmarcar Todas'}</span>
    </button>
  );
};

// Botón SVG únicamente (icon-only) para Desmarcar Todas (Hover Rojo)
const DesmarcarTodasIconBtn = ({ onClick }) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const [hovered, setHovered] = useState(false);
  return (
    <button
      type="button"
      onClick={onClick}
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{
        display: 'inline-flex',
        alignItems: 'center',
        justifyContent: 'center',
        width: '32px',
        height: '32px',
        borderRadius: '8px',
        border: `1.5px solid ${hovered ? '#ef4444' : '#cbd5e1'}`,
        backgroundColor: hovered ? '#fef2f2' : '#ffffff',
        color: hovered ? '#dc2626' : '#64748b',
        cursor: 'pointer',
        boxShadow: hovered ? '0 2px 8px rgba(239, 68, 68, 0.25)' : '0 1px 3px rgba(0,0,0,0.04)',
        transition: 'all 0.2s ease',
        flexShrink: 0
      }}
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="15" height="15">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
  );
};

// Tooltip interactivo personalizado para el gráfico histórico
const CustomPublicChartTooltip = ({ active, payload, label, nodoSeleccionado, activeLecturas = [], selectedUnitMap = {}, metricasPresets = [] }) => {
  if (!active || !payload || !payload.length) return null;

  const itemData = payload[0]?.payload || {};
  if (
    label === '__start_pad__' ||
    label === '__end_pad__' ||
    (typeof label === 'string' && label.startsWith('__')) ||
    itemData?.isPadding ||
    itemData?.time === '__start_pad__' ||
    itemData?.time === '__end_pad__'
  ) {
    return null;
  }
  let dateStr = '';
  let timeStr = label || itemData.time || itemData.shortTime || '';

  if (itemData.dateTime) {
    const parts = itemData.dateTime.split(/[\s,]+/);
    if (parts.length >= 2) {
      dateStr = parts[0];
      if (!timeStr) timeStr = parts[1];
    } else {
      dateStr = itemData.dateTime;
    }
  } else if (itemData.created_at) {
    try {
      const d = new Date(itemData.created_at);
      dateStr = d.toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
      if (!timeStr) {
        timeStr = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
      }
    } catch (e) { }
  }

  if (!dateStr && label && typeof label === 'string' && label.includes(' ')) {
    const parts = label.split(' ');
    dateStr = parts[0];
    if (!timeStr) timeStr = parts[1];
  }

  if (!dateStr) {
    dateStr = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  const lecturas = (nodoSeleccionado?.lecturas && nodoSeleccionado.lecturas.length > 0)
    ? nodoSeleccionado.lecturas
    : activeLecturas;

  return (
    <div style={{
      backgroundColor: 'rgba(15, 23, 42, 0.95)',
      backdropFilter: 'blur(12px)',
      border: '1px solid rgba(255, 255, 255, 0.15)',
      borderRadius: '12px',
      padding: '10px 14px',
      color: '#ffffff',
      boxShadow: '0 10px 25px rgba(0,0,0,0.3)',
      fontSize: '0.82rem',
      minWidth: '160px'
    }}>
      <div style={{ marginBottom: '6px', borderBottom: '1px solid rgba(255,255,255,0.1)', paddingBottom: '6px', display: 'flex', flexDirection: 'column', gap: '2px' }}>
        <div style={{ fontWeight: 800, color: '#38bdf8', fontSize: '0.86rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" style={{ color: '#38bdf8', flexShrink: 0 }}>
            <circle cx="12" cy="12" r="9" />
            <polyline points="12 6 12 12 15 14" />
          </svg>
          <span>{timeStr}</span>
        </div>
        <div style={{ fontWeight: 700, color: '#94a3b8', fontSize: '0.78rem', display: 'flex', alignItems: 'center', gap: '6px' }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="13" height="13" style={{ color: '#94a3b8', flexShrink: 0 }}>
            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
            <line x1="16" y1="2" x2="16" y2="6" />
            <line x1="8" y1="2" x2="8" y2="6" />
            <line x1="3" y1="10" x2="21" y2="10" />
          </svg>
          <span>{dateStr}</span>
        </div>
      </div>
      <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
        {payload.map((item, idx) => {
          const color = item.color || item.fill || '#b91c1c';
          const dataTypeKey = item.dataKey || item.name;
          const matchedLectura = lecturas.find(l => l.data_type === dataTypeKey || (item.name && (item.name.includes(l.tipo) || item.name.includes(l.data_type))));
          const { valStr: formattedVal, unitStr: formattedUnit } = resolveConvertedValueAndUnit(item.value, matchedLectura, selectedUnitMap, metricasPresets, true);

          return (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: color, display: 'inline-block', flexShrink: 0 }} />
              <span style={{ fontWeight: 800, color: '#ffffff', fontSize: '0.88rem' }}>
                {formattedVal} {formattedUnit}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
};

// Tick personalizado inclinado en diagonal (-35deg) para fechas limpias en el eje X
const CustomXAxisTick = ({ x, y, payload }) => {
  if (!payload || !payload.value) return null;
  const rawStr = String(payload.value).trim();
  const parts = rawStr.split(' ');
  let dateText = parts[0] || rawStr;
  let timeText = parts.length > 1 ? parts.slice(1).join(' ') : '';

  return (
    <g transform={`translate(${x},${y}) rotate(-35)`}>
      <text textAnchor="end" fill="#0f172a" fontSize="9.5" fontWeight="800">
        <tspan fill="#0f2c59">{dateText}</tspan>
        {timeText && <tspan fill="#64748b" fontSize="8" dx="4">{timeText}</tspan>}
      </text>
    </g>
  );
};

// Tick personalizado para el eje Y (con color configurable)
const renderCustomYAxisTick = (color) => (props) => {
  const { x, y, payload } = props;
  const strokeColor = color || '#475569';

  return (
    <g transform={`translate(${x},${y})`}>
      <text
        x={-6}
        y={0}
        dy={4}
        textAnchor="end"
        fill={strokeColor}
        fontSize={11}
        fontWeight={600}
      >
        {payload.value}
      </text>
    </g>
  );
};

// Función auxiliar para calcular escala Y elegante con extensión para que la línea continúe hacia arriba
const calculateNiceScale = (dataList, keys) => {
  if (!dataList || dataList.length === 0 || !keys || keys.length === 0) {
    return { domain: [0, 10], ticks: [0, 2.5, 5, 7.5, 10] };
  }
  let maxVal = 0;
  dataList.forEach(d => {
    keys.forEach(k => {
      const v = parseFloat(d[k]);
      if (!isNaN(v) && v > maxVal) maxVal = v;
    });
  });
  if (maxVal === 0) maxVal = 10;

  const possibleSteps = [0.1, 0.2, 0.5, 1, 2, 2.5, 3, 4, 5, 10, 15, 20, 25, 30, 40, 50, 100, 200, 250, 500, 1000];
  let step = possibleSteps.find(s => s * 3 >= maxVal);
  if (!step) {
    step = Math.ceil((maxVal / 3) / 10) * 10 || 1;
  }

  const count = step * 3 >= maxVal ? 3 : 4;
  const maxTick = step * count;
  const ticks = [];
  for (let i = 0; i <= count; i++) {
    const val = Math.round(i * step * 100) / 100;
    ticks.push(val);
  }

  const domainMax = Math.ceil(maxTick + step * 0.45);
  return { domain: [0, domainMax], ticks };
};

// Opciones de agrupación de tiempo
const agrupacionOptions = [
  { value: '15', label: '15 min' },
  { value: '30', label: '30 min' },
  { value: '45', label: '45 min' },
  { value: '60', label: '1 hora' },
  { value: '120', label: '2 horas' },
  { value: '180', label: '3 horas' },
  { value: '240', label: '4 horas' },
  { value: '360', label: '6 horas' },
  { value: '480', label: '8 horas' },
  { value: '720', label: '12 horas' },
  { value: '1440', label: '1 día' }
];

// Componente Custom Select para la Selección de Nodo / Dispositivo en la Interfaz Pública
const PublicCustomSelectNode = ({ nodos, selectedNodeId, onSelect, placeholder = "-- Seleccionar Dispositivo / Nodo --" }) => {
  const [open, setOpen] = useState(false);
  const ref = React.useRef(null);
  const containerRef = React.useRef(null);
  const textRef = React.useRef(null);
  const [scrollDist, setScrollDist] = useState(0);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, []);

  const selectedNode = nodos.find(n => n.id.toString() === (selectedNodeId || '').toString());
  const displayText = selectedNode ? selectedNode.nombre : placeholder;

  useEffect(() => {
    const checkOverflow = () => {
      if (containerRef.current && textRef.current) {
        const containerWidth = containerRef.current.clientWidth;
        const textWidth = textRef.current.scrollWidth;
        if (textWidth > containerWidth + 4) {
          setScrollDist(textWidth - containerWidth);
        } else {
          setScrollDist(0);
        }
      }
    };

    checkOverflow();
    const timer = setTimeout(checkOverflow, 120);
    window.addEventListener('resize', checkOverflow);
    return () => {
      clearTimeout(timer);
      window.removeEventListener('resize', checkOverflow);
    };
  }, [displayText, selectedNodeId, nodos]);

  return (
    <div className="public-custom-select-wrapper" ref={ref}>
      <button
        type="button"
        className={`public-custom-select-trigger ${open ? 'active' : ''}`}
        onClick={() => setOpen(!open)}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', flex: 1, minWidth: 0 }}>
          <span className="public-select-icon-badge">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
              <rect x="2" y="2" width="20" height="8" rx="1.5" />
              <rect x="2" y="14" width="20" height="8" rx="1.5" />
              <circle cx="6" cy="6" r="1.5" fill="currentColor" />
              <circle cx="6" cy="18" r="1.5" fill="currentColor" />
            </svg>
          </span>
          <div
            ref={containerRef}
            style={{
              overflow: 'hidden',
              flex: 1,
              minWidth: 0,
              display: 'flex',
              alignItems: 'center',
              position: 'relative'
            }}
          >
            <span
              ref={textRef}
              className={`public-select-text-inner ${scrollDist > 0 ? 'marquee-scrolling' : ''}`}
              style={{
                fontWeight: 700,
                fontSize: '0.88rem',
                color: selectedNode ? '#0f2c59' : '#64748b',
                whiteSpace: 'nowrap',
                display: 'inline-block',
                '--marquee-dist': `-${scrollDist}px`,
                '--marquee-duration': `${Math.max(6, scrollDist / 18 + 3)}s`
              }}
            >
              {displayText}
            </span>
          </div>
        </div>
        <svg className={`public-select-chevron ${open ? 'rotated' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div className="public-custom-select-dropdown">
          <div
            className={`public-select-option ${!selectedNodeId ? 'selected' : ''}`}
            onClick={() => {
              onSelect('');
              setOpen(false);
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
              <span className="public-option-bullet" />
              <span>{placeholder}</span>
            </div>
            {!selectedNodeId && (
              <svg viewBox="0 0 24 24" fill="none" stroke="#b91c1c" strokeWidth="3" width="14" height="14">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>
          {nodos.map(n => {
            const isSelected = selectedNodeId && selectedNodeId.toString() === n.id.toString();
            return (
              <div
                key={n.id}
                className={`public-select-option ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  onSelect(n.id.toString());
                  setOpen(false);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  <span className={`public-option-bullet ${isSelected ? 'active' : ''}`} />
                  <span style={{ fontWeight: isSelected ? 800 : 600 }}>{n.nombre}</span>
                </div>
                {isSelected && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="#b91c1c" strokeWidth="3" width="14" height="14">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// Componente Custom Select genérico para Opciones en Vista Pública (Período, Agrupación)
const PublicCustomSelectOption = ({ options, value, onChange, label, style = {} }) => {
  const [open, setOpen] = useState(false);
  const ref = React.useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedOpt = options.find(o => o.value === value) || options[0];

  return (
    <div className="public-custom-select-option-wrapper" style={{ display: 'flex', alignItems: 'center', gap: '6px', position: 'relative', ...style }} ref={ref}>
      {label && <span className="public-custom-select-label-text" style={{ fontSize: '0.8rem', fontWeight: 700, color: '#64748b', whiteSpace: 'nowrap' }}>{label}</span>}
      <button
        type="button"
        className={`public-custom-select-trigger ${open ? 'active' : ''}`}
        style={{ height: '38px', padding: '0 10px', minWidth: '110px', fontSize: '0.85rem' }}
        onClick={() => setOpen(!open)}
      >
        <span style={{ fontWeight: 700, color: '#0f172a' }}>{selectedOpt?.label}</span>
        <svg className={`public-select-chevron ${open ? 'rotated' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div className="public-custom-select-dropdown" style={{ top: 'calc(100% + 6px)', right: 0, left: 'auto', minWidth: '180px', zIndex: 999 }}>
          {options.map(opt => {
            const isSelected = opt.value === value;
            return (
              <div
                key={opt.value}
                className={`public-select-option ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <span>{opt.label}</span>
                {isSelected && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="#b91c1c" strokeWidth="3" width="14" height="14">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

// Caché en memoria para lecturas históricas { [`${nodeId}_${periodo}_${intervalo}`]: { series, stats, timeline, timestamp } }
const memoryHistoricalCache = new Map();

export default function VisualizarHistorico() {
  const { language, t } = useLanguage();
  const navigate = useNavigate();
  const isEn = language === 'en';
  const mapSlug = isEn ? 'categories' : 'categorias';
  const [searchParams] = useSearchParams();
  const [nodos, setNodos] = useState([]);

  // Estado para conversión de unidades dinámica
  const [selectedUnitMap, setSelectedUnitMap] = useState({});
  const [metricasPresets, setMetricasPresets] = useState([]);

  useEffect(() => {
    fetchDeduplicated(`${API_BASE_URL}/metricas?lang=${language}`)
      .then(res => res.json())
      .then(data => setMetricasPresets(Array.isArray(data) ? data : []))
      .catch(err => console.error("Error fetching metricas presets:", err));
  }, [language]);

  // Filtros de Consulta
  const [nodoSeleccionadoId, setNodoSeleccionadoId] = useState(() => searchParams.get('nodo') || '');

  const nodoActual = useMemo(() => {
    return nodos.find(n => n.id.toString() === nodoSeleccionadoId.toString()) || null;
  }, [nodos, nodoSeleccionadoId]);

  const getLocalDateStr = (daysAgo = 0) => {
    const d = new Date();
    if (daysAgo) d.setDate(d.getDate() - daysAgo);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };
  const addDaysToDateStr = (dateStr, days) => {
    const [y, m, d] = dateStr.split('-').map(Number);
    const dt = new Date(y, m - 1, d);
    dt.setDate(dt.getDate() + days);
    return `${dt.getFullYear()}-${String(dt.getMonth() + 1).padStart(2, '0')}-${String(dt.getDate()).padStart(2, '0')}`;
  };
  const diffDaysBetween = (startStr, endStr) => {
    const [sy, sm, sd] = startStr.split('-').map(Number);
    const [ey, em, ed] = endStr.split('-').map(Number);
    const s = new Date(sy, sm - 1, sd);
    const e = new Date(ey, em - 1, ed);
    return Math.round((e - s) / 86400000);
  };
  const todayStr = getLocalDateStr(0);

  const [periodo, setPeriodo] = useState('30d'); // '24h', '7d', '15d', '30d', '90d', 'custom'
  const [fechaInicio, setFechaInicio] = useState(() => getLocalDateStr(7));
  const [fechaFin, setFechaFin] = useState(() => getLocalDateStr(0));
  const [refTime, setRefTime] = useState(() => new Date().toISOString()); // Fecha de corte fijada al apretar botón de rango
  const [selectedFechaFiltro, setSelectedFechaFiltro] = useState('all'); // 'all' | 'DD/MM/YYYY'
  const [intervalo, setIntervalo] = useState('60'); // minutos

  const isManualRefreshRef = useRef(false);

  const handleRefresh = useCallback(() => {
    memoryHistoricalCache.clear();
    isManualRefreshRef.current = true;
    setRefTime(new Date().toISOString());
  }, []);

  const isFetchingNodesRef = useRef(true);

  // Cargar lecturas desde el controlador backend (según período e intervalo seleccionado)
  const fetchHistoricalData = useCallback(() => {
    if (!nodoSeleccionadoId) {
      if (!isFetchingNodesRef.current) {
        setLoading(false);
      }
      return;
    }

    const customPart = periodo === 'custom' ? `_${fechaInicio}_${fechaFin}` : '';
    const cacheKey = `${nodoSeleccionadoId}_${periodo}${customPart}_${intervalo}`;
    const cached = memoryHistoricalCache.get(cacheKey);
    const isManual = isManualRefreshRef.current;
    const isRecent = cached && (Date.now() - cached.timestamp < 120000); // 2 minutos

    // Si ya existe en caché y no es un refresco forzado manual, servir inmediatamente
    if (cached && !isManual) {
      setSeriesData(cached.series || {});
      setStatsData(cached.stats || {});
      setPaginaGrafico(1);
      isFetchingNodesRef.current = false;
      setLoading(false);

      // Si es reciente (<2 min), no requiere volver a solicitar a la red
      if (isRecent) {
        return;
      }
    } else {
      setLoading(true);
    }

    let url = `${API_BASE_URL}/public/lecturas/historico?node_id=${nodoSeleccionadoId}&periodo=${periodo}&intervalo=${intervalo}`;
    if (periodo === 'custom') {
      url += `&fecha_inicio=${encodeURIComponent(fechaInicio)}&fecha_fin=${encodeURIComponent(fechaFin)}`;
    }
    if (refTime) {
      url += `&ref_time=${encodeURIComponent(refTime)}`;
    }
    if (isManual) {
      url += `&refresh=1`;
      isManualRefreshRef.current = false;
    }
    fetchDeduplicated(url)
      .then(res => res.json())
      .then(data => {
        const nextSeries = data.series || {};
        const nextStats = data.stats || {};
        setSeriesData(nextSeries);
        setStatsData(nextStats);

        // Guardar en la caché en memoria para navegación instantánea
        memoryHistoricalCache.set(cacheKey, {
          series: nextSeries,
          stats: nextStats,
          timestamp: Date.now()
        });

        setPaginaGrafico(1); // Resetear a página 1 (días recientes)
        isFetchingNodesRef.current = false;
        requestAnimationFrame(() => {
          setLoading(false);
        });
      })
      .catch(err => {
        console.error("Error fetching public historical readings:", err);
        isFetchingNodesRef.current = false;
        setLoading(false);
      });
  }, [nodoSeleccionadoId, periodo, fechaInicio, fechaFin, intervalo, refTime]);

  // Escuchar eventos de purga o actualización para invalidar la caché
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'iot_purge_event' || e.key === 'iot_lecturas_updated') {
        memoryHistoricalCache.clear();
        fetchHistoricalData();
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, [fetchHistoricalData]);
  const [tipoGrafico, setTipoGrafico] = useState('line'); // 'line' o 'bar'
  const [individualChartTypes, setIndividualChartTypes] = useState({}); // { [data_type]: 'line' | 'bar' }
  const [individualGradients, setIndividualGradients] = useState({}); // { [data_type]: boolean }
  const [paginaGrafico, setPaginaGrafico] = useState(1); // 1: Últimos 15 días, 2: Días 16 a 30

  const [selectedSensorFilter, setSelectedSensorFilter] = useState('all'); // 'all' | sensorName | null
  const [chartLayoutMode, setChartLayoutMode] = useState('single'); // 'single' | 'multiple'

  // Checkboxes de Variables Activas (todas true por defecto)
  const [activeVariables, setActiveVariables] = useState({});

  // Datos estructurados del backend
  const [seriesData, setSeriesData] = useState({});
  const [statsData, setStatsData] = useState({});
  const chartTimeline = useMemo(() => {
    const lecturasList = nodoActual?.lecturas || [];
    if (!lecturasList.length || !seriesData || Object.keys(seriesData).length === 0) {
      return [];
    }

    const mergedMap = new Map();
    lecturasList.forEach(l => {
      const uKey = getLecturaUniqueKey(l);
      const cKeys = getCandidateKeysForLectura(l);
      let points = [];
      for (const k of cKeys) {
        if (seriesData?.[k] && seriesData[k].length > 0) {
          points = seriesData[k];
          break;
        }
      }
      if (!points.length && seriesData?.[uKey]) {
        points = seriesData[uKey];
      }
      if (!points.length && seriesData?.[l.data_type]) {
        points = seriesData[l.data_type];
      }

      points.forEach(p => {
        if (!mergedMap.has(p.label)) {
          mergedMap.set(p.label, { time: p.label });
        }
        const ptObj = mergedMap.get(p.label);
        const val = p.valor !== null && p.valor !== undefined ? p.valor : 0;
        ptObj[uKey] = val;
        if (cKeys[0]) ptObj[cKeys[0]] = val;
        if (ptObj[l.data_type] === undefined) {
          ptObj[l.data_type] = val;
        }
      });
    });

    return Array.from(mergedMap.values());
  }, [seriesData, nodoActual]);
  const [loading, setLoading] = useState(true);

  // Estado de navegación: individual, por unidad o multiselección (Varios)
  const [isByUnitMode, setIsByUnitMode] = useState(false);
  const [isMultiMode, setIsMultiMode] = useState(true);
  const [hoveredVar, setHoveredVar] = useState(null);

  // Estado de Modal de Descarga
  const [showModalDescarga, setShowModalDescarga] = useState(false);

  // Estado para sombreado en gráfico de línea (true por defecto, clic para alternar encendido/apagado)
  const [showAreaGradient, setShowAreaGradient] = useState(true);
  const [showDataLabels, setShowDataLabels] = useState(false);
  const [individualDataLabels, setIndividualDataLabels] = useState({});

  // Estados de Modal de Gráfico Ampliado
  const [showModalAmpliado, setShowModalAmpliado] = useState(false);
  const [ampliadoVariable, setAmpliadoVariable] = useState(null);
  const chartAmpliadoRef = React.useRef(null);

  const getCardChartType = useCallback((dataType) => {
    return (individualChartTypes && individualChartTypes[dataType]) ? individualChartTypes[dataType] : tipoGrafico;
  }, [individualChartTypes, tipoGrafico]);

  const getCardGradient = useCallback((dataType) => {
    if (individualGradients && individualGradients[dataType] !== undefined) {
      return individualGradients[dataType];
    }
    return showAreaGradient;
  }, [individualGradients, showAreaGradient]);

  const getCardDataLabels = useCallback((dataType) => {
    if (individualDataLabels && individualDataLabels[dataType] !== undefined) {
      return individualDataLabels[dataType];
    }
    return showDataLabels;
  }, [individualDataLabels, showDataLabels]);

  const handleIndividualDataLabelsToggle = useCallback((dataType) => {
    setIndividualDataLabels(prev => ({
      ...prev,
      [dataType]: !getCardDataLabels(dataType)
    }));
  }, [getCardDataLabels]);

  const handleGlobalDataLabelsToggle = useCallback(() => {
    setShowDataLabels(prev => {
      const nextState = !prev;
      setIndividualDataLabels({});
      return nextState;
    });
  }, []);

  const renderCustomLabel = useCallback((props) => {
    const { x, y, width, height, value, payload, entry, index, dataLength, isBarChart } = props;
    if (value === null || value === undefined || value === '' || typeof value === 'symbol') return null;

    const displayValue = (typeof value === 'number') ? (Math.round(value * 100) / 100) : value;
    const fontSz = '11.5px';

    if (isBarChart) {
      const barW = width || 0;
      const barH = Math.abs(height || 0);
      const centerX = x + barW / 2;
      const valStr = String(displayValue);
      const approxTextWidth = valStr.length * 7.5;
      const isNarrow = barW < 32 || barW < approxTextWidth;

      if (barH > 20) {
        const centerY = y + barH / 2;
        return (
          <text
            x={centerX}
            y={centerY}
            fill="#ffffff"
            fontSize={fontSz}
            fontWeight={900}
            textAnchor="middle"
            dominantBaseline="central"
            transform={isNarrow ? `rotate(-90 ${centerX} ${centerY})` : undefined}
            style={{
              pointerEvents: 'none',
              userSelect: 'none',
              textShadow: '0px 1px 3px #000000, 0px 0px 4px #000000',
              filter: 'drop-shadow(0px 1px 2px rgba(0, 0, 0, 0.95))'
            }}
          >
            {displayValue}
          </text>
        );
      } else {
        const centerY = y - 10;
        return (
          <text
            x={centerX}
            y={centerY}
            fill="#0f172a"
            fontSize={fontSz}
            fontWeight={800}
            textAnchor="middle"
            style={{
              pointerEvents: 'none',
              userSelect: 'none',
              textShadow: '0px 0px 3px #ffffff, 0px 0px 5px #ffffff',
              filter: 'drop-shadow(0px 1px 2px rgba(255, 255, 255, 0.95))'
            }}
          >
            {displayValue}
          </text>
        );
      }
    }

    const shouldAlternate = (chartLayoutMode === 'multiple') && !showModalAmpliado;
    const isBelow = shouldAlternate && (index % 2 === 0);
    const dotY = isBelow ? y + 18 : y - 10;
    const dotX = x + (width ? width / 2 : 0);

    return (
      <text
        x={dotX}
        y={dotY}
        fill="#0f172a"
        fontSize={fontSz}
        fontWeight={800}
        textAnchor="middle"
        style={{
          pointerEvents: 'none',
          userSelect: 'none',
          textShadow: '0px 0px 3px #ffffff, 0px 0px 6px #ffffff',
          filter: 'drop-shadow(0px 1px 2px rgba(255, 255, 255, 0.95))'
        }}
      >
        {displayValue}
      </text>
    );
  }, [chartLayoutMode, showModalAmpliado]);

  const handleIndividualLineToggle = useCallback((dataType) => {
    setIndividualChartTypes(prevTypes => {
      const currentType = prevTypes[dataType] || tipoGrafico;
      const currentGrad = (individualGradients && individualGradients[dataType] !== undefined)
        ? individualGradients[dataType]
        : showAreaGradient;

      if (currentType !== 'line') {
        setIndividualGradients(prevGrad => ({ ...prevGrad, [dataType]: true }));
        return { ...prevTypes, [dataType]: 'line' };
      } else {
        setIndividualGradients(prevGrad => ({ ...prevGrad, [dataType]: !currentGrad }));
        return { ...prevTypes, [dataType]: 'line' };
      }
    });
  }, [tipoGrafico, individualGradients, showAreaGradient]);

  const handleIndividualBarSelect = useCallback((dataType) => {
    setIndividualChartTypes(prev => ({
      ...prev,
      [dataType]: 'bar'
    }));
  }, []);

  const handleLineChartToggle = () => {
    const hasOverrides = Object.keys(individualChartTypes).length > 0 || Object.keys(individualGradients).length > 0;
    setIndividualChartTypes({});
    setIndividualGradients({});
    if (tipoGrafico !== 'line') {
      setTipoGrafico('line');
      setShowAreaGradient(true);
    } else if (!hasOverrides) {
      setShowAreaGradient(prev => !prev);
    } else {
      setShowAreaGradient(true);
    }
  };

  const handleBarChartToggle = () => {
    setIndividualChartTypes({});
    setIndividualGradients({});
    setTipoGrafico('bar');
  };

  const handleDownloadChartImage = async () => {
    if (!chartAmpliadoRef.current) return;
    try {
      const targetEl = chartAmpliadoRef.current;
      const canvas = await html2canvas(targetEl, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        logging: false,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const nodeName = nodoActual?.nombre ? nodoActual.nombre.replace(/[^a-zA-Z0-9_-]/g, '_') : 'nodo';
      const varSuffix = ampliadoVariable ? `_${ampliadoVariable}` : '';
      link.download = `grafico_ampliado_historico_${nodeName}${varSuffix}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Error al exportar la imagen del gráfico:', err);
    }
  };

  const handlePrevAmpliado = () => {
    const activeLecturasToRender = filteredLecturas.filter(l => isLecturaActive(l, activeVariables));
    if (activeLecturasToRender.length === 0) return;
    const curIdx = activeLecturasToRender.findIndex(l => getLecturaUniqueKey(l) === String(ampliadoVariable) || l.data_type === ampliadoVariable);
    const validCurIdx = curIdx >= 0 ? curIdx : 0;
    const prevIdx = (validCurIdx - 1 + activeLecturasToRender.length) % activeLecturasToRender.length;
    setAmpliadoVariable(getLecturaUniqueKey(activeLecturasToRender[prevIdx]));
  };

  const handleNextAmpliado = () => {
    const activeLecturasToRender = filteredLecturas.filter(l => isLecturaActive(l, activeVariables));
    if (activeLecturasToRender.length === 0) return;
    const curIdx = activeLecturasToRender.findIndex(l => getLecturaUniqueKey(l) === String(ampliadoVariable) || l.data_type === ampliadoVariable);
    const validCurIdx = curIdx >= 0 ? curIdx : 0;
    const nextIdx = (validCurIdx + 1) % activeLecturasToRender.length;
    setAmpliadoVariable(getLecturaUniqueKey(activeLecturasToRender[nextIdx]));
  };

  useEffect(() => {
    if (showModalAmpliado || showModalDescarga) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }
    return () => {
      document.body.style.overflow = '';
    };
  }, [showModalAmpliado, showModalDescarga]);

  useEffect(() => {
    if (!showModalAmpliado && !showModalDescarga) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowModalAmpliado(false);
        setShowModalDescarga(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModalAmpliado, showModalDescarga]);

  const nodeQueryParam = searchParams.get('nodo');
  const catQueryParam = searchParams.get('categoria');

  // Cargar nodos al montar y seleccionar el nodo inicial
  useEffect(() => {
    isFetchingNodesRef.current = true;
    setLoading(true);
    let url = `${API_BASE_URL}/nodos`;
    if (nodeQueryParam) {
      url += `?id=${encodeURIComponent(nodeQueryParam)}`;
    } else if (catQueryParam) {
      url += `?categoria=${encodeURIComponent(catQueryParam)}`;
    }

    fetchDeduplicated(url)
      .then(res => res.json())
      .then(data => {
        const nodeList = Array.isArray(data) ? data : [];
        setNodos(nodeList);
        if (nodeList.length > 0) {
          const filtered = catQueryParam
            ? nodeList.filter(n => n.categoria && n.categoria.toLowerCase() === catQueryParam.toLowerCase())
            : nodeList;

          let selectedId = '';

          if (nodeQueryParam) {
            const found = nodeList.find(n => n.id.toString() === nodeQueryParam.toString());
            if (found) selectedId = found.id.toString();
          }

          if (!selectedId && filtered.length > 0) {
            selectedId = filtered[0].id.toString();
          } else if (!selectedId && nodeList.length > 0) {
            selectedId = nodeList[0].id.toString();
          }

          if (selectedId) {
            setNodoSeleccionadoId(selectedId);
          } else {
            isFetchingNodesRef.current = false;
            setLoading(false);
          }
        } else {
          isFetchingNodesRef.current = false;
          setLoading(false);
        }
      })
      .catch(err => {
        console.error("Error fetching nodes in historical view:", err);
        setNodos([]);
        isFetchingNodesRef.current = false;
        setLoading(false);
      });
  }, [nodeQueryParam, catQueryParam]);

  // Sincronizar parámetro de categoría en URL al cambiar de idioma
  useEffect(() => {
    if (catQueryParam && nodos.length > 0) {
      const foundNode = nodos.find(n =>
        (n.categoria && n.categoria.toLowerCase().trim() === catQueryParam.toLowerCase().trim()) ||
        (n.categoria_es && n.categoria_es.toLowerCase().trim() === catQueryParam.toLowerCase().trim()) ||
        (n.categoria_en && n.categoria_en.toLowerCase().trim() === catQueryParam.toLowerCase().trim())
      );
      if (foundNode) {
        const canonicalCat = isEn
          ? (foundNode.categoria_en || foundNode.categoria_es || foundNode.categoria)
          : (foundNode.categoria_es || foundNode.categoria || foundNode.categoria_en);

        if (canonicalCat && canonicalCat !== catQueryParam) {
          setSearchParams(prev => {
            const p = new URLSearchParams(prev);
            p.set('categoria', canonicalCat);
            return p;
          }, { replace: true });
        }
      }
    }
  }, [language, isEn, nodos, catQueryParam]);

  // Limpiar y resetear el scroll al inicio (0,0) al cambiar de nodo o parámetros en la vista histórica
  useEffect(() => {
    window.scrollTo(0, 0);
    if (document.documentElement) document.documentElement.scrollTop = 0;
    if (document.body) document.body.scrollTop = 0;
  }, [nodoSeleccionadoId, catQueryParam]);

  // Título dinámico de la pestaña del navegador
  const histPageTitle = nodoActual
    ? `${nodoActual.nombre}${catQueryParam ? ` · ${catQueryParam}` : ''}`
    : catQueryParam
      ? catQueryParam
      : (isEn ? 'Historical Analysis' : 'Análisis Histórico');
  usePageTitle(histPageTitle);

  // Resetear modo de selección al cambiar de nodo (por defecto "Varios" activo)
  useEffect(() => {
    setIsByUnitMode(false);
    setShowDataLabels(false);
    setIndividualDataLabels({});
    setChartLayoutMode('single');
    setSelectedSensorFilter('all');
    setIsMultiMode(true);
    if (nodoActual && nodoActual.lecturas && nodoActual.lecturas.length > 0) {
      const allActives = {};
      nodoActual.lecturas.forEach(l => { allActives[getLecturaUniqueKey(l)] = true; });
      setActiveVariables(allActives);
    } else {
      setActiveVariables({});
    }
  }, [nodoSeleccionadoId, nodos]);

  // Extraer lista de sensores únicos disponibles en el nodo seleccionado (excluyendo métricas string/dummy)
  const availableSensors = useMemo(() => {
    if (!nodoActual || !Array.isArray(nodoActual.lecturas)) return [];
    const set = new Set();
    nodoActual.lecturas.forEach(l => {
      if (isStringMetric(l, metricasPresets)) return;
      const sName = getSensorName(l);
      if (sName) set.add(sName);
    });
    return Array.from(set);
  }, [nodoActual, metricasPresets]);

  // Filtrar lecturas a mostrar según el filtro de sensor seleccionado
  const filteredLecturas = useMemo(() => {
    if (!nodoActual || !Array.isArray(nodoActual.lecturas) || selectedSensorFilter === null) return [];
    if (selectedSensorFilter === 'all') {
      return nodoActual.lecturas;
    }
    const filtered = nodoActual.lecturas.filter(l => getSensorName(l) === selectedSensorFilter);
    return filtered.length > 0 ? filtered : nodoActual.lecturas;
  }, [nodoActual, selectedSensorFilter]);

  // Cambiar filtro de sensor (Todos / Sensor Individual)
  const handleSensorFilterChange = (sensorName) => {
    setSelectedSensorFilter(sensorName);
    if (nodoActual && Array.isArray(nodoActual.lecturas)) {
      const targetLecturas = sensorName === 'all'
        ? nodoActual.lecturas
        : nodoActual.lecturas.filter(l => getSensorName(l) === sensorName);

      if (isMultiMode) {
        if (targetLecturas.length > 0) {
          const newActives = {};
          targetLecturas.forEach(l => { newActives[getLecturaUniqueKey(l)] = true; });
          setActiveVariables(newActives);
        }
      } else if (isByUnitMode) {
        if (targetLecturas.length > 0) {
          const firstUnit = targetLecturas[0].unidad;
          const sameUnitLecturas = targetLecturas.filter(l => l.unidad === firstUnit);
          const newActives = {};
          sameUnitLecturas.forEach(l => { newActives[getLecturaUniqueKey(l)] = true; });
          setActiveVariables(newActives);
        }
      } else {
        if (sensorName === 'all') {
          if (nodoActual.lecturas.length > 0) {
            const firstL = nodoActual.lecturas[0];
            setActiveVariables({ [getLecturaUniqueKey(firstL)]: true });
          }
        } else {
          const match = nodoActual.lecturas.find(l => getSensorName(l) === sensorName);
          if (match) {
            setActiveVariables({ [getLecturaUniqueKey(match)]: true });
          }
        }
      }
    }
  };

  const handleToggleByUnitMode = () => {
    if (isMultiMode) return;
    setIsByUnitMode(prev => {
      const nextMode = !prev;
      const activeL = filteredLecturas.find(l => isLecturaActive(l, activeVariables)) || filteredLecturas[0];
      if (activeL) {
        setActiveVariables({ [getLecturaUniqueKey(activeL)]: true });
      }
      return nextMode;
    });
  };

  const handleToggleCheckAll = () => {
    if (isByUnitMode) return;
    setIsMultiMode(prev => {
      const nextMode = !prev;
      if (!nextMode) {
        const activeL = filteredLecturas.find(l => isLecturaActive(l, activeVariables)) || filteredLecturas[0];
        if (activeL) {
          setActiveVariables({ [getLecturaUniqueKey(activeL)]: true });
        }
      } else {
        const newActive = {};
        filteredLecturas.forEach(l => { newActive[getLecturaUniqueKey(l)] = true; });
        setActiveVariables(newActive);
      }
      return nextMode;
    });
  };

  // Extraer las fechas únicas disponibles de chartTimeline para el selector por día
  const availableDates = useMemo(() => {
    if (!chartTimeline || chartTimeline.length === 0) return [];
    const dateSet = new Set();
    chartTimeline.forEach(item => {
      let dStr = '';
      if (item.dateTime) {
        dStr = item.dateTime.split(/[\s,]+/)[0];
      } else if (item.created_at) {
        try {
          dStr = new Date(item.created_at).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
        } catch (e) { }
      } else if (item.time && typeof item.time === 'string' && item.time.includes('/')) {
        dStr = item.time.split(' ')[0];
      }
      if (dStr) dateSet.add(dStr);
    });
    return Array.from(dateSet);
  }, [chartTimeline]);

  // Auto-seleccionar por defecto la última fecha disponible con lecturas
  useEffect(() => {
    if (availableDates && availableDates.length > 0) {
      if (selectedFechaFiltro === 'all' || !availableDates.includes(selectedFechaFiltro)) {
        setSelectedFechaFiltro(availableDates[availableDates.length - 1]);
        setPaginaGrafico(1);
      }
    }
  }, [availableDates]);

  // Filtrado de la línea de tiempo por fecha seleccionada y paginación (máx 18 puntos por vista)
  const filteredTimeline = useMemo(() => {
    if (!chartTimeline || chartTimeline.length === 0) return [];

    if (selectedFechaFiltro && selectedFechaFiltro !== 'all') {
      return chartTimeline.filter(item => {
        let dStr = '';
        if (item.dateTime) {
          dStr = item.dateTime.split(/[\s,]+/)[0];
        } else if (item.created_at) {
          try {
            dStr = new Date(item.created_at).toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
          } catch (e) { }
        } else if (item.time && typeof item.time === 'string' && item.time.includes('/')) {
          dStr = item.time.split(' ')[0];
        }
        return dStr === selectedFechaFiltro;
      });
    }

    return chartTimeline;
  }, [chartTimeline, selectedFechaFiltro]);

  const pageSize = useMemo(() => {
    return (selectedFechaFiltro && selectedFechaFiltro !== 'all') ? 18 : (intervalo === '1440' ? 15 : 18);
  }, [selectedFechaFiltro, intervalo]);

  const totalPages = useMemo(() => {
    if (!filteredTimeline || filteredTimeline.length <= pageSize) return 1;
    return Math.ceil(filteredTimeline.length / pageSize);
  }, [filteredTimeline, pageSize]);

  const displayTimeline = useMemo(() => {
    if (!filteredTimeline || filteredTimeline.length === 0) return [];
    if (filteredTimeline.length <= pageSize) return filteredTimeline;

    const total = filteredTimeline.length;
    const startIndex = Math.max(0, total - (paginaGrafico * pageSize));
    const endIndex = Math.max(0, total - ((paginaGrafico - 1) * pageSize));
    return filteredTimeline.slice(startIndex, endIndex);
  }, [filteredTimeline, paginaGrafico, pageSize]);

  const displayTimelineWithEdges = useMemo(() => {
    if (!displayTimeline || displayTimeline.length === 0) return [];
    if (displayTimeline.length === 1) return displayTimeline;

    const firstPoint = displayTimeline[0];
    const lastPoint = displayTimeline[displayTimeline.length - 1];

    const firstEdge = { ...firstPoint, isEdge: true, time: '' };
    const lastEdge = { ...lastPoint, isEdge: true, time: '' };

    return [firstEdge, ...displayTimeline, lastEdge];
  }, [displayTimeline]);

  const lecturas = filteredLecturas;
  const activeLecturas = lecturas.filter(l => isLecturaActive(l, activeVariables) && !shouldHideMetricFromCharts(l, isMultiMode ? 'multiple' : 'single', metricasPresets));
  const isSingleCard = activeLecturas.length === 1;

  // Escala y ticks matemáticamente uniformes para el Eje Y (Saltos idénticos de inicio a fin)
  const yAxisScale = useMemo(() => {
    return calculateNiceScale(displayTimeline, activeLecturas.map(l => getLecturaUniqueKey(l)));
  }, [displayTimeline, activeLecturas]);

  const yAxisLabel = useMemo(() => {
    if (!activeLecturas || activeLecturas.length === 0) return '';
    const unit = activeLecturas[0]?.unidad ? ` (${activeLecturas[0].unidad})` : '';
    const uniqueNames = Array.from(new Set(activeLecturas.map(l => isEn ? (l.tipo_en || l.nombre_en || l.tipo) : (l.tipo_es || l.tipo))));
    const namesStr = uniqueNames.join(' / ');
    return `${namesStr}${unit}`;
  }, [activeLecturas, isEn]);

  useEffect(() => {
    fetchHistoricalData();
  }, [fetchHistoricalData]);

  const activeSelectedUnit = useMemo(() => {
    if (!filteredLecturas || filteredLecturas.length === 0) return null;
    const found = filteredLecturas.find(l => isLecturaActive(l, activeVariables));
    return found ? found.unidad : null;
  }, [filteredLecturas, activeVariables]);

  const toggleVariable = (targetOrKey) => {
    if (!nodoActual?.lecturas) return;
    let targetLectura = null;
    if (typeof targetOrKey === 'object' && targetOrKey !== null) {
      targetLectura = targetOrKey;
    } else {
      targetLectura = nodoActual.lecturas.find(l =>
        getLecturaUniqueKey(l) === String(targetOrKey) ||
        String(l.id) === String(targetOrKey) ||
        l.data_type === targetOrKey
      );
    }
    if (!targetLectura) return;

    const uKey = getLecturaUniqueKey(targetLectura);

    if (isByUnitMode) {
      setActiveVariables(prev => {
        const isCurrentlyChecked = isLecturaActive(targetLectura, prev);
        if (!isCurrentlyChecked && activeSelectedUnit && targetLectura.unidad !== activeSelectedUnit) {
          return prev;
        }
        const next = { ...prev };
        if (isCurrentlyChecked) {
          delete next[uKey];
          delete next[targetLectura.data_type];
          if (targetLectura.id) delete next[String(targetLectura.id)];
        } else {
          next[uKey] = true;
        }
        const hasAnyActive = filteredLecturas.some(l => isLecturaActive(l, next));
        if (!hasAnyActive) {
          setIsByUnitMode(false);
          return { [uKey]: true };
        }
        return next;
      });
    } else if (isMultiMode) {
      setActiveVariables(prev => {
        const isCurrentlyChecked = isLecturaActive(targetLectura, prev);
        const next = { ...prev };
        if (isCurrentlyChecked) {
          delete next[uKey];
          delete next[targetLectura.data_type];
          if (targetLectura.id) delete next[String(targetLectura.id)];
        } else {
          next[uKey] = true;
        }
        const hasAnyActive = filteredLecturas.some(l => isLecturaActive(l, next));
        if (!hasAnyActive) {
          setIsMultiMode(false);
          return { [uKey]: true };
        }
        return next;
      });
    } else {
      // Modo Individual: al hacer clic en una variable se activa únicamente esa
      setActiveVariables({ [uKey]: true });
    }
  };

  const handleNodoTabChange = (id) => {
    setNodoSeleccionadoId(id);
  };

  const handleOpenDescargaModal = () => {
    if (!nodoActual) return;
    setShowModalDescarga(true);
  };

  const nodosFiltrados = catQueryParam
    ? nodos.filter(n =>
      (n.categoria && n.categoria.toLowerCase().trim() === catQueryParam.toLowerCase().trim()) ||
      (n.categoria_es && n.categoria_es.toLowerCase().trim() === catQueryParam.toLowerCase().trim()) ||
      (n.categoria_en && n.categoria_en.toLowerCase().trim() === catQueryParam.toLowerCase().trim())
    )
    : nodos;

  const activeCategory = catQueryParam || nodoActual?.categoria_es || nodoActual?.categoria || '';

  const displayCategoryName = React.useMemo(() => {
    if (!activeCategory) return '';
    const foundNode = nodos.find(n =>
      (n.categoria && n.categoria.toLowerCase().trim() === activeCategory.toLowerCase().trim()) ||
      (n.categoria_es && n.categoria_es.toLowerCase().trim() === activeCategory.toLowerCase().trim()) ||
      (n.categoria_en && n.categoria_en.toLowerCase().trim() === activeCategory.toLowerCase().trim())
    );
    if (!foundNode) return activeCategory;
    if (isEn) {
      return foundNode.categoria_en || foundNode.categoria || activeCategory;
    }
    return foundNode.categoria_es || foundNode.categoria || activeCategory;
  }, [nodos, activeCategory, isEn]);

  // Asignar Ejes Y por orden de magnitud
  const axisMapping = React.useMemo(() => {
    const map = {};
    if (!chartTimeline || chartTimeline.length === 0 || !activeLecturas || activeLecturas.length === 0) return map;

    const maxValPerVar = {};
    activeLecturas.forEach(l => {
      let max = 0;
      const uKey = getLecturaUniqueKey(l);
      chartTimeline.forEach(row => {
        const val = parseFloat(row[uKey] !== undefined ? row[uKey] : row[l.data_type]);
        if (!isNaN(val) && Math.abs(val) > max) max = Math.abs(val);
      });
      maxValPerVar[uKey] = max;
    });

    const topMax = Math.max(...Object.values(maxValPerVar), 0);
    activeLecturas.forEach(l => {
      const uKey = getLecturaUniqueKey(l);
      const varMax = maxValPerVar[uKey] || 0;
      if (topMax > 0 && varMax >= topMax * 0.15) {
        map[uKey] = 'left';
      } else {
        map[uKey] = 'right';
      }
    });

    const sideCount = { left: 0, right: 0 };
    Object.values(map).forEach(s => sideCount[s]++);
    if (sideCount.left === 0 || sideCount.right === 0) {
      activeLecturas.forEach((l, idx) => {
        map[getLecturaUniqueKey(l)] = idx % 2 === 0 ? 'left' : 'right';
      });
    }

    return map;
  }, [chartTimeline, activeLecturas]);

  const hasLeftVars = Object.values(axisMapping).includes('left');
  const hasRightVars = Object.values(axisMapping).includes('right');
  const showAxisBadges = activeLecturas.length > 1 && hasLeftVars && hasRightVars;

  const firstLeftVar = activeLecturas.find(l => axisMapping[getLecturaUniqueKey(l)] === 'left' || axisMapping[l.data_type] === 'left');
  const firstRightVar = activeLecturas.find(l => axisMapping[getLecturaUniqueKey(l)] === 'right' || axisMapping[l.data_type] === 'right');

  const leftTheme = firstLeftVar ? getTheme(firstLeftVar.data_type, firstLeftVar.icono, lecturas.findIndex(x => getLecturaUniqueKey(x) === getLecturaUniqueKey(firstLeftVar))) : null;
  const rightTheme = firstRightVar ? getTheme(firstRightVar.data_type, firstRightVar.icono, lecturas.findIndex(x => getLecturaUniqueKey(x) === getLecturaUniqueKey(firstRightVar))) : null;

  const showInitialOverlay = loading && (!nodoActual || Object.keys(seriesData).length === 0);

  return (
    <>
      {showInitialOverlay && (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          zIndex: 40,
          backgroundColor: '#f9fafb',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: '85px'
        }}>
          <style dangerouslySetInnerHTML={{
            __html: `
            @keyframes custom-spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}} />
          <div style={{
            width: '64px',
            height: '64px',
            borderRadius: '50%',
            border: '4px solid transparent',
            borderTopColor: '#dc2626',
            borderBottomColor: '#dc2626',
            animation: 'custom-spin 1s linear infinite',
            marginBottom: '16px'
          }}></div>
          <p style={{
            color: '#334155',
            fontWeight: 'bold',
            fontFamily: 'sans-serif',
            letterSpacing: '0.1em',
            fontSize: '1.125rem'
          }}>
            {isEn ? 'LOADING...' : 'CARGANDO...'}
          </p>
        </div>
      )}
      <div className="hist-container">

      {/* ── BREADCRUMBS EN HISTÓRICO ── */}
      {(activeCategory || nodoActual) && (
        <div className="breadcrumb-nav" style={{ marginBottom: '1.25rem' }}>
          <a
            href={`/${language}/${mapSlug}`}
            className="breadcrumb-link"
          >
            {isEn ? "Categories" : "Categorías"}
          </a>
          {activeCategory && (
            <>
              <span className="breadcrumb-separator">/</span>
              <a
                href={`/${language}/${mapSlug}?categoria=${encodeURIComponent(activeCategory)}`}
                className="breadcrumb-link"
              >
                {displayCategoryName}
              </a>
            </>
          )}
          {nodoActual && (
            <>
              <span className="breadcrumb-separator">/</span>
              <a
                href={`/${language}/${mapSlug}?categoria=${encodeURIComponent(activeCategory)}&nodo=${nodoActual.id}`}
                className="breadcrumb-link"
              >
                {nodoActual.nombre}
              </a>
            </>
          )}
          <span className="breadcrumb-separator">/</span>
          <span className="breadcrumb-current">{isEn ? 'History' : 'Histórico'}</span>
        </div>
      )}

      {/* ── SELECTOR HORIZONTAL DE NODOS (solo cuando no hay un nodo específico seleccionado) ── */}
      {!nodeQueryParam && (
        <div className="hist-nodes-tabs-row">
          <div className="hist-nodes-list">
            {nodosFiltrados.map(n => {
              const isActive = n.id.toString() === nodoSeleccionadoId;
              return (
                <button
                  key={n.id}
                  type="button"
                  onClick={() => handleNodoTabChange(n.id)}
                  className={`hist-node-tab-btn ${isActive ? 'active' : ''}`}
                >
                  {n.nombre}
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* ── ENCABEZADO Y BARRA DE FILTROS (Período y Agrupación) ── */}
      <div className="hist-chart-header-row">
        <div>
          <h2 className="hist-chart-title">
            {isEn ? 'Historical Telemetry Analysis' : 'Análisis Histórico de Telemetría'}
          </h2>
          <span className="hist-chart-subtitle">
            {isEn ? 'Device:' : 'Dispositivo:'} <strong>{nodoActual?.nombre || (isEn ? 'None' : 'Ninguno')}</strong> | {isEn ? 'Location:' : 'Ubicación:'} {nodoActual?.ubicacion_nombre || 'Campus Uleam Manta'}
          </span>
        </div>

        {/* BARRA DE FILTROS ALINEADA HORIZONTALMENTE */}
        <div className="hist-chart-filters-toolbar">
          {/* Selector de Período de Tiempo (24h, 7d, 15d, 30d, 90d, custom) */}
          <PublicCustomSelectOption
            label={isEn ? "Period:" : "Período:"}
            value={periodo}
            onChange={(newPeriod) => {
              setPeriodo(newPeriod);
              setRefTime(new Date().toISOString());
              setSelectedFechaFiltro('all');
            }}
            options={[
              { value: '24h', label: isEn ? 'Last 24 hours' : 'Últimas 24 horas' },
              { value: '7d', label: isEn ? 'Last 7 days' : 'Últimos 7 días' },
              { value: '15d', label: isEn ? 'Last 15 days' : 'Últimos 15 días' },
              { value: '30d', label: isEn ? 'Last 30 days' : 'Últimos 30 días' },
              { value: '90d', label: isEn ? 'Last 90 days' : 'Últimos 90 días' },
              { value: 'custom', label: isEn ? 'Custom range' : 'Rango personalizado' }
            ]}
          />

          {periodo === 'custom' && (
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '10px', padding: '0 10px', height: '42px', boxSizing: 'border-box' }}>
              <input
                type="date"
                value={fechaInicio}
                max={todayStr}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val || val > todayStr) return;
                  setFechaInicio(val);
                  if (fechaFin < val) {
                    setFechaFin(val);
                  } else if (diffDaysBetween(val, fechaFin) > 90) {
                    const maxEnd = addDaysToDateStr(val, 90);
                    setFechaFin(maxEnd > todayStr ? todayStr : maxEnd);
                  }
                  setSelectedFechaFiltro('all');
                }}
                title={isEn ? 'Start date (max 90-day span)' : 'Fecha inicio (máx. 90 días de separación)'}
                style={{ border: 'none', outline: 'none', fontSize: '0.8rem', fontWeight: 600, color: '#1e293b', background: 'transparent', cursor: 'pointer' }}
              />
              <span style={{ color: '#94a3b8', fontWeight: 700, fontSize: '0.85rem' }}>→</span>
              <input
                type="date"
                value={fechaFin}
                max={todayStr}
                onChange={(e) => {
                  const val = e.target.value;
                  if (!val || val > todayStr) return;
                  setFechaFin(val);
                  if (val < fechaInicio) {
                    setFechaInicio(val);
                  } else if (diffDaysBetween(fechaInicio, val) > 90) {
                    setFechaInicio(addDaysToDateStr(val, -90));
                  }
                  setSelectedFechaFiltro('all');
                }}
                title={isEn ? 'End date (max 90-day span)' : 'Fecha fin (máx. 90 días de separación)'}
                style={{ border: 'none', outline: 'none', fontSize: '0.8rem', fontWeight: 600, color: '#1e293b', background: 'transparent', cursor: 'pointer' }}
              />
            </div>
          )}

          {/* Botón Refrescar Datos */}
          <button
            type="button"
            onClick={handleRefresh}
            className="hist-btn-download-trigger"
            style={{ cursor: loading ? 'wait' : 'pointer' }}
            title={isEn ? "Refresh data" : "Refrescar datos"}
          >
            <svg style={{ animation: loading ? 'spin 1s linear infinite' : 'none' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
              <path d="M23 4v6h-6" />
              <path d="M1 20v-6h6" />
              <path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15" />
            </svg>
          </button>

          {/* Botón Exportar CSV (Abre Modal de Selección) */}
          <button
            type="button"
            onClick={() => setShowModalDescarga(true)}
            className="hist-btn-download-trigger"
            title={isEn ? "Export CSV" : "Exportar CSV"}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
          </button>
        </div>
      </div>

      {/* ── BARRA SUPERIOR DE CHIPS / ACCIONES DE VARIABLES EN EL HISTÓRICO ── */}
      {nodoActual && lecturas.length > 0 && (
        <div className="hist-variables-bar">
          {/* Fila 1: Clasificación por Sensores (Izquierda) y Botones de Selección (Derecha) */}
          <div className="hist-variables-toolbar-row" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: '0.85rem', width: '100%', marginBottom: '0.85rem' }}>

            {/* Lado Izquierdo: Clasificación por Sensores (Misma interfaz que en mapa) */}
            {availableSensors.length > 0 && (
              <div className="sensor-classification-inline" style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0, justifyContent: 'flex-start', flexWrap: 'nowrap' }}>
                <svg
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="#b91c1c"
                  strokeWidth="2.2"
                  width="18"
                  height="18"
                  style={{ flexShrink: 0, display: 'block' }}
                >
                  <rect x="4" y="4" width="16" height="16" rx="3" />
                  <rect x="9" y="9" width="6" height="6" rx="1" fill="#b91c1c" fillOpacity="0.25" />
                  <line x1="9" y1="1" x2="9" y2="4" strokeLinecap="round" />
                  <line x1="15" y1="1" x2="15" y2="4" strokeLinecap="round" />
                  <line x1="9" y1="20" x2="9" y2="23" strokeLinecap="round" />
                  <line x1="15" y1="20" x2="15" y2="23" strokeLinecap="round" />
                  <line x1="1" y1="9" x2="4" y2="9" strokeLinecap="round" />
                  <line x1="1" y1="15" x2="4" y2="15" strokeLinecap="round" />
                  <line x1="20" y1="9" x2="23" y2="9" strokeLinecap="round" />
                  <line x1="20" y1="15" x2="23" y2="15" strokeLinecap="round" />
                </svg>

                <div className="sensor-filter-buttons-scroll" style={{ display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', paddingBottom: '3px', scrollbarWidth: 'thin', minWidth: 0, flexWrap: 'nowrap' }}>
                  {availableSensors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => handleSensorFilterChange('all')}
                      className={`sensor-filter-btn ${selectedSensorFilter === 'all' ? 'active' : ''}`}
                      style={{
                        padding: '4px 12px',
                        borderRadius: '20px',
                        border: selectedSensorFilter === 'all' ? '1.5px solid #b91c1c' : '1.5px solid #cbd5e1',
                        background: selectedSensorFilter === 'all' ? '#b91c1c' : '#ffffff',
                        color: selectedSensorFilter === 'all' ? '#ffffff' : '#475569',
                        fontSize: '0.78rem',
                        fontWeight: selectedSensorFilter === 'all' ? 800 : 600,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        boxShadow: selectedSensorFilter === 'all' ? '0 3px 10px rgba(185, 28, 28, 0.3)' : '0 1px 3px rgba(0,0,0,0.05)',
                        transition: 'all 0.2s ease',
                        flexShrink: 0
                      }}
                    >
                      {isEn ? 'All' : 'Todos'}
                    </button>
                  )}

                  {availableSensors.map((sensorName, sIdx) => {
                    const isActive = selectedSensorFilter === sensorName || (availableSensors.length === 1 && (selectedSensorFilter === 'all' || selectedSensorFilter === sensorName));
                    return (
                      <button
                        key={sensorName || sIdx}
                        type="button"
                        onClick={() => handleSensorFilterChange(sensorName)}
                        className={`sensor-filter-btn ${isActive ? 'active' : ''}`}
                        style={{
                          padding: '4px 12px',
                          borderRadius: '20px',
                          border: isActive ? '1.5px solid #b91c1c' : '1.5px solid #cbd5e1',
                          background: isActive ? '#b91c1c' : '#ffffff',
                          color: isActive ? '#ffffff' : '#475569',
                          fontSize: '0.78rem',
                          fontWeight: isActive ? 800 : 600,
                          cursor: 'pointer',
                          whiteSpace: 'nowrap',
                          boxShadow: isActive ? '0 3px 10px rgba(185, 28, 28, 0.3)' : '0 1px 3px rgba(0,0,0,0.05)',
                          transition: 'all 0.2s ease',
                          flexShrink: 0
                        }}
                      >
                        {sensorName}
                      </button>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Lado Derecho: Controles "Marcar por unidad" y "Varios" (Fijos a la derecha) */}
            {lecturas.length > 1 && (() => {
              return (
                <div className="hist-variables-action-btns" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0, marginLeft: 'auto' }}>
                  {/* Botón 1: Marcar por unidad (Oculto cuando está activo el modo Varios) */}
                  {!isMultiMode && (
                    <button
                      type="button"
                      disabled={isMultiMode}
                      onClick={handleToggleByUnitMode}
                      className="hist-unit-toggle-btn"
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        padding: '6px 14px',
                        borderRadius: 0,
                        border: isByUnitMode ? '1.5px solid #2563eb' : '1.5px solid #cbd5e1',
                        backgroundColor: isByUnitMode ? '#2563eb' : '#ffffff',
                        color: isByUnitMode ? '#ffffff' : '#4A4A49',
                        fontSize: '0.82rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        boxShadow: isByUnitMode ? '0 2px 8px rgba(37, 99, 235, 0.35)' : 'none',
                        transition: 'all 0.2s ease',
                        whiteSpace: 'nowrap',
                        flexShrink: 0
                      }}
                    >
                      <span style={{
                        width: '14px',
                        height: '14px',
                        border: isByUnitMode ? '1.5px solid #ffffff' : '1.5px solid #4A4A49',
                        backgroundColor: isByUnitMode ? '#ffffff' : '#ffffff',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        color: isByUnitMode ? '#2563eb' : '#ffffff',
                        fontSize: '10px',
                        fontWeight: 900
                      }}>
                        {isByUnitMode ? '✓' : ''}
                      </span>
                      <span>{isEn ? 'Group by unit' : 'Marcar por unidad'}</span>
                    </button>
                  )}

                  {/* Botón 2: Varios Gráficos (Icono SVG idéntico a VisualizarMapa) */}
                  <button
                    type="button"
                    disabled={isByUnitMode}
                    onClick={handleToggleCheckAll}
                    className={`hist-multi-chart-toggle-btn ${isMultiMode ? 'active' : ''}`}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      padding: '7px 12px',
                      borderRadius: 0,
                      border: isMultiMode ? '1.5px solid #b91c1c' : '1.5px solid #cbd5e1',
                      backgroundColor: isMultiMode ? '#b91c1c' : '#ffffff',
                      color: isMultiMode ? '#ffffff' : '#475569',
                      cursor: isByUnitMode ? 'not-allowed' : 'pointer',
                      opacity: isByUnitMode ? 0.45 : 1,
                      boxShadow: isMultiMode ? '0 3px 10px rgba(185, 28, 28, 0.35)' : 'none',
                      transition: 'all 0.2s ease',
                      flexShrink: 0
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
                      <rect x="3" y="3" width="8" height="8" rx="1.5" />
                      <rect x="13" y="3" width="8" height="8" rx="1.5" />
                      <rect x="3" y="13" width="8" height="8" rx="1.5" />
                      <rect x="13" y="13" width="8" height="8" rx="1.5" />
                    </svg>
                  </button>
                </div>
              );
            })()}
          </div>

          {/* Fila 2: Slider Horizontal de Chips de Variables */}
          <div className="hist-variables-chips-scroll">
            {filteredLecturas
              .filter(l => !shouldHideMetricFromCharts(l, isMultiMode ? 'multiple' : 'single', metricasPresets))
              .map((l, index) => {
                const uKey = getLecturaUniqueKey(l);
                const isChecked = isLecturaActive(l, activeVariables);
                const isDisabled = isByUnitMode && activeSelectedUnit && l.unidad !== activeSelectedUnit;
                const sensorName = getSensorName(l);
                const isIndividualMode = !isByUnitMode && !isMultiMode;

                let borderCol = '#cbd5e1';
                let bgCol = '#ffffff';
                let textCol = '#475569';

                if (isMultiMode) {
                  // Modo Varios Gráficos como en VisualizarMapa: neutral, tono gris equilibrado, no verde ni seleccionable
                  borderCol = '#cbd5e1';
                  bgCol = '#f1f5f9';
                  textCol = '#475569';
                } else if (isDisabled) {
                  borderCol = '#e2e8f0';
                  bgCol = '#f8fafc';
                  textCol = '#94a3b8';
                } else if (isChecked) {
                  if (isIndividualMode) {
                    // FIGURA 1: Botón Rojo Sólido, texto blanco
                    borderCol = '#b91c1c';
                    bgCol = '#b91c1c';
                    textCol = '#ffffff';
                  } else if (isByUnitMode) {
                    // FIGURA 2: Fondo Azul Claro, Filo Azul, Texto Gris Oscuro
                    borderCol = '#2563eb';
                    bgCol = '#eff6ff';
                    textCol = '#0f2c59';
                  }
                }

                return (
                  <button
                    key={uKey || index}
                    type="button"
                    disabled={isDisabled || isMultiMode}
                    onClick={() => !isDisabled && !isMultiMode && toggleVariable(l)}
                    className={`dashboard-variable-btn public-var-checkbox-chip ${isChecked ? 'active' : 'inactive'}`}
                    style={{
                      borderColor: borderCol,
                      backgroundColor: bgCol,
                      color: textCol,
                      opacity: isDisabled ? 0.45 : 1,
                      cursor: (isDisabled || isMultiMode) ? 'default' : 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '6px 14px',
                      borderRadius: 0,
                      border: `1.5px solid ${borderCol}`,
                      fontWeight: (!isMultiMode && isChecked) ? 800 : 700,
                      fontSize: '0.84rem',
                      transition: 'all 0.2s ease',
                      boxShadow: (!isMultiMode && isChecked) ? (isIndividualMode ? '0 3px 10px rgba(185, 28, 28, 0.3)' : (isByUnitMode ? '0 2px 8px rgba(37, 99, 235, 0.15)' : 'none')) : 'none',
                      flexShrink: 0,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {isByUnitMode && !isMultiMode && (
                      <span
                        className="checkbox-custom-box"
                        style={{
                          display: 'inline-flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          width: '15px',
                          height: '15px',
                          borderRadius: 0,
                          background: isDisabled ? '#f1f5f9' : (isChecked ? '#2563eb' : '#ffffff'),
                          border: isDisabled ? '1.5px solid #cbd5e1' : (isChecked ? '1.5px solid #2563eb' : '1.5px solid #cbd5e1'),
                          color: isDisabled ? '#94a3b8' : '#ffffff',
                          fontSize: '9px',
                          fontWeight: 900,
                          transition: 'none'
                        }}
                      >
                        {isDisabled ? (
                          <span style={{ fontSize: '9px', lineHeight: 1 }}>✕</span>
                        ) : (
                          isChecked && (
                            <svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.5" width="10" height="10">
                              <polyline points="20 6 9 17 4 12" />
                            </svg>
                          )
                        )}
                      </span>
                    )}
                    <span>{l.alias || (isEn ? (l.tipo_en || l.nombre_en || l.tipo) : (l.tipo_es || l.tipo))} ({resolveConvertedValueAndUnit(null, l, selectedUnitMap, metricasPresets).unitStr || l.unidad})</span>
                  </button>
                );
              })}
          </div>
        </div>
      )}

      {/* ── SECCIÓN DE TARJETAS KPI DE RESUMEN (Promedio en grande, Min y Max) ── */}
      {nodoActual && activeLecturas.length > 0 && (
        <div className="public-kpi-grid" style={{
          display: isSingleCard ? 'flex' : 'grid',
          justifyContent: isSingleCard ? 'center' : 'stretch',
          gridTemplateColumns: isSingleCard ? 'none' : (activeLecturas.length === 2 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)'),
          gap: '1.25rem',
          marginBottom: '1.5rem'
        }}>
          {activeLecturas.map((l, idx) => {
            const uKey = getLecturaUniqueKey(l);
            const theme = getTheme(l.data_type, l.icono, idx);
            const sensorName = getSensorName(l);
            
            const cKeys = getCandidateKeysForLectura(l);
            let rawStat = undefined;
            for (const k of cKeys) {
              if (statsData[k]) {
                rawStat = statsData[k];
                break;
              }
            }
            if (!rawStat) {
              rawStat = statsData[uKey] || statsData[l.data_type];
            }
            const hasVal = rawStat && rawStat.promedio !== null && rawStat.promedio !== undefined && rawStat.total > 0;

            const rawPromedio = hasVal ? rawStat.promedio : null;
            const rawMin = (rawStat && rawStat.min !== null && rawStat.min !== undefined && rawStat.total > 0) ? rawStat.min : null;
            const rawMax = (rawStat && rawStat.max !== null && rawStat.max !== undefined && rawStat.total > 0) ? rawStat.max : null;

            const resAvg = resolveConvertedValueAndUnit(rawPromedio, l, selectedUnitMap, metricasPresets, true);
            const resMin = resolveConvertedValueAndUnit(rawMin, l, selectedUnitMap, metricasPresets, true);
            const resMax = resolveConvertedValueAndUnit(rawMax, l, selectedUnitMap, metricasPresets, true);

            const stat = {
              promedio: resAvg.valStr,
              min: resMin.valStr,
              min_fecha: (rawStat && rawStat.total > 0) ? rawStat.min_fecha : '--',
              max: resMax.valStr,
              max_fecha: (rawStat && rawStat.total > 0) ? rawStat.max_fecha : '--',
              displayUnit: resAvg.unitStr
            };

            return (
              <div
                key={uKey || idx}
                className="public-kpi-card"
                style={{
                  position: 'relative',
                  background: `linear-gradient(135deg, ${theme.bg || '#ffffff'}, #ffffff)`,
                  border: `1.5px solid ${theme.hex}33`,
                  borderRadius: '16px',
                  padding: '1.25rem 1.35rem',
                  overflow: 'hidden',
                  boxShadow: '0 4px 18px rgba(185, 28, 28, 0.08)',
                  transition: 'all 0.25s ease',
                  maxWidth: isSingleCard ? '460px' : 'none',
                  width: isSingleCard ? '100%' : 'auto',
                  textAlign: 'center',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between',
                  minHeight: '280px'
                }}
              >
                {/* Badge "PROMEDIO GENERAL" fijado en la esquina superior derecha */}
                <span style={{
                  position: 'absolute',
                  top: '12px',
                  right: '12px',
                  zIndex: 2,
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  lineHeight: 1.15,
                  padding: '4px 7px',
                  borderRadius: '8px',
                  background: `${theme.hex}18`,
                  color: theme.hex,
                  textAlign: 'center',
                  display: 'inline-flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  flexShrink: 0,
                  textTransform: 'uppercase',
                  letterSpacing: '0.02em'
                }}>
                  <span>{isEn ? 'OVERALL' : 'PROMEDIO'}</span>
                  <span>{isEn ? 'AVERAGE' : 'GENERAL'}</span>
                </span>

                {/* Ícono de Fondo en Marca de Agua */}
                <div
                  style={{
                    position: 'absolute',
                    right: '10px',
                    bottom: '10px',
                    opacity: 0.14,
                    pointerEvents: 'none',
                    width: '75px',
                    height: '75px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center'
                  }}
                >
                  <img
                    src={getMetricSymbolUrl(l)}
                    alt=""
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = `${API_BASE_URL.replace(/\/api\/?$/, '')}/symbols/default.webp`;
                    }}
                    style={{
                      width: '100%',
                      height: '100%',
                      objectFit: 'contain'
                    }}
                  />
                </div>

                {/* Cabecera de la Tarjeta (Centrada siempre) */}
                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', marginBottom: '8px', gap: '3px', width: '100%', paddingLeft: '50px', paddingRight: '50px', boxSizing: 'border-box', minHeight: '44px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '8px' }}>
                    <span style={{ fontSize: '0.82rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.03em', color: '#475569', lineHeight: 1.25, textAlign: 'center' }}>
                      {l.alias || (isEn ? (l.tipo_en || l.nombre_en || l.tipo) : (l.tipo_es || l.tipo))}
                    </span>
                  </div>
                  {sensorName && (
                    <span
                      className="chip-sensor-badge"
                      style={{
                        fontSize: '0.68rem',
                        fontWeight: 800,
                        color: '#2563eb',
                        backgroundColor: '#eff6ff',
                        border: '1px solid #bfdbfe',
                        borderRadius: '12px',
                        padding: '1px 8px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px',
                        textTransform: 'uppercase',
                        letterSpacing: '0.02em',
                        boxShadow: '0 1px 3px rgba(37, 99, 235, 0.08)',
                        marginTop: '2px'
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="10" height="10">
                        <rect x="6" y="6" width="12" height="12" rx="2" />
                        <line x1="9" y1="1" x2="9" y2="6" /><line x1="15" y1="1" x2="15" y2="6" />
                        <line x1="9" y1="18" x2="9" y2="23" /><line x1="15" y1="1" x2="15" y2="23" />
                        <line x1="1" y1="9" x2="6" y2="9" /><line x1="1" y1="15" x2="6" y2="15" />
                        <line x1="18" y1="9" x2="23" y2="9" /><line x1="18" y1="15" x2="23" y2="15" />
                      </svg>
                      {sensorName}
                    </span>
                  )}
                </div>

                {/* Promedio en Grande al Centro */}
                <div style={{ textAlign: 'center', padding: '0.4rem 0 0.6rem 0', minHeight: '68px', display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center' }}>
                  <div className="notranslate" translate="no" style={{ fontSize: '2.4rem', fontWeight: 900, color: '#0f2c59', lineHeight: 1, display: 'inline-flex', alignItems: 'center', gap: '6px', justifyContent: 'center' }}>
                    <span className="notranslate" translate="no">{stat.promedio}</span>{' '}
                    {stat.promedio !== '--' && (
                      <UnitSwitcherBadge
                        metricItem={l}
                        selectedUnitMap={selectedUnitMap}
                        setSelectedUnitMap={setSelectedUnitMap}
                        presets={metricasPresets}
                        isEn={isEn}
                        withParentheses={false}
                        unitColor="#0f2c59"
                      />
                    )}
                  </div>
                  <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600, marginTop: '3px' }}>
                    {isEn ? 'Average value in period' : 'Valor medio en el período'} (
                    {periodo === 'custom'
                      ? `${fechaInicio.split('-').reverse().join('/')} - ${fechaFin.split('-').reverse().join('/')}`
                      : periodo}
                    )
                  </span>
                </div>

                {/* Sub-tarjetas de Min y Max alineadas con Fecha y Hora en líneas separadas */}
                {(() => {
                  const splitDate = (raw) => {
                    if (!raw || raw === '--') return { fecha: '--', hora: '' };
                    if (raw.includes(',')) {
                      const parts = raw.split(',');
                      return { fecha: parts[0].trim(), hora: parts.slice(1).join(',').trim() };
                    }
                    const parts = raw.split(' ');
                    if (parts.length > 1) {
                      return { fecha: parts[0].trim(), hora: parts.slice(1).join(' ').trim() };
                    }
                    return { fecha: raw, hora: '' };
                  };

                  const minSplit = splitDate(stat.min_fecha);
                  const maxSplit = splitDate(stat.max_fecha);

                  return (
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '8px', paddingTop: '8px', borderTop: '1px solid #e2e8f0' }}>
                      {/* Min */}
                      <div style={{ background: '#ffffffcc', padding: '8px 6px', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                        <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#2563eb', letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: '2px' }}>
                          {isEn ? 'MINIMUM' : 'MÍNIMO'}
                        </div>
                        <div className="notranslate" translate="no" style={{ fontSize: '1rem', fontWeight: 900, color: '#0f2c59', lineHeight: 1.2, margin: '2px 0' }}>
                          <span className="notranslate" translate="no">{stat.min}</span> {stat.min !== '--' && <span className="notranslate" translate="no" style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f2c59' }}>{stat.displayUnit}</span>}
                        </div>
                        <div style={{ fontSize: '0.67rem', color: '#64748b', fontWeight: 600, marginTop: '3px', lineHeight: 1.25 }}>
                          <div>{minSplit.fecha}</div>
                          {minSplit.hora && <div style={{ color: '#94a3b8', fontSize: '0.65rem', fontWeight: 600, marginTop: '1px' }}>{minSplit.hora}</div>}
                        </div>
                      </div>

                      {/* Max */}
                      <div style={{ background: '#ffffffcc', padding: '8px 6px', borderRadius: '10px', border: '1px solid #e2e8f0', textAlign: 'center' }}>
                        <div style={{ fontSize: '0.68rem', fontWeight: 800, color: '#dc2626', letterSpacing: '0.04em', textTransform: 'uppercase', marginBottom: '2px' }}>
                          {isEn ? 'MAXIMUM' : 'MÁXIMO'}
                        </div>
                        <div className="notranslate" translate="no" style={{ fontSize: '1rem', fontWeight: 900, color: '#0f2c59', lineHeight: 1.2, margin: '2px 0' }}>
                          <span className="notranslate" translate="no">{stat.max}</span> {stat.max !== '--' && <span className="notranslate" translate="no" style={{ fontSize: '0.78rem', fontWeight: 800, color: '#0f2c59' }}>{stat.displayUnit}</span>}
                        </div>
                        <div style={{ fontSize: '0.67rem', color: '#64748b', fontWeight: 600, marginTop: '3px', lineHeight: 1.25 }}>
                          <div>{maxSplit.fecha}</div>
                          {maxSplit.hora && <div style={{ color: '#94a3b8', fontSize: '0.65rem', fontWeight: 600, marginTop: '1px' }}>{maxSplit.hora}</div>}
                        </div>
                      </div>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}

      {/* ── MODAL POPUP: DESCARGAR CSV ── */}
      <ModalExportarCSV
        show={showModalDescarga}
        onClose={() => setShowModalDescarga(false)}
        nodo={nodoActual}
        defaultPeriodo={periodo === 'custom' ? '7d' : periodo}
        defaultIntervalo={intervalo}
        isHistorico={true}
        selectedUnitMap={selectedUnitMap}
        setSelectedUnitMap={setSelectedUnitMap}
      />

    </div>
    </>
  );
}