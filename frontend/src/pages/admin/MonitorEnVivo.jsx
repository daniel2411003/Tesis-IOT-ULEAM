import { API_BASE_URL, fetchWithAuth, fetchDeduplicated } from '../../config/api';
import { echo } from '../../config/echo';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { createPortal } from 'react-dom';
import { useLanguage } from '../../context/LanguageContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import '../../styles/pages/admin/MonitorEnVivo.css';
import ModalExportarCSV from '../../components/ModalExportarCSV';
import { formatDecimalValue, resolveConvertedValueAndUnit, UnitSwitcherBadge, directConvert, getStorageBaseUnit, getMetricFamilyKey, normalizeSourceUnit } from '../../utils/unitConverter';
import {
  AreaChart, Area, LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, Brush, LabelList
} from 'recharts';

const parseDateVal = (val) => {
  if (!val) return null;
  if (val instanceof Date) return isNaN(val.getTime()) ? null : val;
  if (typeof val === 'number') {
    const d = new Date(val > 1e11 ? val : val * 1000);
    return isNaN(d.getTime()) ? null : d;
  }
  if (typeof val === 'string') {
    let str = val.trim().replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();
    if (!str) return null;
    const matchYMD = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[T\s,]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
    const matchDMY = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})[T\s,]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
    if (matchYMD) {
      return new Date(parseInt(matchYMD[1], 10), parseInt(matchYMD[2], 10) - 1, parseInt(matchYMD[3], 10), parseInt(matchYMD[4], 10), parseInt(matchYMD[5], 10), matchYMD[6] ? parseInt(matchYMD[6], 10) : 0);
    } else if (matchDMY) {
      return new Date(parseInt(matchDMY[3], 10), parseInt(matchDMY[2], 10) - 1, parseInt(matchDMY[1], 10), parseInt(matchDMY[4], 10), parseInt(matchDMY[5], 10), matchDMY[6] ? parseInt(matchDMY[6], 10) : 0);
    }
    const d = new Date(str);
    return isNaN(d.getTime()) ? null : d;
  }
  return null;
};

const getItemTimestampMs = (item) => {
  if (!item) return 0;
  if (item.dateTime) {
    const d = parseDateVal(item.dateTime);
    if (d && !isNaN(d.getTime())) return d.getTime();
  }
  if (item.fullDateTime) {
    const d = parseDateVal(item.fullDateTime);
    if (d && !isNaN(d.getTime())) return d.getTime();
  }
  if (item.created_at) {
    const d = parseDateVal(item.created_at);
    if (d && !isNaN(d.getTime())) return d.getTime();
  }
  if (item.timestamp) {
    const ts = Number(item.timestamp);
    if (!isNaN(ts) && ts > 0) {
      return ts > 1e11 ? ts : ts * 1000;
    }
  }
  return 0;
};

const formatTimeSeconds = (val) => {
  const d = parseDateVal(val) || new Date();
  return d.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });
};

const formatDateTimeFull = (val) => {
  const d = parseDateVal(val) || new Date();
  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();

  const timeStr = d.toLocaleTimeString('es-ES', {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hour12: false
  });

  return `${day}/${month}/${year} ${timeStr}`;
};

const formatImageUrl = (url) => {
  const backendHost = API_BASE_URL.replace(/\/api\/?$/, '');
  const cleanUrl = url || '/symbols/default.webp';
  if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://') || cleanUrl.startsWith('data:')) return cleanUrl;
  const cleanPath = cleanUrl.startsWith('/') ? cleanUrl : `/${cleanUrl}`;
  const relativePath = cleanPath.startsWith('/storage/') ? cleanPath.replace('/storage', '') : cleanPath;
  return `${backendHost}${relativePath}`;
};

const getTimeAndDate = (item) => {
  if (!item) return { time: '--:--', date: '' };
  let full = item.fullDateTime || item.dateTime || '';
  if (full.includes(' ')) {
    const parts = full.trim().split(/\s+/);
    const datePart = parts[0];
    let timePart = parts.slice(1).join(' ').replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();
    if (datePart && timePart) {
      const d = parseDateVal(`${datePart} ${timePart}`);
      timePart = d.toLocaleTimeString('es-ES', { hour: '2-digit', minute: '2-digit', second: '2-digit', hour12: false });
    }
    return { time: timePart, date: datePart };
  }
  const formatted = formatDateTimeFull(item.shortTime || item.created_at || item.timestamp);
  const parts = formatted.split(' ');
  return { time: parts[1] || '--:--', date: parts[0] || '' };
};

const SensorMarqueeBadge = ({ name, isSubbadge = false, extraStyle = {}, isEn = false }) => {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [scrollDist, setScrollDist] = useState(0);

  useEffect(() => {
    const checkOverflow = () => {
      if (containerRef.current && textRef.current) {
        const textW = Math.ceil(textRef.current.getBoundingClientRect().width || textRef.current.scrollWidth);
        const containerW = Math.floor(containerRef.current.getBoundingClientRect().width || containerRef.current.clientWidth);
        const hasOverflow = textW > containerW + 1;
        setIsOverflowing(hasOverflow);
        if (hasOverflow) {
          setScrollDist(textW - containerW + 3);
        } else {
          setScrollDist(0);
        }
      }
    };

    checkOverflow();
    const timer1 = setTimeout(checkOverflow, 60);
    const timer2 = setTimeout(checkOverflow, 250);
    const timer3 = setTimeout(checkOverflow, 600);
    window.addEventListener('resize', checkOverflow);
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      window.removeEventListener('resize', checkOverflow);
    };
  }, [name]);

  const tooltipText = isEn ? `Sensor Name: ${name}` : `Nombre del Sensor: ${name}`;
  const inlineStyle = isOverflowing ? { '--scroll-dist': `-${scrollDist}px` } : {};

  if (isSubbadge) {
    return (
      <div className="chip-sensor-subbadge" style={extraStyle} title={tooltipText}>
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="11" height="11" style={{ flexShrink: 0 }}>
          <rect x="6" y="6" width="12" height="12" rx="2" />
          <line x1="9" y1="1" x2="9" y2="6" /><line x1="15" y1="1" x2="15" y2="6" />
          <line x1="9" y1="18" x2="9" y2="23" /><line x1="15" y1="18" x2="15" y2="23" />
          <line x1="1" y1="9" x2="6" y2="9" /><line x1="1" y1="15" x2="6" y2="15" />
          <line x1="18" y1="9" x2="23" y2="9" /><line x1="18" y1="15" x2="23" y2="15" />
        </svg>
        <div className="chip-sensor-marquee" ref={containerRef}>
          <span ref={textRef} className={isOverflowing ? 'is-overflowing' : ''} style={inlineStyle}>
            {name}
          </span>
        </div>
      </div>
    );
  }

  return (
    <span className="kpi-sensor-badge" title={tooltipText}>
      <svg className="kpi-sensor-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="12" height="12">
        <rect x="6" y="6" width="12" height="12" rx="2" />
        <line x1="9" y1="1" x2="9" y2="6" /><line x1="15" y1="1" x2="15" y2="6" />
        <line x1="9" y1="18" x2="9" y2="23" /><line x1="15" y1="18" x2="15" y2="23" />
        <line x1="1" y1="9" x2="6" y2="9" /><line x1="1" y1="15" x2="6" y2="15" />
        <line x1="18" y1="9" x2="23" y2="9" /><line x1="18" y1="15" x2="23" y2="15" />
      </svg>
      <div className="kpi-sensor-marquee" ref={containerRef}>
        <span ref={textRef} className={isOverflowing ? 'is-overflowing' : ''} style={inlineStyle}>
          {name}
        </span>
      </div>
    </span>
  );
};

const MetricTitleMarquee = ({ title }) => {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [scrollDist, setScrollDist] = useState(0);

  useEffect(() => {
    const checkOverflow = () => {
      if (containerRef.current && textRef.current) {
        const textW = Math.ceil(textRef.current.getBoundingClientRect().width || textRef.current.scrollWidth);
        const containerW = Math.floor(containerRef.current.getBoundingClientRect().width || containerRef.current.clientWidth);
        const hasOverflow = textW > containerW + 1;
        setIsOverflowing(hasOverflow);
        if (hasOverflow) {
          setScrollDist(textW - containerW + 3);
        } else {
          setScrollDist(0);
        }
      }
    };

    checkOverflow();
    const timer1 = setTimeout(checkOverflow, 60);
    const timer2 = setTimeout(checkOverflow, 250);
    const timer3 = setTimeout(checkOverflow, 600);
    window.addEventListener('resize', checkOverflow);
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
      clearTimeout(timer3);
      window.removeEventListener('resize', checkOverflow);
    };
  }, [title]);

  const inlineStyle = isOverflowing ? { '--scroll-dist': `-${scrollDist}px` } : {};

  return (
    <div className="kpi-title-marquee-container" ref={containerRef} title={title}>
      <strong ref={textRef} className={isOverflowing ? 'is-overflowing' : ''} style={inlineStyle}>
        {title}
      </strong>
    </div>
  );
};

const SensorMenuNameScroll = ({ name }) => {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [scrollDist, setScrollDist] = useState(0);

  useEffect(() => {
    const checkOverflow = () => {
      if (containerRef.current && textRef.current) {
        const textW = Math.ceil(textRef.current.getBoundingClientRect().width || textRef.current.scrollWidth);
        const containerW = Math.floor(containerRef.current.getBoundingClientRect().width || containerRef.current.clientWidth);
        const hasOverflow = textW > containerW + 1;
        setIsOverflowing(hasOverflow);
        if (hasOverflow) {
          setScrollDist(textW - containerW + 3);
        } else {
          setScrollDist(0);
        }
      }
    };
    checkOverflow();
    const timer = setTimeout(checkOverflow, 150);
    return () => clearTimeout(timer);
  }, [name]);

  const inlineStyle = isOverflowing ? { '--scroll-dist': `-${scrollDist}px` } : {};

  return (
    <div className="chip-sensor-marquee" ref={containerRef} style={{ width: '100%', minWidth: 0 }}>
      <span ref={textRef} className={isOverflowing ? 'is-overflowing' : ''} style={inlineStyle}>
        {name}
      </span>
    </div>
  );
};

