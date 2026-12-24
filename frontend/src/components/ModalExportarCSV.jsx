import React, { useState, useEffect, useMemo } from 'react';
import ExcelJS from 'exceljs';
import { API_BASE_URL, fetchDeduplicated } from '../config/api';
import { useLanguage } from '../context/LanguageContext';
import LogoImg from '../assets/LOGO.png';
import '../styles/components/ModalExportarCSV.css';
import { UnitSwitcherBadge, resolveConvertedValueAndUnit, isStringMetric } from '../utils/unitConverter';

// Mapeador de Íconos y Temas
const DYNAMIC_ICONS = {
  termometro: { class: 'theme-orange', hex: '#ea580c', bg: '#fff7ed', icon: <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" /> },
  humedad: { class: 'theme-blue', hex: '#2563eb', bg: '#eff6ff', icon: <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" /> },
  presion: { class: 'theme-green', hex: '#10b981', bg: '#ecfdf5', icon: <><circle cx="12" cy="12" r="9" /><line x1="12" y1="12" x2="15" y2="9" /></> },
  viento: { class: 'theme-cyan', hex: '#06b6d4', bg: '#ecfeff', icon: <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" /> },
  lluvia: { class: 'theme-purple', hex: '#8b5cf6', bg: '#f5f3ff', icon: <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25M8 16v4m4-2v4m4-4v4" /> },
  luz: { class: 'theme-orange', hex: '#f59e0b', bg: '#fffbeb', icon: <><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></> },
  energia: { class: 'theme-blue', hex: '#6366f1', bg: '#eef2ff', icon: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /> },
  ph: { class: 'theme-green', hex: '#14b8a6', bg: '#f0fdfa', icon: <path d="M10 2v7.31L4.75 18.25A2 2 0 0 0 6.46 21.2h11.08a2 2 0 0 0 1.71-2.95L14 9.31V2" /> },
  sonido: { class: 'theme-purple', hex: '#a855f7', bg: '#faf5ff', icon: <><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /></> },
  general: { class: 'theme-green', hex: '#10b981', bg: '#ecfdf5', icon: <><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></> }
};

const getTheme = (clave, icono) => {
  let baseTheme = DYNAMIC_ICONS.general;
  const t = (clave || '').toLowerCase();
  if (t.includes('temp')) baseTheme = DYNAMIC_ICONS.termometro;
  else if (t.includes('hum') || t.includes('soil')) baseTheme = DYNAMIC_ICONS.humedad;
  else if (t.includes('press') || t.includes('presion')) baseTheme = DYNAMIC_ICONS.presion;
  else if (t.includes('wind') || t.includes('viento')) baseTheme = DYNAMIC_ICONS.viento;
  else if (t.includes('rain') || t.includes('lluvia')) baseTheme = DYNAMIC_ICONS.lluvia;

  if (icono && DYNAMIC_ICONS[icono]) {
    return DYNAMIC_ICONS[icono];
  }
  return baseTheme;
};

// Helper para obtener URL absoluta de las imágenes de símbolos de métricas en /public/symbols/
const getSymbolUrl = (symbolPath) => {
  if (!symbolPath) return null;
  if (typeof symbolPath !== 'string') return null;
  if (symbolPath.startsWith('http://') || symbolPath.startsWith('https://') || symbolPath.startsWith('data:')) {
    return symbolPath;
  }
  const cleanPath = symbolPath.startsWith('/') ? symbolPath : `/${symbolPath}`;
  const fullPath = cleanPath.includes('/symbols/') ? cleanPath : `/symbols${cleanPath}`;
  const baseUrl = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${baseUrl}${fullPath}`;
};

// Helper para obtener el nombre del sensor asociado a la lectura
const getSensorName = (l) => {
  if (!l) return '';
  if (typeof l.sensor === 'string' && l.sensor.trim()) return l.sensor.trim();
  if (l.sensor && typeof l.sensor === 'object' && (l.sensor.nombre || l.sensor.name || l.sensor.name_es || l.sensor.name_en)) {
    return (l.sensor.nombre || l.sensor.name || l.sensor.name_es || l.sensor.name_en).trim();
  }
  if (typeof l.sensor_nombre === 'string' && l.sensor_nombre.trim()) return l.sensor_nombre.trim();
  if (typeof l.sensor_name === 'string' && l.sensor_name.trim()) return l.sensor_name.trim();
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


// Helper para obtener el nombre de la ubicación del nodo de forma robusta
const getNodeLocationName = (node) => {
  if (!node) return '';
  if (typeof node.ubicacion_nombre === 'string' && node.ubicacion_nombre.trim()) return node.ubicacion_nombre.trim();
  if (typeof node.ubicacion_nombre_es === 'string' && node.ubicacion_nombre_es.trim()) return node.ubicacion_nombre_es.trim();
  if (typeof node.ubicacion_nombre_en === 'string' && node.ubicacion_nombre_en.trim()) return node.ubicacion_nombre_en.trim();
  if (node.location && typeof node.location === 'object' && node.location.nombre) return node.location.nombre;
  if (node.location && typeof node.location === 'object' && node.location.name) return node.location.name;
  if (typeof node.location === 'string' && node.location.trim()) return node.location.trim();
  if (typeof node.ubicacion === 'string' && node.ubicacion.trim()) return node.ubicacion.trim();
  if (node.ubicacion && typeof node.ubicacion === 'object' && node.ubicacion.nombre) return node.ubicacion.nombre;
  if (node.ubicaciones && typeof node.ubicaciones === 'object' && node.ubicaciones.nombre) return node.ubicaciones.nombre;
  return '';
};

// Helper para limpiar nombres de archivos (reemplaza ñ, acentos y caracteres especiales no ASCII para descargas seguras)
const sanitizeSlug = (str) => {
  if (!str) return 'nodo';
  return String(str)
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/ñ/gi, 'n')
    .toLowerCase()
    .replace(/[^a-z0-9_-]/g, '_')
    .replace(/_+/g, '_')
    .replace(/^_+|_+$/g, '');
};

// Helper de Parseo y Formato de Fecha y Hora Coherente (Coincide 100% con el Dashboard en 24h)
const parseToValidDate = (val) => {
  if (!val) return null;
  if (val instanceof Date && !isNaN(val.getTime())) return val;

  if (typeof val === 'number') {
    const ms = val > 1e11 ? val : val * 1000;
    const d = new Date(ms);
    return isNaN(d.getTime()) ? null : d;
  }

  if (typeof val === 'string') {
    let str = val.trim();
    if (!str) return null;

    // 1. Parseo estándar JS para timestamps ISO con zona horaria Z (ej. 2026-07-31T19:37:07.000000Z -> 14:37:07 local)
    let d = new Date(str);
    if (!isNaN(d.getTime())) return d;

    // 2. Si es formato MySQL "YYYY-MM-DD HH:MM:SS" sin T/Z
    if (str.includes(' ') && !str.includes('T')) {
      d = new Date(str.replace(' ', 'T'));
      if (!isNaN(d.getTime())) return d;
    }

    // 3. Fallback extracción manual de componentes
    const match = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})(?:[T\s](\d{1,2}):(\d{1,2})(?::(\d{1,2}))?)?/);
    if (match) {
      d = new Date(
        parseInt(match[1], 10),
        parseInt(match[2], 10) - 1,
        parseInt(match[3], 10),
        match[4] ? parseInt(match[4], 10) : 0,
        match[5] ? parseInt(match[5], 10) : 0,
        match[6] ? parseInt(match[6], 10) : 0
      );
      if (!isNaN(d.getTime())) return d;
    }
  }

  return null;
};

const formatFechaHoraCoherente = (val) => {
  const d = parseToValidDate(val);
  if (!d) return String(val || '');

  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();

  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');

  return `${day}/${month}/${year} ${hours}:${minutes}:${seconds}`;
};

const getTodayStr = () => {
  const d = new Date();
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

const getPastDateStr = (days) => {
  const d = new Date();
  d.setDate(d.getDate() - days);
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

// ── CONVERSIÓN DE UNIDADES PARA EXPORTACIÓN CSV / EXCEL ──
const evaluateFormula = (val, formula) => {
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

const getAvailableUnitsForMetric = (metricItem, presets = []) => {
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
    const isCurrent = Boolean(currentUnit && uSymbol === currentUnit.toLowerCase());
    const hasInput = Boolean(u.input_formula && typeof u.input_formula === 'string' && u.input_formula.trim() !== '');
    const hasOutput = Boolean(u.output_formula && typeof u.output_formula === 'string' && u.output_formula.trim() !== '');
    const hasBothFormulas = hasInput && hasOutput;
    return isCurrent || hasBothFormulas;
  });

  return validUnits.length > 0
    ? validUnits
    : (currentUnit ? [{ id: 'current', name: currentUnit, unit: currentUnit, output_formula: null, input_formula: null }] : []);
};

function resolveExportValueAndUnit(rawVal, metricItem, selectedUnitMap, presets = []) {
  const res = resolveConvertedValueAndUnit(rawVal, metricItem, selectedUnitMap, presets);
  if (res.valStr === '--' || res.valStr === null || res.valStr === undefined) {
    return { val: '--', unit: res.unitStr };
  }
  const num = Number(res.valStr);
  return {
    val: isNaN(num) ? res.valStr : num,
    unit: res.unitStr
  };
}

const DEFAULT_EMPTY_OBJECT = {};

export default function ModalExportarCSV({ show, onClose, nodo, defaultPeriodo = 'hoy', defaultIntervalo = '60', isHistorico = false, activeVariables = DEFAULT_EMPTY_OBJECT, selectedUnitMap = DEFAULT_EMPTY_OBJECT, setSelectedUnitMap, initialSensor = 'all' }) {
  const { language } = useLanguage();
  const isEn = language === 'en';

  const [descargaMetrics, setDescargaMetrics] = useState(DEFAULT_EMPTY_OBJECT);
  const [selectedSensorFilter, setSelectedSensorFilter] = useState('all');
  const [descargaRango, setDescargaRango] = useState(defaultPeriodo || 'hoy');
  const [localUnitMap, setLocalUnitMap] = useState(selectedUnitMap || DEFAULT_EMPTY_OBJECT);
  const [metricasPresets, setMetricasPresets] = useState([]);

  useEffect(() => {
    fetchDeduplicated(`${API_BASE_URL}/metricas?lang=${language}`)
      .then(res => res.json())
      .then(data => setMetricasPresets(Array.isArray(data) ? data : []))
      .catch(() => {});
  }, [language]);

  useEffect(() => {
    setLocalUnitMap(prev => {
      const target = selectedUnitMap || DEFAULT_EMPTY_OBJECT;
      if (prev === target) return prev;
      return target;
    });
  }, [selectedUnitMap]);
  const [descargaHorasIntervalo, setDescargaHorasIntervalo] = useState(() => {
    const mins = parseInt(defaultIntervalo, 10) || 60;
    return Math.max(1, Math.min(24, Math.round(mins / 60))) || 1;
  });
  const [descargaIntervalo, setDescargaIntervalo] = useState(defaultIntervalo || '60');
  const [fechaInicio, setFechaInicio] = useState(() => getTodayStr());
  const [fechaFin, setFechaFin] = useState(() => getTodayStr());
  const [isExporting, setIsExporting] = useState(false);
  const [noDataError, setNoDataError] = useState(false);
  const [validationError, setValidationError] = useState('');

  useEffect(() => {
    if (!isExporting) return;

    const handleBeforeUnload = (e) => {
      e.preventDefault();
      e.returnValue = '';
      return '';
    };

    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
    };
  }, [isExporting]);

  // Extraer sensores disponibles del nodo para la barra de clasificación (excluyendo métricas string/dummy)
  const availableSensors = useMemo(() => {
    if (!nodo || !nodo.lecturas) return [];
    const map = new Map();
    nodo.lecturas.forEach(l => {
      if (isStringMetric(l, metricasPresets)) return;
      const sName = getSensorName(l);
      if (sName) {
        if (!map.has(sName)) {
          map.set(sName, []);
        }
        map.get(sName).push(l.data_type);
      }
    });
    return Array.from(map.entries()).map(([sensorName, dataTypes]) => ({
      sensorName,
      dataTypes
    }));
  }, [nodo, metricasPresets]);

  // Filtrar lecturas a mostrar según el sensor seleccionado en el modal (excluyendo métricas string/dummy)
  const filteredLecturasForModal = useMemo(() => {
    if (!nodo || !nodo.lecturas) return [];
    const validLecturas = nodo.lecturas.filter(l => !isStringMetric(l, metricasPresets));
    if (!selectedSensorFilter || selectedSensorFilter === 'all') {
      return validLecturas;
    }
    return validLecturas.filter(l => getSensorName(l) === selectedSensorFilter);
  }, [nodo, selectedSensorFilter, metricasPresets]);

  useEffect(() => {
    if (!show) return;

    if (nodo && nodo.lecturas) {
      const initial = {};
      const hasAnyActiveVar = activeVariables && Object.keys(activeVariables).some(k => Boolean(activeVariables[k]));
      nodo.lecturas.forEach(l => {
        if (isStringMetric(l, metricasPresets)) return;
        const uKey = getLecturaUniqueKey(l);
        if (hasAnyActiveVar) {
          if (isLecturaActive(l, activeVariables)) {
            initial[uKey] = true;
          }
        } else {
          if (initialSensor && initialSensor !== 'all') {
            if (getSensorName(l) === initialSensor) {
              initial[uKey] = true;
            }
          } else {
            initial[uKey] = true;
          }
        }
      });
      setDescargaMetrics(initial);
    } else {
      setDescargaMetrics({});
    }

    const targetSensor = initialSensor && initialSensor !== 'all' ? initialSensor : 'all';
    setSelectedSensorFilter(targetSensor);
    setDescargaRango(defaultPeriodo || 'hoy');
    const initialMins = parseInt(defaultIntervalo, 10) || 60;
    const initialHours = Math.max(1, Math.min(24, Math.round(initialMins / 60))) || 1;
    setDescargaHorasIntervalo(initialHours);
    setDescargaIntervalo(String(initialHours * 60));
    const today = getTodayStr();
    if (defaultPeriodo === '24h') {
      setFechaInicio(getPastDateStr(1));
      setFechaFin(today);
    } else if (defaultPeriodo === '7d') {
      setFechaInicio(getPastDateStr(7));
      setFechaFin(today);
    } else if (defaultPeriodo === '30d') {
      setFechaInicio(getPastDateStr(30));
      setFechaFin(today);
    } else if (defaultPeriodo === '90d') {
      setFechaInicio(getPastDateStr(90));
      setFechaFin(today);
    } else {
      setFechaInicio(today);
      setFechaFin(today);
    }
    setNoDataError(false);
    setValidationError('');
  }, [show, nodo, initialSensor]);

  const handleSelectAllInView = () => {
    setDescargaMetrics(prev => {
      const next = { ...prev };
      filteredLecturasForModal.forEach(l => {
        next[getLecturaUniqueKey(l)] = true;
      });
      return next;
    });
    setNoDataError(false);
    setValidationError('');
  };

  const handleDeselectAllInView = () => {
    setDescargaMetrics(prev => {
      const next = { ...prev };
      filteredLecturasForModal.forEach(l => {
        next[getLecturaUniqueKey(l)] = false;
      });
      return next;
    });
    setNoDataError(false);
    setValidationError('');
  };

  if (!show || !nodo) return null;

  const todayStr = getTodayStr();

  const handleRangoChange = (mode) => {
    setDescargaRango(mode);
    setNoDataError(false);
    setValidationError('');
    const today = getTodayStr();

    if (mode === 'hoy') {
      setFechaInicio(today);
      setFechaFin(today);
    } else if (mode === '24h') {
      setFechaInicio(getPastDateStr(1));
      setFechaFin(today);
    } else if (mode === '7d') {
      setFechaInicio(getPastDateStr(7));
      setFechaFin(today);
    } else if (mode === '30d') {
      setFechaInicio(getPastDateStr(30));
      setFechaFin(today);
    } else if (mode === '90d') {
      setFechaInicio(getPastDateStr(90));
      setFechaFin(today);
    }
  };

  const handleFechaInicioChange = (e) => {
    const val = e.target.value;
    if (!val) return;
    if (val > todayStr) return;
    setFechaInicio(val);
    if (fechaFin < val) {
      setFechaFin(val);
    }
    setDescargaRango('custom');
    setNoDataError(false);
    setValidationError('');
  };

  const handleFechaFinChange = (e) => {
    const val = e.target.value;
    if (!val) return;
    if (val > todayStr) return;
    if (val < fechaInicio) {
      setFechaFin(fechaInicio);
    } else {
      setFechaFin(val);
    }
    setDescargaRango('custom');
    setNoDataError(false);
    setValidationError('');
  };

  const handleCheckboxChange = (key) => {
    setDescargaMetrics(prev => ({
      ...prev,
      [key]: !prev[key]
    }));
    setNoDataError(false);
    setValidationError('');
  };

  const handleExportData = async (format = 'xlsx') => {
    setNoDataError(false);
    setValidationError('');

    const validLecturas = (nodo.lecturas || []).filter(l => !isStringMetric(l, metricasPresets));
    const targetLecturas = (!selectedSensorFilter || selectedSensorFilter === 'all')
      ? validLecturas
      : validLecturas.filter(l => getSensorName(l) === selectedSensorFilter);

    const selectedLecturas = targetLecturas.filter(l => Boolean(descargaMetrics[getLecturaUniqueKey(l)]));

    if (selectedLecturas.length === 0) {
      setValidationError(isEn ? "Please select at least one variable to download." : "Por favor, selecciona al menos una variable para descargar.");
      return;
    }

    if (fechaInicio > fechaFin) {
      setValidationError(isEn ? "Start date cannot be after end date." : "La fecha de inicio no puede ser posterior a la fecha de fin.");
      return;
    }

    const startDateMs = new Date(fechaInicio).getTime();
    const endDateMs = new Date(fechaFin).getTime();
    const diffDays = Math.ceil((endDateMs - startDateMs) / (1000 * 60 * 60 * 24));

    if (diffDays > 90) {
      setValidationError(isEn ? "Export period cannot exceed 90 days." : "El período de exportación no puede superar los 90 días como máximo.");
      return;
    }

    if (format === 'csv') {
      return handleDescargarCSV();
    }

    // GENERAR ARCHIVO EXCEL (.XLSX) PROFESIONAL
    try {
      setIsExporting(true);
      const workbook = new ExcelJS.Workbook();
      workbook.creator = 'ULEAM IoT System';
      workbook.created = new Date();

      const sheetName = (nodo?.nombre || 'Telemetria').replace(/[/\\?*:[\]]/g, '_').substring(0, 30);
      const worksheet = workbook.addWorksheet(sheetName, {
        views: [{ showGridLines: true }]
      });

      const catName = nodo.categoria_nombre || nodo.categoria || '';
      const ubiName = getNodeLocationName(nodo);
      const latVal = nodo.latitud || nodo.lat || nodo.latitude || '';
      const lngVal = nodo.longitud || nodo.lng || nodo.longitude || '';
      const coords = (latVal && lngVal) ? `${latVal}, ${lngVal}` : (isEn ? 'Not specified' : 'No especificado');

      // Intentar cargar el logo institucional de ULEAM
      let logoImageId = null;
      try {
        const resp = await fetch(LogoImg);
        const blob = await resp.blob();
        const base64Data = await new Promise((resolve, reject) => {
          const reader = new FileReader();
          reader.onloadend = () => {
            if (typeof reader.result === 'string') {
              const base64Str = reader.result.split(',')[1];
              resolve(base64Str);
            } else {
              reject(new Error("DataURL conversion failed"));
            }
          };
          reader.onerror = reject;
          reader.readAsDataURL(blob);
        });
        if (base64Data) {
          logoImageId = workbook.addImage({
            base64: base64Data,
            extension: 'png',
          });
        }
      } catch (imgErr) {
        console.warn("Logo ULEAM no se pudo cargar para el reporte Excel:", imgErr);
      }

      const maxColLetter = isHistorico ? 'I' : 'F';

      // ── BANNER CABECERA INSTITUCIONAL ULEAM ──
      const bannerRedHex = 'B91C1C';
      const thinBorderGray = { style: 'thin', color: { argb: '475569' } };

      // ── BANNER CABECERA INSTITUCIONAL ULEAM ──
      if (logoImageId !== null) {
        worksheet.mergeCells('A2:A3');
        const logoCell = worksheet.getCell('A2');
        logoCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bannerRedHex } };
        logoCell.border = thinBorderGray;

        worksheet.addImage(logoImageId, {
          tl: { col: 0.08, row: 1.1 },
          ext: { width: 110, height: 42 }
        });

        worksheet.mergeCells(`B2:${maxColLetter}2`);
        const titleCell = worksheet.getCell('B2');
        titleCell.value = 'UNIVERSIDAD LAICA ELOY ALFARO DE MANABÍ';
        titleCell.font = { name: 'Arial', size: 12, bold: true, color: { argb: 'FFFFFF' } };
        titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bannerRedHex } };
        titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
        titleCell.border = thinBorderGray;
        worksheet.getRow(2).height = 26;

        worksheet.mergeCells(`B3:${maxColLetter}3`);
        const subtitleCell = worksheet.getCell('B3');
        subtitleCell.value = isEn ? 'IOT TELEMETRY & MONITORING SYSTEM - DATA REPORT' : 'SISTEMA DE MONITOREO E INFRAESTRUCTURA IOT - REPORTE DE TELEMETRÍA';
        subtitleCell.font = { name: 'Arial', size: 9, bold: true, color: { argb: 'FFFFFF' } };
        subtitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bannerRedHex } };
        subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
        subtitleCell.border = thinBorderGray;
        worksheet.getRow(3).height = 20;
      } else {
        worksheet.mergeCells(`A2:${maxColLetter}2`);
        const titleCell = worksheet.getCell('A2');
        titleCell.value = 'UNIVERSIDAD LAICA ELOY ALFARO DE MANABÍ';
        titleCell.font = { name: 'Arial', size: 13, bold: true, color: { argb: 'FFFFFF' } };
        titleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bannerRedHex } };
        titleCell.alignment = { horizontal: 'center', vertical: 'middle' };
        titleCell.border = thinBorderGray;
        worksheet.getRow(2).height = 28;

        worksheet.mergeCells(`A3:${maxColLetter}3`);
        const subtitleCell = worksheet.getCell('A3');
        subtitleCell.value = isEn ? 'IOT TELEMETRY & MONITORING SYSTEM - DATA REPORT' : 'SISTEMA DE MONITOREO E INFRAESTRUCTURA IOT - REPORTE DE TELEMETRÍA';
        subtitleCell.font = { name: 'Arial', size: 9.5, bold: true, color: { argb: 'FFFFFF' } };
        subtitleCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bannerRedHex } };
        subtitleCell.alignment = { horizontal: 'center', vertical: 'middle' };
        subtitleCell.border = thinBorderGray;
        worksheet.getRow(3).height = 20;
      }

      // ── BLOQUE DE METADATOS MACRO DEL DISPOSITIVO / NODO ──
      worksheet.mergeCells(`A5:${maxColLetter}5`);
      const metaHeaderCell = worksheet.getCell('A5');
      metaHeaderCell.value = isEn ? 'DEVICE & LOCATION INFORMATION' : 'DATOS DEL DISPOSITIVO Y UBICACIÓN';
      metaHeaderCell.font = { name: 'Arial', size: 10, bold: true, color: { argb: '0F2C59' } };
      metaHeaderCell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: 'F1F5F9' } };
      metaHeaderCell.border = {
        top: { style: 'thin', color: { argb: 'CBD5E1' } },
        bottom: { style: 'thin', color: { argb: 'CBD5E1' } },
        left: { style: 'thin', color: { argb: 'CBD5E1' } },
        right: { style: 'thin', color: { argb: 'CBD5E1' } }
      };

      const metaRows = [
        [isEn ? 'Device Node:' : 'Dispositivo Nodo:', nodo.nombre || '', '', ''],
        [isEn ? 'Location:' : 'Ubicación:', ubiName, isEn ? 'Coordinates:' : 'Coordenadas:', coords],
        [isEn ? 'Category:' : 'Categoría:', catName, isEn ? 'Export Period:' : 'Período:', `${fechaInicio} ${isEn ? 'to' : 'al'} ${fechaFin}`]
      ];

      metaRows.forEach((rData, idx) => {
        const rowNum = 6 + idx;
        const row = worksheet.getRow(rowNum);

        // Etiquetas: Azul Oscuro #0F2C59 + Negrita
        row.getCell(1).value = rData[0];
        row.getCell(1).font = { name: 'Arial', size: 9, bold: true, color: { argb: '0F2C59' } };

        // Valores: Negro #000000 + Sin Negrita
        row.getCell(2).value = rData[1];
        row.getCell(2).font = { name: 'Arial', size: 9, bold: false, color: { argb: '000000' } };

        if (rData[2]) {
          // Etiquetas (Col 4): Azul Oscuro #0F2C59 + Negrita
          row.getCell(4).value = rData[2];
          row.getCell(4).font = { name: 'Arial', size: 9, bold: true, color: { argb: '0F2C59' } };

          // Valores (Col 5): Negro #000000 + Sin Negrita
          row.getCell(5).value = rData[3];
          row.getCell(5).font = { name: 'Arial', size: 9, bold: false, color: { argb: '000000' } };
        }
        row.height = 18;
      });

      // ── CABECERA DE LA TABLA PRINCIPAL DE DATOS (Fila 10) ──
      const tableHeaderRow = 10;
      const headers = isHistorico
        ? ['N°', isEn ? 'Interval Start' : 'Hora Inicio', isEn ? 'Interval End' : 'Hora Fin', isEn ? 'Sensor' : 'Nombre del Sensor', isEn ? 'Variable' : 'Variable', isEn ? 'Unit' : 'Unidad', isEn ? 'Avg Value' : 'Promedio', isEn ? 'Min' : 'Mínimo', isEn ? 'Max' : 'Máximo']
        : ['N°', isEn ? 'Date & Time' : 'Fecha y Hora', isEn ? 'Sensor' : 'Nombre del Sensor', isEn ? 'Variable' : 'Variable', isEn ? 'Registered Value' : 'Valor Registrado', isEn ? 'Unit' : 'Unidad'];

      // Activar AutoFiltro nativo de Excel en la fila de cabecera de la tabla (Fila 10)
      worksheet.autoFilter = `A10:${maxColLetter}10`;

      const hRow = worksheet.getRow(tableHeaderRow);
      headers.forEach((hText, hIdx) => {
        const cell = hRow.getCell(hIdx + 1);
        cell.value = hText;
        cell.font = { name: 'Arial', size: 10, bold: true, color: { argb: 'FFFFFF' } };
        cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: '0F2C59' } };
        cell.alignment = { horizontal: 'center', vertical: 'middle' };
        cell.border = {
          top: { style: 'thin', color: { argb: '334155' } },
          bottom: { style: 'medium', color: { argb: '0F2C59' } },
          left: { style: 'thin', color: { argb: '334155' } },
          right: { style: 'thin', color: { argb: '334155' } }
        };
      });
      hRow.height = 24;

      let currentDataRow = 11;
      let rowCounter = 1;

      if (isHistorico) {
        const queryParams = descargaRango === 'custom'
          ? `node_id=${nodo.id}&periodo=custom&start_date=${fechaInicio}&end_date=${fechaFin}&intervalo=${descargaIntervalo}`
          : `node_id=${nodo.id}&periodo=${descargaRango}&intervalo=${descargaIntervalo}`;

        const resPublic = await fetch(`${API_BASE_URL}/public/lecturas/historico?${queryParams}`);
        const responseData = await resPublic.json();
        const series = responseData.series || {};

        let hasAnyDataInExport = false;

        selectedLecturas.forEach(lTemplate => {
          const sensorName = getSensorName(lTemplate) || (isEn ? "Integrated Sensor" : "Sensor Integrado");
          const varName = isEn ? (lTemplate?.tipo_en || lTemplate?.nombre_en || lTemplate?.tipo || lTemplate?.data_type) : (lTemplate?.tipo_es || lTemplate?.tipo || lTemplate?.data_type);

          const candidateKeys = getCandidateKeysForLectura(lTemplate);
          let points = [];
          for (const cKey of candidateKeys) {
            if (Array.isArray(series[cKey]) && series[cKey].length > 0) {
              points = series[cKey];
              break;
            }
          }
          if (points.length === 0 && lTemplate.data_type && Array.isArray(series[lTemplate.data_type])) {
            points = series[lTemplate.data_type];
          }

          points.forEach(pt => {
            if (pt.has_data === false || pt.valor === null || pt.valor === undefined) return;
            hasAnyDataInExport = true;

            const inicioStr = pt.inicio_intervalo || pt.label || pt.fecha;
            const finStr = pt.fin_intervalo || pt.label || pt.fecha;

            const row = worksheet.getRow(currentDataRow);
            const isEven = rowCounter % 2 === 0;
            const bgHex = isEven ? 'F8FAFC' : 'FFFFFF';

            const { val: convertedVal, unit: targetUnit } = resolveExportValueAndUnit(pt.valor, lTemplate, localUnitMap, metricasPresets);
            const { val: convertedMin } = resolveExportValueAndUnit(pt.min, lTemplate, localUnitMap, metricasPresets);
            const { val: convertedMax } = resolveExportValueAndUnit(pt.max, lTemplate, localUnitMap, metricasPresets);

            row.getCell(1).value = rowCounter;
            row.getCell(2).value = inicioStr;
            row.getCell(3).value = finStr;
            row.getCell(4).value = sensorName;
            row.getCell(5).value = varName;
            row.getCell(6).value = targetUnit;
            row.getCell(7).value = convertedVal;
            row.getCell(8).value = convertedMin !== undefined ? convertedMin : '--';
            row.getCell(9).value = convertedMax !== undefined ? convertedMax : '--';

            for (let c = 1; c <= 9; c++) {
              const cell = row.getCell(c);
              cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
              cell.border = {
                top: { style: 'thin', color: { argb: 'CBD5E1' } },
                bottom: { style: 'thin', color: { argb: 'CBD5E1' } },
                left: { style: 'thin', color: { argb: 'CBD5E1' } },
                right: { style: 'thin', color: { argb: 'CBD5E1' } }
              };
              cell.alignment = { vertical: 'middle', horizontal: c === 1 || c === 6 ? 'center' : (c >= 7 ? 'right' : 'left') };
            }
            currentDataRow++;
            rowCounter++;
          });
        });

        if (!hasAnyDataInExport) {
          setNoDataError(true);
          setIsExporting(false);
          return;
        }
      } else {
        const promises = selectedLecturas.map(lTemplate => {
          const uKey = getLecturaUniqueKey(lTemplate);
          const nsmId = lTemplate.id || lTemplate.nsm_id;
          const clave = lTemplate.data_type || lTemplate.clave_mqtt || '';
          let url = `${API_BASE_URL}/lecturas?serial_number=${nodo.serial_number}&filter_mode=range&start_date=${fechaInicio}&end_date=${fechaFin}&interval=0`;
          if (nsmId) {
            url += `&node_sensor_metric_id=${nsmId}`;
          }
          if (clave) {
            url += `&clave_mqtt=${encodeURIComponent(clave)}`;
          }
          if (lTemplate.subtopic) {
            url += `&subtopic=${encodeURIComponent(lTemplate.subtopic)}`;
          }

          return fetch(url)
            .then(r => r.json())
            .then(data => ({ uKey, lTemplate, data: Array.isArray(data) ? data : [] }))
            .catch(() => ({ uKey, lTemplate, data: [] }));
        });

        const results = await Promise.all(promises);
        const timestampMap = new Map();

        results.forEach(resItem => {
          const { uKey, lTemplate } = resItem;
          const varName = isEn ? (lTemplate?.tipo_en || lTemplate?.tipo || lTemplate?.data_type) : (lTemplate?.tipo_es || lTemplate?.tipo || lTemplate?.data_type);
          const unidad = lTemplate?.unidad || '';

          resItem.data.forEach(item => {
            const rawTimeVal = item.fecha || item.created_at || item.dateTime || item.label;
            const parsedDate = parseToValidDate(rawTimeVal);
            const pktTimeMs = parsedDate ? parsedDate.getTime() : 0;
            const timeKey = item.fecha || (parsedDate ? parsedDate.toISOString() : rawTimeVal);

            if (!timestampMap.has(timeKey)) {
              timestampMap.set(timeKey, { timeKey, rawTimeVal, timeMs: pktTimeMs, readings: {} });
            }

            const entry = timestampMap.get(timeKey);
            if (!entry.readings[uKey]) {
              entry.readings[uKey] = {
                sum: parseFloat(item.valor) || 0,
                count: 1,
                valor: parseFloat(item.valor) || 0,
                unidad,
                varName,
                lTemplate
              };
            } else {
              const r = entry.readings[uKey];
              r.sum += parseFloat(item.valor) || 0;
              r.count += 1;
              r.valor = Math.round((r.sum / r.count) * 100) / 100;
            }
          });
        });

        const sortedEntries = Array.from(timestampMap.values()).sort((a, b) => {
          const timeA = a.timeMs || (parseToValidDate(a.rawTimeVal)?.getTime() || 0);
          const timeB = b.timeMs || (parseToValidDate(b.rawTimeVal)?.getTime() || 0);
          return timeA - timeB;
        });

        sortedEntries.forEach(entry => {
          const fechaStr = formatFechaHoraCoherente(entry.timeMs || entry.rawTimeVal);

          selectedLecturas.forEach(lTemplate => {
            const uKey = getLecturaUniqueKey(lTemplate);
            const r = entry.readings[uKey];
            if (r && r.valor !== undefined && r.valor !== null) {
              const sensorName = getSensorName(lTemplate) || (isEn ? "Integrated Sensor" : "Sensor Integrado");

              const { val: convertedVal, unit: targetUnit } = resolveExportValueAndUnit(r.valor, lTemplate, localUnitMap, metricasPresets);

              const row = worksheet.getRow(currentDataRow);
              const isEven = rowCounter % 2 === 0;
              const bgHex = isEven ? 'F8FAFC' : 'FFFFFF';

              row.getCell(1).value = rowCounter;
              row.getCell(2).value = fechaStr;
              row.getCell(3).value = sensorName;
              row.getCell(4).value = r.varName;
              row.getCell(5).value = convertedVal;
              row.getCell(6).value = targetUnit;

              for (let c = 1; c <= 6; c++) {
                const cell = row.getCell(c);
                cell.fill = { type: 'pattern', pattern: 'solid', fgColor: { argb: bgHex } };
                cell.border = {
                  top: { style: 'thin', color: { argb: 'CBD5E1' } },
                  bottom: { style: 'thin', color: { argb: 'CBD5E1' } },
                  left: { style: 'thin', color: { argb: 'CBD5E1' } },
                  right: { style: 'thin', color: { argb: 'CBD5E1' } }
                };
                cell.alignment = { vertical: 'middle', horizontal: c === 1 || c === 6 ? 'center' : (c === 5 ? 'right' : 'left') };
              }
              currentDataRow++;
              rowCounter++;
            }
          });
        });
      }

      if (rowCounter === 1) {
        setNoDataError(true);
        setIsExporting(false);
        return;
      }

      // Auto-ajustar ancho de columnas ÚNICAMENTE considerando celdas de la tabla de datos (fila 10 en adelante)
      worksheet.columns.forEach((column) => {
        let maxLen = 10;
        column.eachCell({ includeEmpty: true }, (cell) => {
          if (cell.row >= 10) {
            const valStr = cell.value !== null && cell.value !== undefined ? String(cell.value) : '';
            if (valStr.length > maxLen) {
              maxLen = Math.min(valStr.length, 32);
            }
          }
        });
        column.width = Math.max(maxLen + 4, 12);
      });

      const buffer = await workbook.xlsx.writeBuffer();
      const blob = new Blob([buffer], { type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const safeSlug = sanitizeSlug(nodo?.nombre);
      link.href = url;
      link.download = `telemetria_${safeSlug}_${fechaInicio}_al_${fechaFin}.xlsx`;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (document.body.contains(link)) document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 300);
      setIsExporting(false);
      onClose();
    } catch (err) {
      console.error("Error al exportar Excel (.xlsx):", err);
      setValidationError(isEn ? "An error occurred while generating Excel file." : "Ocurrió un error al generar el archivo de Excel (.xlsx).");
      setIsExporting(false);
    }
  };

  const handleDescargarCSV = async () => {
    setNoDataError(false);
    setValidationError('');

    const validLecturas = (nodo.lecturas || []).filter(l => !isStringMetric(l, metricasPresets));
    const targetLecturas = (!selectedSensorFilter || selectedSensorFilter === 'all')
      ? validLecturas
      : validLecturas.filter(l => getSensorName(l) === selectedSensorFilter);

    const selectedLecturas = targetLecturas.filter(l => Boolean(descargaMetrics[getLecturaUniqueKey(l)]));

    if (selectedLecturas.length === 0) {
      setValidationError(isEn ? "Please select at least one variable to download." : "Por favor, selecciona al menos una variable para descargar.");
      return;
    }

    if (fechaInicio > fechaFin) {
      setValidationError(isEn ? "Start date cannot be after end date." : "La fecha de inicio no puede ser posterior a la fecha de fin.");
      return;
    }

    // Validar rango máximo de 90 días
    const startDateMs = new Date(fechaInicio).getTime();
    const endDateMs = new Date(fechaFin).getTime();
    const diffDays = Math.ceil((endDateMs - startDateMs) / (1000 * 60 * 60 * 24));

    if (diffDays > 90) {
      setValidationError(isEn ? "Export period cannot exceed 90 days." : "El período de exportación no puede superar los 90 días como máximo.");
      return;
    }

    try {
      setIsExporting(true);

      if (isHistorico) {
        const queryParams = descargaRango === 'custom'
          ? `node_id=${nodo.id}&periodo=custom&start_date=${fechaInicio}&end_date=${fechaFin}&intervalo=${descargaIntervalo}`
          : `node_id=${nodo.id}&periodo=${descargaRango}&intervalo=${descargaIntervalo}`;

        const resPublic = await fetch(`${API_BASE_URL}/public/lecturas/historico?${queryParams}`);
        const responseData = await resPublic.json();
        const series = responseData.series || {};

        const getAgrupacionTexto = (invMinutes) => {
          const m = parseInt(invMinutes, 10);
          if (isNaN(m)) return invMinutes;
          const h = Math.round(m / 60);
          if (h === 1) return isEn ? '1 hour' : '1 hora';
          return isEn ? `${h} hours` : `${h} horas`;
        };

        const getPeriodoTexto = (code) => {
          if (code === '24h') return isEn ? 'Last 24 hours' : 'Últimas 24 horas';
          if (code === '7d') return isEn ? 'Last 7 days' : 'Últimos 7 días';
          if (code === '30d') return isEn ? 'Last 30 days' : 'Últimos 30 días';
          if (code === '90d') return isEn ? 'Last 90 days' : 'Últimos 90 días';
          if (code === 'hoy') return isEn ? 'Today' : 'Hoy';
          if (code === 'custom') return isEn ? `Custom (${fechaInicio} to ${fechaFin})` : `Personalizado (${fechaInicio} al ${fechaFin})`;
          return code;
        };

        let csvRows = [];
        csvRows.push([
          isEn ? "Node / Device" : "Nodo / Dispositivo",
          "Serial",
          isEn ? "Category" : "Categoría",
          isEn ? "Location" : "Ubicación",
          isEn ? "Sensor Name" : "Nombre del Sensor",
          isEn ? "MQTT Key" : "Clave MQTT",
          isEn ? "Variable" : "Variable",
          isEn ? "Unit" : "Unidad",
          isEn ? "Export Period" : "Período de Exportación",
          isEn ? "Grouping Interval" : "Intervalo de Agrupación",
          isEn ? "Interval Start Time" : "Hora Inicio Intervalo",
          isEn ? "Interval End Time" : "Hora Fin Intervalo",
          isEn ? "Average Value" : "Valor Promedio",
          isEn ? "Minimum" : "Mínimo",
          isEn ? "Maximum" : "Máximo"
        ]);

        const catName = nodo.categoria_nombre || nodo.categoria || '';
        const ubiName = getNodeLocationName(nodo);
        const periodoTexto = getPeriodoTexto(descargaRango);
        const agrupacionTexto = getAgrupacionTexto(descargaIntervalo);

        let hasAnyDataInExport = false;

        selectedLecturas.forEach(lTemplate => {
          const sensorName = getSensorName(lTemplate) || (isEn ? "Integrated Sensor" : "Sensor Integrado");
          const varName = isEn ? (lTemplate?.tipo_en || lTemplate?.nombre_en || lTemplate?.tipo || lTemplate?.data_type) : (lTemplate?.tipo_es || lTemplate?.tipo || lTemplate?.data_type);
          const rawKey = lTemplate.data_type || lTemplate.clave_mqtt || '';
          const mqttKeyDisplay = lTemplate.subtopic ? `${String(lTemplate.subtopic).trim().replace(/^\/+|\/+$/g, '')}/${rawKey}` : rawKey;

          const candidateKeys = getCandidateKeysForLectura(lTemplate);
          let points = [];
          for (const cKey of candidateKeys) {
            if (Array.isArray(series[cKey]) && series[cKey].length > 0) {
              points = series[cKey];
              break;
            }
          }
          if (points.length === 0 && lTemplate.data_type && Array.isArray(series[lTemplate.data_type])) {
            points = series[lTemplate.data_type];
          }

          points.forEach(pt => {
            if (pt.has_data === false || pt.valor === null || pt.valor === undefined) return;
            hasAnyDataInExport = true;

            const inicioStr = pt.inicio_intervalo || pt.label || pt.fecha;
            const finStr = pt.fin_intervalo || pt.label || pt.fecha;

            const { val: convertedVal, unit: targetUnit } = resolveExportValueAndUnit(pt.valor, lTemplate, localUnitMap, metricasPresets);
            const { val: convertedMin } = resolveExportValueAndUnit(pt.min, lTemplate, localUnitMap, metricasPresets);
            const { val: convertedMax } = resolveExportValueAndUnit(pt.max, lTemplate, localUnitMap, metricasPresets);

            csvRows.push([
              `"${nodo.nombre || ''}"`,
              `"${nodo.serial_number || ''}"`,
              `"${catName}"`,
              `"${ubiName}"`,
              `"${sensorName}"`,
              `"${mqttKeyDisplay}"`,
              `"${varName}"`,
              `"${targetUnit}"`,
              `"${periodoTexto}"`,
              `"${agrupacionTexto}"`,
              `"${inicioStr}"`,
              `"${finStr}"`,
              convertedVal !== undefined ? convertedVal : '--',
              convertedMin !== undefined ? convertedMin : '--',
              convertedMax !== undefined ? convertedMax : '--'
            ]);
          });
        });

        if (!hasAnyDataInExport || csvRows.length <= 1) {
          setNoDataError(true);
          setIsExporting(false);
          return;
        }

        const csvString = "\uFEFF" + csvRows.map(row => row.join(",")).join("\n");
        const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        const safeSlug = sanitizeSlug(nodo?.nombre);
        link.href = url;
        link.download = `historico_agrupado_${safeSlug}_${descargaRango}_${descargaIntervalo}m.csv`;
        link.rel = 'noopener';
        document.body.appendChild(link);
        link.click();
        setTimeout(() => {
          if (document.body.contains(link)) document.body.removeChild(link);
          URL.revokeObjectURL(url);
        }, 300);
        setIsExporting(false);
        onClose();
        return;
      }

      const timestampMap = new Map();

      // Consultar endpoint de lecturas filtrado por fechas, nsm_id, clave_mqtt y subtopico
      const promises = selectedLecturas.map(lTemplate => {
        const uKey = getLecturaUniqueKey(lTemplate);
        const nsmId = lTemplate.id || lTemplate.nsm_id;
        const clave = lTemplate.data_type || lTemplate.clave_mqtt || '';
        let url = `${API_BASE_URL}/lecturas?serial_number=${nodo.serial_number}&filter_mode=range&start_date=${fechaInicio}&end_date=${fechaFin}&interval=0`;
        if (nsmId) {
          url += `&node_sensor_metric_id=${nsmId}`;
        }
        if (clave) {
          url += `&clave_mqtt=${encodeURIComponent(clave)}`;
        }
        if (lTemplate.subtopic) {
          url += `&subtopic=${encodeURIComponent(lTemplate.subtopic)}`;
        }

        return fetch(url)
          .then(r => r.json())
          .then(data => ({ uKey, lTemplate, data: Array.isArray(data) ? data : [] }))
          .catch(() => ({ uKey, lTemplate, data: [] }));
      });

      const results = await Promise.all(promises);

      results.forEach(resItem => {
        const { uKey, lTemplate } = resItem;
        const varName = isEn ? (lTemplate?.tipo_en || lTemplate?.tipo || lTemplate?.data_type) : (lTemplate?.tipo_es || lTemplate?.tipo || lTemplate?.data_type);
        const unidad = lTemplate?.unidad || '';

        resItem.data.forEach(item => {
          const rawTimeVal = item.fecha || item.created_at || item.dateTime || item.label;
          const parsedDate = parseToValidDate(rawTimeVal);
          const pktTimeMs = parsedDate ? parsedDate.getTime() : 0;
          const timeKey = item.fecha || (parsedDate ? parsedDate.toISOString() : rawTimeVal);

          if (!timestampMap.has(timeKey)) {
            timestampMap.set(timeKey, { timeKey, rawTimeVal, timeMs: pktTimeMs, readings: {} });
          }

          const entry = timestampMap.get(timeKey);
          if (!entry.readings[uKey]) {
            entry.readings[uKey] = {
              sum: parseFloat(item.valor) || 0,
              count: 1,
              valor: parseFloat(item.valor) || 0,
              unidad,
              varName,
              lTemplate
            };
          } else {
            const r = entry.readings[uKey];
            r.sum += parseFloat(item.valor) || 0;
            r.count += 1;
            r.valor = Math.round((r.sum / r.count) * 100) / 100;
          }
        });
      });

      if (timestampMap.size === 0) {
        setNoDataError(true);
        setIsExporting(false);
        return;
      }

      let csvRows = [];
      csvRows.push([
        isEn ? "Node / Device" : "Nodo / Dispositivo",
        "Serial",
        isEn ? "Category" : "Categoría",
        isEn ? "Location" : "Ubicación",
        isEn ? "Latitude" : "Latitud",
        isEn ? "Longitude" : "Longitud",
        isEn ? "Sensor Name" : "Nombre del Sensor",
        isEn ? "MQTT Key" : "Clave MQTT",
        isEn ? "Variable" : "Variable",
        isEn ? "Registered Value" : "Valor Registrado",
        isEn ? "Unit" : "Unidad",
        isEn ? "Date & Time" : "Fecha y Hora"
      ]);

      const sortedEntries = Array.from(timestampMap.values()).sort((a, b) => {
        const timeA = a.timeMs || (parseToValidDate(a.rawTimeVal)?.getTime() || 0);
        const timeB = b.timeMs || (parseToValidDate(b.rawTimeVal)?.getTime() || 0);
        return timeA - timeB;
      });

      const catName = nodo.categoria_nombre || nodo.categoria || '';
      const ubiName = getNodeLocationName(nodo);
      const latVal = nodo.latitud || nodo.lat || nodo.latitude || '';
      const lngVal = nodo.longitud || nodo.lng || nodo.longitude || '';

      sortedEntries.forEach(entry => {
        const fechaStr = formatFechaHoraCoherente(entry.timeMs || entry.rawTimeVal);

        selectedLecturas.forEach(lTemplate => {
          const uKey = getLecturaUniqueKey(lTemplate);
          const r = entry.readings[uKey];
          if (r && r.valor !== undefined && r.valor !== null) {
            const sensorName = getSensorName(lTemplate) || (isEn ? "Integrated Sensor" : "Sensor Integrado");
            const rawKey = lTemplate.data_type || lTemplate.clave_mqtt || '';
            const mqttKeyDisplay = lTemplate.subtopic ? `${String(lTemplate.subtopic).trim().replace(/^\/+|\/+$/g, '')}/${rawKey}` : rawKey;

            const { val: convertedVal, unit: targetUnit } = resolveExportValueAndUnit(r.valor, lTemplate, localUnitMap, metricasPresets);

            csvRows.push([
              `"${nodo.nombre || ''}"`,
              `"${nodo.serial_number || ''}"`,
              `"${catName}"`,
              `"${ubiName}"`,
              `"${latVal}"`,
              `"${lngVal}"`,
              `"${sensorName}"`,
              `"${mqttKeyDisplay}"`,
              `"${r.varName}"`,
              convertedVal,
              `"${targetUnit}"`,
              `"${fechaStr}"`
            ]);
          }
        });
      });

      if (csvRows.length <= 1) {
        setNoDataError(true);
        setIsExporting(false);
        return;
      }

      const csvString = "\uFEFF" + csvRows.map(row => row.join(",")).join("\n");
      const blob = new Blob([csvString], { type: 'text/csv;charset=utf-8;' });
      const url = URL.createObjectURL(blob);
      const link = document.createElement("a");
      const safeSlug = sanitizeSlug(nodo?.nombre);
      link.href = url;
      link.download = `telemetria_${safeSlug}_${fechaInicio}_al_${fechaFin}.csv`;
      link.rel = 'noopener';
      document.body.appendChild(link);
      link.click();
      setTimeout(() => {
        if (document.body.contains(link)) document.body.removeChild(link);
        URL.revokeObjectURL(url);
      }, 300);
      setIsExporting(false);
      onClose();
    } catch (err) {
      console.error("Error al exportar CSV:", err);
      setValidationError(isEn ? "An error occurred while processing CSV download." : "Ocurrió un error al procesar la descarga del archivo CSV.");
      setIsExporting(false);
    }
  };

  return (
    <div className="modal-descarga-overlay" onClick={isExporting ? undefined : onClose} style={{ zIndex: 100050 }}>
      <div className="modal-descarga-card export-modal-redesign" onClick={(e) => e.stopPropagation()}>
        {isExporting && (
          <div className="export-loading-overlay" role="status" aria-live="polite">
            <svg
              className="export-loading-spinner-svg"
              viewBox="0 0 50 50"
              width="48"
              height="48"
              fill="none"
            >
              <circle
                cx="25"
                cy="25"
                r="20"
                stroke="#e2e8f0"
                strokeWidth="5"
              />
              <path
                d="M25 5 A20 20 0 0 1 45 25"
                stroke="#b91c1c"
                strokeWidth="5"
                strokeLinecap="square"
              />
            </svg>
            <div>
              <p className="export-loading-title">
                {isEn ? 'Downloading...' : 'Descargando...'}
              </p>
              <p className="export-loading-subtitle">
                {isEn ? 'Preparing your file, please wait a moment.' : 'Preparando tu archivo, espera un momento.'}
              </p>
            </div>
          </div>
        )}
        <div className="export-modal-inner-scroll">

          {/* Cabecera del Modal */}
          <div className="export-modal-header">
            <div className="export-modal-title-group">
              <div className="export-modal-icon-badge">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="22" height="22">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"></path>
                  <polyline points="14 2 14 8 20 8"></polyline>
                  <line x1="12" y1="18" x2="12" y2="12"></line>
                  <polyline points="9 15 12 18 15 15"></polyline>
                </svg>
              </div>
              <div>
                <h3 className="modal-descarga-title">{isEn ? 'Export Telemetry Data' : 'Exportar Datos de Telemetría'}</h3>
                <p className="modal-descarga-subtitle" style={{ margin: 0 }}>
                  {isEn ? 'Generate and download a CSV report of historical readings.' : 'Genera y descarga un reporte CSV de lecturas históricas.'}
                </p>
              </div>
            </div>
            <button
              type="button"
              className="export-modal-close-btn"
              onClick={onClose}
              disabled={isExporting}
            >
              &times;
            </button>
          </div>

          {/* 1. Nombre del Dispositivo / Nodo */}
          <div className="export-device-info-banner" style={{ marginBottom: '1.25rem' }}>
            <div className="export-device-info-left">
              <span className="export-device-label">{isEn ? 'NODE DEVICE' : 'Dispositivo Nodo'}</span>
              <span className="export-device-name" style={{ fontSize: '1.1rem', fontWeight: 800 }}>{nodo.nombre}</span>
            </div>
          </div>

          {/* 2. Variables de ese Nodo */}
          <div className="modal-section-group" style={{ marginBottom: '1.25rem' }}>
            {/* Clasificación por Sensores dentro del Modal */}
            {availableSensors.length > 0 && (
              <div className="modal-sensor-classification-bar" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '0.85rem', width: '100%', overflowX: 'auto', paddingBottom: '4px', scrollbarWidth: 'thin' }}>
                <div style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.75rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', flexShrink: 0, whiteSpace: 'nowrap' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="#b91c1c" strokeWidth="2.2" width="13" height="13">
                    <circle cx="12" cy="12" r="9" />
                    <path d="M12 8v8M8 12h8" />
                  </svg>
                  <span className="sensor-classify-text">{isEn ? 'Filter by Sensor:' : 'Clasificar por Sensores:'}</span>
                </div>
                <div className="modal-sensor-filter-scroll" style={{ display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', flexWrap: 'nowrap', minWidth: 0, scrollbarWidth: 'thin' }}>
                  {availableSensors.length > 1 && (
                    <button
                      type="button"
                      onClick={() => setSelectedSensorFilter('all')}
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
                        flexShrink: 0
                      }}
                    >
                      {isEn ? 'All' : 'Todos'}
                    </button>
                  )}
                  {availableSensors.map(s => (
                    <button
                      key={s.sensorName}
                      type="button"
                      onClick={() => setSelectedSensorFilter(s.sensorName)}
                      className={`sensor-filter-btn ${selectedSensorFilter === s.sensorName ? 'active' : ''}`}
                      style={{
                        padding: '4px 12px',
                        borderRadius: '20px',
                        border: selectedSensorFilter === s.sensorName ? '1.5px solid #b91c1c' : '1.5px solid #cbd5e1',
                        background: selectedSensorFilter === s.sensorName ? '#b91c1c' : '#ffffff',
                        color: selectedSensorFilter === s.sensorName ? '#ffffff' : '#475569',
                        fontSize: '0.78rem',
                        fontWeight: selectedSensorFilter === s.sensorName ? 800 : 600,
                        cursor: 'pointer',
                        whiteSpace: 'nowrap',
                        flexShrink: 0
                      }}
                    >
                      {s.sensorName}
                    </button>
                  ))}
                </div>
              </div>
            )}

            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '0.65rem' }}>
              <span className="modal-section-label" style={{ margin: 0 }}>{isEn ? 'Variables to Include (Select those you wish):' : 'Variables a Incluir (Selecciona las que desees):'}</span>
              <div style={{ display: 'flex', gap: '10px' }}>
                <button
                  type="button"
                  className="export-quick-select-btn"
                  onClick={handleSelectAllInView}
                >
                  {isEn ? 'Select all' : 'Seleccionar todas'}
                </button>
                <span style={{ color: '#cbd5e1' }}>|</span>
                <button
                  type="button"
                  className="export-quick-select-btn"
                  onClick={handleDeselectAllInView}
                >
                  {isEn ? 'Deselect all' : 'Desmarcar todas'}
                </button>
              </div>
            </div>

            <div className="export-variables-grid">
              {filteredLecturasForModal && filteredLecturasForModal.map((l, index) => {
                const uKey = getLecturaUniqueKey(l);
                const isChecked = !!descargaMetrics[uKey];
                const theme = getTheme(l.data_type, l.icono);
                const symbolUrl = getSymbolUrl(l.symbol_image || l.icono);
                const sensorName = getSensorName(l);
                const subtopicLabel = l.subtopic ? String(l.subtopic).trim().replace(/^\/+|\/+$/g, '') : '';
                const cardTooltip = (selectedSensorFilter === 'all' && sensorName)
                  ? `Sensor: ${sensorName}${subtopicLabel ? ` (${subtopicLabel})` : ''}`
                  : (subtopicLabel ? `Subtópico: ${subtopicLabel}` : undefined);

                return (
                  <label
                    key={uKey || index}
                    title={cardTooltip}
                    className="export-variable-card-option"
                    style={{
                      borderColor: isChecked ? theme.hex : '#e2e8f0',
                      backgroundColor: isChecked ? theme.bg : '#ffffff'
                    }}
                  >
                    <input
                      type="checkbox"
                      checked={isChecked}
                      onChange={() => handleCheckboxChange(uKey)}
                      className="export-variable-checkbox-hidden"
                    />
                    <div className="export-variable-card-content">
                      <span className="export-var-icon-badge" style={{ color: theme.hex, background: isChecked ? 'rgba(255,255,255,0.7)' : theme.bg }}>
                        {symbolUrl ? (
                          <img
                            src={symbolUrl}
                            alt={l.tipo || ''}
                            style={{ width: '15px', height: '15px', objectFit: 'contain' }}
                            onError={(e) => {
                              e.target.style.display = 'none';
                              if (e.target.nextSibling) e.target.nextSibling.style.display = 'inline-block';
                            }}
                          />
                        ) : null}
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="currentColor"
                          strokeWidth="2.5"
                          width="14"
                          height="14"
                          style={{ display: symbolUrl ? 'none' : 'inline-block' }}
                        >
                          {theme.icon}
                        </svg>
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0, flex: 1 }}>
                        <span className="export-var-title">{l.tipo || l.data_type}</span>
                        {(availableSensors.length > 1 || subtopicLabel) && (
                          <span
                            style={{
                              fontSize: '0.68rem',
                              color: isChecked ? theme.hex : '#64748b',
                              fontWeight: 600,
                              background: isChecked ? 'rgba(255,255,255,0.85)' : '#f1f5f9',
                              padding: '1px 6px',
                              borderRadius: '4px',
                              maxWidth: '100%',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                              whiteSpace: 'nowrap',
                              marginTop: '2px',
                              display: 'inline-block'
                            }}
                            title={sensorName || subtopicLabel}
                          >
                            {sensorName || subtopicLabel}
                          </span>
                        )}
                      </div>
                      <span className="export-var-unit" onClick={(e) => e.stopPropagation()}>
                        <UnitSwitcherBadge
                          metricItem={l}
                          selectedUnitMap={localUnitMap}
                          setSelectedUnitMap={(updater) => {
                            setLocalUnitMap(updater);
                            if (setSelectedUnitMap) {
                              setSelectedUnitMap(updater);
                            }
                          }}
                          presets={metricasPresets}
                          isEn={isEn}
                          withParentheses={false}
                          unitColor="#64748b"
                        />
                      </span>
                    </div>
                    <div
                      className="export-custom-checkbox-indicator"
                      style={{
                        background: isChecked ? theme.hex : 'transparent',
                        borderColor: isChecked ? theme.hex : '#cbd5e1'
                      }}
                    >
                      {isChecked && (
                        <svg viewBox="0 0 24 24" fill="none" stroke="#ffffff" strokeWidth="3.5" width="11" height="11">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </div>
                  </label>
                );
              })}
            </div>
          </div>

          {/* 3. Período de Exportación */}
          <div className="modal-section-group" style={{ marginBottom: '1.25rem' }}>
            <span className="modal-section-label">{isEn ? 'Export Period (Max 90 days):' : 'Período de Exportación (Máx. 90 días):'}</span>
            <div className="modal-range-pills" style={{ marginBottom: '0.85rem', flexWrap: 'wrap' }}>
              {[
                { id: 'hoy', label: isEn ? 'Today' : 'Hoy' },
                { id: '24h', label: isEn ? 'Last 24 Hours' : 'Últimas 24 Horas' },
                { id: '7d', label: isEn ? 'Last 7 Days' : 'Últimos 7 Días' },
                { id: '30d', label: isEn ? 'Last 30 Days' : 'Últimos 30 Días' },
                { id: '90d', label: isEn ? 'Last 90 Days (Max)' : 'Últimos 90 Días (Máx.)' }
              ].map(item => (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleRangoChange(item.id)}
                  className={`modal-range-pill ${descargaRango === item.id ? 'active' : ''}`}
                >
                  {item.label}
                </button>
              ))}
            </div>

            {/* Selector de Rango Personalizado con Inputs de Fecha (De X día a X día, máx 90 días) */}
            <div style={{
              backgroundColor: '#f8fafc',
              border: '1.5px solid #e2e8f0',
              borderRadius: '8px',
              padding: '12px 16px',
              marginTop: '0.75rem'
            }}>
              <div style={{ fontSize: '0.78rem', fontWeight: 800, color: '#334155', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span style={{ display: 'flex', alignItems: 'center' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="#b91c1c" strokeWidth="2.2" width="16" height="16">
                    <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                    <line x1="16" y1="2" x2="16" y2="6"></line>
                    <line x1="8" y1="2" x2="8" y2="6"></line>
                    <line x1="3" y1="10" x2="21" y2="10"></line>
                  </svg>
                </span>
                <span>{isEn ? 'Custom Date Range (Max. 90 days):' : 'Rango de Fechas Personalizado (Máx. 90 días):'}</span>
              </div>
              <div className="modal-custom-date-row" style={{ display: 'flex', gap: '12px', alignItems: 'center', flexWrap: 'wrap', width: '100%' }}>
                <div className="modal-date-col" style={{ flex: '1 1 140px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '0.73rem', fontWeight: 700, color: '#64748b' }}>
                    {isEn ? 'Start Date' : 'Fecha Inicio'}
                  </label>
                  <input
                    type="date"
                    value={fechaInicio}
                    max={fechaFin && fechaFin < todayStr ? fechaFin : todayStr}
                    onChange={handleFechaInicioChange}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1.5px solid #cbd5e1',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      color: '#0f172a',
                      backgroundColor: '#ffffff',
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
                <span className="modal-date-arrow" style={{ color: '#94a3b8', fontWeight: 800, marginTop: '18px', flexShrink: 0 }}>➔</span>
                <div className="modal-date-col" style={{ flex: '1 1 140px', minWidth: 0, display: 'flex', flexDirection: 'column', gap: '4px' }}>
                  <label style={{ fontSize: '0.73rem', fontWeight: 700, color: '#64748b' }}>
                    {isEn ? 'End Date' : 'Fecha Fin'}
                  </label>
                  <input
                    type="date"
                    value={fechaFin}
                    min={fechaInicio}
                    max={todayStr}
                    onChange={handleFechaFinChange}
                    style={{
                      padding: '8px 12px',
                      borderRadius: '6px',
                      border: '1.5px solid #cbd5e1',
                      fontSize: '0.85rem',
                      fontWeight: 700,
                      color: '#0f172a',
                      backgroundColor: '#ffffff',
                      outline: 'none',
                      width: '100%',
                      boxSizing: 'border-box'
                    }}
                  />
                </div>
              </div>
            </div>

            {/* Selector de Intervalo de Agrupación (Solo para exportaciones de histórico agrupado) */}
            {isHistorico && (
              <div style={{ marginTop: '0.85rem' }}>
                <span className="modal-section-label" style={{ marginBottom: '0.4rem', display: 'block' }}>
                  {isEn ? 'Grouping Interval (1 to 24 hours):' : 'Intervalo de Agrupación (1 a 24 horas):'}
                </span>
                <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                  <input
                    type="number"
                    min="1"
                    max="24"
                    step="1"
                    inputMode="numeric"
                    pattern="[0-9]*"
                    value={descargaHorasIntervalo}
                    onKeyDown={(e) => {
                      if (['-', '+', 'e', 'E', '.', ','].includes(e.key)) {
                        e.preventDefault();
                      }
                    }}
                    onChange={(e) => {
                      const cleanStr = e.target.value.replace(/[^0-9]/g, '');
                      if (cleanStr === '') {
                        setDescargaHorasIntervalo('');
                        return;
                      }
                      const raw = parseInt(cleanStr, 10);
                      const val = isNaN(raw) ? 1 : Math.min(24, Math.max(1, raw));
                      setDescargaHorasIntervalo(val);
                      setDescargaIntervalo(String(val * 60));
                      setNoDataError(false);
                      setValidationError('');
                    }}
                    onBlur={() => {
                      if (!descargaHorasIntervalo || descargaHorasIntervalo < 1) {
                        setDescargaHorasIntervalo(1);
                        setDescargaIntervalo('60');
                      }
                    }}
                    style={{
                      width: '90px',
                      padding: '7px 12px',
                      fontSize: '0.92rem',
                      fontWeight: 800,
                      color: '#0f172a',
                      backgroundColor: '#ffffff',
                      border: '1.5px solid #cbd5e1',
                      borderRadius: '6px',
                      outline: 'none',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                    }}
                  />
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: '#475569' }}>
                    {descargaHorasIntervalo === 1 ? (isEn ? 'hour' : 'hora') : (isEn ? 'hours' : 'horas')}
                  </span>
                </div>
              </div>
            )}
          </div>


          {/* Mensaje de Error en Rojo si NO hay datos en el histórico */}
          {noDataError && (
            <div style={{
              background: '#fef2f2',
              border: '1px solid #fca5a5',
              color: '#dc2626',
              padding: '12px 16px',
              borderRadius: 0,
              fontSize: '0.85rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '10px',
              marginBottom: '1.25rem'
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="20" height="20" style={{ flexShrink: 0 }}>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{isEn ? 'No historical data found for the selected period.' : 'No hay datos en el histórico.'}</span>
            </div>
          )}

          {/* Mensaje de Validación Básica */}
          {validationError && (
            <div style={{
              background: '#fffbe3',
              border: '1px solid #fde047',
              color: '#854d0e',
              padding: '10px 14px',
              borderRadius: 0,
              fontSize: '0.82rem',
              fontWeight: 700,
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              marginBottom: '1.25rem'
            }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="8" x2="12" y2="12" />
                <line x1="12" y1="16" x2="12.01" y2="16" />
              </svg>
              <span>{validationError}</span>
            </div>
          )}

          {/* Info Box */}
          <div className="export-modal-info-box">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
              <circle cx="12" cy="12" r="10" />
              <line x1="12" y1="16" x2="12" y2="12" />
              <line x1="12" y1="8" x2="12.01" y2="8" />
            </svg>
            <span>{isEn ? 'UTF-8 encoding compatible with Microsoft Excel, Python, and MATLAB. Maximum 90 days.' : 'Codificación UTF-8 compatible con Microsoft Excel, Python y MATLAB. Máximo 90 días.'}</span>
          </div>

          {/* Acciones: 3 Botones en una misma fila, cuadrados sin bordes redondeados */}
          <div className="modal-action-buttons-row" style={{ marginTop: '1.5rem', display: 'flex', alignItems: 'center', justifyContent: 'flex-end', gap: '8px', flexWrap: 'nowrap' }}>
            <button
              type="button"
              onClick={onClose}
              disabled={isExporting}
              className="modal-btn-cancel export-btn-cancel-square"
            >
              {isEn ? 'Cancel' : 'Cancelar'}
            </button>

            <button
              type="button"
              onClick={() => handleExportData('csv')}
              disabled={isExporting}
              className="export-btn-csv-square"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" width="15" height="15" style={{ flexShrink: 0 }}>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>{isExporting ? 'CSV...' : 'CSV'}</span>
            </button>

            <button
              type="button"
              onClick={() => handleExportData('xlsx')}
              disabled={isExporting}
              className="export-btn-xlsx-square"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" width="15" height="15" style={{ flexShrink: 0 }}>
                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                <polyline points="7 10 12 15 17 10" />
                <line x1="12" y1="15" x2="12" y2="3" />
              </svg>
              <span>{isExporting ? 'XLSX...' : 'XLSX'}</span>
            </button>
          </div>

        </div>
      </div>
    </div>
  );
}
