import { API_BASE_URL, fetchDeduplicated } from '../../config/api';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useSearchParams } from 'react-router-dom';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useLanguage } from '../../context/LanguageContext';
import '../../styles/components/admin/HistoricoAgregado.css';
import CustomDatePicker from '../../components/admin/CustomDatePicker';
import AdminLoader from '../../components/admin/AdminLoader';
import { formatDecimalValue, resolveConvertedValueAndUnit, UnitSwitcherBadge, directConvert, getStorageBaseUnit, normalizeSourceUnit } from '../../utils/unitConverter';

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

  if (!name) return null;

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
    <span className="kpi-sensor-badge" style={extraStyle} title={tooltipText}>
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

export default function HistoricoAgregado() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { language } = useLanguage();
  const isEn = language === 'en';

  const [nodos, setNodos] = useState([]);
  const [isLoadingNodes, setIsLoadingNodes] = useState(true);
  const [nodoActivo, setNodoActivo] = useState(null);
  const [checkedVarKeys, setCheckedVarKeys] = useState([]);
  const [selectedSensorFilter, setSelectedSensorFilter] = useState('ALL');
  const [isSensorFilterMenuOpen, setIsSensorFilterMenuOpen] = useState(false);
  const sensorFilterMenuRef = useRef(null);
  const [showExportModal, setShowExportModal] = useState(false);
  const [selectedUnitMap, setSelectedUnitMap] = useState({});
  const [metricasPresets, setMetricasPresets] = useState([]);

  useEffect(() => {
    fetchDeduplicated(`${API_BASE_URL}/metricas-presets`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data)) setMetricasPresets(data);
      })
      .catch(err => console.error('Error fetching metricas-presets:', err));
  }, []);

  const handleUnitChange = useCallback((metricKey, nextUnit) => {
    setSelectedUnitMap(prev => ({
      ...prev,
      [metricKey]: nextUnit
    }));
  }, []);

  usePageTitle({ es: 'Histórico Agregado', en: 'Aggregated History' }, 'Admin · IoT ULEAM');

  const getSensorName = useCallback((l) => {
    if (!l) return '';
    if (typeof l.sensor === 'string' && l.sensor.trim()) return l.sensor.trim();
    if (l.sensor && typeof l.sensor === 'object' && (l.sensor.nombre || l.sensor.name || l.sensor.name_es || l.sensor.name_en)) {
      return (l.sensor.nombre || l.sensor.name || l.sensor.name_es || l.sensor.name_en).trim();
    }
    if (typeof l.sensor_nombre === 'string' && l.sensor_nombre.trim()) return l.sensor_nombre.trim();
    if (typeof l.sensor_name === 'string' && l.sensor_name.trim()) return l.sensor_name.trim();
    if (typeof l.sensor_modelo === 'string' && l.sensor_modelo.trim()) return l.sensor_modelo.trim();
    if (nodoActivo?.sensores && Array.isArray(nodoActivo.sensores)) {
      const sMatch = nodoActivo.sensores.find(s => String(s.id) === String(l.sensor_id));
      if (sMatch) return (sMatch.nombre || sMatch.modelo || sMatch.name || '').trim();
    }
    return '';
  }, [nodoActivo]);

  const formatImageUrl = (url) => {
    const backendHost = API_BASE_URL.replace(/\/api\/?$/, '');
    const cleanUrl = url || '/symbols/default.webp';
    if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://') || cleanUrl.startsWith('data:')) return cleanUrl;
    const cleanPath = cleanUrl.startsWith('/') ? cleanUrl : `/${cleanUrl}`;
    const relativePath = cleanPath.startsWith('/storage/') ? cleanPath.replace('/storage', '') : cleanPath;
    return `${backendHost}${relativePath}`;
  };

  const agrupacionOptionsDay = useMemo(() => [
    { value: '15', label: '15 min' },
    { value: '30', label: '30 min' },
    { value: '45', label: '45 min' },
    { value: '60', label: isEn ? '1 hour' : '1 hora' },
    { value: '120', label: isEn ? '2 hours' : '2 horas' },
    { value: '180', label: isEn ? '3 hours' : '3 horas' },
    { value: '240', label: isEn ? '4 hours' : '4 horas' }
  ], [isEn]);

  const agrupacionOptionsRange = useMemo(() => [
    ...agrupacionOptionsDay,
    { value: '1440', label: isEn ? '1 day' : '1 día' }
  ], [agrupacionOptionsDay, isEn]);

  const agrupacionOptionsHour = useMemo(() => [
    { value: '1', label: '1 min' },
    { value: '2', label: '2 min' },
    { value: '3', label: '3 min' },
    { value: '4', label: '4 min' },
    { value: '5', label: '5 min' },
    { value: '6', label: '6 min' },
    { value: '10', label: '10 min' }
  ], []);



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
    }
    return raw.map((l, idx) => {
      const sId = l.sensor_id || l.sensor || 'gen';
      const uKey = l.unique_key || `${sId}_${l.data_type || idx}_${idx}`;
      return {
        ...l,
        unique_key: uKey
      };
    });
  }, [nodoActivo]);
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

  const filteredLecturas = useMemo(() => {
    if (!effectiveLecturas || effectiveLecturas.length === 0) return [];
    if (!selectedSensorFilter || selectedSensorFilter === 'ALL') return effectiveLecturas;
    return effectiveLecturas.filter(l => getSensorName(l) === selectedSensorFilter);
  }, [effectiveLecturas, selectedSensorFilter, getSensorName]);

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

    const sensorLecturas = effectiveLecturas.filter(l =>
      sensorName === 'ALL' || getSensorName(l) === sensorName
    );

    // Marcar la primera métrica del sensor seleccionado
    if (sensorLecturas.length > 0) {
      setCheckedVarKeys([sensorLecturas[0].unique_key]);
    }
  };

  const VAR_PALETTE = useMemo(() => ['#10b981', '#0284c7', '#ea580c', '#8b5cf6', '#ec4899', '#06b6d4', '#eab308', '#6366f1'], []);

  const getMetricColor = useCallback((uniqueKey) => {
    if (!effectiveLecturas.length) return VAR_PALETTE[0];
    const idx = filteredLecturas.findIndex(item => item.unique_key === uniqueKey);
    const safeIdx = idx >= 0 ? idx : 0;
    return VAR_PALETTE[safeIdx % VAR_PALETTE.length];
  }, [effectiveLecturas, VAR_PALETTE]);

  const [isByUnitMode, setIsByUnitMode] = useState(false);
  const [selectionMode, setSelectionMode] = useState('single'); // 'single' | 'unit' | 'free'
  const [isFabOpen, setIsFabOpen] = useState(false);
  const [showFullNames, setShowFullNames] = useState(false);
  const [showFab, setShowFab] = useState(false);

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

  // Posición dinámica y arrastrabilidad del FAB para celulares (reinicio en esquina inferior derecha por defecto)
  const [fabPos, setFabPos] = useState(null);

  const isDraggingFabRef = useRef(false);
  const dragStartRef = useRef({ startX: 0, startY: 0, initialFabX: 0, initialFabY: 0 });
  const fabPosRef = useRef(fabPos);
  fabPosRef.current = fabPos;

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



  const getGuayaquilDate = (offsetDays = 0) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    return d.toLocaleDateString('en-CA', { timeZone: 'America/Guayaquil' });
  };

  const getGuayaquilHour = () => {
    const hourStr = new Date().toLocaleString('en-US', { timeZone: 'America/Guayaquil', hour: 'numeric', hour12: false });
    const h = parseInt(hourStr, 10);
    return isNaN(h) ? new Date().getHours() : (h === 24 ? 0 : h);
  };

  const today = getGuayaquilDate(0);
  const currentHour = getGuayaquilHour();

  const savedFilters = useMemo(() => {
    try {
      const item = localStorage.getItem('historico_filters');
      return item ? JSON.parse(item) : {};
    } catch (e) {
      return {};
    }
  }, []);

  const inspectState = location.state?.inspectInstability ? location.state : null;

  const [filterMode, setFilterMode] = useState(inspectState ? 'hour' : 'day');
  const [startDate, setStartDate] = useState(inspectState ? inspectState.date : today);
  const [endDate, setEndDate] = useState(inspectState ? inspectState.date : today);
  const [selectedHour, setSelectedHour] = useState(inspectState ? inspectState.hour : currentHour);

  const [groupingIntervalDay, setGroupingIntervalDay] = useState(savedFilters.groupingIntervalDay || '60');
  const [groupingIntervalRange, setGroupingIntervalRange] = useState(savedFilters.groupingIntervalRange || '1440');
  const [groupingIntervalHour, setGroupingIntervalHour] = useState(inspectState ? '1' : (savedFilters.groupingIntervalHour || '5'));

  useEffect(() => {
    localStorage.setItem('historico_filters', JSON.stringify({
      filterMode,
      startDate,
      endDate,
      selectedHour,
      groupingIntervalDay,
      groupingIntervalRange,
      groupingIntervalHour
    }));
  }, [filterMode, startDate, endDate, selectedHour, groupingIntervalDay, groupingIntervalRange, groupingIntervalHour]);

  const getNextDayStr = (dateStr) => {
    if (!dateStr) return dateStr;
    const d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() + 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  const getPrevDayStr = (dateStr) => {
    if (!dateStr) return dateStr;
    const d = new Date(dateStr + 'T12:00:00');
    d.setDate(d.getDate() - 1);
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
  };

  useEffect(() => {
    if (filterMode === 'range') {
      const maxStart = getPrevDayStr(today);
      if (startDate > maxStart) {
        setStartDate(maxStart);
      }
      const minEnd = getNextDayStr(startDate);
      if (endDate < minEnd) {
        setEndDate(minEnd);
      } else if (endDate > today) {
        setEndDate(today);
      }
    } else {
      if (startDate > today) {
        setStartDate(today);
      }
    }
  }, [startDate, endDate, filterMode, today]);

  const handleStartDateChange = (newStart) => {
    let validStart = newStart;
    if (filterMode === 'range') {
      const maxStart = getPrevDayStr(today);
      if (validStart > maxStart) validStart = maxStart;
      setStartDate(validStart);
      const minEnd = getNextDayStr(validStart);
      if (!endDate || endDate < minEnd) {
        setEndDate(minEnd);
      }
    } else {
      if (validStart > today) validStart = today;
      setStartDate(validStart);
    }
  };

  const handleEndDateChange = (newEnd) => {
    let validEnd = newEnd;
    const minEnd = getNextDayStr(startDate);
    if (validEnd < minEnd) validEnd = minEnd;
    if (validEnd > today) validEnd = today;
    setEndDate(validEnd);
  };

  const formatFullDateTime = (row, intervalMinutesStr) => {
    if (!row) return '';
    const intervalMins = parseInt(intervalMinutesStr || currentAgrupacionValue || '15', 10) || 15;
    const rawStr = String(row.fecha || row.label || '');

    let startDateObj = null;

    if (rawStr.includes('-')) {
      const parts = rawStr.split(/[\sT]+/);
      const dateParts = parts[0].split('-');
      if (dateParts.length === 3) {
        const yyyy = parseInt(dateParts[0], 10);
        const mm = parseInt(dateParts[1], 10) - 1;
        const dd = parseInt(dateParts[2], 10);

        let timePart = parts[1] ? parts[1].split('.')[0] : '';
        if (!timePart && row.label && String(row.label).includes(':')) {
          const labelTime = String(row.label).split(/\s+/).pop();
          if (labelTime && labelTime.includes(':')) timePart = labelTime;
        }
        if (!timePart) timePart = '00:00:00';
        const tSplit = timePart.split(':');
        const hh = parseInt(tSplit[0] || '0', 10);
        const min = parseInt(tSplit[1] || '0', 10);
        const sec = parseInt(tSplit[2] || '0', 10);

        startDateObj = new Date(yyyy, mm, dd, hh, min, sec);
      }
    }

    if (!startDateObj && row.label && typeof row.label === 'string') {
      const spaceParts = row.label.trim().split(/\s+/);
      if (spaceParts[0].includes('/')) {
        const dateSubParts = spaceParts[0].split('/');
        const dd = parseInt(dateSubParts[0], 10);
        const mm = parseInt(dateSubParts[1], 10) - 1;
        const yyyy = parseInt(dateSubParts[2] || (startDate ? startDate.split('-')[0] : new Date().getFullYear()), 10);

        let tStr = spaceParts[1] || '00:00:00';
        const tSplit = tStr.split(':');
        const hh = parseInt(tSplit[0] || '0', 10);
        const min = parseInt(tSplit[1] || '0', 10);
        const sec = parseInt(tSplit[2] || '0', 10);

        startDateObj = new Date(yyyy, mm, dd, hh, min, sec);
      }
    }

    if (!startDateObj || isNaN(startDateObj.getTime())) {
      return row.label || row.fecha || '';
    }

    const endDateObj = new Date(startDateObj.getTime() + intervalMins * 60 * 1000 - 1000);

    const pad = (n) => String(n).padStart(2, '0');

    const dStart = `${pad(startDateObj.getDate())}/${pad(startDateObj.getMonth() + 1)}/${startDateObj.getFullYear()}`;
    const tStart = `${pad(startDateObj.getHours())}:${pad(startDateObj.getMinutes())}:${pad(startDateObj.getSeconds())}`;

    const dEnd = `${pad(endDateObj.getDate())}/${pad(endDateObj.getMonth() + 1)}/${endDateObj.getFullYear()}`;
    const tEnd = `${pad(endDateObj.getHours())}:${pad(endDateObj.getMinutes())}:${pad(endDateObj.getSeconds())}`;

    if (dStart === dEnd) {
      return `${dStart} ${tStart} a ${tEnd}`;
    } else {
      return `${dStart} ${tStart} a ${dEnd} ${tEnd}`;
    }
  };

  const formatAtTime = (atVal) => {
    if (!atVal || typeof atVal !== 'string' || !atVal.trim()) return null;
    let clean = atVal.trim();
    if (clean.includes(' ')) {
      clean = clean.split(/\s+/).pop();
    }
    if (clean.includes(':')) {
      const parts = clean.split(':');
      if (parts.length === 2) return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:00`;
      if (parts.length === 3) return `${parts[0].padStart(2, '0')}:${parts[1].padStart(2, '0')}:${parts[2].padStart(2, '0')}`;
    }
    return clean;
  };

  const [isDropdownOpen, setIsDropdownOpen] = useState(false);
  const [isHourDropdownOpen, setIsHourDropdownOpen] = useState(false);
  const [isAgrupacionDropdownOpen, setIsAgrupacionDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState({});

  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' && window.innerWidth <= 768);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      // Ignorar si estamos escribiendo en un input o textbox
      if (e.target.tagName.toLowerCase() === 'input' || e.target.tagName.toLowerCase() === 'textarea') return;

      // Ctrl + Alt + Flechas
      if (e.ctrlKey && e.altKey) {
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          setFilterMode('hour');
          setSelectedHour(prev => {
            if (e.key === 'ArrowUp') return prev <= 0 ? 23 : prev - 1;
            return prev >= 23 ? 0 : prev + 1;
          });
          return;
        }
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const offset = e.key === 'ArrowRight' ? 1 : -1;
          const shiftDate = (dateStr) => {
            if (!dateStr) return dateStr;
            const d = new Date(dateStr + 'T12:00:00');
            d.setDate(d.getDate() + offset);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          };
          setEndDate(prev => shiftDate(prev));
          return;
        }
      }

      // Ctrl + Flechas: Modos y Agrupación
      if (e.ctrlKey && !e.altKey && !e.shiftKey) {
        // Izquierda / Derecha -> Modos
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          setFilterMode(prev => {
            if (e.key === 'ArrowRight') {
              if (prev === 'day') return 'range';
              if (prev === 'range') return 'hour';
              if (prev === 'hour') return 'day';
            } else {
              if (prev === 'day') return 'hour';
              if (prev === 'hour') return 'range';
              if (prev === 'range') return 'day';
            }
            return prev;
          });
          return;
        }

        // Arriba / Abajo -> Agrupación
        if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
          e.preventDefault();
          const options = filterMode === 'day' ? agrupacionOptionsDay :
            filterMode === 'range' ? agrupacionOptionsRange :
              agrupacionOptionsHour;
          const values = options.map(o => o.value);

          const changeInterval = (prev) => {
            const idx = values.indexOf(prev);
            let nextIdx = e.key === 'ArrowUp' ? idx - 1 : idx + 1;
            if (nextIdx < 0) nextIdx = values.length - 1;
            if (nextIdx >= values.length) nextIdx = 0;
            return values[nextIdx];
          };

          if (filterMode === 'day') setGroupingIntervalDay(changeInterval);
          else if (filterMode === 'range') setGroupingIntervalRange(changeInterval);
          else if (filterMode === 'hour') setGroupingIntervalHour(changeInterval);

          return;
        }
      }

      // Solo flechas -> Días
      if (!e.ctrlKey && !e.altKey && !e.shiftKey) {
        if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') {
          e.preventDefault();
          const offset = e.key === 'ArrowRight' ? 1 : -1;
          const shiftDate = (dateStr) => {
            if (!dateStr) return dateStr;
            const d = new Date(dateStr + 'T12:00:00');
            d.setDate(d.getDate() + offset);
            return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
          };
          setStartDate(prev => shiftDate(prev));
          if (filterMode !== 'range') {
            setEndDate(prev => shiftDate(prev));
          }
        }
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [filterMode]);

  const toggleDropdown = () => {
    if (!isDropdownOpen) {
      setSearchQuery('');
      setExpandedCategories({});
    }
    setIsDropdownOpen(!isDropdownOpen);
  };

  useEffect(() => {
    const handleClickOutside = (event) => {
      const target = event.target;
      const getClosest = (selector) => {
        if (target && typeof target.closest === 'function') return target.closest(selector);
        if (target && target.parentElement && typeof target.parentElement.closest === 'function') return target.parentElement.closest(selector);
        return null;
      };

      if (!getClosest('.node-select-wrapper') && !getClosest('.node-dropdown-wrapper')) {
        setIsDropdownOpen(false);
      }
      if (!getClosest('.hour-dropdown-container')) {
        setIsHourDropdownOpen(false);
      }
      if (!getClosest('.agrupacion-dropdown-container')) {
        setIsAgrupacionDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('touchstart', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('touchstart', handleClickOutside);
    };
  }, []);

  const [historicalData, setHistoricalData] = useState([]);
  const [isLoadingHistory, setIsLoadingHistory] = useState(false);

  useEffect(() => {
    fetchDeduplicated(`${API_BASE_URL}/nodos?lang=${language}`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setNodos(data);
          let foundNode = null;
          if (location.state && location.state.inspectInstability) {
            foundNode = data.find(n => String(n.id) === String(location.state.node_id) || n.serial_number === String(location.state.node_id));
          }
          if (!foundNode) {
            const searchParams = new URLSearchParams(window.location.search);
            const nodoUrlParam = searchParams.get('nodo');
            if (nodoUrlParam) {
              const parts = nodoUrlParam.split('-');
              const possibleId = parts[parts.length - 1];
              if (possibleId && !isNaN(possibleId)) {
                foundNode = data.find(n => String(n.id) === String(possibleId));
              }
            }
          }
          if (!foundNode) {
            const sharedNodeId = localStorage.getItem('shared_node_id');
            const sharedNodeSerial = localStorage.getItem('shared_node_serial');
            if (sharedNodeId || sharedNodeSerial) {
              foundNode = data.find(n => String(n.id) === String(sharedNodeId) || n.serial_number === sharedNodeSerial);
            }
          }
          setNodoActivo(foundNode || data[0]);
        }
      })
      .catch(err => console.error("Error fetching nodos:", err))
      .finally(() => setIsLoadingNodes(false));
  }, [language]);

  // Refresco periódico del estado de conectividad de los nodos (cada 60s)
  useEffect(() => {
    const fetchNodesStatus = () => {
      fetchDeduplicated(`${API_BASE_URL}/nodos?lang=${language}`)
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
    if (location.state && location.state.inspectInstability) {
      const { node_id, date, hour } = location.state;
      setFilterMode('hour');
      if (date) {
        setStartDate(date);
        setEndDate(date);
      }
      if (hour !== undefined && hour !== null) {
        setSelectedHour(hour);
      }
      setGroupingIntervalHour('1');

      if (nodos.length > 0) {
        const found = nodos.find(n => String(n.id) === String(node_id) || n.serial_number === String(node_id));
        if (found) {
          setNodoActivo(found);
        }
      }
    }
  }, [location.state, nodos]);

  useEffect(() => {
    if (nodoActivo) {
      localStorage.setItem('shared_node_id', String(nodoActivo.id));
      localStorage.setItem('shared_node_serial', String(nodoActivo.serial_number));

      // Limpiar datos del nodo anterior inmediatamente
      setHistoricalData([]);

      if (effectiveLecturas && effectiveLecturas.length > 0) {
        const validKeys = effectiveLecturas.map(l => l.unique_key);
        setCheckedVarKeys(prev => {
          const validPrev = prev.filter(k => validKeys.includes(k));
          return validPrev.length > 0 ? validPrev : [effectiveLecturas[0].unique_key];
        });
      } else {
        setCheckedVarKeys([]);
      }

      if (nodoActivo && nodoActivo.id) {
        // Sincronizar URL dinámicamente: ?nodo=uleam-water-16
        const slugName = (nodoActivo.nombre || 'nodo').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
        const newParam = `${slugName}-${nodoActivo.id}`;
        if (searchParams.get('nodo') !== newParam) {
          const nextParams = new URLSearchParams(searchParams);
          nextParams.set('nodo', newParam);
          setSearchParams(nextParams, { replace: true });
        }
      }
    }
  }, [nodoActivo?.id, effectiveLecturas, searchParams, setSearchParams]);

  const [latestNodeReadingDate, setLatestNodeReadingDate] = useState(null);

  useEffect(() => {
    if (!nodoActivo?.serial_number) {
      setLatestNodeReadingDate(null);
      return;
    }

    const fetchLatest = () => {
      fetchDeduplicated(`${API_BASE_URL}/lecturas/recientes?serial_number=${nodoActivo.serial_number}&limit=1`)
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data) && data.length > 0) {
            const last = data[0];
            const rawDate = last.fecha || last.created_at || last.timestamp || last.time;
            if (rawDate) {
              setLatestNodeReadingDate(rawDate);
            }
          }
        })
        .catch(() => { });
    };

    fetchLatest();
    const intervalId = setInterval(fetchLatest, 10000); // Polling cada 10s para actualizar última lectura
    return () => clearInterval(intervalId);
  }, [nodoActivo]);

  // Helper para parsear marcas de tiempo exactamente en la zona horaria local sin desfasar horas
  const parseTimestampToMs = (val) => {
    if (!val) return 0;
    if (typeof val === 'number') return val > 1e11 ? val : val * 1000;
    if (typeof val === 'string') {
      let s = val.trim();
      const isoStr = s.includes(' ') && !s.includes('T') ? s.replace(' ', 'T') : s;
      const d = new Date(isoStr);
      if (!isNaN(d.getTime())) return d.getTime();
    }
    return 0;
  };

  // Cálculo de Estado Activo/Inactivo
  const lastReadingTimestampMs = useMemo(() => {
    if (!nodoActivo) return 0;
    let maxMs = 0;

    if (latestNodeReadingDate) {
      const parsedReciente = parseTimestampToMs(latestNodeReadingDate);
      if (parsedReciente > maxMs) maxMs = parsedReciente;
    }

    if (historicalData && historicalData.length > 0) {
      for (let i = historicalData.length - 1; i >= 0; i--) {
        const item = historicalData[i];
        if (item && item.fecha) {
          const parsed = parseTimestampToMs(item.fecha);
          if (parsed > 0) {
            if (parsed > maxMs) maxMs = parsed;
            break;
          }
        }
      }
    }
    const nodeTime = nodoActivo.last_read || nodoActivo.last_seen;
    if (nodeTime) {
      const parsedNode = parseTimestampToMs(nodeTime);
      if (parsedNode > maxMs) maxMs = parsedNode;
    }
    return maxMs;
  }, [nodoActivo, historicalData, latestNodeReadingDate]);

  const [nowTick, setNowTick] = useState(Date.now());
  useEffect(() => {
    const interval = setInterval(() => setNowTick(Date.now()), 5000);
    return () => clearInterval(interval);
  }, []);

  // Cálculo dinámico del umbral de Activo/Inactivo según la frecuencia del nodo (con 60s de tolerancia por red)
  const nodeFrequencyMs = useMemo(() => {
    if (!nodoActivo) return 240000;

    let freqSec = 180;
    const sf = Number(nodoActivo.save_frequency || nodoActivo.frecuencia_envio || nodoActivo.frecuencia || nodoActivo.frecuencia_guardado);
    const lf = Number(nodoActivo.live_frequency || nodoActivo.frecuencia_vivo);

    if (sf > 0) {
      freqSec = sf < 15 ? sf * 60 : sf;
    }
    if (lf > 0) {
      const lfSec = lf < 15 ? lf * 60 : lf;
      freqSec = Math.max(freqSec, lfSec);
    }

    return Math.max(120000, (freqSec + 60) * 1000);
  }, [nodoActivo]);

  const isNodeActive = useMemo(() => {
    if (!nodoActivo) return false;

    // 1. Si el último registro de lectura supera la frecuencia del nodo + tolerancia, está Inactivo
    if (lastReadingTimestampMs > 0) {
      const diffMs = nowTick - lastReadingTimestampMs;
      if (diffMs > nodeFrequencyMs) return false;
      return true;
    }

    // 2. Si no hay timestamps de lecturas cargados, usar la bandera is_online del backend
    if (nodoActivo.is_online === true) return true;

    return false;
  }, [nodoActivo, lastReadingTimestampMs, nowTick, nodeFrequencyMs]);

  const lastReadingTimeFormatted = useMemo(() => {
    if (!lastReadingTimestampMs) return 'Sin lecturas recientes';
    const d = new Date(lastReadingTimestampMs);
    const day = String(d.getDate()).padStart(2, '0');
    const month = String(d.getMonth() + 1).padStart(2, '0');
    const year = d.getFullYear();
    const timeStr = d.toLocaleTimeString('en-US', {
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hour12: false
    });

    return `${day}/${month}/${year}, ${timeStr}`;
  }, [lastReadingTimestampMs]);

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

  const activeSelectedUnit = useMemo(() => {
    if (!effectiveLecturas.length || checkedVarKeys.length === 0) return null;
    const selectedLectura = effectiveLecturas.find(l => checkedVarKeys.includes(l.unique_key));
    return selectedLectura ? selectedLectura.unidad : null;
  }, [effectiveLecturas, checkedVarKeys]);

  const canShowPorUnidadButton = useMemo(() => {
    if (!effectiveLecturas.length || checkedVarKeys.length <= 1) return true;
    const selectedUnits = new Set(
      effectiveLecturas
        .filter(l => checkedVarKeys.includes(l.unique_key))
        .map(l => l.unidad)
    );
    return selectedUnits.size <= 1;
  }, [effectiveLecturas, checkedVarKeys]);

  const handleToggleByUnitMode = () => {
    const nextMode = selectionMode === 'unit' ? 'single' : 'unit';
    setSelectionMode(nextMode);
    setIsByUnitMode(nextMode === 'unit');
    if (nextMode === 'single' && checkedVarKeys.length > 1) {
      if (effectiveLecturas.length > 0) {
        setCheckedVarKeys([effectiveLecturas[0].unique_key]);
      }
    }
  };

  const handleToggleFreeMode = () => {
    const nextMode = selectionMode === 'free' ? 'single' : 'free';
    setSelectionMode(nextMode);
    setIsByUnitMode(false);
    if (nextMode === 'single' && checkedVarKeys.length > 1) {
      if (effectiveLecturas.length > 0) {
        setCheckedVarKeys([effectiveLecturas[0].unique_key]);
      }
    }
  };

  const handleSelectAllVars = () => {
    if (!filteredLecturas.length) return;
    setSelectionMode('free');
    setIsByUnitMode(false);
    setCheckedVarKeys(filteredLecturas.map(l => l.unique_key));
  };

  const handleToggleVarKey = (uniqueKey) => {
    if (!effectiveLecturas.length) return;
    const targetVar = effectiveLecturas.find(l => l.unique_key === uniqueKey || l.data_type === uniqueKey);
    if (!targetVar) return;
    const keyToUse = targetVar.unique_key;

    if (selectionMode === 'single') {
      setCheckedVarKeys([keyToUse]);
    } else if (selectionMode === 'unit') {
      setCheckedVarKeys(prev => {
        if (prev.includes(keyToUse)) {
          const next = prev.filter(k => k !== keyToUse);
          if (next.length === 0) return [keyToUse];
          return next;
        } else {
          const firstSelected = effectiveLecturas.find(l => prev.includes(l.unique_key));
          if (!firstSelected || firstSelected.unidad === targetVar.unidad) {
            return [...prev, keyToUse];
          }
          return prev;
        }
      });
    } else if (selectionMode === 'free') {
      setCheckedVarKeys(prev => {
        if (prev.includes(keyToUse)) {
          const next = prev.filter(k => k !== keyToUse);
          if (next.length === 0) return [keyToUse];
          return next;
        } else {
          return [...prev, keyToUse];
        }
      });
    }
  };

  const fetchHistory = async () => {
    if (!nodoActivo || !effectiveLecturas.length) return;
    setIsLoadingHistory(true);
    try {
      const params = new URLSearchParams({
        serial_number: nodoActivo.serial_number,
        filter_mode: filterMode,
        start_date: startDate,
      });

      let currentInterval = groupingIntervalDay;
      if (filterMode === 'range') currentInterval = groupingIntervalRange;
      if (filterMode === 'hour') currentInterval = groupingIntervalHour;
      params.append('interval', currentInterval);

      if (filterMode === 'range') params.append('end_date', endDate);
      if (filterMode === 'hour') params.append('hour', selectedHour);

      const mergedMap = new Map();

      const uniqueDataTypes = Array.from(new Set(effectiveLecturas.map(l => l.data_type)));

      const requests = uniqueDataTypes.map(dataType =>
        fetchDeduplicated(`${API_BASE_URL}/lecturas?${params.toString()}&clave_mqtt=${dataType}`)
          .then(res => res.json())
          .then(data => ({ dataType, data }))
          .catch(() => ({ dataType, data: [] }))
      );

      const results = await Promise.all(requests);

      results.forEach(({ dataType, data }) => {
        if (Array.isArray(data)) {
          data.forEach(item => {
            if (!mergedMap.has(item.fecha)) {
              mergedMap.set(item.fecha, { fecha: item.fecha, label: item.label });
            }
            mergedMap.get(item.fecha)[dataType] = item.valor;
            mergedMap.get(item.fecha)[`${dataType}_min`] = item.min;
            mergedMap.get(item.fecha)[`${dataType}_min_at`] = item.min_at;
            mergedMap.get(item.fecha)[`${dataType}_max`] = item.max;
            mergedMap.get(item.fecha)[`${dataType}_max_at`] = item.max_at;
            mergedMap.get(item.fecha)[`${dataType}_at`] = item.at || item.created_at || item.min_at || item.max_at;
          });
        }
      });

      const mergedArray = Array.from(mergedMap.values()).sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
      setHistoricalData(mergedArray);
    } catch (err) {
      console.error("Error fetching history", err);
    } finally {
      setIsLoadingHistory(false);
    }
  };

  useEffect(() => {
    fetchHistory();
  }, [filterMode, startDate, endDate, selectedHour, groupingIntervalDay, groupingIntervalRange, groupingIntervalHour, nodoActivo]);

  const DYNAMIC_ICONS = {
    termometro: <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" />,
    humedad: <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />,
    presion: <><circle cx="12" cy="12" r="9" /><line x1="12" y1="12" x2="15" y2="9" /></>,
    viento: <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" />,
    lluvia: <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25M8 16v4m4-2v4m4-4v4" />,
    luz: <><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="12" y1="21" x2="12" y2="23" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></>,
    energia: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />,
    ph: <path d="M10 2v7.31L4.75 18.25A2 2 0 0 0 6.46 21.2h11.08a2 2 0 0 0 1.71-2.95L14 9.31V2" />,
    sonido: <><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /></>,
    general: <><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></>
  };

  const DISTINCT_COLORS = [
    { hex: '#10b981', theme: 'theme-green', bg: '#ecfdf5', stroke: '#059669' },  // Emerald (pH)
    { hex: '#0284c7', theme: 'theme-blue', bg: '#f0f9ff', stroke: '#0369a1' },   // Cyan (Oxígeno)
    { hex: '#d97706', theme: 'theme-orange', bg: '#fffbeb', stroke: '#b45309' }, // Amber (Turbidez)
    { hex: '#ea580c', theme: 'theme-red', bg: '#fff7ed', stroke: '#c2410c' },    // Coral (Temperatura)
    { hex: '#8b5cf6', theme: 'theme-purple', bg: '#f5f3ff', stroke: '#7c3aed' }, // Purple (Salinidad)
    { hex: '#4f46e5', theme: 'theme-indigo', bg: '#eef2ff', stroke: '#4338ca' }, // Indigo (Presión)
    { hex: '#ec4899', theme: 'theme-pink', bg: '#fdf2f8', stroke: '#db2777' },   // Pink
    { hex: '#06b6d4', theme: 'theme-cyan', bg: '#ecfeff', stroke: '#0891b2' },   // Cyan
  ];

  const getTheme = (clave, icono, idx = 0) => {
    const lower = (clave || '').toLowerCase();

    let baseTheme = null;
    if (lower.includes('ph')) {
      baseTheme = { hex: '#10b981', label: 'pH', theme: 'theme-green', bg: '#ecfdf5', stroke: '#059669', icon: DYNAMIC_ICONS.ph };
    } else if (lower.includes('oxygen') || lower.includes('oxigeno') || lower.includes('o2') || lower.includes('dissolved')) {
      baseTheme = { hex: '#0284c7', label: 'Oxígeno Disuelto', theme: 'theme-blue', bg: '#f0f9ff', stroke: '#0369a1', icon: DYNAMIC_ICONS.lluvia };
    } else if (lower.includes('turbid') || lower.includes('turbidez') || lower.includes('mv') || lower.includes('voltage')) {
      baseTheme = { hex: '#d97706', label: 'Turbidez', theme: 'theme-orange', bg: '#fffbeb', stroke: '#b45309', icon: DYNAMIC_ICONS.energia };
    } else if (lower.includes('temp')) {
      baseTheme = { hex: '#ea580c', label: 'Temperatura', theme: 'theme-red', bg: '#fff7ed', stroke: '#c2410c', icon: DYNAMIC_ICONS.termometro };
    } else if (lower.includes('hum')) {
      baseTheme = { hex: '#2563eb', label: 'Humedad', theme: 'theme-blue', bg: '#eff6ff', stroke: '#1d4ed8', icon: DYNAMIC_ICONS.humedad };
    } else if (lower.includes('salin') || lower.includes('conductiv')) {
      baseTheme = { hex: '#8b5cf6', label: 'Conductividad', theme: 'theme-purple', bg: '#f5f3ff', stroke: '#7c3aed', icon: DYNAMIC_ICONS.general };
    } else {
      const fallbackColor = DISTINCT_COLORS[idx % DISTINCT_COLORS.length];
      baseTheme = { ...fallbackColor, label: 'Variable', icon: DYNAMIC_ICONS.general };
    }

    if (icono && DYNAMIC_ICONS[icono]) {
      return { ...baseTheme, icon: DYNAMIC_ICONS[icono] };
    }
    return baseTheme;
  };

  const totalCheckedReadings = useMemo(() => {
    if (!historicalData.length || !checkedVarKeys.length || !effectiveLecturas.length) return 0;
    const selectedLecturas = effectiveLecturas.filter(l => checkedVarKeys.includes(l.unique_key));
    let sum = 0;
    historicalData.forEach(d => {
      selectedLecturas.forEach(l => {
        const val = d[l.data_type];
        if (val !== undefined && val !== null && !isNaN(parseFloat(val))) {
          sum += 1;
        }
      });
    });
    return sum;
  }, [historicalData, checkedVarKeys, effectiveLecturas]);

  const filteredHistoricalData = useMemo(() => {
    if (!historicalData.length || !checkedVarKeys.length || !effectiveLecturas.length) return [];
    const selectedLecturas = effectiveLecturas.filter(l => checkedVarKeys.includes(l.unique_key));
    return historicalData.filter(d => {
      return selectedLecturas.some(l => {
        const val = d[l.data_type];
        return val !== undefined && val !== null && !isNaN(parseFloat(val));
      });
    });
  }, [historicalData, checkedVarKeys, effectiveLecturas]);

  const kpis = useMemo(() => {
    if (!historicalData.length || !effectiveLecturas.length || !checkedVarKeys.length) return null;

    let stats = { count: totalCheckedReadings, timeBucketsCount: filteredHistoricalData.length, variables: {} };
    effectiveLecturas.forEach((l, index) => {
      if (!checkedVarKeys.includes(l.unique_key)) return;

      let avgValues = historicalData.map(d => d[l.data_type]).filter(v => v !== undefined && v !== null);
      let maxValues = historicalData.map(d => d[`${l.data_type}_max`]).filter(v => v !== undefined && v !== null);
      let minValues = historicalData.map(d => d[`${l.data_type}_min`]).filter(v => v !== undefined && v !== null);

      if (maxValues.length === 0) maxValues = avgValues;
      if (minValues.length === 0) minValues = avgValues;

      if (avgValues.length > 0) {
        const sum = avgValues.reduce((a, b) => a + b, 0);
        const avg = sum / avgValues.length;

        const max = Math.max(...maxValues);
        const min = Math.min(...minValues);

        const maxItem = historicalData.find(d => d[`${l.data_type}_max`] === max) || historicalData.find(d => d[l.data_type] === max);
        const minItem = historicalData.find(d => d[`${l.data_type}_min`] === min) || historicalData.find(d => d[l.data_type] === min);

        const formatExactNumber = (val) => {
          if (val === undefined || val === null || isNaN(val)) return '--';
          const num = Number(val);
          if (!Number.isFinite(num)) return '--';
          if (Number.isInteger(num)) return num;
          return Math.round((num + Number.EPSILON) * 100) / 100;
        };

        stats.variables[l.unique_key] = {
          promedio: formatExactNumber(avg),
          max: formatExactNumber(max),
          min: formatExactNumber(min),
          rawAvg: avg,
          rawMax: max,
          rawMin: min,
          maxRange: maxItem ? maxItem.label : '',
          maxExact: maxItem ? (maxItem[`${l.data_type}_max_at`] || maxItem[`${l.data_type}_min_at`]) : '',
          minRange: minItem ? minItem.label : '',
          minExact: minItem ? (minItem[`${l.data_type}_min_at`] || minItem[`${l.data_type}_max_at`]) : '',
          info: {
            tipo: l.label || l.tipo || 'Variable',
            unidad: l.unit || l.unidad || '',
            symbol_image: l.symbol_image,
            icono: l.icono,
            sensor: getSensorName(l),
            metricKey: l.tipo || l.nombre || l.data_type || l.unique_key,
            metricItem: l
          },
          theme: getTheme(l.data_type, l.icono, index)
        };
      } else {
        stats.variables[l.unique_key] = {
          promedio: '--',
          max: '--',
          min: '--',
          rawAvg: null,
          rawMax: null,
          rawMin: null,
          maxRange: '',
          maxExact: '',
          minRange: '',
          minExact: '',
          info: {
            tipo: l.label || l.tipo || 'Variable',
            unidad: l.unit || l.unidad || '',
            symbol_image: l.symbol_image,
            icono: l.icono,
            sensor: getSensorName(l),
            metricKey: l.tipo || l.nombre || l.data_type || l.unique_key,
            metricItem: l
          },
          theme: getTheme(l.data_type, l.icono, index)
        };
      }
    });
    return stats;
  }, [historicalData, effectiveLecturas, checkedVarKeys, totalCheckedReadings, filteredHistoricalData]);

  const selectedMetricsHaveData = useMemo(() => {
    return totalCheckedReadings > 0 && filteredHistoricalData.length > 0;
  }, [totalCheckedReadings, filteredHistoricalData]);

  const currentAgrupacionOptions = filterMode === 'day' ? agrupacionOptionsDay : filterMode === 'range' ? agrupacionOptionsRange : agrupacionOptionsHour;
  const currentAgrupacionValue = filterMode === 'day' ? groupingIntervalDay : filterMode === 'range' ? groupingIntervalRange : groupingIntervalHour;
  const currentAgrupacionLabel = currentAgrupacionOptions.find(o => o.value == currentAgrupacionValue)?.label || '';



  const handleExportCSVDirect = useCallback(() => {
    if (!filteredHistoricalData || filteredHistoricalData.length === 0) {
      alert(isEn ? 'No data available to export.' : 'No hay datos disponibles para exportar.');
      return;
    }

    const selectedLecturas = effectiveLecturas.filter(l => checkedVarKeys.includes(l.unique_key));
    if (selectedLecturas.length === 0) {
      alert(isEn ? 'Please select at least one metric to export.' : 'Por favor seleccione al menos una métrica para exportar.');
      return;
    }

    const escapeCsv = (val) => {
      if (val === null || val === undefined) return '""';
      const str = String(val).replace(/"/g, '""');
      return `"${str}"`;
    };

    // Cabecera CSV según estructura requerida
    const headers = [
      'Nodo / Dispositivo',
      'Serial',
      'Categoría',
      'Ubicación',
      'Nombre del Sensor',
      'Clave MQTT',
      'Variable',
      'Unidad',
      'Intervalo de Agrupación',
      'Hora Inicio Intervalo',
      'Hora Fin Intervalo',
      'Mínimo',
      'Máximo',
      'Valor Promedio'
    ];

    const rows = [headers.map(h => escapeCsv(h)).join(',')];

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

    const nodoNombre = nodoActivo?.nombre || nodoActivo?.name || nodoActivo?.alias || 'Dispositivo';
    const serial = nodoActivo?.serial_number || nodoActivo?.serial || '';
    const categoria = nodoActivo?.categoria || nodoActivo?.category || 'IoT';
    const ubicacion = getNodeLocationName(nodoActivo);
    const agrupacion = currentAgrupacionLabel || 'Sin agrupación';

    filteredHistoricalData.forEach(row => {
      let fullTxt = row.label || '';
      if (filterMode === 'range') {
        fullTxt = formatFullDateTime(row, currentAgrupacionValue);
      }
      let horaInicio = fullTxt;
      let horaFin = fullTxt;

      if (fullTxt.includes(' a ')) {
        const parts = fullTxt.split(' a ');
        horaInicio = parts[0].trim();
        horaFin = parts[1].trim();
      } else if (fullTxt.includes(' - ')) {
        const parts = fullTxt.split(' - ');
        horaInicio = parts[0].trim();
        horaFin = parts[1].trim();
      }

      selectedLecturas.forEach(l => {
        const sensorName = getSensorName(l) || 'Sensor Integrado';
        const claveMqtt = l.data_type || '';
        const variableName = l.tipo || l.nombre || l.label || l.data_type || '';

        const minRaw = row[`${l.data_type}_min`] !== undefined ? row[`${l.data_type}_min`] : row[l.data_type];
        const maxRaw = row[`${l.data_type}_max`] !== undefined ? row[`${l.data_type}_max`] : row[l.data_type];
        const avgRaw = row[l.data_type];

        const resMin = resolveConvertedValueAndUnit(minRaw, l, selectedUnitMap, metricasPresets, true);
        const resMax = resolveConvertedValueAndUnit(maxRaw, l, selectedUnitMap, metricasPresets, true);
        const resAvg = resolveConvertedValueAndUnit(avgRaw, l, selectedUnitMap, metricasPresets, true);

        const activeUnitSymbol = resAvg.unitSymbol || l.unidad || '';

        const minVal = minRaw !== undefined && minRaw !== null && minRaw !== '' ? resMin.valStr : '';
        const maxVal = maxRaw !== undefined && maxRaw !== null && maxRaw !== '' ? resMax.valStr : '';
        const avgVal = avgRaw !== undefined && avgRaw !== null && avgRaw !== '' ? resAvg.valStr : '';

        if (minVal !== '' || maxVal !== '' || avgVal !== '') {
          const line = [
            escapeCsv(nodoNombre),
            escapeCsv(serial),
            escapeCsv(categoria),
            escapeCsv(ubicacion),
            escapeCsv(sensorName),
            escapeCsv(claveMqtt),
            escapeCsv(variableName),
            escapeCsv(activeUnitSymbol),
            escapeCsv(agrupacion),
            escapeCsv(horaInicio),
            escapeCsv(horaFin),
            escapeCsv(minVal),
            escapeCsv(maxVal),
            escapeCsv(avgVal)
          ];
          rows.push(line.join(','));
        }
      });
    });

    const csvContent = '\uFEFF' + rows.join('\n');
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    const nodeNameClean = (nodoActivo?.nombre || nodoActivo?.serial_number || 'nodo').replace(/[^a-z0-9]/gi, '_');
    const dateStr = new Date().toISOString().slice(0, 10);
    link.href = url;
    link.setAttribute('download', `Historico_${nodeNameClean}_${dateStr}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }, [filteredHistoricalData, effectiveLecturas, checkedVarKeys, filterMode, currentAgrupacionValue, currentAgrupacionLabel, isEn, getSensorName, nodoActivo, formatFullDateTime]);

  const getThresholdStatus = (dataKey, payload) => {
    if (!payload || !dataKey) return { isLow: false, isHigh: false, minExp: null, maxExp: null };
    const keyStr = String(dataKey).toLowerCase().trim();
    const lecturaInfo = nodoActivo?.lecturas?.find(l => {
      const dt = String(l.data_type || '').toLowerCase().trim();
      const cm = String(l.clave_mqtt || '').toLowerCase().trim();
      const tp = String(l.tipo || '').toLowerCase().trim();
      const nm = String(l.nombre || '').toLowerCase().trim();
      return dt === keyStr || cm === keyStr || tp === keyStr || nm === keyStr;
    });
    if (!lecturaInfo) return { isLow: false, isHigh: false, minExp: null, maxExp: null };
    const val = payload[dataKey];
    const findVal = (keys) => {
      for (const k of keys) {
        if (lecturaInfo[k] !== undefined && lecturaInfo[k] !== null && lecturaInfo[k] !== '') {
          const parsed = parseFloat(lecturaInfo[k]);
          if (!isNaN(parsed)) return parsed;
        }
      }
      for (const subKey of ['metrica', 'subvariable', 'template', 'subvariable_template', 'config']) {
        if (lecturaInfo[subKey] && typeof lecturaInfo[subKey] === 'object') {
          for (const k of keys) {
            if (lecturaInfo[subKey][k] !== undefined && lecturaInfo[subKey][k] !== null && lecturaInfo[subKey][k] !== '') {
              const parsed = parseFloat(lecturaInfo[subKey][k]);
              if (!isNaN(parsed)) return parsed;
            }
          }
        }
      }
      return null;
    };
    const minExp = findVal(['minExpected', 'min_expected', 'min_esperado', 'min_alerta', 'valor_minimo', 'min_val']);
    const maxExp = findVal(['maxExpected', 'max_expected', 'max_esperado', 'max_alerta', 'valor_maximo', 'max_val']);
    if (minExp === null && maxExp === null) return { isLow: false, isHigh: false, minExp, maxExp };

    const metricBaseUnit = normalizeSourceUnit(lecturaInfo?.unidad || lecturaInfo?.unit || '') || (lecturaInfo?.unidad || lecturaInfo?.unit || '') || '°C';
    const { unitStr: activeUnitStr } = resolveConvertedValueAndUnit(val, lecturaInfo, selectedUnitMap, metricasPresets);
    const convertedMin = (minExp !== null && !isNaN(minExp)) ? directConvert(minExp, metricBaseUnit, activeUnitStr) : null;
    const convertedMax = (maxExp !== null && !isNaN(maxExp)) ? directConvert(maxExp, metricBaseUnit, activeUnitStr) : null;

    let isLow = false;
    let isHigh = false;
    if (val !== undefined && val !== null && !isNaN(parseFloat(val))) {
      const v = parseFloat(val);
      if (convertedMin !== null && v < convertedMin) isLow = true;
      else if (convertedMax !== null && v > convertedMax) isHigh = true;
    }
    return { isLow, isHigh, minExp: convertedMin, maxExp: convertedMax };
  };
  if (isLoadingNodes) {
    return <AdminLoader />;
  }

  if (!nodoActivo && nodos.length === 0) {
    return (
      <div className="historico-container" style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', minHeight: '60vh' }}>
        <div style={{ textAlign: 'center', padding: '2.5rem', background: '#ffffff', borderRadius: '14px', border: '1px solid #e2e8f0', boxShadow: '0 4px 16px rgba(0,0,0,0.05)' }}>
          <h3 style={{ margin: 0, color: '#0f172a', fontSize: '1.15rem', fontWeight: 700 }}>
            {isEn ? 'No Nodes' : 'Sin Nodos'}
          </h3>
        </div>
      </div>
    );
  }

  return (
    <div className="historico-container">
      {/* 1. HEADER */}
      <div className="historico-header-bar">
        <div className="historico-header-left">
          <div className="historico-icon-wrapper">
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24">
              <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
            </svg>
          </div>
          <div className="historico-header-titles">
            <p style={{ margin: 0 }}>
              {isEn
                ? 'Query and analyze historical telemetry data stored in the Data Warehouse using different levels of temporal aggregation.'
                : 'Consulta y analiza los datos históricos almacenados en el Data Warehouse mediante diferentes niveles de agregación temporal.'}
            </p>
          </div>
        </div>

      </div>

      {/* 2. NODE INFO CARD */}
      <div className="historico-node-card" style={{ display: 'flex', flexDirection: 'column', gap: '14px', padding: '16px 20px' }}>

        {/* FILA SUPERIOR: Selector + Ruta (Izquierda) | Estado + Última Lectura (Derecha - Misma Línea) */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '16px', width: '100%' }}>

          {/* Izquierda: Icono, Selector y Ruta */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '14px', flex: '1 1 320px' }}>
            <div className="node-icon-circle theme-blue" style={{ width: '42px', height: '42px', flexShrink: 0 }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" width="22" height="22">
                <rect x="2" y="2" width="20" height="8" rx="2" ry="2"></rect>
                <rect x="2" y="14" width="20" height="8" rx="2" ry="2"></rect>
                <line x1="6" y1="6" x2="6.01" y2="6"></line>
                <line x1="6" y1="18" x2="6.01" y2="18"></line>
              </svg>
            </div>

            <div className="node-info-text" style={{ position: 'relative' }}>
              <span className="node-label">{isEn ? 'Selected node' : 'Nodo seleccionado'}</span>
              <div className="node-select-wrapper" onClick={toggleDropdown}>
                <div
                  key={nodoActivo ? `active-node-${nodoActivo.id}` : 'loading-node'}
                  className="node-select-custom"
                >
                  {nodoActivo ? nodoActivo.nombre || nodoActivo.serial_number : (isEn ? 'Loading node...' : 'Cargando nodo...')}
                </div>
                <svg className="node-select-icon" style={{ transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.25s ease' }} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><polyline points="6 9 12 15 18 9"></polyline></svg>
              </div>

              {/* Ruta Informativa: / Categoría / Ubicación / Nombre del Nodo */}
              {nodoActivo && (
                <div className="node-breadcrumb-path">
                  <span style={{ color: '#cbd5e1', fontWeight: 800 }}>/</span>
                  <span style={{ color: '#2563eb', fontWeight: 700 }}>{getNodeCategory(nodoActivo)}</span>
                  <span style={{ color: '#cbd5e1', fontWeight: 800 }}>/</span>
                  <span style={{ color: '#475569' }}>{nodoActivo.ubicacion_nombre || 'Campus ULEAM'}</span>
                  <span style={{ color: '#cbd5e1', fontWeight: 800 }}>/</span>
                  <strong style={{ color: '#0f2c59' }}>{nodoActivo.nombre}</strong>
                </div>
              )}

              {isDropdownOpen && (
                <>
                  {isMobile && (
                    <div
                      className="node-dropdown-backdrop"
                      onClick={(e) => { e.stopPropagation(); setIsDropdownOpen(false); }}
                    />
                  )}
                  <div className="node-dropdown-wrapper">
                    <div className="custom-dropdown-menu" style={{ position: 'relative', top: 0, minWidth: isMobile ? '100%' : '320px' }}>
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
                                onClick={(e) => {
                                  e.stopPropagation();
                                  setNodoActivo(n);
                                  setIsDropdownOpen(false);
                                  setExpandedCategories({});
                                }}
                                onMouseDown={(e) => {
                                  e.stopPropagation();
                                  setNodoActivo(n);
                                  setIsDropdownOpen(false);
                                  setExpandedCategories({});
                                }}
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
                      <div className="custom-dropdown-menu" style={{ position: 'relative', top: 0, marginLeft: '4px', minWidth: '240px' }}>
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
                              onMouseDown={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (nodoActivo?.id !== n.id) {
                                  setNodoActivo(n);
                                }
                                setIsDropdownOpen(false);
                                setExpandedCategories({});
                              }}
                              onClick={(e) => {
                                e.preventDefault();
                                e.stopPropagation();
                                if (nodoActivo?.id !== n.id) {
                                  setNodoActivo(n);
                                }
                                setIsDropdownOpen(false);
                                setExpandedCategories({});
                              }}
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
                </>
              )}
            </div>
          </div>

          {/* Derecha (En la MISMA línea superior): Estado del Nodo */}
          <div style={{ display: 'flex', alignItems: 'center', gap: '24px', flexWrap: 'wrap' }}>
            <div style={{ display: 'flex', flexDirection: 'column' }}>
              <span className="node-label" style={{ fontSize: '0.7rem', marginBottom: '4px' }}>{isEn ? 'Node status' : 'Estado del nodo'}</span>
              <div className={`status-badge ${isNodeActive ? '' : 'inactive'}`}>
                <span className="dot"></span>
                {isNodeActive ? (isEn ? 'Active' : 'Activo') : (isEn ? 'Inactive' : 'Inactivo')}
              </div>
            </div>
          </div>

        </div>

        {/* FILA INFERIOR: Variables Disponibles (Abajo de la línea superior) */}
        <div style={{ borderTop: '1px solid #f1f5f9', paddingTop: '10px', marginTop: '2px', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '8px' }}>
            <span className="node-label" style={{ fontSize: '0.72rem', display: 'block' }}>
              {isEn ? `Available variables:` : `Variables disponibles:`}
              <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#0f2c59', background: '#f1f5f9', padding: '2px 8px', borderRadius: '10px', marginLeft: '6px' }}>
                <strong className="notranslate" translate="no">{checkedVarKeys.length}</strong> {isEn ? 'of' : 'de'} <strong className="notranslate" translate="no">{filteredLecturas.length}</strong> {isEn ? 'selected' : 'marcadas'}
              </span>
            </span>
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              {filteredLecturas.length > 0 && (
                <>
                  <button
                    type="button"
                    onClick={handleToggleFreeMode}
                    style={{
                      padding: '4px 10px',
                      borderRadius: '8px',
                      border: selectionMode === 'free' ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                      background: selectionMode === 'free' ? '#2563eb' : '#ffffff',
                      color: selectionMode === 'free' ? '#ffffff' : '#475569',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      cursor: 'pointer',
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '5px',
                      boxShadow: selectionMode === 'free' ? '0 2px 8px rgba(37, 99, 235, 0.25)' : 'none',
                      transition: 'all 0.2s ease'
                    }}
                    title={isEn ? "Select any variable freely" : "Marcar cualquier combinación de variables sin restricciones"}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="13" height="13">
                      <path d="M12 2l2.4 5 5.6.8-4 4 1 5.6-5-2.6-5 2.6 1-5.6-4-4 5.6-.8z" />
                    </svg>
                    {selectionMode === 'free'
                      ? (isEn ? 'Free Select (Active)' : 'Selección Libre (Activo)')
                      : (isEn ? 'Free Select' : 'Selección Libre')}
                  </button>

                  {canShowPorUnidadButton && (
                    <button
                      type="button"
                      onClick={handleToggleByUnitMode}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '8px',
                        border: selectionMode === 'unit' ? '1.5px solid #059669' : '1px solid #cbd5e1',
                        background: selectionMode === 'unit' ? '#059669' : '#ffffff',
                        color: selectionMode === 'unit' ? '#ffffff' : '#475569',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '5px',
                        boxShadow: selectionMode === 'unit' ? '0 2px 8px rgba(5, 150, 105, 0.25)' : 'none',
                        transition: 'all 0.2s ease'
                      }}
                      title={isEn ? "Select variables with same unit" : "Marcar solo variables que compartan la misma unidad de medida"}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="13" height="13">
                        <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0l12.6 12.6z" />
                        <line x1="14.5" y1="9.5" x2="16.5" y2="11.5" />
                        <line x1="11.5" y1="6.5" x2="13.5" y2="8.5" />
                      </svg>
                      {selectionMode === 'unit'
                        ? (isEn ? 'By Unit (Active)' : 'Por unidad (Activo)')
                        : (isEn ? 'Por unidad' : 'Por unidad')}
                    </button>
                  )}

                  {filteredLecturas.length > 1 && (
                    <button
                      type="button"
                      onClick={handleSelectAllVars}
                      style={{
                        padding: '4px 10px',
                        borderRadius: '8px',
                        border: '1px solid #cbd5e1',
                        background: '#f8fafc',
                        color: '#334155',
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        cursor: 'pointer',
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '4px'
                      }}
                      title={isEn ? "Select all variables" : "Seleccionar todas las variables disponibles"}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                        <polyline points="20 6 9 17 4 12" />
                      </svg>
                      {isEn ? 'Select All' : 'Todas'}
                    </button>
                  )}
                </>
              )}
              {selectionMode === 'unit' && activeSelectedUnit && (
                <span style={{ fontSize: '0.7rem', fontWeight: 700, color: '#047857', background: '#ecfdf5', border: '1px solid #a7f3d0', padding: '2px 8px', borderRadius: '8px' }}>
                  {isEn ? `Active Unit: ${activeSelectedUnit}` : `Unidad activa: ${activeSelectedUnit}`}
                </span>
              )}
            </div>
          </div>
          <div className="custom-horizontal-scrollbar" style={{
            display: 'flex',
            flexWrap: 'nowrap',
            overflowX: 'auto',
            gap: '8px',
            alignItems: 'center',
            paddingBottom: '6px',
            width: '100%',
            maxWidth: '100%',
            boxSizing: 'border-box',
            WebkitOverflowScrolling: 'touch',
            scrollbarWidth: 'auto',
            scrollbarColor: '#cbd5e1 #f1f5f9'
          }}>
            {filteredLecturas.length > 0 ? (
              filteredLecturas.map((l, idx) => {
                const isChecked = checkedVarKeys.includes(l.unique_key);
                const isSameUnit = !activeSelectedUnit || l.unidad === activeSelectedUnit;
                const mainColor = getMetricColor(l.unique_key);

                const isBlocked = selectionMode === 'unit' && !isChecked && !isSameUnit;
                const tooltipText = isBlocked
                  ? (isEn ? `Different measurement units (${l.unidad} vs ${activeSelectedUnit})` : `Unidades de medidas diferentes (${l.unidad} vs ${activeSelectedUnit})`)
                  : (isChecked
                    ? (isEn ? 'Click to deselect variable' : 'Click para desmarcar variable')
                    : (isEn ? 'Click to select variable' : 'Click para seleccionar variable'));

                return (
                  <button
                    key={l.unique_key}
                    type="button"
                    disabled={isBlocked}
                    onClick={() => !isBlocked && handleToggleVarKey(l.unique_key)}
                    title={getSensorName(l) ? `Sensor: ${getSensorName(l)}` : tooltipText}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      padding: '4px 12px',
                      borderRadius: '20px',
                      border: `1.5px solid ${isBlocked ? '#cbd5e1' : isChecked ? mainColor : '#cbd5e1'}`,
                      background: isBlocked ? '#f8fafc' : isChecked ? `${mainColor}14` : '#ffffff',
                      color: isBlocked ? '#94a3b8' : isChecked ? '#0f2c59' : '#475569',
                      fontSize: '0.78rem',
                      fontWeight: isChecked ? 800 : 600,
                      cursor: isBlocked ? 'not-allowed' : 'pointer',
                      opacity: isBlocked ? 0.6 : 1,
                      boxShadow: isChecked ? `0 2px 6px ${mainColor}25` : 'none',
                      transition: 'all 0.2s ease',
                      flexShrink: 0,
                      whiteSpace: 'nowrap'
                    }}
                  >
                    <span style={{ width: '14px', height: '14px', borderRadius: '4px', border: `1.5px solid ${isBlocked ? '#cbd5e1' : isChecked ? mainColor : '#94a3b8'}`, background: isBlocked ? '#f1f5f9' : isChecked ? mainColor : '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', fontSize: '9px', fontWeight: 900 }}>
                      {isChecked ? '✓' : isBlocked ? '✕' : ''}
                    </span>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                      <span>
                        {l.tipo}{' '}
                        <UnitSwitcherBadge
                          metricItem={l}
                          selectedUnitMap={selectedUnitMap}
                          setSelectedUnitMap={setSelectedUnitMap}
                          presets={metricasPresets}
                          isEn={isEn}
                          withParentheses={true}
                        />
                      </span>
                    </div>
                  </button>
                );
              })
            ) : (
              <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontStyle: 'italic' }}>
                {isEn ? 'This node has no registered telemetry variables.' : 'Este nodo no tiene variables de telemetría registradas.'}
              </span>
            )}
          </div>
        </div>

      </div>

      {/* 3. FILTER ROW */}
      <div className="historico-filter-row">
        <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
          <div className="filter-tabs-container">
            <button className={`filter-tab ${filterMode === 'day' ? 'active' : ''}`} onClick={() => { setFilterMode('day'); setStartDate(today); setEndDate(today); }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              {isEn ? 'Specific Day' : 'Día específico'}
            </button>
            <button className={`filter-tab ${filterMode === 'range' ? 'active' : ''}`} onClick={() => { setFilterMode('range'); setStartDate(getGuayaquilDate(-7)); setEndDate(today); }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                <rect x="3" y="4" width="18" height="18" rx="2" ry="2"></rect>
                <line x1="16" y1="2" x2="16" y2="6"></line>
                <line x1="8" y1="2" x2="8" y2="6"></line>
                <line x1="3" y1="10" x2="21" y2="10"></line>
              </svg>
              {isEn ? 'Date Range' : 'Rango de fechas'}
            </button>
            <button className={`filter-tab ${filterMode === 'hour' ? 'active' : ''}`} onClick={() => { setFilterMode('hour'); setStartDate(today); setEndDate(today); setSelectedHour(getGuayaquilHour()); }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                <circle cx="12" cy="12" r="10"></circle>
                <polyline points="12 6 12 12 16 14"></polyline>
              </svg>
              {isEn ? 'Specific Hour' : 'Hora específica'}
            </button>
          </div>
          <div style={{ marginTop: '8px', marginBottom: '16px', fontSize: '0.75rem', color: '#94a3b8' }}>
            {isEn ? <>Shortcut: <strong>Ctrl + ← / →</strong> to switch modes</> : <>Atajo: <strong>Ctrl + ← / →</strong> para cambiar entre modos</>}
          </div>
        </div>

        <div className="filter-controls-card">
          <div className="controls-group-wrapper">
            {(filterMode === 'day' || filterMode === 'hour') && (
              <CustomDatePicker
                label={isEn ? 'Date' : 'Fecha'}
                value={startDate}
                onChange={handleStartDateChange}
                maxDate={today}
                shortcutHint={isEn ? '<strong>← / →</strong> to change day' : '<strong>← / →</strong> para cambiar día'}
              />
            )}

            {filterMode === 'range' && (
              <>
                <CustomDatePicker
                  label={isEn ? 'Start Date' : 'Fecha Inicio'}
                  value={startDate}
                  onChange={handleStartDateChange}
                  maxDate={getPrevDayStr(today)}
                  shortcutHint={isEn ? '<strong>← / →</strong> to change day' : '<strong>← / →</strong> para cambiar día'}
                />
                <CustomDatePicker
                  label={isEn ? 'End Date' : 'Fecha Fin'}
                  value={endDate}
                  onChange={handleEndDateChange}
                  minDate={getNextDayStr(startDate)}
                  maxDate={today}
                  shortcutHint={isEn ? '<strong>Ctrl + Alt + ← / →</strong> to change day' : '<strong>Ctrl + Alt + ← / →</strong> para cambiar día'}
                />
              </>
            )}

            {filterMode === 'hour' && (
              <div className="control-item hour-dropdown-container" style={{ position: 'relative' }}>
                <div
                  className={`control-input ${isHourDropdownOpen ? 'active' : ''}`}
                  style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', userSelect: 'none' }}
                  onClick={() => setIsHourDropdownOpen(!isHourDropdownOpen)}
                >
                  <span key={`hour-val-${selectedHour}`} className="notranslate" translate="no" style={{ display: 'flex', alignItems: 'center' }}>
                    <span style={{ color: '#64748b', marginRight: '6px', fontWeight: '600' }}>{isEn ? 'Hour:' : 'Hora:'}</span>
                    <span>{String(selectedHour).padStart(2, '0')}:00</span>
                  </span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14" style={{ transform: isHourDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                    <polyline points="6 9 12 15 18 9"></polyline>
                  </svg>
                </div>
                {isHourDropdownOpen && (
                  <div className="custom-hour-dropdown">
                    <div className="hour-grid">
                      {[...Array(24)].map((_, i) => (
                        <button
                          key={i}
                          className={`hour-btn ${selectedHour == i ? 'selected' : ''}`}
                          onClick={(e) => { e.stopPropagation(); setSelectedHour(i); setIsHourDropdownOpen(false); }}
                        >
                          <span className="notranslate" translate="no">{String(i).padStart(2, '0')}:00</span>
                        </button>
                      ))}
                    </div>
                    <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #e2e8f0', fontSize: '0.75rem', color: '#64748b', textAlign: 'center' }}>
                      {isEn ? <>Shortcut: <strong>Ctrl + Alt + ↑ / ↓</strong> to navigate</> : <>Atajo: <strong>Ctrl + Alt + ↑ / ↓</strong> para navegar</>}
                    </div>
                  </div>
                )}
              </div>
            )}

            <div className="control-item agrupacion-dropdown-container" style={{ position: 'relative' }}>
              <div
                className={`control-input ${isAgrupacionDropdownOpen ? 'active' : ''}`}
                style={{ cursor: 'pointer', display: 'flex', justifyContent: 'space-between', alignItems: 'center', userSelect: 'none' }}
                onClick={() => setIsAgrupacionDropdownOpen(!isAgrupacionDropdownOpen)}
              >
                <span key={`grouping-label-${currentAgrupacionValue}-${filterMode}`} className="notranslate" translate="no" style={{ display: 'flex', alignItems: 'center' }}>
                  <span style={{ color: '#64748b', marginRight: '6px', fontWeight: '600' }}>{isEn ? 'Grouping:' : 'Agrupación:'}</span>
                  <span>{currentAgrupacionLabel}</span>
                </span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14" style={{ transform: isAgrupacionDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>
                  <polyline points="6 9 12 15 18 9"></polyline>
                </svg>
              </div>

              {isAgrupacionDropdownOpen && (
                <div className="custom-hour-dropdown" style={{ minWidth: '320px' }}>
                  <div className="hour-grid">
                    {currentAgrupacionOptions.map(opt => (
                      <button
                        key={opt.value}
                        className={`hour-btn ${currentAgrupacionValue == opt.value ? 'selected' : ''}`}
                        onClick={(e) => {
                          e.stopPropagation();
                          if (filterMode === 'day') setGroupingIntervalDay(opt.value);
                          if (filterMode === 'range') setGroupingIntervalRange(opt.value);
                          if (filterMode === 'hour') setGroupingIntervalHour(opt.value);
                          setIsAgrupacionDropdownOpen(false);
                        }}
                      >
                        <span className="notranslate" translate="no">{opt.label}</span>
                      </button>
                    ))}
                  </div>
                  <div style={{ marginTop: '12px', paddingTop: '12px', borderTop: '1px solid #e2e8f0', fontSize: '0.75rem', color: '#64748b', textAlign: 'center' }}>
                    {isEn ? <>Shortcut: <strong>Ctrl + ↑ / ↓</strong> to navigate</> : <>Atajo: <strong>Ctrl + ↑ / ↓</strong> para navegar</>}
                  </div>
                </div>
              )}
            </div>

            <div className="info-alert-box">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18" style={{ color: '#2563eb' }}>
                <circle cx="12" cy="12" r="10" />
                <line x1="12" y1="16" x2="12" y2="12" />
                <line x1="12" y1="8" x2="12.01" y2="8" />
              </svg>
              <p key={`info-box-${filterMode}-${startDate}-${endDate}-${filteredHistoricalData.length}`}>
                {isEn ? 'Showing averages for period' : 'Mostrando promedios para el período'} <br />
                <strong className="notranslate" translate="no">{startDate} {filterMode === 'range' ? (isEn ? ` to ${endDate}` : ` al ${endDate}`) : ''} ({filteredHistoricalData.length} {isEn ? 'records' : 'registros'})</strong>
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* 4. KPI CARDS */}
      {(kpis || isLoadingHistory) && (
        <div className="kpi-grid">
          {isLoadingHistory ? (
            [...Array((nodoActivo?.lecturas?.length || 2) + 1)].map((_, i) => (
              <div key={`loading-kpi-${i}`} className="kpi-card-unified" style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '140px' }}>
                <div className="custom-spinner"></div>
              </div>
            ))
          ) : (
            <>
              {Object.entries(kpis.variables).map(([key, stat]) => {
                const metricItem = stat.info?.metricItem || effectiveLecturas.find(l => l.unique_key === key);

                const resAvg = resolveConvertedValueAndUnit(stat.rawAvg ?? stat.promedio, metricItem, selectedUnitMap, metricasPresets, true);
                const resMax = resolveConvertedValueAndUnit(stat.rawMax ?? stat.max, metricItem, selectedUnitMap, metricasPresets, true);
                const resMin = resolveConvertedValueAndUnit(stat.rawMin ?? stat.min, metricItem, selectedUnitMap, metricasPresets, true);

                return (
                  <div key={key} className="kpi-card-unified">
                    <div className="kpi-unified-header">
                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', padding: '0', flexShrink: 0 }}>
                        <img
                          src={formatImageUrl(stat.info?.symbol_image || stat.info?.icono || '/symbols/default.webp')}
                          alt={stat.info?.tipo || 'Métrica'}
                          onError={(e) => {
                            e.currentTarget.onerror = null;
                            e.currentTarget.src = formatImageUrl('/symbols/default.webp');
                          }}
                          style={{ width: '32px', height: '32px', objectFit: 'contain', background: 'transparent' }}
                        />
                      </div>
                      <div className="kpi-content">
                        <span className="kpi-label">{isEn ? `Average ${stat.info.tipo}` : `Promedio ${stat.info.tipo}`}</span>
                        {getSensorName(stat.info) && (
                          <SensorMarqueeBadge name={getSensorName(stat.info)} isEn={isEn} />
                        )}
                        <div className="kpi-value">
                          {resAvg.valStr}{' '}
                          <UnitSwitcherBadge
                            metricItem={metricItem}
                            selectedUnitMap={selectedUnitMap}
                            setSelectedUnitMap={setSelectedUnitMap}
                            presets={metricasPresets}
                            isEn={isEn}
                            withParentheses={false}
                            unitColor="#0f2c59"
                          />
                        </div>
                      </div>
                    </div>
                    <div className="kpi-unified-footer">
                      <div className="kpi-sub-stat" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px' }}>
                        <span className="kpi-sub-label">
                          <svg viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2.5" width="12" height="12"><polyline points="17 8 20 5 23 8" /><line x1="20" y1="5" x2="20" y2="12" /></svg>
                          {isEn ? 'Maximum' : 'Máxima'}
                        </span>
                        <span className="kpi-sub-value" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '1px' }}>
                          <span style={{ fontWeight: 800 }}>{resMax.valStr} {resMax.unitSymbol}</span>
                          {stat.maxRange && <small style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 500 }}>{isEn ? 'Range:' : 'Rango:'} {stat.maxRange}</small>}
                          {stat.maxExact && (
                            <small style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 500 }}>{isEn ? `at ${stat.maxExact} h` : `a las ${stat.maxExact} h`}</small>
                          )}
                        </span>
                      </div>
                      <div className="kpi-sub-stat" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '2px' }}>
                        <span className="kpi-sub-label">
                          <svg viewBox="0 0 24 24" fill="none" stroke="#4f46e5" strokeWidth="2.5" width="12" height="12"><polyline points="17 12 20 15 23 12" /></svg>
                          {isEn ? 'Minimum' : 'Mínima'}
                        </span>
                        <span className="kpi-sub-value" style={{ display: 'flex', flexDirection: 'column', alignItems: 'flex-start', gap: '1px' }}>
                          <span style={{ fontWeight: 800 }}>{resMin.valStr} {resMin.unitSymbol}</span>
                          {stat.minRange && <small style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 500 }}>{isEn ? 'Range:' : 'Rango:'} {stat.minRange}</small>}
                          {stat.minExact && (
                            <small style={{ color: '#64748b', fontSize: '0.72rem', fontWeight: 500 }}>{isEn ? `at ${stat.minExact} h` : `a las ${stat.minExact} h`}</small>
                          )}
                        </span>
                      </div>
                    </div>
                  </div>
                );
              })}

              <div className="kpi-card-unified" style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
                <div className="kpi-unified-header" style={{ borderBottom: 'none', height: '100%' }}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', background: 'transparent', padding: '0', flexShrink: 0 }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2" width="28" height="28">
                      <line x1="18" y1="20" x2="18" y2="10"></line>
                      <line x1="12" y1="20" x2="12" y2="4"></line>
                      <line x1="6" y1="20" x2="6" y2="14"></line>
                    </svg>
                  </div>
                  <div className="kpi-content">
                    <span className="kpi-label">{isEn ? 'Reading Count' : 'Cantidad de lecturas'}</span>
                    <div className="kpi-value">{kpis.count}</div>
                    <span className="kpi-subtext">{isEn ? 'Processed records' : 'Registros procesados'}</span>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      <div className="historico-data-table-card">
        {filteredHistoricalData.length > 0 ? (
          <>
            <div className="table-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                <h2 className="table-title">Detalle de Registros</h2>
                <span className="table-badge">{filteredHistoricalData.length} registros</span>
              </div>
              <button
                type="button"
                onClick={handleExportCSVDirect}
                title={isEn ? "Export telemetry to CSV" : "Exportar lecturas a CSV"}
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  background: 'rgba(148, 193, 31, 0.08)',
                  color: '#4A4A49',
                  border: '1.5px solid #94C11F',
                  borderRadius: '8px',
                  padding: '5px 12px',
                  fontWeight: 700,
                  fontSize: '0.8rem',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: '0 2px 5px rgba(0, 0, 0, 0.04)'
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="#94C11F" strokeWidth="2.3" width="15" height="15">
                  <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                  <polyline points="7 10 12 15 17 10" />
                  <line x1="12" y1="15" x2="12" y2="3" />
                </svg>
                <span>Exportar CSV</span>
              </button>
            </div>
        <div className="table-responsive-container">
          <table className={`data-table ${checkedVarKeys.length <= 2 ? 'compact-layout' : ''}`}>
            <thead>
              <tr>
                <th rowSpan="2" className="sticky-col">Fecha / Hora</th>
                {(() => {
                  const activeLecturas = filteredLecturas.filter(l => checkedVarKeys.includes(l.unique_key));
                  return activeLecturas.map(l => {
                    const sName = getSensorName(l);
                    return (
                      <th
                        key={l.unique_key}
                        colSpan="3"
                        style={{
                          textAlign: 'center',
                          borderLeft: '1px solid #cbd5e1',
                          padding: '8px 10px',
                          verticalAlign: 'middle'
                        }}
                      >
                        <div style={{ fontWeight: 700, fontSize: '0.82rem', color: '#0f2c59', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                          {l.tipo || l.nombre || l.label || l.data_type}{' '}
                          <UnitSwitcherBadge
                            metricItem={l}
                            selectedUnitMap={selectedUnitMap}
                            setSelectedUnitMap={setSelectedUnitMap}
                            presets={metricasPresets}
                            isEn={isEn}
                            withParentheses={true}
                          />
                        </div>
                        {sName && (
                          <div style={{ marginTop: '4px', display: 'flex', justifyContent: 'center', alignItems: 'center' }}>
                            <SensorMarqueeBadge name={sName} isSubbadge={true} isEn={isEn} />
                          </div>
                        )}
                      </th>
                    );
                  });
                })()}
              </tr>
              <tr>
                {(() => {
                  const activeLecturas = filteredLecturas.filter(l => checkedVarKeys.includes(l.unique_key));
                  return activeLecturas.map(l => {
                    return (
                      <React.Fragment key={l.unique_key + '-cols'}>
                        <th style={{ textAlign: 'center', backgroundColor: '#f8fafc', borderLeft: '1px solid #cbd5e1' }}>Mínimo</th>
                        <th style={{ textAlign: 'center', backgroundColor: '#f8fafc' }}>Promedio</th>
                        <th style={{ textAlign: 'center', backgroundColor: '#f8fafc' }}>Máximo</th>
                      </React.Fragment>
                    );
                  });
                })()}
              </tr>
            </thead>
            <tbody>
              {filteredHistoricalData.map((row, i) => {
                const activeLecturas = filteredLecturas.filter(l => checkedVarKeys.includes(l.unique_key));
                return (
                  <tr key={i}>
                    <td className="sticky-col" style={{ verticalAlign: 'middle' }}>
                      {filterMode === 'range' ? (
                        (() => {
                          const fullTxt = formatFullDateTime(row, currentAgrupacionValue);
                          return (
                            <div className="date-time-marquee-container">
                              <div className="date-time-marquee-content">
                                <span>{fullTxt}&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;{fullTxt}&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp;</span>
                              </div>
                            </div>
                          );
                        })()
                      ) : (
                        <strong>{row.label}</strong>
                      )}
                    </td>
                    {activeLecturas.map(l => {
                      const rawMin = row[`${l.data_type}_min`] !== undefined ? row[`${l.data_type}_min`] : row[l.data_type];
                      const rawMax = row[`${l.data_type}_max`] !== undefined ? row[`${l.data_type}_max`] : row[l.data_type];
                      const rawAvg = row[l.data_type];

                      const resMin = resolveConvertedValueAndUnit(rawMin, l, selectedUnitMap, metricasPresets, true);
                      const resMax = resolveConvertedValueAndUnit(rawMax, l, selectedUnitMap, metricasPresets, true);
                      const resAvg = resolveConvertedValueAndUnit(rawAvg, l, selectedUnitMap, metricasPresets, true);

                      const minValDisp = rawMin !== undefined && rawMin !== null && rawMin !== '' ? resMin.valStr : '-';
                      const maxValDisp = rawMax !== undefined && rawMax !== null && rawMax !== '' ? resMax.valStr : '-';
                      const avgValDisp = rawAvg !== undefined && rawAvg !== null && rawAvg !== '' ? resAvg.valStr : '-';

                      const minTime = formatAtTime(row[`${l.data_type}_min_at`]);
                      const maxTime = formatAtTime(row[`${l.data_type}_max_at`]);

                      return (
                        <React.Fragment key={l.data_type + '-' + i}>
                          <td
                            style={{
                              textAlign: 'center',
                              borderLeft: '1px solid #cbd5e1',
                              color: '#475569',
                              fontWeight: 400,
                              padding: '8px 10px'
                            }}
                          >
                            <div>{minValDisp}</div>
                            {minTime && <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '1px', fontWeight: 500 }}>a las {minTime} h</div>}
                          </td>
                          <td
                            style={{
                              textAlign: 'center',
                              fontWeight: 700,
                              color: '#0f172a',
                              backgroundColor: 'transparent',
                              padding: '8px 10px'
                            }}
                          >
                            <span>
                              {avgValDisp}
                            </span>
                          </td>
                          <td
                            style={{
                              textAlign: 'center',
                              color: '#475569',
                              fontWeight: 400,
                              padding: '8px 10px'
                            }}
                          >
                            <div>{maxValDisp}</div>
                            {maxTime && <div style={{ fontSize: '0.68rem', color: '#64748b', marginTop: '1px', fontWeight: 500 }}>a las {maxTime} h</div>}
                          </td>
                        </React.Fragment>
                      );
                    })}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </>
    ) : (
      <div style={{
        display: 'flex',
        flexDirection: 'column',
        alignItems: 'center',
        justifyContent: 'center',
        padding: '52px 24px',
        textAlign: 'center',
        color: '#64748b',
        gap: '12px'
      }}>
        <div style={{
          width: '56px',
          height: '56px',
          borderRadius: '16px',
          background: '#f1f5f9',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          marginBottom: '4px'
        }}>
          <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" width="28" height="28">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
            <polyline points="14 2 14 8 20 8" />
            <line x1="16" y1="13" x2="8" y2="13" />
            <line x1="16" y1="17" x2="8" y2="17" />
          </svg>
        </div>
        <div style={{ fontWeight: 800, fontSize: '1.05rem', color: '#1e293b' }}>
          {isEn ? 'No data available to display' : 'No hay datos para mostrar'}
        </div>
        <div style={{ fontSize: '0.85rem', color: '#64748b', maxWidth: '420px', lineHeight: 1.5 }}>
          {isEn
            ? 'No telemetry records were found for the selected period or filters.'
            : 'No se encontraron registros de telemetría para el período o filtros seleccionados.'}
        </div>
      </div>
    )}
  </div>

      {/* ── FLOATING SPEED-DIAL METRIC SELECTOR DRAGGABLE (CELULARES / PANTALLAS PEQUEÑAS) ── */}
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

          {/* Botones de cada métrica del nodo activo (Circulares perfectos por defecto) */}
          {filteredLecturas.length > 0 && filteredLecturas.map((l, idx) => {
            const isChecked = checkedVarKeys.includes(l.unique_key);
            const isSameUnit = !activeSelectedUnit || l.unidad === activeSelectedUnit;
            const isBlocked = selectionMode === 'unit' && !isChecked && !isSameUnit;
            const palette = ['#10b981', '#3b82f6', '#f97316', '#8b5cf6', '#ec4899', '#06b6d4', '#eab308', '#6366f1'];
            const mainColor = palette[idx % palette.length];
            const unitText = l.unidad || l.tipo || '';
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
                  color: isBlocked ? '#94a3b8' : isChecked ? mainColor : '#334155',
                  fontSize: unitFontSize
                }}
              >
                {isChecked && <span style={{ marginRight: showFullNames ? '4px' : '2px', fontWeight: 900, fontSize: '0.7rem' }}>✓</span>}
                {showFullNames ? (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                    <span>{l.tipo} <small style={{ opacity: 0.85 }}>({l.unidad})</small></span>
                    {getSensorName(l) && <SensorMarqueeBadge name={getSensorName(l)} isSubbadge={true} isEn={isEn} />}
                  </span>
                ) : (
                  <span style={{ lineHeight: 1, textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '36px' }}>{unitText}</span>
                )}
              </button>
            );
          })}
        </div>

        {/* Botón de selección por unidad que se desplaza horizontalmente al lado del botón principal */}
        {canShowPorUnidadButton && filteredLecturas.length > 0 && (
          <button
            type="button"
            className={`mobile-fab-unit-toggle-btn ${isFabOpen ? 'open' : ''} ${selectionMode === 'unit' ? 'active' : ''}`}
            onClick={handleToggleByUnitMode}
            title={selectionMode === 'unit' ? (isEn ? "Disable unit selection" : "Desactivar selección por unidad") : (isEn ? "Enable unit selection" : "Habilitar selección por unidad de métricas")}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="14" height="14">
              <path d="M21.3 15.3a2.4 2.4 0 0 1 0 3.4l-2.6 2.6a2.4 2.4 0 0 1-3.4 0L2.7 8.7a2.4 2.4 0 0 1 0-3.4l2.6-2.6a2.4 2.4 0 0 1 3.4 0l12.6 12.6z" />
            </svg>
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
            {checkedVarKeys.length > 0 && filteredLecturas.length > 0
              ? (filteredLecturas.find(l => checkedVarKeys.includes(l.unique_key))?.unidad || '📊')
              : '📊'}
          </span>
        </button>
      </div>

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
                          <line x1="9" y1="18" x2="9" y2="23" /><line x1="15" y1="1" x2="15" y2="6" />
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



    </div>
  );
}