export default function MonitorEnVivo() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { language } = useLanguage();
  const isEn = language === 'en';

  usePageTitle({ es: 'Monitor en Vivo', en: 'Live Monitor' }, 'Admin · IoT ULEAM');
  const [selectedUnitMap, setSelectedUnitMap] = useState({});
  const [metricasPresets, setMetricasPresets] = useState([]);

  useEffect(() => {
    fetchWithAuth(`${API_BASE_URL}/metricas-presets`)
      .then(res => res.json())
      .then(data => { if (Array.isArray(data)) setMetricasPresets(data); })
      .catch(() => {});
  }, []);

  const [nodos, setNodos] = useState([]);
  const [nodoActivo, setNodoActivo] = useState(null);
  const [isLoadingNodos, setIsLoadingNodos] = useState(true);

  const [liveSensorData, setLiveSensorData] = useState({});
  const [liveStreamHistory, setLiveStreamHistory] = useState([]);
  const [lastLiveWebSocketTs, setLastLiveWebSocketTs] = useState(0);
  const [previousData, setPreviousData] = useState({});
  const lastLoggedTimeRef = useRef('');
  const [history, setHistory] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(true);
  const [isLoadingNodeDetails, setIsLoadingNodeDetails] = useState(false);
  const [logs, setLogs] = useState([]);
  const [chartWindow, setChartWindow] = useState('15'); // minutes
  const [showWindowDropdown, setShowWindowDropdown] = useState(false);
  const windowDropdownRef = useRef(null);
  const chipsContainerRef = useRef(null);
  const chartScrollContainerRef = useRef(null);
  const [visibleRows, setVisibleRows] = useState(5);
  const [activeVariables, setActiveVariables] = useState({});
  const [selectedSensorFilter, setSelectedSensorFilter] = useState('ALL');
  const [isSensorFilterMenuOpen, setIsSensorFilterMenuOpen] = useState(false);
  const sensorFilterMenuRef = useRef(null);
  const [showLastReadingOffline, setShowLastReadingOffline] = useState(false);
  const [chartVisualType, setChartVisualType] = useState('area'); // 'area' | 'bar' | 'line'
  const [selectMode, setSelectMode] = useState('single'); // 'single' | 'by_unit' | 'several'
  const isByUnitMode = selectMode === 'by_unit';
  const isSeveralMode = selectMode === 'several';
  const [focusedVarIndex, setFocusedVarIndex] = useState(0);
  const [showExportModal, setShowExportModal] = useState(false);
  const [maxReadingsToShow, setMaxReadingsToShow] = useState(13);
  const [chartPage, setChartPage] = useState(0);
  const [isChartFullscreen, setIsChartFullscreen] = useState(false);
  const [showChartValues, setShowChartValues] = useState(false);

  // Estados para el Selector de Métricas Flotante Móvil (FAB)
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [showFullNames, setShowFullNames] = useState(false);
  const [showFab, setShowFab] = useState(false);
  const [fabPos, setFabPos] = useState(null);

  const isDraggingFabRef = useRef(false);
  const dragStartRef = useRef({ startX: 0, startY: 0, initialFabX: 0, initialFabY: 0 });
  const fabPosRef = useRef(fabPos);
  fabPosRef.current = fabPos;

  // Visibilidad del FAB basada en scroll
  useEffect(() => {
    const handleScroll = () => {
      const scrollY = window.scrollY || window.pageYOffset || document.documentElement.scrollTop || 0;
      if (scrollY > 220) {
        setShowFab(true);
      } else {
        setShowFab(false);
        setIsFabOpen(false);
      }
    };

    window.addEventListener('scroll', handleScroll, { passive: true });
    handleScroll();
    return () => window.removeEventListener('scroll', handleScroll);
  }, []);

  const isTopHalf = useMemo(() => {
    if (!fabPos) return false;
    return fabPos.y < (typeof window !== 'undefined' ? window.innerHeight / 2 : 400);
  }, [fabPos]);

  const isLeftHalf = useMemo(() => {
    if (!fabPos) return false;
    return fabPos.x < (typeof window !== 'undefined' ? window.innerWidth / 2 : 200);
  }, [fabPos]);

  const handleFabPointerDown = (e) => {
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;

    const fabContainer = e.currentTarget.closest('.mobile-fab-container');
    let currentX = fabPosRef.current ? fabPosRef.current.x : 0;
    let currentY = fabPosRef.current ? fabPosRef.current.y : 0;

    if (!fabPosRef.current && fabContainer) {
      const rect = fabContainer.getBoundingClientRect();
      currentX = rect.left;
      currentY = rect.top;
      setFabPos({ x: currentX, y: currentY });
    }

    isDraggingFabRef.current = false;
    dragStartRef.current = {
      startX: clientX,
      startY: clientY,
      initialFabX: currentX,
      initialFabY: currentY
    };

    const handlePointerMove = (moveEv) => {
      if (moveEv.cancelable) {
        moveEv.preventDefault();
      }
      const moveX = moveEv.touches ? moveEv.touches[0].clientX : moveEv.clientX;
      const moveY = moveEv.touches ? moveEv.touches[0].clientY : moveEv.clientY;

      const deltaX = moveX - dragStartRef.current.startX;
      const deltaY = moveY - dragStartRef.current.startY;

      if (Math.abs(deltaX) > 4 || Math.abs(deltaY) > 4) {
        isDraggingFabRef.current = true;
      }

      if (isDraggingFabRef.current) {
        let newX = dragStartRef.current.initialFabX + deltaX;
        let newY = dragStartRef.current.initialFabY + deltaY;

        const maxX = window.innerWidth - 64;
        const maxY = window.innerHeight - 64;
        newX = Math.max(12, Math.min(newX, maxX));
        newY = Math.max(12, Math.min(newY, maxY));

        setFabPos({ x: newX, y: newY });
      }
    };

    const handlePointerUp = () => {
      window.removeEventListener('mousemove', handlePointerMove);
      window.removeEventListener('mouseup', handlePointerUp);
      window.removeEventListener('touchmove', handlePointerMove);
      window.removeEventListener('touchend', handlePointerUp);
    };

    window.addEventListener('mousemove', handlePointerMove, { passive: false });
    window.addEventListener('mouseup', handlePointerUp);
    window.addEventListener('touchmove', handlePointerMove, { passive: false });
    window.addEventListener('touchend', handlePointerUp);
  };

  const handleFabClick = (e) => {
    if (isDraggingFabRef.current) {
      e.preventDefault();
      e.stopPropagation();
      return;
    }
    setIsFabOpen(prev => !prev);
  };

  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  const PALETTE = ['#10b981', '#3b82f6', '#f97316', '#8b5cf6', '#ec4899', '#06b6d4', '#eab308', '#6366f1'];

  const getVarColor = (dataType) => {
    if (!nodoActivo?.lecturas) return '#3b82f6';
    const origIdx = nodoActivo.lecturas.findIndex(l => l.data_type === dataType);
    return origIdx >= 0 ? PALETTE[origIdx % PALETTE.length] : '#3b82f6';
  };

  const liveSensorDataRef = useRef({});
  const prevNodoIdRef = useRef(null);

  useEffect(() => {
    setShowLastReadingOffline(false);
  }, [nodoActivo?.id]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (windowDropdownRef.current && !windowDropdownRef.current.contains(e.target)) {
        setShowWindowDropdown(false);
      }
    };
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isChartFullscreen) {
        setIsChartFullscreen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('mousedown', handleOutsideClick);
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isChartFullscreen]);

  useEffect(() => {
    liveSensorDataRef.current = liveSensorData;
  }, [liveSensorData]);

  const [nowTick, setNowTick] = useState(Date.now());

  useEffect(() => {
    const timer = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      setNowTick(Date.now());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  useEffect(() => {
    setLastLiveWebSocketTs(0);
  }, [nodoActivo?.id]);

  const isConnected = useMemo(() => {
    if (!nodoActivo) return false;

    // Frecuencia en vivo del nodo en segundos + margen de tolerancia (60s), matching NodeController.php ($effectiveFreq + 60)
    const liveFreq = Number(nodoActivo.live_frequency) || Number(nodoActivo.save_frequency) || 60;
    const alertInterval = Number(nodoActivo.instability_alert_interval) || 0;
    const effectiveFreq = alertInterval > 0 ? alertInterval : Math.max(liveFreq, 60);
    const timeoutMs = (effectiveFreq + 60) * 1000;

    // 1. Si se ha recibido una lectura en vivo por WebSockets reciente dentro de la ventana de la frecuencia en vivo
    if (lastLiveWebSocketTs > 0 && (nowTick - lastLiveWebSocketTs) <= timeoutMs) {
      return true;
    }

    // 2. Verificar si el último dato conocido (de BD o buffer) fue recibido dentro de la ventana de tolerancia de la frecuencia en vivo
    const latestItem = (history && history.length > 0) ? history[history.length - 1] : liveSensorData;
    const latestTs = getItemTimestampMs(latestItem);
    if (latestTs > 0 && (nowTick - latestTs) > timeoutMs) {
      return false;
    }

    // 3. Si no hay registros antiguos que excedan el límite, usar la bandera is_online del backend
    if (lastLiveWebSocketTs === 0 && nodoActivo.is_online === true) {
      return true;
    }

    return false;
  }, [nodoActivo, lastLiveWebSocketTs, nowTick, history, liveSensorData]);

  const isNodeOfflineOrNoData = useMemo(() => {
    if (!nodoActivo) return true;
    if (!isConnected) return true;
    if (!isLoadingHistory && (!history || history.length === 0) && (!liveStreamHistory || liveStreamHistory.length === 0)) {
      return true;
    }
    return false;
  }, [nodoActivo, isConnected, isLoadingHistory, history, liveStreamHistory]);

  const getValidMetricVal = useCallback((obj, l) => {
    if (!obj || !l) return undefined;
    const candidateKeys = [
      l.unique_key,
      l.data_type,
      l.json_key,
      l.clave_mqtt,
      l.tipo,
      l.clave,
      l.nombre,
      l.name,
      l.metric?.json_key,
      l.metric?.name
    ].filter(Boolean);

    for (const k of candidateKeys) {
      if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '' && obj[k] !== '--') {
        const num = Number(obj[k]);
        if (!isNaN(num)) return num;
      }
    }

    // Aliases por unidad y tipo de dato si no coincidió directamente por clave
    const dType = String(l.data_type || l.json_key || l.clave_mqtt || l.tipo || l.nombre || '').toLowerCase();
    const unit = String(l.unidad || '').toLowerCase();

    if (dType.includes('temp') || dType.includes('kelvin') || unit.includes('k') || unit.includes('°c') || unit.includes('celsius')) {
      const tempKeys = ['kelvin', 'temperatura', 'celsius', 'fahrenheit', 'temp', 'temperature', 'temp_c', 'temp_k', 'val_temp'];
      for (const k of tempKeys) {
        if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '' && obj[k] !== '--') {
          const num = Number(obj[k]);
          if (!isNaN(num)) return num;
        }
      }
    }

    if (dType.includes('humed') || dType.includes('humid') || unit.includes('%rh') || unit.includes('rh')) {
      const humKeys = ['relative_humidity', 'humedad', 'humidity', 'humedad_relativa', 'rh', 'hum'];
      for (const k of humKeys) {
        if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '' && obj[k] !== '--') {
          const num = Number(obj[k]);
          if (!isNaN(num)) return num;
        }
      }
    }

    if (dType.includes('presi') || dType.includes('press') || unit.includes('hpa') || unit.includes('bar')) {
      const pressKeys = ['presion', 'pressure', 'presion_atmosferica', 'barometric_pressure', 'baro'];
      for (const k of pressKeys) {
        if (obj[k] !== undefined && obj[k] !== null && obj[k] !== '' && obj[k] !== '--') {
          const num = Number(obj[k]);
          if (!isNaN(num)) return num;
        }
      }
    }

    return undefined;
  }, []);

  // Construir las lecturas efectivas del nodo (prioridad: nodoActivo.lecturas -> nodoActivo.sensores -> derivado de history)
  const effectiveLecturas = useMemo(() => {
    let raw = [];
    if (nodoActivo?.lecturas && Array.isArray(nodoActivo.lecturas) && nodoActivo.lecturas.length > 0) {
      raw = nodoActivo.lecturas;
    } else if (nodoActivo?.sensores && Array.isArray(nodoActivo.sensores) && nodoActivo.sensores.length > 0) {
      const flattened = [];
      nodoActivo.sensores.forEach(s => {
        const sensorName = s.nombre || s.name || s.modelo || 'Sensor';
        if (Array.isArray(s.lecturas)) {
          s.lecturas.forEach(l => flattened.push({ ...l, sensor: l.sensor || sensorName, sensor_id: s.id || l.sensor_id }));
        } else if (Array.isArray(s.metrics)) {
          s.metrics.forEach(l => flattened.push({ ...l, sensor: l.sensor || sensorName, sensor_id: s.id || l.sensor_id }));
        }
      });
      if (flattened.length > 0) raw = flattened;
    } else if (history && history.length > 0) {
      const lastItem = history[history.length - 1];
      if (lastItem && (String(lastItem.nodo_id) === String(nodoActivo?.id) || lastItem.serial_number === nodoActivo?.serial_number)) {
        const keysToIgnore = ['id', 'nodo_id', 'serial_number', 'created_at', 'updated_at', 'dateTime', 'fullDateTime', 'shortTime', 'timestamp', 'is_saved', 'is_online', 'is_simulated', 'sensor', 'ubicacion', 'categoria'];
        const extracted = [];
        Object.keys(lastItem).forEach(key => {
          if (!keysToIgnore.includes(key) && lastItem[key] !== undefined && lastItem[key] !== null) {
            extracted.push({
              data_type: key,
              tipo: key.replace(/_/g, ' ').replace(/\b\w/g, l => l.toUpperCase()),
              unidad: lastItem.unidad || '',
              min_expected: lastItem.min_expected || null,
              max_expected: lastItem.max_expected || null
            });
          }
        });
        if (extracted.length > 0) raw = extracted;
      }
    }

    return raw.map((l, idx) => {
      const sId = l.sensor_id || l.sensor || 'gen';
      const uKey = l.unique_key || (l.id ? `metric_${l.id}` : `${sId}_${l.data_type || l.json_key || l.clave_mqtt || idx}_${idx}`);
      return {
        ...l,
        unique_key: uKey
      };
    });
  }, [nodoActivo, history]);

  const dbSensorData = useMemo(() => {
    if (history && history.length > 0) {
      for (let i = history.length - 1; i >= 0; i--) {
        const item = history[i];
        if (item) {
          const hasVal = !effectiveLecturas || effectiveLecturas.length === 0 || effectiveLecturas.some(l => getValidMetricVal(item, l) !== undefined);
          if (hasVal) return item;
        }
      }
      return history[history.length - 1] || {};
    }
    if (nodoActivo?.lecturas && Array.isArray(nodoActivo.lecturas) && nodoActivo.lecturas.length > 0) {
      return nodoActivo.lecturas[0] || {};
    }
    return {};
  }, [history, effectiveLecturas, getValidMetricVal, nodoActivo]);

  const sensorData = useMemo(() => {
    const hasLiveVals = liveSensorData && effectiveLecturas?.some(l => getValidMetricVal(liveSensorData, l) !== undefined);
    if (hasLiveVals) return liveSensorData;

    const hasDbVals = dbSensorData && effectiveLecturas?.some(l => getValidMetricVal(dbSensorData, l) !== undefined);
    if (hasDbVals) return dbSensorData;

    if (isConnected && liveSensorData && Object.keys(liveSensorData).length > 0) return liveSensorData;
    if (dbSensorData && Object.keys(dbSensorData).length > 0) return dbSensorData;
    return {};
  }, [isConnected, liveSensorData, dbSensorData, effectiveLecturas, getValidMetricVal]);

  useEffect(() => {
    const currentNodoId = nodoActivo?.id;
    const isNodeChanged = prevNodoIdRef.current !== currentNodoId;

    if (isNodeChanged) {
      prevNodoIdRef.current = currentNodoId;
      setFocusedVarIndex(0);
      setSelectMode('single');
      if (effectiveLecturas && effectiveLecturas.length > 0) {
        let defaultIdx = 0;
        const foundWithData = effectiveLecturas.findIndex(l => {
          const hasInHistory = history && history.some(h => getValidMetricVal(h, l) !== undefined);
          const hasInLive = liveSensorData && getValidMetricVal(liveSensorData, l) !== undefined;
          return hasInHistory || hasInLive;
        });
        if (foundWithData >= 0) defaultIdx = foundWithData;

        setFocusedVarIndex(defaultIdx);
        const initialMap = {};
        effectiveLecturas.forEach((l, idx) => {
          initialMap[l.unique_key] = idx === defaultIdx;
        });
        setActiveVariables(initialMap);
      } else {
        setActiveVariables({});
      }
      return;
    }

    // Si es el mismo nodo y solo se están recibiendo transmisiones en vivo:
    // Preservar las selecciones del usuario intactas sin reiniciar activeVariables
    if (effectiveLecturas && effectiveLecturas.length > 0) {
      setActiveVariables(prevMap => {
        const keysInPrev = Object.keys(prevMap);
        if (keysInPrev.length === 0) {
          const initialMap = {};
          effectiveLecturas.forEach((l, idx) => {
            initialMap[l.unique_key] = idx === 0;
          });
          return initialMap;
        }
        let changed = false;
        const updated = { ...prevMap };
        effectiveLecturas.forEach(l => {
          if (updated[l.unique_key] === undefined) {
            updated[l.unique_key] = false;
            changed = true;
          }
        });
        return changed ? updated : prevMap;
      });
    }
  }, [effectiveLecturas, nodoActivo?.id, getValidMetricVal]);



  // Auto-scroll al chip de variable enfocada al rotar o seleccionar
  useEffect(() => {
    if (chipsContainerRef.current) {
      const activeChip = chipsContainerRef.current.querySelector(`[data-index="${focusedVarIndex}"]`);
      if (activeChip) {
        activeChip.scrollIntoView({ behavior: 'smooth', block: 'nearest', inline: 'center' });
      }
    }
  }, [focusedVarIndex]);




  const chartData = useMemo(() => {
    if (!history || history.length === 0) return [];

    const windowMinutes = parseInt(chartWindow, 10) || 15;
    const windowMs = windowMinutes * 60 * 1000;

    let baseMs = nowTick;
    const validTimestamps = history.map(getItemTimestampMs).filter(t => t > 0);
    const latestItemMs = validTimestamps.length > 0 ? Math.max(...validTimestamps) : 0;

    if (latestItemMs > 0) {
      baseMs = Math.max(nowTick, latestItemMs);
    }

    const cutoffMs = baseMs - windowMs;

    const filtered = history.filter(item => {
      const itemMs = getItemTimestampMs(item);
      return itemMs > 0 && itemMs >= cutoffMs;
    });

    return filtered.map(item => {
      const newItem = { ...item };
      (effectiveLecturas || []).forEach(l => {
        const rawVal = getValidMetricVal(item, l);
        if (rawVal !== undefined && rawVal !== null && rawVal !== '' && !isNaN(rawVal)) {
          const { valStr } = resolveConvertedValueAndUnit(rawVal, l, selectedUnitMap, metricasPresets);
          const convertedNum = Number(valStr);
          const finalVal = !isNaN(convertedNum) ? convertedNum : rawVal;
          newItem[l.unique_key] = finalVal;
          newItem[l.data_type] = finalVal;
        }
      });
      return newItem;
    });
  }, [history, chartWindow, nowTick, effectiveLecturas, selectedUnitMap, metricasPresets, getValidMetricVal]);

  const userHasScrolledRef = useRef(false);

  const handleChartScroll = (e) => {
    const el = e.target;
    if (!el) return;
    const isAtRightEdge = Math.abs(el.scrollWidth - el.scrollLeft - el.clientWidth) < 35;
    userHasScrolledRef.current = !isAtRightEdge;
  };

  // Reset al extremo derecho por defecto al cambiar de nodo o ventana de tiempo
  useEffect(() => {
    userHasScrolledRef.current = false;
    const scrollToRight = () => {
      if (chartScrollContainerRef.current) {
        chartScrollContainerRef.current.scrollLeft = chartScrollContainerRef.current.scrollWidth;
      }
    };

    scrollToRight();
    const timer1 = setTimeout(scrollToRight, 60);
    const timer2 = setTimeout(scrollToRight, 200);
    return () => {
      clearTimeout(timer1);
      clearTimeout(timer2);
    };
  }, [nodoActivo?.id, chartWindow, showLastReadingOffline]);

  // Mantener scroll a la derecha solo cuando llegan datos en vivo y el usuario NO se ha desplazado hacia atrás
  useEffect(() => {
    if (isConnected && !userHasScrolledRef.current && chartScrollContainerRef.current) {
      chartScrollContainerRef.current.scrollLeft = chartScrollContainerRef.current.scrollWidth;
    }
  }, [chartData?.length, isConnected]);

  // Configuración de escala Y (dominio y marcas uniformes redondeadas) para sincronización matemática 100% precisa
  const computedYConfig = useMemo(() => {
    if (!chartData || chartData.length === 0 || !effectiveLecturas.length) {
      return { domain: [0, 10], ticks: [0, 2.5, 5, 7.5, 10] };
    }
    const activeTypes = effectiveLecturas.filter(l => Boolean(activeVariables[l.unique_key])).map(l => l.data_type);
    if (activeTypes.length === 0) {
      return { domain: [0, 10], ticks: [0, 2.5, 5, 7.5, 10] };
    }

    let maxVal = -Infinity;
    chartData.forEach(item => {
      activeTypes.forEach(type => {
        const val = parseFloat(item[type]);
        if (!isNaN(val) && val > maxVal) maxVal = val;
      });
    });

    if (maxVal === -Infinity || maxVal <= 0) {
      return { domain: [0, 10], ticks: [0, 2.5, 5, 7.5, 10] };
    }

    let roundMax = 10;
    if (maxVal <= 14) {
      roundMax = 12;
    } else if (maxVal <= 35) {
      roundMax = 32;
    } else if (maxVal <= 100) {
      roundMax = 100;
    } else if (maxVal <= 500) {
      roundMax = 500;
    } else if (maxVal <= 1000) {
      roundMax = 1000;
    } else {
      roundMax = Math.ceil(maxVal / 2000) * 2000;
      if (roundMax < 8000) roundMax = 8000;
    }

    const step = roundMax / 4;
    const ticks = [0, step, step * 2, step * 3, roundMax];
    return { domain: [0, roundMax], ticks };
  }, [chartData, effectiveLecturas, activeVariables]);

  const getUnitNormalized = useCallback((unit) => (unit || '').toString().trim().toLowerCase(), []);

  // Unidad activa derivada del enfoque actual
  const activeSelectedUnit = useMemo(() => {
    if (!effectiveLecturas.length) return null;
    const focused = effectiveLecturas[focusedVarIndex] || effectiveLecturas.find(l => Boolean(activeVariables[l.unique_key])) || effectiveLecturas[0];
    return focused ? getUnitNormalized(focused.unidad) : null;
  }, [effectiveLecturas, focusedVarIndex, activeVariables, getUnitNormalized]);

  // Unidad estrictamente vinculada a las métricas actualmente marcadas
  const activeCheckedUnit = useMemo(() => {
    if (!effectiveLecturas.length) return null;
    const markedLectura = effectiveLecturas.find(l => Boolean(activeVariables[l.unique_key]));
    return markedLectura ? getUnitNormalized(markedLectura.unidad) : null;
  }, [effectiveLecturas, activeVariables, getUnitNormalized]);

  // Helper para obtener el nombre localizado de la métrica según la BD (nombre_en / tipo_en)
  const getMetricName = useCallback((l) => {
    if (!l) return '';
    if (isEn) {
      return l.tipo_en || l.nombre_en || l.tipo || '';
    }
    return l.tipo_es || l.nombre_es || l.tipo || '';
  }, [isEn]);

  // Helper para obtener el nombre del sensor asociado a la métrica
  const getSensorName = useCallback((l) => {
    if (!l) return '';
    if (typeof l.sensor === 'string' && l.sensor.trim()) return l.sensor.trim();
    if (l.sensor && typeof l.sensor === 'object' && (l.sensor.nombre || l.sensor.name || l.sensor.name_es || l.sensor.name_en)) {
      return (l.sensor.nombre || l.sensor.name || l.sensor.name_es || l.sensor.name_en).trim();
    }
    if (typeof l.sensor_nombre === 'string' && l.sensor_nombre.trim()) return l.sensor_nombre.trim();
    if (typeof l.sensor_name === 'string' && l.sensor_name.trim()) return l.sensor_name.trim();
    if (typeof l.sensor_modelo === 'string' && l.sensor_modelo.trim()) return l.sensor_modelo.trim();
    return '';
  }, []);

  // Obtener lista única de sensores pertenecientes al nodo activo
  const nodeSensors = useMemo(() => {
    if (!nodoActivo) return [];
    const list = [];
    const seen = new Set();

    if (Array.isArray(nodoActivo.sensores)) {
      nodoActivo.sensores.forEach(s => {
        const name = (s.nombre || s.name || s.name_es || s.name_en || s.modelo || s.brand || '').trim();
        if (name && !seen.has(name)) {
          seen.add(name);
          list.push({ id: s.id || name, name: name });
        }
      });
    }

    if (Array.isArray(effectiveLecturas)) {
      effectiveLecturas.forEach(l => {
        const name = getSensorName(l);
        if (name && !seen.has(name)) {
          seen.add(name);
          list.push({ id: l.sensor_id || name, name: name });
        }
      });
    }

    return list;
  }, [nodoActivo, effectiveLecturas, getSensorName]);

  // Cerrar menú de sensores al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (sensorFilterMenuRef.current && !sensorFilterMenuRef.current.contains(e.target)) {
        setIsSensorFilterMenuOpen(false);
      }
    };
    if (isSensorFilterMenuOpen) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [isSensorFilterMenuOpen]);

  // Reset de filtro de sensor al cambiar de nodo
  useEffect(() => {
    setSelectedSensorFilter('ALL');
  }, [nodoActivo?.id]);

  const handleSelectSensorFilter = (sensorName, e) => {
    if (e) {
      e.preventDefault();
      e.stopPropagation();
    }
    setSelectedSensorFilter(sensorName);
    setIsSensorFilterMenuOpen(false);

    setActiveVariables(() => {
      const next = {};
      const sensorLecturas = effectiveLecturas.filter(l =>
        sensorName === 'ALL' || getSensorName(l) === sensorName
      );

      // Desactivar todas las variables
      effectiveLecturas.forEach(l => {
        next[l.unique_key] = false;
      });

      // Marcar la PRIMERA métrica del sensor seleccionado para mostrar inmediatamente su gráfico
      if (sensorLecturas.length > 0) {
        next[sensorLecturas[0].unique_key] = true;
      }

      return next;
    });
  };

  // Lecturas efectivas filtradas según la selección del sensor (Todos o sensor específico)
  const filteredLecturas = useMemo(() => {
    if (!effectiveLecturas || effectiveLecturas.length === 0) return [];
    if (!selectedSensorFilter || selectedSensorFilter === 'ALL') return effectiveLecturas;
    return effectiveLecturas.filter(l => getSensorName(l) === selectedSensorFilter);
  }, [effectiveLecturas, selectedSensorFilter, getSensorName]);

  // Selección activa aplicada para las métricas marcadas en el gráfico
  const appliedSelections = useMemo(() => {
    if (!filteredLecturas.length) return [];
    return filteredLecturas
      .filter(l => Boolean(activeVariables[l.unique_key]))
      .map(l => ({
        serial_number: nodoActivo?.serial_number || '',
        nombre_nodo: nodoActivo?.nombre || '',
        clave_mqtt: l.data_type,
        unique_key: l.unique_key,
        nombre_var: getMetricName(l),
        sensor: getSensorName(l),
        unidad: l.unidad
      }));
  }, [nodoActivo, filteredLecturas, activeVariables, getMetricName, getSensorName]);

  const getAxisForSelection = useCallback((sel) => {
    if (appliedSelections.length <= 1) return 'left';
    const dataKey = sel.clave_mqtt || `${sel.serial_number}_${sel.clave_mqtt}`;
    let maxVal = 0;
    (history || []).forEach(item => {
      if (item && item[dataKey] !== undefined && item[dataKey] !== null) {
        const val = Math.abs(parseFloat(item[dataKey]));
        if (!isNaN(val) && val > maxVal) maxVal = val;
      } else if (item && item[sel.clave_mqtt] !== undefined && item[sel.clave_mqtt] !== null) {
        const val = Math.abs(parseFloat(item[sel.clave_mqtt]));
        if (!isNaN(val) && val > maxVal) maxVal = val;
      }
    });
    return maxVal > 100 ? 'right' : 'left';
  }, [history, appliedSelections]);

  const hasRightAxisVariables = useMemo(() => {
    return appliedSelections.some(sel => getAxisForSelection(sel) === 'right');
  }, [appliedSelections, getAxisForSelection]);

  // Filtrar lecturas recibidas según el contexto (Hoy en vivo vs Día de la última lectura si el nodo está desconectado y se activa showLastReadingOffline)
  const { targetHistory, targetDateLabel } = useMemo(() => {
    if (isConnected) {
      return {
        targetHistory: liveStreamHistory.length > 0 ? liveStreamHistory : history,
        targetDateLabel: 'En Vivo'
      };
    }

    if (!showLastReadingOffline) {
      return { targetHistory: [], targetDateLabel: 'Desconectado' };
    }

    // Si el nodo está desconectado y el usuario activó "Ver última lectura":
    if (!history || history.length === 0) {
      return { targetHistory: [], targetDateLabel: 'Sin Datos BD' };
    }

    const lastItem = history[history.length - 1];
    const lastMs = getItemTimestampMs(lastItem);
    if (lastMs > 0) {
      const lastDate = new Date(lastMs);
      const y = lastDate.getFullYear();
      const m = lastDate.getMonth();
      const d = lastDate.getDate();

      const formattedDate = `${String(d).padStart(2, '0')}/${String(m + 1).padStart(2, '0')}/${y}`;
      const filtered = history.filter(item => {
        const tsMs = getItemTimestampMs(item);
        if (!tsMs) return false;
        const dt = new Date(tsMs);
        return dt.getFullYear() === y && dt.getMonth() === m && dt.getDate() === d;
      });

      return {
        targetHistory: (filtered && filtered.length > 0) ? filtered : history,
        targetDateLabel: `Día ${formattedDate}`
      };
    }

    return { targetHistory: history, targetDateLabel: 'Última Sesión' };
  }, [history, liveStreamHistory, isConnected, showLastReadingOffline]);

  // Historial formateado deduplicado por marca de tiempo y separado por unique_key para soportar múltiples sensores
  const formattedChartHistory = useMemo(() => {
    if (!targetHistory || targetHistory.length === 0) return [];

    const timeMap = new Map();

    targetHistory.forEach(item => {
      let timeStr = item.shortTime || item.time;
      let fullDt = item.fullDateTime || item.dateTime;

      if (!timeStr && fullDt && typeof fullDt === 'string') {
        if (fullDt.includes(' ')) timeStr = fullDt.trim().split(' ').pop();
        else if (fullDt.includes('T')) timeStr = fullDt.split('T')[1].split('.')[0];
      }

      if (!timeStr && item.created_at) {
        const d = new Date(item.created_at);
        if (!isNaN(d.getTime())) {
          const pad = (n) => String(n).padStart(2, '0');
          timeStr = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        }
      }

      if (timeStr) timeStr = timeStr.replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();
      const timeKey = timeStr || '--:--';

      if (!timeMap.has(timeKey)) {
        timeMap.set(timeKey, {
          ...item,
          time: timeKey,
          fullDateTime: fullDt || timeKey
        });
      }

      const mergedPt = timeMap.get(timeKey);

      Object.keys(item).forEach(k => {
        if (mergedPt[k] === undefined && item[k] !== undefined) {
          mergedPt[k] = item[k];
        }
      });

      effectiveLecturas.forEach(l => {
        const uKey = l.unique_key;
        const val = getValidMetricVal(item, l);
        if (val !== undefined && val !== null && val !== '' && !isNaN(val)) {
          const { valStr } = resolveConvertedValueAndUnit(val, l, selectedUnitMap, metricasPresets);
          const convertedNum = Number(valStr);
          const finalVal = !isNaN(convertedNum) ? convertedNum : val;
          mergedPt[uKey] = finalVal;
          if (l.data_type) {
            mergedPt[l.data_type] = finalVal;
          }
        }
      });
    });

    return Array.from(timeMap.values()).sort((a, b) => {
      const tsA = getItemTimestampMs(a);
      const tsB = getItemTimestampMs(b);
      if (tsA > 0 && tsB > 0) return tsA - tsB;
      return (a.time || '').localeCompare(b.time || '');
    });
  }, [targetHistory, effectiveLecturas, getSensorName, getValidMetricVal, selectedUnitMap, metricasPresets]);

  const visibleChartData = useMemo(() => {
    if (!formattedChartHistory || formattedChartHistory.length === 0) return [];
    if (!isConnected && !showLastReadingOffline) return [];

    if (formattedChartHistory.length > maxReadingsToShow) {
      return formattedChartHistory.slice(formattedChartHistory.length - maxReadingsToShow);
    }
    return formattedChartHistory;
  }, [formattedChartHistory, isConnected, showLastReadingOffline, maxReadingsToShow]);

  const hasValidChartData = useMemo(() => {
    if (!visibleChartData || visibleChartData.length === 0 || appliedSelections.length === 0) return false;
    return visibleChartData.some(d => {
      return appliedSelections.some(sel => {
        const dataKeyToUse = d[sel.unique_key] !== undefined ? sel.unique_key : sel.clave_mqtt;
        const val = d[dataKeyToUse] ?? d[sel.clave_mqtt];
        return val !== null && val !== undefined && val !== '';
      });
    });
  }, [visibleChartData, appliedSelections]);

  const handleToggleByUnitMode = () => {
    if (selectMode === 'several') return; // Bloqueado si Marcar varias está activo
    if (!effectiveLecturas?.length) return;

    if (selectMode === 'by_unit') {
      setSelectMode('single');
      const checkedKeys = effectiveLecturas.filter(l => Boolean(activeVariables[l.unique_key])).map(l => l.unique_key);
      const keyToKeep = checkedKeys.length >= 1 ? checkedKeys[0] : effectiveLecturas[0]?.unique_key;
      const updatedMap = {};
      effectiveLecturas.forEach(l => {
        updatedMap[l.unique_key] = l.unique_key === keyToKeep;
      });
      setActiveVariables(updatedMap);
    } else {
      setSelectMode('by_unit');
      const marked = effectiveLecturas.find(l => Boolean(activeVariables[l.unique_key])) || effectiveLecturas[0];
      const activeUnit = marked ? getUnitNormalized(marked.unidad) : null;
      if (activeUnit) {
        const updatedMap = {};
        effectiveLecturas.forEach(l => {
          const uNorm = getUnitNormalized(l.unidad);
          if (l.unique_key === marked?.unique_key) {
            updatedMap[l.unique_key] = true;
          } else {
            updatedMap[l.unique_key] = uNorm === activeUnit && Boolean(activeVariables[l.unique_key]);
          }
        });
        setActiveVariables(updatedMap);
      }
    }
  };

  const handleToggleSeveralMode = () => {
    if (selectMode === 'by_unit') return; // Bloqueado si Marcar por unidad está activo
    if (!effectiveLecturas?.length) return;

    if (selectMode === 'several') {
      setSelectMode('single');
      const checkedKeys = effectiveLecturas.filter(l => Boolean(activeVariables[l.unique_key])).map(l => l.unique_key);
      const keyToKeep = checkedKeys.length >= 1 ? checkedKeys[0] : effectiveLecturas[0]?.unique_key;
      const updatedMap = {};
      effectiveLecturas.forEach(l => {
        updatedMap[l.unique_key] = l.unique_key === keyToKeep;
      });
      setActiveVariables(updatedMap);
    } else {
      setSelectMode('several');
    }
  };

  const selectedMetricHasDbHistory = useMemo(() => {
    if (!appliedSelections || appliedSelections.length === 0) return false;
    return appliedSelections.some(sel => {
      const lectura = effectiveLecturas.find(l => l.unique_key === sel.unique_key);
      return lectura && history && history.some(h => getValidMetricVal(h, lectura) !== undefined);
    });
  }, [appliedSelections, effectiveLecturas, history, getValidMetricVal]);

  const handleToggleVarKey = (uniqueKey) => {
    if (!effectiveLecturas?.length) return;
    const targetLectura = effectiveLecturas.find(l => l.unique_key === uniqueKey);
    if (!targetLectura) return;

    // Si la métrica clicada tiene datos guardados en la BD y el nodo está desconectado,
    // activar automáticamente "Último Dato" para cargar toda la información en la interfaz
    const metricHasHistory = history && history.some(h => getValidMetricVal(h, targetLectura) !== undefined);
    if (!isConnected && metricHasHistory) {
      setShowLastReadingOffline(true);
    }

    if (selectMode === 'by_unit') {
      const targetUnitNorm = getUnitNormalized(targetLectura.unidad);
      if (activeCheckedUnit && targetUnitNorm !== activeCheckedUnit) {
        return;
      }

      const isTargetChecked = Boolean(activeVariables[uniqueKey]);
      const currentlyCheckedCount = effectiveLecturas.filter(l => Boolean(activeVariables[l.unique_key])).length;

      if (isTargetChecked && currentlyCheckedCount <= 1) return;

      setActiveVariables(prev => ({
        ...prev,
        [uniqueKey]: !isTargetChecked
      }));

      const idx = effectiveLecturas.findIndex(l => l.unique_key === uniqueKey);
      if (idx >= 0) setFocusedVarIndex(idx);
    } else if (selectMode === 'several') {
      const isTargetChecked = Boolean(activeVariables[uniqueKey]);
      const currentlyCheckedCount = effectiveLecturas.filter(l => Boolean(activeVariables[l.unique_key])).length;

      if (isTargetChecked && currentlyCheckedCount <= 1) return;

      setActiveVariables(prev => ({
        ...prev,
        [uniqueKey]: !isTargetChecked
      }));

      const idx = effectiveLecturas.findIndex(l => l.unique_key === uniqueKey);
      if (idx >= 0) setFocusedVarIndex(idx);
    } else {
      // Modo Navegación Individual (Default): Única variable activa de forma estricta
      const updatedMap = {};
      effectiveLecturas.forEach(l => {
        updatedMap[l.unique_key] = l.unique_key === uniqueKey;
      });
      setActiveVariables(updatedMap);

      const idx = effectiveLecturas.findIndex(l => l.unique_key === uniqueKey);
      if (idx >= 0) setFocusedVarIndex(idx);
    }
  };

  const handleRotatePrevVar = () => {
    if (!effectiveLecturas?.length) return;
    const total = effectiveLecturas.length;
    const prevIdx = (focusedVarIndex - 1 + total) % total;
    setFocusedVarIndex(prevIdx);
    const targetLectura = effectiveLecturas[prevIdx];

    const updatedMap = {};
    effectiveLecturas.forEach(l => {
      updatedMap[l.unique_key] = l.unique_key === targetLectura.unique_key;
    });
    setActiveVariables(updatedMap);
  };

  const handleRotateNextVar = () => {
    if (!effectiveLecturas?.length) return;
    const total = effectiveLecturas.length;
    const nextIdx = (focusedVarIndex + 1) % total;
    setFocusedVarIndex(nextIdx);
    const targetLectura = effectiveLecturas[nextIdx];

    const updatedMap = {};
    effectiveLecturas.forEach(l => {
      updatedMap[l.unique_key] = l.unique_key === targetLectura.unique_key;
    });
    setActiveVariables(updatedMap);
  };

  const addLog = (message, type = 'info') => {
    setLogs(prev => {
      const newLogs = [{ time: new Date().toLocaleTimeString(), msg: message, type }, ...prev];
      return newLogs.slice(0, 50);
    });
  };

  useEffect(() => {
    fetchDeduplicated(`${API_BASE_URL}/nodos?include_credentials=true&lang=${language}`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setNodos(data);

          // 1. Verificar parámetro de la URL ?nodo=nombre-id
          const searchParams = new URLSearchParams(window.location.search);
          const nodoUrlParam = searchParams.get('nodo');
          let foundFromUrl = null;
          if (nodoUrlParam) {
            const parts = nodoUrlParam.split('-');
            const possibleId = parts[parts.length - 1];
            if (possibleId && !isNaN(possibleId)) {
              foundFromUrl = data.find(n => String(n.id) === String(possibleId));
            }
          }

          // 2. Verificar localStorage
          const sharedNodeId = localStorage.getItem('shared_node_id');
          const sharedNodeSerial = localStorage.getItem('shared_node_serial');
          const foundFromStorage = data.find(n => String(n.id) === String(sharedNodeId) || n.serial_number === sharedNodeSerial);

          const initialNode = foundFromUrl || foundFromStorage || data[0];
          setNodoActivo(initialNode);
        } else {
          setIsLoadingHistory(false);
        }
      })
      .catch(err => {
        console.error("Error fetching nodos:", err);
        setIsLoadingHistory(false);
      })
      .finally(() => setIsLoadingNodos(false));
  }, [language]);

  // Refresco periódico del estado de conectividad de los nodos (cada 60s)
  useEffect(() => {
    const fetchNodesStatus = () => {
      fetchDeduplicated(`${API_BASE_URL}/nodos?include_credentials=true&lang=${language}`)
        .then(res => res.json())
        .then(nodosData => {
          if (Array.isArray(nodosData) && nodosData.length > 0) {
            setNodos(nodosData);
            if (nodoActivo?.id) {
              const updated = nodosData.find(n => String(n.id) === String(nodoActivo.id));
              if (updated && updated.is_online !== nodoActivo.is_online) {
                setNodoActivo(prev => prev ? { ...prev, is_online: updated.is_online } : prev);
              }
            }
          }
        })
        .catch(() => {});
    };

    const statusCheckInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchNodesStatus();
    }, 60000);

    return () => clearInterval(statusCheckInterval);
  }, [language, nodoActivo?.id]);

  useEffect(() => {
    if (nodoActivo && nodoActivo.id) {
      localStorage.setItem('shared_node_id', String(nodoActivo.id));
      localStorage.setItem('shared_node_serial', String(nodoActivo.serial_number));

      const slugName = (nodoActivo.nombre || 'nodo').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
      const newParam = `${slugName}-${nodoActivo.id}`;

      if (searchParams.get('nodo') !== newParam) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('nodo', newParam);
        setSearchParams(nextParams, { replace: true });
      }
    }
  }, [nodoActivo?.id, nodoActivo?.nombre, searchParams, setSearchParams]);

  useEffect(() => {
    if (!nodoActivo?.id) return;
    setHistory([]);
    setLiveStreamHistory([]);
    setLiveSensorData({});
    setPreviousData({});
    setActiveVariables({});
    setLastLiveWebSocketTs(0);
    setShowLastReadingOffline(false);
    setIsLoadingHistory(true);
    if (!nodoActivo.lecturas || nodoActivo.lecturas.length === 0) {
      setIsLoadingNodeDetails(true);
      fetchWithAuth(`${API_BASE_URL}/nodos/${nodoActivo.id}?include_credentials=true&lang=${language}`)
        .then(res => res.json())
        .then(fullNode => {
          if (fullNode && Array.isArray(fullNode.lecturas) && fullNode.lecturas.length > 0) {
            setNodoActivo(prev => {
              if (!prev || prev.id !== fullNode.id) return fullNode;
              return { ...prev, lecturas: fullNode.lecturas, sensores: fullNode.sensores };
            });
          }
        })
        .catch(err => console.error("Error loading full node lecturas:", err))
        .finally(() => setIsLoadingNodeDetails(false));
    } else {
      setIsLoadingNodeDetails(false);
    }
    const fetchRecentHistory = async () => {
      try {
        const targetParam = nodoActivo.serial_number || nodoActivo.id;
        const res = await fetchWithAuth(`${API_BASE_URL}/lecturas/recientes?serial_number=${encodeURIComponent(targetParam)}&live=1`);
        const data = await res.json();
        const rawArray = Array.isArray(data) ? data : (data && Array.isArray(data.data) ? data.data : []);
        if (rawArray && rawArray.length > 0) {
          const parsedData = rawArray.map(item => {
            const tsMs = getItemTimestampMs(item);
            const fullDt = tsMs ? formatDateTimeFull(tsMs) : formatDateTimeFull(item.created_at || item.dateTime);
            const shortT = tsMs ? formatTimeSeconds(tsMs) : (item.shortTime || (item.dateTime ? item.dateTime.split(' ')[1] : formatTimeSeconds()));
            return {
              ...item,
              fullDateTime: fullDt,
              shortTime: shortT
            };
          });
          setHistory(parsedData);
          setLiveStreamHistory(parsedData);
          setShowLastReadingOffline(false);

          // Inicializar inmediatamente la última lectura disponible del buffer en vivo / BD
          const last = parsedData[parsedData.length - 1];
          if (last) {
            setLiveSensorData(last);
            const lastTs = getItemTimestampMs(last);
            const liveFreq = Number(nodoActivo?.live_frequency) || Number(nodoActivo?.save_frequency) || 60;
            const alertInterval = Number(nodoActivo?.instability_alert_interval) || 0;
            const effectiveFreq = alertInterval > 0 ? alertInterval : Math.max(liveFreq, 60);
            const timeoutMs = (effectiveFreq + 60) * 1000;
            if (lastTs > 0 && (Date.now() - lastTs <= timeoutMs)) {
              setLastLiveWebSocketTs(lastTs);
            } else {
              setLastLiveWebSocketTs(0);
            }
          }

          addLog(`Historial reciente cargado en vivo (${rawArray.length} registros).`, 'info');
        } else {
          setHistory([]);
          setLiveStreamHistory([]);
        }
      } catch (err) {
        console.error("Error fetching recent history", err);
      } finally {
        setIsLoadingHistory(false);
      }
    };
    fetchRecentHistory();
  }, [nodoActivo?.id, nodoActivo?.serial_number, language]);

  useEffect(() => {
    if (!nodoActivo || !nodoActivo.serial_number) return;
    addLog(`Conectando a telemetría MQTT [${nodoActivo.serial_number}]...`, 'info');

    const channelName = `telemetry.${nodoActivo.serial_number}`;
    let channel = null;

    try {
      if (echo && typeof echo.channel === 'function') {
        channel = echo.channel(channelName);
        addLog(`Conexión establecida con broker.`, 'success');
      }
    } catch (err) {
      console.error("Error opening MQTT channel:", err);
    }

    const handleReadingEvent = (e) => {
      const newData = e.data || e;
      if (!newData) return;

      setLastLiveWebSocketTs(Date.now());

      const dataTsMs = getItemTimestampMs(newData);
      const fullDt = dataTsMs ? formatDateTimeFull(dataTsMs) : (newData.fullDateTime || newData.dateTime || formatDateTimeFull());
      const shortT = dataTsMs ? formatTimeSeconds(dataTsMs) : (newData.shortTime || formatTimeSeconds());
      const parsedData = {
        ...newData,
        dateTime: newData.dateTime || fullDt,
        fullDateTime: newData.fullDateTime || fullDt,
        shortTime: newData.shortTime || shortT
      };

      setPreviousData(liveSensorDataRef.current || {});
      setLiveSensorData(prev => ({
        ...prev,
        ...parsedData
      }));

      setLiveStreamHistory(prev => {
        const newLiveHistory = [...prev, parsedData];
        if (newLiveHistory.length > 400) newLiveHistory.shift();
        return newLiveHistory;
      });

      if (parsedData.is_saved === true) {
        setHistory(prev => {
          const newHistory = [...prev, parsedData];
          if (newHistory.length > 400) newHistory.shift();
          return newHistory;
        });
      }

      const dtKey = newData.dateTime || newData.fullDateTime || fullDt;
      if (dtKey && dtKey !== lastLoggedTimeRef.current) {
        lastLoggedTimeRef.current = dtKey;

        const cleanPayload = { ...newData };
        delete cleanPayload.fullDateTime;
        delete cleanPayload.shortTime;
        delete cleanPayload.is_saved;

        addLog(`[${nodoActivo.nombre}] Transmisión en vivo por WebSocket: ${JSON.stringify(cleanPayload)}`, 'data');
      }
    };

    if (channel && typeof channel.listen === 'function') {
      try {
        channel.listen('.LecturaRecibida', handleReadingEvent);
        channel.listen('LecturaRecibida', handleReadingEvent);
      } catch (err) {
        console.error("Error setting up listeners on MQTT channel:", err);
      }
    }

    return () => {
      try {
        if (channel && typeof channel.stopListening === 'function') {
          channel.stopListening('.LecturaRecibida');
          channel.stopListening('LecturaRecibida');
        }
        if (echo && typeof echo.leaveChannel === 'function' && channelName) {
          echo.leaveChannel(channelName);
        }
      } catch (err) {
        console.error("Error in MQTT cleanup:", err);
      }
    };
  }, [nodoActivo?.serial_number]);





  // Statistics calculation aligned strictly with targetHistory (Hoy o Día de la última lectura)
  const stats = useMemo(() => {
    if (!targetHistory.length || !effectiveLecturas.length) return null;
    let computed = {};
    effectiveLecturas.forEach(l => {
      const uKey = l.unique_key;
      const rawValues = formattedChartHistory
        .map(h => getValidMetricVal(h, l))
        .filter(v => v !== undefined && v !== null && !isNaN(v));

      if (rawValues.length > 0) {
        const { unitStr: targetUnit } = resolveConvertedValueAndUnit(rawValues[0], l, selectedUnitMap, metricasPresets);
        const convertedValues = rawValues.map(v => {
          const { valStr } = resolveConvertedValueAndUnit(v, l, selectedUnitMap, metricasPresets);
          const num = Number(valStr);
          return isNaN(num) ? Number(v) : num;
        });

        const avg = convertedValues.reduce((a, b) => a + b, 0) / convertedValues.length;
        const max = Math.max(...convertedValues);
        const min = Math.min(...convertedValues);

        const minExp = (l?.minExpected !== undefined && l?.minExpected !== null && l?.minExpected !== '')
          ? parseFloat(l.minExpected)
          : (l?.min_expected !== undefined && l?.min_expected !== null && l?.min_expected !== '')
            ? parseFloat(l.min_expected)
            : (l?.min_alerta !== undefined && l?.min_alerta !== null && l?.min_alerta !== '')
              ? parseFloat(l.min_alerta)
              : (l?.valor_minimo !== undefined && l?.valor_minimo !== null && l?.valor_minimo !== '')
                ? parseFloat(l.valor_minimo)
                : (l?.min !== undefined && l?.min !== null && l?.min !== '')
                  ? parseFloat(l.min)
                  : null;

        const maxExp = (l?.maxExpected !== undefined && l?.maxExpected !== null && l?.maxExpected !== '')
          ? parseFloat(l.maxExpected)
          : (l?.max_expected !== undefined && l?.max_expected !== null && l?.max_expected !== '')
            ? parseFloat(l.max_expected)
            : (l?.max_alerta !== undefined && l?.max_alerta !== null && l?.max_alerta !== '')
              ? parseFloat(l.max_alerta)
              : (l?.valor_maximo !== undefined && l?.valor_maximo !== null && l?.valor_maximo !== '')
                ? parseFloat(l.valor_maximo)
                : (l?.max !== undefined && l?.max !== null && l?.max !== '')
                  ? parseFloat(l.max)
                  : null;

        const convertedMin = (minExp !== null && !isNaN(minExp)) ? Number(resolveConvertedValueAndUnit(minExp, l, selectedUnitMap, metricasPresets).valStr) : null;
        const convertedMax = (maxExp !== null && !isNaN(maxExp)) ? Number(resolveConvertedValueAndUnit(maxExp, l, selectedUnitMap, metricasPresets).valStr) : null;

        let estabilidad = 'Normal';
        if (convertedMin !== null && !isNaN(convertedMin) && avg < convertedMin) {
          estabilidad = 'Baja';
        } else if (convertedMax !== null && !isNaN(convertedMax) && avg > convertedMax) {
          estabilidad = 'Alta';
        }

        const statsObj = {
          promedio: formatDecimalValue(avg),
          max: formatDecimalValue(max),
          min: formatDecimalValue(min),
          estabilidad,
          unitStr: targetUnit
        };

        computed[uKey] = statsObj;
        computed[l.data_type] = statsObj;
      } else {
        const { unitStr: targetUnit } = resolveConvertedValueAndUnit(null, l, selectedUnitMap, metricasPresets);
        const emptyObj = {
          promedio: '--',
          max: '--',
          min: '--',
          estabilidad: 'Sin datos',
          unitStr: targetUnit || l.unidad || ''
        };
        computed[uKey] = emptyObj;
        computed[l.data_type] = emptyObj;
      }
    });
    return computed;
  }, [targetHistory, formattedChartHistory, effectiveLecturas, getValidMetricVal, selectedUnitMap, metricasPresets]);

  const DYNAMIC_ICONS_VIVO = {
    termometro: { class: 'theme-orange', hex: '#ea580c', bg: '#fff7ed', icon: <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" /> },
    humedad: { class: 'theme-blue', hex: '#3b82f6', bg: '#eff6ff', icon: <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" /> },
    presion: { class: 'theme-green', hex: '#10b981', bg: '#ecfdf5', icon: <><circle cx="12" cy="12" r="9" /><line x1="12" y1="12" x2="15" y2="9" /></> },
    viento: { class: 'theme-cyan', hex: '#06b6d4', bg: '#ecfeff', icon: <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" /> },
    lluvia: { class: 'theme-purple', hex: '#8b5cf6', bg: '#f5f3ff', icon: <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25M8 16v4m4-2v4m4-4v4" /> },
    luz: { class: 'theme-orange', hex: '#f59e0b', bg: '#fffbeb', icon: <><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></> },
    energia: { class: 'theme-blue', hex: '#6366f1', bg: '#eef2ff', icon: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /> },
    ph: { class: 'theme-green', hex: '#14b8a6', bg: '#f0fdfa', icon: <path d="M10 2v7.31L4.75 18.25A2 2 0 0 0 6.46 21.2h11.08a2 2 0 0 0 1.71-2.95L14 9.31V2" /> },
    sonido: { class: 'theme-purple', hex: '#a855f7', bg: '#faf5ff', icon: <><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /></> },
    general: { class: 'theme-green', hex: '#10b981', bg: '#ecfdf5', icon: <><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></> }
  };

  const getTheme = (clave, icono) => {
    let baseTheme = DYNAMIC_ICONS_VIVO.general;
    const t = (clave || '').toLowerCase();
    if (t.includes('temp')) baseTheme = DYNAMIC_ICONS_VIVO.termometro;
    else if (t.includes('hum') || t.includes('soil')) baseTheme = DYNAMIC_ICONS_VIVO.humedad;
    else if (t.includes('press') || t.includes('presion')) baseTheme = DYNAMIC_ICONS_VIVO.presion;
    else if (t.includes('wind') || t.includes('viento')) baseTheme = DYNAMIC_ICONS_VIVO.viento;
    else if (t.includes('rain') || t.includes('lluvia')) baseTheme = DYNAMIC_ICONS_VIVO.lluvia;

    if (icono && DYNAMIC_ICONS_VIVO[icono]) {
      return DYNAMIC_ICONS_VIVO[icono];
    }
    return baseTheme;
  };

  const getNodeCategory = (n) => {
    if (!n) return 'Sin categoría';
    if (typeof n.categoria === 'string' && n.categoria.trim() !== '') return n.categoria;
    if (n.categoria && typeof n.categoria === 'object' && n.categoria.nombre) return n.categoria.nombre;
    if (n.categoria_nombre) return n.categoria_nombre;
    return 'Sin categoría';
  };

  const groupedNodos = useMemo(() => {
    const groups = {};
    nodos.forEach(n => {
      const cat = getNodeCategory(n);
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(n);
    });
    return groups;
  }, [nodos]);

  const handleSelectNode = (n, e) => {
    if (e && e.stopPropagation) {
      e.stopPropagation();
    }
    if (!n) return;
    if (nodoActivo && String(n.id) === String(nodoActivo.id)) {
      setIsDropdownOpen(false);
      setExpandedCategories({});
      return;
    }
    setNodoActivo(n);
    setHistory([]);
    setLiveStreamHistory([]);
    setLiveSensorData({});
    setPreviousData({});
    setIsDropdownOpen(false);
    setExpandedCategories({});
  };

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState({});

  const toggleDropdown = () => {
    if (!isDropdownOpen) {
      setSearchQuery('');
      setExpandedCategories({});
    }
    setIsDropdownOpen(!isDropdownOpen);
  };

  // Close dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      const target = event?.target;
      if (target && typeof target.closest === 'function') {
        if (!target.closest('.node-select-wrapper') && !target.closest('.node-dropdown-wrapper')) {
          setIsDropdownOpen(false);
        }
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const [portalTarget, setPortalTarget] = useState(null);

  useEffect(() => {
    setPortalTarget(document.getElementById('admin-navbar-portal-target'));
  }, []);

  const isStationLoading = isLoadingNodos || isLoadingHistory || isLoadingNodeDetails;

  return (
    <div className="monitor-vivo-container">
      {isStationLoading && (
        <div className="admin-content-loader-overlay" role="status" aria-live="polite">
          <div className="admin-content-loader-box">
            <style>{`
              @keyframes monitor-spin-blue-svg {
                0% { transform: rotate(0deg); }
                100% { transform: rotate(360deg); }
              }
            `}</style>
            <svg
              viewBox="0 0 50 50"
              width="44"
              height="44"
              fill="none"
              style={{ animation: 'monitor-spin-blue-svg 0.85s linear infinite', display: 'block' }}
            >
              <circle cx="25" cy="25" r="20" stroke="#dbeafe" strokeWidth="5" />
              <path d="M25 5 A20 20 0 0 1 45 25" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
            </svg>
            <span className="admin-loader-text">
              {isEn ? 'Loading...' : 'Cargando...'}
            </span>
          </div>
        </div>
      )}
      {!isLoadingNodos && !nodoActivo && nodos.length === 0 ? (
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
          <div style={{ textAlign: 'center', padding: '2.5rem', background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.05)' }}>
            <h3 style={{ margin: 0, color: '#0f172a', fontSize: '1.15rem', fontWeight: 700 }}>
              {isEn ? 'No Nodes' : 'Sin Nodos'}
            </h3>
          </div>
        </div>
      ) : (
      <>
      {portalTarget && createPortal(
        <div className="monitor-live-badge">
          <span className="dot"></span> {isEn ? 'Live' : 'En Vivo'}
        </div>,
        portalTarget
      )}

      {/* 2. TOP INFO BAR */}
      <div className="monitor-node-info-card" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '20px', padding: '20px 24px' }}>

        {/* LADO IZQUIERDO: SECCIÓN DEL NODO Y RUTA */}
        <div className="node-info-section" style={{ flex: '1 1 300px', borderRight: 'none', padding: 0 }}>
          <div className="node-info-icon">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="28" height="28">
              <rect x="2" y="2" width="20" height="8" rx="2" ry="2"></rect>
              <rect x="2" y="14" width="20" height="8" rx="2" ry="2"></rect>
              <line x1="6" y1="6" x2="6.01" y2="6"></line>
              <line x1="6" y1="18" x2="6.01" y2="18"></line>
            </svg>
          </div>
          <div className="node-info-text" style={{ position: 'relative' }}>
            <span className="node-info-label">{isEn ? 'Node' : 'Nodo'}</span>
            {isLoadingNodos ? (
              <div className="skeleton skeleton-text" style={{ width: '200px', marginTop: '6px' }}></div>
            ) : (
              <div className="node-select-wrapper" onClick={toggleDropdown}>
                <div
                  key={nodoActivo ? `active-node-${nodoActivo.id}` : 'loading-node'}
                  className="node-select-custom"
                >
                  {nodoActivo ? nodoActivo.nombre || nodoActivo.serial_number : (isEn ? 'Loading node...' : 'Cargando nodo...')}
                </div>
                <svg className="node-select-icon" style={{ transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.25s ease' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </div>
            )}

            {/* Ruta Informativa: / Categoría / Ubicación / Nombre del Nodo */}
            {nodoActivo && (
              <div
                className="node-breadcrumb-path"
                onClick={() => setIsDropdownOpen(false)}
              >
                <span style={{ color: '#cbd5e1', fontWeight: 800 }}>/</span>
                <span style={{ color: '#2563eb', fontWeight: 700 }}>{getNodeCategory(nodoActivo)}</span>
                <span style={{ color: '#cbd5e1', fontWeight: 800 }}>/</span>
                <span style={{ color: '#475569' }}>
                  {nodoActivo.ubicacion_nombre || 'Campus ULEAM'}
                </span>
                <span style={{ color: '#cbd5e1', fontWeight: 800 }}>/</span>
                <strong style={{ color: '#0f2c59' }}>{nodoActivo.nombre}</strong>
              </div>
            )}

            {isDropdownOpen && (
              <div className="node-dropdown-wrapper">
                <div className="custom-dropdown-menu" style={{ position: 'relative', top: 0, marginTop: 0, minWidth: isMobile ? '100%' : '320px' }}>
                  {!isMobile && (
                    <div className="dropdown-search-wrapper" onClick={e => e.stopPropagation()}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16"><circle cx="11" cy="11" r="8"></circle><line x1="21" y1="21" x2="16.65" y2="16.65"></line></svg>
                      <input
                        type="text"
                        placeholder={isEn ? 'Search node by name or serial...' : 'Buscar nodo por nombre o serial...'}
                        value={searchQuery}
                        onChange={(e) => setSearchQuery(e.target.value)}
                        autoFocus
                      />
                    </div>
                  )}

                  <div className="dropdown-list-wrapper">
                    {isMobile || searchQuery.trim() !== '' ? (
                      nodos.filter(n => searchQuery.trim() === '' || n.serial_number.toLowerCase().includes(searchQuery.toLowerCase()) || (n.nombre && n.nombre.toLowerCase().includes(searchQuery.toLowerCase()))).length > 0 ? (
                        nodos.filter(n => searchQuery.trim() === '' || n.serial_number.toLowerCase().includes(searchQuery.toLowerCase()) || (n.nombre && n.nombre.toLowerCase().includes(searchQuery.toLowerCase()))).map(n => (
                          <div
                            key={n.id}
                            className={`custom-dropdown-item ${nodoActivo?.id === n.id ? 'active' : ''}`}
                            onClick={(e) => handleSelectNode(n, e)}
                            onMouseDown={(e) => handleSelectNode(n, e)}
                          >
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                              <span style={{ fontWeight: 700, color: '#0f2c59', fontSize: '0.88rem' }}>{n.nombre || n.serial_number}</span>
                              <span style={{ fontSize: '0.74rem', color: '#64748b', fontWeight: 600, wordBreak: 'break-word', overflowWrap: 'break-word', lineHeight: 1.35 }}>
                                {getNodeCategory(n)}{n.ubicacion_nombre ? ` • ${n.ubicacion_nombre}` : ''} • {n.serial_number}
                              </span>
                            </div>
                          </div>
                        ))
                      ) : (
                        <div className="dropdown-no-results">{isEn ? 'No nodes found' : 'No se encontraron nodos'}</div>
                      )
                    ) : (
                      Object.entries(groupedNodos).map(([cat, catNodos]) => (
                        <div key={cat} className="dropdown-category-group">
                          <div
                            className="dropdown-category-header"
                            onClick={(e) => {
                              e.stopPropagation();
                              setExpandedCategories(prev => {
                                if (prev[cat]) return {};
                                return { [cat]: true };
                              });
                            }}
                            style={{ background: expandedCategories[cat] ? '#f1f5f9' : '' }}
                          >
                            <span className="dropdown-category-title">{cat}</span>
                            <span className="dropdown-category-count">{catNodos.length}</span>
                            <svg className="dropdown-category-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16" style={{ transform: 'rotate(-90deg)', transition: 'none' }}><polyline points="6 9 12 15 18 9"></polyline></svg>
                          </div>
                        </div>
                      ))
                    )}
                  </div>
                </div>

                {/* Sub Menu / Flyout en escritorio */}
                {!isMobile && searchQuery.trim() === '' && Object.keys(expandedCategories).some(k => expandedCategories[k]) && (
                  <div className="custom-dropdown-menu" style={{ position: 'relative', top: 0, marginTop: 0, marginLeft: '4px', minWidth: '240px' }}>
                    <div className="dropdown-category-header" style={{ cursor: 'default', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                      <span className="dropdown-category-title" style={{ color: '#0f2c59' }}>
                        {Object.keys(expandedCategories).find(k => expandedCategories[k])}
                      </span>
                    </div>
                    <div className="dropdown-list-wrapper">
                      {(groupedNodos[Object.keys(expandedCategories).find(k => expandedCategories[k])] || []).map(n => (
                        <div
                          key={n.id}
                          className={`custom-dropdown-item ${nodoActivo?.id === n.id ? 'active' : ''}`}
                          onClick={(e) => handleSelectNode(n, e)}
                          onMouseDown={(e) => handleSelectNode(n, e)}
                        >
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                            <span style={{ fontWeight: 600, color: '#0f2c59' }}>{n.nombre || n.serial_number}</span>
                            {n.nombre && <span style={{ fontSize: '0.72rem', color: '#64748b' }}>{n.serial_number}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        {/* LADO DERECHO FIJO: ESTADO, PROTOCOLO Y ÚLTIMO DATO (Frecuencia eliminada) */}
        <div className="node-info-right-panel">

          {/* FILA SUPERIOR DERECHA: Estado y Protocolo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '24px' }}>

            {/* Estado */}
            <div className="node-info-section" style={{ borderRight: 'none', padding: 0 }}>
              <div className="node-info-icon" style={{ color: isConnected ? '#10b981' : '#ef4444' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
                  <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path>
                  <polyline points="22 4 12 14.01 9 11.01"></polyline>
                </svg>
              </div>
              <div className="node-info-text">
                <span className="node-info-label">{isEn ? 'Status' : 'Estado'}</span>
                {isLoadingNodos ? (
                  <div className="skeleton skeleton-text" style={{ width: '80px', marginTop: '4px' }}></div>
                ) : (
                  <span className="node-info-value" style={{ color: isConnected ? '#10b981' : '#ef4444', fontWeight: 800 }}>
                    {isConnected ? (isEn ? 'Connected' : 'Conectado') : (isEn ? 'Disconnected' : 'Desconectado')}
                  </span>
                )}
              </div>
            </div>

            {/* Protocolo */}
            <div className="node-info-section" style={{ borderRight: 'none', padding: 0 }}>
              <div className="node-info-icon" style={{ color: '#ea580c' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
              </div>
              <div className="node-info-text">
                <span className="node-info-label">{isEn ? 'Protocol' : 'Protocolo'}</span>
                {isLoadingNodos ? (
                  <div className="skeleton skeleton-text" style={{ width: '60px', marginTop: '4px' }}></div>
                ) : (
                  <span className="node-info-value" style={{ fontWeight: 800 }}>MQTT</span>
                )}
              </div>
            </div>

          </div>

          {/* FILA INFERIOR DERECHA: Último dato */}
          {(() => {
            const hasHistoryData = history && history.length > 0;
            const canClickOffline = !isConnected && hasHistoryData;
            const headerTargetData = isConnected ? liveSensorData : dbSensorData;
            const { time, date } = getTimeAndDate(headerTargetData);
            const hasValidTime = headerTargetData && (headerTargetData.fullDateTime || headerTargetData.shortTime || headerTargetData.created_at || (time && time !== '--:--'));

            return (
              <div
                className={`node-info-section ${canClickOffline ? 'offline-clock-btn' : ''}`}
                onClick={() => {
                  if (canClickOffline) {
                    setShowLastReadingOffline(prev => !prev);
                  }
                }}
                style={{
                  borderRight: 'none',
                  padding: canClickOffline ? '6px 12px' : 0,
                  borderRadius: canClickOffline ? '12px' : 0,
                  background: canClickOffline ? (showLastReadingOffline ? '#eff6ff' : '#f8fafc') : 'transparent',
                  border: canClickOffline ? (showLastReadingOffline ? '1.5px solid #2563eb' : '1px dashed #cbd5e1') : 'none',
                  cursor: canClickOffline ? 'pointer' : 'default',
                  opacity: (!hasHistoryData && !isConnected) ? 0.75 : 1,
                  transition: 'all 0.2s ease',
                  boxShadow: canClickOffline && showLastReadingOffline ? '0 2px 8px rgba(37, 99, 235, 0.15)' : 'none'
                }}
                title={!hasHistoryData
                  ? (isEn ? "No readings recorded for this node" : "Sin lecturas registradas para este nodo")
                  : (!isConnected
                    ? (showLastReadingOffline
                      ? (isEn ? "Click to hide last recorded reading" : "Haz clic para ocultar la última lectura registrada")
                      : (isEn ? "Click to view last recorded reading data" : "Haz clic para visualizar en la interfaz los datos de la última lectura registrada"))
                    : (isEn ? "Last data transmitted in real time" : "Último dato transmitido en tiempo real"))
                }
              >
                <div className="node-info-text">
                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                    <div className="node-info-icon" style={{ color: canClickOffline && showLastReadingOffline ? '#2563eb' : (isConnected ? '#10b981' : '#64748b'), minWidth: 'auto', padding: 0 }}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="18" height="18">
                        <circle cx="12" cy="12" r="10"></circle>
                        <polyline points="12 6 12 12 16 14"></polyline>
                      </svg>
                    </div>
                    <span className="node-info-label" style={{ fontWeight: 800, color: canClickOffline && showLastReadingOffline ? '#2563eb' : '#475569' }}>
                      {isEn ? 'Last reading' : 'Último dato'}
                    </span>
                  </div>
                  {isLoadingNodos || isLoadingHistory ? (
                    <div className="skeleton skeleton-text" style={{ width: '120px', marginTop: '4px' }}></div>
                  ) : (!hasHistoryData || !hasValidTime) ? (
                    <span className="node-info-value" style={{ fontWeight: 800, color: '#94a3b8', fontSize: '1rem', marginTop: '2px' }}>--</span>
                  ) : (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '1px', marginTop: '2px' }}>
                      <span style={{ fontSize: '0.92rem', fontWeight: 800, color: '#0f2c59', lineHeight: 1.2 }}>
                        {time}
                      </span>
                      {date && (
                        <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#64748b', lineHeight: 1.2 }}>
                          {date}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>
            );
          })()}

        </div>

      </div>

      {/* 3. LIVE KPI CARDS */}
      <div className="monitor-kpi-grid">
        {isLoadingNodos ? (
          <>
            {[1, 2, 3].map(i => (
              <div key={i} className="monitor-kpi-card">
                <div className="kpi-card-header">
                  <div className="kpi-title-area">
                    <div className="skeleton skeleton-avatar"></div>
                    <div className="kpi-title-text" style={{ gap: '4px', width: '80px' }}>
                      <div className="skeleton skeleton-title"></div>
                      <div className="skeleton skeleton-text"></div>
                    </div>
                  </div>
                  <div className="skeleton skeleton-title" style={{ width: '60px' }}></div>
                </div>
                <div className="kpi-main-value">
                  <div className="skeleton skeleton-kpi-value"></div>
                  <div className="skeleton skeleton-title" style={{ width: '80px', margin: '8px auto 0' }}></div>
                </div>
                <div className="kpi-card-footer">
                  <div className="skeleton skeleton-text" style={{ width: '100px' }}></div>
                  <div className="skeleton skeleton-text" style={{ width: '60px' }}></div>
                </div>
              </div>
            ))}
          </>
        ) : (
          filteredLecturas.map((l, idx) => {
            const theme = getTheme(l.data_type, l.icono);
            const isDisplayingData = isConnected || (history && history.length > 0 && showLastReadingOffline !== false);
            const rawCurrentVal = isDisplayingData ? getValidMetricVal(sensorData, l) : undefined;
            const rawPrevVal = isDisplayingData ? getValidMetricVal(previousData, l) : undefined;
            const hasMetricValue = rawCurrentVal !== undefined;

            // Evaluar umbrales esperados idéntico a VisualizarMapa
            const minExp = (l?.minExpected !== undefined && l?.minExpected !== null && l?.minExpected !== '')
              ? parseFloat(l.minExpected)
              : (l?.min_expected !== undefined && l?.min_expected !== null && l?.min_expected !== '')
                ? parseFloat(l.min_expected)
                : (l?.min_alerta !== undefined && l?.min_alerta !== null && l?.min_alerta !== '')
                  ? parseFloat(l.min_alerta)
                  : (l?.valor_minimo !== undefined && l?.valor_minimo !== null && l?.valor_minimo !== '')
                    ? parseFloat(l.valor_minimo)
                    : (l?.min !== undefined && l?.min !== null && l?.min !== '')
                      ? parseFloat(l.min)
                      : null;

            const maxExp = (l?.maxExpected !== undefined && l?.maxExpected !== null && l?.maxExpected !== '')
              ? parseFloat(l.maxExpected)
              : (l?.max_expected !== undefined && l?.max_expected !== null && l?.max_expected !== '')
                ? parseFloat(l.max_expected)
                : (l?.max_alerta !== undefined && l?.max_alerta !== null && l?.max_alerta !== '')
                  ? parseFloat(l.max_alerta)
                  : (l?.valor_maximo !== undefined && l?.valor_maximo !== null && l?.valor_maximo !== '')
                    ? parseFloat(l.valor_maximo)
                    : (l?.max !== undefined && l?.max !== null && l?.max !== '')
                      ? parseFloat(l.max)
                      : null;

            const { valStr: currentValStr, unitStr: activeUnitStr } = resolveConvertedValueAndUnit(rawCurrentVal, l, selectedUnitMap, metricasPresets);
            const { valStr: prevValStr } = resolveConvertedValueAndUnit(rawPrevVal, l, selectedUnitMap, metricasPresets);
            const currentValNum = Number(currentValStr);

            const convertedMin = (minExp !== null && !isNaN(minExp)) ? Number(resolveConvertedValueAndUnit(minExp, l, selectedUnitMap, metricasPresets).valStr) : null;
            const convertedMax = (maxExp !== null && !isNaN(maxExp)) ? Number(resolveConvertedValueAndUnit(maxExp, l, selectedUnitMap, metricasPresets).valStr) : null;

            let isLow = false;
            let isHigh = false;
            if (hasMetricValue && !isNaN(currentValNum)) {
              if (convertedMin !== null && !isNaN(convertedMin) && currentValNum < convertedMin) isLow = true;
              else if (convertedMax !== null && !isNaN(convertedMax) && currentValNum > convertedMax) isHigh = true;
            }

            const formattedMin = convertedMin !== null && !isNaN(convertedMin) ? formatDecimalValue(convertedMin) : '';
            const formattedMax = convertedMax !== null && !isNaN(convertedMax) ? formatDecimalValue(convertedMax) : '';

            const alertMsg = !hasMetricValue
              ? (isEn ? 'No data available for this metric' : 'Sin lecturas registradas para esta métrica')
              : isLow
                ? (isEn ? `The value is lower than expected minimum (${formattedMin} ${activeUnitStr})` : `El valor es más bajo del mínimo esperado (${formattedMin} ${activeUnitStr})`)
                : isHigh
                  ? (isEn ? `The value exceeded expected maximum (${formattedMax} ${activeUnitStr})` : `El valor sobrepasó el máximo esperado (${formattedMax} ${activeUnitStr})`)
                  : (isEn ? `Normal status: The value is within expected range` : `Estado Normal: El valor se encuentra dentro del rango esperado`);

            let diffStr = '0';
            let trendClass = 'trend-flat';
            let trendIcon = '';
            const hasTrend = hasMetricValue && rawPrevVal !== undefined && rawPrevVal !== null && !isNaN(rawPrevVal);
            if (hasTrend) {
              const currentNum = Number(currentValStr);
              const prevNum = Number(prevValStr);
              if (!isNaN(currentNum) && !isNaN(prevNum)) {
                const d = currentNum - prevNum;
                const roundedD = formatDecimalValue(d);
                if (d > 0) {
                  trendClass = 'trend-up';
                  trendIcon = '▲';
                  diffStr = `+${roundedD}`;
                } else if (d < 0) {
                  trendClass = 'trend-down';
                  trendIcon = '▼';
                  diffStr = `${roundedD}`;
                } else {
                  diffStr = '0';
                }
              }
            }

            return (
              <div key={idx} className={`monitor-kpi-card ${theme.class}`}>
                <div className="kpi-card-header">
                  <div className="kpi-title-area">
                    <div className="kpi-icon-wrapper" style={{ width: '28px', height: '28px', borderRadius: '6px', overflow: 'hidden', display: 'flex', alignItems: 'center', justifyContent: 'center', background: '#f8fafc', border: '1px solid #cbd5e1', flexShrink: 0 }}>
                      {l.symbol_image || l.icono ? (
                        <img
                          src={formatImageUrl(l.symbol_image || l.icono)}
                          alt="Símbolo"
                          style={{ maxWidth: '85%', maxHeight: '85%', objectFit: 'contain' }}
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.style.display = 'none';
                            if (e.target.nextSibling) e.target.nextSibling.style.display = 'block';
                          }}
                        />
                      ) : null}
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16" style={{ display: (l.symbol_image || l.icono) ? 'none' : 'block' }}>
                        {theme.icon}
                      </svg>
                    </div>
                    <div className="kpi-title-text">
                      <MetricTitleMarquee title={getMetricName(l)} />
                      {getSensorName(l) && (
                        <SensorMarqueeBadge name={getSensorName(l)} isEn={isEn} />
                      )}
                      <span className="kpi-subtitle-text">{isDisplayingData ? (isConnected ? (isEn ? 'Current' : 'Actual') : (isEn ? 'Last Reading' : 'Última Lectura')) : (isEn ? 'Live Inactive' : 'En Vivo Inactivo')}</span>
                    </div>
                  </div>
                  {isLoadingHistory ? (
                    <div className="skeleton skeleton-text" style={{ width: '60px' }}></div>
                  ) : (
                    <div className="kpi-trend">
                      <span className={`kpi-trend-val ${hasTrend ? trendClass : 'trend-flat'}`}>
                        {hasTrend ? `${trendIcon} ${diffStr} ${activeUnitStr || ''}` : `-- ${activeUnitStr || ''}`}
                      </span>
                      <span className="kpi-trend-label">{isDisplayingData ? (isEn ? 'vs. previous reading' : 'vs. lectura anterior') : (isEn ? 'inactive broadcast' : 'emisión inactiva')}</span>
                    </div>
                  )}
                </div>

                <div className="kpi-main-value">
                  {isLoadingHistory ? (
                    <>
                      <div className="skeleton skeleton-kpi-value"></div>
                      <div className="skeleton skeleton-title" style={{ width: '80px', margin: '16px auto 0' }}></div>
                    </>
                  ) : (
                    <>
                      <h2 style={{ fontSize: '2.2rem', fontWeight: 800, margin: 0, color: '#4A4A49', display: 'inline-flex', alignItems: 'baseline', justifyContent: 'center', gap: '6px', whiteSpace: 'nowrap' }}>
                        <span className="notranslate" translate="no" style={{ fontSize: '2.2rem', fontWeight: 800, color: '#4A4A49' }}>{hasMetricValue ? currentValStr : '--'}</span>
                        <span style={{ fontSize: '0.82em', color: '#4A4A49' }}>
                          <UnitSwitcherBadge
                            metricItem={l}
                            selectedUnitMap={selectedUnitMap}
                            setSelectedUnitMap={setSelectedUnitMap}
                            presets={metricasPresets}
                            isEn={isEn}
                            withParentheses={false}
                            unitColor="#4A4A49"
                          />
                        </span>
                      </h2>

                      {/* Texto de Estabilidad o Indicador Offline */}
                      <div style={{ marginTop: '8px' }}>
                        {!isDisplayingData ? (
                          <span
                            onClick={() => {
                              if (history && history.length > 0) {
                                setShowLastReadingOffline(true);
                              }
                            }}
                            title={history && history.length > 0 ? (isEn ? "Click to view last recorded historical reading" : "Haz clic para ver la última lectura histórica registrada") : (isEn ? "No recorded data" : "Sin lecturas registradas")}
                            className="kpi-status-badge"
                            style={{ background: '#fffbe6', color: '#d97706', border: '1px solid #fde68a', padding: '4px 12px', borderRadius: '12px', fontSize: '0.78rem', fontWeight: 700, cursor: history && history.length > 0 ? 'pointer' : 'default', opacity: history && history.length > 0 ? 1 : 0.75, display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12">
                              <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                              <line x1="12" y1="9" x2="12" y2="13" />
                              <line x1="12" y1="17" x2="12.01" y2="17" />
                            </svg>
                            {isEn ? 'Node Disconnected' : 'Nodo Desconectado'}
                          </span>
                        ) : !hasMetricValue ? (
                          <span title={alertMsg} className="kpi-status-badge" style={{ background: '#f1f5f9', color: '#64748b', border: '1px solid #cbd5e1', padding: '4px 12px', borderRadius: '12px', fontSize: '0.78rem', fontWeight: 700, cursor: 'default', display: 'inline-block' }}>
                            {isEn ? 'No Data' : 'Sin Datos'}
                          </span>
                        ) : isLow ? (
                          <span title={alertMsg} className="kpi-status-badge" style={{ background: '#eff6ff', color: '#2563eb', border: '1px solid #93c5fd', padding: '4px 12px', borderRadius: '12px', fontSize: '0.78rem', fontWeight: 700, cursor: 'help', display: 'inline-block' }}>
                            {isEn ? 'Stability: Low' : 'Estabilidad: Baja'}
                          </span>
                        ) : isHigh ? (
                          <span title={alertMsg} className="kpi-status-badge" style={{ background: '#fef2f2', color: '#dc2626', border: '1px solid #fca5a5', padding: '4px 12px', borderRadius: '12px', fontSize: '0.78rem', fontWeight: 700, cursor: 'help', display: 'inline-block' }}>
                            {isEn ? 'Stability: High' : 'Estabilidad: Alta'}
                          </span>
                        ) : (
                          <span title={alertMsg} className="kpi-status-badge" style={{ background: '#ecfdf5', color: '#059669', border: '1px solid #6ee7b7', padding: '4px 12px', borderRadius: '12px', fontSize: '0.78rem', fontWeight: 700, cursor: 'help', display: 'inline-block' }}>
                            {isEn ? 'Stability: Normal' : 'Estabilidad: Normal'}
                          </span>
                        )}
                      </div>
                    </>
                  )}
                </div>

                <div className="kpi-card-footer">
                  <span>{isEn ? 'Last update:' : 'Última actualización:'}</span>
                  {isLoadingHistory ? (
                    <div className="skeleton skeleton-text" style={{ width: '60px' }}></div>
                  ) : (
                    <span
                      onClick={() => !isConnected && history?.length > 0 && setShowLastReadingOffline(prev => !prev)}
                      style={{ display: 'flex', alignItems: 'center', gap: '4px', color: (isDisplayingData && hasMetricValue) ? '#0f172a' : '#64748b', fontWeight: 600, fontSize: '0.78rem', cursor: (!isConnected && history?.length > 0) ? 'pointer' : 'default' }}
                      title={!isConnected ? (history?.length > 0 ? (showLastReadingOffline ? (isEn ? "Click to hide historical reading" : "Haz clic para ocultar lectura histórica") : (isEn ? "Click to view last historical reading" : "Haz clic para ver última lectura histórica")) : (isEn ? "No recorded data" : "Sin lecturas registradas")) : ""}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12"><circle cx="12" cy="12" r="10"></circle><polyline points="12 6 12 12 16 14"></polyline></svg>
                      {(isDisplayingData && hasMetricValue) ? (sensorData.fullDateTime || sensorData.shortTime || '--') : '--'}
                    </span>
                  )}
                </div>
              </div>
            );
          })
        )}
      </div>

      {/* 4. SECCIÓN DE GRÁFICO RECHARTS DUAL-AXIS IGUAL AL DASHBOARD */}
      {!isNodeOfflineOrNoData && (
        <div
          className={`monitor-chart-card-container ${isChartFullscreen ? 'fullscreen-mode' : ''}`}
          style={isChartFullscreen ? {
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            zIndex: 99999,
            background: '#ffffff',
            padding: '1.5rem 2rem',
            overflowY: 'auto',
            boxSizing: 'border-box',
            display: 'flex',
            flexDirection: 'column'
          } : {
            background: '#fff',
            borderRadius: '14px',
            padding: '1.25rem',
            boxShadow: '0 4px 12px rgba(0,0,0,0.05)',
            marginBottom: '1.5rem',
            border: '1px solid #e2e8f0'
          }}
        >
          {/* Header Superior en Modo Pantalla Completa */}
          {isChartFullscreen && (
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', borderBottom: '2px solid #f1f5f9', paddingBottom: '1rem' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <h2 style={{ margin: 0, fontSize: '1.35rem', fontWeight: 900, color: '#000000' }}>
                  {isEn ? 'Real-Time Telemetry Fullscreen' : 'Gráfico de Telemetría en Tiempo Real'}
                </h2>
                <span style={{ fontSize: '0.8rem', fontWeight: 800, color: '#047857', background: '#ecfdf5', padding: '4px 12px', borderRadius: '20px', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: '#10b981' }}></span>
                  {nodoActivo?.nombre || 'Nodo'}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setIsChartFullscreen(false)}
                style={{ padding: '8px 18px', borderRadius: '8px', background: '#ef4444', color: '#ffffff', fontWeight: 800, border: 'none', cursor: 'pointer', fontSize: '0.85rem', display: 'inline-flex', alignItems: 'center', gap: '6px', boxShadow: '0 2px 8px rgba(239, 68, 68, 0.25)' }}
              >
                ✕ {isEn ? 'Close Fullscreen' : 'Cerrar Pantalla Completa'}
              </button>
            </div>
          )}

        {/* SECCIÓN: SELECCIÓN DE VARIABLES Y ACCIONES DE MULTISELECCIÓN */}
        <div style={{ marginTop: '0.75rem', marginBottom: '1.25rem', width: '100%', maxWidth: '100%', position: 'relative', zIndex: 10 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '10px' }}>
            {/* Lado Izquierdo: Label Variables Disponibles */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <label style={{ fontSize: '0.83rem', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>{isEn ? 'Available variables:' : 'Variables disponibles:'}</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0f2c59', background: '#f1f5f9', padding: '2px 8px', borderRadius: '10px' }}>
                  <strong className="notranslate" translate="no">{Object.values(activeVariables).filter(Boolean).length}</strong> {isEn ? 'of' : 'de'} <strong className="notranslate" translate="no">{filteredLecturas.length}</strong> {isEn ? 'selected' : 'marcadas'}
                </span>
              </label>
            </div>

            {/* Lado Derecho: Botón Marcar varias + Botón Marcar por unidad + Botones SVG (Valores, Líneas, Barras) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {/* Botón Marcar Varias (Gráficos Individuales) - Oculto si solo hay 1 métrica disponible */}
              {filteredLecturas.length > 1 && (
                <button
                  type="button"
                  disabled={isByUnitMode}
                  onClick={handleToggleSeveralMode}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '8px',
                    border: isSeveralMode ? '1.5px solid #2563eb' : (isByUnitMode ? '1px solid #e2e8f0' : '1px solid #cbd5e1'),
                    background: isSeveralMode ? '#2563eb' : (isByUnitMode ? '#f8fafc' : '#ffffff'),
                    color: isSeveralMode ? '#ffffff' : (isByUnitMode ? '#94a3b8' : '#475569'),
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: isByUnitMode ? 'not-allowed' : 'pointer',
                    opacity: isByUnitMode ? 0.5 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: isSeveralMode ? '0 2px 8px rgba(37, 99, 235, 0.3)' : 'none',
                    transition: 'all 0.2s ease'
                  }}
                  title={isByUnitMode ? (isEn ? "Disabled: Disable 'Mark by Unit' first" : "Deshabilitado: Desactiva 'Marcar por unidad' primero") : (isSeveralMode ? (isEn ? "Disable individual multi-selection" : "Desactivar multiselección de varios gráficos") : (isEn ? "Mark multiple variables to show an individual chart for each" : "Marcar varias variables para mostrar un gráfico individual por cada una"))}
                >
                  <span style={{
                    width: '14px',
                    height: '14px',
                    borderRadius: '3px',
                    border: isSeveralMode ? '1.5px solid #ffffff' : '1.5px solid #64748b',
                    background: isSeveralMode ? '#2563eb' : '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    fontSize: '10px',
                    fontWeight: 900
                  }}>
                    {isSeveralMode ? '✓' : ''}
                  </span>
                  {isEn ? 'Mark Multiple' : 'Marcar varias'}
                </button>
              )}

              {/* Contenedor del Botón Marcar por Unidad - Oculto si solo hay 1 métrica disponible */}
              {filteredLecturas.length > 1 && (
                <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                  {isByUnitMode && activeCheckedUnit && (
                    <span style={{
                      position: 'absolute',
                      bottom: 'calc(100% + 4px)',
                      right: 0,
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      color: '#047857',
                      background: '#ecfdf5',
                      border: '1px solid #a7f3d0',
                      padding: '2px 8px',
                      borderRadius: '6px',
                      whiteSpace: 'nowrap',
                      boxShadow: '0 2px 5px rgba(0,0,0,0.05)',
                      pointerEvents: 'none',
                      zIndex: 5
                    }}>
                      {isEn ? `Active Unit: ${activeCheckedUnit}` : `Unidad activa: ${activeCheckedUnit}`}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={isSeveralMode}
                    onClick={handleToggleByUnitMode}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '8px',
                      border: isByUnitMode ? '1.5px solid #2563eb' : (isSeveralMode ? '1px solid #e2e8f0' : '1px solid #cbd5e1'),
                      background: isByUnitMode ? '#2563eb' : (isSeveralMode ? '#f8fafc' : '#ffffff'),
                      color: isByUnitMode ? '#ffffff' : (isSeveralMode ? '#94a3b8' : '#475569'),
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: isSeveralMode ? 'not-allowed' : 'pointer',
                      opacity: isSeveralMode ? 0.5 : 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: isByUnitMode ? '0 2px 8px rgba(37, 99, 235, 0.3)' : 'none',
                      transition: 'all 0.2s ease'
                    }}
                    title={isSeveralMode ? (isEn ? "Disabled: Disable 'Mark Multiple' first" : "Deshabilitado: Desactiva 'Marcar varias' primero") : (isByUnitMode ? (isEn ? "Disable unit multi-selection" : "Desactivar multiselección por unidad") : (isEn ? "Enable unit multi-selection" : "Marcar variables por misma unidad de medida"))}
                  >
                    <span style={{
                      width: '14px',
                      height: '14px',
                      borderRadius: '3px',
                      border: isByUnitMode ? '1.5px solid #ffffff' : '1.5px solid #64748b',
                      background: isByUnitMode ? '#2563eb' : '#ffffff',
                      display: 'inline-flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#ffffff',
                      fontSize: '10px',
                      fontWeight: 900
                    }}>
                      {isByUnitMode ? '✓' : ''}
                    </span>
                    {isEn ? 'Mark by Unit' : 'Marcar por unidad'}
                  </button>
                </div>
              )}

              {/* Separador vertical entre modos y controles SVG */}
              {filteredLecturas.length > 1 && (
                <div style={{ width: '1px', height: '22px', background: '#cbd5e1', margin: '0 4px' }} />
              )}

              {/* Botón SVG: Ver Valores (Oculto en dispositivos móviles) */}
              {!isMobile && (
                <button
                  type="button"
                  onClick={() => setShowChartValues(prev => !prev)}
                  className="btn-show-values"
                  style={{
                    padding: '6px 10px',
                    borderRadius: '8px',
                    border: showChartValues ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                    background: showChartValues ? '#2563eb' : '#ffffff',
                    color: showChartValues ? '#ffffff' : '#475569',
                    cursor: 'pointer',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'all 0.2s ease',
                    boxShadow: showChartValues ? '0 2px 8px rgba(37, 99, 235, 0.25)' : 'none'
                  }}
                  title={showChartValues ? (isEn ? "Hide values" : "Ocultar valores numéricos") : (isEn ? "Show values" : "Ver valores numéricos")}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16" strokeLinecap="round" strokeLinejoin="round">
                    <line x1="4" y1="9" x2="20" y2="9" />
                    <line x1="4" y1="15" x2="20" y2="15" />
                    <line x1="10" y1="3" x2="8" y2="21" />
                    <line x1="16" y1="3" x2="14" y2="21" />
                  </svg>
                </button>
              )}

              {/* Botón SVG: Modo Líneas (Un sólo botón con dos modos: Sombreado 'area' / Sin sombra 'line') */}
              <button
                type="button"
                onClick={() => {
                  if (chartVisualType === 'area') {
                    setChartVisualType('line');
                  } else {
                    setChartVisualType('area');
                  }
                }}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: (chartVisualType === 'area' || chartVisualType === 'line') ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                  background: (chartVisualType === 'area' || chartVisualType === 'line') ? '#2563eb' : '#ffffff',
                  color: (chartVisualType === 'area' || chartVisualType === 'line') ? '#ffffff' : '#475569',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease',
                  boxShadow: (chartVisualType === 'area' || chartVisualType === 'line') ? '0 2px 8px rgba(37, 99, 235, 0.25)' : 'none'
                }}
              >
                {chartVisualType === 'area' ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
                    <path d="M3 3v18h18" />
                    <path d="M7 15l4-5 4 3 5-7v9H7z" fill="currentColor" fillOpacity="0.35" />
                    <path d="M7 15l4-5 4 3 5-7" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                    <path d="M3 3v18h18" />
                    <polyline points="6 15 11 9 15 13 21 6" />
                  </svg>
                )}
              </button>

              {/* Botón SVG: Barras */}
              <button
                type="button"
                onClick={() => setChartVisualType('bar')}
                style={{
                  padding: '6px 10px',
                  borderRadius: '8px',
                  border: chartVisualType === 'bar' ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                  background: chartVisualType === 'bar' ? '#2563eb' : '#ffffff',
                  color: chartVisualType === 'bar' ? '#ffffff' : '#475569',
                  cursor: 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  transition: 'all 0.2s ease',
                  boxShadow: chartVisualType === 'bar' ? '0 2px 8px rgba(37, 99, 235, 0.25)' : 'none'
                }}
                title={isEn ? "Bar Chart" : "Gráfico de Barras"}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
                  <rect x="5" y="11" width="3" height="9" rx="1" fill="currentColor" fillOpacity="0.3" />
                  <rect x="11" y="6" width="3" height="14" rx="1" fill="currentColor" fillOpacity="0.3" />
                  <rect x="17" y="14" width="3" height="6" rx="1" fill="currentColor" fillOpacity="0.3" />
                  <path d="M3 21h18" />
                </svg>
              </button>
            </div>
          </div>

          {/* Lista de Variables en una Sola Línea con Scroll Horizontal Garantizado */}
          <div className="custom-horizontal-scrollbar" style={{
            display: 'flex',
            flexWrap: 'nowrap',
            overflowX: 'auto',
            gap: '8px',
            alignItems: 'center',
            paddingBottom: '10px',
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
            WebkitOverflowScrolling: 'touch',
            scrollbarWidth: 'auto',
            scrollbarColor: '#cbd5e1 #f1f5f9'
          }}>
            {filteredLecturas.length > 0 ? (
              filteredLecturas.map((l, idx) => {
                const isChecked = Boolean(activeVariables[l.unique_key]);
                const lUnitNorm = getUnitNormalized(l.unidad);
                const isSameUnit = !activeCheckedUnit || lUnitNorm === activeCheckedUnit;
                const isBlocked = selectMode === 'by_unit' && !isChecked && !isSameUnit;
                const palette = ['#10b981', '#3b82f6', '#f97316', '#8b5cf6', '#ec4899', '#06b6d4', '#eab308', '#6366f1'];
                const mainColor = palette[idx % palette.length];
                const sensorName = getSensorName(l);

                const tooltipText = isBlocked
                  ? (isEn ? `Different measurement units (${l.unidad} vs ${activeCheckedUnit})` : `Unidades de medidas diferentes (${l.unidad} vs ${activeCheckedUnit})`)
                  : (isByUnitMode || isSeveralMode)
                    ? (isChecked
                      ? (isEn ? 'Click to deselect variable' : 'Click para desmarcar variable')
                      : (isEn ? 'Click to select variable' : 'Click para seleccionar variable'))
                    : (isEn ? `Show ${getMetricName(l)} (${l.unidad})` : `Mostrar ${getMetricName(l)} (${l.unidad})`);

                return (
                  <button
                    key={l.unique_key || idx}
                    type="button"
                    disabled={isBlocked}
                    onClick={() => !isBlocked && handleToggleVarKey(l.unique_key)}
                    title={getSensorName(l) ? `Sensor: ${getSensorName(l)}` : tooltipText}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '8px',
                      padding: '6px 14px',
                      borderRadius: '20px',
                      border: `1.5px solid ${isBlocked ? '#cbd5e1' : isChecked ? mainColor : '#cbd5e1'}`,
                      background: isBlocked ? '#f8fafc' : isChecked ? `${mainColor}14` : '#ffffff',
                      color: isBlocked ? '#94a3b8' : isChecked ? '#262626' : '#475569',
                      fontSize: '0.83rem',
                      fontWeight: isChecked ? 800 : 600,
                      cursor: isBlocked ? 'not-allowed' : 'pointer',
                      opacity: isBlocked ? 0.6 : 1,
                      boxShadow: isChecked ? `0 2px 6px ${mainColor}25` : 'none',
                      transition: 'all 0.2s ease',
                      flexShrink: 0,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    {/* El cuadradito de selección aparece cuando "Marcar por unidad" o "Marcar varias" está ACTIVO */}
                    {(isByUnitMode || isSeveralMode) ? (
                      <span style={{ width: '16px', height: '16px', borderRadius: '4px', border: `1.5px solid ${isBlocked ? '#cbd5e1' : isChecked ? mainColor : '#94a3b8'}`, background: isBlocked ? '#f1f5f9' : isChecked ? mainColor : '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', fontSize: '10px', fontWeight: 900 }}>
                        {isChecked ? '✓' : isBlocked ? '✕' : ''}
                      </span>
                    ) : (
                      <span style={{ width: '8px', height: '8px', borderRadius: '50%', background: isBlocked ? '#cbd5e1' : mainColor, flexShrink: 0 }} />
                    )}
                    <span>
                      {getMetricName(l)}{' '}
                      <UnitSwitcherBadge
                        metricItem={l}
                        selectedUnitMap={selectedUnitMap}
                        setSelectedUnitMap={setSelectedUnitMap}
                        presets={metricasPresets}
                        isEn={isEn}
                        withParentheses={true}
                      />
                    </span>
                  </button>
                );
              })
            ) : (
              <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic' }}>
                {isEn ? 'This node has no registered telemetry variables.' : 'Este nodo no tiene variables de telemetría registradas.'}
              </span>
            )}
          </div>
        </div>

        {/* Contenedor del Gráfico Recharts - Sin restricción de scroll vertical propio salvo en fullscreen */}
        <div style={{ width: '100%', maxWidth: '100%', minWidth: 0, height: isChartFullscreen ? 'calc(100vh - 200px)' : 'auto', maxHeight: isChartFullscreen ? 'calc(100vh - 200px)' : 'none', overflowY: isChartFullscreen ? 'auto' : 'visible' }}>
          {appliedSelections.length === 0 ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '320px', background: '#f8fafc', borderRadius: '12px', border: '2px dashed #cbd5e1', color: '#64748b', gap: '12px', padding: '2rem', textAlign: 'center' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" width="48" height="48"><path d="M3 3v18h18" /><path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3" strokeDasharray="3 3" /><circle cx="12" cy="12" r="9" stroke="#cbd5e1" strokeDasharray="2 2" /></svg>
              <div>
                <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f2c59' }}>{isEn ? 'No variables selected' : 'Sin variables seleccionadas'}</h4>
                <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: '#64748b' }}>{isEn ? 'Check one or more variables above to visualize.' : 'Marca una o varias variables arriba para visualizar sus gráficos.'}</p>
              </div>
            </div>
          ) : (!hasValidChartData || visibleChartData.length === 0) ? (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '320px', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #cbd5e1', color: '#64748b', gap: '10px', padding: '2rem', textAlign: 'center' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" width="44" height="44">
                <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
                <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
              </svg>
              <div>
                {selectedMetricHasDbHistory && !showLastReadingOffline && !isConnected ? (
                  <>
                    <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f2c59' }}>
                      {isEn ? 'Last Recorded Reading Available' : 'Última Lectura Registrada Disponible'}
                    </h4>
                    <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                      {isEn ? 'This metric has readings stored in the database. Click below to view the last reading across the interface.' : 'Esta métrica tiene lecturas almacenadas en la base de datos. Haz clic abajo para cargar la última lectura en toda la interfaz.'}
                    </p>
                    <button
                      type="button"
                      onClick={() => setShowLastReadingOffline(true)}
                      style={{
                        marginTop: '10px',
                        padding: '7px 16px',
                        borderRadius: '8px',
                        background: '#2563eb',
                        color: '#ffffff',
                        fontWeight: 700,
                        border: 'none',
                        cursor: 'pointer',
                        fontSize: '0.82rem',
                        boxShadow: '0 2px 8px rgba(37, 99, 235, 0.25)',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      {isEn ? 'View Last Reading' : 'Ver última lectura'}
                    </button>
                  </>
                ) : (
                  <>
                    <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#0f2c59' }}>
                      {isEn ? 'No data registered for this metric' : 'Sin lecturas registradas para esta métrica'}
                    </h4>
                    <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                      {isEn ? 'This node has not emitted telemetry readings for the selected metric.' : 'Este nodo no ha emitido lecturas de telemetría para la métrica seleccionada.'}
                    </p>
                  </>
                )}
              </div>
            </div>
          ) : (
            <div style={{
              display: selectMode === 'several' && appliedSelections.length > 1 ? 'grid' : 'flex',
              gridTemplateColumns: selectMode === 'several' && appliedSelections.length > 1 ? 'repeat(auto-fit, minmax(440px, 1fr))' : '1fr',
              flexDirection: 'column',
              gap: '1.25rem',
              width: '100%'
            }}>
              {(() => {
                const palette = ['#10b981', '#3b82f6', '#f97316', '#8b5cf6', '#ec4899', '#06b6d4', '#eab308', '#6366f1'];
                const paddedChartData = (() => {
                  if (!visibleChartData || visibleChartData.length === 0) return [];
                  const first = visibleChartData[0];
                  const last = visibleChartData[visibleChartData.length - 1];
                  return [{ ...first, time: '__start_pad__', isPadding: true, hideLabel: true }, ...visibleChartData, { ...last, time: '__end_pad__', isPadding: true, hideLabel: true }];
                })();
                const visLen = paddedChartData.length;
                const realTicks = visibleChartData ? visibleChartData.map(d => d.time).filter(t => t && !t.startsWith('__')) : [];

                const getYDomainMax = (max) => {
                  if (!max || max <= 0) return 10;
                  const padded = max * 1.25;
                  if (padded <= 10) return 10;
                  if (padded <= 20) return 20;
                  if (padded <= 40) return 40;
                  if (padded <= 60) return 60;
                  if (padded <= 100) return Math.ceil(padded / 20) * 20;
                  return Math.ceil(padded / 50) * 50;
                };

                const renderDot = (props, targetDataKey) => {
                  const { cx, cy, stroke, color, payload, entry } = props;
                  if (!cx || !cy) return null;
                  const itemData = entry || payload;
                  if (itemData?.isPadding || itemData?.hideLabel || itemData?.time === '__start_pad__' || itemData?.time === '__end_pad__' || (typeof itemData?.time === 'string' && itemData.time.startsWith('__'))) {
                    return null;
                  }
                  const strokeColor = stroke || color || '#10b981';
                  const val = targetDataKey ? itemData?.[targetDataKey] : undefined;

                  return (
                    <g>
                      <circle cx={cx} cy={cy} r={5} fill="#ffffff" strokeWidth={2.2} stroke={strokeColor} fillOpacity={1} />
                      {showChartValues && val !== undefined && val !== null && (
                        <text
                          x={cx}
                          y={cy - 14}
                          fill="#475569"
                          fontSize="11"
                          fontWeight="700"
                          textAnchor="middle"
                        >
                          {formatDecimalValue(val)}
                        </text>
                      )}
                    </g>
                  );
                };

                const renderCustomBarLabel = (props) => {
                  const { x, y, width, height, value } = props;
                  if (!showChartValues || value === undefined || value === null || value === '') return null;
                  const formattedVal = typeof value === 'number' ? formatDecimalValue(value) : String(value);

                  const isRotate = (width < 45 || height < 35);
                  const cx = x + width / 2;
                  const cy = height > 25 ? y + height / 2 : y + 12;

                  if (isRotate) {
                    return (
                      <g transform={`translate(${cx}, ${cy}) rotate(-90)`}>
                        <text
                          x={0}
                          y={0}
                          fill="#ffffff"
                          fontSize="11"
                          fontWeight="800"
                          textAnchor="middle"
                          dominantBaseline="central"
                          style={{ filter: 'drop-shadow(0px 1px 2px rgba(0,0,0,0.85))' }}
                        >
                          {formattedVal}
                        </text>
                      </g>
                    );
                  }

                  return (
                    <text
                      x={cx}
                      y={cy}
                      fill="#ffffff"
                      fontSize="11"
                      fontWeight="800"
                      textAnchor="middle"
                      dominantBaseline="central"
                      style={{ filter: 'drop-shadow(0px 1px 2px rgba(0,0,0,0.85))' }}
                    >
                      {formattedVal}
                    </text>
                  );
                };

                const renderActiveDot = (props) => {
                  const { cx, cy, stroke, fill, color, payload, entry } = props;
                  if (!cx || !cy) return null;
                  const itemData = entry || payload;
                  if (itemData?.isPadding || itemData?.hideLabel || itemData?.time === '__start_pad__' || itemData?.time === '__end_pad__' || (typeof itemData?.time === 'string' && itemData.time.startsWith('__'))) {
                    return null;
                  }
                  const activeColor = (stroke && stroke !== '#ffffff') ? stroke : ((color && color !== '#ffffff') ? color : ((fill && fill !== '#ffffff') ? fill : '#10b981'));
                  return <circle cx={cx} cy={cy} r={7.5} fill={activeColor} strokeWidth={2} stroke="#ffffff" fillOpacity={1} />;
                };

                const renderCustomTooltip = (props) => {
                  const { active, payload, label } = props;
                  if (!active || !payload || !payload.length) return null;
                  if (typeof label === 'string' && label.startsWith('__')) return null;
                  const firstData = payload[0]?.payload;
                  if (firstData?.hideLabel || firstData?.isPadding || firstData?.time === '__start_pad__' || firstData?.time === '__end_pad__') return null;

                  return (
                    <div style={{ borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 10px 25px -5px rgba(0,0,0,0.15)', background: '#ffffff', padding: '8px 12px', fontWeight: 700 }}>
                      <div style={{ fontWeight: 800, color: '#0f2c59', marginBottom: '6px', fontSize: '0.88rem' }}>{label}</div>
                      {payload.map((entry, idx) => {
                        const unitStr = entry.unit ? ` ${entry.unit}` : '';
                        const entryColor = entry.color || entry.stroke || entry.fill || '#10b981';
                        const formattedVal = entry.value !== undefined && entry.value !== null && !isNaN(entry.value)
                          ? formatDecimalValue(entry.value)
                          : entry.value;

                        return (
                          <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: entryColor, fontSize: '0.85rem', fontWeight: 800, marginTop: '3px' }}>
                            <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: entryColor, flexShrink: 0 }}></span>
                            <span>{`${formattedVal}${unitStr}`}</span>
                          </div>
                        );
                      })}
                    </div>
                  );
                };

                const renderCustomXAxisTick = (props) => {
                  const { x, y, payload } = props;
                  const val = payload?.value;
                  if (!val || val === '__start_pad__' || val === '__end_pad__' || (typeof val === 'string' && val.startsWith('__'))) {
                    return null;
                  }
                  return (
                    <g transform={`translate(${x},${y})`}>
                      <text
                        x={0}
                        y={0}
                        dy={10}
                        transform="rotate(-35)"
                        fill="#475569"
                        fontSize="11"
                        fontWeight="600"
                        textAnchor="end"
                      >
                        {val}
                      </text>
                    </g>
                  );
                };

                const renderCustomYAxisTick = (unitStr, color) => (props) => {
                  const { x, y, payload, index, visibleTicksCount, orientation } = props;
                  const isRight = orientation === 'right';
                  const isTopTick = visibleTicksCount > 0 && index === visibleTicksCount - 1;
                  const labelText = (isRight && selectMode === 'by_unit') ? '' : unitStr;
                  return (
                    <g transform={`translate(${x},${y})`}>
                      {isTopTick && labelText && (
                        <text
                          x={isRight ? 6 : -38}
                          y={0}
                          dy={-16}
                          textAnchor="start"
                          fill={color || '#475569'}
                          fontSize={12}
                          fontWeight={700}
                        >
                          {labelText}
                        </text>
                      )}
                      {!isTopTick && (
                        <>
                          <line
                            x1={isRight ? -6 : 2}
                            y1={0}
                            x2={isRight ? -2 : 6}
                            y2={0}
                            stroke="#475569"
                            strokeWidth={1.5}
                          />
                          <text
                            x={isRight ? 8 : -8}
                            y={0}
                            dy={4}
                            textAnchor={isRight ? 'start' : 'end'}
                            fill={color || '#475569'}
                            fontSize={11}
                            fontWeight={600}
                          >
                            {payload.value}
                          </text>
                        </>
                      )}
                    </g>
                  );
                };

                // Si selectMode es 'several', se renderizan tarjetas de gráfico independientes (2 por fila)
                if (selectMode === 'several') {
                  return appliedSelections.map((sel, idx) => {
                    const origIdx = filteredLecturas.findIndex(l => l.unique_key === sel.unique_key);
                    const color = origIdx >= 0 ? palette[origIdx % palette.length] : palette[idx % palette.length];
                    const dataKeyWithSerial = `${sel.serial_number}_${sel.clave_mqtt}`;
                    const dataKeyToUse = visibleChartData.some(d => d[sel.unique_key] !== undefined)
                      ? sel.unique_key
                      : (visibleChartData.some(d => d[dataKeyWithSerial] !== undefined) ? dataKeyWithSerial : sel.clave_mqtt);

                    const currentSelUnit = resolveConvertedValueAndUnit(null, sel, selectedUnitMap, metricasPresets).unitStr || sel.unidad;
                    const metricLabel = `${sel.nombre_var}${currentSelUnit ? ` (${currentSelUnit})` : ''}`;

                    return (
                      <div
                        key={sel.unique_key || idx}
                        style={{
                          width: '100%',
                          background: '#ffffff',
                          borderRadius: '12px',
                          border: '1.5px solid #e2e8f0',
                          padding: '1rem 1.25rem',
                          boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                          boxSizing: 'border-box'
                        }}
                      >
                        {/* Gráfica individual de la métrica */}
                        <div style={{ width: '100%', height: isChartFullscreen ? '420px' : '380px', position: 'relative' }}>
                          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                            {chartVisualType === 'area' ? (
                              <AreaChart data={paddedChartData} margin={{ top: 25, right: 20, left: 12, bottom: 40 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={true} stroke="#f1f5f9" />
                                <XAxis dataKey="time" ticks={realTicks} interval={0} minTickGap={0} height={55} padding={{ left: 0, right: 0 }} tick={renderCustomXAxisTick} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={{ stroke: '#475569', strokeWidth: 1.5 }} />
                                <YAxis orientation="left" tickCount={6} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={false} width={65} domain={[(dataMin) => (dataMin < 0 ? Math.floor(dataMin * 1.1) : 0), (dataMax) => getYDomainMax(dataMax)]} tick={renderCustomYAxisTick(metricLabel, color)} />
                                <Tooltip content={renderCustomTooltip} cursor={{ stroke: '#2563eb', strokeWidth: 1.5, strokeDasharray: '4 4' }} />
                                <Legend verticalAlign="bottom" height={45} wrapperStyle={{ fontSize: '0.85rem', fontWeight: 700, color: '#475569', paddingTop: '10px' }} formatter={(val) => <span style={{ color: '#475569', fontWeight: 700 }}>{val}</span>} />
                                <Area
                                  key={sel.unique_key}
                                  unit={currentSelUnit}
                                  connectNulls={true}
                                  type="monotone"
                                  name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                                  dataKey={dataKeyToUse}
                                  stroke={color}
                                  fillOpacity={0.2}
                                  fill={color}
                                  strokeWidth={2.5}
                                  dot={(props) => renderDot(props, dataKeyToUse)}
                                  activeDot={(props) => renderActiveDot({ ...props, stroke: color, color, dataLength: visLen })}
                                  isAnimationActive={false}
                                />
                              </AreaChart>
                            ) : chartVisualType === 'bar' ? (
                              <BarChart data={visibleChartData} margin={{ top: 25, right: 20, left: 12, bottom: 40 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={true} stroke="#f1f5f9" />
                                <XAxis dataKey="time" ticks={realTicks} interval={0} minTickGap={0} height={55} padding={{ left: 0, right: 0 }} tick={renderCustomXAxisTick} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={{ stroke: '#475569', strokeWidth: 1.5 }} />
                                <YAxis orientation="left" tickCount={6} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={false} width={65} domain={[(dataMin) => (dataMin < 0 ? Math.floor(dataMin * 1.1) : 0), (dataMax) => getYDomainMax(dataMax)]} tick={renderCustomYAxisTick(metricLabel, color)} />
                                <Tooltip content={renderCustomTooltip} cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }} />
                                <Legend verticalAlign="bottom" height={45} wrapperStyle={{ fontSize: '0.85rem', fontWeight: 700, color: '#475569', paddingTop: '10px' }} formatter={(val) => <span style={{ color: '#475569', fontWeight: 700 }}>{val}</span>} />
                                <Bar
                                  key={sel.unique_key}
                                  unit={currentSelUnit}
                                  name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                                  dataKey={dataKeyToUse}
                                  fill={color}
                                  radius={[4, 4, 0, 0]}
                                  activeBar={{ stroke: '#0f2c59', strokeWidth: 2, fillOpacity: 0.95 }}
                                  isAnimationActive={false}
                                >
                                  {showChartValues && (
                                    <LabelList dataKey={dataKeyToUse} position="top" fill="#475569" fontSize={11} fontWeight={700} dy={-6} formatter={(val) => (val !== undefined && val !== null ? (typeof val === 'number' ? formatDecimalValue(val) : val) : '')} />
                                  )}
                                </Bar>
                              </BarChart>
                            ) : (
                              <LineChart data={paddedChartData} margin={{ top: 25, right: 20, left: 12, bottom: 40 }}>
                                <CartesianGrid strokeDasharray="3 3" vertical={true} stroke="#f1f5f9" />
                                <XAxis dataKey="time" ticks={realTicks} interval={0} minTickGap={0} height={55} padding={{ left: 0, right: 0 }} tick={renderCustomXAxisTick} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={{ stroke: '#475569', strokeWidth: 1.5 }} />
                                <YAxis orientation="left" tickCount={6} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={false} width={65} domain={[(dataMin) => (dataMin < 0 ? Math.floor(dataMin * 1.1) : 0), (dataMax) => getYDomainMax(dataMax)]} tick={renderCustomYAxisTick(metricLabel, color)} />
                                <Tooltip content={renderCustomTooltip} cursor={{ stroke: '#2563eb', strokeWidth: 1.5, strokeDasharray: '4 4' }} />
                                <Legend verticalAlign="bottom" height={45} wrapperStyle={{ fontSize: '0.85rem', fontWeight: 700, color: '#475569', paddingTop: '10px' }} formatter={(val) => <span style={{ color: '#475569', fontWeight: 700 }}>{val}</span>} />
                                <Line
                                  key={sel.unique_key}
                                  unit={currentSelUnit}
                                  connectNulls={true}
                                  type="monotone"
                                  name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                                  dataKey={dataKeyToUse}
                                  stroke={color}
                                  strokeWidth={2.5}
                                  dot={(props) => renderDot(props, dataKeyToUse)}
                                  activeDot={(props) => renderActiveDot({ ...props, stroke: color, color, dataLength: visLen })}
                                  isAnimationActive={false}
                                />
                              </LineChart>
                            )}
                          </ResponsiveContainer>
                        </div>
                      </div>
                    );
                  });
                }

                // En modo 'single' o 'by_unit', todas las métricas seleccionadas se muestran en UN ÚNICO GRÁFICO COMBINADO
                const firstSel = appliedSelections[0];
                const firstUnit = firstSel ? (resolveConvertedValueAndUnit(null, firstSel, selectedUnitMap, metricasPresets).unitStr || firstSel.unidad || '') : '';
                const uniqueMetricNames = Array.from(new Set(appliedSelections.map(s => s.nombre_var)));
                const mainMetricLabel = uniqueMetricNames.join(' / ') + (firstUnit ? ` (${firstUnit})` : '');

                return (
                  <div
                    style={{
                      width: '100%',
                      background: '#ffffff',
                      borderRadius: '12px',
                      border: '1.5px solid #e2e8f0',
                      padding: '1rem 1.25rem',
                      boxShadow: '0 2px 8px rgba(0,0,0,0.03)',
                      boxSizing: 'border-box'
                    }}
                  >
                    {/* Gráfico Único Combinado */}
                    {(() => {
                      const seriesMaxes = appliedSelections.map((sel) => {
                        const dataKeyWithSerial = `${sel.serial_number}_${sel.clave_mqtt}`;
                        const dk = visibleChartData.some(d => d[sel.unique_key] !== undefined)
                          ? sel.unique_key
                          : (visibleChartData.some(d => d[dataKeyWithSerial] !== undefined) ? dataKeyWithSerial : sel.clave_mqtt);
                        const vals = visibleChartData.map(d => Number(d[dk])).filter(v => !isNaN(v));
                        return vals.length ? Math.max(...vals.map(Math.abs)) : 0;
                      });
                      const minMax = seriesMaxes.length > 1 ? Math.min(...seriesMaxes.filter(v => v > 0), Infinity) : 0;
                      const maxMax = seriesMaxes.length > 1 ? Math.max(...seriesMaxes) : 0;
                      const hasDualAxis = appliedSelections.length > 1 && minMax > 0 && maxMax / minMax >= 5;
                      const leftUnitLabel = selectMode === 'by_unit'
                        ? `(${resolveConvertedValueAndUnit(null, appliedSelections[0], selectedUnitMap, metricasPresets).unitStr || appliedSelections[0]?.unidad || ''})`
                        : mainMetricLabel;

                      return (
                    <div style={{ width: '100%', height: isChartFullscreen ? '480px' : '400px', position: 'relative' }}>
                      <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                        {chartVisualType === 'area' ? (
                          <AreaChart data={paddedChartData} margin={{ top: 25, right: hasDualAxis ? 28 : 20, left: 12, bottom: 40 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={true} stroke="#f1f5f9" />
                            <XAxis dataKey="time" ticks={realTicks} interval={0} minTickGap={0} height={55} padding={{ left: 0, right: 0 }} tick={renderCustomXAxisTick} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={{ stroke: '#475569', strokeWidth: 1.5 }} />
                            <YAxis yAxisId="left" orientation="left" tickCount={6} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={false} width={65} domain={[(dataMin) => (dataMin < 0 ? Math.floor(dataMin * 1.1) : 0), (dataMax) => getYDomainMax(dataMax)]} tick={renderCustomYAxisTick(leftUnitLabel, '#475569')} />
                            {hasDualAxis && <YAxis yAxisId="right" orientation="right" tickCount={6} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={false} width={60} domain={[(dataMin) => (dataMin < 0 ? Math.floor(dataMin * 1.1) : 0), (dataMax) => getYDomainMax(dataMax)]} tick={renderCustomYAxisTick('', '#f97316')} />}
                            <Tooltip content={renderCustomTooltip} cursor={{ stroke: '#2563eb', strokeWidth: 1.5, strokeDasharray: '4 4' }} />
                            <Legend verticalAlign="bottom" height={45} wrapperStyle={{ fontSize: '0.85rem', fontWeight: 700, color: '#475569', paddingTop: '10px' }} formatter={(val) => <span style={{ color: '#475569', fontWeight: 700 }}>{val}</span>} />
                            {appliedSelections.map((sel, idx) => {
                              const origIdx = filteredLecturas.findIndex(l => l.unique_key === sel.unique_key);
                              const color = origIdx >= 0 ? palette[origIdx % palette.length] : palette[idx % palette.length];
                              const dataKeyWithSerial = `${sel.serial_number}_${sel.clave_mqtt}`;
                              const dataKeyToUse = visibleChartData.some(d => d[sel.unique_key] !== undefined)
                                ? sel.unique_key
                                : (visibleChartData.some(d => d[dataKeyWithSerial] !== undefined) ? dataKeyWithSerial : sel.clave_mqtt);
                              const currentSelUnit = resolveConvertedValueAndUnit(null, sel, selectedUnitMap, metricasPresets).unitStr || sel.unidad;
                              const axisId = hasDualAxis && seriesMaxes[idx] > minMax * 2.5 ? 'right' : 'left';

                              return (
                                <Area
                                  key={sel.unique_key || idx}
                                  yAxisId={axisId}
                                  unit={currentSelUnit}
                                  connectNulls={true}
                                  type="monotone"
                                  name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                                  dataKey={dataKeyToUse}
                                  stroke={color}
                                  fillOpacity={0.15}
                                  fill={color}
                                  strokeWidth={2.5}
                                  dot={(props) => {
                                    if (hasDualAxis && ((axisId === 'left' && props.index === 0) || (axisId === 'right' && props.index === visLen - 1)) && props.cx != null && props.cy != null) {
                                      return <circle key={`edge-dot-${axisId}-${props.index}`} cx={props.cx} cy={props.cy} r={5.5} fill={color} stroke="#ffffff" strokeWidth={1.5} />;
                                    }
                                    return renderDot(props, dataKeyToUse);
                                  }}
                                  activeDot={(props) => renderActiveDot({ ...props, stroke: color, color, dataLength: visLen })}
                                  isAnimationActive={false}
                                />
                              );
                            })}
                          </AreaChart>
                        ) : chartVisualType === 'bar' ? (
                          <BarChart data={visibleChartData} margin={{ top: 25, right: 20, left: 12, bottom: 40 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={true} stroke="#f1f5f9" />
                            <XAxis dataKey="time" ticks={realTicks} interval={0} minTickGap={0} height={55} padding={{ left: 0, right: 0 }} tick={renderCustomXAxisTick} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={{ stroke: '#475569', strokeWidth: 1.5 }} />
                            <YAxis orientation="left" tickCount={6} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={false} width={65} domain={[(dataMin) => (dataMin < 0 ? Math.floor(dataMin * 1.1) : 0), (dataMax) => getYDomainMax(dataMax)]} tick={renderCustomYAxisTick(leftUnitLabel, '#475569')} />
                            <Tooltip content={renderCustomTooltip} cursor={{ fill: 'rgba(37, 99, 235, 0.06)' }} />
                            <Legend verticalAlign="bottom" height={45} wrapperStyle={{ fontSize: '0.85rem', fontWeight: 700, color: '#475569', paddingTop: '10px' }} formatter={(val) => <span style={{ color: '#475569', fontWeight: 700 }}>{val}</span>} />
                            {appliedSelections.map((sel, idx) => {
                              const origIdx = filteredLecturas.findIndex(l => l.unique_key === sel.unique_key);
                              const color = origIdx >= 0 ? palette[origIdx % palette.length] : palette[idx % palette.length];
                              const dataKeyWithSerial = `${sel.serial_number}_${sel.clave_mqtt}`;
                              const dataKeyToUse = visibleChartData.some(d => d[sel.unique_key] !== undefined)
                                ? sel.unique_key
                                : (visibleChartData.some(d => d[dataKeyWithSerial] !== undefined) ? dataKeyWithSerial : sel.clave_mqtt);
                              const currentSelUnit = resolveConvertedValueAndUnit(null, sel, selectedUnitMap, metricasPresets).unitStr || sel.unidad;

                              return (
                                <Bar
                                  key={sel.unique_key || idx}
                                  unit={currentSelUnit}
                                  name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                                  dataKey={dataKeyToUse}
                                  fill={color}
                                  radius={[4, 4, 0, 0]}
                                  activeBar={{ stroke: '#0f2c59', strokeWidth: 2, fillOpacity: 0.95 }}
                                  isAnimationActive={false}
                                >
                                  {showChartValues && (
                                    <LabelList dataKey={dataKeyToUse} position="top" fill="#475569" fontSize={11} fontWeight={700} dy={-6} formatter={(val) => (val !== undefined && val !== null ? (typeof val === 'number' ? formatDecimalValue(val) : val) : '')} />
                                  )}
                                </Bar>
                              );
                            })}
                          </BarChart>
                        ) : (
                          <LineChart data={paddedChartData} margin={{ top: 25, right: hasDualAxis ? 28 : 20, left: 12, bottom: 40 }}>
                            <CartesianGrid strokeDasharray="3 3" vertical={true} stroke="#f1f5f9" />
                            <XAxis dataKey="time" ticks={realTicks} interval={0} minTickGap={0} height={55} padding={{ left: 0, right: 0 }} tick={renderCustomXAxisTick} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={{ stroke: '#475569', strokeWidth: 1.5 }} />
                            <YAxis yAxisId="left" orientation="left" tickCount={6} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={false} width={65} domain={[(dataMin) => (dataMin < 0 ? Math.floor(dataMin * 1.1) : 0), (dataMax) => getYDomainMax(dataMax)]} tick={renderCustomYAxisTick(leftUnitLabel, '#475569')} />
                            {hasDualAxis && <YAxis yAxisId="right" orientation="right" tickCount={6} axisLine={{ stroke: '#475569', strokeWidth: 1.5 }} tickLine={false} width={60} domain={[(dataMin) => (dataMin < 0 ? Math.floor(dataMin * 1.1) : 0), (dataMax) => getYDomainMax(dataMax)]} tick={renderCustomYAxisTick('', '#f97316')} />}
                            <Tooltip content={renderCustomTooltip} cursor={{ stroke: '#2563eb', strokeWidth: 1.5, strokeDasharray: '4 4' }} />
                            <Legend verticalAlign="bottom" height={45} wrapperStyle={{ fontSize: '0.85rem', fontWeight: 700, color: '#475569', paddingTop: '10px' }} formatter={(val) => <span style={{ color: '#475569', fontWeight: 700 }}>{val}</span>} />
                            {appliedSelections.map((sel, idx) => {
                              const origIdx = filteredLecturas.findIndex(l => l.unique_key === sel.unique_key);
                              const color = origIdx >= 0 ? palette[origIdx % palette.length] : palette[idx % palette.length];
                              const dataKeyWithSerial = `${sel.serial_number}_${sel.clave_mqtt}`;
                              const dataKeyToUse = visibleChartData.some(d => d[sel.unique_key] !== undefined)
                                ? sel.unique_key
                                : (visibleChartData.some(d => d[dataKeyWithSerial] !== undefined) ? dataKeyWithSerial : sel.clave_mqtt);
                              const currentSelUnit = resolveConvertedValueAndUnit(null, sel, selectedUnitMap, metricasPresets).unitStr || sel.unidad;
                              const axisId = hasDualAxis && seriesMaxes[idx] > minMax * 2.5 ? 'right' : 'left';

                              return (
                                <Line
                                  key={sel.unique_key || idx}
                                  yAxisId={axisId}
                                  unit={currentSelUnit}
                                  connectNulls={true}
                                  type="monotone"
                                  name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                                  dataKey={dataKeyToUse}
                                  stroke={color}
                                  strokeWidth={2.5}
                                  dot={(props) => {
                                    if (hasDualAxis && ((axisId === 'left' && props.index === 0) || (axisId === 'right' && props.index === visLen - 1)) && props.cx != null && props.cy != null) {
                                      return <circle key={`line-edge-dot-${axisId}-${props.index}`} cx={props.cx} cy={props.cy} r={5.5} fill={color} stroke="#ffffff" strokeWidth={1.5} />;
                                    }
                                    return renderDot(props, dataKeyToUse);
                                  }}
                                  activeDot={(props) => renderActiveDot({ ...props, stroke: color, color, dataLength: visLen })}
                                  isAnimationActive={false}
                                />
                              );
                            })}
                          </LineChart>
                        )}
                      </ResponsiveContainer>
                    </div>
                      );
                    })()}
                  </div>
                );
              })()}
            </div>
          )}
        </div>

      </div>
      )}

      {/* 5. TABLES GRID */}
      <div className="monitor-tables-grid">

        {/* Resumen Estadístico */}
        <div className="monitor-table-card">
          <h3 style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px' }}>
            <span>{isEn ? `Statistical Summary (${targetDateLabel})` : `Resumen Estadístico (${targetDateLabel})`}</span>
            {!isLoadingNodos && !isLoadingHistory && targetHistory.length === 0 && (
              <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#dc2626', background: '#fef2f2', border: '1px solid #fca5a5', padding: '3px 10px', borderRadius: '8px', display: 'inline-block' }}>
                {isEn ? 'No data received for this period.' : 'No se ha recibido ninguna data para este periodo.'}
              </span>
            )}
          </h3>
          <div style={{ overflowX: 'auto' }}>
            <table className="styled-table">
              <thead>
                <tr>
                  <th>{isEn ? 'Metric' : 'Métrica'}</th>
                  <th>{isEn ? 'Average' : 'Promedio'}</th>
                  <th>{isEn ? 'Maximum' : 'Máximo'}</th>
                  <th>{isEn ? 'Minimum' : 'Mínimo'}</th>
                  <th>{isEn ? 'Stability' : 'Estabilidad'}</th>
                </tr>
              </thead>
              <tbody>
                {isLoadingNodos || isLoadingHistory ? (
                  [1, 2].map(i => (
                    <tr key={i}>
                      <td><div className="skeleton skeleton-text" style={{ width: '120px' }}></div></td>
                      <td><div className="skeleton skeleton-text" style={{ width: '40px', margin: '0 auto' }}></div></td>
                      <td><div className="skeleton skeleton-text" style={{ width: '40px', margin: '0 auto' }}></div></td>
                      <td><div className="skeleton skeleton-text" style={{ width: '40px', margin: '0 auto' }}></div></td>
                      <td><div className="skeleton skeleton-button" style={{ margin: '0 auto' }}></div></td>
                    </tr>
                  ))
                ) : filteredLecturas.length > 0 ? (
                  filteredLecturas.map((l, i) => {
                    const theme = getTheme(l.data_type, l.icono);
                    const st = stats?.[l.data_type];
                    const hasDataTarget = targetHistory.length > 0;
                    return (
                      <tr key={i}>
                        <td style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                          <div className="kpi-icon-wrapper" style={{ width: '24px', height: '24px', background: 'transparent', border: 'none', borderRadius: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            {l.symbol_image || l.icono ? (
                              <img
                                src={formatImageUrl(l.symbol_image || l.icono)}
                                alt="Símbolo"
                                style={{ maxWidth: '85%', maxHeight: '85%', objectFit: 'contain' }}
                                onError={(e) => {
                                  e.target.onerror = null;
                                  e.target.style.display = 'none';
                                  if (e.target.nextSibling) e.target.nextSibling.style.display = 'block';
                                }}
                              />
                            ) : null}
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14" style={{ display: (l.symbol_image || l.icono) ? 'none' : 'block' }}>
                              {theme.icon}
                            </svg>
                          </div>
                          <div style={{ display: 'flex', flexDirection: 'column' }}>
                            <span style={{ fontWeight: 700, color: '#0f172a' }}>{getMetricName(l)}{(st?.unitStr || l.unidad) ? ` (${st?.unitStr || l.unidad})` : ''}</span>
                            {getSensorName(l) && (
                              <span style={{ fontSize: '0.72rem', color: '#2563eb', fontWeight: 600, display: 'inline-flex', alignItems: 'center', gap: '3px' }}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="11" height="11">
                                  <rect x="6" y="6" width="12" height="12" rx="2" />
                                  <line x1="9" y1="1" x2="9" y2="6" /><line x1="15" y1="1" x2="15" y2="6" />
                                  <line x1="9" y1="18" x2="9" y2="23" /><line x1="15" y1="18" x2="15" y2="23" />
                                  <line x1="1" y1="9" x2="6" y2="9" /><line x1="1" y1="15" x2="6" y2="15" />
                                  <line x1="18" y1="9" x2="23" y2="9" /><line x1="18" y1="15" x2="23" y2="15" />
                                </svg>
                                {getSensorName(l)}
                              </span>
                            )}
                          </div>
                        </td>
                        <td style={{ color: theme.hex }}>{st && st.promedio !== '--' ? st.promedio : '--'}</td>
                        <td style={{ color: theme.hex }}>{st && st.max !== '--' ? st.max : '--'}</td>
                        <td style={{ color: theme.hex }}>{st && st.min !== '--' ? st.min : '--'}</td>
                        <td>
                          {(() => {
                            const hasMetricData = st && st.promedio !== '--' && st.estabilidad !== 'Sin datos';
                            const rawEst = hasMetricData ? st.estabilidad : 'Sin datos';
                            const est = isEn
                              ? (rawEst === 'Baja' ? 'Low' : rawEst === 'Alta' ? 'High' : rawEst === 'Normal' ? 'Normal' : 'No data')
                              : rawEst;
                            let badgeBg = '#f1f5f9';
                            let badgeColor = '#64748b';
                            let badgeBorder = '#cbd5e1';
                            if (hasMetricData) {
                              if (rawEst === 'Baja') {
                                badgeBg = '#eff6ff';
                                badgeColor = '#2563eb';
                                badgeBorder = '#93c5fd';
                              } else if (rawEst === 'Alta') {
                                badgeBg = '#fef2f2';
                                badgeColor = '#dc2626';
                                badgeBorder = '#fca5a5';
                              } else {
                                badgeBg = '#ecfdf5';
                                badgeColor = '#059669';
                                badgeBorder = '#6ee7b7';
                              }
                            }
                            return (
                              <span style={{
                                padding: '4px 12px',
                                borderRadius: '12px',
                                fontSize: '0.78rem',
                                fontWeight: 700,
                                background: badgeBg,
                                color: badgeColor,
                                border: `1px solid ${badgeBorder}`,
                                display: 'inline-block'
                              }}>
                                {est}
                              </span>
                            );
                          })()}
                        </td>
                      </tr>
                    );
                  })
                ) : (
                  <tr><td colSpan="5">{isEn ? 'No metrics configured.' : 'No hay métricas configuradas.'}</td></tr>
                )}
              </tbody>
            </table>
          </div>
        </div>

        {/* Últimas Lecturas */}
        <div className="monitor-table-card">
          <h3 style={{ display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: '8px', marginBottom: '0.75rem' }}>
            <span>{isEn ? `Recent Readings (${targetDateLabel})` : `Últimas Lecturas (${targetDateLabel})`}</span>

            {!isLoadingNodos && !isLoadingHistory && targetHistory.length === 0 && (
              <span style={{ fontSize: '0.76rem', fontWeight: 600, color: '#dc2626', background: '#fef2f2', border: '1px solid #fca5a5', padding: '3px 10px', borderRadius: '8px', display: 'inline-block' }}>
                {isEn ? 'No data received for this period.' : 'No se ha recibido ninguna data para este periodo.'}
              </span>
            )}
          </h3>
          <div
            className="custom-scrollbar"
            style={{
              maxHeight: '420px',
              overflowY: 'auto',
              overflowX: 'auto',
              borderRadius: '8px',
              border: '1px solid #f1f5f9'
            }}
          >
            <table className="styled-table" style={{ width: '100%', margin: 0 }}>
              <thead style={{ position: 'sticky', top: 0, zIndex: 10, background: '#ffffff', boxShadow: '0 2px 4px rgba(0,0,0,0.03)' }}>
                <tr>
                  <th>{isEn ? 'Date & Time' : 'Fecha y Hora'}</th>
                  {isLoadingNodos ? (
                    <>
                      <th><div className="skeleton skeleton-text" style={{ width: '80px', margin: '0 auto' }}></div></th>
                      <th><div className="skeleton skeleton-text" style={{ width: '80px', margin: '0 auto' }}></div></th>
                    </>
                  ) : (
                    filteredLecturas.map((l, i) => {
                      const { unitStr: activeTableUnit } = resolveConvertedValueAndUnit(null, l, selectedUnitMap, metricasPresets);
                      const metricTitle = `${getMetricName(l)}${activeTableUnit ? ` (${activeTableUnit})` : ''}`;
                      const sensorName = getSensorName(l);
                      return (
                        <th key={i} style={{ padding: '8px 10px', textAlign: 'center', verticalAlign: 'middle', minWidth: '120px', maxWidth: '160px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '4px', width: '100%' }}>
                            <div style={{ width: '100%', maxWidth: '150px' }}>
                              <MetricTitleMarquee title={metricTitle} />
                            </div>
                            {sensorName && (
                              <div style={{ width: '100%', maxWidth: '140px', display: 'flex', justifyContent: 'center' }}>
                                <SensorMarqueeBadge name={sensorName} isSubbadge={true} isEn={isEn} />
                              </div>
                            )}
                          </div>
                        </th>
                      );
                    })
                  )}
                </tr>
              </thead>
              <tbody>
                {isLoadingNodos || isLoadingHistory ? (
                  [1, 2, 3, 4, 5].map(i => (
                    <tr key={i}>
                      <td><div className="skeleton skeleton-text" style={{ width: '60px' }}></div></td>
                      <td><div className="skeleton skeleton-text" style={{ width: '40px', margin: '0 auto' }}></div></td>
                      <td><div className="skeleton skeleton-text" style={{ width: '40px', margin: '0 auto' }}></div></td>
                    </tr>
                  ))
                ) : targetHistory.length === 0 ? (
                  <tr>
                    <td style={{ color: '#94a3b8', fontSize: '0.8rem' }}>--:--:--</td>
                    {filteredLecturas.map((l, c_idx) => (
                      <td key={c_idx} style={{ color: '#94a3b8' }}>--</td>
                    ))}
                  </tr>
                ) : (
                  [...targetHistory].reverse().slice(0, 50).map((row, r_idx) => (
                    <tr key={r_idx}>
                      <td style={{ color: '#64748b', fontSize: '0.8rem', whiteSpace: 'nowrap' }}>{row.fullDateTime || row.shortTime || row.time}</td>
                      {filteredLecturas.map((l, c_idx) => {
                        const theme = getTheme(l.data_type);
                        const cellVal = getValidMetricVal(row, l);
                        const { valStr: convertedCellStr } = resolveConvertedValueAndUnit(cellVal, l, selectedUnitMap, metricasPresets);
                        return (
                          <td key={c_idx} style={{ color: theme.hex }}>{cellVal !== undefined ? convertedCellStr : '--'}</td>
                        );
                      })}
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </div>

      </div>

      {/* 6. TERMINAL LOGS */}
      <div className="monitor-terminal">
        <div className="terminal-header-bar">
          <span className="terminal-title">{isEn ? 'MQTT Logs' : 'Logs MQTT'}</span>
          <div className="terminal-actions">
            <svg onClick={() => {
              const text = logs.map(l => `[${l.time}] ${l.msg}`).join('\n');
              navigator.clipboard.writeText(text);
              addLog(isEn ? 'Logs copied to clipboard' : 'Logs copiados al portapapeles', 'success');
            }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16" style={{ cursor: 'pointer' }}><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>
            <svg onClick={() => setLogs([])} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16" style={{ cursor: 'pointer' }}><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>
          </div>
        </div>
        <div className="terminal-logs-content">
          {logs.map((log, idx) => (
            <div key={idx} className="log-line">
              <span className="log-time">{log.time}</span>
              {log.type === 'success' && <span className="log-icon-green">☑</span>}
              {log.type === 'data' && <span className="log-icon-blue">⬇</span>}
              {log.type === 'info' && <span className="log-icon-blue">ℹ</span>}
              <span className={log.type === 'data' ? 'log-text' : ''}>{log.msg}</span>
            </div>
          ))}
          {logs.length === 0 && <div>{isEn ? 'Awaiting socket initialization...' : 'Esperando inicialización del socket...'}</div>}
        </div>
      </div>


      {/* ── FLOATING SPEED-DIAL METRIC SELECTOR DRAGGABLE (CELULARES / PANTALLAS PEQUEÑAS) ── */}
      {!isNodeOfflineOrNoData && (
        <div
          className={`mobile-fab-container ${showFab ? 'visible' : ''} ${isTopHalf ? 'pos-top' : 'pos-bottom'} ${isLeftHalf ? 'pos-left' : 'pos-right'}`}
        style={(fabPos && typeof fabPos.x === 'number' && typeof fabPos.y === 'number') ? {
          left: `${fabPos.x}px`,
          top: `${fabPos.y}px`,
          right: 'auto',
          bottom: 'auto'
        } : {}}
      >
        {/* Desplazamiento Vertical u Horizontal de las Métricas */}
        <div className={`mobile-fab-metrics-stack ${isFabOpen ? 'open' : ''}`}>
          {/* Botón de información para expandir/contraer los nombres completos */}
          <button
            type="button"
            className="mobile-fab-info-btn"
            onClick={() => setShowFullNames(!showFullNames)}
            title={showFullNames ? (isEn ? "Hide full names" : "Ocultar nombres completos") : (isEn ? "Show full names" : "Ver nombres completos")}
          >
            <span>
              {showFullNames
                ? (isLeftHalf ? "‹" : "›")
                : (isLeftHalf ? "i ›" : "‹ i")}
            </span>
          </button>

          {/* Botones de cada métrica del nodo activo */}
          {filteredLecturas && filteredLecturas.map((l, idx) => {
            const isChecked = Boolean(activeVariables[l.unique_key]);
            const lUnitNorm = getUnitNormalized(l.unidad);
            const isSameUnit = !activeCheckedUnit || lUnitNorm === activeCheckedUnit;
            const isBlocked = selectMode === 'by_unit' && !isChecked && !isSameUnit;
            const mainColor = PALETTE[idx % PALETTE.length];
            const { unitStr: fabUnitStr } = resolveConvertedValueAndUnit(null, l, selectedUnitMap, metricasPresets);
            const unitText = fabUnitStr || l.unidad || l.tipo || '';
            const unitFontSize = !showFullNames && unitText.length > 4 ? '0.6rem' : !showFullNames && unitText.length > 2 ? '0.7rem' : '0.78rem';

            return (
              <button
                key={`fab-metric-${l.unique_key}`}
                type="button"
                disabled={isBlocked}
                onClick={() => !isBlocked && handleToggleVarKey(l.unique_key)}
                className={`mobile-fab-metric-chip ${isChecked ? 'active' : ''} ${isBlocked ? 'disabled' : ''} ${showFullNames ? 'expanded' : ''}`}
                style={{
                  borderColor: isBlocked ? '#cbd5e1' : isChecked ? mainColor : '#cbd5e1',
                  backgroundColor: isBlocked ? '#f8fafc' : isChecked ? mainColor : '#ffffff',
                  color: isBlocked ? '#94a3b8' : isChecked ? '#ffffff' : '#334155',
                  fontSize: unitFontSize
                }}
              >
                {isChecked && <span style={{ marginRight: showFullNames ? '4px' : '2px', fontWeight: 900, fontSize: '0.7rem' }}>✓</span>}
                {showFullNames ? (
                  <span>{getMetricName(l)}{getSensorName(l) ? ` · ${getSensorName(l)}` : ''} <small style={{ opacity: 0.85 }}>({unitText})</small></span>
                ) : (
                  <span style={{ lineHeight: 1, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '36px' }}>{unitText}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Botón "U" que se desplaza horizontalmente al lado del botón principal */}
        {effectiveLecturas && effectiveLecturas.length > 0 && (
          <button
            type="button"
            className={`mobile-fab-unit-toggle-btn ${isFabOpen ? 'open' : ''} ${isByUnitMode ? 'active' : ''}`}
            onClick={handleToggleByUnitMode}
            title={isByUnitMode ? (isEn ? "Disable unit selection" : "Desactivar selección por unidad") : (isEn ? "Enable unit selection" : "Habilitar selección por unidad")}
          >
            <span>U</span>
          </button>
        )}

        {/* Botón Circular Principal (FAB) Arrastrable */}
        <button
          type="button"
          className="mobile-fab-main-btn"
          onMouseDown={handleFabPointerDown}
          onTouchStart={handleFabPointerDown}
          onClick={handleFabClick}
          title={isEn ? "Drag or click to select metrics" : "Arrastra a cualquier lado o haz clic para métricas"}
        >
          {/* Indicador de flecha en la parte superior/inferior sin fondo circular */}
          <div className="mobile-fab-arrow-indicator">
            {isFabOpen ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="3.5" width="13" height="13">
                <polyline points={isTopHalf ? "18 15 12 9 6 15" : "6 9 12 15 18 9"} />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="#62ffb1" strokeWidth="3.5" width="13" height="13">
                <polyline points={isTopHalf ? "6 9 12 15 18 9" : "18 15 12 9 6 15"} />
              </svg>
            )}
          </div>
          <span className="mobile-fab-main-unit">
            {effectiveLecturas
              ? (resolveConvertedValueAndUnit(null, effectiveLecturas.find(l => Boolean(activeVariables[l.unique_key])), selectedUnitMap, metricasPresets).unitStr || '📊')
              : '📊'}
          </span>
        </button>
      </div>
      )}

      {/* BOTÓN FLOTANTE EN LA ESQUINA PARA FILTRAR POR SENSORES (Sólo si el nodo tiene MÁS DE 1 SENSOR) */}
      {nodeSensors.length > 1 && (
        <div ref={sensorFilterMenuRef} style={{ position: 'fixed', bottom: '28px', right: '28px', zIndex: 1000 }}>
          {isSensorFilterMenuOpen && (
            <div
              className="sensor-filter-menu-panel"
              style={{
                position: 'absolute',
                bottom: '56px',
                right: '0px',
                background: '#ffffff',
                border: '1.5px solid #e2e8f0',
                borderRadius: '16px',
                boxShadow: '0 12px 32px rgba(15, 23, 42, 0.18)',
                padding: '10px',
                minWidth: '220px',
                maxWidth: '280px',
                zIndex: 1001,
                animation: 'metFormIn 0.18s ease-out'
              }}
            >
              <div style={{
                fontSize: '0.72rem',
                fontWeight: 800,
                color: '#64748b',
                textTransform: 'uppercase',
                letterSpacing: '0.06em',
                padding: '6px 10px 8px 10px',
                borderBottom: '1.5px solid #f1f5f9',
                marginBottom: '6px'
              }}>
                <span>{isEn ? 'Filter by Sensor' : 'FILTRAR POR SENSOR'}</span>
              </div>

              <div
                className="custom-scrollbar"
                style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '4px',
                  maxHeight: '230px',
                  overflowY: 'auto',
                  paddingRight: '2px'
                }}
              >
                {/* Opción 1: Todos */}
                <button
                  type="button"
                  onClick={(e) => handleSelectSensorFilter('ALL', e)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'space-between',
                    width: '100%',
                    padding: '9px 12px',
                    borderRadius: '10px',
                    border: 'none',
                    background: selectedSensorFilter === 'ALL' ? 'rgba(37, 99, 235, 0.1)' : 'transparent',
                    color: selectedSensorFilter === 'ALL' ? '#1e40af' : '#334155',
                    fontWeight: selectedSensorFilter === 'ALL' ? 800 : 600,
                    fontSize: '0.85rem',
                    cursor: 'pointer',
                    textAlign: 'left',
                    transition: 'all 0.15s ease'
                  }}
                >
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
                      <rect x="3" y="3" width="7" height="7" rx="1.5" />
                      <rect x="14" y="3" width="7" height="7" rx="1.5" />
                      <rect x="14" y="14" width="7" height="7" rx="1.5" />
                      <rect x="3" y="14" width="7" height="7" rx="1.5" />
                    </svg>
                    <span>{isEn ? 'All Sensors' : 'Todos'}</span>
                  </div>
                  {selectedSensorFilter === 'ALL' && (
                    <svg viewBox="0 0 24 24" fill="none" stroke="#1e40af" strokeWidth="3" width="14" height="14">
                      <polyline points="20 6 9 17 4 12" />
                    </svg>
                  )}
                </button>

                {/* Sensores individuales */}
                {nodeSensors.map((s) => {
                  const isSelected = selectedSensorFilter === s.name;
                  return (
                    <button
                      key={s.id || s.name}
                      type="button"
                      onClick={(e) => handleSelectSensorFilter(s.name, e)}
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        width: '100%',
                        padding: '9px 12px',
                        borderRadius: '10px',
                        border: 'none',
                        background: isSelected ? 'rgba(37, 99, 235, 0.1)' : 'transparent',
                        color: isSelected ? '#1e40af' : '#334155',
                        fontWeight: isSelected ? 800 : 600,
                        fontSize: '0.85rem',
                        cursor: 'pointer',
                        textAlign: 'left',
                        transition: 'all 0.15s ease'
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, flex: 1 }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16" style={{ flexShrink: 0 }}>
                          <rect x="6" y="6" width="12" height="12" rx="2" />
                          <line x1="9" y1="1" x2="9" y2="6" /><line x1="15" y1="1" x2="15" y2="6" />
                          <line x1="9" y1="18" x2="9" y2="23" /><line x1="15" y1="18" x2="15" y2="23" />
                          <line x1="1" y1="9" x2="6" y2="9" /><line x1="1" y1="15" x2="6" y2="15" />
                          <line x1="18" y1="9" x2="23" y2="9" /><line x1="18" y1="15" x2="23" y2="15" />
                        </svg>
                        <SensorMenuNameScroll name={s.name} />
                      </div>
                      {isSelected && (
                        <svg viewBox="0 0 24 24" fill="none" stroke="#1e40af" strokeWidth="3" width="14" height="14">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          {/* Botón flotante en la esquina */}
          <button
            type="button"
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setIsSensorFilterMenuOpen(prev => !prev); }}
            style={{
              width: '44px',
              height: '44px',
              borderRadius: '12px',
              background: isSensorFilterMenuOpen ? '#0f2c59' : '#262626',
              color: '#ffffff',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              opacity: isSensorFilterMenuOpen ? 1 : 0.35,
              boxShadow: isSensorFilterMenuOpen ? '0 8px 24px rgba(15, 44, 89, 0.4)' : '0 4px 14px rgba(0, 0, 0, 0.25)',
              transition: 'all 0.25s ease',
              outline: 'none'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.opacity = '1'; }}
            onMouseLeave={(e) => { if (!isSensorFilterMenuOpen) e.currentTarget.style.opacity = '0.35'; }}
            title={isEn ? "Select Node Sensor" : "Seleccionar Sensor del Nodo"}
          >
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="#ffffff"
              strokeWidth="3"
              width="18"
              height="18"
              style={{
                transform: isSensorFilterMenuOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                transition: 'transform 0.25s ease'
              }}
            >
              <polyline points="18 15 12 9 6 15" />
            </svg>
          </button>
        </div>
      )}

      {/* Modal de Exportación CSV */}
      <ModalExportarCSV
        show={showExportModal}
        onClose={() => setShowExportModal(false)}
        nodo={nodoActivo}
        activeVariables={activeVariables}
        isHistorico={false}
        selectedUnitMap={selectedUnitMap}
      />
      </>
      )}
    </div>
  );
}
