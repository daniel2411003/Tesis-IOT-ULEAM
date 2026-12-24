import { API_BASE_URL, fetchDeduplicated } from '../config/api';
import { echo } from '../config/echo';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { createPortal } from 'react-dom';
import { useSearchParams, Link, useNavigate } from 'react-router-dom';
import { AreaChart, Area, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Label, ReferenceLine, LabelList } from 'recharts';
import html2canvas from 'html2canvas';
import '../styles/VisualizarMapa.css';
import EditableText from '../components/EditableText';
import ModalExportarCSV from '../components/ModalExportarCSV';
import { useLanguage } from '../context/LanguageContext';
import { usePageTitle } from '../hooks/usePageTitle';
import KPICardRenderer from '../components/common/KPICardRenderer';

import {
  formatDecimalValue,
  resolveConvertedValueAndUnit,
  directConvert,
  getStorageBaseUnit,
  getAvailableUnitsForMetric,
  canConvertUnits,
  evaluateFormula,
  isStringMetric,
  shouldHideMetricFromCharts,
  isMetricNamedString,
  isGenericStringDataMetric,
  getMetricItemUnitKey,
  UnitSwitcherBadge
} from '../utils/unitConverter';

// Icono de Calendario SVG
const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16" style={{ display: 'inline-block', verticalAlign: 'middle' }}>
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);

// Mapeador de iconos SVG premium para las categorías públicas (reemplazando emojis)
const getCategorySVGIcon = (catName) => {
  const name = (catName || '').toLowerCase();

  // Icono de Educación/Universidad (Uleam, Laica, etc.)
  if (name.includes('universidad') || name.includes('uleam') || name.includes('laica')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="22" height="22">
        <path d="M22 10v6M2 10l10-5 10 5-10 5z" strokeLinecap="round" strokeLinejoin="round" />
        <path d="M6 12v5c0 2 2 3 6 3s6-1 6-3v-5" strokeLinecap="round" strokeLinejoin="round" />
      </svg>
    );
  }

  // Icono de IoT/Red/Nodos
  if (name.includes('red') || name.includes('iot') || name.includes('nodo')) {
    return (
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="22" height="22">
        <circle cx="12" cy="12" r="4" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="4" cy="4" r="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="20" cy="4" r="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="20" cy="20" r="2" strokeLinecap="round" strokeLinejoin="round" />
        <circle cx="4" cy="20" r="2" strokeLinecap="round" strokeLinejoin="round" />
        <line x1="5.41" y1="5.41" x2="9.17" y2="9.17" strokeLinecap="round" />
        <line x1="18.59" y1="5.41" x2="14.83" y2="9.17" strokeLinecap="round" />
        <line x1="18.59" y1="18.59" x2="14.83" y2="14.83" strokeLinecap="round" />
        <line x1="5.41" y1="18.59" x2="9.17" y2="14.83" strokeLinecap="round" />
      </svg>
    );
  }

  // Icono fallback de Microprocesador/Hardware
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="22" height="22">
      <rect x="4" y="4" width="16" height="16" rx="2" ry="2" strokeLinecap="round" strokeLinejoin="round" />
      <rect x="9" y="9" width="6" height="6" strokeLinecap="round" strokeLinejoin="round" />
      <line x1="9" y1="1" x2="9" y2="4" strokeLinecap="round" />
      <line x1="15" y1="1" x2="15" y2="4" strokeLinecap="round" />
      <line x1="9" y1="20" x2="9" y2="23" strokeLinecap="round" />
      <line x1="15" y1="20" x2="15" y2="23" strokeLinecap="round" />
      <line x1="20" y1="9" x2="23" y2="9" strokeLinecap="round" />
      <line x1="20" y1="15" x2="23" y2="15" strokeLinecap="round" />
      <line x1="1" y1="9" x2="4" y2="9" strokeLinecap="round" />
      <line x1="1" y1="15" x2="4" y2="15" strokeLinecap="round" />
    </svg>
  );
};

// Valor KPI con auto-scroll horizontal suave cuando el número + unidad excede el ancho interno del medidor
const AutoScrollKPIValue = ({ valueStr, unitStr, hasValue, fontSize }) => {
  const containerRef = useRef(null);
  const contentRef = useRef(null);
  const [overflowDist, setOverflowDist] = useState(0);

  useEffect(() => {
    const checkOverflow = () => {
      const container = containerRef.current;
      const content = contentRef.current;
      if (!container || !content) return;
      const diff = Math.ceil(content.scrollWidth - container.clientWidth);
      setOverflowDist(diff > 2 ? diff + 6 : 0);
    };

    checkOverflow();
    if (typeof ResizeObserver !== 'undefined' && containerRef.current) {
      const ro = new ResizeObserver(checkOverflow);
      ro.observe(containerRef.current);
      if (contentRef.current) ro.observe(contentRef.current);
      return () => ro.disconnect();
    }
  }, [valueStr, unitStr, fontSize]);

  const durationSec = Math.max(4.5, Math.min(12, 3.2 + overflowDist / 26));

  return (
    <div
      ref={containerRef}
      className="notranslate kpi-gauge-value-viewport"
      translate="no"
      style={{
        width: '100%',
        overflow: 'hidden',
        display: 'flex',
        justifyContent: overflowDist > 0 ? 'flex-start' : 'center',
        alignItems: 'baseline',
        pointerEvents: 'none'
      }}
    >
      <div
        ref={contentRef}
        className={overflowDist > 0 ? 'kpi-gauge-value-marquee' : ''}
        style={{
          fontSize,
          fontWeight: 900,
          color: !hasValue ? '#94a3b8' : '#3f454d',
          lineHeight: 1.05,
          display: 'inline-flex',
          alignItems: 'baseline',
          justifyContent: 'center',
          gap: '5px',
          whiteSpace: 'nowrap',
          flexShrink: 0,
          '--kpi-scroll-dist': `-${overflowDist}px`,
          '--kpi-scroll-duration': `${durationSec}s`
        }}
      >
        <span>{valueStr}</span>
        {hasValue && unitStr && (
          <span style={{ fontSize: '0.62em', fontWeight: 800, color: '#475569' }}>
            {unitStr}
          </span>
        )}
      </div>
    </div>
  );
};

const DYNAMIC_ICONS_PUBLIC = {
  termometro: { class: 'theme-blue', hex: '#1d4ed8', bg: '#eff6ff', icon: <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" /> },
  humedad: { class: 'theme-blue', hex: '#1d4ed8', bg: '#eff6ff', icon: <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" /> },
  presion: { class: 'theme-green', hex: '#94C11F', bg: '#f7fbe9', icon: <><circle cx="12" cy="12" r="9" /><line x1="12" y1="12" x2="15" y2="9" /></> },
  viento: { class: 'theme-cyan', hex: '#06b6d4', bg: '#ecfeff', icon: <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.73-8.27A2.5 2.5 0 1 1 19.5 12H2" /> },
  lluvia: { class: 'theme-purple', hex: '#8b5cf6', bg: '#f5f3ff', icon: <path d="M20 16.58A5 5 0 0 0 18 7h-1.26A8 8 0 1 0 4 15.25M8 16v4m4-2v4m4-4v4" /> },
  luz: { class: 'theme-orange', hex: '#f59e0b', bg: '#fffbeb', icon: <><circle cx="12" cy="12" r="5" /><line x1="12" y1="1" x2="12" y2="3" /><line x1="4.22" y1="4.22" x2="5.64" y2="5.64" /><line x1="18.36" y1="18.36" x2="19.78" y2="19.78" /><line x1="1" y1="12" x2="3" y2="12" /><line x1="21" y1="12" x2="23" y2="12" /><line x1="4.22" y1="19.78" x2="5.64" y2="18.36" /><line x1="18.36" y1="5.64" x2="19.78" y2="4.22" /></> },
  energia: { class: 'theme-blue', hex: '#6366f1', bg: '#eef2ff', icon: <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" /> },
  ph: { class: 'theme-green', hex: '#94C11F', bg: '#f7fbe9', icon: <path d="M10 2v7.31L4.75 18.25A2 2 0 0 0 6.46 21.2h11.08a2 2 0 0 0 1.71-2.95L14 9.31V2" /> },
  sonido: { class: 'theme-purple', hex: '#a855f7', bg: '#faf5ff', icon: <><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5" /><path d="M15.54 8.46a5 5 0 0 1 0 7.07" /></> },
  general: { class: 'theme-blue', hex: '#1d4ed8', bg: '#eff6ff', icon: <><polygon points="12 2 2 7 12 12 22 7 12 2" /><polyline points="2 17 12 22 22 17" /><polyline points="2 12 12 17 22 12" /></> }
};

const VAR_PALETTE = [
  { class: 'theme-blue', hex: '#1d4ed8', bg: '#eff6ff', border: '#93c5fd' },   // Darker Blue
  { class: 'theme-green', hex: '#94C11F', bg: '#f7fbe9', border: '#cce580' },  // ULEAM Official Green
  { class: 'theme-red', hex: '#b91c1c', bg: '#fef2f2', border: 'rgba(185, 28, 28, 0.25)' },    // ULEAM Official Red
  { class: 'theme-gray', hex: '#4A4A49', bg: '#f4f4f4', border: '#d1d1d1' },   // ULEAM Official Gray
  { class: 'theme-amber', hex: '#d97706', bg: '#fffbeb', border: '#fcd34d' },  // Amber Orange
  { class: 'theme-purple', hex: '#8b5cf6', bg: '#f5f3ff', border: '#c4b5fd' }, // Violet / Purple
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

// Componente Custom Select para la Selección de Nodo / Dispositivo en la Interfaz Pública
const PublicCustomSelectNode = ({ nodos, selectedNodeId, onSelect, placeholder = null }) => {
  const { t } = useLanguage();
  const defaultPlaceholder = placeholder || t("map.select_device_node", "-- Seleccionar Dispositivo / Nodo --");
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
  const displayText = selectedNode ? selectedNode.nombre : defaultPlaceholder;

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
              <span>{defaultPlaceholder}</span>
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

// Botón Marcar Todas parcial con estado neutro inicial y hover verde
const MarcarTodasBtnPartial = ({ onClick }) => {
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
        border: `1.5px solid ${hovered ? '#10b981' : '#cbd5e1'}`,
        backgroundColor: hovered ? '#ecfdf5' : '#ffffff',
        color: hovered ? '#047857' : '#334155',
        fontWeight: 700,
        fontSize: '0.81rem',
        cursor: 'pointer',
        boxShadow: '0 2px 5px rgba(0,0,0,0.04)',
        transition: 'all 0.2s ease',
        whiteSpace: 'nowrap'
      }}
      title="Marcar todas las variables"
    >
      <span style={{
        width: '15px',
        height: '15px',
        borderRadius: '4px',
        border: `1.5px solid ${hovered ? '#10b981' : '#94a3b8'}`,
        backgroundColor: hovered ? '#10b981' : '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        color: hovered ? '#ffffff' : 'transparent',
        fontSize: '10px',
        fontWeight: 900,
        transition: 'all 0.2s ease'
      }}>✓</span>
      <span>Marcar Todas</span>
    </button>
  );
};

// Botón Desmarcar Todas con hover de borde rojo y X resaltada
const DesmarcarTodasBtn = ({ onClick }) => {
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
      title="Desmarcar todas las variables y volver a vista individual"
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
      <span>Desmarcar Todas</span>
    </button>
  );
};

// Botón SVG únicamente (icon-only) para Desmarcar Todas (Hover Rojo)
const DesmarcarTodasIconBtn = ({ onClick }) => {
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
        background: 'transparent',
        border: 'none',
        padding: '4px',
        color: hovered ? '#dc2626' : '#64748b',
        cursor: 'pointer',
        transition: 'all 0.15s ease',
        flexShrink: 0
      }}
      title="Desmarcar todas las variables y volver a vista individual"
    >
      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
        <line x1="18" y1="6" x2="6" y2="18" />
        <line x1="6" y1="6" x2="18" y2="18" />
      </svg>
    </button>
  );
};

const formatTimestampCard = (rawFecha) => {
  if (!rawFecha || rawFecha === '--') {
    return '--';
  }

  let d;
  if (typeof rawFecha === 'number') {
    d = new Date(rawFecha > 1e11 ? rawFecha : rawFecha * 1000);
  } else if (typeof rawFecha === 'string') {
    let str = rawFecha.trim().replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();
    if (!str || str === '--') return '--';

    // 1. Coincidencia YYYY-MM-DD HH:MM:SS o YYYY/MM/DD
    const matchYMD = str.match(/^(\d{4})[-/](\d{1,2})[-/](\d{1,2})[T\s,]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);
    // 2. Coincidencia DD/MM/YYYY HH:MM:SS o DD-MM-YYYY
    const matchDMY = str.match(/^(\d{1,2})[-/](\d{1,2})[-/](\d{4})[T\s,]+(\d{1,2}):(\d{1,2})(?::(\d{1,2}))?/);

    if (matchYMD) {
      d = new Date(parseInt(matchYMD[1], 10), parseInt(matchYMD[2], 10) - 1, parseInt(matchYMD[3], 10), parseInt(matchYMD[4], 10), parseInt(matchYMD[5], 10), matchYMD[6] ? parseInt(matchYMD[6], 10) : 0);
    } else if (matchDMY) {
      d = new Date(parseInt(matchDMY[3], 10), parseInt(matchDMY[2], 10) - 1, parseInt(matchDMY[1], 10), parseInt(matchDMY[4], 10), parseInt(matchDMY[5], 10), matchDMY[6] ? parseInt(matchDMY[6], 10) : 0);
    } else {
      d = new Date(str);
    }
  } else if (rawFecha instanceof Date) {
    d = rawFecha;
  }

  if (!d || isNaN(d.getTime())) {
    const s = String(rawFecha).replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();
    return s || '--';
  }

  const day = String(d.getDate()).padStart(2, '0');
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const year = d.getFullYear();
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  const seconds = String(d.getSeconds()).padStart(2, '0');

  return `${day}/${month}/${year}, ${hours}:${minutes}:${seconds}`;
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

// Clave segura para series en Recharts (evita caracteres especiales para identificadores CSS/SVG de degradados)
const getLecturaChartSeriesKey = (l) => {
  if (!l) return '';
  if (typeof l === 'string') return `m_${l.replace(/[^a-zA-Z0-9_]/g, '_')}`;
  const uKey = getLecturaUniqueKey(l);
  return `m_${String(uKey).replace(/[^a-zA-Z0-9_]/g, '_')}`;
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

const extractHHMMSS = (inputStr, rawTimestamp) => {
  if (inputStr && typeof inputStr === 'string') {
    const str = inputStr.trim().replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();
    if (str.includes(' ')) {
      const parts = str.split(/\s+/);
      const lastPart = parts[parts.length - 1];
      if (lastPart.includes(':')) return lastPart;
    }
    if (str.includes('T')) {
      const timePart = str.split('T')[1].split('.')[0];
      if (timePart.includes(':')) return timePart;
    }
    if (str.includes(',')) {
      const timePart = str.split(',')[1].trim();
      if (timePart.includes(':')) return timePart;
    }
    if (str.includes(':')) {
      return str;
    }
  }

  const d = rawTimestamp
    ? new Date(rawTimestamp > 1e11 ? rawTimestamp : rawTimestamp * 1000)
    : new Date();
  if (!isNaN(d.getTime())) {
    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  const dNow = new Date();
  const pad = (n) => String(n).padStart(2, '0');
  return `${pad(dNow.getHours())}:${pad(dNow.getMinutes())}:${pad(dNow.getSeconds())}`;
};

// Helper universal para normalizar timestamps a milisegundos estándar
const getNormalizedTimestamp = (item) => {
  if (!item) return 0;
  // 1. Si tiene timestamp numérico
  if (item.timestamp !== undefined && item.timestamp !== null) {
    const num = Number(item.timestamp);
    if (!isNaN(num) && num > 0) {
      return num < 1e11 ? num * 1000 : num; // Normalizar segundos (10 dígitos) a milisegundos (13 dígitos)
    }
  }
  // 2. Si tiene created_at (string ISO o timestamp)
  if (item.created_at) {
    const parsed = new Date(item.created_at).getTime();
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  // 3. Si tiene dateTime ("dd/mm/yyyy, hh:mm:ss" o "yyyy-mm-dd hh:mm:ss")
  if (item.dateTime && typeof item.dateTime === 'string') {
    const cleanDt = item.dateTime.replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();
    if (cleanDt.includes(', ')) {
      const parts = cleanDt.split(', ');
      if (parts.length === 2) {
        const [d, m, y] = parts[0].split('/').map(Number);
        const [h, min, s] = parts[1].split(':').map(Number);
        if (y && m && d) {
          const dt = new Date(y, m - 1, d, h || 0, min || 0, s || 0).getTime();
          if (!isNaN(dt) && dt > 0) return dt;
        }
      }
    }
    const parsed = new Date(cleanDt.replace(/-/g, '/')).getTime();
    if (!isNaN(parsed) && parsed > 0) return parsed;
  }
  // 4. Si solo tiene time o shortTime ("hh:mm:ss")
  const tStr = item.shortTime || item.time;
  if (tStr && typeof tStr === 'string') {
    const cleanTime = tStr.replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();
    const tParts = cleanTime.split(':').map(Number);
    if (tParts.length >= 2) {
      const now = new Date();
      now.setHours(tParts[0], tParts[1], tParts[2] || 0, 0);
      return now.getTime();
    }
  }
  return 0;
};

// Tooltip personalizado para el gráfico público
const CustomPublicChartTooltip = ({ active, payload, label, nodoSeleccionado, activeLecturas = [], isDayViewMode = false, isByUnitMode = false }) => {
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

  // 1. En modo día completo (24h): si no se recibió dato real en este punto, no mostrar la tarjeta flotante
  if (isDayViewMode) {
    const hasAnyDayData = payload.some(p => {
      const k = p.dataKey;
      const specific = itemData[`${k}_hasData`] ?? itemData[`${k}_isReal`];
      if (specific !== undefined) return Boolean(specific);
      return Boolean(itemData.hasData);
    });
    if (!hasAnyDayData) return null;
  }

  // 2. En caso de múltiples series o marcar por unidad: si no se recibió dato real en este punto, no mostrar la tarjeta flotante
  if (payload.length > 1 || isByUnitMode) {
    const hasAnyRealData = payload.some(p => {
      const k = p.dataKey;
      return Boolean(itemData[`${k}_isReal`] ?? itemData[`${k}_hasData`]);
    });
    if (!hasAnyRealData) return null;
  }

  let dateStr = '';
  let timeStr = label || itemData.time || itemData.shortTime || '';

  if (isByUnitMode) {
    // En marcar por unidad: mostrar el rango de la agrupación en el encabezado (ej: 16:30 - 16:35)
    if (itemData.timeRange) {
      timeStr = itemData.timeRange;
    } else if (itemData.slotIndex !== undefined) {
      const totalStartMin = itemData.slotIndex * 5;
      const totalEndMin = (itemData.slotIndex + 1) * 5;
      const sH = String(Math.floor(totalStartMin / 60)).padStart(2, '0');
      const sM = String(totalStartMin % 60).padStart(2, '0');
      const eH = String(Math.floor(totalEndMin / 60) % 24).padStart(2, '0');
      const eM = String(totalEndMin % 60).padStart(2, '0');
      timeStr = `${sH}:${sM} - ${eH}:${eM}`;
    } else if (itemData.time && itemData.time.includes(':')) {
      const parts = itemData.time.split(':');
      const h = parseInt(parts[0], 10);
      const m = parseInt(parts[1], 10);
      if (!isNaN(h) && !isNaN(m)) {
        const endTotalMin = h * 60 + m + 5;
        const eH = String(Math.floor(endTotalMin / 60) % 24).padStart(2, '0');
        const eM = String(endTotalMin % 60).padStart(2, '0');
        timeStr = `${parts[0]}:${parts[1]} - ${eH}:${eM}`;
      }
    }
  } else {
    // En modo individual (incluso si está activo 24h): mostrar directamente la hora exacta de la última lectura específica de esa métrica
    if (isDayViewMode) {
      const activeKey = payload[0]?.dataKey;
      const pool = (activeLecturas && activeLecturas.length > 0) ? activeLecturas : (nodoSeleccionado?.lecturas || []);
      const matched = pool.find(l =>
        getLecturaChartSeriesKey(l) === activeKey ||
        getLecturaUniqueKey(l) === String(activeKey)
      );

      const candidateTimeKeys = [
        activeKey ? `${activeKey}_realTime` : null,
        matched ? `${getLecturaChartSeriesKey(matched)}_realTime` : null,
        matched ? `${getLecturaUniqueKey(matched)}_realTime` : null,
        matched ? `${matched.data_type}_realTime` : null
      ].filter(Boolean);

      let realT = null;
      for (const tk of candidateTimeKeys) {
        if (itemData[tk]) {
          realT = itemData[tk];
          break;
        }
      }

      if (realT) {
        timeStr = extractHHMMSS(realT);
      } else if (itemData.shortTime) {
        timeStr = extractHHMMSS(itemData.shortTime);
      } else if (itemData.time) {
        timeStr = itemData.time;
      }
    }
  }

  // Extraer fecha y hora de dateTime o created_at
  const activeKeyForDate = payload[0]?.dataKey;
  const specificDateTime = itemData[`${activeKeyForDate}_dateTime`] || itemData.dateTime || itemData.created_at;
  if (specificDateTime) {
    const parts = String(specificDateTime).split(/[\s,]+/);
    if (parts.length >= 2) {
      dateStr = parts[0];
      if (!timeStr) timeStr = parts[1];
    } else {
      dateStr = specificDateTime;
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

  // Fallback de fecha actual en formato DD/MM/YYYY
  if (!dateStr) {
    dateStr = new Date().toLocaleDateString('es-ES', { day: '2-digit', month: '2-digit', year: 'numeric' });
  }

  const lecturas = nodoSeleccionado?.lecturas || [];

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
        {(() => {
          const visibleItems = payload.filter(item => {
            const k = item.dataKey;
            if (isDayViewMode) {
              const specific = itemData[`${k}_hasData`] ?? itemData[`${k}_isReal`];
              return specific !== undefined ? Boolean(specific) : Boolean(itemData.hasData);
            }
            if (payload.length > 1 || isByUnitMode) {
              return Boolean(itemData[`${k}_isReal`] ?? itemData[`${k}_hasData`]);
            }
            return true;
          });

          if (!visibleItems.length) return null;

          return visibleItems.map((item, idx) => {
            const color = item.color || item.fill || '#1d4ed8';
            const dataTypeKey = item.dataKey || item.name;
            const pool = (activeLecturas && activeLecturas.length > 0) ? activeLecturas : lecturas;

            // 1. Coincidencia exacta por clave de serie de Recharts
            let matchedLectura = pool.find(l =>
              getLecturaChartSeriesKey(l) === dataTypeKey ||
              getLecturaUniqueKey(l) === String(dataTypeKey)
            );

            // 2. Si no hubo coincidencia por clave, buscar por coincidencia de sensor en item.name
            if (!matchedLectura && item.name) {
              matchedLectura = pool.find(l => {
                const sName = getSensorName(l);
                return sName && item.name.toLowerCase().includes(sName.toLowerCase());
              });
            }

            // 3. Fallback solo si hay 1 sola lectura en el pool
            if (!matchedLectura && pool.length === 1) {
              matchedLectura = pool[0];
            }

            // The item.name format is "Tipo (unit)" or "Tipo (unit) [Sensor]"
            // Extract unit from name first (it uses effectiveUnit), fall back to lectura unidad
            const unitFromName = item.name ? (item.name.match(/\(([^)]+)\)/) || [])[1] : null;
            const unit = unitFromName || matchedLectura?.unidad || item.unit || '';
            // item.value is already converted (chartData has converted values)
            const displayVal = formatDecimalValue(item.value);

            let labelText = '';
            if (matchedLectura) {
              const sName = getSensorName(matchedLectura);
              const vName = matchedLectura.alias || matchedLectura.tipo || '';
              labelText = sName ? `${vName} (${sName})` : vName;
            } else if (item.name) {
              labelText = item.name.replace(/\s*\([^)]*\)\s*/g, ' ').trim();
            }

            // Hora específica de esta lectura en la agrupación
            const candidateTimeKeys = [
              `${dataTypeKey}_realTime`,
              `${item.dataKey}_realTime`,
              matchedLectura ? `${getLecturaChartSeriesKey(matchedLectura)}_realTime` : null,
              matchedLectura ? `${getLecturaUniqueKey(matchedLectura)}_realTime` : null,
              matchedLectura ? `${matchedLectura.data_type}_realTime` : null,
              'realTime',
              'shortTime',
              'time'
            ].filter(Boolean);

            let rawReadingTime = null;
            for (const tk of candidateTimeKeys) {
              if (itemData[tk]) {
                rawReadingTime = itemData[tk];
                break;
              }
            }
            const readingTime = rawReadingTime ? extractHHMMSS(rawReadingTime) : null;

            if (isByUnitMode) {
              return (
                <div key={idx} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '14px' }}>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: color, display: 'inline-block', flexShrink: 0 }} />
                    <span style={{ fontWeight: 800, color: '#ffffff', fontSize: '0.88rem' }}>
                      {displayVal} {unit}
                    </span>
                  </div>
                  {readingTime && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: '5px', color: '#94a3b8', fontSize: '0.78rem', fontWeight: 600 }}>
                      <span style={{ color: '#475569', marginRight: '2px' }}>|</span>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="12" height="12" style={{ color: '#38bdf8', flexShrink: 0 }}>
                        <circle cx="12" cy="12" r="9" />
                        <polyline points="12 6 12 12 15 14" />
                      </svg>
                      <span style={{ color: '#e2e8f0', fontFamily: 'monospace' }}>{readingTime}</span>
                    </div>
                  )}
                </div>
              );
            }

            return (
              <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                <span style={{ width: '10px', height: '10px', borderRadius: '2px', backgroundColor: color, display: 'inline-block', flexShrink: 0 }} />
                {payload.length > 1 && labelText ? (
                  <span style={{ fontWeight: 700, color: '#cbd5e1', fontSize: '0.80rem' }}>
                    {labelText}:
                  </span>
                ) : null}
                <span style={{ fontWeight: 800, color: '#ffffff', fontSize: '0.88rem' }}>
                  {displayVal} {unit}
                </span>
              </div>
            );
          });
        })()}
      </div>
    </div>
  );
};

// Garante ticks con hora exacta en formato 24h (hh:mm:ss) para la XAxis
const CustomXAxisTick = ({ x, y, payload, isMultiGridMode, isMobile, isAmpliado, liveMode, isDayViewMode = false }) => {
  if (!payload || !payload.value || payload.value === '__start_pad__' || payload.value === '__end_pad__' || String(payload.value).startsWith('__')) return null;
  const rawStr = String(payload.value).trim().replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '');
  const parts = rawStr.split(' ');
  let timeText = parts.length >= 2 ? parts[parts.length - 1] : rawStr;

  // En modo día completo: renderizar marcas horarias limpias sin fecha amontonada debajo
  if (isDayViewMode) {
    return (
      <g transform={`translate(${x},${y})`}>
        <text textAnchor="middle" fill="#0f2c59" fontSize={isMobile ? "8.5" : "10.5"} fontWeight="800">
          <tspan x="0" dy="12">{timeText}</tspan>
        </text>
      </g>
    );
  }

  let dateText = parts.length >= 2 ? parts[0] : null;
  if (!dateText && payload?.payload) {
    const p = payload.payload;
    const dt = p.dateTime || p.created_at || p.fecha || p.timestamp || p.time || p.date || p.time_full;
    if (dt) {
      const dtStr = String(dt).trim();
      const dmyMatch = dtStr.match(/^(\d{2}\/\d{2}\/\d{4})/);
      if (dmyMatch) {
        dateText = dmyMatch[1];
      } else {
        const dObj = new Date(dtStr.includes(' ') && !dtStr.includes('T') ? dtStr.replace(' ', 'T') : dtStr);
        if (!isNaN(dObj.getTime())) {
          const pad = (n) => String(n).padStart(2, '0');
          dateText = `${pad(dObj.getDate())}/${pad(dObj.getMonth() + 1)}/${dObj.getFullYear()}`;
        }
      }
    }
  }

  const isLiveReading = Boolean(payload?.payload?.isLive || payload?.payload?.is_live);
  const showLiveDot = liveMode !== undefined ? (liveMode && isLiveReading) : isLiveReading;

  const shouldRotate = (isMultiGridMode || isMobile) && !isAmpliado;

  if (shouldRotate) {
    return (
      <g transform={`translate(${x},${y})`}>
        {showLiveDot && <title>Lectura recibida en vivo</title>}
        <text
          x={0}
          y={0}
          dy={10}
          dx={-2}
          textAnchor="end"
          transform="rotate(-28)"
          fill="#0f2c59"
          fontSize={isMobile ? "9.5" : "10.5"}
          fontWeight="800"
        >
          {showLiveDot && (
            <tspan fill="#10b981" fontSize="13" fontWeight="900">● </tspan>
          )}
          {timeText}
        </text>
      </g>
    );
  }

  return (
    <g transform={`translate(${x},${y})`}>
      {showLiveDot && <title>Lectura recibida en vivo</title>}
      <text textAnchor="middle" fill="#0f172a">
        <tspan x="0" dy="11" fill="#0f2c59" fontSize="11.5" fontWeight="800">
          {showLiveDot && (
            <tspan fill="#10b981" fontSize="13" fontWeight="900">● </tspan>
          )}
          {timeText}
        </tspan>
        {isAmpliado && dateText && (
          <tspan x="0" dy="13" fill="#64748b" fontSize="9.5" fontWeight="700">{dateText}</tspan>
        )}
      </text>
    </g>
  );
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

// Helper para obtener lista ordenada de claves candidatas para una lectura (priorizando subtopic y nsm_id sobre la clave genérica)
const getCandidateKeysForLectura = (itemOrDataType) => {
  if (!itemOrDataType) return [];
  if (typeof itemOrDataType === 'string') return [itemOrDataType];

  const l = itemOrDataType;

  // Si es un sensor compuesto (agrupación de lecturas para plantilla personalizada),
  // sus candidateKeys deben incluir las claves de todas las lecturas hijas que contiene.
  if ((l.isCompositeSensor || l.sensorLecturas) && Array.isArray(l.sensorLecturas) && l.sensorLecturas.length > 0) {
    const allKeys = [];
    l.sensorLecturas.forEach(child => {
      getCandidateKeysForLectura(child).forEach(k => {
        if (!allKeys.includes(k)) allKeys.push(k);
      });
    });
    if (allKeys.length > 0) return allKeys;
  }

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

    const subLower = subtopic.toLowerCase();
    const rawLower = rawKey.toLowerCase();
    const normSub = subtopic.normalize("NFD").replace(/[\u0300-\u036f]/g, "").toLowerCase();

    if (subLower !== subtopic) {
      keys.push(`${subLower}/${rawKey}`);
      keys.push(`${subLower}::${rawKey}`);
      keys.push(`${rawKey}_${subLower}`);
    }
    if (normSub !== subtopic && normSub !== subLower) {
      keys.push(`${normSub}/${rawKey}`);
      keys.push(`${normSub}::${rawKey}`);
      keys.push(`${rawKey}_${normSub}`);
    }
    if (rawLower !== rawKey) {
      keys.push(`${subtopic}/${rawLower}`);
      keys.push(`${subLower}/${rawLower}`);
      keys.push(`${normSub}/${rawLower}`);
    }
  }
  if (nsmId) {
    keys.push(`nsm_${nsmId}`);
    if (rawKey) {
      keys.push(`nsm_${nsmId}_${rawKey}`);
    }
  }
  if (sensorId && rawKey) {
    keys.push(`sensor_${sensorId}_${rawKey}`);
  }
  if (sensorName && rawKey) {
    keys.push(`sensor_${sensorName}_${rawKey}`);
  }
  // Clave cruda / genérica (rawKey):
  // Se incluye siempre (al final) como respaldo para lecturas en vivo o WebSocket
  // que transmitan la clave JSON sin prefijo de subtopic.
  if (rawKey) {
    if (!keys.includes(rawKey)) keys.push(rawKey);
    const rawLower = rawKey.toLowerCase();
    if (rawLower !== rawKey && !keys.includes(rawLower)) keys.push(rawLower);
  }
  return keys;
};

// Etiqueta flotante en la derecha a la altura Y exacta del último valor recibido (con overflow visible sin entrecortarse)
const CustomRightLabel = (props) => {
  const { viewBox, valueText, color } = props;
  if (!viewBox || !valueText) return null;
  const { x, y, width } = viewBox;
  const rightX = x + width + 4;
  const badgeWidth = Math.max((valueText || '').length * 8 + 18, 56);

  return (
    <g className="custom-right-label-badge" transform={`translate(${rightX}, ${y})`} style={{ transition: 'transform 1.55s cubic-bezier(0.4, 0, 0.2, 1)', overflow: 'visible' }}>
      <circle cx="-4" cy="0" r="4.5" fill={color} stroke="#ffffff" strokeWidth="1.5" style={{ transition: 'all 0.8s ease-in-out' }} />
      <g transform="translate(2, -12)">
        <rect
          x="0"
          y="0"
          width={badgeWidth}
          height="24"
          rx="0"
          ry="0"
          fill={color}
          stroke="#ffffff"
          strokeWidth="1.5"
          style={{ filter: 'drop-shadow(0px 3px 6px rgba(0,0,0,0.25))', transition: 'all 0.8s ease-in-out' }}
        />
        <text
          x={badgeWidth / 2}
          y="15.5"
          fill="#ffffff"
          fontSize="11"
          fontWeight="900"
          textAnchor="middle"
          fontFamily="'Montserrat', sans-serif"
        >
          {valueText}
        </text>
      </g>
    </g>
  );
};

// Componente para dibujar la gráfica Recharts interactiva en tiempo real (eje único a la izquierda)
const PublicRechartsChart = ({ history = [], nodoSeleccionado, activeVariables = {}, tipoGrafico, onDescargarClick, onAmpliarClick, isAmpliado = false, liveMode = false, hideLegend = false, chartLayoutMode = 'single', showAreaGradient = true, showDataLabels = false, selectedUnitMap = {}, setSelectedUnitMap, metricasPresets = [], isByUnitMode = false, isDayViewMode = false, dayStartSlot = 0, dayEndSlot = null, selectedSensorFilter = 'all' }) => {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const allLecturas = nodoSeleccionado?.lecturas || [];
  const lecturas = (selectedSensorFilter && selectedSensorFilter !== 'all')
    ? allLecturas.filter(l => getSensorName(l) === selectedSensorFilter)
    : allLecturas;
  const rawActiveLecturas = lecturas.filter(l => isLecturaActive(l, activeVariables));
  const activeLecturas = rawActiveLecturas.filter(l => !shouldHideMetricFromCharts(l, chartLayoutMode, metricasPresets));
  const allString = rawActiveLecturas.length > 0 && activeLecturas.length === 0;
  const [hoveredVar, setHoveredVar] = useState(null);

  const [isMobile, setIsMobile] = useState(() => typeof window !== 'undefined' ? window.innerWidth <= 768 : false);
  const [isChartReady, setIsChartReady] = useState(true);

  useEffect(() => {
    const handleResize = () => setIsMobile(window.innerWidth <= 768);
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, []);

  if (allString) {
    return null;
  }

  const isMultiGridMode = !isAmpliado && chartLayoutMode === 'multiple';
  const shouldHideRightLabel = isMobile || isMultiGridMode;
  const rightMargin = shouldHideRightLabel ? 15 : 90;
  const xAxisInterval = isMobile ? 1 : 0;

  // En modo día completo: limitar la gráfica exactamente según el rango horario seleccionado (hasta la hora actual por defecto)
  const { currentDayLimitSlot, currentDayTicks } = useMemo(() => {
    if (!isDayViewMode) return { currentDayLimitSlot: 287, currentDayTicks: [] };
    const now = new Date();
    const pad2 = (n) => String(n).padStart(2, '0');
    const todayDmy = `${pad2(now.getDate())}/${pad2(now.getMonth() + 1)}/${now.getFullYear()}`;
    const firstDt = history?.[0]?.dateTime ? String(history[0].dateTime) : '';
    const isPastDayHistory = Boolean(firstDt && !firstDt.startsWith(todayDmy));

    const curHour = now.getHours();
    const curMin = now.getMinutes();
    const calculatedSlot = isPastDayHistory ? 287 : Math.min(287, Math.floor((curHour * 60 + curMin) / 5));

    // Si existen lecturas en un slot posterior por sincronización horaria, expandir hasta esa lectura
    let maxSlotWithData = 0;
    if (history && history.length > 0) {
      history.forEach(p => {
        if (p.hasData && p.slotIndex !== undefined && p.slotIndex > maxSlotWithData) {
          maxSlotWithData = p.slotIndex;
        }
      });
    }

    const limitSlot = isPastDayHistory ? 287 : (maxSlotWithData > 0 ? maxSlotWithData : calculatedSlot);
    const minSlot = Math.max(0, dayStartSlot ?? 0);
    const maxSlot = Math.min(limitSlot, dayEndSlot !== null && dayEndSlot !== undefined ? dayEndSlot : limitSlot);

    const slotSpan = maxSlot - minSlot;

    // Determinar espaciado óptimo para los ticks de la escala X (cada slot = 5 minutos)
    let stepSlots = 12; // 1 hora
    if (slotSpan <= 12) {
      stepSlots = 2; // cada 10 minutos
    } else if (slotSpan <= 36) {
      stepSlots = 6; // cada 30 minutos
    }

    const ticks = [];
    const firstTickSlot = Math.ceil(minSlot / stepSlots) * stepSlots;
    for (let s = firstTickSlot; s <= maxSlot; s += stepSlots) {
      const h = Math.floor((s * 5) / 60);
      const m = (s * 5) % 60;
      ticks.push(`${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}`);
    }

    if (ticks.length === 0) {
      const startH = Math.floor((minSlot * 5) / 60);
      const startM = (minSlot * 5) % 60;
      const endH = Math.floor((maxSlot * 5) / 60);
      const endM = (maxSlot * 5) % 60;
      ticks.push(`${String(startH).padStart(2, '0')}:${String(startM).padStart(2, '0')}`);
      if (minSlot !== maxSlot) {
        ticks.push(`${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`);
      }
    }

    return { currentDayLimitSlot: limitSlot, currentDayTicks: ticks };
  }, [isDayViewMode, history, dayStartSlot, dayEndSlot]);


  // Compute the effective display unit for a given lectura considering selectedUnitMap
  const getEffectiveUnit = useCallback((l) => {
    if (isByUnitMode && activeLecturas && activeLecturas.length > 1) {
      const units = activeLecturas.map(item => {
        const uKey = getMetricItemUnitKey(item);
        const k = String(item?.data_type || item?.tipo || '').trim().toLowerCase();
        const obj = selectedUnitMap ? (selectedUnitMap[uKey] || selectedUnitMap[k]) : null;
        return obj ? (obj.unit || obj.name) : (item?.unidad || item?.unit || '');
      });
      const allSame = units.length > 0 && units.every(u => u && u.toLowerCase() === units[0].toLowerCase());
      if (allSame) return units[0];
      return (l?.unidad || l?.unit || '');
    }
    const uKey = getMetricItemUnitKey(l);
    const metricKey = String(l?.data_type || l?.tipo || '').trim().toLowerCase();
    const selectedUnitObj = selectedUnitMap ? (selectedUnitMap[uKey] || selectedUnitMap[metricKey]) : null;
    return selectedUnitObj ? (selectedUnitObj.unit || selectedUnitObj.name) : (l?.unidad || l?.unit || '');
  }, [selectedUnitMap, isByUnitMode, activeLecturas]);

  // Convert a raw value -> targetUnit directly using resolveConvertedValueAndUnit
  const convertChartValue = useCallback((rawVal, l) => {
    if (rawVal === null || rawVal === undefined || rawVal === '' || rawVal === '--' || isNaN(rawVal)) return rawVal;

    if (isByUnitMode && activeLecturas && activeLecturas.length > 1) {
      // Verificar si TODAS las lecturas activas comparten la misma unidad seleccionada
      const units = activeLecturas.map(item => {
        const uKey = getMetricItemUnitKey(item);
        const k = String(item?.data_type || item?.tipo || '').trim().toLowerCase();
        const obj = selectedUnitMap ? (selectedUnitMap[uKey] || selectedUnitMap[k]) : null;
        return obj ? (obj.unit || obj.name) : (item?.unidad || item?.unit || '');
      });
      const allSame = units.length > 0 && units.every(u => u && u.toLowerCase() === units[0].toLowerCase());

      if (allSame) {
        const uKey = getMetricItemUnitKey(l);
        const mKey = String(l?.data_type || l?.tipo || '').trim().toLowerCase();
        const targetUnitObj = selectedUnitMap ? (selectedUnitMap[uKey] || selectedUnitMap[mKey]) : null;
        const { valStr } = resolveConvertedValueAndUnit(
          rawVal,
          l,
          targetUnitObj ? { [uKey]: targetUnitObj, [mKey]: targetUnitObj } : null,
          metricasPresets
        );
        const num = Number(valStr);
        return isNaN(num) ? Number(rawVal) : num;
      } else {
        // Si no todas comparten la misma unidad (ej. se cambió una tarjeta KPI individual), el gráfico se mantiene en la unidad por defecto
        return Number(rawVal);
      }
    }

    const { valStr } = resolveConvertedValueAndUnit(rawVal, l, selectedUnitMap, metricasPresets);
    const num = Number(valStr);
    return isNaN(num) ? Number(rawVal) : num;
  }, [selectedUnitMap, metricasPresets, isByUnitMode, activeLecturas]);

  const mainUnit = useMemo(() => {
    if (!activeLecturas || activeLecturas.length === 0) return '';
    return getEffectiveUnit(activeLecturas[0]);
  }, [activeLecturas, getEffectiveUnit]);

  const yAxisLabel = useMemo(() => {
    if (!activeLecturas || activeLecturas.length === 0) return '';
    const first = activeLecturas[0];
    const unit = getEffectiveUnit(first);
    const unitLabel = unit ? ` (${unit})` : '';
    return `${first.tipo}${unitLabel}`;
  }, [activeLecturas, getEffectiveUnit]);

  // Determinar si la gráfica o el grupo de lecturas activas tiene al menos un registro numérico con datos
  const hasDataForChart = useMemo(() => {
    if (!activeLecturas || activeLecturas.length === 0) return false;
    if (isDayViewMode) return Boolean(history && history.length > 0);

    // 1. Verificar si en la serie histórica hay al menos un registro numérico válido para alguna lectura activa
    const hasHistoryData = Boolean(
      history && history.length > 0 && history.some(d => {
        return activeLecturas.some(l => {
          const seriesKey = getLecturaChartSeriesKey(l);
          const uKey = getLecturaUniqueKey(l);
          const cKeys = getCandidateKeysForLectura(l);
          let v = d[seriesKey] ?? d[uKey];
          if (v === undefined || v === null || v === '--' || v === '') {
            for (const k of cKeys) {
              if (d[k] !== undefined && d[k] !== null && d[k] !== '--' && d[k] !== '') {
                v = d[k];
                break;
              }
            }
          }
          if ((v === undefined || v === null || v === '--' || v === '') && l.data_type) {
            v = d[l.data_type] ?? d[l.data_type.toLowerCase()];
          }
          if (v === undefined || v === null || v === '--' || v === '') return false;
          const num = parseFloat(v);
          return !isNaN(num);
        });
      })
    );

    if (hasHistoryData) return true;

    // 2. Comprobación fallback: verificar si alguna lectura activa tiene un valor en vivo actual distinto de '--' / null
    const hasLiveReading = activeLecturas.some(l => {
      const v = l.valor;
      if (v === undefined || v === null || v === '--' || v === '') return false;
      const num = parseFloat(v);
      return !isNaN(num);
    });

    return hasLiveReading;
  }, [history, activeLecturas, isDayViewMode]);

  const renderCustomYAxisTick = useCallback((color, maxTickVal) => (props) => {
    const { x, y, payload } = props;
    const strokeColor = color || '#475569';
    const isTopTick = maxTickVal !== undefined && Math.abs(payload.value - maxTickVal) < 0.0001;

    let displayVal = payload.value;
    if (typeof displayVal === 'number') {
      displayVal = Math.round((displayVal + Number.EPSILON) * 100) / 100;
    }

    return (
      <g transform={`translate(${x},${y})`}>
        {!isTopTick && (
          <text
            x={-6}
            y={0}
            dy={4}
            textAnchor="end"
            fill={strokeColor}
            fontSize={11}
            fontWeight={600}
          >
            {displayVal}
          </text>
        )}
      </g>
    );
  }, []);

  const renderCustomLabel = useCallback((props) => {
    const { x, y, width, height, value, payload, entry, index, dataLength, isBarChart, style } = props;
    if (value === null || value === undefined || value === '' || typeof value === 'symbol') return null;
    const itemData = entry || payload;
    if (
      (!isBarChart && (index === 0 || (dataLength && index === dataLength - 1))) ||
      itemData?.isPadding ||
      itemData?.hideLabel ||
      itemData?.time === '__start_pad__' ||
      itemData?.time === '__end_pad__' ||
      (typeof itemData?.time === 'string' && itemData.time.startsWith('__'))
    ) {
      return null;
    }

    const displayValue = formatDecimalValue(value);
    const fontSz = (isMobile || isMultiGridMode) ? '11px' : '12.5px';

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

    // Alternar alternadamente valores arriba (y - 10) y abajo (y + 18) en tarjetas pequeñas o teléfonos para evitar amontonamiento.
    // En pantalla completa de PC (isAmpliado o vista única desktop), se muestran todos arriba.
    const shouldAlternate = (isMultiGridMode || isMobile) && !isAmpliado;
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
  }, [isMultiGridMode, isMobile, isAmpliado]);

  const chartData = useMemo(() => {
    if (!history || history.length === 0) return [];
    if (isDayViewMode) {
      const minSlot = Math.max(0, dayStartSlot ?? 0);
      const maxSlot = Math.min(currentDayLimitSlot, dayEndSlot !== null && dayEndSlot !== undefined ? dayEndSlot : currentDayLimitSlot);

      const filteredDayHistory = history.filter(point => {
        if (point.slotIndex !== undefined) {
          return point.slotIndex >= minSlot && point.slotIndex <= maxSlot;
        }
        return true;
      });

      return filteredDayHistory.map(point => {
        const converted = { ...point };

        // Calcular rango de tiempo de la agrupación (bloques de 5 min)
        if (point.slotIndex !== undefined) {
          const totalStartMin = point.slotIndex * 5;
          const totalEndMin = (point.slotIndex + 1) * 5;
          const sH = String(Math.floor(totalStartMin / 60)).padStart(2, '0');
          const sM = String(totalStartMin % 60).padStart(2, '0');
          const eH = String(Math.floor(totalEndMin / 60) % 24).padStart(2, '0');
          const eM = String(totalEndMin % 60).padStart(2, '0');
          converted.timeRange = `${sH}:${sM} - ${eH}:${eM}`;
        } else if (point.time && point.time.includes(':')) {
          const parts = point.time.split(':');
          const h = parseInt(parts[0], 10);
          const m = parseInt(parts[1], 10);
          if (!isNaN(h) && !isNaN(m)) {
            const endTotalMin = h * 60 + m + 5;
            const eH = String(Math.floor(endTotalMin / 60) % 24).padStart(2, '0');
            const eM = String(endTotalMin % 60).padStart(2, '0');
            converted.timeRange = `${parts[0]}:${parts[1]} - ${eH}:${eM}`;
          }
        }

        activeLecturas.forEach(l => {
          const seriesKey = getLecturaChartSeriesKey(l);
          const uKey = getLecturaUniqueKey(l);
          const cKeys = getCandidateKeysForLectura(l);

          let hasMetricData = false;
          let metricRealTime = null;
          let metricDateTime = null;
          let raw = undefined;

          // 1. Buscar en candidate keys específicas de la métrica (nsm_id, subtopic, etc.)
          for (const ck of cKeys) {
            if (point[`${ck}_hasData`]) {
              hasMetricData = true;
              raw = point[ck];
              metricRealTime = point[`${ck}_realTime`];
              metricDateTime = point[`${ck}_dateTime`];
              break;
            }
          }

          // 2. Si no se encontró por candidate key específica con _hasData, verificar clave genérica
          if (!hasMetricData && point[`${l.data_type}_hasData`]) {
            hasMetricData = true;
            raw = point[l.data_type];
            metricRealTime = point[`${l.data_type}_realTime`];
            metricDateTime = point[`${l.data_type}_dateTime`];
          }

          // 3. Fallback solo si point.hasData es true en el backend y hay un valor real no nulo
          if (!hasMetricData && point.hasData) {
            for (const ck of cKeys) {
              if (point[ck] !== undefined && point[ck] !== null && point[ck] !== '' && point[`${ck}_hasData`] !== false) {
                raw = point[ck];
                metricRealTime = point[`${ck}_realTime`];
                metricDateTime = point[`${ck}_dateTime`];
                hasMetricData = true;
                break;
              }
            }
          }

          if (hasMetricData && raw !== undefined && raw !== null && raw !== '') {
            const convVal = convertChartValue(raw, l);
            converted[seriesKey] = convVal;
            converted[uKey] = convVal;
            converted[l.data_type] = convVal;
            converted[`${seriesKey}_hasData`] = true;
            converted[`${uKey}_hasData`] = true;
            converted[`${l.data_type}_hasData`] = true;
            converted[`${seriesKey}_isReal`] = true;
            converted[`${uKey}_isReal`] = true;

            const finalRealTime = metricRealTime || (cKeys.map(k => point[`${k}_realTime`]).find(Boolean)) || point[`${l.data_type}_realTime`] || null;
            if (finalRealTime) {
              converted[`${seriesKey}_realTime`] = finalRealTime;
              converted[`${uKey}_realTime`] = finalRealTime;
            }
            if (metricDateTime) {
              converted[`${seriesKey}_dateTime`] = metricDateTime;
              converted[`${uKey}_dateTime`] = metricDateTime;
            }
          } else {
            converted[seriesKey] = null;
            converted[uKey] = null;
            if (converted[l.data_type] === undefined) converted[l.data_type] = null;
            converted[`${seriesKey}_hasData`] = false;
            converted[`${uKey}_hasData`] = false;
            converted[`${l.data_type}_hasData`] = false;
            converted[`${seriesKey}_isReal`] = false;
            converted[`${uKey}_isReal`] = false;
            converted[`${seriesKey}_realTime`] = null;
            converted[`${uKey}_realTime`] = null;
          }
        });
        return converted;
      });
    }

    // ─────────────────────────────────────────────────────────────────────────
    // MODO "MARCAR POR UNIDAD" CON > 1 MÉTRICA SELECCIONADA:
    // Agrupación en exactamente 10 intervalos de 5 minutos hacia atrás desde la última lectura
    // ─────────────────────────────────────────────────────────────────────────
    if (isByUnitMode && activeLecturas && activeLecturas.length > 1) {
      let maxTimeMs = 0;
      history.forEach(item => {
        const hasAnyActiveData = activeLecturas.some(l => {
          const cKeys = getCandidateKeysForLectura(l);
          return cKeys.some(k => item[k] !== undefined && item[k] !== null && item[k] !== '') ||
            (l.data_type && ((item[l.data_type] !== undefined && item[l.data_type] !== null && item[l.data_type] !== '') ||
              (item[l.data_type.toLowerCase()] !== undefined && item[l.data_type.toLowerCase()] !== null && item[l.data_type.toLowerCase()] !== '')));
        });
        if (hasAnyActiveData) {
          const t = item.timestamp ? Number(item.timestamp) * (item.timestamp < 1e11 ? 1000 : 1) :
            (item.created_at ? new Date(item.created_at).getTime() : 0);
          if (t > maxTimeMs) maxTimeMs = t;
        }
      });

      if (maxTimeMs === 0) {
        maxTimeMs = Date.now();
      }

      // Redondear el límite superior al múltiplo de 5 minutos hacia arriba
      const maxDate = new Date(maxTimeMs);
      const minutes = maxDate.getMinutes();
      const remainder = minutes % 5;
      const endSlotDate = new Date(maxDate);
      endSlotDate.setSeconds(0, 0);
      endSlotDate.setMilliseconds(0);
      if (remainder !== 0) {
        endSlotDate.setMinutes(minutes + (5 - remainder));
      }

      // Generar exactamente 10 intervalos cronológicos de 5 minutos (hacia atrás)
      const slots = [];
      for (let k = 0; k < 10; k++) {
        const slotEndMs = endSlotDate.getTime() - (9 - k) * 5 * 60 * 1000;
        const slotStartMs = slotEndMs - 5 * 60 * 1000;
        const slotEndDate = new Date(slotEndMs);
        const slotStartDate = new Date(slotStartMs);
        const startHh = String(slotStartDate.getHours()).padStart(2, '0');
        const startMm = String(slotStartDate.getMinutes()).padStart(2, '0');
        const endHh = String(slotEndDate.getHours()).padStart(2, '0');
        const endMm = String(slotEndDate.getMinutes()).padStart(2, '0');
        const slotTimeLabel = `${endHh}:${endMm}`;
        const slotRangeLabel = `${startHh}:${startMm} - ${endHh}:${endMm}`;

        // Filtrar elementos del historial que cayeron en este rango (slotStartMs, slotEndMs]
        const slotHistory = history.filter(item => {
          const itemMs = item.timestamp ? Number(item.timestamp) * (item.timestamp < 1e11 ? 1000 : 1) :
            (item.created_at ? new Date(item.created_at).getTime() : 0);
          return itemMs > slotStartMs && itemMs <= slotEndMs;
        });

        const slotPoint = {
          time: slotTimeLabel,
          timeRange: slotRangeLabel,
          dateTime: `${slotEndDate.toLocaleDateString('es-ES')}, ${slotTimeLabel}:00`,
          slotIndex: k
        };

        // Para cada métrica activa, tomar la ÚLTIMA lectura emitida dentro de esa agrupación
        activeLecturas.forEach(l => {
          const seriesKey = getLecturaChartSeriesKey(l);
          const uKey = getLecturaUniqueKey(l);
          const cKeys = getCandidateKeysForLectura(l);

          let lastRaw = undefined;
          let lastItem = null;

          for (let h = slotHistory.length - 1; h >= 0; h--) {
            const it = slotHistory[h];
            let raw = undefined;
            for (const ck of cKeys) {
              if (it[ck] !== undefined && it[ck] !== null && it[ck] !== '') {
                raw = it[ck];
                break;
              }
            }
            if ((raw === undefined || raw === null || raw === '') && l.data_type) {
              raw = it[l.data_type] ?? it[l.data_type.toLowerCase()];
            }
            if (raw !== undefined && raw !== null && raw !== '' && !isNaN(parseFloat(raw))) {
              lastRaw = raw;
              lastItem = it;
              break;
            }
          }

          if (lastRaw !== undefined) {
            const convVal = convertChartValue(lastRaw, l);
            slotPoint[seriesKey] = convVal;
            slotPoint[uKey] = convVal;
            slotPoint[`${seriesKey}_isReal`] = true;
            slotPoint[`${uKey}_isReal`] = true;
            if (lastItem) {
              const rTime = lastItem.shortTime || lastItem.time || (lastItem.created_at ? extractHHMMSS(lastItem.created_at) : null);
              slotPoint[`${seriesKey}_realTime`] = rTime;
              slotPoint[`${uKey}_realTime`] = rTime;
            }
          } else {
            slotPoint[seriesKey] = null;
            slotPoint[uKey] = null;
            slotPoint[`${seriesKey}_isReal`] = false;
            slotPoint[`${uKey}_isReal`] = false;
          }
        });

        slots.push(slotPoint);
      }

      // Relleno horizontal continuo para las métricas que no tienen data en ciertos slots:
      // (solo en modo marcar por unidad con más de 1 lectura seleccionada)
      activeLecturas.forEach(l => {
        const seriesKey = getLecturaChartSeriesKey(l);
        const uKey = getLecturaUniqueKey(l);
        const cKeys = getCandidateKeysForLectura(l);

        // 1. Identificar índices donde hubo dato real en los slots
        const realIndices = [];
        slots.forEach((s, idx) => {
          if (s[`${seriesKey}_isReal`]) realIndices.push(idx);
        });

        let baselineVal = null;
        if (realIndices.length > 0) {
          baselineVal = slots[realIndices[0]][seriesKey];
        } else {
          // Si no hubo ningún dato en los 10 slots para esta métrica, buscar en history la última lectura previa
          let fallbackRaw = undefined;
          for (let h = history.length - 1; h >= 0; h--) {
            const it = history[h];
            for (const ck of cKeys) {
              if (it[ck] !== undefined && it[ck] !== null && it[ck] !== '') {
                fallbackRaw = it[ck];
                break;
              }
            }
            if ((fallbackRaw === undefined || fallbackRaw === null || fallbackRaw === '') && l.data_type) {
              fallbackRaw = it[l.data_type] ?? it[l.data_type.toLowerCase()];
            }
            if (fallbackRaw !== undefined && fallbackRaw !== null && fallbackRaw !== '' && !isNaN(parseFloat(fallbackRaw))) {
              break;
            }
          }
          if (fallbackRaw !== undefined) {
            baselineVal = convertChartValue(fallbackRaw, l);
          }
        }

        if (baselineVal !== null && baselineVal !== undefined) {
          // A. Rellenar hacia atrás (backfill) antes del primer dato real con línea horizontal
          const firstRealIdx = realIndices.length > 0 ? realIndices[0] : slots.length;
          for (let i = 0; i < firstRealIdx; i++) {
            slots[i][seriesKey] = baselineVal;
            slots[i][uKey] = baselineVal;
            slots[i][`${seriesKey}_isReal`] = false;
            slots[i][`${uKey}_isReal`] = false;
          }

          // B. Rellenar hacia adelante (forward-fill) entre datos y después del último dato real
          let currentVal = baselineVal;
          for (let i = firstRealIdx; i < slots.length; i++) {
            if (slots[i][`${seriesKey}_isReal`]) {
              currentVal = slots[i][seriesKey];
            } else if (slots[i][seriesKey] === null || slots[i][seriesKey] === undefined) {
              slots[i][seriesKey] = currentVal;
              slots[i][uKey] = currentVal;
              slots[i][`${seriesKey}_isReal`] = false;
              slots[i][`${uKey}_isReal`] = false;
            }
          }
        }
      });

      return slots;
    }

    // ─────────────────────────────────────────────────────────────────────────
    // MODO INDIVIDUAL O NORMAL:
    // Mostrar las últimas 10 lecturas individuales exactas
    // ─────────────────────────────────────────────────────────────────────────
    const limit = (activeLecturas && activeLecturas.length === 1) ? 10 : (isMobile ? 5 : 10);
    let filtered;
    if (activeLecturas && activeLecturas.length === 1) {
      const targetLect = activeLecturas[0];
      const cKeys = getCandidateKeysForLectura(targetLect);
      filtered = history.filter(item => {
        return cKeys.some(k => item[k] !== undefined && item[k] !== null && item[k] !== '');
      });
      // Fallback: si no hubo coincidencias con candidate keys (ej. dato genérico), filtrar por data_type
      if (filtered.length === 0) {
        filtered = history.filter(item => {
          return (item[targetLect.data_type] !== undefined && item[targetLect.data_type] !== null && item[targetLect.data_type] !== '') ||
            (targetLect.data_type && item[targetLect.data_type.toLowerCase()] !== undefined && item[targetLect.data_type.toLowerCase()] !== null && item[targetLect.data_type.toLowerCase()] !== '');
        });
      }
      filtered = filtered.slice(-limit);
    } else {
      filtered = history.slice(-limit);
    }

    // Apply unit conversion to every data point for every active lectura
    const mapped = filtered.map(point => {
      const converted = { ...point };
      activeLecturas.forEach(l => {
        const seriesKey = getLecturaChartSeriesKey(l);
        const uKey = getLecturaUniqueKey(l);
        const cKeys = getCandidateKeysForLectura(l);
        let raw = undefined;
        for (const k of cKeys) {
          if (point[k] !== undefined && point[k] !== null && point[k] !== '') {
            raw = point[k];
            break;
          }
        }
        if ((raw === undefined || raw === null || raw === '') && l.data_type) {
          raw = point[l.data_type] ?? point[l.data_type.toLowerCase()];
        }
        const hasReal = raw !== undefined && raw !== null && raw !== '' && !isNaN(parseFloat(raw));
        if (hasReal) {
          const convVal = convertChartValue(raw, l);
          converted[seriesKey] = convVal;
          converted[uKey] = convVal;
          converted[`${seriesKey}_isReal`] = true;
          converted[`${uKey}_isReal`] = true;
          if (activeLecturas.length === 1) {
            converted[l.data_type] = convVal;
          }
        }
      });
      return converted;
    });

    if (activeLecturas.length === 1) {
      const singleL = activeLecturas[0];
      const sKey = getLecturaUniqueKey(singleL);
      return mapped.filter(pt => pt[`${sKey}_isReal`]).slice(-15);
    }

    return mapped;
  }, [history, activeLecturas, convertChartValue, isDayViewMode, currentDayLimitSlot, dayStartSlot, dayEndSlot, isMobile, isByUnitMode]);

  const paddedChartData = useMemo(() => {
    if (!chartData || chartData.length === 0) return [];
    if (isDayViewMode) return chartData;
    const first = chartData[0];
    const last = chartData[chartData.length - 1];

    const startPad = {
      ...first,
      time: '__start_pad__',
      isPadding: true
    };

    const endPad = {
      ...last,
      time: '__end_pad__',
      isPadding: true
    };

    if (activeLecturas && activeLecturas.length > 0) {
      activeLecturas.forEach(l => {
        const seriesKey = getLecturaChartSeriesKey(l);
        const uKey = getLecturaUniqueKey(l);
        startPad[`${seriesKey}_isReal`] = false;
        startPad[`${uKey}_isReal`] = false;
        endPad[`${seriesKey}_isReal`] = false;
        endPad[`${uKey}_isReal`] = false;
      });
    }

    return [startPad, ...chartData, endPad];
  }, [chartData, isDayViewMode, activeLecturas]);

  const { yDomain, yTicks, maxTickValue } = useMemo(() => {
    if (!chartData || chartData.length === 0) {
      return { yDomain: [0, 40], yTicks: [0, 10, 20, 30, 40], maxTickValue: 40 };
    }

    let maxVal = 0;
    chartData.forEach(d => {
      if (d.isPadding) return;
      activeLecturas.forEach(l => {
        const seriesKey = getLecturaChartSeriesKey(l);
        const uKey = getLecturaUniqueKey(l);
        const v = parseFloat(d[seriesKey] ?? d[uKey] ?? (activeLecturas.length === 1 ? d[l.data_type] : null));
        if (!isNaN(v) && v > maxVal) maxVal = v;
      });
    });

    if (maxVal <= 0) maxVal = 10;

    // 4 equal step intervals starting from 0 to reach maxVal with a top margin (5 tick marks: 0, s, 2s, 3s, 4s)
    const targetMax = maxVal * 1.08;
    const rawStep = targetMax / 4;

    const possibleSteps = [
      0.1, 0.2, 0.25, 0.5, 1, 2, 2.5, 5, 10, 15, 20, 25, 30, 40, 50,
      75, 100, 125, 150, 200, 250, 300, 400, 500, 1000
    ];

    let step = possibleSteps.find(s => s >= rawStep);
    if (!step) {
      step = Math.ceil(rawStep / 100) * 100 || 1;
    }

    const ticks = [0, step, step * 2, step * 3, step * 4];
    const domainMax = step * 4;

    return {
      yDomain: [0, domainMax],
      yTicks: ticks,
      maxTickValue: domainMax
    };
  }, [chartData, activeLecturas]);

  return (
    <div className="dashboard-chart-svg-container" style={{ padding: isAmpliado ? '0.25rem 0' : '0.5rem 0', overflow: 'visible', height: isAmpliado ? '100%' : 'auto', flex: isAmpliado ? 1 : 'initial', display: isAmpliado ? 'flex' : 'block', flexDirection: isAmpliado ? 'column' : 'initial' }}>
      {/* Leyenda Dinámica de Variables Activas (Muestra nombre o alias y sensor en paréntesis si aplica) */}
      {!hideLegend && (
        <div className="dashboard-chart-legend" style={{ display: 'flex', gap: '10px', flexWrap: 'wrap', marginBottom: '0.85rem', alignItems: 'center' }}>
          {activeLecturas.map((l, idx) => {
            const seriesKey = getLecturaChartSeriesKey(l);
            const uKey = getLecturaUniqueKey(l);
            const theme = getTheme(l.data_type, l.icono, idx);
            const isHovered = hoveredVar === seriesKey || hoveredVar === uKey || hoveredVar === l.data_type;
            const sName = getSensorName(l);
            const mName = isEn ? (l.tipo_en || l.nombre_en || l.tipo) : (l.tipo_es || l.tipo);
            const base = l.alias || mName || sName;
            const displayName = (isByUnitMode && sName) ? `${base} (${sName})` : base;
            const tooltipTitle = l.description || l.descripcion || undefined;

            return (
              <div
                key={uKey}
                onMouseEnter={() => setHoveredVar(seriesKey)}
                onMouseLeave={() => setHoveredVar(null)}
                title={tooltipTitle}
                className="legend-item"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.82rem',
                  fontWeight: '700',
                  color: theme.hex,
                  backgroundColor: isHovered ? `${theme.hex}22` : theme.bg,
                  border: `1.5px solid ${isHovered ? theme.hex : theme.hex + '44'}`,
                  padding: '4px 12px',
                  borderRadius: '16px',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  transform: isHovered ? 'scale(1.04)' : 'scale(1)',
                  boxShadow: isHovered ? `0 4px 12px ${theme.hex}44` : 'none'
                }}
              >
                {sName && !l.alias ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="14" height="14" style={{ flexShrink: 0, display: 'inline-block' }}>
                    <rect x="4" y="4" width="16" height="16" rx="3" />
                    <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.25" />
                    <line x1="12" y1="1" x2="12" y2="4" strokeLinecap="round" />
                    <line x1="12" y1="20" x2="12" y2="23" strokeLinecap="round" />
                    <line x1="1" y1="12" x2="4" y2="12" strokeLinecap="round" />
                    <line x1="20" y1="12" x2="23" y2="12" strokeLinecap="round" />
                  </svg>
                ) : (
                  <img
                    src={getMetricSymbolUrl(l)}
                    alt=""
                    onError={(e) => {
                      e.target.onerror = null;
                      e.target.src = `${API_BASE_URL.replace(/\/api\/?$/, '')}/symbols/default.webp`;
                    }}
                    style={{ width: '16px', height: '16px', objectFit: 'contain' }}
                  />
                )}
                <span>{displayName}</span>
              </div>
            );
          })}
          {activeLecturas.length === 0 && (
            <span style={{ fontSize: '0.85rem', color: '#94a3b8', fontStyle: 'italic' }}>
              Selecciona al menos una variable para visualizar la línea de tiempo.
            </span>
          )}
        </div>
      )}

      {/* Gráfico Recharts con Único Eje Izquierdo y Título de Métrica */}
      <div style={{ width: '100%', height: isAmpliado ? '100%' : (hideLegend ? '230px' : '260px'), flex: isAmpliado ? 1 : 'initial', minHeight: isAmpliado ? '220px' : (hideLegend ? '230px' : '260px'), display: 'flex', flexDirection: 'column', overflow: 'visible', position: 'relative' }}>
        {activeLecturas.length === 0 ? (
          <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', height: '100%', color: '#94a3b8', fontSize: '0.9rem' }}>
            Sin variables activas marcadas
          </div>
        ) : (!hasDataForChart || chartData.length === 0) ? (
          <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', height: '100%', background: '#f8fafc', borderRadius: '10px', border: '1.5px dashed #cbd5e1', color: '#64748b', gap: '8px', padding: '1rem', textAlign: 'center' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" width="36" height="36">
              <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
              <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
            </svg>
            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#262626' }}>
              {isEn ? 'No readings recorded for this metric' : 'No hay lecturas registradas para esta métrica'}
            </h4>
            <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
              {liveMode ? (isEn ? 'Waiting for incoming telemetry data...' : 'Esperando datos de telemetría...') : (isEn ? 'Try selecting another period or node.' : 'Prueba seleccionando otro período o nodo.')}
            </p>
          </div>
        ) : (
          <div style={{ width: '100%', height: '100%', display: 'flex', flexDirection: 'column', position: 'relative' }}>
            {/* Cabecera Interactiva con Unidad y Flechitas para el Eje Y */}
            {activeLecturas.length > 0 && (
              <div
                className="chart-axis-header-title"
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '4px',
                  paddingLeft: '50px',
                  marginBottom: '2px',
                  fontSize: '0.92rem',
                  fontWeight: 800,
                  color: '#4A4A49',
                  userSelect: 'none',
                  flexShrink: 0
                }}
              >
                <span style={{ color: '#4A4A49', fontWeight: 800 }}>({getEffectiveUnit(activeLecturas[0])})</span>
              </div>
            )}

            <div style={{ flex: 1, minHeight: 0, width: '100%', position: 'relative' }}>
              <ResponsiveContainer
                width="100%"
                height="100%"
                minHeight={180}
                initialDimension={{ width: 480, height: 200 }}
                debounce={0}
                onResize={(w, h) => {
                  if (w > 0 && h > 0) {
                    setIsChartReady(true);
                  }
                }}
                style={{
                  overflow: 'visible',
                  opacity: isChartReady ? 1 : 0,
                  transition: 'opacity 0.2s ease'
                }}
              >
                {tipoGrafico === 'bar' ? (
                  <BarChart data={chartData} margin={{ top: 12, right: 15, left: 10, bottom: 15 }} style={{ overflow: 'visible' }}>
                    <CartesianGrid strokeDasharray="3 3" vertical={true} horizontal={true} stroke="#cbd5e1" strokeOpacity={0.65} />
                    <XAxis dataKey="time" height={isAmpliado ? 42 : 30} padding={{ left: 0, right: 0 }} ticks={isDayViewMode ? currentDayTicks : undefined} tick={<CustomXAxisTick isMultiGridMode={isMultiGridMode} isMobile={isMobile} isAmpliado={isAmpliado} liveMode={liveMode} isDayViewMode={isDayViewMode} />} axisLine={{ stroke: '#334155', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.2 }} interval={isDayViewMode ? 0 : xAxisInterval} />
                    <YAxis
                      orientation="left"
                      width={55}
                      domain={yDomain}
                      ticks={yTicks}
                      axisLine={{ stroke: '#334155', strokeWidth: 1.8 }}
                      tickLine={{ stroke: '#64748b', strokeWidth: 1.2 }}
                      tick={renderCustomYAxisTick('#0f2c59', maxTickValue)}
                    />

                    <Tooltip content={<CustomPublicChartTooltip nodoSeleccionado={nodoSeleccionado} activeLecturas={activeLecturas} isDayViewMode={isDayViewMode} isByUnitMode={isByUnitMode} />} />

                    {activeLecturas.map((l, idx) => {
                      const seriesKey = getLecturaChartSeriesKey(l);
                      const uKey = getLecturaUniqueKey(l);
                      const theme = getTheme(l.data_type, l.icono, idx);
                      const isHovered = hoveredVar === seriesKey || hoveredVar === uKey || hoveredVar === l.data_type;
                      const isOtherHovered = hoveredVar && !isHovered;
                      const isValueVisible = hoveredVar ? isHovered : showDataLabels;
                      const effectiveUnit = getEffectiveUnit(l);
                      const sName = getSensorName(l);
                      const sub = String(l.subtopic || '').trim().replace(/^\/+|\/+$/g, '');
                      const baseName = l.alias ? `${l.alias} (${effectiveUnit})` : (sName ? `${l.tipo} (${effectiveUnit}) [${sName}]` : `${l.tipo} (${effectiveUnit})`);
                      const displayName = sub && !baseName.includes(sub) ? `${baseName} [${sub}]` : baseName;

                      return (
                        <Bar
                          key={seriesKey}
                          dataKey={seriesKey}
                          name={displayName}
                          fill={theme.hex}
                          fillOpacity={isOtherHovered ? 0.2 : 1}
                          radius={[4, 4, 0, 0]}
                          isAnimationActive={false}
                        >
                          {isValueVisible && !isDayViewMode && (
                            <LabelList
                              dataKey={seriesKey}
                              content={(props) => renderCustomLabel({ ...props, dataLength: chartData.length, isBarChart: true })}
                              style={{ fontSize: '12.5px', fontWeight: 800, fill: theme.hex }}
                            />
                          )}
                        </Bar>
                      );
                    })}
                  </BarChart>
                ) : (
                  <AreaChart data={paddedChartData} margin={{ top: 12, right: 15, left: 10, bottom: 15 }} style={{ overflow: 'visible' }}>
                    <defs>
                      {activeLecturas.map((l, idx) => {
                        const seriesKey = getLecturaChartSeriesKey(l);
                        const theme = getTheme(l.data_type, l.icono, idx);
                        return (
                          <linearGradient key={seriesKey} id={`colorPub${seriesKey}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={theme.hex} stopOpacity={0.4} />
                            <stop offset="95%" stopColor={theme.hex} stopOpacity={0} />
                          </linearGradient>
                        );
                      })}
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" vertical={true} horizontal={true} stroke="#cbd5e1" strokeOpacity={0.65} />
                    <XAxis dataKey="time" height={isAmpliado ? 42 : 30} padding={{ left: 0, right: 0 }} ticks={isDayViewMode ? currentDayTicks : undefined} tick={<CustomXAxisTick isMultiGridMode={isMultiGridMode} isMobile={isMobile} isAmpliado={isAmpliado} liveMode={liveMode} isDayViewMode={isDayViewMode} />} axisLine={{ stroke: '#334155', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.2 }} interval={isDayViewMode ? 0 : xAxisInterval} />
                    <YAxis
                      orientation="left"
                      width={55}
                      domain={yDomain}
                      ticks={yTicks}
                      axisLine={{ stroke: '#334155', strokeWidth: 1.8 }}
                      tickLine={{ stroke: '#64748b', strokeWidth: 1.2 }}
                      tick={renderCustomYAxisTick('#0f2c59', maxTickValue)}
                    />

                    <Tooltip content={<CustomPublicChartTooltip nodoSeleccionado={nodoSeleccionado} activeLecturas={activeLecturas} isDayViewMode={isDayViewMode} isByUnitMode={isByUnitMode} />} />

                    {activeLecturas.map((l, idx) => {
                      const seriesKey = getLecturaChartSeriesKey(l);
                      const uKey = getLecturaUniqueKey(l);
                      const theme = getTheme(l.data_type, l.icono, idx);
                      const isHovered = hoveredVar === seriesKey || hoveredVar === uKey || hoveredVar === l.data_type;
                      const isOtherHovered = hoveredVar && !isHovered;
                      const isValueVisible = hoveredVar ? isHovered : showDataLabels;
                      const effectiveUnit = getEffectiveUnit(l);
                      const sName = getSensorName(l);
                      const sub = String(l.subtopic || '').trim().replace(/^\/+|\/+$/g, '');
                      const baseName = l.alias ? `${l.alias} (${effectiveUnit})` : (sName ? `${l.tipo} (${effectiveUnit}) [${sName}]` : `${l.tipo} (${effectiveUnit})`);
                      const displayName = sub && !baseName.includes(sub) ? `${baseName} [${sub}]` : baseName;

                      return (
                        <Area
                          key={seriesKey}
                          type="monotone"
                          dataKey={seriesKey}
                          name={displayName}
                          stroke={theme.hex}
                          strokeWidth={isHovered ? 4.5 : 2.5}
                          fillOpacity={showAreaGradient ? (isOtherHovered ? 0.05 : (activeLecturas.length > 1 ? 0.08 : 1)) : 0}
                          fill={showAreaGradient ? `url(#colorPub${seriesKey})` : 'none'}
                          connectNulls={true}
                          dot={isDayViewMode ? false : ((props) => {
                            if (activeLecturas.length > 1) {
                              const isReal = props.payload ? Boolean(props.payload[`${seriesKey}_isReal`] ?? props.payload[`${uKey}_isReal`]) : false;
                              if (!isReal) return null;
                            }
                            const val = props.payload ? (props.payload[seriesKey] ?? props.payload[uKey] ?? (activeLecturas.length === 1 ? props.payload[l.data_type] : null)) : null;
                            if (props.payload?.isPadding || val === null || val === undefined || isNaN(val)) return null;
                            if (typeof props.cy !== 'number' || isNaN(props.cy) || props.cy < 10) return null;
                            const isPtSaved = Boolean(props.payload?.isSaved === true || props.payload?.is_saved === true);

                            let dotFill = '#ffffff';
                            let dotStroke = theme.hex;

                            if (liveMode) {
                              if (isPtSaved) {
                                // Guardado y en vivo: Borde AZUL y punto BLANCO
                                dotFill = '#ffffff';
                                dotStroke = theme.hex;
                              } else {
                                // En vivo continuo (aún no guardado en BD): Borde AZUL y punto VERDE
                                dotFill = '#10b981';
                                dotStroke = theme.hex;
                              }
                            } else {
                              // Reloj desmarcado (modo histórico BD): BLANCO (punto blanco y borde azul)
                              dotFill = '#ffffff';
                              dotStroke = theme.hex;
                            }

                            return (
                              <circle
                                key={props.key || props.index}
                                cx={props.cx}
                                cy={props.cy}
                                r={isHovered ? 5.5 : 4.5}
                                strokeWidth={2.2}
                                fill={dotFill}
                                stroke={dotStroke}
                              />
                            );
                          })}
                          activeDot={isDayViewMode ? ((props) => {
                            const val = props.payload ? (props.payload[seriesKey] ?? props.payload[uKey] ?? (activeLecturas.length === 1 ? props.payload[l.data_type] : null)) : null;
                            const hasMetricData = props.payload ? Boolean(props.payload[`${seriesKey}_hasData`] ?? props.payload[`${uKey}_hasData`] ?? props.payload[`${l.data_type}_hasData`] ?? props.payload.hasData) : false;
                            if (!hasMetricData || val === null || val === undefined) return null;
                            return (
                              <circle
                                key={props.key || props.index}
                                cx={props.cx}
                                cy={props.cy}
                                r={6.5}
                                strokeWidth={2}
                                stroke="#ffffff"
                                fill={theme.hex}
                              />
                            );
                          }) : ((props) => {
                            if (activeLecturas.length > 1) {
                              const isReal = props.payload ? Boolean(props.payload[`${seriesKey}_isReal`] ?? props.payload[`${uKey}_isReal`]) : false;
                              if (!isReal) return null;
                            }
                            const val = props.payload ? (props.payload[seriesKey] ?? props.payload[uKey] ?? (activeLecturas.length === 1 ? props.payload[l.data_type] : null)) : null;
                            if (props.payload?.isPadding || val === null || val === undefined || isNaN(val)) return null;
                            if (typeof props.cy !== 'number' || isNaN(props.cy) || props.cy < 10) return null;

                            const isPtSaved = Boolean(props.payload?.isSaved === true || props.payload?.is_saved === true);

                            let dotFill = '#ffffff';
                            let dotStroke = theme.hex;

                            if (liveMode) {
                              if (isPtSaved) {
                                // Guardado y en vivo: Borde AZUL y punto BLANCO
                                dotFill = '#ffffff';
                                dotStroke = theme.hex;
                              } else {
                                // En vivo continuo (aún no guardado en BD): Borde AZUL y punto VERDE
                                dotFill = '#10b981';
                                dotStroke = theme.hex;
                              }
                            } else {
                              // Reloj desmarcado (modo histórico BD): BLANCO (punto blanco y borde azul)
                              dotFill = '#ffffff';
                              dotStroke = theme.hex;
                            }

                            return (
                              <circle
                                key={props.key || props.index}
                                cx={props.cx}
                                cy={props.cy}
                                r={7}
                                strokeWidth={2.5}
                                fill={dotFill}
                                stroke={dotStroke}
                              />
                            );
                          })}
                          isAnimationActive={false}
                        >
                          {isValueVisible && !isDayViewMode && (
                            <LabelList
                              dataKey={seriesKey}
                              content={(props) => {
                                if (activeLecturas.length > 1) {
                                  const isReal = props.payload ? Boolean(props.payload[`${seriesKey}_isReal`] ?? props.payload[`${uKey}_isReal`]) : false;
                                  if (!isReal) return null;
                                }
                                return renderCustomLabel({ ...props, dataLength: paddedChartData.length, isBarChart: false });
                              }}
                              style={{ fontSize: '12.5px', fontWeight: 800, fill: theme.hex }}
                            />
                          )}
                        </Area>
                      );
                    })}
                  </AreaChart>
                )}
              </ResponsiveContainer>

              {/* Spinner superpuesto hasta que Recharts mida dimensiones y dibuje */}
              {!isChartReady && (
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: '#ffffff',
                  zIndex: 5,
                  gap: '10px'
                }}>
                  <svg style={{ animation: 'chart-spin 0.75s linear infinite' }} viewBox="0 0 24 24" fill="none" width="32" height="32">
                    <circle cx="12" cy="12" r="10" stroke="#e2e8f0" strokeWidth="3" />
                    <path d="M12 2a10 10 0 0 1 10 10" stroke="#b91c1c" strokeWidth="3" strokeLinecap="round" />
                  </svg>
                  <span style={{ fontSize: '0.78rem', fontWeight: 700, color: '#64748b', letterSpacing: '0.02em' }}>
                    {isEn ? 'Loading chart...' : 'Cargando gráfico...'}
                  </span>
                </div>
              )}
            </div>
          </div>
        )}
      </div>

      {/* Botones de Acción de Pie de Gráfico */}
      {!isAmpliado && hasDataForChart && (
        <div className="dashboard-chart-footer-actions">
          <button onClick={onDescargarClick} className="chart-footer-btn download" title={isEn ? 'Download Data' : 'Descargar Datos'}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '6px' }}>
              <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            <span className="chart-footer-btn-text">{isEn ? 'Download Data' : 'Descargar Datos'}</span>
          </button>
          <button onClick={onAmpliarClick} className="chart-footer-btn zoom" title={isEn ? 'Expanded Chart' : 'Gráfico Ampliado'}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '6px' }}>
              <path d="M15 3h6v6" />
              <path d="M9 21H3v-6" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
            <span className="chart-footer-btn-text">{isEn ? 'Expanded Chart' : 'Gráfico Ampliado'}</span>
          </button>
        </div>
      )}
    </div>
  );
};

export function evaluateFormulaJS(formula, val) {
  if (val === null || val === undefined || val === '' || isNaN(val)) return val;
  const numericVal = Number(val);
  if (!formula || typeof formula !== 'string' || !formula.trim() || formula.trim() === 'x') {
    return numericVal;
  }
  const cleanFormula = formula.replace(/[a-wy-zA-WY-Z]/g, '').trim();
  if (!cleanFormula) return numericVal;

  try {
    const expr = cleanFormula.replace(/\b[xX]\b/g, `(${numericVal})`);
    if (!/^[0-9\.\+\-\*\/\(\)\s]+$/.test(expr)) {
      return numericVal;
    }
    const fn = new Function(`return (${expr});`);
    const res = fn();
    return (typeof res === 'number' && !isNaN(res)) ? res : numericVal;
  } catch (err) {
    return numericVal;
  }
}

// ─────────────────────────────────────────────────────────────────────────────
// UNIT CONVERSION UTILITIES
// Strategy: always convert DIRECTLY from the raw source_unit to the target unit.
// This avoids intermediate rounding and DB formula confusion entirely.
// ─────────────────────────────────────────────────────────────────────────────

function normalizeSourceUnit(sourceUnit) {
  if (!sourceUnit || typeof sourceUnit !== 'string') return '';
  return sourceUnit.trim();
}

function classifyUnit(unit) {
  return (unit || '').trim();
}

export function applySourceUnitConversion(rawVal, sourceUnit, displayUnit) {
  return Number(rawVal);
}

export function convertUnitValue(val, fromUnit, targetUnitObj) {
  if (val === null || val === undefined || val === '' || isNaN(val)) return val;
  if (targetUnitObj && targetUnitObj.output_formula) {
    return evaluateFormula(val, targetUnitObj.output_formula);
  }
  return Number(val);
}

// Componente de celda de tabla con selector de unidad estable (sin saltos ni pérdidas de hover)



// Dimensiones estándar inmutables para las tarjetas KPI en Modo Varias (estabilidad total sin saltos ni distorsiones)
const STANDARD_KPI_CARD_HEIGHT = 320;
const STANDARD_KPI_GAP = 12;

export default function VisualizarMapa() {
  const { language, t } = useLanguage();
  const isEn = language === 'en';
  const navigate = useNavigate();
  const [searchParams, setSearchParams] = useSearchParams();
  const catParam = searchParams.get('categoria');
  const nodeParam = searchParams.get('nodo') || searchParams.get('nodoId');
  const lecturaParam = searchParams.get('lectura');
  const [categorias, setCategorias] = useState([]);
  const [nodeCounts, setNodeCounts] = useState({});
  const [nodos, setNodos] = useState([]);
  const [selectedUnitMap, setSelectedUnitMap] = useState({});
  const [metricasPresets, setMetricasPresets] = useState([]);
  const [categoriaSeleccionada, setCategoriaSeleccionada] = useState(null);
  const [nodoSeleccionado, setNodoSeleccionado] = useState(null);
  const [mapFocusedNode, setMapFocusedNode] = useState(null);
  const [lecturaSeleccionada, setLecturaSeleccionada] = useState(null);
  const [selectedSensorFilter, setSelectedSensorFilter] = useState('all'); // 'all' | sensorName | null
  const [selectedMultiSensorFilter, setSelectedMultiSensorFilter] = useState('all'); // 'all' | sensorName | null
  const [liveMode, setLiveMode] = useState(true);
  const [individualLiveModes, setIndividualLiveModes] = useState({}); // { [data_type]: boolean }
  const [chartLayoutMode, setChartLayoutMode] = useState('multiple'); // 'multiple' por defecto (marcar varias activo)
  const [isByUnitMode, setIsByUnitMode] = useState(false);
  const [individualChartTypes, setIndividualChartTypes] = useState({}); // { [data_type]: 'line' | 'bar' }
  const [individualGradients, setIndividualGradients] = useState({}); // { [data_type]: boolean }
  const [tipoGrafico, setTipoGrafico] = useState('line'); // 'line' o 'bar'
  const [showAreaGradient, setShowAreaGradient] = useState(false); // sin sombreado por defecto
  const [showDataLabels, setShowDataLabels] = useState(false); // false por defecto (ocultar valores sobre puntos)
  const [individualDataLabels, setIndividualDataLabels] = useState({}); // { [data_type]: boolean }
  const [chartsSectionVisible, setChartsSectionVisible] = useState(true); // Controla visibilidad del bloque de gráficos
  const [maxKPIHeight] = useState(STANDARD_KPI_CARD_HEIGHT);
  const kpiCardRefs = useRef({});

  // Estado para desplegar el mapa embebido sobre "Datos en Tiempo Real" (activo por defecto, configurable por nodo en Opciones de Vista)
  const [showInlineMap, setShowInlineMap] = useState(true);
  const [isMapFullscreen, setIsMapFullscreen] = useState(false);

  // Configuración de visualización en modo 'multiple' (persistido por nodo en localStorage)
  const [showMultiSummaryTable, setShowMultiSummaryTable] = useState(true);
  const [showMultiChartsSection, setShowMultiChartsSection] = useState(false);
  const [showMultiDateTime, setShowMultiDateTime] = useState(false);
  const [showMultiViewConfigMenu, setShowMultiViewConfigMenu] = useState(false);
  const [draftShowTable, setDraftShowTable] = useState(true);
  const [draftShowCharts, setDraftShowCharts] = useState(false);
  const [draftShowMap, setDraftShowMap] = useState(true);
  const [draftShowDateTime, setDraftShowDateTime] = useState(false);
  const multiViewMenuRef = useRef(null);

  // Sincronizar preferencias de visualización del nodo desde localStorage
  useEffect(() => {
    if (!nodoSeleccionado?.id) {
      setShowMultiSummaryTable(true);
      setShowMultiChartsSection(false);
      setShowInlineMap(true);
      setShowMultiDateTime(false);
      setDraftShowTable(true);
      setDraftShowCharts(false);
      setDraftShowMap(true);
      setDraftShowDateTime(false);
      return;
    }
    try {
      const stored = localStorage.getItem(`iot_multi_prefs_node_${nodoSeleccionado.id}`);
      if (stored) {
        const parsed = JSON.parse(stored);
        const tbl = parsed.showSummaryTable !== undefined ? Boolean(parsed.showSummaryTable) : true;
        const ch = Boolean(parsed.showChartsSection);
        const mp = parsed.showMap !== undefined ? Boolean(parsed.showMap) : true;
        const dt = Boolean(parsed.showDateTime);
        setShowMultiSummaryTable(tbl);
        setShowMultiChartsSection(ch);
        setShowInlineMap(mp);
        setShowMultiDateTime(dt);
        setDraftShowTable(tbl);
        setDraftShowCharts(ch);
        setDraftShowMap(mp);
        setDraftShowDateTime(dt);
      } else {
        setShowMultiSummaryTable(true);
        setShowMultiChartsSection(false);
        setShowInlineMap(true);
        setShowMultiDateTime(false);
        setDraftShowTable(true);
        setDraftShowCharts(false);
        setDraftShowMap(true);
        setDraftShowDateTime(false);
      }
    } catch {
      setShowMultiSummaryTable(true);
      setShowMultiChartsSection(false);
      setShowInlineMap(true);
      setShowMultiDateTime(false);
      setDraftShowTable(true);
      setDraftShowCharts(false);
      setDraftShowMap(true);
      setDraftShowDateTime(false);
    }
  }, [nodoSeleccionado?.id]);

  // Cerrar menú de 3 puntos (y submenú de unidades) al hacer clic fuera
  useEffect(() => {
    const handleClickOutside = (e) => {
      const target = e?.target;
      const insideUnitPortal = Boolean(target && target.closest && target.closest('[data-unit-dropdown-list="true"]'));
      const insideUnitTrigger = Boolean(target && target.closest && target.closest('[data-unit-dropdown-trigger="true"]'));

      if (multiViewMenuRef.current && !multiViewMenuRef.current.contains(target) && !insideUnitPortal) {
        setShowMultiViewConfigMenu(false);
        setShowTableUnitsAccordion(false);
        setOpenUnitDropdown(null);
        return;
      }

      if (!insideUnitPortal && !insideUnitTrigger) {
        setOpenUnitDropdown(null);
      }
    };
    const handleWindowResize = () => {
      setOpenUnitDropdown(null);
    };
    if (showMultiViewConfigMenu) {
      document.addEventListener('mousedown', handleClickOutside);
      window.addEventListener('resize', handleWindowResize);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      window.removeEventListener('resize', handleWindowResize);
    };
  }, [showMultiViewConfigMenu]);

  const handleToggleMultiConfigMenu = () => {
    setShowMultiViewConfigMenu(prev => {
      const next = !prev;
      setOpenUnitDropdown(null);
      if (next) {
        setDraftShowTable(showMultiSummaryTable);
        setDraftShowCharts(showMultiChartsSection);
        setDraftShowMap(showInlineMap);
        setDraftShowDateTime(showMultiDateTime);
        setDraftUnitMap({ ...(selectedUnitMap || {}) });
        setShowTableUnitsAccordion(chartLayoutMode !== 'multiple');
      } else {
        setShowTableUnitsAccordion(false);
      }
      return next;
    });
  };

  const handleConfirmMultiConfig = () => {
    if (chartLayoutMode === 'multiple') {
      setShowMultiSummaryTable(draftShowTable);
      setShowMultiChartsSection(draftShowCharts);
      setShowInlineMap(draftShowMap);
      setShowMultiDateTime(draftShowDateTime);
      if (!draftShowMap) {
        setIsMapFullscreen(false);
      }
      if (nodoSeleccionado?.id) {
        try {
          localStorage.setItem(
            `iot_multi_prefs_node_${nodoSeleccionado.id}`,
            JSON.stringify({
              showSummaryTable: draftShowTable,
              showChartsSection: draftShowCharts,
              showMap: draftShowMap,
              showDateTime: draftShowDateTime
            })
          );
        } catch (err) {
          console.error('Error saving multi view prefs:', err);
        }
      }
    }

    const nextUnits = { ...(draftUnitMap || {}) };
    setSelectedUnitMap(nextUnits);
    if (nodoSeleccionado?.id) {
      try {
        const toStore = {};
        Object.entries(nextUnits).forEach(([k, uObj]) => {
          if (uObj) {
            toStore[k] = uObj.id ?? uObj.unit;
          }
        });
        localStorage.setItem(`iot_unit_prefs_node_${nodoSeleccionado.id}`, JSON.stringify(toStore));
      } catch (err) {
        console.error('Error saving node unit prefs:', err);
      }
    }

    setShowMultiViewConfigMenu(false);
    setShowTableUnitsAccordion(false);
    setOpenUnitDropdown(null);
  };

  // Transición con spinner azul en tarjetas EXCLUSIVAMENTE al alternar entre modo varios gráficos e individual
  const [isLayoutTransitioning, setIsLayoutTransitioning] = useState(false);
  const layoutTransitionTimeoutRef = useRef(null);

  useEffect(() => {
    return () => {
      if (layoutTransitionTimeoutRef.current) {
        clearTimeout(layoutTransitionTimeoutRef.current);
      }
    };
  }, []);

  // Limpiar y resetear estados de visualización (en vivo, valores, mapa desplegado, varios gráficos, etc.) al cambiar de nodo o categoría
  const prevNodeIdRef = useRef(nodoSeleccionado?.id);
  const prevCategoryRef = useRef(categoriaSeleccionada);

  useEffect(() => {
    if (prevNodeIdRef.current !== nodoSeleccionado?.id || prevCategoryRef.current !== categoriaSeleccionada) {
      prevNodeIdRef.current = nodoSeleccionado?.id;
      prevCategoryRef.current = categoriaSeleccionada;

      setIsLayoutTransitioning(false);
      if (layoutTransitionTimeoutRef.current) {
        clearTimeout(layoutTransitionTimeoutRef.current);
      }
      setLiveMode(true);
      setIndividualLiveModes({});
      setShowDataLabels(false);
      setIndividualDataLabels({});
      setChartLayoutMode('multiple');
      setTipoGrafico('line');
      setShowAreaGradient(false);
      setIndividualChartTypes({});
      setIndividualGradients({});
      setShowModalAmpliado(false);
      setAmpliadoVariable(null);
    }
  }, [nodoSeleccionado?.id, categoriaSeleccionada]);

  const fetchInitialHistoryRef = useRef(null);

  const getCardLiveMode = useCallback((keyOrLectura, fallbackKey) => {
    const key = typeof keyOrLectura === 'object' ? getLecturaUniqueKey(keyOrLectura) : keyOrLectura;
    if (key && individualLiveModes && individualLiveModes[key] !== undefined) {
      return individualLiveModes[key];
    }
    if (fallbackKey && individualLiveModes && individualLiveModes[fallbackKey] !== undefined) {
      return individualLiveModes[fallbackKey];
    }
    return liveMode;
  }, [individualLiveModes, liveMode]);

  const isAnyLiveActive = useMemo(() => {
    if (liveMode) return true;
    return Object.values(individualLiveModes).some(val => Boolean(val));
  }, [liveMode, individualLiveModes]);

  const isAnyLiveActiveRef = useRef(isAnyLiveActive);
  isAnyLiveActiveRef.current = isAnyLiveActive;

  const getCardChartType = useCallback((keyOrLectura, fallbackKey) => {
    const key = typeof keyOrLectura === 'object' ? getLecturaUniqueKey(keyOrLectura) : keyOrLectura;
    if (key && individualChartTypes && individualChartTypes[key]) {
      return individualChartTypes[key];
    }
    if (fallbackKey && individualChartTypes && individualChartTypes[fallbackKey]) {
      return individualChartTypes[fallbackKey];
    }
    return tipoGrafico;
  }, [individualChartTypes, tipoGrafico]);

  const getCardGradient = useCallback((keyOrLectura, fallbackKey) => {
    const key = typeof keyOrLectura === 'object' ? getLecturaUniqueKey(keyOrLectura) : keyOrLectura;
    if (key && individualGradients && individualGradients[key] !== undefined) {
      return individualGradients[key];
    }
    if (fallbackKey && individualGradients && individualGradients[fallbackKey] !== undefined) {
      return individualGradients[fallbackKey];
    }
    return showAreaGradient;
  }, [individualGradients, showAreaGradient]);

  const getCardDataLabels = useCallback((keyOrLectura, fallbackKey) => {
    const key = typeof keyOrLectura === 'object' ? getLecturaUniqueKey(keyOrLectura) : keyOrLectura;
    if (key && individualDataLabels && individualDataLabels[key] !== undefined) {
      return individualDataLabels[key];
    }
    if (fallbackKey && individualDataLabels && individualDataLabels[fallbackKey] !== undefined) {
      return individualDataLabels[fallbackKey];
    }
    return showDataLabels;
  }, [individualDataLabels, showDataLabels]);

  // Extraer lista de sensores únicos disponibles en el nodo seleccionado (excluyendo sensores que solo tienen métricas string/dummy)
  const availableSensors = useMemo(() => {
    if (!nodoSeleccionado || !Array.isArray(nodoSeleccionado.lecturas)) return [];
    const set = new Set();
    nodoSeleccionado.lecturas.forEach(l => {
      if (isStringMetric(l, metricasPresets)) return;
      const sName = getSensorName(l);
      if (sName) set.add(sName);
    });
    return Array.from(set);
  }, [nodoSeleccionado, metricasPresets]);

  // Sincronizar filtro de sensor en gráficos múltiples: si es único marcarlo de inmediato; si hay varios, 'all' por defecto
  useEffect(() => {
    if (availableSensors.length === 1) {
      setSelectedMultiSensorFilter(availableSensors[0]);
    } else {
      setSelectedMultiSensorFilter('all');
    }
  }, [availableSensors]);

  // Si el sensor seleccionado previamente ya no existe en availableSensors, restablecer a 'all' o al primero disponible
  useEffect(() => {
    if (selectedSensorFilter !== 'all' && selectedSensorFilter !== null && availableSensors.length > 0) {
      if (!availableSensors.includes(selectedSensorFilter)) {
        setSelectedSensorFilter(availableSensors.length === 1 ? availableSensors[0] : 'all');
      }
    }
  }, [availableSensors, selectedSensorFilter]);

  // Filtrar lecturas a mostrar según el filtro de sensor seleccionado
  const filteredLecturas = useMemo(() => {
    if (!nodoSeleccionado || !Array.isArray(nodoSeleccionado.lecturas) || selectedSensorFilter === null) return [];
    if (selectedSensorFilter === 'all') {
      return nodoSeleccionado.lecturas;
    }
    const filtered = nodoSeleccionado.lecturas.filter(l => getSensorName(l) === selectedSensorFilter);
    return filtered.length > 0 ? filtered : nodoSeleccionado.lecturas;
  }, [nodoSeleccionado, selectedSensorFilter]);

  const syncGlobalLiveState = useCallback((newIndividualMap) => {
    // Exclusivo para tarjetas de gráficos individuales
  }, []);

  const syncGlobalDataLabelsState = useCallback((newIndividualMap) => {
    if (!filteredLecturas || filteredLecturas.length === 0) return;
    const allLabels = filteredLecturas.every(l => {
      const uKey = getLecturaUniqueKey(l);
      if (newIndividualMap[uKey] !== undefined) return newIndividualMap[uKey];
      if (newIndividualMap[l.data_type] !== undefined) return newIndividualMap[l.data_type];
      return showDataLabels;
    });
    setShowDataLabels(allLabels);
  }, [filteredLecturas, showDataLabels]);

  const syncGlobalChartTypesState = useCallback((newIndividualTypes) => {
    if (!filteredLecturas || filteredLecturas.length === 0) return;
    const firstUKey = getLecturaUniqueKey(filteredLecturas[0]);
    const firstType = newIndividualTypes[firstUKey] || newIndividualTypes[filteredLecturas[0].data_type] || tipoGrafico;
    const allSame = filteredLecturas.every(l => {
      const uKey = getLecturaUniqueKey(l);
      const t = newIndividualTypes[uKey] || newIndividualTypes[l.data_type] || tipoGrafico;
      return t === firstType;
    });
    if (allSame) {
      setTipoGrafico(firstType);
    }
  }, [filteredLecturas, tipoGrafico]);

  const handleIndividualDataLabelsToggle = useCallback((keyOrLectura, fallbackKey) => {
    const key = typeof keyOrLectura === 'object' ? getLecturaUniqueKey(keyOrLectura) : (keyOrLectura || fallbackKey);
    setIndividualDataLabels(prev => {
      const nextVal = !getCardDataLabels(key, fallbackKey);
      const nextMap = { ...prev, [key]: nextVal };
      syncGlobalDataLabelsState(nextMap);
      return nextMap;
    });
  }, [getCardDataLabels, syncGlobalDataLabelsState]);

  const handleGlobalDataLabelsToggle = useCallback(() => {
    if (!filteredLecturas || filteredLecturas.length === 0) {
      setShowDataLabels(prev => !prev);
      setIndividualDataLabels({});
      return;
    }
    const allActive = filteredLecturas.every(l => getCardDataLabels(getLecturaUniqueKey(l), l.data_type));
    if (allActive) {
      setShowDataLabels(false);
      const newLabels = {};
      filteredLecturas.forEach(l => {
        const uKey = getLecturaUniqueKey(l);
        newLabels[uKey] = false;
        newLabels[l.data_type] = false;
      });
      setIndividualDataLabels(newLabels);
    } else {
      setShowDataLabels(true);
      const newLabels = {};
      filteredLecturas.forEach(l => {
        const uKey = getLecturaUniqueKey(l);
        newLabels[uKey] = true;
        newLabels[l.data_type] = true;
      });
      setIndividualDataLabels(newLabels);
    }
  }, [filteredLecturas, getCardDataLabels]);

  const handleGlobalLiveToggle = useCallback(() => {
    const nextState = !isAnyLiveActive;
    setLiveMode(nextState);
    if (!nextState) {
      setIndividualLiveModes({});
      fetchInitialHistoryRef.current?.();
      return;
    }
    if (!filteredLecturas || filteredLecturas.length === 0) {
      setIndividualLiveModes({});
      return;
    }
    const newModes = {};
    filteredLecturas.forEach(l => {
      const uKey = getLecturaUniqueKey(l);
      newModes[uKey] = true;
    });
    setIndividualLiveModes(newModes);
  }, [isAnyLiveActive, filteredLecturas]);

  const handleChartsAreaGlobalLiveToggle = useCallback(() => {
    const nextState = !isAnyLiveActive;
    setLiveMode(nextState);
    if (!nextState) {
      setIndividualLiveModes({});
      fetchInitialHistoryRef.current?.();
      return;
    }
    if (!filteredLecturas || filteredLecturas.length === 0) {
      setIndividualLiveModes({});
      return;
    }
    const newModes = {};
    filteredLecturas.forEach(l => {
      const uKey = getLecturaUniqueKey(l);
      newModes[uKey] = true;
    });
    setIndividualLiveModes(newModes);
  }, [isAnyLiveActive, filteredLecturas]);

  const handleIndividualLiveToggle = useCallback((keyOrLectura, fallbackKey) => {
    const key = typeof keyOrLectura === 'object' ? getLecturaUniqueKey(keyOrLectura) : (keyOrLectura || fallbackKey);
    setIndividualLiveModes(prev => {
      const isCurrentlyLive = getCardLiveMode(key, fallbackKey);
      const nextState = !isCurrentlyLive;
      if (!nextState) {
        fetchInitialHistoryRef.current?.();
      }
      const nextMap = { ...prev, [key]: nextState };
      syncGlobalLiveState(nextMap);
      return nextMap;
    });
  }, [getCardLiveMode, syncGlobalLiveState]);

  const handleIndividualLineToggle = useCallback((keyOrLectura, fallbackKey) => {
    const key = typeof keyOrLectura === 'object' ? getLecturaUniqueKey(keyOrLectura) : (keyOrLectura || fallbackKey);
    setIndividualChartTypes(prevTypes => {
      const currentType = prevTypes[key] || prevTypes[fallbackKey] || tipoGrafico;
      const currentGrad = (individualGradients && individualGradients[key] !== undefined)
        ? individualGradients[key]
        : ((individualGradients && fallbackKey && individualGradients[fallbackKey] !== undefined)
          ? individualGradients[fallbackKey]
          : showAreaGradient);

      let newTypes;
      if (currentType !== 'line') {
        setIndividualGradients(prevGrad => ({ ...prevGrad, [key]: false }));
        newTypes = { ...prevTypes, [key]: 'line' };
      } else {
        setIndividualGradients(prevGrad => ({ ...prevGrad, [key]: !currentGrad }));
        newTypes = { ...prevTypes, [key]: 'line' };
      }
      syncGlobalChartTypesState(newTypes);
      return newTypes;
    });
  }, [tipoGrafico, individualGradients, showAreaGradient, syncGlobalChartTypesState]);

  const handleIndividualBarSelect = useCallback((keyOrLectura, fallbackKey) => {
    const key = typeof keyOrLectura === 'object' ? getLecturaUniqueKey(keyOrLectura) : (keyOrLectura || fallbackKey);
    setIndividualChartTypes(prev => {
      const newTypes = { ...prev, [key]: 'bar' };
      syncGlobalChartTypesState(newTypes);
      return newTypes;
    });
  }, [syncGlobalChartTypesState]);

  const handleLineChartToggle = () => {
    const hasOverrides = Object.keys(individualChartTypes).length > 0 || Object.keys(individualGradients).length > 0;
    setIndividualChartTypes({});
    setIndividualGradients({});
    if (tipoGrafico !== 'line') {
      setTipoGrafico('line');
      setShowAreaGradient(false);
    } else if (!hasOverrides) {
      setShowAreaGradient(prev => !prev);
    } else {
      setShowAreaGradient(false);
    }
  };

  const handleBarChartToggle = () => {
    setIndividualChartTypes({});
    setIndividualGradients({});
    setTipoGrafico('bar');
  };

  // Cambiar filtro de sensor (Todos / Sensor Individual)
  const handleSensorFilterChange = (sensorName) => {
    setSelectedSensorFilter(sensorName);
    setSelectedMultiSensorFilter(sensorName);
    setIsByUnitMode(false);
    if (nodoSeleccionado && Array.isArray(nodoSeleccionado.lecturas)) {
      const targetLecturas = sensorName === 'all'
        ? nodoSeleccionado.lecturas
        : nodoSeleccionado.lecturas.filter(l => getSensorName(l) === sensorName);

      if (targetLecturas.length > 0) {
        if (chartLayoutMode === 'multiple') {
          // En modo Varios Gráficos: al cambiar de sensor se marcan todas las métricas correspondientes
          const newActives = {};
          targetLecturas.forEach(l => { newActives[getLecturaUniqueKey(l)] = true; });
          setActiveVariables(newActives);
          setLecturaSeleccionada(targetLecturas[0]);
        } else {
          // En modo individual: al cambiar de sensor por defecto marcar la primera métrica de ese sensor
          const firstL = targetLecturas[0];
          if (firstL) {
            setLecturaSeleccionada(firstL);
            setActiveVariables({ [getLecturaUniqueKey(firstL)]: true });
            if (nodoSeleccionado) {
              setSearchParams(prev => {
                const p = new URLSearchParams(prev);
                p.set('lectura', firstL.data_type);
                return p;
              }, { replace: true });
            }
          }
        }
      }
    }
  };

  // Nodo activo primario (seleccionado en selector superior o enfocado en mapa)
  const activeTargetNode = nodoSeleccionado || mapFocusedNode;

  // Título dinámico de la pestaña del navegador
  const pageLabel = nodoSeleccionado
    ? nodoSeleccionado.nombre
    : categoriaSeleccionada
      ? categoriaSeleccionada
      : (language === 'en' ? 'Real-Time Map' : 'Mapa en Tiempo Real');
  usePageTitle(pageLabel);

  // Pestaña activa (realtime / mapa)
  const [tabActiva, setTabActiva] = useState('realtime');

  const mapMarkerLayerRef = useRef(null);
  const latestMapCoordsRef = useRef({ lat: -0.951389, lng: -80.702476 });
  const prevMapActiveNodeIdRef = useRef(null);
  const hasAutoFocusedCategoryRef = useRef(null);
  const autoFocusedNodeIdRef = useRef(null);
  const fullscreenControlBtnRef = useRef(null);
  const toggleMapFullscreenRef = useRef(null);
  const [mapReadyTick, setMapReadyTick] = useState(0);

  const toggleMapFullscreen = () => {
    setIsMapFullscreen(prev => {
      const nextState = !prev;
      if (!nextState) {
        setShowInlineMap(true);
        setTimeout(() => {
          const mapEl = document.getElementById('inline-map-wrapper') || document.getElementById('inline-leaflet-map');
          if (mapEl) {
            mapEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 150);
      }
      return nextState;
    });
  };
  toggleMapFullscreenRef.current = toggleMapFullscreen;

  // Permitir salir de pantalla completa del mapa presionando la tecla ESC
  useEffect(() => {
    if (!isMapFullscreen) return;
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setIsMapFullscreen(false);
        setShowInlineMap(true);
        setTimeout(() => {
          const mapEl = document.getElementById('inline-map-wrapper') || document.getElementById('inline-leaflet-map');
          if (mapEl) {
            mapEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
          }
        }, 150);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isMapFullscreen]);

  // Actualizar icono y tooltip del botón flotante de pantalla completa dentro del mapa
  useEffect(() => {
    const btn = fullscreenControlBtnRef.current;
    if (!btn) return;
    btn.innerHTML = isMapFullscreen
      ? `<svg viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2.3" width="16" height="16">
          <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" stroke-linecap="round" stroke-linejoin="round" />
        </svg>`
      : `<svg viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2.3" width="16" height="16">
          <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" stroke-linecap="round" stroke-linejoin="round" />
        </svg>`;
    btn.title = isMapFullscreen
      ? (isEn ? 'Exit Fullscreen' : 'Salir de Pantalla Completa')
      : (isEn ? 'Fullscreen' : 'Pantalla Completa');
  }, [isMapFullscreen, isEn, mapReadyTick]);

  // Estados para la animación shake y alerta popover "Seleccione un nodo" cuando no hay nodo activo
  const [shakeMapBtn, setShakeMapBtn] = useState(false);
  const [showNoNodeAlert, setShowNoNodeAlert] = useState(false);

  // Estado de carga inicial y de transiciones de datos
  const [pageLoading, setPageLoading] = useState(true);
  const isFetchingBaseDataRef = useRef(true);

  // Modo de mapa: 'categoria' (mapa general de la categoría) o 'nodo' (mapa de un nodo específico)
  const [modoMapa, setModoMapa] = useState('categoria');

  // Panel flotante de información en el mapa (abierto solo cuando se pulsa un marcador)
  const [showInfoPanel, setShowInfoPanel] = useState(false);

  // Modal de gráfico ampliado
  const [showModalAmpliado, setShowModalAmpliado] = useState(false);
  const [ampliadoVariable, setAmpliadoVariable] = useState(null); // null | dataType string
  const [isDayViewMode, setIsDayViewMode] = useState(false);
  const [selectedDayDate, setSelectedDayDate] = useState('');
  const [dayChartData, setDayChartData] = useState([]);
  const [loadingDayData, setLoadingDayData] = useState(false);
  const [dayStartHour, setDayStartHour] = useState(0);
  const [dayEndHour, setDayEndHour] = useState(null);

  // Calcular el slot máximo del día actual (hasta la hora actual o lecturas recibidas)
  const maxDaySlot = useMemo(() => {
    const now = new Date();
    const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
    if (selectedDayDate && selectedDayDate < todayStr) {
      return 287;
    }
    const curHour = now.getHours();
    const curMin = now.getMinutes();
    const calculatedSlot = Math.min(287, Math.floor((curHour * 60 + curMin) / 5));
    let maxSlotWithData = 0;
    if (dayChartData && dayChartData.length > 0) {
      dayChartData.forEach(p => {
        if (p.hasData && p.slotIndex !== undefined && p.slotIndex > maxSlotWithData) {
          maxSlotWithData = p.slotIndex;
        }
      });
    }
    return maxSlotWithData > 0 ? maxSlotWithData : calculatedSlot;
  }, [dayChartData, selectedDayDate]);

  const maxDayHour = useMemo(() => {
    return Math.min(23, Math.floor((maxDaySlot * 5) / 60));
  }, [maxDaySlot]);

  const effectiveEndHour = dayEndHour !== null && dayEndHour !== undefined ? Math.min(dayEndHour, maxDayHour) : maxDayHour;
  const effectiveStartHour = Math.min(dayStartHour ?? 0, effectiveEndHour);

  // Mapear horas seleccionadas a slots de 5 minutos para el gráfico
  const effectiveStartSlot = effectiveStartHour * 12;
  const effectiveEndSlot = effectiveEndHour === maxDayHour
    ? maxDaySlot
    : Math.min(maxDaySlot, effectiveEndHour * 12 + 11);

  // Generar opciones exclusivamente por hora (00:00, 01:00, ... hasta maxDayHour)
  const allDayHours = useMemo(() => {
    const list = [];
    for (let h = 0; h <= maxDayHour; h++) {
      list.push({
        hour: h,
        label: `${String(h).padStart(2, '0')}:00`
      });
    }
    return list;
  }, [maxDayHour]);

  const startHourOptions = useMemo(() => {
    return allDayHours.filter(h => h.hour <= effectiveEndHour);
  }, [allDayHours, effectiveEndHour]);

  const endHourOptions = useMemo(() => {
    return allDayHours.filter(h => h.hour >= effectiveStartHour);
  }, [allDayHours, effectiveStartHour]);

  // Cargar datos del día completo (24h agrupadas en 5 minutos)
  const fetchDayData = useCallback(async (targetDate = null) => {
    const serial = activeTargetNode?.serial_number;
    if (!serial) return;
    setLoadingDayData(true);
    try {
      let url = `${API_BASE_URL}/lecturas/dia-completo?serial_number=${encodeURIComponent(serial)}`;
      if (targetDate) {
        url += `&date=${encodeURIComponent(targetDate)}`;
      }
      const res = await fetch(url);
      if (res.ok) {
        const data = await res.json();
        setDayChartData(Array.isArray(data) ? data : []);
      }
    } catch (err) {
      console.error('Error fetching day chart data:', err);
    } finally {
      setLoadingDayData(false);
    }
  }, [activeTargetNode?.serial_number]);

  const handleToggleDayViewMode = () => {
    setIsDayViewMode(prev => {
      const next = !prev;
      setDayStartHour(0);
      setDayEndHour(null);
      if (next) {
        // Pausar tiempo real si estaba activo
        if (ampliadoVariable && getCardLiveMode(ampliadoVariable)) {
          handleIndividualLiveToggle(ampliadoVariable);
        } else if (liveMode) {
          handleGlobalLiveToggle();
        }
        fetchDayData();
      }
      return next;
    });
  };

  // Valores de telemetría más recientes en BD
  const [valoresUltimos, setValoresUltimos] = useState({});

  // Puntos del gráfico histórico (BD)
  const [history, setHistory] = useState([]);

  // Modo de visualización del gráfico: true = En vivo (sin horas en eje X), false = Base de Datos (con horas en eje X). Por defecto APAGADO (false)
  // Estado que indica si se están recibiendo datos en tiempo real de forma activa
  const [isReceivingLive, setIsReceivingLive] = useState(false);
  // Buffer temporal en memoria para almacenar máximo 10 lecturas en tiempo real
  const [liveBuffer, setLiveBuffer] = useState([]);
  // Referencia al timestamp de la última recepción de paquete en tiempo real
  const lastLivePacketTime = React.useRef(0);

  // Cargar datos históricos iniciales cuando cambia el nodo activo (nodoSeleccionado o mapFocusedNode) y reiniciar buffer live
  useEffect(() => {
    setLiveBuffer([]);
    setIsReceivingLive(false);
    lastLivePacketTime.current = 0;
    setHistory([]);
    setValoresUltimos({});

    const serial = activeTargetNode?.serial_number;
    if (!serial) {
      if (!isFetchingBaseDataRef.current) {
        setPageLoading(false);
      }
      return;
    }

    let isCancelled = false;
    const fetchInitialHistory = async (isBackgroundRefresh = false) => {
      try {
        const [res, liveRes] = await Promise.all([
          fetch(`${API_BASE_URL}/lecturas/recientes?serial_number=${serial}&limit=100&_t=${Date.now()}`, { cache: 'no-store' }).catch(() => null),
          fetch(`${API_BASE_URL}/lecturas/recientes?serial_number=${serial}&live=1&limit=20&_t=${Date.now()}`, { cache: 'no-store' }).catch(() => null)
        ]);

        let historyPoints = [];
        if (res && res.ok) {
          const data = await res.json();
          if (Array.isArray(data) && data.length > 0) {
            // Ordenar cronológicamente ASC (el más antiguo primero a la izquierda, el más reciente al final a la derecha)
            const dataAsc = [...data].sort((a, b) => {
              return getNormalizedTimestamp(a) - getNormalizedTimestamp(b);
            });

            const points = dataAsc.map(item => {
              let shortT = item.shortTime;
              let fullT = item.dateTime;

              if (!shortT && fullT) {
                shortT = fullT.includes(',') ? fullT.split(', ')[1] : fullT;
              } else if (shortT && !fullT) {
                fullT = `${new Date().toLocaleDateString('es-ES')}, ${shortT}`;
              }

              return {
                ...item,
                time: shortT,
                dateTime: fullT,
                isLive: false,
                isSaved: true
              };
            });

            historyPoints = points.slice(-100);
          }
        }
        setHistory(historyPoints);

        let livePoints = [];
        if (liveRes && liveRes.ok) {
          const liveData = await liveRes.json();
          if (Array.isArray(liveData) && liveData.length > 0) {
            const liveAsc = [...liveData].sort((a, b) => {
              return getNormalizedTimestamp(a) - getNormalizedTimestamp(b);
            });
            livePoints = liveAsc.map(item => {
              let shortT = item.shortTime;
              let fullT = item.dateTime;
              if (!shortT && fullT) {
                shortT = fullT.includes(',') ? fullT.split(', ')[1] : fullT;
              } else if (shortT && !fullT) {
                fullT = `${new Date().toLocaleDateString('es-ES')}, ${shortT}`;
              }
              const isSaved = Boolean(item.is_saved === true);
              return {
                ...item,
                time: shortT,
                dateTime: fullT,
                isLive: true,
                isSaved: isSaved
              };
            });
          }
        }

        setLiveBuffer(prev => {
          const baseMap = new Map();
          const getPointSecondKey = (item) => {
            const ts = getNormalizedTimestamp(item);
            if (ts > 0) return Math.floor(ts / 1000);
            return item.time || item.shortTime || item.dateTime || item.id;
          };

          if (livePoints.length > 0) {
            livePoints.forEach(p => {
              const k = getPointSecondKey(p);
              baseMap.set(k, { ...p, isLive: true, isSaved: Boolean(p.isSaved || p.is_saved || p.id) });
            });
          }
          if (prev && prev.length > 0) {
            prev.forEach(p => {
              const k = getPointSecondKey(p);
              if (!baseMap.has(k)) {
                baseMap.set(k, { ...p, isLive: true, isSaved: Boolean(p.isSaved || p.is_saved || p.id) });
              }
            });
          }
          const merged = Array.from(baseMap.values()).sort((a, b) => {
            return getNormalizedTimestamp(a) - getNormalizedTimestamp(b);
          });
          return merged.slice(-20);
        });

        // Construir mapa de valores más recientes guardados en Base de Datos (valoresUltimos)
        const map = {};
        if (historyPoints && historyPoints.length > 0) {
          for (let i = historyPoints.length - 1; i >= 0; i--) {
            const item = historyPoints[i];
            if (!item) continue;
            Object.keys(item).forEach(k => {
              if (k !== 'time' && k !== 'dateTime' && k !== 'shortTime' && k !== 'id' && k !== 'node_id' && k !== 'serial_number' && k !== 'created_at' && k !== 'updated_at' && k !== 'timestamp' && k !== 'isLive' && k !== 'is_live' && k !== 'is_saved') {
                if (item[k] !== null && item[k] !== undefined && !map[k]) {
                  map[k] = {
                    valor: item[k],
                    fecha: item.dateTime || item.created_at
                  };
                }
              }
            });
          }
        }

        if (nodoSeleccionado?.lecturas && Array.isArray(nodoSeleccionado.lecturas)) {
          nodoSeleccionado.lecturas.forEach(l => {
            if (l.valor !== undefined && l.valor !== null && l.valor !== '') {
              const cKeys = getCandidateKeysForLectura(l);
              cKeys.forEach(ck => {
                if (!map[ck]) {
                  map[ck] = { valor: l.valor, fecha: l.fecha };
                }
              });
            }
          });
        }

        setValoresUltimos(map);
      } catch (err) {
        console.error("Error al cargar historial inicial público:", err);
        setHistory([]);
        setLiveBuffer([]);
        setValoresUltimos({});
      } finally {
        if (!isCancelled) {
          isFetchingBaseDataRef.current = false;
          if (!isBackgroundRefresh) {
            requestAnimationFrame(() => {
              if (!isCancelled) setPageLoading(false);
            });
          } else {
            setPageLoading(false);
          }
        }
      }
    };

    fetchInitialHistoryRef.current = fetchInitialHistory;
    fetchInitialHistory(false);
    const dbInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchInitialHistory(true);
    }, 25000); // 25s coordinado para mostrar datos guardados de BD sin retrasos de 1 minuto
    return () => {
      isCancelled = true;
      clearInterval(dbInterval);
    };
  }, [activeTargetNode?.serial_number]);

  // Escuchar eventos de purga de lecturas (desde Registrar / Editar Nodo en otra pestaña) o al volver a enfocar la pestaña
  useEffect(() => {
    const handleStorage = (e) => {
      if (e.key === 'iot_purge_event' && e.newValue) {
        try {
          const parsed = JSON.parse(e.newValue);
          const currentSerial = activeTargetNode?.serial_number;
          const currentId = activeTargetNode?.id;
          if (!parsed.nodeId || String(parsed.nodeId) === String(currentId) || parsed.serialNumber === currentSerial) {
            setHistory([]);
            setLiveBuffer([]);
            setValoresUltimos({});
            fetchInitialHistoryRef.current?.();
          }
        } catch (_) { }
      }
    };

    const handleFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        fetchInitialHistoryRef.current?.();
      }
    };

    window.addEventListener('storage', handleStorage);
    document.addEventListener('visibilitychange', handleFocusOrVisible);
    window.addEventListener('focus', handleFocusOrVisible);

    return () => {
      window.removeEventListener('storage', handleStorage);
      document.removeEventListener('visibilitychange', handleFocusOrVisible);
      window.removeEventListener('focus', handleFocusOrVisible);
    };
  }, [activeTargetNode?.id, activeTargetNode?.serial_number]);

  // Helper para fusionar BD + LiveBuffer en modo En Vivo, o retornar únicamente BD si el reloj está desmarcado
  const getEffectiveChartHistory = useCallback((isLiveActive) => {
    if (!isLiveActive) {
      // Reloj desmarcado: SOLO datos guardados en la BD (todos los puntos en blanco con borde azul)
      return (history || []).map(p => ({ ...p, isLive: false, isSaved: true }));
    }
    // Reloj marcado: Fusionar datos de BD (history) + buffer en vivo (liveBuffer)
    const dbPoints = history || [];
    const livePoints = liveBuffer || [];

    if (livePoints.length === 0) {
      return dbPoints.map(p => ({ ...p, isSaved: true, isLive: false }));
    }

    // Fusionar deduplicando por segundo exacto o identificador único
    const mergedMap = new Map();
    const getPointSecondKey = (item) => {
      const ts = getNormalizedTimestamp(item);
      if (ts > 0) {
        return Math.floor(ts / 1000); // Clave canónica por segundo exacto
      }
      const t = item.time || item.shortTime;
      if (t) return t.replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();
      return item.id || item.dateTime || Math.random();
    };

    const getItemSubtopicKey = (item) => {
      const raw = item?.subtopic || item?.topic || item?._mqtt_topic || '';
      return String(raw).trim().replace(/^\/+|\/+$/g, '');
    };

    // 1. Insertar primero los puntos guardados en la BD (isSaved: true -> puntos de BD)
    dbPoints.forEach(item => {
      const sub = getItemSubtopicKey(item);
      const k = sub ? `${getPointSecondKey(item)}__${sub}` : getPointSecondKey(item);
      mergedMap.set(k, { ...item, isSaved: true, isLive: false });
    });

    // 2. Fusionar puntos en vivo evitando duplicados del mismo subtopic/métrica (ventana 3s solo si comparten clave de dato)
    const metaKeys = new Set(['id', 'node_id', 'serial_number', 'time', 'dateTime', 'shortTime', 'created_at', 'updated_at', 'timestamp', 'isLive', 'is_live', 'isSaved', 'is_saved', 'Sensor', 'sensor', 'subtopic', 'topic', '_mqtt_topic']);
    livePoints.forEach(item => {
      const sub = getItemSubtopicKey(item);
      const k = sub ? `${getPointSecondKey(item)}__${sub}` : getPointSecondKey(item);
      const itemTs = getNormalizedTimestamp(item);
      const itemDataKeys = Object.keys(item).filter(key => !metaKeys.has(key) && item[key] !== null && item[key] !== undefined);

      let matchedKey = mergedMap.has(k) ? k : null;
      if (!matchedKey && itemTs > 0 && itemDataKeys.length > 0) {
        for (const [existingKey, existingItem] of mergedMap.entries()) {
          const exTs = getNormalizedTimestamp(existingItem);
          if (exTs > 0 && Math.abs(itemTs - exTs) <= 5000) {
            const existingKeys = Object.keys(existingItem).filter(ek => !metaKeys.has(ek) && existingItem[ek] !== null && existingItem[ek] !== undefined);
            const sharesMetric = itemDataKeys.some(dk =>
              existingKeys.some(ek => ek === dk || ek.endsWith(`/${dk}`) || dk.endsWith(`/${ek}`))
            );
            if (sharesMetric) {
              matchedKey = existingKey;
              break;
            }
          }
        }
      }

      const existing = matchedKey ? mergedMap.get(matchedKey) : null;
      const targetKey = matchedKey || k;
      const isSaved = Boolean(item.is_saved === true || existing?.isSaved);
      mergedMap.set(targetKey, {
        ...existing,
        ...item,
        isLive: true,
        isSaved: isSaved
      });
    });

    // 3. Ordenar estrictamente de forma cronológica ascendente (el más antiguo a la izquierda, el más reciente a la derecha)
    const mergedList = Array.from(mergedMap.values()).sort((a, b) => {
      return getNormalizedTimestamp(a) - getNormalizedTimestamp(b);
    });

    // 4. Retornar suficientes puntos para que nodos con múltiples subtopics no pierdan sus puntos guardados
    return mergedList.slice(-45);
  }, [history, liveBuffer]);

  // Estados del Modal de Descarga CSV y Acordeón de Unidades (en el menú unificado de 3 puntos por nodo)
  const [showModalDescarga, setShowModalDescarga] = useState(false);
  const [showTableUnitsAccordion, setShowTableUnitsAccordion] = useState(false);
  const [openUnitDropdown, setOpenUnitDropdown] = useState(null);
  const [draftUnitMap, setDraftUnitMap] = useState({});
  const [descargaSelectedVariables, setDescargaSelectedVariables] = useState(null);
  const [descargaMetrics, setDescargaMetrics] = useState({});
  const [descargaRango, setDescargaRango] = useState('24h');
  const [descargaIntervalo, setDescargaIntervalo] = useState('min');
  const [descargaFechaInicio, setDescargaFechaInicio] = useState('2025-07-04');
  const [descargaFechaFin, setDescargaFechaFin] = useState('2025-08-02');

  // Restaurar preferencias de unidades del nodo desde localStorage al cargar o cambiar de nodo
  useEffect(() => {
    if (!activeTargetNode?.id || !Array.isArray(activeTargetNode.lecturas) || activeTargetNode.lecturas.length === 0) {
      if (!activeTargetNode?.id) setSelectedUnitMap({});
      return;
    }
    try {
      const raw = localStorage.getItem(`iot_unit_prefs_node_${activeTargetNode.id}`);
      if (!raw) {
        setSelectedUnitMap({});
        return;
      }
      const parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') {
        setSelectedUnitMap({});
        return;
      }
      const hydrated = {};
      activeTargetNode.lecturas.forEach(l => {
        const uKey = getMetricItemUnitKey(l);
        const mKey = String(l?.data_type || l?.clave_mqtt || l?.tipo || '').trim().toLowerCase();
        const storedVal = parsed[uKey] ?? parsed[mKey];
        if (storedVal !== undefined && storedVal !== null) {
          const avail = getAvailableUnitsForMetric(l, metricasPresets);
          const matched = avail.find(u => String(u.id) === String(storedVal) || String(u.unit) === String(storedVal));
          if (matched) {
            hydrated[uKey || mKey] = matched;
          }
        }
      });
      setSelectedUnitMap(hydrated);
    } catch {
      setSelectedUnitMap({});
    }
  }, [activeTargetNode?.id, activeTargetNode?.lecturas?.length, metricasPresets]);

  // Detectar automáticamente las métricas del nodo actual cuyas unidades se pueden cambiar (>1 unidad convertible)
  const convertibleNodeMetrics = useMemo(() => {
    const lects = nodoSeleccionado?.lecturas;
    if (!Array.isArray(lects) || lects.length === 0) return [];
    const map = new Map();
    const list = [];

    lects.forEach(l => {
      if (!l || isStringMetric(l, metricasPresets)) return;
      const avail = getAvailableUnitsForMetric(l, metricasPresets);
      if (!avail || avail.length <= 1) return;

      const bKey = l.metric_id
        ? `metric_${l.metric_id}`
        : `name_${String(l.metric_name || l.tipo || l.unidad || '').trim().toLowerCase()}`;

      if (!map.has(bKey)) {
        const preset = metricasPresets.find(m => m && l.metric_id && String(m.id) === String(l.metric_id));
        const labelEs = preset?.name || l.metric_name || l.tipo_es || l.tipo || '';
        const labelEn = preset?.name_en || preset?.name || l.metric_name || l.tipo_en || l.tipo || '';
        const entry = {
          key: bKey,
          label: isEn ? labelEn : labelEs,
          rep: l,
          items: [l],
          availableUnits: avail
        };
        map.set(bKey, entry);
        list.push(entry);
      } else {
        map.get(bKey).items.push(l);
      }
    });

    return list;
  }, [nodoSeleccionado?.lecturas, metricasPresets, isEn]);

  const getNodeSaveFrequencySeconds = () => {
    if (!nodoSeleccionado) return 5;
    const freq = parseInt(nodoSeleccionado.save_frequency, 10);
    return isNaN(freq) || freq <= 0 ? 5 : freq;
  };

  const getIntervalOptions = () => {
    const freqSec = getNodeSaveFrequencySeconds();
    const freqLabel = freqSec < 60 ? `${freqSec}s` : `${Math.round(freqSec / 60)}min`;

    return [
      { id: 'min', label: `Mínimo (${freqLabel})`, disabled: false },
      { id: '1', label: '1 min', disabled: freqSec > 60 },
      { id: '5', label: '5 min', disabled: freqSec > 300 },
      { id: '15', label: '15 min', disabled: freqSec > 900 },
      { id: '30', label: '30 min', disabled: freqSec > 1800 },
      { id: '60', label: '60 min', disabled: freqSec > 3600 }
    ];
  };

  // Trigger para simulación de telemetría dinámica en tiempo real
  const [liveTrigger, setLiveTrigger] = useState(0);

  // Monitorear periódicamente la señal en vivo (si no llega data en 10 min / 600s, pasa a inactivo/BD)
  useEffect(() => {
    const interval = setInterval(() => {
      if (lastLivePacketTime.current > 0) {
        const elapsed = Date.now() - lastLivePacketTime.current;
        if (elapsed >= 600000) {
          setIsReceivingLive(false);
          setLiveBuffer([]);
          setLiveTrigger(prev => prev + 1);
        }
      } else {
        setIsReceivingLive(false);
      }
    }, 5000);
    return () => clearInterval(interval);
  }, []);


  // Estado para el modo de selección: false (Individual por defecto), true (Multiselección mediante Marcar Todas)
  // Estado para el modo de selección: false (Navegación Individual por defecto), true (Multiselección por Unidad)
  const [activeVariables, setActiveVariables] = useState({});

  // Resetear al cambiar de nodo / dispositivo: por defecto multiselección activa si chartLayoutMode es 'multiple'
  useEffect(() => {
    setIsByUnitMode(false);
    if (activeTargetNode && activeTargetNode.lecturas && activeTargetNode.lecturas.length > 0) {
      const targetLecturas = (selectedSensorFilter && selectedSensorFilter !== 'all')
        ? activeTargetNode.lecturas.filter(l => getSensorName(l) === selectedSensorFilter)
        : activeTargetNode.lecturas;
      const validLecturas = targetLecturas.length > 0 ? targetLecturas : activeTargetNode.lecturas;

      if (chartLayoutMode === 'multiple') {
        const newActives = {};
        const validForMode = validLecturas.filter(l => !shouldHideMetricFromCharts(l, 'multiple', metricasPresets));
        validForMode.forEach(l => {
          newActives[getLecturaUniqueKey(l)] = true;
        });
        setActiveVariables(newActives);
        setLecturaSeleccionada(validForMode[0] || validLecturas[0]);
      } else {
        const validForMode = validLecturas.filter(l => !shouldHideMetricFromCharts(l, 'single', metricasPresets));
        let chosenL = validForMode[0] || validLecturas[0];
        if (lecturaParam) {
          const found = validLecturas.find(l => getLecturaUniqueKey(l) === lecturaParam || (l.id && String(l.id) === lecturaParam) || l.data_type === lecturaParam);
          if (found) chosenL = found;
        }
        if (chosenL) {
          const uKey = getLecturaUniqueKey(chosenL);
          setActiveVariables({ [uKey]: true });
          setLecturaSeleccionada(chosenL);
        }
      }
    } else {
      setActiveVariables({});
      setLecturaSeleccionada(null);
    }
  }, [activeTargetNode?.id, chartLayoutMode, selectedSensorFilter, lecturaParam]);

  // Unidad activa derivada de la primera variable seleccionada
  const activeSelectedUnit = useMemo(() => {
    if (!activeTargetNode?.lecturas) return null;
    const found = activeTargetNode.lecturas.find(l => isLecturaActive(l, activeVariables));
    return found ? found.unidad : null;
  }, [activeTargetNode, activeVariables]);

  const chartAmpliadoRef = useRef(null);
  const dayDateInputRef = useRef(null);
  const [isDownloadingChartImage, setIsDownloadingChartImage] = useState(false);

  const handleDownloadChartImage = async () => {
    if (!chartAmpliadoRef.current || isDownloadingChartImage) return;
    setIsDownloadingChartImage(true);
    try {
      // Permitir que React pinte el overlay "Descargando imagen..." antes de que html2canvas bloquee el hilo
      await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 40)));
      const targetEl = chartAmpliadoRef.current;
      const canvas = await html2canvas(targetEl, {
        backgroundColor: '#ffffff',
        scale: 2,
        useCORS: true,
        logging: false,
      });
      const dataUrl = canvas.toDataURL('image/png');
      const link = document.createElement('a');
      const nodeName = nodoSeleccionado?.nombre ? nodoSeleccionado.nombre.replace(/[^a-zA-Z0-9_-]/g, '_') : 'nodo';
      const varSuffix = ampliadoVariable ? `_${ampliadoVariable}` : '';
      link.download = `grafico_ampliado_${nodeName}${varSuffix}.png`;
      link.href = dataUrl;
      link.click();
    } catch (err) {
      console.error('Error al exportar la imagen del gráfico:', err);
    } finally {
      setIsDownloadingChartImage(false);
    }
  };

  const handlePrevAmpliado = () => {
    const activeLecturasToRender = filteredLecturas.filter(l => isLecturaActive(l, activeVariables) && !shouldHideMetricFromCharts(l, chartLayoutMode, metricasPresets));
    if (activeLecturasToRender.length === 0) return;
    const curIdx = activeLecturasToRender.findIndex(l => getLecturaUniqueKey(l) === String(ampliadoVariable) || l.data_type === ampliadoVariable);
    const validCurIdx = curIdx >= 0 ? curIdx : 0;
    const prevIdx = (validCurIdx - 1 + activeLecturasToRender.length) % activeLecturasToRender.length;
    if (isDayViewMode) {
      setLoadingDayData(true);
      setTimeout(() => setLoadingDayData(false), 180);
    }
    setAmpliadoVariable(getLecturaUniqueKey(activeLecturasToRender[prevIdx]));
  };

  const handleNextAmpliado = () => {
    const activeLecturasToRender = filteredLecturas.filter(l => isLecturaActive(l, activeVariables) && !shouldHideMetricFromCharts(l, chartLayoutMode, metricasPresets));
    if (activeLecturasToRender.length === 0) return;
    const curIdx = activeLecturasToRender.findIndex(l => getLecturaUniqueKey(l) === String(ampliadoVariable) || l.data_type === ampliadoVariable);
    const validCurIdx = curIdx >= 0 ? curIdx : 0;
    const nextIdx = (validCurIdx + 1) % activeLecturasToRender.length;
    if (isDayViewMode) {
      setLoadingDayData(true);
      setTimeout(() => setLoadingDayData(false), 180);
    }
    setAmpliadoVariable(getLecturaUniqueKey(activeLecturasToRender[nextIdx]));
  };

  const isGlobalLiveMarked = useMemo(() => {
    if (liveMode) return true;
    if (chartLayoutMode === 'multiple' && filteredLecturas && filteredLecturas.length > 0) {
      const activeLecturasToRender = filteredLecturas.filter(l => isLecturaActive(l, activeVariables) && !shouldHideMetricFromCharts(l, 'multiple', metricasPresets));
      if (activeLecturasToRender.length > 0) {
        return activeLecturasToRender.every(l => getCardLiveMode(getLecturaUniqueKey(l), l.data_type));
      }
    }
    return false;
  }, [liveMode, chartLayoutMode, filteredLecturas, activeVariables, getCardLiveMode]);

  // Bloquear el scroll de fondo del navegador cuando cualquier modal (Gráfico Ampliado o Descarga CSV) está abierto
  useEffect(() => {
    const isAnyModalOpen = Boolean(showModalAmpliado || showModalDescarga);
    if (isAnyModalOpen) {
      document.body.style.overflow = 'hidden';
    } else {
      document.body.style.overflow = '';
    }

    return () => {
      document.body.style.overflow = '';
    };
  }, [showModalAmpliado, showModalDescarga]);

  // Cerrar los modales al presionar la tecla ESC
  useEffect(() => {
    if (!showModalAmpliado && !showModalDescarga) return;

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowModalAmpliado(false);
        setShowModalDescarga(false);
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [showModalAmpliado, showModalDescarga]);

  const toggleVariable = (targetOrKey) => {
    if (!activeTargetNode?.lecturas) return;
    let targetLectura = null;
    if (typeof targetOrKey === 'object' && targetOrKey !== null) {
      targetLectura = targetOrKey;
    } else {
      targetLectura = activeTargetNode.lecturas.find(l =>
        getLecturaUniqueKey(l) === String(targetOrKey) ||
        String(l.id) === String(targetOrKey) ||
        l.data_type === targetOrKey
      );
    }
    if (!targetLectura) return;

    const uKey = getLecturaUniqueKey(targetLectura);
    const dataType = targetLectura.data_type;

    if (chartLayoutMode === 'multiple') {
      // Modo Gráficos Individuales Separados: Multi-selección libre sin restricción de unidad
      setActiveVariables(prev => {
        const isCurrentlyChecked = isLecturaActive(targetLectura, prev);
        const next = { ...prev };
        if (isCurrentlyChecked) {
          delete next[uKey];
          delete next[dataType];
          if (targetLectura.id) delete next[targetLectura.id];
        } else {
          next[uKey] = true;
        }

        const hasAnyActive = activeTargetNode.lecturas.some(l => isLecturaActive(l, next));
        if (!hasAnyActive) {
          return next;
        }
        return next;
      });
    } else if (!isByUnitMode) {
      // Modo Navegación Individual: solo la variable clickeada está activa (en rojo/destacada al centro)
      setActiveVariables({ [uKey]: true });
      setLecturaSeleccionada(targetLectura);
      if (nodoSeleccionado) {
        setSearchParams(prev => {
          const p = new URLSearchParams(prev);
          p.set('lectura', uKey);
          return p;
        }, { replace: true });
      }
    } else {
      // Modo Multiselección por Unidad (Para Gráfico Único Combinado)
      setActiveVariables(prev => {
        const isCurrentlyChecked = isLecturaActive(targetLectura, prev);
        // Si intenta marcar una variable de unidad diferente a la activa, bloquear
        if (!isCurrentlyChecked && activeSelectedUnit && targetLectura.unidad !== activeSelectedUnit) {
          return prev;
        }

        const next = { ...prev };
        if (isCurrentlyChecked) {
          delete next[uKey];
          delete next[dataType];
          if (targetLectura.id) delete next[targetLectura.id];
        } else {
          next[uKey] = true;
        }

        const hasAnyActive = activeTargetNode.lecturas.some(l => isLecturaActive(l, next));

        if (!hasAnyActive) {
          setIsByUnitMode(false);
          const firstL = activeTargetNode.lecturas[0];
          const firstKey = getLecturaUniqueKey(firstL);
          setLecturaSeleccionada(firstL);
          return { [firstKey]: true };
        }

        return next;
      });
    }
  };

  const handleToggleByUnitMode = () => {
    if (chartLayoutMode === 'multiple') return;
    setIsByUnitMode(prev => {
      const nextMode = !prev;
      if (!nextMode) {
        // Desactivar multiselección y volver a variable única (la lectura actualmente seleccionada)
        const targetLect = lecturaSeleccionada || (nodoSeleccionado?.lecturas && nodoSeleccionado.lecturas.length > 0 ? nodoSeleccionado.lecturas[0] : null);
        if (targetLect) {
          const uKey = getLecturaUniqueKey(targetLect);
          setActiveVariables({ [uKey]: true });
          setLecturaSeleccionada(targetLect);
        }
        setLiveMode(true);
        setIndividualLiveModes({});
      } else {
        setLiveMode(false);
        setIndividualLiveModes({});
      }
      return nextMode;
    });
  };

  const handleToggleChartLayoutMode = () => {
    if (isByUnitMode) return;
    if (layoutTransitionTimeoutRef.current) {
      clearTimeout(layoutTransitionTimeoutRef.current);
    }
    setIsLayoutTransitioning(true);
    layoutTransitionTimeoutRef.current = setTimeout(() => {
      setIsLayoutTransitioning(false);
    }, 280);
    setChartLayoutMode(prev => {
      const nextMode = prev === 'single' ? 'multiple' : 'single';
      // Limpiar anulaciones individuales para sincronizar estado global entre vista única y vista múltiple
      setIndividualChartTypes({});
      setIndividualGradients({});
      setIndividualDataLabels({});
      if (nextMode === 'multiple') {
        setIsByUnitMode(false);
        setLiveMode(true);
        setIndividualLiveModes({});
        if (availableSensors.length === 1) {
          setSelectedMultiSensorFilter(availableSensors[0]);
        } else {
          setSelectedMultiSensorFilter('all');
        }
        if (filteredLecturas && filteredLecturas.length > 0) {
          const newActive = {};
          filteredLecturas.filter(l => !shouldHideMetricFromCharts(l, 'multiple', metricasPresets)).forEach(l => { newActive[getLecturaUniqueKey(l)] = true; });
          setActiveVariables(newActive);
        }
      } else {
        if (filteredLecturas && filteredLecturas.length > 0) {
          const validForMode = filteredLecturas.filter(l => !shouldHideMetricFromCharts(l, 'single', metricasPresets));
          const firstL = validForMode[0] || filteredLecturas[0];
          const firstKey = getLecturaUniqueKey(firstL);
          setActiveVariables({ [firstKey]: true });
          setLecturaSeleccionada(firstL);
        }
      }
      return nextMode;
    });
  };

  const handleToggleMetricInMulti = (targetOrKey) => {
    toggleVariable(targetOrKey);
  };



  // Caché en memoria de detalles completos por nodo (${id}_${lang}) para cargar bajo demanda solo el nodo que se abre
  const loadedNodeDetailsRef = useRef({});
  const activeNodeFetchIdRef = useRef(0);

  const fetchNodeDetails = useCallback(async (nodeSummary) => {
    if (!nodeSummary || !nodeSummary.id) return nodeSummary;
    if (!nodeSummary.is_summary && Array.isArray(nodeSummary.lecturas)) {
      return nodeSummary;
    }
    const cacheKey = `${nodeSummary.id}_${language}`;
    if (loadedNodeDetailsRef.current[cacheKey]) {
      return loadedNodeDetailsRef.current[cacheKey];
    }
    try {
      const res = await fetchDeduplicated(`${API_BASE_URL}/nodos/${nodeSummary.id}?lang=${language}&public=1`);
      if (!res.ok) return nodeSummary;
      const fullNode = await res.json();
      const merged = { ...nodeSummary, ...fullNode, is_summary: false };
      loadedNodeDetailsRef.current[cacheKey] = merged;
      setNodos(prev => prev.map(n => n.id.toString() === merged.id.toString() ? merged : n));
      return merged;
    } catch (err) {
      console.error('Error loading individual node details:', err);
      return nodeSummary;
    }
  }, [language]);

  // Cargar categorías, conteo de nodos habilitados y lista ligera de nodos; los detalles pesados solo se cargan para el nodo abierto
  useEffect(() => {
    let isCancelled = false;
    isFetchingBaseDataRef.current = true;
    setPageLoading(true);

    const fetches = [
      fetchDeduplicated(`${API_BASE_URL}/categorias?lang=${language}`).then(res => res.json()),
      fetchDeduplicated(`${API_BASE_URL}/categorias/nodos-count`).then(res => res.json()).catch(() => ({ counts: {} })),
      fetchDeduplicated(`${API_BASE_URL}/metricas?lang=${language}`).then(res => res.json()).catch(() => [])
    ];
    if (catParam) {
      fetches.push(fetchDeduplicated(`${API_BASE_URL}/nodos?categoria=${encodeURIComponent(catParam)}&lang=${language}&summary=1`).then(res => res.json()));
    } else {
      fetches.push(Promise.resolve([]));
    }

    Promise.all(fetches)
      .then(async ([catData, countsData, metricData, nodosData]) => {
        if (isCancelled) return;
        setCategorias(Array.isArray(catData) ? catData : []);
        setNodeCounts(countsData?.counts || {});
        const activePresets = Array.isArray(metricData) ? metricData : metricasPresets;
        if (Array.isArray(metricData)) setMetricasPresets(metricData);
        const nodeList = Array.isArray(nodosData) ? nodosData : [];
        // Reutilizar detalles cacheados si el usuario ya abrió algún nodo de esta categoría antes
        const hydratedList = nodeList.map(n => loadedNodeDetailsRef.current[`${n.id}_${language}`] || n);
        setNodos(hydratedList);

        if (catParam) {
          setCategoriaSeleccionada(catParam);
          const catList = Array.isArray(catData) ? catData : [];
          const targetParamNorm = catParam.toLowerCase().trim();
          const targetCat = catList.find(c =>
            (c.nombre && c.nombre.toLowerCase().trim() === targetParamNorm) ||
            (c.nombre_es && c.nombre_es.toLowerCase().trim() === targetParamNorm) ||
            (c.nombre_en && c.nombre_en.toLowerCase().trim() === targetParamNorm)
          );

          const filtered = hydratedList.filter(n => {
            if (!n.categoria) return false;
            const nCatNorm = n.categoria.toLowerCase().trim();
            if (nCatNorm === targetParamNorm) return true;
            if (targetCat) {
              const catNombre = (targetCat.nombre || '').toLowerCase().trim();
              const catEs = (targetCat.nombre_es || '').toLowerCase().trim();
              const catEn = (targetCat.nombre_en || '').toLowerCase().trim();
              return nCatNorm === catNombre || (catEs && nCatNorm === catEs) || (catEn && nCatNorm === catEn);
            }
            return false;
          });

          if (filtered.length > 0) {
            let targetNodeSummary = null;
            if (nodeParam) {
              const found = filtered.find(n => n.id.toString() === nodeParam.toString() || n.serial_number === nodeParam.toString());
              if (found) targetNodeSummary = found;
            }

            // Si no hay nodo específico en los parámetros pero existen nodos en la categoría, seleccionar el primero
            if (!targetNodeSummary) {
              targetNodeSummary = filtered[0];
            }

            if (targetNodeSummary) {
              // Cargar únicamente los detalles completos (métricas y plantillas) del nodo que se está abriendo
              const targetNode = await fetchNodeDetails(targetNodeSummary);
              if (isCancelled) return;

              const currentActiveSerial = (nodoSeleccionado || mapFocusedNode)?.serial_number;
              const isSameSerial = Boolean(targetNode.serial_number && currentActiveSerial === targetNode.serial_number);
              setNodoSeleccionado(prev => (prev?.id === targetNode.id && !prev?.is_summary ? prev : targetNode));
              const nodeSensors = Array.isArray(targetNode.lecturas)
                ? Array.from(new Set(targetNode.lecturas.filter(l => !isStringMetric(l, activePresets)).map(l => (l.sensor || l.sensor_nombre || (l.data_type ? l.data_type.toUpperCase() : null)).trim()).filter(Boolean)))
                : [];
              setSelectedSensorFilter(nodeSensors.length === 1 ? nodeSensors[0] : 'all');
              if (targetNode.lecturas && targetNode.lecturas.length > 0) {
                const nonStringLecturas = targetNode.lecturas.filter(l => !isStringMetric(l, activePresets));
                let activeLect = nonStringLecturas[0] || targetNode.lecturas[0];
                if (lecturaParam) {
                  const foundLect = targetNode.lecturas.find(l => getLecturaUniqueKey(l) === lecturaParam || (l.id && String(l.id) === lecturaParam) || l.data_type === lecturaParam);
                  if (foundLect && !isStringMetric(foundLect, activePresets)) activeLect = foundLect;
                }
                setLecturaSeleccionada(activeLect);
              }
              if (!targetNode.serial_number) {
                isFetchingBaseDataRef.current = false;
                setPageLoading(false);
              } else if (isSameSerial && fetchInitialHistoryRef.current) {
                fetchInitialHistoryRef.current(false);
              }
            } else {
              setNodoSeleccionado(null);
              setLecturaSeleccionada(null);
              isFetchingBaseDataRef.current = false;
              setPageLoading(false);
            }
          } else {
            setNodoSeleccionado(null);
            setLecturaSeleccionada(null);
            isFetchingBaseDataRef.current = false;
            setPageLoading(false);
          }
        } else {
          setCategoriaSeleccionada(null);
          setNodoSeleccionado(null);
          setLecturaSeleccionada(null);
          isFetchingBaseDataRef.current = false;
          setPageLoading(false);
        }
      })
      .catch(err => {
        if (isCancelled) return;
        console.error("Error loading categories and telemetry data:", err);
        isFetchingBaseDataRef.current = false;
        setPageLoading(false);
      });

    return () => {
      isCancelled = true;
    };
  }, [catParam, language, fetchNodeDetails]);

  // Sincronizar cambio de nodo en URL (ej. botones atrás/adelante del navegador) sin recargar categorías
  useEffect(() => {
    if (isFetchingBaseDataRef.current || !catParam || nodos.length === 0 || !nodeParam) return;
    if (nodoSeleccionado && !nodoSeleccionado.is_summary && (nodoSeleccionado.id.toString() === nodeParam.toString() || nodoSeleccionado.serial_number === nodeParam.toString())) {
      return;
    }
    const found = nodos.find(n => n.id.toString() === nodeParam.toString() || n.serial_number === nodeParam.toString());
    if (found) {
      let isCancelled = false;
      const prevSerial = activeTargetNode?.serial_number;
      setPageLoading(true);
      fetchNodeDetails(found).then((fullNode) => {
        if (isCancelled || !fullNode) return;
        setNodoSeleccionado(fullNode);
        setMapFocusedNode(fullNode);
        if (!fullNode.serial_number || (prevSerial && prevSerial === fullNode.serial_number)) {
          setPageLoading(false);
          if (fullNode.serial_number && fetchInitialHistoryRef.current) {
            fetchInitialHistoryRef.current(true);
          }
        }
      });
      return () => { isCancelled = true; };
    }
  }, [nodeParam, catParam, nodos, fetchNodeDetails]);

  // Sincronizar parámetro de lectura activa en URL sin recargar categorías ni activar pageLoading
  useEffect(() => {
    if (nodoSeleccionado && nodoSeleccionado.lecturas && lecturaParam) {
      const foundLect = nodoSeleccionado.lecturas.find(l => getLecturaUniqueKey(l) === lecturaParam || (l.id && String(l.id) === lecturaParam) || l.data_type === lecturaParam);
      if (foundLect) {
        setLecturaSeleccionada(foundLect);
        if (chartLayoutMode === 'single' && !isByUnitMode) {
          setActiveVariables({ [getLecturaUniqueKey(foundLect)]: true });
        }
      }
    }
  }, [lecturaParam, nodoSeleccionado, chartLayoutMode, isByUnitMode]);

  // Cargar lecturas reales registradas en la BD y escuchar eventos en tiempo real via WebSockets
  useEffect(() => {
    const serial = activeTargetNode?.serial_number;
    if (!serial) return;

    const processTelemetryPacket = (newData, source = 'ws') => {
      if (!newData) return;

      lastLivePacketTime.current = Date.now();
      setIsReceivingLive(true);

      let shortT = newData.shortTime;
      let fullT = newData.dateTime;

      if (!shortT && fullT) {
        shortT = fullT.includes(',') ? fullT.split(', ')[1] : fullT;
      } else if (shortT && !fullT) {
        fullT = `${new Date().toLocaleDateString('es-ES')}, ${shortT}`;
      } else if (!shortT && !fullT) {
        const d = new Date();
        const pad = (n) => String(n).padStart(2, '0');
        shortT = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        fullT = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}, ${shortT}`;
      }

      if (shortT) shortT = shortT.replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();
      if (fullT) fullT = fullT.replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();

      const isSavedInDB = Boolean(newData.is_saved === true || source === 'db');

      const parsedData = {
        ...newData,
        time: shortT,
        dateTime: fullT,
        isLive: true,
        isSaved: isSavedInDB
      };

      // 1. SIEMPRE actualizar el buffer en vivo en memoria (modo Reloj encendido) con la frecuencia exacta del listener WebSocket
      setLiveBuffer(prev => {
        const base = prev || [];
        const getPointSecondKey = (item) => {
          const ts = getNormalizedTimestamp(item);
          if (ts > 0) return Math.floor(ts / 1000);
          return item.time || item.shortTime || item.dateTime;
        };

        const targetKey = getPointSecondKey(parsedData);
        const existsIdx = base.findIndex(p => getPointSecondKey(p) === targetKey);

        let nextBuffer;
        if (existsIdx >= 0) {
          nextBuffer = [...base];
          nextBuffer[existsIdx] = {
            ...nextBuffer[existsIdx],
            ...parsedData,
            isLive: true,
            isSaved: Boolean(nextBuffer[existsIdx].isSaved || isSavedInDB)
          };
        } else {
          nextBuffer = [...base, { ...parsedData, isLive: true, isSaved: isSavedInDB }];
        }
        nextBuffer.sort((a, b) => getNormalizedTimestamp(a) - getNormalizedTimestamp(b));
        return nextBuffer.length > 60 ? nextBuffer.slice(-60) : nextBuffer;
      });

      // 2. Actualizar valores mas recientes guardados en BD (valoresUltimos) ÚNICAMENTE si el registro proviene o fue guardado en BD
      if (isSavedInDB) {
        setValoresUltimos(prev => {
          const updated = { ...prev };
          Object.keys(newData).forEach(k => {
            if (k !== 'time' && k !== 'dateTime' && k !== 'shortTime' && k !== 'id' && k !== 'node_id' && k !== 'serial_number' && k !== 'created_at' && k !== 'updated_at' && k !== 'timestamp' && k !== 'isLive' && k !== 'is_live' && k !== 'is_saved') {
              if (newData[k] !== null && newData[k] !== undefined) {
                updated[k] = {
                  valor: newData[k],
                  fecha: fullT,
                  _created_at: newData.created_at || null
                };
              }
            }
          });
          return updated;
        });
      }

      // Notificar re-render inmediato a los gráficos Recharts en vivo
      setLiveTrigger(prev => prev + 1);

      // 3. Actualizar el historial de Base de Datos estático únicamente cuando sea un registro guardado en BD
      if (isSavedInDB) {
        setHistory(prev => {
          if (prev.length > 0) {
            if (newData.id && prev.some(p => p.id === newData.id)) {
              return prev;
            }
            const last = prev[prev.length - 1];
            if (last.dateTime === fullT && last.time === shortT) {
              return prev;
            }
          }
          const updated = [...prev, { ...parsedData, isLive: false }];
          updated.sort((a, b) => getNormalizedTimestamp(a) - getNormalizedTimestamp(b));
          return updated.length > 100 ? updated.slice(-100) : updated;
        });
      }
    };

    // ── Escuchar canal WebSocket de Laravel Reverb en vivo
    let channel;
    try {
      const channelName = `telemetry.${serial}`;
      channel = echo.channel(channelName);
      const handlePayload = (e) => {
        const newData = e?.data || e?.lectura || e?.payload || e;
        if (newData) {
          processTelemetryPacket(newData, 'ws');
        }
      };
      channel.listen('.LecturaRecibida', handlePayload);
      channel.listen('LecturaRecibida', handlePayload);
    } catch (e) {
      console.warn("WebSocket channel error:", e);
    }

    return () => {
      if (channel && serial) {
        echo.leaveChannel(`telemetry.${serial}`);
      }
    };
  }, [activeTargetNode?.serial_number]);

  // Polling continuo en tiempo real cuando el modo en vivo (reloj) está activo
  useEffect(() => {
    if (!isAnyLiveActive || !activeTargetNode?.serial_number) return;

    const serial = activeTargetNode.serial_number;

    const fetchLiveRecent = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/lecturas/recientes?serial_number=${serial}&live=1&limit=15&_t=${Date.now()}`, { cache: 'no-store' });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data) && data.length > 0) {
          const now = Date.now();
          const freshData = data.filter(item => {
            const pktTime = getNormalizedTimestamp(item);
            return pktTime > 0 ? (now - pktTime <= 600000) : true; // Máximo 10 minutos
          });

          if (freshData.length === 0) {
            setLiveBuffer(prev => (prev && prev.some(p => p.isLive) ? [] : prev));
            setIsReceivingLive(false);
            return;
          }

          lastLivePacketTime.current = Date.now();
          setIsReceivingLive(true);

          const dataAsc = [...freshData].sort((a, b) => {
            return getNormalizedTimestamp(a) - getNormalizedTimestamp(b);
          });

          const points = dataAsc.map(item => {
            const shortT = extractHHMMSS(item.shortTime || item.time || item.dateTime || item.created_at, item.timestamp);
            let fullT = item.dateTime || item.created_at;
            if (!fullT) {
              const d = new Date();
              const pad = (n) => String(n).padStart(2, '0');
              fullT = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}, ${shortT}`;
            }
            const isSaved = Boolean(item.is_saved === true);
            return { ...item, time: shortT, dateTime: fullT, isLive: true, isSaved: isSaved };
          });

          setLiveBuffer(prev => {
            const baseMap = new Map();
            const getPointSecondKey = (item) => {
              const ts = getNormalizedTimestamp(item);
              if (ts > 0) return Math.floor(ts / 1000);
              return item.time || item.shortTime || item.dateTime || item.id;
            };

            (prev || []).forEach(p => {
              const k = getPointSecondKey(p);
              baseMap.set(k, p);
            });

            points.forEach(newP => {
              const k = getPointSecondKey(newP);
              baseMap.set(k, {
                ...(baseMap.get(k) || {}),
                ...newP,
                isLive: true,
                isSaved: newP.isSaved
              });
            });

            const merged = Array.from(baseMap.values()).sort((a, b) => {
              return getNormalizedTimestamp(a) - getNormalizedTimestamp(b);
            });

            return merged.slice(-20);
          });

          // Si alguno de los puntos fue guardado en BD (is_saved = true o tiene id), sincronizar history de inmediato sin esperar 1 minuto
          const savedPoints = points.filter(p => p.isSaved);
          if (savedPoints.length > 0) {
            setHistory(prev => {
              const base = prev || [];
              const baseMap = new Map();
              const getPointSecondKey = (item) => {
                const ts = getNormalizedTimestamp(item);
                if (ts > 0) return Math.floor(ts / 1000);
                return item.time || item.shortTime || item.dateTime || item.id;
              };
              base.forEach(p => baseMap.set(getPointSecondKey(p), p));
              let added = false;
              savedPoints.forEach(sp => {
                const k = getPointSecondKey(sp);
                if (!baseMap.has(k)) {
                  baseMap.set(k, { ...sp, isLive: false });
                  added = true;
                }
              });
              if (!added) return prev;
              const merged = Array.from(baseMap.values()).sort((a, b) => getNormalizedTimestamp(a) - getNormalizedTimestamp(b));
              return merged.length > 100 ? merged.slice(-100) : merged;
            });
          }

          if (points && points.length > 0) {
            const map = {};
            for (let i = points.length - 1; i >= 0; i--) {
              const item = points[i];
              if (!item || !item.isSaved) continue;
              Object.keys(item).forEach(k => {
                if (k !== 'time' && k !== 'dateTime' && k !== 'shortTime' && k !== 'id' && k !== 'node_id' && k !== 'serial_number' && k !== 'created_at' && k !== 'updated_at' && k !== 'timestamp' && k !== 'isLive' && k !== 'is_live' && k !== 'is_saved') {
                  if (item[k] !== null && item[k] !== undefined && !map[k]) {
                    map[k] = { valor: item[k], fecha: item.dateTime || item.created_at };
                  }
                }
              });
            }
            if (Object.keys(map).length > 0) {
              setValoresUltimos(prev => ({ ...prev, ...map }));
            }
            setLiveTrigger(prev => prev + 1);
          }
        } else if (Array.isArray(data) && data.length === 0) {
          // El buffer en caché del backend expiró por inactividad (más de 10 min sin lecturas)
          setLiveBuffer(prev => (prev && prev.some(p => p.isLive) ? [] : prev));
        }
      } catch (err) {
        console.error("Error fetching live recent readings:", err);
      }
    };

    fetchLiveRecent();
    const liveInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      // Respaldo de polling en vivo: si ha llegado un paquete WebSocket muy reciente (<6s), no saturar la red
      if (lastLivePacketTime.current > 0 && (Date.now() - lastLivePacketTime.current < 6000)) {
        return;
      }
      fetchLiveRecent();
    }, 8000); // Polling ligero al buffer en caché cada 8s para sincronización en vivo garantizada
    return () => clearInterval(liveInterval);
  }, [activeTargetNode?.serial_number, isAnyLiveActive]);

  const handleCategoryClick = (catName) => {
    if (categoriaSeleccionada === catName && !nodoSeleccionado) {
      setPageLoading(false);
      return;
    }
    isFetchingBaseDataRef.current = true;
    setPageLoading(true);
    setSearchParams({ categoria: catName });
    setCategoriaSeleccionada(catName);
    setNodoSeleccionado(null);
    setLecturaSeleccionada(null);
    setSelectedSensorFilter(null);
    setTabActiva('realtime');
    setModoMapa('categoria');
  };

  const handleNodeChange = async (nodeId) => {
    if (!nodeId) {
      activeNodeFetchIdRef.current += 1;
      setSelectedSensorFilter(null);
      setSearchParams({ categoria: categoriaSeleccionada });
      setNodoSeleccionado(null);
      setMapFocusedNode(null);
      setLecturaSeleccionada(null);
      setModoMapa('categoria');
      setPageLoading(false);
      return;
    }

    if (nodoSeleccionado && !nodoSeleccionado.is_summary && nodoSeleccionado.id.toString() === nodeId.toString()) {
      setPageLoading(false);
      return;
    }

    const nodeSummary = nodos.find(n => n.id.toString() === nodeId.toString());
    if (nodeSummary) {
      const reqId = ++activeNodeFetchIdRef.current;
      const prevSerial = activeTargetNode?.serial_number;
      setPageLoading(true);
      setShowInfoPanel(false);
      setIsLayoutTransitioning(false);
      if (layoutTransitionTimeoutRef.current) {
        clearTimeout(layoutTransitionTimeoutRef.current);
      }

      const nodeObj = await fetchNodeDetails(nodeSummary);
      if (activeNodeFetchIdRef.current !== reqId) return;

      const nodeSensors = Array.isArray(nodeObj.lecturas)
        ? Array.from(new Set(nodeObj.lecturas.filter(l => !isStringMetric(l, metricasPresets)).map(l => (l.sensor || l.sensor_nombre || (l.data_type ? l.data_type.toUpperCase() : null)).trim()).filter(Boolean)))
        : [];
      setSelectedSensorFilter(nodeSensors.length === 1 ? nodeSensors[0] : 'all');
      const validLecturas = (nodeObj.lecturas || []).filter(l => !isStringMetric(l, metricasPresets));
      const firstLectura = validLecturas.length > 0 ? validLecturas[0].data_type : (nodeObj.lecturas?.[0]?.data_type || '');
      setSearchParams({
        categoria: categoriaSeleccionada,
        nodo: nodeId,
        lectura: firstLectura
      });
      setNodoSeleccionado(nodeObj);
      setMapFocusedNode(nodeObj);
      setModoMapa('nodo');
      if (!nodeObj.serial_number || (prevSerial && prevSerial === nodeObj.serial_number)) {
        setPageLoading(false);
        if (nodeObj.serial_number && fetchInitialHistoryRef.current) {
          fetchInitialHistoryRef.current(true);
        }
      }
    } else {
      setPageLoading(false);
    }
  };

  const handleLecturaChange = (lecturaKey) => {
    if (nodoSeleccionado) {
      setSearchParams(prev => {
        const p = new URLSearchParams(prev);
        p.set('lectura', lecturaKey);
        return p;
      }, { replace: true });
    }
    const targetNode = nodoSeleccionado || mapFocusedNode;
    if (targetNode && targetNode.lecturas) {
      const found = targetNode.lecturas.find(l => getLecturaUniqueKey(l) === lecturaKey || (l.id && String(l.id) === lecturaKey) || l.data_type === lecturaKey);
      if (found) {
        setLecturaSeleccionada(found);
        setActiveVariables({ [getLecturaUniqueKey(found)]: true });
      }
    }
  };

  const handleReset = () => {
    setSearchParams({});
    setCategoriaSeleccionada(null);
    setNodoSeleccionado(null);
    setMapFocusedNode(null);
    setShowInfoPanel(false);
    setLecturaSeleccionada(null);
    setSelectedSensorFilter(null);
    setTabActiva('realtime');
    setModoMapa('categoria');
  };

  const handleOpenMapFromHeader = () => {
    if (nodosFiltrados.length === 0) return;
    if (!nodoSeleccionado || !showInlineMap) return;
    setShowNoNodeAlert(false);
    const mapEl = document.getElementById('inline-map-wrapper');
    if (mapEl) {
      mapEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  };

  const handleMapLocationNavigate = async (nodeSummary) => {
    if (!nodeSummary) return;
    const reqId = ++activeNodeFetchIdRef.current;
    if (window.leafletPublicMapInstance) {
      const nLat = parseFloat(nodeSummary.latitud || '-0.951389');
      const nLng = parseFloat(nodeSummary.longitud || '-80.702476');
      window.leafletPublicMapInstance.setView([nLat, nLng], 18);
    }
    const nodeObj = await fetchNodeDetails(nodeSummary);
    if (activeNodeFetchIdRef.current !== reqId) return;
    setNodoSeleccionado(nodeObj);
    setMapFocusedNode(nodeObj);
    setShowInfoPanel(true);
    if (nodeObj.lecturas && nodeObj.lecturas.length > 0 && !lecturaSeleccionada) {
      setLecturaSeleccionada(nodeObj.lecturas[0]);
    }
  };

  const handleBottomNodeListClick = async (nodeSummary) => {
    if (!nodeSummary) return;
    if (!nodoSeleccionado) {
      // Si se vuelve a presionar el mismo nodo ya marcado, se desmarca dejando el mapa en su posición actual
      if (mapFocusedNode?.id === nodeSummary.id) {
        activeNodeFetchIdRef.current++;
        setMapFocusedNode(null);
        setShowInfoPanel(false);
        setLecturaSeleccionada(null);
        setActiveVariables({});
        return;
      }
      const reqId = ++activeNodeFetchIdRef.current;
      // Marcar inmediatamente para que un segundo clic rápido (doble clic) lo desmarque al instante
      setMapFocusedNode(nodeSummary);
      setShowInfoPanel(false);
      if (window.leafletPublicMapInstance) {
        const nLat = parseFloat(nodeSummary.latitud || '-0.951389');
        const nLng = parseFloat(nodeSummary.longitud || '-80.702476');
        window.leafletPublicMapInstance.setView([nLat, nLng], 18);
      }
      const nodeObj = await fetchNodeDetails(nodeSummary);
      if (activeNodeFetchIdRef.current !== reqId) return;
      setMapFocusedNode(nodeObj);
      if (nodeObj.lecturas && nodeObj.lecturas.length > 0) {
        const firstNumeric = nodeObj.lecturas.find(l => !isStringMetric(l, metricasPresets)) || nodeObj.lecturas[0];
        setLecturaSeleccionada(firstNumeric);
        setChartLayoutMode('multiple');
        const newActives = {};
        nodeObj.lecturas.forEach(l => { newActives[l.data_type] = true; });
        setActiveVariables(newActives);
      } else {
        setLecturaSeleccionada(null);
        setActiveVariables({});
      }
    } else {
      handleMapLocationNavigate(nodeSummary);
    }
  };

  const handleCategoryMapNodeSwitch = async (nodeId) => {
    const nodeSummary = nodos.find(n => n.id.toString() === nodeId.toString());
    if (nodeSummary) {
      const reqId = ++activeNodeFetchIdRef.current;
      const prevSerial = activeTargetNode?.serial_number;
      setPageLoading(true);
      setShowInfoPanel(false);
      setIsLayoutTransitioning(false);
      if (layoutTransitionTimeoutRef.current) {
        clearTimeout(layoutTransitionTimeoutRef.current);
      }
      const nodeObj = await fetchNodeDetails(nodeSummary);
      if (activeNodeFetchIdRef.current !== reqId) return;
      setNodoSeleccionado(nodeObj);
      setMapFocusedNode(nodeObj);
      setChartLayoutMode('multiple');
      if (nodeObj.lecturas && nodeObj.lecturas.length > 0) {
        const newActives = {};
        nodeObj.lecturas.forEach(l => { newActives[getLecturaUniqueKey(l)] = true; });
        setActiveVariables(newActives);
        setLecturaSeleccionada(nodeObj.lecturas[0]);
      }
      if (!nodeObj.serial_number || (prevSerial && prevSerial === nodeObj.serial_number)) {
        setPageLoading(false);
        if (nodeObj.serial_number && fetchInitialHistoryRef.current) {
          fetchInitialHistoryRef.current(true);
        }
      }
    }
  };

  const handleOpenDescargaModal = (specificDataType = null) => {
    if (!nodoSeleccionado) return;
    if (specificDataType && typeof specificDataType === 'string') {
      setDescargaSelectedVariables({ [specificDataType]: true });
    } else {
      setDescargaSelectedVariables(null);
    }
    setShowModalDescarga(true);
  };

  const getModalInitialSensor = () => {
    if (chartLayoutMode === 'single') {
      if (descargaSelectedVariables) {
        const dKey = Object.keys(descargaSelectedVariables)[0];
        const found = nodoSeleccionado?.lecturas?.find(l => getLecturaUniqueKey(l) === dKey || l.data_type === dKey || (l.id && String(l.id) === dKey));
        if (found) return getSensorName(found) || 'all';
      }
      const sName = lecturaSeleccionada ? getSensorName(lecturaSeleccionada) : null;
      if (sName) return sName;
      if (selectedSensorFilter && selectedSensorFilter !== 'all') return selectedSensorFilter;
      return 'all';
    } else {
      if (descargaSelectedVariables) {
        const dKey = Object.keys(descargaSelectedVariables)[0];
        const found = nodoSeleccionado?.lecturas?.find(l => getLecturaUniqueKey(l) === dKey || l.data_type === dKey || (l.id && String(l.id) === dKey));
        if (found) return getSensorName(found) || 'all';
      }
      if (selectedMultiSensorFilter && selectedMultiSensorFilter !== 'all') {
        return selectedMultiSensorFilter;
      }
      return 'all';
    }
  };

  const getModalInitialVariables = () => {
    if (descargaSelectedVariables) {
      return descargaSelectedVariables;
    }
    if (chartLayoutMode === 'single') {
      if (isByUnitMode) {
        return activeVariables;
      } else {
        const curKey = lecturaSeleccionada ? getLecturaUniqueKey(lecturaSeleccionada) : (nodoSeleccionado?.lecturas && nodoSeleccionado.lecturas.length > 0 ? getLecturaUniqueKey(nodoSeleccionado.lecturas[0]) : null);
        return curKey ? { [curKey]: true } : activeVariables;
      }
    } else {
      // Modo varias métricas (multiple): Si se tiene un sensor filtrado en la barra superior, premarcar solo sus métricas
      if (selectedMultiSensorFilter && selectedMultiSensorFilter !== 'all' && nodoSeleccionado?.lecturas) {
        const sensorActives = {};
        nodoSeleccionado.lecturas
          .filter(l => getSensorName(l) === selectedMultiSensorFilter && !isStringMetric(l, metricasPresets))
          .forEach(l => {
            sensorActives[getLecturaUniqueKey(l)] = true;
          });
        return sensorActives;
      }
      return activeVariables;
    }
  };

  const getFechaForLectura = (itemOrDataType, isLiveActiveOverride = null) => {
    if (!itemOrDataType) return null;
    const candidateKeys = getCandidateKeysForLectura(itemOrDataType);
    const mainDataType = typeof itemOrDataType === 'string'
      ? itemOrDataType
      : (itemOrDataType.data_type || itemOrDataType.clave_mqtt || itemOrDataType.tipo || '');

    let isLiveActive = false;
    if (isLiveActiveOverride !== null && isLiveActiveOverride !== undefined) {
      isLiveActive = Boolean(isLiveActiveOverride);
    } else {
      isLiveActive = getCardLiveMode(itemOrDataType, mainDataType);
    }

    const isSignalAlive = lastLivePacketTime.current > 0
      ? (Date.now() - lastLivePacketTime.current < 600000)
      : true;

    // 0. Si el modo En Vivo está activo para esta métrica (o global) y la señal no ha vencido (<10 min), buscar fecha en el buffer en vivo
    if (isLiveActive && isSignalAlive && liveBuffer && liveBuffer.length > 0) {
      for (let i = liveBuffer.length - 1; i >= 0; i--) {
        const packet = liveBuffer[i];
        if (packet && candidateKeys.some(ck => packet[ck] !== undefined && packet[ck] !== null)) {
          if (packet.dateTime || packet.created_at || packet.timestamp) {
            return packet.dateTime || packet.created_at || packet.timestamp;
          }
        }
      }
    }

    // 1. Fecha en valoresUltimos (Base de Datos)
    for (const ck of candidateKeys) {
      if (valoresUltimos && valoresUltimos[ck]?.fecha) return valoresUltimos[ck].fecha;
    }

    // 2. Fecha en historial de BD reciente (del más reciente al más antiguo)
    if (history && history.length > 0) {
      for (let i = history.length - 1; i >= 0; i--) {
        const hPoint = history[i];
        if (hPoint && candidateKeys.some(ck => hPoint[ck] !== undefined && hPoint[ck] !== null)) {
          return hPoint.dateTime || hPoint.created_at;
        }
      }
    }

    // 3. Fecha en la propia configuración de la lectura del nodo
    if (typeof itemOrDataType === 'object' && itemOrDataType.fecha) {
      return itemOrDataType.fecha;
    }

    return null;
  };

  // Obtener valor live preferentemente de BD o historial en tiempo real (respetando sensor y subtopic)
  // Retorna '--' si el nodo nunca ha enviado datos (sin valores en BD ni en tiempo real)
  const generarValorLive = (itemOrDataType, isLiveActiveOverride = null) => {
    if (!itemOrDataType) return '--';

    const candidateKeys = getCandidateKeysForLectura(itemOrDataType);
    const mainDataType = typeof itemOrDataType === 'string'
      ? itemOrDataType
      : (itemOrDataType.data_type || itemOrDataType.clave_mqtt || itemOrDataType.tipo || '');

    let isLiveActive = false;
    if (isLiveActiveOverride !== null && isLiveActiveOverride !== undefined) {
      isLiveActive = Boolean(isLiveActiveOverride);
    } else {
      isLiveActive = getCardLiveMode(itemOrDataType, mainDataType);
    }

    const isSignalAlive = lastLivePacketTime.current > 0
      ? (Date.now() - lastLivePacketTime.current < 600000)
      : true;

    // 0. Si el modo En Vivo está activo para esta métrica (o global) y la señal no ha vencido (<10 min), buscar en los paquetes del buffer en vivo (del más reciente al más antiguo)
    if (isLiveActive && isSignalAlive && liveBuffer && liveBuffer.length > 0) {
      for (let i = liveBuffer.length - 1; i >= 0; i--) {
        const livePacket = liveBuffer[i];
        if (livePacket) {
          for (const ck of candidateKeys) {
            if (livePacket[ck] !== undefined && livePacket[ck] !== null) {
              const v = livePacket[ck];
              return typeof v === 'number' ? v.toString() : String(v);
            }
          }
        }
      }
    }

    // 1. Coincidencia en valoresUltimos (Base de Datos)
    if (valoresUltimos && Object.keys(valoresUltimos).length > 0) {
      for (const ck of candidateKeys) {
        if (valoresUltimos[ck] !== undefined && valoresUltimos[ck] !== null && valoresUltimos[ck].valor !== undefined && valoresUltimos[ck].valor !== null) {
          const v = valoresUltimos[ck].valor;
          return typeof v === 'number' ? v.toString() : String(v);
        }
      }
    }

    // 2. Coincidencia en historial reciente de BD (del más reciente al más antiguo)
    if (history && history.length > 0) {
      for (let i = history.length - 1; i >= 0; i--) {
        const hPoint = history[i];
        if (hPoint) {
          for (const ck of candidateKeys) {
            if (hPoint[ck] !== undefined && hPoint[ck] !== null) {
              const v = hPoint[ck];
              return typeof v === 'number' ? v.toString() : String(v);
            }
          }
        }
      }
    }

    // 3. Si el objeto itemOrDataType tiene su propio valor específico en sus lecturas configuradas (l.valor), usarlo
    if (typeof itemOrDataType === 'object' && itemOrDataType.valor !== undefined && itemOrDataType.valor !== null && itemOrDataType.valor !== '') {
      const v = itemOrDataType.valor;
      return typeof v === 'number' ? v.toString() : String(v);
    }

    // 4. Si el nodo tiene un valor registrado en sus lecturas configuradas, buscar coincidencia estricta por sensor o subtopic
    const activeTarget = nodoSeleccionado || mapFocusedNode;
    if (activeTarget && Array.isArray(activeTarget.lecturas)) {
      const targetSensorId = typeof itemOrDataType === 'object' ? itemOrDataType.sensor_id : null;
      const targetSubtopic = typeof itemOrDataType === 'object' ? (itemOrDataType.subtopic || '').trim().replace(/^\/+|\/+$/g, '') : null;
      const targetNsmId = typeof itemOrDataType === 'object' ? (itemOrDataType.id || itemOrDataType.nsm_id) : null;

      const lFound = activeTarget.lecturas.find(l => {
        if (targetNsmId && (l.id || l.nsm_id) && String(l.id || l.nsm_id) === String(targetNsmId)) return true;
        if (targetSensorId && l.sensor_id && String(l.sensor_id) !== String(targetSensorId)) return false;
        if (targetSubtopic && l.subtopic && String(l.subtopic).trim().replace(/^\/+|\/+$/g, '') !== targetSubtopic) return false;
        const lNorm = (l.data_type || l.tipo || '').toLowerCase().replace(/[^a-z0-9]/g, '');
        const targetNorm = mainDataType.toLowerCase().replace(/[^a-z0-9]/g, '');
        return lNorm === targetNorm;
      });

      if (lFound && lFound.valor !== undefined && lFound.valor !== null && lFound.valor !== '') {
        const v = lFound.valor;
        return typeof v === 'number' ? v.toString() : String(v);
      }
    }

    // Sin datos disponibles — nodo creado pero que nunca ha enviado lecturas
    return '--';
  };

  // Formatear estados y percentiles de barra para gauges del mapa público con escala estandarizada Bajo / Óptimo / Alto
  const getVariableIndexStatus = (variable, valueRaw) => {
    if (!variable) return null;

    const isEn = language === 'en';
    const varTitle = isEn
      ? (variable.tipo_en || variable.nombre_en || variable.tipo || variable.nombre || 'Variable')
      : (variable.tipo_es || variable.tipo || variable.nombre || 'Variable');

    // Sin datos — nodo nuevo sin lecturas registradas
    if (valueRaw === '--' || valueRaw === undefined || valueRaw === null || valueRaw === '') {
      return {
        title: varTitle,
        value: '--',
        label: isEn ? 'NO DATA' : 'SIN DATOS',
        color: '#94a3b8',
        percent: 0,
        type: 'custom_range',
        range: isEn ? ['Low', 'Optimal', 'High'] : ['Bajo', 'Óptimo', 'Alto'],
        isOutOfRange: false,
        outWarningMsg: null,
        noData: true
      };
    }

    const { valStr: convertedValStr, unitStr: convertedUnitStr } = resolveConvertedValueAndUnit(valueRaw, variable, selectedUnitMap, metricasPresets);
    const val = parseFloat(convertedValStr);
    if (isNaN(val)) return null;

    // Unidad configurada originalmente para los umbrales esperados
    const baseThresholdUnit = (variable.unidad || variable.unit || '').trim() || '°C';

    // Extraer mínimo y máximo configurados en la métrica (si existen)
    let minExpRaw = (variable.minExpected !== undefined && variable.minExpected !== null && variable.minExpected !== '')
      ? parseFloat(variable.minExpected)
      : (variable.min_expected !== undefined && variable.min_expected !== null && variable.min_expected !== '')
        ? parseFloat(variable.min_expected)
        : null;

    let maxExpRaw = (variable.maxExpected !== undefined && variable.maxExpected !== null && variable.maxExpected !== '')
      ? parseFloat(variable.maxExpected)
      : (variable.max_expected !== undefined && variable.max_expected !== null && variable.max_expected !== '')
        ? parseFloat(variable.max_expected)
        : null;

    // Fallbacks si la métrica no tiene min/max definidos manualmente en la BD
    if (minExpRaw === null || isNaN(minExpRaw)) {
      const key = (variable.data_type || variable.claveMqtt || variable.tipo || '').toLowerCase();
      if (key.includes('temp')) minExpRaw = 10;
      else if (key.includes('hum') || key.includes('soil')) minExpRaw = 20;
      else if (key.includes('aqi')) minExpRaw = 0;
      else if (key.includes('co2')) minExpRaw = 400;
      else if (key.includes('pres')) minExpRaw = 950;
      else minExpRaw = 0;
    }

    if (maxExpRaw === null || isNaN(maxExpRaw)) {
      const key = (variable.data_type || variable.claveMqtt || variable.tipo || '').toLowerCase();
      if (key.includes('temp')) maxExpRaw = 35;
      else if (key.includes('hum') || key.includes('soil')) maxExpRaw = 80;
      else if (key.includes('aqi')) maxExpRaw = 150;
      else if (key.includes('co2')) maxExpRaw = 1000;
      else if (key.includes('pres')) maxExpRaw = 1050;
      else maxExpRaw = 100;
    }

    // Evaluar el estado (Bajo / Óptimo / Alto) SIEMPRE en la unidad base configurada en el nodo (sin importar la unidad de pantalla)
    const valInNodeUnitRes = resolveConvertedValueAndUnit(valueRaw, variable, null, metricasPresets);
    const valInNodeUnit = parseFloat(valInNodeUnitRes.valStr);
    if (isNaN(valInNodeUnit)) return null;

    let label = isEn ? 'Optimal' : 'Óptimo';
    let color = '#10b981'; // Verde para dentro del rango
    let percent = 50;
    let isOutOfRange = false;
    let outWarningMsg = null;

    if (minExpRaw !== null && !isNaN(minExpRaw) && valInNodeUnit < minExpRaw) {
      label = isEn ? 'Low' : 'Bajo';
      color = '#3b82f6'; // Azul en el filo izquierdo (Bajo)
      percent = 2;
      isOutOfRange = true;
      outWarningMsg = isEn
        ? "Value is lower than minimum"
        : "El valor es más bajo del mínimo";
    } else if (maxExpRaw !== null && !isNaN(maxExpRaw) && valInNodeUnit > maxExpRaw) {
      label = isEn ? 'High' : 'Alto';
      color = '#ef4444'; // Rojo en el filo derecho (Alto)
      percent = 98;
      isOutOfRange = true;
      outWarningMsg = isEn
        ? "Value is higher than maximum"
        : "El valor es más alto del máximo";
    } else {
      label = isEn ? 'Optimal' : 'Óptimo';
      color = '#10b981';
      if (maxExpRaw !== null && minExpRaw !== null && maxExpRaw > minExpRaw) {
        const ratio = (valInNodeUnit - minExpRaw) / (maxExpRaw - minExpRaw);
        percent = 15 + ratio * 70; // Movimiento proporcional entre 15% y 85% en la zona central
      } else {
        percent = 50;
      }
    }

    const { valStr: displayVal, unitStr: displayUnit } = resolveConvertedValueAndUnit(valueRaw, variable, selectedUnitMap, metricasPresets);

    return {
      title: varTitle,
      value: `${displayVal} ${displayUnit}`.trim(),
      label,
      color,
      percent: Math.min(Math.max(percent, 2), 98),
      type: 'custom_range',
      range: isEn ? ['Low', 'Optimal', 'High'] : ['Bajo', 'Óptimo', 'Alto'],
      isOutOfRange,
      outWarningMsg
    };
  };

  // Buscar la categoría activa en el listado de categorías (soporta coincidencia en español e inglés)
  const targetCategoryObj = useMemo(() => {
    if (!categoriaSeleccionada) return null;
    const targetNorm = categoriaSeleccionada.toLowerCase().trim();
    return categorias.find(c =>
      (c.nombre && c.nombre.toLowerCase().trim() === targetNorm) ||
      (c.nombre_es && c.nombre_es.toLowerCase().trim() === targetNorm) ||
      (c.nombre_en && c.nombre_en.toLowerCase().trim() === targetNorm)
    );
  }, [categorias, categoriaSeleccionada]);

  // Nombre de categoría a mostrar según el idioma seleccionado
  const displayCategoryName = useMemo(() => {
    if (!targetCategoryObj) return categoriaSeleccionada || '';
    if (isEn) {
      return targetCategoryObj.nombre_en || targetCategoryObj.nombre_es || targetCategoryObj.nombre || categoriaSeleccionada;
    }
    return targetCategoryObj.nombre_es || targetCategoryObj.nombre || targetCategoryObj.nombre_en || categoriaSeleccionada;
  }, [targetCategoryObj, isEn, categoriaSeleccionada]);

  // Función auxiliar para renderizar la tarjeta flotante de información de datos del nodo en el mapa (Modo Embebido o Pantalla Completa)
  const renderMapNodeInfoPanel = (isFullscreenMode = false) => {
    const activeNode = nodoSeleccionado || mapFocusedNode;
    if (!activeNode || !showInfoPanel) return null;

    return (
      <div
        className="node-fullscreen-card"
        ref={(el) => {
          if (el && window.L && window.L.DomEvent) {
            window.L.DomEvent.disableScrollPropagation(el);
            window.L.DomEvent.disableClickPropagation(el);
          }
        }}
        onWheel={(e) => e.stopPropagation()}
        onTouchStart={(e) => e.stopPropagation()}
        onTouchMove={(e) => e.stopPropagation()}
        onMouseDown={(e) => e.stopPropagation()}
        onPointerDown={(e) => e.stopPropagation()}
        style={!isFullscreenMode ? {
          position: 'absolute',
          top: '12px',
          right: '12px',
          bottom: '12px',
          zIndex: 1100,
          maxWidth: '340px',
          width: 'calc(100% - 24px)',
          maxHeight: 'calc(100% - 24px)',
          backgroundColor: 'rgba(15, 23, 42, 0.94)',
          backdropFilter: 'blur(16px)',
          borderRadius: '16px',
          padding: '1rem',
          boxShadow: '0 12px 32px rgba(0, 0, 0, 0.45)',
          display: 'flex',
          flexDirection: 'column',
          overflow: 'hidden'
        } : {
          bottom: '24px',
          zIndex: 1100
        }}
      >
        {/* Header con botón X que cierra sólo el panel */}
        <div className="node-fullscreen-header" style={{ paddingBottom: isFullscreenMode ? '1rem' : '0.65rem' }}>
          <div className="node-fullscreen-header-main" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <span className="node-fullscreen-info-label">{language === 'en' ? 'INFORMATION' : 'INFORMACIÓN'}</span>
            <button
              type="button"
              className="node-fullscreen-close-btn"
              onClick={(e) => {
                e.stopPropagation();
                setShowInfoPanel(false);
              }}
              title={language === 'en' ? 'Close panel' : 'Cerrar panel'}
              style={{
                background: 'rgba(255, 255, 255, 0.1)',
                border: 'none',
                color: '#ffffff',
                borderRadius: '50%',
                width: '26px',
                height: '26px',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                cursor: 'pointer'
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                <line x1="18" y1="6" x2="6" y2="18" />
                <line x1="6" y1="6" x2="18" y2="18" />
              </svg>
            </button>
          </div>

          <h3 className="node-fullscreen-node-name" style={{ fontSize: isFullscreenMode ? '1.35rem' : '1.1rem', margin: '0 0 0.25rem 0' }}>
            {activeNode.nombre}
          </h3>

          <p className="node-fullscreen-address" style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '0.8rem' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" width="14" height="14" style={{ flexShrink: 0 }}>
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>{mapUbicacionNombre}</span>
          </p>
        </div>

        {/* Indicador Dinámico / Gauge (Sólo se muestra en modo Pantalla Completa) */}
        {isFullscreenMode && (() => {
          if (!lecturaSeleccionada || isStringMetric(lecturaSeleccionada, metricasPresets)) return null;
          const isCardLive = getCardLiveMode(lecturaSeleccionada, lecturaSeleccionada.data_type);
          const valStr = generarValorLive(lecturaSeleccionada, isCardLive);
          const status = getVariableIndexStatus(lecturaSeleccionada, valStr);
          if (!status) return null;
          return (
            <div className="node-fullscreen-gauge-section">
              <span className="node-fullscreen-section-label">
                {status.title}
              </span>

              <div className="node-fullscreen-index-box">
                <span className="node-fullscreen-index-value" style={{ color: status.color }}>
                  {status.value}
                </span>
                <span
                  className="node-fullscreen-index-badge"
                  style={{
                    backgroundColor: status.color,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '4px',
                    cursor: status.outWarningMsg ? 'help' : 'default'
                  }}
                  title={status.outWarningMsg || ''}
                >
                  {status.label}
                  {status.isOutOfRange && (
                    <svg viewBox="0 0 24 24" fill="currentColor" width="13" height="13">
                      <path d="M12 2L1 21h22L12 2zm0 3.99L20.53 19H3.47L12 5.99zM11 10h2v4h-2zm0 5h2v2h-2z" />
                    </svg>
                  )}
                </span>
              </div>

              <div className="node-fullscreen-gauge-bar-wrapper">
                <div className="node-fullscreen-gauge-bar" style={{
                  background: status.type === 'air'
                    ? 'linear-gradient(to right, #10b981, #eab308, #f97316, #ef4444, #a855f7, #7f1d1d)'
                    : status.type === 'soil'
                      ? 'linear-gradient(to right, #f97316, #eab308, #10b981, #2563eb)'
                      : status.type === 'custom_range'
                        ? 'linear-gradient(to right, #3b82f6, #10b981, #ef4444)'
                        : 'linear-gradient(to right, #3b82f6, #60a5fa, #10b981, #f59e0b, #ef4444)'
                }}></div>
                <div className="node-fullscreen-gauge-indicator" style={{ left: `${status.percent}%` }}></div>
              </div>

              <div className="node-fullscreen-gauge-labels">
                {status.range.map((r, idx) => (
                  <span key={idx} className={status.label === r ? 'active' : ''}>{r}</span>
                ))}
              </div>
            </div>
          );
        })()}

        {/* Lista de Lecturas del Dispositivo con scroll vertical */}
        <div className="node-fullscreen-readings-section" style={{ overflow: 'hidden', display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          <span className="node-fullscreen-section-label" style={{ fontSize: '0.68rem', marginTop: isFullscreenMode ? '0.75rem' : '0.5rem' }}>
            {language === 'en' ? 'DEVICE READINGS' : 'LECTURAS DEL DISPOSITIVO'}
          </span>

          <div
            className="node-fullscreen-readings-list"
            style={{
              flex: 1,
              minHeight: 0,
              maxHeight: isFullscreenMode ? 'calc(100vh - 360px)' : '100%',
              overflowY: 'auto',
              paddingRight: '4px',
              display: 'flex',
              flexDirection: 'column',
              gap: '6px'
            }}
          >
            {(() => {
              if (!activeNode.lecturas || activeNode.lecturas.length === 0) return null;

              // Excluir métricas de tipo string/dummy (ej. Pronóstico Local) del menú del mapa
              const numericLecturas = activeNode.lecturas.filter(l => !isStringMetric(l, metricasPresets));
              if (numericLecturas.length === 0) return null;

              const filteredLecturas = (selectedSensorFilter && selectedSensorFilter !== 'all')
                ? numericLecturas.filter(l => getSensorName(l) === selectedSensorFilter)
                : numericLecturas;

              const displayList = (filteredLecturas.length > 0) ? filteredLecturas : numericLecturas;

              return displayList.map((l, idx) => {
                const sName = getSensorName(l);
                const isCardLive = getCardLiveMode(l, l.data_type);
                const valStr = generarValorLive(l, isCardLive);
                const isTemp = l.data_type.toLowerCase().includes('temp');
                const isHum = l.data_type.toLowerCase().includes('hum') || l.data_type.toLowerCase().includes('soil');
                const isAqi = l.data_type.toLowerCase().includes('aqi') || l.data_type.toLowerCase().includes('co2') || l.data_type.toLowerCase().includes('pm');
                const isSelected = (l.id && lecturaSeleccionada?.id)
                  ? (lecturaSeleccionada.id === l.id)
                  : (lecturaSeleccionada?.data_type === l.data_type && (lecturaSeleccionada?.subtopic || '') === (l.subtopic || ''));

                const baseThresholdUnit = (l.unidad || l.unit || '').trim() || '°C';

                const minExpRaw = (l.minExpected !== undefined && l.minExpected !== null && l.minExpected !== '')
                  ? parseFloat(l.minExpected)
                  : (l.min_expected !== undefined && l.min_expected !== null && l.min_expected !== '')
                    ? parseFloat(l.min_expected)
                    : null;

                const maxExpRaw = (l.maxExpected !== undefined && l.maxExpected !== null && l.maxExpected !== '')
                  ? parseFloat(l.maxExpected)
                  : (l.max_expected !== undefined && l.max_expected !== null && l.max_expected !== '')
                    ? parseFloat(l.max_expected)
                    : null;

                const { valStr: convertedValStr, unitStr: convertedUnitStr } = resolveConvertedValueAndUnit(valStr, l, selectedUnitMap, metricasPresets);
                const numVal = parseFloat(convertedValStr);

                const minExpRes = (minExpRaw !== null && !isNaN(minExpRaw)) ? resolveConvertedValueAndUnit(minExpRaw, l, selectedUnitMap, metricasPresets, true) : null;
                const maxExpRes = (maxExpRaw !== null && !isNaN(maxExpRaw)) ? resolveConvertedValueAndUnit(maxExpRaw, l, selectedUnitMap, metricasPresets, true) : null;

                const minExp = (minExpRes && minExpRes.valStr !== '--' && !isNaN(parseFloat(minExpRes.valStr))) ? parseFloat(minExpRes.valStr) : null;
                const maxExp = (maxExpRes && maxExpRes.valStr !== '--' && !isNaN(parseFloat(maxExpRes.valStr))) ? parseFloat(maxExpRes.valStr) : null;

                const minExpDisp = minExp !== null ? formatDecimalValue(minExp) : null;
                const maxExpDisp = maxExp !== null ? formatDecimalValue(maxExp) : null;

                let outWarningMsg = null;
                let outWarningColor = null;

                if (convertedValStr !== '--' && !isNaN(numVal)) {
                  if (minExp !== null && !isNaN(minExp) && numVal < minExp) {
                    outWarningMsg = isEn
                      ? "Value is lower than minimum"
                      : "El valor es más bajo del mínimo";
                    outWarningColor = '#3b82f6';
                  } else if (maxExp !== null && !isNaN(maxExp) && numVal > maxExp) {
                    outWarningMsg = isEn
                      ? "Value is higher than maximum"
                      : "El valor es más alto del máximo";
                    outWarningColor = '#ef4444';
                  }
                }

                return (
                  <div
                    className={`node-fullscreen-reading-item ${isSelected ? 'active' : ''}`}
                    key={idx}
                    onClick={() => handleLecturaChange(l.data_type)}
                    title={(l.description || l.descripcion) || undefined}
                    style={{ cursor: 'pointer', padding: isFullscreenMode ? '.75rem 1rem' : '.55rem .75rem' }}
                  >
                    <div className="node-fullscreen-reading-info">
                      <span className="node-fullscreen-reading-icon">
                        {isTemp ? (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                            <path d="M14 14.76V3.5a2.5 2.5 0 0 0-5 0v11.26a4.5 4.5 0 1 0 5 0z" />
                          </svg>
                        ) : isHum ? (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                            <path d="M12 2.69l5.66 5.66a8 8 0 1 1-11.31 0z" />
                          </svg>
                        ) : isAqi ? (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                            <path d="M9.59 4.59A2 2 0 1 1 11 8H2m10.59 11.41A2 2 0 1 0 14 16H2m15.59-4.59A2 2 0 1 1 19 12H2" />
                          </svg>
                        ) : (
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                            <rect x="2" y="2" width="20" height="8" rx="2" ry="2" />
                            <rect x="2" y="14" width="20" height="8" rx="2" ry="2" />
                            <line x1="6" y1="6" x2="6.01" y2="6" />
                            <line x1="6" y1="18" x2="6.01" y2="18" />
                          </svg>
                        )}
                      </span>
                      <div style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                        <span className="node-fullscreen-reading-name" style={{ fontSize: isFullscreenMode ? '.825rem' : '.78rem' }}>
                          {isEn ? (l.tipo_en || l.nombre_en || l.tipo) : (l.tipo_es || l.tipo)}
                        </span>
                        {sName && (
                          <span style={{ fontSize: '0.66rem', color: '#94a3b8', opacity: 0.85, fontWeight: 500, lineHeight: 1.1 }}>
                            {sName}
                          </span>
                        )}
                      </div>
                    </div>
                    <span className="node-fullscreen-reading-value font-mono" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: isFullscreenMode ? '.95rem' : '.85rem' }}>
                      {(() => {
                        const { valStr: convertedValStr, unitStr: convertedUnitStr } = resolveConvertedValueAndUnit(valStr, l, selectedUnitMap, metricasPresets);
                        return (
                          <>
                            {convertedValStr}
                            {convertedValStr !== '--' && convertedUnitStr && (
                              <span style={{ color: '#ffffff', fontWeight: 700, marginLeft: '2px' }}>
                                {convertedUnitStr}
                              </span>
                            )}
                          </>
                        );
                      })()}
                      {outWarningMsg && (
                        <span
                          title={outWarningMsg}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            color: outWarningColor,
                            cursor: 'help',
                            marginLeft: '4px'
                          }}
                        >
                          <svg viewBox="0 0 24 24" fill="currentColor" width="15" height="15">
                            <path d="M12 2L1 21h22L12 2zm0 3.99L20.53 19H3.47L12 5.99zM11 10h2v4h-2zm0 5h2v2h-2z" />
                          </svg>
                        </span>
                      )}
                    </span>
                  </div>
                );
              });
            })()}
          </div>
        </div>
      </div>
    );
  };

  // Sincronizar la categoría activa y la URL al cambiar de idioma
  useEffect(() => {
    if (categoriaSeleccionada && targetCategoryObj) {
      const canonicalName = isEn
        ? (targetCategoryObj.nombre_en || targetCategoryObj.nombre_es || targetCategoryObj.nombre)
        : (targetCategoryObj.nombre_es || targetCategoryObj.nombre || targetCategoryObj.nombre_en);

      if (canonicalName && canonicalName !== categoriaSeleccionada) {
        setCategoriaSeleccionada(canonicalName);
        setSearchParams(prev => {
          const p = new URLSearchParams(prev);
          p.set('categoria', canonicalName);
          return p;
        }, { replace: true });
      }
    }
  }, [language, isEn, targetCategoryObj, categoriaSeleccionada, setSearchParams]);

  // Filtrar los nodos pertenecientes a la categoría activa (coincidencia por nombre español, inglés o nombre localizado)
  const nodosFiltrados = useMemo(() => {
    if (!categoriaSeleccionada) return [];
    const targetNorm = categoriaSeleccionada.toLowerCase().trim();

    return nodos.filter(nodo => {
      if (!nodo.categoria) return false;
      const nodeCatNorm = nodo.categoria.toLowerCase().trim();

      if (nodeCatNorm === targetNorm) return true;

      if (targetCategoryObj) {
        const catNombre = (targetCategoryObj.nombre || '').toLowerCase().trim();
        const catEs = (targetCategoryObj.nombre_es || '').toLowerCase().trim();
        const catEn = (targetCategoryObj.nombre_en || '').toLowerCase().trim();

        return (
          nodeCatNorm === catNombre ||
          (catEs && nodeCatNorm === catEs) ||
          (catEn && nodeCatNorm === catEn)
        );
      }

      return false;
    });
  }, [nodos, categoriaSeleccionada, targetCategoryObj]);



  // Obtener todas las ubicaciones únicas de los nodos en esta categoría para la barra inferior del mapa
  const ubicacionesDeCategoria = [];
  const nombresVistos = new Set();
  nodosFiltrados.forEach(n => {
    const uNombre = n.ubicacion_nombre || 'Campus Uleam Manta';
    if (!nombresVistos.has(uNombre)) {
      nombresVistos.add(uNombre);
      ubicacionesDeCategoria.push({
        nombre: uNombre,
        latitud: n.latitud || '-0.951389',
        longitud: n.longitud || '-80.702476',
        node: n
      });
    }
  });

  // Determinar qué coordenadas de latitud/longitud cargar en el mapa según el nodo enfocado o seleccionado
  const mapLatitud = activeTargetNode?.latitud || (ubicacionesDeCategoria[0]?.latitud ?? '-0.951389');
  const mapLongitud = activeTargetNode?.longitud || (ubicacionesDeCategoria[0]?.longitud ?? '-80.702476');
  const mapUbicacionNombre = activeTargetNode?.ubicacion_nombre || (ubicacionesDeCategoria[0]?.nombre ?? 'Universidad Laica Eloy Alfaro de Manabí');
  latestMapCoordsRef.current = {
    lat: parseFloat(mapLatitud || '-0.951389'),
    lng: parseFloat(mapLongitud || '-80.702476')
  };

  // Limpiar y resetear el scroll al inicio (0,0) solo al cambiar de categoría
  useEffect(() => {
    if (categoriaSeleccionada) {
      window.scrollTo(0, 0);
      if (document.documentElement) document.documentElement.scrollTop = 0;
      if (document.body) document.body.scrollTop = 0;
    }
  }, [categoriaSeleccionada]);

  // Resetear pantalla completa del mapa al cambiar de nodo seleccionado o categoría
  useEffect(() => {
    if (!nodoSeleccionado?.id) {
      setShowInlineMap(true);
    }
    setIsMapFullscreen(false);
  }, [nodoSeleccionado?.id, categoriaSeleccionada]);

  // Cerrar siempre el menú flotante del punto rojo en el mapa al cambiar de categoría, estación o nodo
  useEffect(() => {
    setShowInfoPanel(false);
  }, [categoriaSeleccionada, nodoSeleccionado?.id, mapFocusedNode?.id]);

  // Sincronizar mapFocusedNode:
  // - Si hay nodo seleccionado en el selector superior, lo enfoca.
  // - Si NO hay nodo seleccionado, marca automáticamente el primer nodo de la lista al entrar a la categoría
  //   (permitiendo luego desmarcarlo al volver a presionarlo sin que se vuelva a marcar solo).
  useEffect(() => {
    if (nodoSeleccionado) {
      hasAutoFocusedCategoryRef.current = null;
      autoFocusedNodeIdRef.current = null;
      setMapFocusedNode(nodoSeleccionado);
      return;
    }

    if (!categoriaSeleccionada || nodosFiltrados.length === 0) {
      hasAutoFocusedCategoryRef.current = null;
      autoFocusedNodeIdRef.current = null;
      setMapFocusedNode(null);
      setShowInfoPanel(false);
      return;
    }

    const autoFocusKey = `${categoriaSeleccionada}::none`;
    if (hasAutoFocusedCategoryRef.current !== autoFocusKey) {
      hasAutoFocusedCategoryRef.current = autoFocusKey;
      const firstNode = nodosFiltrados[0];
      autoFocusedNodeIdRef.current = firstNode.id;
      setMapFocusedNode(firstNode);
      setShowInfoPanel(false);

      const reqId = ++activeNodeFetchIdRef.current;
      fetchNodeDetails(firstNode).then((nodeObj) => {
        if (activeNodeFetchIdRef.current !== reqId || !nodeObj) return;
        setMapFocusedNode(nodeObj);
        if (nodeObj.lecturas && nodeObj.lecturas.length > 0) {
          const firstNumeric = nodeObj.lecturas.find(l => !isStringMetric(l, metricasPresets)) || nodeObj.lecturas[0];
          setLecturaSeleccionada(firstNumeric);
          const newActives = {};
          nodeObj.lecturas.forEach(l => { newActives[l.data_type] = true; });
          setActiveVariables(newActives);
        }
      });
    }
  }, [nodoSeleccionado, categoriaSeleccionada, nodosFiltrados, fetchNodeDetails, metricasPresets]);

  // Seleccionar automáticamente la primera lectura/métrica numérica del nodo seleccionado para mostrar el gauge por defecto
  useEffect(() => {
    if (nodoSeleccionado && nodoSeleccionado.lecturas && nodoSeleccionado.lecturas.length > 0) {
      const numericList = nodoSeleccionado.lecturas.filter(l => !isStringMetric(l, metricasPresets));
      const pool = numericList.length > 0 ? numericList : nodoSeleccionado.lecturas;
      if (!lecturaSeleccionada || isStringMetric(lecturaSeleccionada, metricasPresets) || !pool.some(l => (l.id && lecturaSeleccionada.id ? l.id === lecturaSeleccionada.id : l.data_type === lecturaSeleccionada.data_type))) {
        setLecturaSeleccionada(pool[0]);
      }
    }
  }, [nodoSeleccionado, metricasPresets]);

  // Bloquear scroll de la página de fondo cuando el mapa está en pantalla completa
  useEffect(() => {
    const isFS = isMapFullscreen || tabActiva === 'mapa';
    if (isFS) {
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
      document.documentElement.classList.add('map-fullscreen-lock');
    } else {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      document.documentElement.classList.remove('map-fullscreen-lock');
    }
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      document.documentElement.classList.remove('map-fullscreen-lock');
    };
  }, [isMapFullscreen, tabActiva]);

  // Recalcular dimensiones del mapa al cambiar a Pantalla Completa, Desplegar o cambiar de nodo
  useEffect(() => {
    if ((showInlineMap || tabActiva === 'mapa') && window.leafletPublicMapInstance) {
      const timer1 = setTimeout(() => {
        if (window.leafletPublicMapInstance) window.leafletPublicMapInstance.invalidateSize();
      }, 100);
      const timer2 = setTimeout(() => {
        if (window.leafletPublicMapInstance) window.leafletPublicMapInstance.invalidateSize();
      }, 350);
      return () => {
        clearTimeout(timer1);
        clearTimeout(timer2);
      };
    }
  }, [isMapFullscreen, showInlineMap, tabActiva, nodoSeleccionado?.id]);

  const hasCategoryNodes = nodosFiltrados.length > 0;

  // ── INICIALIZACIÓN Y RESGUARDO DEL MAPA EMBEBIDO / PANTALLA COMPLETA ──
  useEffect(() => {
    const shouldInit = (showInlineMap && hasCategoryNodes) || tabActiva === 'mapa';
    if (!shouldInit) return;

    const { lat, lng } = latestMapCoordsRef.current;
    const containerId = tabActiva === 'mapa' ? 'leaflet-public-map-preview' : 'inline-leaflet-map';

    // Cargar estilos de Leaflet si no están presentes
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    let isMounted = true;
    let initTimeout = null;
    let cleanupRightClickWheelZoom = null;

    const initMap = () => {
      // Usar requestAnimationFrame para garantizar que el DOM esté completamente dibujado con dimensiones > 0
      requestAnimationFrame(() => {
        initTimeout = setTimeout(() => {
          if (!isMounted) return;
          const container = document.getElementById(containerId);
          if (!container) return;

          // Limpiar instancia previa si existe para evitar "Map container is already initialized"
          if (window.leafletPublicMapInstance) {
            try {
              window.leafletPublicMapInstance.remove();
            } catch (e) {
              console.warn("Leaflet instance cleanup notice:", e);
            }
            window.leafletPublicMapInstance = null;
          }
          mapMarkerLayerRef.current = null;

          // Resetear _leaflet_id en el contenedor DOM por si acaso
          if (container._leaflet_id) {
            container._leaflet_id = null;
          }

          try {
            const map = window.L.map(containerId, { zoomControl: false, scrollWheelZoom: false }).setView([lat, lng], 17);
            window.leafletPublicMapInstance = map;

            // Zoom con rueda del mouse SOLO manteniendo presionado clic izquierdo o derecho (evita capturar el scroll normal de la página)
            const mapEl = map.getContainer();
            let isMouseBtnDown = false;
            let didWheelZoomWithRight = false;
            let lastWheelZoomAt = 0;

            const handleMapMouseDown = (e) => {
              if (e.button === 0 || e.button === 2) {
                isMouseBtnDown = true;
                if (e.button === 2) {
                  didWheelZoomWithRight = false;
                }
              }
            };

            const handleWindowMouseUp = (e) => {
              if (e.button === 0 || e.button === 2) {
                isMouseBtnDown = Boolean(e.buttons & 1) || Boolean(e.buttons & 2);
              }
            };

            const handleWindowBlur = () => {
              isMouseBtnDown = false;
              didWheelZoomWithRight = false;
            };

            const handleMapContextMenu = (e) => {
              if (didWheelZoomWithRight) {
                e.preventDefault();
                didWheelZoomWithRight = false;
              }
            };

            const handleMapWheel = (e) => {
              const mousePressed = isMouseBtnDown || Boolean(e.buttons & 1) || Boolean(e.buttons & 2);
              if (!mousePressed) return;

              e.preventDefault();
              e.stopPropagation();
              if (e.buttons & 2) {
                didWheelZoomWithRight = true;
              }

              const now = Date.now();
              if (now - lastWheelZoomAt < 110) return;
              lastWheelZoomAt = now;

              if (!e.deltaY) return;
              const currentZoom = map.getZoom();
              const targetZoom = e.deltaY < 0
                ? Math.min(map.getMaxZoom(), currentZoom + 1)
                : Math.max(map.getMinZoom(), currentZoom - 1);
              if (targetZoom === currentZoom) return;

              const latlng = map.mouseEventToLatLng(e);
              map.setZoomAround(latlng, targetZoom, { animate: true });
            };

            mapEl.addEventListener('mousedown', handleMapMouseDown);
            mapEl.addEventListener('wheel', handleMapWheel, { passive: false });
            mapEl.addEventListener('contextmenu', handleMapContextMenu);
            window.addEventListener('mouseup', handleWindowMouseUp);
            window.addEventListener('blur', handleWindowBlur);

            cleanupRightClickWheelZoom = () => {
              mapEl.removeEventListener('mousedown', handleMapMouseDown);
              mapEl.removeEventListener('wheel', handleMapWheel);
              mapEl.removeEventListener('contextmenu', handleMapContextMenu);
              window.removeEventListener('mouseup', handleWindowMouseUp);
              window.removeEventListener('blur', handleWindowBlur);
            };

            // Google Maps Layer por defecto (Callejero)
            let currentTileLayer = window.L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
              attribution: '&copy; Google Maps',
              maxZoom: 20
            }).addTo(map);

            // Capa dedicada de marcadores (se actualiza sin recrear el mapa)
            mapMarkerLayerRef.current = window.L.layerGroup().addTo(map);

            // 1. Control de Zoom de Leaflet (+ y -)
            window.L.control.zoom({
              position: 'topleft',
              zoomInTitle: isEn ? 'Zoom in' : 'Ampliar',
              zoomOutTitle: isEn ? 'Zoom out' : 'Reducir'
            }).addTo(map);

            // 2. Botón de centrado en el mapa (🏠 Home Icon)
            const CenterControl = window.L.Control.extend({
              onAdd: function () {
                const btn = window.L.DomUtil.create('button', 'leaflet-bar leaflet-control leaflet-center-btn');
                btn.type = 'button';
                btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2.5" width="16" height="16">
                  <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
                  <polyline points="9 22 9 12 15 12 15 22" />
                </svg>`;
                btn.style.width = '30px';
                btn.style.height = '30px';
                btn.style.backgroundColor = '#ffffff';
                btn.style.border = '2px solid rgba(0, 0, 0, 0.2)';
                btn.style.borderRadius = '0px';
                btn.style.boxShadow = '0 1px 5px rgba(0,0,0,0.4)';
                btn.style.cursor = 'pointer';
                btn.style.display = 'flex';
                btn.style.alignItems = 'center';
                btn.style.justifyContent = 'center';
                btn.title = isEn ? 'Center' : 'Centrar';

                window.L.DomEvent.disableClickPropagation(btn);
                btn.onclick = function (e) {
                  e.stopPropagation();
                  const coords = latestMapCoordsRef.current;
                  map.setView([coords.lat, coords.lng], 17);
                };
                return btn;
              }
            });
            new CenterControl({ position: 'topleft' }).addTo(map);

            // 3. Botón de Tipo de Mapa (Capas: Callejero / Satélite / Terreno)
            let mapTypeIndex = 0;
            const mapTileTypes = [
              { url: 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', nameEs: 'Callejero', nameEn: 'Streets' },
              { url: 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', nameEs: 'Satélite', nameEn: 'Satellite' },
              { url: 'https://mt1.google.com/vt/lyrs=p&x={x}&y={y}&z={z}', nameEs: 'Terreno', nameEn: 'Terrain' }
            ];

            const MapTypeControl = window.L.Control.extend({
              onAdd: function () {
                const btn = window.L.DomUtil.create('button', 'leaflet-bar leaflet-control leaflet-maptype-btn');
                btn.type = 'button';
                btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2.3" width="16" height="16">
                  <polygon points="12 2 2 7 12 12 22 7 12 2"/>
                  <polyline points="2 17 12 22 22 17"/>
                  <polyline points="2 12 12 17 22 12"/>
                </svg>`;
                btn.style.width = '30px';
                btn.style.height = '30px';
                btn.style.backgroundColor = '#ffffff';
                btn.style.border = '2px solid rgba(0, 0, 0, 0.2)';
                btn.style.borderRadius = '0px';
                btn.style.boxShadow = '0 1px 5px rgba(0,0,0,0.4)';
                btn.style.cursor = 'pointer';
                btn.style.display = 'flex';
                btn.style.alignItems = 'center';
                btn.style.justifyContent = 'center';
                btn.title = isEn ? 'Map Type' : 'Tipo Mapa';

                window.L.DomEvent.disableClickPropagation(btn);
                btn.onclick = function (e) {
                  e.stopPropagation();
                  mapTypeIndex = (mapTypeIndex + 1) % mapTileTypes.length;
                  if (currentTileLayer) map.removeLayer(currentTileLayer);
                  const newTile = mapTileTypes[mapTypeIndex];
                  currentTileLayer = window.L.tileLayer(newTile.url, {
                    attribution: '&copy; Google Maps',
                    maxZoom: 20
                  }).addTo(map);
                  btn.title = isEn ? 'Map Type' : 'Tipo Mapa';
                };
                return btn;
              }
            });
            new MapTypeControl({ position: 'topleft' }).addTo(map);

            // 4. Botón de Pantalla Completa / Salir de Pantalla Completa (visible en modo con nodo seleccionado)
            const FullscreenControl = window.L.Control.extend({
              onAdd: function () {
                const btn = window.L.DomUtil.create('button', 'leaflet-bar leaflet-control leaflet-fullscreen-btn');
                btn.type = 'button';
                btn.style.width = '30px';
                btn.style.height = '30px';
                btn.style.backgroundColor = '#ffffff';
                btn.style.border = '2px solid rgba(0, 0, 0, 0.2)';
                btn.style.borderRadius = '0px';
                btn.style.boxShadow = '0 1px 5px rgba(0,0,0,0.4)';
                btn.style.cursor = 'pointer';
                btn.style.display = 'flex';
                btn.style.alignItems = 'center';
                btn.style.justifyContent = 'center';
                btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="#475569" stroke-width="2.3" width="16" height="16">
                  <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" stroke-linecap="round" stroke-linejoin="round" />
                </svg>`;
                btn.title = isEn ? 'Fullscreen' : 'Pantalla Completa';

                window.L.DomEvent.disableClickPropagation(btn);
                btn.onclick = function (e) {
                  e.stopPropagation();
                  if (toggleMapFullscreenRef.current) {
                    toggleMapFullscreenRef.current();
                  }
                };
                fullscreenControlBtnRef.current = btn;
                return btn;
              }
            });
            new FullscreenControl({ position: 'topleft' }).addTo(map);

            // Notificar que el mapa está listo para sincronizar marcadores
            setMapReadyTick(t => t + 1);

            // Invalidador de tamaño secuencial para re-dibujar tiles perfectamente al cambiar pestaña o redimensionar
            setTimeout(() => {
              if (map && isMounted) map.invalidateSize();
            }, 100);
            setTimeout(() => {
              if (map && isMounted) map.invalidateSize();
            }, 300);

          } catch (err) {
            console.error("Error initializing Leaflet map:", err);
          }
        }, 60);
      });
    };

    if (window.L) {
      initMap();
    } else {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => {
        if (isMounted) initMap();
      };
      document.body.appendChild(script);
    }

    // Listener para eventos de visibilidad de la pestaña del navegador (evita mapa blanco al volver de otra pestaña)
    const handleVisibilityChange = () => {
      if (!document.hidden && window.leafletPublicMapInstance) {
        setTimeout(() => {
          if (window.leafletPublicMapInstance) {
            window.leafletPublicMapInstance.invalidateSize();
          }
        }, 150);
      }
    };

    const handleWindowResize = () => {
      if (window.leafletPublicMapInstance) {
        window.leafletPublicMapInstance.invalidateSize();
      }
    };

    document.addEventListener('visibilitychange', handleVisibilityChange);
    window.addEventListener('resize', handleWindowResize);

    return () => {
      isMounted = false;
      if (initTimeout) clearTimeout(initTimeout);
      if (cleanupRightClickWheelZoom) {
        cleanupRightClickWheelZoom();
        cleanupRightClickWheelZoom = null;
      }
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      window.removeEventListener('resize', handleWindowResize);
      mapMarkerLayerRef.current = null;
      fullscreenControlBtnRef.current = null;
      if (window.leafletPublicMapInstance) {
        try {
          window.leafletPublicMapInstance.remove();
        } catch (e) {
          // ignore
        }
        window.leafletPublicMapInstance = null;
      }
    };
  }, [showInlineMap, tabActiva, categoriaSeleccionada, hasCategoryNodes]);

  // ── SINCRONIZACIÓN DE PINES EN EL MAPA SIN RECREAR NI MOVER LA VISTA AL DESMARCAR ──
  useEffect(() => {
    const map = window.leafletPublicMapInstance;
    const markerLayer = mapMarkerLayerRef.current;
    if (!map || !markerLayer || !window.L) return;

    markerLayer.clearLayers();

    const activeNodeId = mapFocusedNode?.id || nodoSeleccionado?.id || null;
    const nodesToDraw = activeNodeId ? nodosFiltrados.filter(n => n.id === activeNodeId) : [];

    nodesToDraw.forEach((n, idx) => {
      const nLat = parseFloat(n.latitud || '-0.951389');
      const nLng = parseFloat(n.longitud || '-80.702476');
      const isSelected = n.id === activeNodeId;

      const pinColor = isSelected ? '#ef4444' : '#b91c1c';
      const pinScale = isSelected ? 'scale(1.25)' : 'scale(1)';
      const strokeWidth = isSelected ? '2.5' : '1.5';

      const mapPinIcon = window.L.divIcon({
        html: `
          <div style="transform: ${pinScale}; transition: transform 0.2s ease;">
            <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="38" height="38" style="filter: drop-shadow(0 4px 8px rgba(0,0,0,0.45));">
              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" fill="${pinColor}" stroke="#ffffff" stroke-width="${strokeWidth}"/>
              <circle cx="12" cy="10" r="3.5" fill="#ffffff"/>
            </svg>
          </div>
        `,
        className: 'custom-map-pin-icon',
        iconSize: [38, 38],
        iconAnchor: [19, 38],
        popupAnchor: [0, -38]
      });

      const marker = window.L.marker([nLat, nLng], {
        icon: mapPinIcon,
        zIndexOffset: isSelected ? 10000 : idx * 10
      }).addTo(markerLayer);

      marker.bindTooltip(`<b>${n.nombre}</b><br/>${n.ubicacion_nombre || 'Ubicación'}`, {
        direction: 'top',
        offset: [0, -35]
      });

      marker.on('click', () => {
        if (!nodoSeleccionado) {
          setMapFocusedNode(prev => (prev?.id === n.id ? prev : n));
          setShowInfoPanel(true);
          if (n.lecturas && n.lecturas.length > 0) {
            setLecturaSeleccionada(n.lecturas[0]);
            setActiveVariables({ [n.lecturas[0].data_type]: true });
          }
          if (window.leafletPublicMapInstance) {
            const latVal = parseFloat(n.latitud || '-0.951389');
            const lngVal = parseFloat(n.longitud || '-80.702476');
            window.leafletPublicMapInstance.setView([latVal, lngVal], 18);
          }
        } else {
          handleMapLocationNavigate(n);
        }
      });

      // Si cambió a un nodo seleccionado desde el selector superior o auto-marcado al inicio, centrar vista en él
      if (prevMapActiveNodeIdRef.current !== activeNodeId && (nodoSeleccionado?.id === activeNodeId || autoFocusedNodeIdRef.current === activeNodeId)) {
        map.setView([nLat, nLng], 17);
        autoFocusedNodeIdRef.current = null;
      }
    });

    prevMapActiveNodeIdRef.current = activeNodeId;
  }, [mapReadyTick, mapFocusedNode?.id, nodoSeleccionado?.id, nodosFiltrados, showInlineMap, tabActiva]);

  return (
    <>
      {pageLoading && (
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
            .kpi-custom-card,
            .kpi-temp-card,
            .kpi-barometro-card,
            .kpi-termometro-card {
              height: auto !important;
              transform: none !important;
            }
            .kpi-custom-card h3,
            .kpi-custom-card [class*="title"],
            .kpi-temp-card .temp-card-title,
            .kpi-barometro-card .barometro-title,
            .kpi-termometro-card .termometro-title {
              font-size: 0.88rem !important;
              font-weight: 800 !important;
            }
            .kpi-custom-card .footer-fecha,
            .kpi-barometro-card .footer-fecha,
            .kpi-termometro-card .footer-fecha {
              font-size: 0.78rem !important;
              font-weight: 700 !important;
              color: #334155 !important;
            }
            .kpi-gauge-svg path,
            .kpi-gauge-svg circle,
            .kpi-gauge-svg line,
            .kpi-gauge-svg g {
              transition: stroke-dashoffset 0.8s cubic-bezier(0.4, 0, 0.2, 1), transform 0.8s cubic-bezier(0.4, 0, 0.2, 1);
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
            {language === 'en' ? 'LOADING...' : 'CARGANDO...'}
          </p>
        </div>
      )}
      <div className="map-public-container">

        {/* ── SECCIÓN: TÍTULO Y PRESENTACIÓN PÚBLICA (Premium sin emojis ni bordes duros) ── */}
        {!categoriaSeleccionada && (
          <div className="pub-news-header-row" style={{ marginBottom: '2.5rem' }}>
            <div className="pub-news-header-title-flex">
              <div className="pub-news-header" style={{ margin: 0, textAlign: 'left', display: 'inline-block', width: 'fit-content' }}>
                <h1 className="pub-news-main-title">
                  <EditableText textKey="map_main_title" defaultText={t("map.main_title", "Monitoreo por Categorías")} />
                </h1>
                <div className="pub-news-title-underline" />
              </div>
            </div>
            <p className="map-public-subtitle" style={{ marginTop: '0.85rem' }}>
              <span className="live-indicator"></span>
              <EditableText textKey="map_subtitle" defaultText={t("map.map_subtitle_categories", "Visualización en tiempo real y exploración analítica de variables de hardware en los campus ULEAM.")} isTextArea={true} />
            </p>
          </div>
        )}

        {/* ── BREADCRUMBS MÓVIL/DESKTOP (Ruta solicitada: Categorías / Categoria / Nodo / Sensor) ── */}
        {categoriaSeleccionada && tabActiva !== 'mapa' && (
          <div className="breadcrumb-nav">
            <span onClick={handleReset} className="breadcrumb-link"><EditableText textKey="map_breadcrumb_categories" defaultText={t("map.breadcrumb_categories", "Categorías")} /></span>
            <span className="breadcrumb-separator">/</span>
            <span
              onClick={() => handleNodeChange(null)}
              className={nodoSeleccionado ? "breadcrumb-link" : "breadcrumb-current"}
            >
              {displayCategoryName}
            </span>
            {nodoSeleccionado && (
              <>
                <span className="breadcrumb-separator">/</span>
                <span
                  onClick={() => handleSensorFilterChange('all')}
                  className={(selectedSensorFilter && selectedSensorFilter !== 'all') ? "breadcrumb-link" : "breadcrumb-current"}
                >
                  {nodoSeleccionado.nombre}
                </span>
                {((selectedSensorFilter && selectedSensorFilter !== 'all') || availableSensors.length === 1) && (
                  <>
                    <span className="breadcrumb-separator">/</span>
                    <span className="breadcrumb-current">
                      {selectedSensorFilter && selectedSensorFilter !== 'all'
                        ? selectedSensorFilter
                        : (availableSensors.length === 1 ? availableSensors[0] : (language === 'en' ? 'All' : 'Todas'))}
                    </span>
                  </>
                )}
              </>
            )}
          </div>
        )}

        {/* ── VISTA 1: LISTADO DE CATEGORÍAS DISPONIBLES (Estilos Premium con SVG e Iconos dinámicos) ── */}
        {!categoriaSeleccionada && (
          <div className="categories-selection-view">
            <div className="categories-section-header-row">
              <h3 className="section-heading">
                <EditableText textKey="map_choose_category" defaultText={t("map.choose_category", "Elige una categoría de investigación")} />
              </h3>
              <button
                type="button"
                onClick={() => navigate(`/${language}/${language === 'en' ? 'map' : 'mapa'}`)}
                className="btn-header-mapa"
                title={language === 'en' ? "View full map of all available locations" : "Ver mapa completo de todas las ubicaciones disponibles"}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="18" height="18">
                  <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
                  <line x1="8" y1="2" x2="8" y2="18" />
                  <line x1="16" y1="6" x2="16" y2="22" />
                </svg>
                <span>
                  <EditableText textKey="map_btn_header_mapa" defaultText={t("map.btn_header_mapa", language === 'en' ? "Map" : "Mapa")} />
                </span>
              </button>
            </div>
            <div className="categories-grid">
              {(() => {
                const hasCounts = Object.keys(nodeCounts).length > 0;
                const categoriasHabilitadas = categorias.filter(cat => {
                  if (!hasCounts) return true;
                  const count = nodeCounts[cat.id] ?? nodeCounts[cat.nombre] ?? nodeCounts[cat.nombre_es] ?? nodeCounts[cat.nombre_en] ?? 0;
                  return count > 0;
                });

                if (categoriasHabilitadas.length === 0) {
                  return (
                    <div className="empty-state-card">
                      <span>{language === 'en' ? "No categories with active nodes currently available." : "No existen categorías con nodos habilitados disponibles."}</span>
                    </div>
                  );
                }

                return categoriasHabilitadas.map(cat => {
                  const count = nodeCounts[cat.id] ?? nodeCounts[cat.nombre] ?? nodeCounts[cat.nombre_es] ?? nodeCounts[cat.nombre_en] ?? 0;
                  const nodeLabel = count === 1
                    ? (language === 'en' ? 'Active Node' : 'Nodo Habilitado')
                    : (language === 'en' ? 'Active Nodes' : 'Nodos Habilitados');

                  return (
                    <div
                      key={cat.id}
                      className="category-card"
                      onClick={() => handleCategoryClick(cat.nombre)}
                    >
                      {/* Badge con Conteo de Nodos Habilitados (estado = true) */}
                      <div className="category-node-count-badge" title={`${count} ${nodeLabel}`}>
                        <span className={`node-count-dot ${count > 0 ? 'active' : 'inactive'}`} />
                        <span>{count} {nodeLabel}</span>
                      </div>

                      {/* Icono vectorial SVG en lugar de emojis */}
                      <div className="category-icon-wrapper">
                        {getCategorySVGIcon(cat.nombre)}
                      </div>
                      <h4 className="category-card-title">{cat.nombre}</h4>
                      <p className="category-card-desc">
                        {cat.descripcion || (language === 'en' ? 'Explore smart nodes and telemetry associated with this group.' : 'Explorar los nodos inteligentes y la telemetría asociada a este grupo.')}
                      </p>
                      <span className="category-action-link">
                        <EditableText textKey="map_view_network_nodes" defaultText={t("map.view_network_nodes", "Ver Nodos de Red")} />
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ marginLeft: '4px' }}>
                          <line x1="5" y1="12" x2="19" y2="12" />
                          <polyline points="12 5 19 12 12 19" />
                        </svg>
                      </span>
                    </div>
                  );
                });
              })()}
            </div>
          </div>
        )}

        {/* ── VISTA 2/3: INTERFAZ DE MONITOREO ── */}
        {categoriaSeleccionada && (
          <div className="dashboard-monitoreo-view" id="telemetria-publica-section">
            {/* Cabecera de Categoría con Pestañas Flotantes */}
            <div className="dashboard-location-header-row">
              <div className="dashboard-location-left">
                <button onClick={handleReset} className="dashboard-btn-back-chevron" title="Volver">
                  ‹
                </button>
                <h2 className="dashboard-location-title-main">
                  <EditableText textKey="map_category_label" defaultText={t("map.category_label", "Categoría")} />: {displayCategoryName}
                </h2>
              </div>

              <div className="dashboard-tabs-pills" style={{ position: 'relative' }}>
                {(!nodoSeleccionado || showInlineMap) && (
                  <div style={{ position: 'relative', display: 'inline-block' }}>
                    {showNoNodeAlert && (
                      <div
                        className="no-node-popover-alert"
                        style={{
                          position: 'absolute',
                          bottom: 'calc(100% + 8px)',
                          left: '50%',
                          transform: 'translateX(-50%)',
                          backgroundColor: '#FF0000',
                          color: '#ffffff',
                          fontFamily: 'Montserrat, sans-serif',
                          fontSize: '0.75rem',
                          fontWeight: 700,
                          padding: '5px 12px',
                          borderRadius: 0,
                          boxShadow: '0 4px 12px rgba(255, 0, 0, 0.35)',
                          whiteSpace: 'nowrap',
                          zIndex: 100
                        }}
                      >
                        <span>{isEn ? 'Select a node' : 'Seleccione un nodo'}</span>
                        <div
                          style={{
                            position: 'absolute',
                            top: '100%',
                            left: '50%',
                            transform: 'translateX(-50%)',
                            width: 0,
                            height: 0,
                            borderLeft: '5px solid transparent',
                            borderRight: '5px solid transparent',
                            borderTop: '5px solid #FF0000'
                          }}
                        />
                      </div>
                    )}
                    <button
                      type="button"
                      onClick={handleOpenMapFromHeader}
                      disabled={nodosFiltrados.length === 0}
                      className={`dashboard-tab-pill ${showInlineMap && nodosFiltrados.length > 0 ? 'active' : ''} ${!nodoSeleccionado && nodosFiltrados.length > 0 ? 'map-always-active' : ''} ${shakeMapBtn ? 'shake' : ''} ${nodosFiltrados.length === 0 ? 'disabled' : ''}`}
                      style={{
                        display: 'inline-flex',
                        alignItems: 'center',
                        gap: '6px',
                        cursor: nodosFiltrados.length === 0 ? 'not-allowed' : (!nodoSeleccionado ? 'default' : 'pointer'),
                        opacity: nodosFiltrados.length === 0 ? 0.5 : 1,
                        pointerEvents: nodosFiltrados.length === 0 ? 'none' : 'auto'
                      }}
                      title={nodosFiltrados.length === 0 ? (isEn ? "No active nodes available in this category" : "Esta categoría no posee nodos registrados para mostrar en el mapa") : (nodoSeleccionado ? (isEn ? "Go to map" : "Ir al mapa") : (isEn ? "View on map" : "Ver en el mapa"))}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="15" height="15">
                        <polygon points="1 6 1 22 8 18 16 22 23 18 23 2 16 6 8 2 1 6" />
                        <line x1="8" y1="2" x2="8" y2="18" />
                        <line x1="16" y1="6" x2="16" y2="22" />
                      </svg>
                      <span><EditableText textKey="map_tab_map" defaultText={t("map.map_tab", "Mapa")} /></span>
                    </button>
                  </div>
                )}
                {nodosFiltrados.length === 0 ? (
                  <button
                    type="button"
                    disabled={true}
                    className="dashboard-tab-pill disabled"
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      cursor: 'not-allowed',
                      opacity: 0.5,
                      pointerEvents: 'none'
                    }}
                    title={isEn ? "No active nodes available in this category" : "Esta categoría no posee nodos registrados para ver el histórico"}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="15" height="15">
                      <path d="M3 3v18h18" />
                      <path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3" />
                    </svg>
                    <span><EditableText textKey="map_tab_history" defaultText={t("map.history_tab", "Histórico")} /></span>
                  </button>
                ) : (
                  <Link
                    to={nodoSeleccionado ? `/${language}/${language === 'en' ? 'historical-analysis' : 'analisis-historico'}?nodo=${nodoSeleccionado.id}&categoria=${encodeURIComponent(categoriaSeleccionada)}` : `/${language}/${language === 'en' ? 'historical-analysis' : 'analisis-historico'}?categoria=${encodeURIComponent(categoriaSeleccionada)}`}
                    className="dashboard-tab-pill-link"
                    style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="15" height="15">
                      <path d="M3 3v18h18" />
                      <path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3" />
                    </svg>
                    <span><EditableText textKey="map_tab_history" defaultText={t("map.history_tab", "Histórico")} /></span>
                  </Link>
                )}
              </div>
            </div>

            {/* TAB 1: DATOS TIEMPO REAL */}
            {tabActiva === 'realtime' && (
              <div className="dashboard-content-card">

                <div className="dashboard-panel-inner-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1rem', marginBottom: '1rem' }}>
                  <h4 className="dashboard-panel-inner-title" style={{ margin: 0 }}><EditableText textKey="map_realtime_data" defaultText={t("map.realtime_data", "Datos en Tiempo Real")} /></h4>
                </div>

                {/* Barra de Filtros: Dropdown Personalizado de Nodos y Selector de Sensores en la MISMA LÍNEA */}
                <div className="dashboard-filters-toolbar" style={{ borderBottom: nodoSeleccionado ? '1px solid #f1f5f9' : 'none', marginBottom: '1rem', paddingBottom: '0.75rem' }}>
                  <div className="public-node-sensor-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '1rem', width: '100%', marginBottom: nodoSeleccionado && selectedSensorFilter !== null ? '0.85rem' : '0' }}>

                    {/* Dropdown de Nodos */}
                    <div className="public-node-select-container" style={{ flexShrink: 0, width: '330px', maxWidth: '100%' }}>
                      <PublicCustomSelectNode
                        nodos={nodosFiltrados}
                        selectedNodeId={nodoSeleccionado?.id || ''}
                        onSelect={(nodeId) => handleNodeChange(nodeId)}
                      />
                    </div>

                    {/* Selector de Clasificación por Sensores (Misma línea a la derecha con scroll horizontal) */}
                    {nodoSeleccionado && availableSensors.length > 0 && (
                      <div className="sensor-classification-inline" style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, minWidth: 0, justifyContent: 'flex-end', flexWrap: 'nowrap' }}>
                        <svg
                          viewBox="0 0 24 24"
                          fill="none"
                          stroke="#b91c1c"
                          strokeWidth="2.2"
                          width="18"
                          height="18"
                          style={{ flexShrink: 0, display: 'block' }}
                          title={language === 'en' ? "Filter by sensor" : "Filtrar por sensores"}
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
                          {/* El botón 'Todos' solo se muestra si hay más de 1 sensor vinculado */}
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
                                transition: 'background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                                flexShrink: 0
                              }}
                            >
                              {language === 'en' ? 'All' : 'Todos'}
                            </button>
                          )}

                          {availableSensors.map((sensorName, sIdx) => {
                            const isActive = selectedSensorFilter === sensorName || (availableSensors.length === 1 && selectedSensorFilter === sensorName);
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
                                  transition: 'background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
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
                  </div>

                  {/* Lista de Botones Horizontales de Variables + Controles FIJOS a la Derecha (Solo visible cuando selectedSensorFilter !== null) */}
                  {nodoSeleccionado && selectedSensorFilter !== null && (
                    <div className="dashboard-metrics-toolbar-row" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'nowrap', gap: '12px', width: '100%', minWidth: 0, marginTop: '0.85rem' }}>

                      {/* Pestañas de Métricas con Scroll Horizontal Suave en la Izquierda */}
                      <div className="dashboard-variables-scroll-wrapper" style={{ flex: 1, minWidth: 0, overflowX: 'auto', paddingBottom: '4px', scrollbarWidth: 'thin' }}>
                        <div className="dashboard-variables-list" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'nowrap' }}>
                          {(() => {
                            const activeCheckedKeys = Object.keys(activeVariables).filter(k => activeVariables[k]);
                            const activeCheckedCount = activeCheckedKeys.length;

                            const seenTabKeys = new Set();
                            const distinctLecturasTabs = (filteredLecturas || [])
                              .filter(l => !shouldHideMetricFromCharts(l, chartLayoutMode, metricasPresets))
                              .filter(l => {
                                const uKey = getLecturaUniqueKey(l);
                                if (seenTabKeys.has(uKey)) return false;
                                seenTabKeys.add(uKey);
                                return true;
                              });

                            return distinctLecturasTabs.map((l, index) => {
                              const uKey = getLecturaUniqueKey(l);
                              const isChecked = isLecturaActive(l, activeVariables);
                              const isSameUnit = !activeSelectedUnit || l.unidad === activeSelectedUnit;

                              // En modo Marcar por Unidad, TODOS los chips seleccionados se ven en AZUL (#2563eb)
                              const mainColor = '#2563eb';

                              const isBlocked = isByUnitMode && !isChecked && !isSameUnit;
                              const isMultiChartActive = chartLayoutMode === 'multiple' && isChecked;
                              const isRedSingleActive = !isByUnitMode && chartLayoutMode === 'single' && isChecked;

                              const varNombre = l.alias || (language === 'en' ? (l.tipo_en || l.tipo) : (l.tipo_es || l.tipo));
                              const metricDesc = l.description || l.descripcion;

                              const tooltipText = isBlocked
                                ? `${t('map.different_units', 'Unidades de medida diferentes')} (${l.unidad} vs ${activeSelectedUnit})${metricDesc ? ` - ${metricDesc}` : ''}`
                                : (metricDesc || undefined);

                              const isMultiMode = chartLayoutMode === 'multiple';

                              const btnBorder = isMultiMode
                                ? '#cbd5e1'
                                : (isBlocked ? '#cbd5e1' : ((isByUnitMode && isChecked) ? mainColor : (isRedSingleActive ? '#b91c1c' : '#cbd5e1')));

                              const btnBg = isMultiMode
                                ? '#f1f5f9'
                                : (isBlocked ? '#f8fafc' : ((isByUnitMode && isChecked) ? `${mainColor}18` : (isRedSingleActive ? '#b91c1c' : '#ffffff')));

                              const btnColor = isMultiMode
                                ? '#475569'
                                : (isBlocked ? '#94a3b8' : ((isByUnitMode && isChecked) ? '#0f2c59' : (isRedSingleActive ? '#ffffff' : '#475569')));

                              return (
                                <button
                                  key={uKey || index}
                                  type="button"
                                  disabled={isBlocked || isMultiMode}
                                  onClick={() => !isBlocked && !isMultiMode && toggleVariable(l)}
                                  title={tooltipText}
                                  style={{
                                    display: 'inline-flex',
                                    alignItems: 'center',
                                    gap: '8px',
                                    padding: '7px 16px',
                                    borderRadius: '20px',
                                    border: `1.5px solid ${btnBorder}`,
                                    background: btnBg,
                                    color: btnColor,
                                    fontSize: '0.88rem',
                                    fontWeight: (!isMultiMode && isChecked) ? 800 : 700,
                                    cursor: (isBlocked || isMultiMode) ? 'default' : 'pointer',
                                    opacity: isBlocked ? 0.6 : 1,
                                    boxShadow: (!isMultiMode && isRedSingleActive) ? '0 3px 10px rgba(185, 28, 28, 0.35)' : 'none',
                                    transition: 'background 0.15s ease, border-color 0.15s ease, box-shadow 0.15s ease',
                                    flexShrink: 0,
                                    whiteSpace: 'nowrap'
                                  }}
                                >
                                  {isByUnitMode && !isMultiMode && (
                                    <span style={{
                                      width: '15px',
                                      height: '15px',
                                      borderRadius: '4px',
                                      border: `1.5px solid ${isBlocked ? '#cbd5e1' : (isChecked ? mainColor : '#94a3b8')}`,
                                      background: isBlocked ? '#f1f5f9' : (isChecked ? mainColor : '#ffffff'),
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'center',
                                      color: '#ffffff',
                                      fontSize: '10px',
                                      fontWeight: 900
                                    }}>
                                      {isChecked ? '✓' : (isBlocked ? '✕' : '')}
                                    </span>
                                  )}
                                  <span>
                                    {varNombre}
                                  </span>
                                </button>
                              );
                            });
                          })()}
                          {(!filteredLecturas || filteredLecturas.length === 0) && (
                            <span className="no-variables-label">Sin variables asignadas</span>
                          )}
                        </div>
                      </div>

                      {/* GRUPO DE CONTROLES FIJOS A LA DERECHA (No se desplazan por el scroll de métricas) */}
                      <div className="dashboard-metrics-controls-group" style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                        {nodoSeleccionado.lecturas && nodoSeleccionado.lecturas.length > 0 && chartLayoutMode !== 'multiple' && (
                          <button
                            type="button"
                            disabled={chartLayoutMode === 'multiple'}
                            onClick={handleToggleByUnitMode}
                            style={{
                              padding: '6px 14px',
                              borderRadius: '8px',
                              border: isByUnitMode ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                              background: isByUnitMode ? '#2563eb' : '#ffffff',
                              color: isByUnitMode ? '#ffffff' : '#475569',
                              fontSize: '0.78rem',
                              fontWeight: 700,
                              cursor: chartLayoutMode === 'multiple' ? 'not-allowed' : 'pointer',
                              opacity: chartLayoutMode === 'multiple' ? 0.45 : 1,
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              boxShadow: isByUnitMode ? '0 2px 8px rgba(37, 99, 235, 0.25)' : 'none',
                              transition: 'all 0.2s ease',
                              whiteSpace: 'nowrap'
                            }}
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
                            {t('map.check_unit', 'Marcar por unidad')}
                          </button>
                        )}

                        {/* Botones En vivo (Reloj) y Línea / Barras */}
                        <div className="hist-chart-type-toggle" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '4px', flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={handleGlobalLiveToggle}
                            className={`toggle-icon-btn ${isAnyLiveActive ? 'active' : ''}`}
                            style={
                              isAnyLiveActive
                                ? {
                                  backgroundColor: '#10b981',
                                  borderColor: '#10b981',
                                  color: '#ffffff',
                                  boxShadow: '0 2px 8px rgba(16, 185, 129, 0.4)',
                                  transition: 'none'
                                }
                                : {
                                  transition: 'none'
                                }
                            }
                            title={language === 'en' ? 'Live Telemetry' : 'Telemetría en Vivo'}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                              <circle cx="12" cy="12" r="10" />
                              <polyline points="12 6 12 12 16 12" />
                            </svg>
                          </button>

                          {/* Botones de Tipo de Gráfico y Valores (Ocultos en la barra principal superior cuando se activa el modo Varios Gráficos o si la métrica activa es de texto) */}
                          {chartLayoutMode !== 'multiple' && !(() => {
                            const activeInView = (nodoSeleccionado?.lecturas || []).filter(l => isLecturaActive(l, activeVariables));
                            return activeInView.length > 0 && activeInView.every(l => isGenericStringDataMetric(l, metricasPresets));
                          })() && (
                              <>
                                <button
                                  type="button"
                                  onClick={handleLineChartToggle}
                                  className={`toggle-icon-btn ${tipoGrafico === 'line' ? 'active' : ''}`}
                                  title={
                                    tipoGrafico === 'line'
                                      ? (showAreaGradient
                                        ? (language === 'en' ? "Line chart with shading (click to remove shading)" : "Gráfico de línea con sombreado (clic para quitar sombreado)")
                                        : (language === 'en' ? "Line chart simple without shading (click to add shading)" : "Gráfico de línea simple sin sombreado (clic para agregar sombreado)"))
                                      : (language === 'en' ? "Line chart" : "Gráfico de línea")
                                  }
                                >
                                  {tipoGrafico === 'line' && showAreaGradient ? (
                                    <svg viewBox="0 0 24 24" width="14" height="14">
                                      <path d="M3 3v18h18" fill="none" stroke="currentColor" strokeWidth="2.2" />
                                      <path d="M3 15l4-4 4 4 5-5 5 5v3H3z" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="2.2" />
                                    </svg>
                                  ) : (
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                                      <path d="M3 3v18h18" />
                                      <path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3" />
                                    </svg>
                                  )}
                                </button>
                                <button
                                  type="button"
                                  onClick={handleBarChartToggle}
                                  className={`toggle-icon-btn ${tipoGrafico === 'bar' ? 'active' : ''}`}
                                  title={language === 'en' ? "Bar chart" : "Gráfico de barras"}
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                                    <rect x="3" y="3" width="4" height="18" />
                                    <rect x="10" y="8" width="4" height="13" />
                                    <rect x="17" y="13" width="4" height="8" />
                                  </svg>
                                </button>

                                {/* Botón Alternar Mostrar / Ocultar Valores sobre los puntos (# Numeral) */}
                                <button
                                  type="button"
                                  onClick={handleGlobalDataLabelsToggle}
                                  className={`toggle-icon-btn ${showDataLabels ? 'active' : ''}`}
                                  style={{
                                    backgroundColor: showDataLabels ? '#2563eb' : '#ffffff',
                                    color: showDataLabels ? '#ffffff' : '#475569',
                                    border: showDataLabels ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                                    boxShadow: showDataLabels ? '0 2px 8px rgba(37, 99, 235, 0.35)' : 'none',
                                    transition: 'all 0.2s ease'
                                  }}
                                  title={showDataLabels ? (isEn ? 'Hide values above points' : 'Ocultar valores de lecturas') : (isEn ? 'Show values above points' : 'Mostrar valores sobre los puntos')}
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                                    <line x1="4" y1="9" x2="20" y2="9" />
                                    <line x1="4" y1="15" x2="20" y2="15" />
                                    <line x1="10" y1="3" x2="8" y2="21" />
                                    <line x1="16" y1="3" x2="14" y2="21" />
                                  </svg>
                                </button>
                              </>
                            )}

                          {/* Botón de Alternancia: Vista Única vs. Gráficos Individuales Separados (Rojo activo) */}
                          <button
                            type="button"
                            disabled={isByUnitMode}
                            onClick={handleToggleChartLayoutMode}
                            className={`toggle-icon-btn multi-chart-toggle-btn ${chartLayoutMode === 'multiple' ? 'active' : ''}`}
                            style={{
                              border: chartLayoutMode === 'multiple' ? '1.5px solid #b91c1c' : '1px solid #cbd5e1',
                              background: chartLayoutMode === 'multiple' ? '#b91c1c' : '#ffffff',
                              color: chartLayoutMode === 'multiple' ? '#ffffff' : '#475569',
                              opacity: isByUnitMode ? 0.45 : 1,
                              cursor: isByUnitMode ? 'not-allowed' : 'pointer',
                              boxShadow: chartLayoutMode === 'multiple' ? '0 3px 10px rgba(185, 28, 28, 0.35)' : 'none',
                              transition: 'all 0.2s ease'
                            }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="14" height="14">
                              <rect x="3" y="3" width="8" height="8" rx="1.5" />
                              <rect x="13" y="3" width="8" height="8" rx="1.5" />
                              <rect x="3" y="13" width="8" height="8" rx="1.5" />
                              <rect x="13" y="13" width="8" height="8" rx="1.5" />
                            </svg>
                          </button>

                          {/* Botón 3 puntos unificado (Descargar + Opciones de Vista en modo múltiple + Cambiar Unidades por nodo) */}
                          <div style={{ position: 'relative', display: 'inline-block' }} ref={multiViewMenuRef}>
                            <button
                              type="button"
                              onClick={handleToggleMultiConfigMenu}
                              className={`toggle-icon-btn ${showMultiViewConfigMenu ? 'active' : ''}`}
                              title={language === 'en' ? 'Options' : 'Opciones'}
                              style={{
                                border: showMultiViewConfigMenu ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                                background: showMultiViewConfigMenu ? '#eff6ff' : '#ffffff',
                                color: showMultiViewConfigMenu ? '#2563eb' : '#475569',
                                cursor: 'pointer',
                                padding: '4px 7px',
                                borderRadius: '4px',
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                transition: 'all 0.15s ease'
                              }}
                            >
                              <svg viewBox="0 0 24 24" fill="currentColor" width="14" height="14">
                                <circle cx="12" cy="5" r="2" />
                                <circle cx="12" cy="12" r="2" />
                                <circle cx="12" cy="19" r="2" />
                              </svg>
                            </button>

                            {/* Menú Flotante Unificado de ancho fijo */}
                            {showMultiViewConfigMenu && (
                              <div
                                style={{
                                  position: 'absolute',
                                  top: 'calc(100% + 6px)',
                                  right: 0,
                                  background: '#ffffff',
                                  border: '1.5px solid #cbd5e1',
                                  borderRadius: '10px',
                                  boxShadow: '0 10px 25px -5px rgba(0, 0, 0, 0.15), 0 8px 10px -6px rgba(0, 0, 0, 0.1)',
                                  padding: '10px 12px',
                                  width: '264px',
                                  boxSizing: 'border-box',
                                  zIndex: 1050,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '8px'
                                }}
                              >
                                {/* 1 y 2. Descargar + Opciones de Vista (solo en modo múltiple) */}
                                {chartLayoutMode === 'multiple' && (
                                  <>
                                    <button
                                      type="button"
                                      onClick={() => {
                                        setShowMultiViewConfigMenu(false);
                                        setShowTableUnitsAccordion(false);
                                        setOpenUnitDropdown(null);
                                        setShowModalDescarga(true);
                                      }}
                                      style={{
                                        width: '100%',
                                        background: 'transparent',
                                        border: 'none',
                                        padding: '7px 8px',
                                        textAlign: 'left',
                                        fontSize: '0.82rem',
                                        fontWeight: 700,
                                        color: '#0f2c59',
                                        cursor: 'pointer',
                                        display: 'flex',
                                        alignItems: 'center',
                                        gap: '8px',
                                        borderRadius: '6px',
                                        transition: 'background 0.15s ease'
                                      }}
                                      onMouseEnter={(e) => { e.currentTarget.style.background = '#f1f5f9'; }}
                                      onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
                                    >
                                      <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" width="15" height="15" style={{ flexShrink: 0 }}>
                                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                        <polyline points="7 10 12 15 17 10" />
                                        <line x1="12" y1="15" x2="12" y2="3" />
                                      </svg>
                                      <span>{language === 'en' ? 'Download' : 'Descargar'}</span>
                                    </button>

                                    {/* Raya divisora gris suave */}
                                    <div style={{ height: '1px', background: '#e2e8f0', width: '100%' }} />

                                    <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', padding: '0 2px' }}>
                                      <div style={{ fontSize: '0.8rem', fontWeight: 800, color: '#0f172a' }}>
                                        {language === 'en' ? 'View Settings' : 'Opciones de Vista'}
                                      </div>

                                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.8rem', color: '#334155', fontWeight: 600 }}>
                                        <input
                                          type="checkbox"
                                          checked={draftShowTable}
                                          onChange={(e) => setDraftShowTable(e.target.checked)}
                                          style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#2563eb' }}
                                        />
                                        <span>{language === 'en' ? 'Show summary table' : 'Mostrar tabla de índice'}</span>
                                      </label>

                                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.8rem', color: '#334155', fontWeight: 600 }}>
                                        <input
                                          type="checkbox"
                                          checked={draftShowCharts}
                                          onChange={(e) => setDraftShowCharts(e.target.checked)}
                                          style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#2563eb' }}
                                        />
                                        <span>{language === 'en' ? 'Show all metric charts' : 'Mostrar gráficos de todas'}</span>
                                      </label>

                                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.8rem', color: '#334155', fontWeight: 600 }}>
                                        <input
                                          type="checkbox"
                                          checked={draftShowMap}
                                          onChange={(e) => setDraftShowMap(e.target.checked)}
                                          style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#2563eb' }}
                                        />
                                        <span>{language === 'en' ? 'Show map' : 'Mostrar mapa'}</span>
                                      </label>

                                      <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.8rem', color: '#334155', fontWeight: 600 }}>
                                        <input
                                          type="checkbox"
                                          checked={draftShowDateTime}
                                          onChange={(e) => setDraftShowDateTime(e.target.checked)}
                                          style={{ width: '15px', height: '15px', cursor: 'pointer', accentColor: '#2563eb' }}
                                        />
                                        <span>{language === 'en' ? 'Show date and time' : 'Mostrar fecha y hora'}</span>
                                      </label>
                                    </div>

                                    {/* Raya divisora gris suave */}
                                    <div style={{ height: '1px', background: '#e2e8f0', width: '100%' }} />
                                  </>
                                )}

                                {/* 3. Cambiar unidades (acordeón desplegable sin alterar el ancho del menú) */}
                                <div style={{ display: 'flex', flexDirection: 'column' }}>
                                  <button
                                    type="button"
                                    onClick={() => {
                                      setOpenUnitDropdown(null);
                                      setShowTableUnitsAccordion(prev => !prev);
                                    }}
                                    style={{
                                      width: '100%',
                                      background: showTableUnitsAccordion ? '#eff6ff' : 'transparent',
                                      border: 'none',
                                      padding: '7px 8px',
                                      textAlign: 'left',
                                      fontSize: '0.82rem',
                                      fontWeight: 700,
                                      color: showTableUnitsAccordion ? '#1d4ed8' : '#0f2c59',
                                      cursor: 'pointer',
                                      display: 'flex',
                                      alignItems: 'center',
                                      justifyContent: 'space-between',
                                      gap: '8px',
                                      borderRadius: '6px',
                                      transition: 'background 0.15s ease, color 0.15s ease'
                                    }}
                                    onMouseEnter={(e) => { if (!showTableUnitsAccordion) e.currentTarget.style.background = '#f1f5f9'; }}
                                    onMouseLeave={(e) => { if (!showTableUnitsAccordion) e.currentTarget.style.background = 'transparent'; }}
                                  >
                                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                      <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="15" height="15" style={{ flexShrink: 0 }}>
                                        <polyline points="17 1 21 5 17 9" />
                                        <path d="M3 11V9a4 4 0 0 1 4-4h14" />
                                        <polyline points="7 23 3 19 7 15" />
                                        <path d="M21 13v2a4 4 0 0 1-4 4H3" />
                                      </svg>
                                      <span>{language === 'en' ? 'Change units' : 'Cambiar unidades'}</span>
                                    </span>
                                    <svg
                                      viewBox="0 0 24 24"
                                      fill="none"
                                      stroke="currentColor"
                                      strokeWidth="2.4"
                                      strokeLinecap="round"
                                      strokeLinejoin="round"
                                      width="14"
                                      height="14"
                                      style={{
                                        flexShrink: 0,
                                        transform: showTableUnitsAccordion ? 'rotate(180deg)' : 'rotate(0deg)',
                                        transition: 'transform 0.18s ease'
                                      }}
                                    >
                                      <polyline points="6 9 12 15 18 9" />
                                    </svg>
                                  </button>

                                  {showTableUnitsAccordion && (
                                    <div style={{ paddingTop: '6px' }}>
                                      {convertibleNodeMetrics.length === 0 ? (
                                        <div style={{ padding: '8px 4px', fontSize: '0.76rem', color: '#64748b', textAlign: 'center', fontStyle: 'italic' }}>
                                          {language === 'en' ? 'No convertible units in this node' : 'No hay unidades convertibles en este nodo'}
                                        </div>
                                      ) : (
                                        <div
                                          onScroll={() => setOpenUnitDropdown(null)}
                                          style={{
                                            maxHeight: '190px',
                                            overflowY: 'auto',
                                            scrollbarWidth: 'thin',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            paddingRight: '2px'
                                          }}
                                        >
                                          {convertibleNodeMetrics.map((mGroup) => {
                                            const rep = mGroup.rep;
                                            const repUKey = getMetricItemUnitKey(rep);
                                            const repMKey = String(rep?.data_type || rep?.clave_mqtt || rep?.tipo || '').trim().toLowerCase();
                                            const repSub = String(rep?.subtopic || '').trim().replace(/^\/+|\/+$/g, '');
                                            const draftSelected = draftUnitMap ? (draftUnitMap[repUKey] || (!repSub ? draftUnitMap[repMKey] : null)) : null;
                                            const currentSym = draftSelected ? (draftSelected.unit || draftSelected.name) : (rep?.unidad || rep?.unit || '');
                                            const matchedUnit = mGroup.availableUnits.find(u =>
                                              (draftSelected && (u.id === draftSelected.id || u.unit === draftSelected.unit)) ||
                                              (!draftSelected && (u.unit === currentSym || u.name === currentSym))
                                            ) || mGroup.availableUnits[0];
                                            const selectVal = String(matchedUnit?.id ?? matchedUnit?.unit ?? '');
                                            const isDropdownOpen = openUnitDropdown?.key === mGroup.key;

                                            return (
                                              <div
                                                key={mGroup.key}
                                                style={{
                                                  height: '38px',
                                                  minHeight: '38px',
                                                  display: 'flex',
                                                  alignItems: 'center',
                                                  justifyContent: 'space-between',
                                                  gap: '8px',
                                                  padding: '0 4px',
                                                  borderBottom: '1px solid #f1f5f9',
                                                  boxSizing: 'border-box'
                                                }}
                                              >
                                                <span
                                                  title={mGroup.label}
                                                  style={{
                                                    fontSize: '0.78rem',
                                                    fontWeight: 700,
                                                    color: '#1e293b',
                                                    overflow: 'hidden',
                                                    textOverflow: 'ellipsis',
                                                    whiteSpace: 'nowrap',
                                                    flex: 1,
                                                    minWidth: 0
                                                  }}
                                                >
                                                  {mGroup.label}
                                                </span>
                                                <button
                                                  type="button"
                                                  data-unit-dropdown-trigger="true"
                                                  onClick={(e) => {
                                                    e.preventDefault();
                                                    e.stopPropagation();
                                                    if (isDropdownOpen) {
                                                      setOpenUnitDropdown(null);
                                                      return;
                                                    }
                                                    const rect = e.currentTarget.getBoundingClientRect();
                                                    const estimatedHeight = Math.min(180, (mGroup.availableUnits.length * 34) + 12);
                                                    const spaceBelow = window.innerHeight - rect.bottom;
                                                    const openUp = spaceBelow < estimatedHeight + 12 && rect.top > estimatedHeight + 12;
                                                    const menuWidth = Math.max(rect.width, 96);
                                                    const leftPos = Math.max(8, Math.min(rect.right - menuWidth, window.innerWidth - menuWidth - 8));
                                                    setOpenUnitDropdown({
                                                      key: mGroup.key,
                                                      top: openUp ? rect.top - 4 : rect.bottom + 4,
                                                      left: leftPos,
                                                      minWidth: menuWidth,
                                                      openUp
                                                    });
                                                  }}
                                                  style={{
                                                    height: '28px',
                                                    minWidth: '76px',
                                                    maxWidth: '96px',
                                                    padding: '0 8px 0 10px',
                                                    background: isDropdownOpen ? '#eff6ff' : '#ffffff',
                                                    border: isDropdownOpen ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                                                    color: isDropdownOpen ? '#1d4ed8' : '#0f2c59',
                                                    fontSize: '0.75rem',
                                                    fontWeight: 700,
                                                    cursor: 'pointer',
                                                    display: 'inline-flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'space-between',
                                                    gap: '6px',
                                                    flexShrink: 0,
                                                    boxShadow: isDropdownOpen ? '0 0 0 2px rgba(37, 99, 235, 0.14)' : '0 1px 2px rgba(15, 23, 42, 0.04)',
                                                    transition: 'all 0.15s ease',
                                                    outline: 'none'
                                                  }}
                                                  onMouseEnter={(e) => {
                                                    if (!isDropdownOpen) {
                                                      e.currentTarget.style.background = '#f8faff';
                                                      e.currentTarget.style.borderColor = '#3b82f6';
                                                    }
                                                  }}
                                                  onMouseLeave={(e) => {
                                                    if (!isDropdownOpen) {
                                                      e.currentTarget.style.background = '#ffffff';
                                                      e.currentTarget.style.borderColor = '#cbd5e1';
                                                    }
                                                  }}
                                                >
                                                  <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                                                    {matchedUnit?.unit || matchedUnit?.name || ''}
                                                  </span>
                                                  <svg
                                                    viewBox="0 0 24 24"
                                                    fill="none"
                                                    stroke="currentColor"
                                                    strokeWidth="2.5"
                                                    strokeLinecap="round"
                                                    strokeLinejoin="round"
                                                    width="11"
                                                    height="11"
                                                    style={{
                                                      flexShrink: 0,
                                                      opacity: 0.8,
                                                      transform: isDropdownOpen ? 'rotate(180deg)' : 'rotate(0deg)',
                                                      transition: 'transform 0.16s ease'
                                                    }}
                                                  >
                                                    <polyline points="6 9 12 15 18 9" />
                                                  </svg>
                                                </button>

                                                {isDropdownOpen && openUnitDropdown && createPortal(
                                                  <div
                                                    data-unit-dropdown-list="true"
                                                    style={{
                                                      position: 'fixed',
                                                      top: `${openUnitDropdown.top}px`,
                                                      left: `${openUnitDropdown.left}px`,
                                                      transform: openUnitDropdown.openUp ? 'translateY(-100%)' : 'none',
                                                      minWidth: `${openUnitDropdown.minWidth}px`,
                                                      maxHeight: '180px',
                                                      overflowY: 'auto',
                                                      scrollbarWidth: 'thin',
                                                      background: '#ffffff',
                                                      border: '1px solid #cbd5e1',
                                                      borderRadius: '8px',
                                                      boxShadow: '0 12px 28px -4px rgba(15, 23, 42, 0.2), 0 4px 10px -2px rgba(15, 23, 42, 0.08)',
                                                      padding: '4px',
                                                      zIndex: 999999,
                                                      display: 'flex',
                                                      flexDirection: 'column',
                                                      gap: '2px',
                                                      fontFamily: "'Montserrat', 'Century Gothic', Arial, sans-serif",
                                                      boxSizing: 'border-box'
                                                    }}
                                                  >
                                                    {mGroup.availableUnits.map(u => {
                                                      const uVal = String(u.id ?? u.unit);
                                                      const isOptSelected = uVal === selectVal;
                                                      return (
                                                        <button
                                                          key={uVal}
                                                          type="button"
                                                          onClick={(e) => {
                                                            e.preventDefault();
                                                            e.stopPropagation();
                                                            setDraftUnitMap(prev => {
                                                              const next = { ...prev };
                                                              mGroup.items.forEach(item => {
                                                                const uKey = getMetricItemUnitKey(item);
                                                                const mKey = String(item?.data_type || item?.clave_mqtt || item?.tipo || '').trim().toLowerCase();
                                                                const targetKey = uKey || mKey;
                                                                if (targetKey) next[targetKey] = u;
                                                              });
                                                              return next;
                                                            });
                                                            setOpenUnitDropdown(null);
                                                          }}
                                                          style={{
                                                            width: '100%',
                                                            border: 'none',
                                                            borderRadius: '6px',
                                                            padding: '6px 10px',
                                                            background: isOptSelected ? '#eff6ff' : 'transparent',
                                                            color: isOptSelected ? '#1d4ed8' : '#334155',
                                                            fontSize: '0.78rem',
                                                            fontWeight: isOptSelected ? 800 : 600,
                                                            cursor: 'pointer',
                                                            display: 'flex',
                                                            alignItems: 'center',
                                                            justifyContent: 'space-between',
                                                            gap: '10px',
                                                            textAlign: 'left',
                                                            transition: 'background 0.12s ease, color 0.12s ease',
                                                            boxSizing: 'border-box'
                                                          }}
                                                          onMouseEnter={(e) => {
                                                            if (!isOptSelected) {
                                                              e.currentTarget.style.background = '#f1f5f9';
                                                              e.currentTarget.style.color = '#0f2c59';
                                                            }
                                                          }}
                                                          onMouseLeave={(e) => {
                                                            if (!isOptSelected) {
                                                              e.currentTarget.style.background = 'transparent';
                                                              e.currentTarget.style.color = '#334155';
                                                            }
                                                          }}
                                                        >
                                                          <span>{u.unit || u.name}</span>
                                                          {isOptSelected && (
                                                            <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" width="12" height="12" style={{ flexShrink: 0 }}>
                                                              <polyline points="20 6 9 17 4 12" />
                                                            </svg>
                                                          )}
                                                        </button>
                                                      );
                                                    })}
                                                  </div>,
                                                  document.body
                                                )}
                                              </div>
                                            );
                                          })}
                                        </div>
                                      )}
                                    </div>
                                  )}
                                </div>

                                {/* 4. Un solo botón Confirmar para Opciones de Vista + Cambio de Unidades */}
                                {(chartLayoutMode === 'multiple' || convertibleNodeMetrics.length > 0) && (
                                  <button
                                    type="button"
                                    onClick={handleConfirmMultiConfig}
                                    style={{
                                      marginTop: '2px',
                                      width: '100%',
                                      background: '#2563eb',
                                      color: '#ffffff',
                                      border: 'none',
                                      borderRadius: '6px',
                                      padding: '7px 12px',
                                      fontSize: '0.78rem',
                                      fontWeight: 700,
                                      cursor: 'pointer',
                                      boxShadow: '0 2px 4px rgba(37, 99, 235, 0.25)',
                                      transition: 'background 0.15s ease'
                                    }}
                                    onMouseEnter={(e) => { e.currentTarget.style.background = '#1d4ed8'; }}
                                    onMouseLeave={(e) => { e.currentTarget.style.background = '#2563eb'; }}
                                  >
                                    {language === 'en' ? 'Confirm' : 'Confirmar'}
                                  </button>
                                )}
                              </div>
                            )}
                          </div>
                        </div>

                      </div>
                    </div>
                  )}
                </div>

                {/* Si NO hay ningún nodo seleccionado, mostramos el mapa por defecto; si el usuario desmarca Mapa (o no hay nodos), mostramos el aviso */}
                {!nodoSeleccionado ? (
                  (!showInlineMap || nodosFiltrados.length === 0) ? (
                    <div className="empty-dashboard-prompt">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48" style={{ color: '#cbd5e1', marginBottom: '1rem' }}>
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <h4 style={{ margin: '0 0 8px 0', fontSize: '1.1rem', fontWeight: '800', color: '#0f172a' }}>
                        <EditableText textKey="map_select_device_title" defaultText={t("map.select_device_title", "Selecciona un dispositivo para iniciar la visualización")} />
                      </h4>
                      <p style={{ margin: 0, fontSize: '0.88rem', color: '#64748b', maxWidth: '420px', marginLeft: 'auto', marginRight: 'auto', lineHeight: '1.5' }}>
                        <EditableText textKey="map_select_device_desc" defaultText={t("map.select_device_desc", "Elige uno de los nodos de hardware de la categoría en el selector para cargar la telemetría y gráficos históricos.").replace('{{categoria}}', categoriaSeleccionada)} isTextArea={true} />
                      </p>
                    </div>
                  ) : null
                ) : selectedSensorFilter === null ? (
                  <div className="empty-dashboard-prompt" style={{ padding: '2.5rem 1.5rem', background: '#f8fafc', borderRadius: '16px', border: '1.5px dashed #cbd5e1', margin: '1rem 0' }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="#b91c1c" strokeWidth="1.8" width="42" height="42" style={{ marginBottom: '0.75rem' }}>
                      <circle cx="12" cy="12" r="9" />
                      <path d="M12 8v4" />
                      <path d="M12 16h.01" />
                    </svg>
                    <h4 style={{ margin: '0 0 8px 0', fontSize: '1.1rem', fontWeight: '800', color: '#0f2c59' }}>
                      Selecciona una opción de sensor para visualizar las métricas y gráficos
                    </h4>
                    <p style={{ margin: 0, fontSize: '0.88rem', color: '#64748b', maxWidth: '460px', marginLeft: 'auto', marginRight: 'auto', lineHeight: '1.5' }}>
                      Elige <strong style={{ color: '#b91c1c' }}>"Todos"</strong> para ver todas las métricas del nodo juntas o selecciona un sensor individual en el menú de arriba.
                    </p>
                  </div>
                ) : (
                  <>
                    {/* Grid de Tarjetas de Lecturas / Tabla Resumen en Modo 'varias' */}
                    {nodoSeleccionado && nodoSeleccionado.lecturas && (() => {
                      if (isLayoutTransitioning) {
                        return (
                          <div style={{
                            width: '100%',
                            minHeight: maxKPIHeight ? `${maxKPIHeight}px` : '240px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            padding: '3.5rem 0',
                            marginBottom: '1.5rem'
                          }}>
                            <svg style={{ animation: 'chart-spin 0.75s linear infinite' }} viewBox="0 0 24 24" fill="none" width="38" height="38">
                              <circle cx="12" cy="12" r="10" stroke="#e2e8f0" strokeWidth="3" />
                              <path d="M12 2a10 10 0 0 1 10 10" stroke="#2563eb" strokeWidth="3" strokeLinecap="round" />
                            </svg>
                          </div>
                        );
                      }

                      const isVariableActive = (itemOrKey) => {
                        return isLecturaActive(itemOrKey, activeVariables);
                      };

                      // Detectar si una plantilla está diseñada para sensor compuesto (múltiples métricas juntas)
                      const isCompositePlantilla = (p) => {
                        if (!p || !p.html_code) return false;
                        const html = p.html_code;
                        return /\{\{(VALOR|PCT|UNIDAD|VALUE):[a-zA-Z0-9_\-\.\s]+(?::[0-9.]+)?\}\}/i.test(html) ||
                          html.includes('<!-- composite') ||
                          html.includes('data-composite') ||
                          html.includes('multiValues');
                      };

                      // Detectar si una lectura específica pertenece a una plantilla compuesta
                      const lecturaMatchesPlantilla = (item, plantilla) => {
                        if (!item || !plantilla || !plantilla.html_code) return false;
                        if (item.plantilla_id && plantilla.id && String(item.plantilla_id) === String(plantilla.id)) {
                          return true;
                        }
                        if (item.plantilla && plantilla.id && String(item.plantilla.id) === String(plantilla.id)) {
                          return true;
                        }
                        const html = plantilla.html_code.toLowerCase();
                        const dt = (item.data_type || '').toLowerCase();
                        const al = (item.alias || '').toLowerCase();
                        const cm = (item.clave_mqtt || '').toLowerCase();
                        const tp = (item.tipo || '').toLowerCase();
                        const tpes = (item.tipo_es || '').toLowerCase();
                        const tpen = (item.tipo_en || '').toLowerCase();
                        return Boolean(
                          (dt && (html.includes(`:${dt}}`) || html.includes(`:${dt}:`))) ||
                          (al && (html.includes(`:${al}}`) || html.includes(`:${al}:`))) ||
                          (cm && (html.includes(`:${cm}}`) || html.includes(`:${cm}:`))) ||
                          (tp && (html.includes(`:${tp}}`) || html.includes(`:${tp}:`))) ||
                          (tpes && (html.includes(`:${tpes}}`) || html.includes(`:${tpes}:`))) ||
                          (tpen && (html.includes(`:${tpen}}`) || html.includes(`:${tpen}:`)))
                        );
                      };

                      let activeLecturasList = [];
                      if (chartLayoutMode === 'multiple') {
                        const baseLecturas = selectedSensorFilter && selectedSensorFilter !== 'all'
                          ? nodoSeleccionado.lecturas.filter(l => getSensorName(l) === selectedSensorFilter)
                          : nodoSeleccionado.lecturas;

                        // En modo varias (sin filtro de unidad forzado), agrupar únicamente las métricas que pertenezcan a una plantilla compuesta
                        if (!isByUnitMode) {
                          const processedCompositeKeys = new Set();

                          // 1. Recopilar todas las plantillas compuestas asignadas a métricas o al nodo
                          const compositePlantillas = [];
                          nodoSeleccionado.lecturas.forEach(item => {
                            if (item.plantilla && isCompositePlantilla(item.plantilla)) {
                              if (!compositePlantillas.some(cp => (cp.id && cp.id === item.plantilla.id) || cp.nombre === item.plantilla.nombre)) {
                                compositePlantillas.push(item.plantilla);
                              }
                            }
                          });
                          if (nodoSeleccionado?.plantilla && isCompositePlantilla(nodoSeleccionado.plantilla)) {
                            if (!compositePlantillas.some(cp => (cp.id && cp.id === nodoSeleccionado.plantilla.id) || cp.nombre === nodoSeleccionado.plantilla.nombre)) {
                              compositePlantillas.push(nodoSeleccionado.plantilla);
                            }
                          }

                          // 2. Procesar cada lectura: Agrupar respetando el subtopic para que cada subtema tenga su propia tarjeta KPI combinada
                          baseLecturas.forEach(l => {
                            const sName = getSensorName(l) || 'General';
                            const sub = String(l.subtopic || '').trim().replace(/^\/+|\/+$/g, '');
                            const groupIdentifier = sub || sName;
                            const matchedPlantilla = compositePlantillas.find(cp => lecturaMatchesPlantilla(l, cp));

                            if (matchedPlantilla) {
                              const compKey = `comp_${groupIdentifier}_${matchedPlantilla.id || matchedPlantilla.nombre || 'def'}`;
                              if (!processedCompositeKeys.has(compKey)) {
                                processedCompositeKeys.add(compKey);
                                const matchedReadings = nodoSeleccionado.lecturas.filter(item => {
                                  const itemSub = String(item.subtopic || '').trim().replace(/^\/+|\/+$/g, '');
                                  const sameSubOrSensor = (sub || itemSub) ? (itemSub === sub) : (getSensorName(item) === sName);
                                  return sameSubOrSensor && lecturaMatchesPlantilla(item, matchedPlantilla);
                                });
                                activeLecturasList.push({
                                  ...matchedReadings[0],
                                  data_type: `composite_sensor_${groupIdentifier.replace(/[^a-zA-Z0-9_-]/g, '_')}_${matchedPlantilla.id || 'comp'}`,
                                  isCompositeSensor: true,
                                  plantilla: matchedPlantilla,
                                  sensorLecturas: matchedReadings.length > 0 ? matchedReadings : [l],
                                  sensor: sName,
                                  subtopic: sub || sName,
                                  tipo: matchedPlantilla.nombre || groupIdentifier,
                                  tipo_es: matchedPlantilla.nombre || groupIdentifier,
                                  tipo_en: matchedPlantilla.nombre || groupIdentifier,
                                  alias: matchedPlantilla.nombre || groupIdentifier
                                });
                              }
                            } else {
                              // Si es una métrica string sin plantilla propia, se omite de las tarjetas
                              if (isStringMetric(l, metricasPresets) && !l.plantilla && !l.plantilla_id) {
                                return;
                              }
                              // Métricas que no pertenecen a la plantilla compuesta: se muestran por separado
                              activeLecturasList.push(l);
                            }
                          });
                        } else {
                          activeLecturasList = baseLecturas;
                        }
                      } else {
                        // Modo Individual ('single'): Cada métrica individual con su tarjeta por defecto (excluyendo métricas string/dummy)
                        const baseLecturas = (selectedSensorFilter && selectedSensorFilter !== 'all')
                          ? nodoSeleccionado.lecturas.filter(l => getSensorName(l) === selectedSensorFilter)
                          : nodoSeleccionado.lecturas;
                        activeLecturasList = baseLecturas.filter(l => isVariableActive(l) && !isStringMetric(l, metricasPresets));
                      }

                      const isSingleCard = activeLecturasList.length === 1;

                      // La opción "Mostrar fecha y hora" solo aplica al modo múltiple; el modo individual mantiene su fecha/hora normal
                      const shouldShowCardDateTime = chartLayoutMode === 'multiple' ? showMultiDateTime : true;

                      // Función aux para renderizar 1 tarjeta KPI individual o compuesta
                      const renderKPICardItem = (l) => {
                        const theme = getTheme(l.data_type, l.icono);
                        const isSignalAlive = lastLivePacketTime.current > 0
                          ? (Date.now() - lastLivePacketTime.current < 600000)
                          : true;
                        const isCardLive = getCardLiveMode(l, l.data_type) && isSignalAlive;
                        let liveVal = generarValorLive(l, isCardLive);
                        let rawFecha = getFechaForLectura(l, isCardLive);

                        // Sincronizar valor y fecha con el último punto real de la gráfica cuando no es tarjeta compuesta
                        if (!l.isCompositeSensor) {
                          const chartPts = getEffectiveChartHistory(isCardLive);
                          if (Array.isArray(chartPts) && chartPts.length > 0) {
                            const cKeys = getCandidateKeysForLectura(l);
                            if (l.data_type && !cKeys.includes(l.data_type)) cKeys.push(l.data_type);
                            for (let idx = chartPts.length - 1; idx >= 0; idx--) {
                              const pt = chartPts[idx];
                              if (!pt) continue;
                              const matchedVal = cKeys.map(k => pt[k]).find(v => v !== undefined && v !== null && v !== '' && !isNaN(parseFloat(v)));
                              if (matchedVal !== undefined) {
                                liveVal = matchedVal;
                                rawFecha = pt.dateTime || pt.created_at || pt.time || pt.timestamp || rawFecha;
                                break;
                              }
                            }
                          }
                        }

                        let timestamp = formatTimestampCard(rawFecha);
                        if ((!timestamp || timestamp === '--' || liveVal === '--') && Array.isArray(l.sensorLecturas)) {
                          for (const item of l.sensorLecturas) {
                            const itemF = formatTimestampCard(getFechaForLectura(item, isCardLive));
                            if (itemF && itemF !== '--') {
                              timestamp = itemF;
                              break;
                            }
                          }
                        }

                        const baseThresholdUnit = (l.unidad || l.unit || '').trim() || '°C';

                        const minExpRaw = (l.minExpected !== undefined && l.minExpected !== null && l.minExpected !== '')
                          ? parseFloat(l.minExpected)
                          : (l.min_expected !== undefined && l.min_expected !== null && l.min_expected !== '')
                            ? parseFloat(l.min_expected)
                            : null;

                        const maxExpRaw = (l.maxExpected !== undefined && l.maxExpected !== null && l.maxExpected !== '')
                          ? parseFloat(l.maxExpected)
                          : (l.max_expected !== undefined && l.max_expected !== null && l.max_expected !== '')
                            ? parseFloat(l.max_expected)
                            : null;

                        const { valStr: convertedValStr, unitStr: convertedUnitStr } = resolveConvertedValueAndUnit(liveVal, l, selectedUnitMap, metricasPresets);
                        const numVal = parseFloat(convertedValStr);

                        const valInNodeUnitRes = resolveConvertedValueAndUnit(liveVal, l, null, metricasPresets);
                        const valInNodeUnit = parseFloat(valInNodeUnitRes.valStr);

                        let outWarning = null;

                        if (liveVal !== '--' && !isNaN(valInNodeUnit)) {
                          if (minExpRaw !== null && !isNaN(minExpRaw) && valInNodeUnit < minExpRaw) {
                            outWarning = {
                              type: 'min',
                              msg: isEn ? "Value is lower than minimum" : "El valor es más bajo del mínimo"
                            };
                          } else if (maxExpRaw !== null && !isNaN(maxExpRaw) && valInNodeUnit > maxExpRaw) {
                            outWarning = {
                              type: 'max',
                              msg: isEn ? "Value is higher than maximum" : "El valor es más alto del máximo"
                            };
                          }
                        }

                        const isCardStringOnly = l.isCompositeSensor && Array.isArray(l.sensorLecturas) && l.sensorLecturas.length > 0
                          ? l.sensorLecturas.every(item => isStringMetric(item, metricasPresets))
                          : isStringMetric(l, metricasPresets);

                        // La plantilla personalizada sólo se aplica en 'multiple' (Modo Varias). En 'single' (Individuales) se usan tarjetas KPI por defecto.
                        const activePlantilla = (chartLayoutMode === 'multiple' && !isByUnitMode) ? (l.plantilla || nodoSeleccionado?.plantilla) : null;
                        if (activePlantilla?.html_code) {
                          const sensorName = getSensorName(l);
                          const metricName = language === 'en' ? (l.tipo_en || l.nombre_en || l.tipo) : (l.tipo_es || l.tipo);

                          // Construir mapa multiValues con todos los valores convertidos a la unidad seleccionada por el usuario
                          const multiValues = {};
                          const sourceLecturas = l.sensorLecturas || nodoSeleccionado.lecturas || [];
                          sourceLecturas.forEach(item => {
                            const itemLiveVal = generarValorLive(item, isCardLive);
                            const { valStr: itemValStr, unitStr: itemUnitStr } = resolveConvertedValueAndUnit(itemLiveVal, item, selectedUnitMap, metricasPresets);
                            const itemRawFecha = getFechaForLectura(item, isCardLive);
                            const itemFecha = formatTimestampCard(itemRawFecha);
                            const entry = {
                              valor: itemValStr,
                              unidad: itemUnitStr,
                              raw: itemLiveVal,
                              data_type: item.data_type,
                              alias: item.alias,
                              tipo: item.tipo,
                              fecha: itemFecha,
                              metricItem: item
                            };
                            if (item.data_type) {
                              multiValues[item.data_type] = entry;
                              multiValues[item.data_type.toLowerCase()] = entry;
                              multiValues[item.data_type.replace(/[^a-zA-Z0-9]/g, '').toLowerCase()] = entry;
                            }
                            if (item.alias) {
                              multiValues[item.alias] = entry;
                              multiValues[item.alias.toLowerCase()] = entry;
                            }
                            if (item.clave_mqtt) {
                              multiValues[item.clave_mqtt] = entry;
                              multiValues[item.clave_mqtt.toLowerCase()] = entry;
                            }
                            if (item.tipo) {
                              multiValues[item.tipo.toLowerCase()] = entry;
                            }
                            if (item.tipo_es) {
                              multiValues[item.tipo_es.toLowerCase()] = entry;
                            }
                            if (item.tipo_en) {
                              multiValues[item.tipo_en.toLowerCase()] = entry;
                            }
                          });

                          const cardSubtopic = l.subtopic || (l.sensorLecturas && l.sensorLecturas[0]?.subtopic) || '';
                          const subClean = String(cardSubtopic || '').trim().replace(/^\/+|\/+$/g, '').toLowerCase();

                          // Buscar si el payload MQTT trajo una clave 'sensor' o 'Sensor' para este subtopic
                          let liveSensorVal = (multiValues['sensor']?.valor && multiValues['sensor'].valor !== sensorName)
                            ? multiValues['sensor'].valor
                            : null;

                          const candidateSensorKeys = [
                            `${subClean}/sensor`,
                            `${subClean}::sensor`,
                            `sensor_${subClean}`,
                            `${subClean}/Sensor`,
                            `Sensor_${subClean}`,
                            `sensor`
                          ];

                          if (isCardLive && !liveSensorVal && liveBuffer && liveBuffer.length > 0) {
                            for (let i = liveBuffer.length - 1; i >= 0; i--) {
                              const pkt = liveBuffer[i];
                              if (pkt) {
                                for (const k of candidateSensorKeys) {
                                  if (pkt[k] !== undefined && pkt[k] !== null && String(pkt[k]).trim() && String(pkt[k]).trim() !== sensorName) {
                                    liveSensorVal = String(pkt[k]).trim();
                                    break;
                                  }
                                }
                                if (liveSensorVal) break;
                              }
                            }
                          }

                          if (!liveSensorVal && valoresUltimos) {
                            for (const k of candidateSensorKeys) {
                              if (valoresUltimos[k]?.valor !== undefined && valoresUltimos[k]?.valor !== null && String(valoresUltimos[k].valor).trim() !== sensorName) {
                                liveSensorVal = String(valoresUltimos[k].valor).trim();
                                break;
                              }
                            }
                          }

                          const finalSensorDisplay = liveSensorVal || sensorName;
                          multiValues['sensor'] = { valor: finalSensorDisplay, unidad: '' };
                          multiValues['subtopic'] = { valor: cardSubtopic || sensorName, unidad: '' };
                          multiValues['subtopico'] = { valor: cardSubtopic || sensorName, unidad: '' };

                          return (
                            <div
                              key={l.data_type}
                              ref={el => { if (el) kpiCardRefs.current[l.data_type] = el; }}
                              style={{
                                width: '100%',
                                height: chartLayoutMode === 'multiple' ? `${STANDARD_KPI_CARD_HEIGHT}px` : '100%',
                                minHeight: chartLayoutMode === 'multiple' ? `${STANDARD_KPI_CARD_HEIGHT}px` : 'auto',
                                maxHeight: chartLayoutMode === 'multiple' ? `${STANDARD_KPI_CARD_HEIGHT}px` : 'none',
                                display: 'flex',
                                flexDirection: 'column',
                                boxSizing: 'border-box'
                              }}
                            >
                              <KPICardRenderer
                                plantilla={activePlantilla}
                                metricItem={l}
                                selectedUnitMap={selectedUnitMap}
                                setSelectedUnitMap={null}
                                presets={metricasPresets}
                                isEn={language === 'en'}
                                isLive={isCardLive}
                                minHeight={chartLayoutMode === 'multiple' ? STANDARD_KPI_CARD_HEIGHT : undefined}
                                showDateTime={shouldShowCardDateTime && !isCardStringOnly}
                                injectAutoDateTime={chartLayoutMode === 'multiple' && !isCardStringOnly}
                                data={{
                                  valor: convertedValStr,
                                  unidad: convertedUnitStr,
                                  raw_valor: liveVal,
                                  sensor: finalSensorDisplay,
                                  subtopic: cardSubtopic || sensorName,
                                  variable: metricName,
                                  fecha: timestamp,
                                  nodo_nombre: nodoSeleccionado.nombre,
                                  latitud: nodoSeleccionado?.latitud || nodoSeleccionado?.location?.latitud || nodoSeleccionado?.ubicacion?.latitud || '-0.95067',
                                  longitud: nodoSeleccionado?.longitud || nodoSeleccionado?.location?.longitud || nodoSeleccionado?.ubicacion?.longitud || '-80.74526',
                                  lat: nodoSeleccionado?.latitud || nodoSeleccionado?.location?.latitud || nodoSeleccionado?.ubicacion?.latitud || '-0.95067',
                                  lon: nodoSeleccionado?.longitud || nodoSeleccionado?.location?.longitud || nodoSeleccionado?.ubicacion?.longitud || '-80.74526',
                                  icono: l.icono,
                                  estado: outWarning ? (outWarning.type === 'min' ? 'Bajo' : 'Alto') : 'Óptimo',
                                  multiValues: multiValues
                                }}
                              />
                            </div>
                          );
                        }

                        return (
                          <div
                            key={l.data_type}
                            ref={el => { if (el) kpiCardRefs.current[l.data_type] = el; }}
                            className="public-reading-card"
                            style={{
                              position: 'relative',
                              background: (chartLayoutMode === 'multiple' && !isByUnitMode) ? '#ffffff' : `linear-gradient(135deg, ${theme.bg || '#ffffff'}, #ffffff)`,
                              border: chartLayoutMode === 'multiple' ? '1.5px solid #cbd5e1' : `1.5px solid ${theme.hex}33`,
                              borderRadius: '16px',
                              padding: '0.8rem 0.65rem 0.7rem 0.65rem',
                              overflow: 'hidden',
                              boxShadow: chartLayoutMode === 'multiple' ? '0 4px 14px rgba(0, 0, 0, 0.05), 0 1px 3px rgba(0, 0, 0, 0.03)' : '0 4px 15px rgba(15, 44, 89, 0.04)',
                              transition: 'all 0.25s ease',
                              maxWidth: isSingleCard ? '420px' : 'none',
                              width: '100%',
                              height: chartLayoutMode === 'multiple' ? `${STANDARD_KPI_CARD_HEIGHT}px` : '100%',
                              minHeight: chartLayoutMode === 'multiple' ? `${STANDARD_KPI_CARD_HEIGHT}px` : 'auto',
                              maxHeight: chartLayoutMode === 'multiple' ? `${STANDARD_KPI_CARD_HEIGHT}px` : 'none',
                              boxSizing: 'border-box',
                              display: 'flex',
                              flexDirection: 'column',
                              justifyContent: 'space-between',
                              alignItems: 'center',
                              textAlign: 'center'
                            }}
                          >
                            {/* Modo Clásico (Individual): Triángulo de alerta arriba derecha + Ícono marca de agua abajo derecha */}
                            {chartLayoutMode !== 'multiple' && outWarning && liveVal !== '--' && (
                              <span
                                title={
                                  outWarning.type === 'max'
                                    ? (isEn ? 'Value exceeded expected maximum' : 'El valor sobrepasó el máximo esperado')
                                    : (isEn ? 'Value is below expected minimum' : 'El valor es inferior al mínimo esperado')
                                }
                                style={{
                                  position: 'absolute',
                                  top: '10px',
                                  right: '12px',
                                  zIndex: 5,
                                  cursor: 'help',
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center'
                                }}
                              >
                                <svg viewBox="0 0 24 24" width="22" height="22" fill="none">
                                  <path
                                    d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"
                                    fill={outWarning.type === 'max' ? '#dc2626' : '#2563eb'}
                                    stroke={outWarning.type === 'max' ? '#991b1b' : '#1d4ed8'}
                                    strokeWidth="1.5"
                                    strokeLinejoin="round"
                                  />
                                  <path
                                    d="M9.8 10.2a2.2 2.2 0 0 1 4.28.7c0 1.45-2.18 2.15-2.18 2.15"
                                    stroke="#ffffff"
                                    strokeWidth="2"
                                    strokeLinecap="round"
                                    strokeLinejoin="round"
                                  />
                                  <circle cx="12" cy="16.8" r="1.15" fill="#ffffff" />
                                </svg>
                              </span>
                            )}

                            {chartLayoutMode !== 'multiple' && (() => {
                              const symbolUrl = getMetricSymbolUrl(l);
                              return (
                                <div
                                  style={{
                                    position: 'absolute',
                                    right: '10px',
                                    bottom: '8px',
                                    opacity: 0.14,
                                    pointerEvents: 'none',
                                    width: '64px',
                                    height: '64px',
                                    display: 'flex',
                                    alignItems: 'center',
                                    justifyContent: 'center',
                                    zIndex: 1
                                  }}
                                >
                                  {symbolUrl ? (
                                    <img
                                      src={symbolUrl}
                                      alt=""
                                      style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                                      onError={(e) => {
                                        e.target.onerror = null;
                                        e.target.style.display = 'none';
                                        if (e.target.nextSibling) e.target.nextSibling.style.display = 'block';
                                      }}
                                    />
                                  ) : null}
                                  <svg viewBox="0 0 24 24" fill="none" stroke={theme.hex || '#4A4A49'} strokeWidth="1.8" width="52" height="52" style={{ display: symbolUrl ? 'none' : 'block' }}>
                                    {theme.icon}
                                  </svg>
                                </div>
                              );
                            })()}

                            {/* Cabecera: Título + Sensor */}
                            {(() => {
                              const sensorName = getSensorName(l);
                              const metricName = language === 'en' ? (l.tipo_en || l.nombre_en || l.tipo) : (l.tipo_es || l.tipo);
                              return (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '4px', width: '100%', flexShrink: 0, position: 'relative', zIndex: 2 }}>
                                  <span style={{ fontSize: '0.84rem', fontWeight: 800, textTransform: 'uppercase', letterSpacing: '0.04em', color: '#334155', lineHeight: 1.2 }}>
                                    {metricName}
                                  </span>
                                  {sensorName && (
                                    <span
                                      title={(l.description || l.descripcion) || undefined}
                                      style={{
                                        fontSize: '0.73rem',
                                        fontWeight: 600,
                                        color: '#64748b',
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        gap: '5px',
                                        lineHeight: 1.2
                                      }}
                                    >
                                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="12" height="12" style={{ flexShrink: 0, display: 'block', opacity: 0.78 }}>
                                        <rect x="4" y="4" width="16" height="16" rx="3" />
                                        <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.18" />
                                        <line x1="12" y1="1" x2="12" y2="4" strokeLinecap="round" />
                                        <line x1="12" y1="20" x2="12" y2="23" strokeLinecap="round" />
                                        <line x1="1" y1="12" x2="4" y2="12" strokeLinecap="round" />
                                        <line x1="20" y1="12" x2="23" y2="12" strokeLinecap="round" />
                                      </svg>
                                      <span style={{ lineHeight: 1.2, display: 'inline-block' }}>{sensorName}</span>
                                    </span>
                                  )}
                                </div>
                              );
                            })()}

                            {/* Medidor Semicircular Grueso + Valor Central + Alerta (solo Bajo / Alto) */}
                            {(() => {
                              const { valStr: convertedValStr, unitStr: convertedUnitStr } = resolveConvertedValueAndUnit(liveVal, l, selectedUnitMap, metricasPresets);
                              const parsedVal = parseFloat(convertedValStr);
                              const hasValue = convertedValStr !== '--' && !isNaN(parsedVal);

                              const minExpRes = (minExpRaw !== null && !isNaN(minExpRaw)) ? resolveConvertedValueAndUnit(minExpRaw, l, selectedUnitMap, metricasPresets, true) : null;
                              const maxExpRes = (maxExpRaw !== null && !isNaN(maxExpRaw)) ? resolveConvertedValueAndUnit(maxExpRaw, l, selectedUnitMap, metricasPresets, true) : null;
                              const minExpConv = (minExpRes && minExpRes.valStr !== '--' && !isNaN(parseFloat(minExpRes.valStr))) ? parseFloat(minExpRes.valStr) : null;
                              const maxExpConv = (maxExpRes && maxExpRes.valStr !== '--' && !isNaN(parseFloat(maxExpRes.valStr))) ? parseFloat(maxExpRes.valStr) : null;

                              let pct = 0;
                              let rawRatio = null;
                              let rangeMinLabel = null;
                              let rangeMaxLabel = null;
                              const unitClean = (convertedUnitStr || '').trim();

                              if (minExpConv !== null && maxExpConv !== null && maxExpConv > minExpConv) {
                                rawRatio = hasValue ? (parsedVal - minExpConv) / (maxExpConv - minExpConv) : null;
                                pct = hasValue ? Math.max(0.03, Math.min(1, rawRatio)) : 0;
                                rangeMinLabel = `${minExpRes.valStr}`;
                                rangeMaxLabel = `${maxExpRes.valStr}`;
                              } else if (unitClean === '%') {
                                rawRatio = hasValue ? parsedVal / 100 : null;
                                pct = hasValue ? Math.max(0.03, Math.min(1, rawRatio)) : 0;
                                rangeMinLabel = '0';
                                rangeMaxLabel = '100';
                              } else if (maxExpConv !== null && maxExpConv > 0) {
                                rawRatio = hasValue ? parsedVal / maxExpConv : null;
                                pct = hasValue ? Math.max(0.03, Math.min(1, rawRatio)) : 0;
                                rangeMinLabel = '0';
                                rangeMaxLabel = `${maxExpRes.valStr}`;
                              } else {
                                pct = hasValue ? 0.5 : 0;
                                rawRatio = hasValue ? 0.5 : null;
                              }

                              // Espectro continuo de 7 tonos según el valor: Azul -> Celeste -> Turquesa -> Verde -> Amarillo -> Naranja -> Rojo
                              const lerpColor = (hexA, hexB, t) => {
                                const clamped = Math.max(0, Math.min(1, t));
                                const a = parseInt(hexA.slice(1), 16);
                                const b = parseInt(hexB.slice(1), 16);
                                const r = Math.round(((a >> 16) & 255) + (((b >> 16) & 255) - ((a >> 16) & 255)) * clamped);
                                const g = Math.round(((a >> 8) & 255) + (((b >> 8) & 255) - ((a >> 8) & 255)) * clamped);
                                const bl = Math.round((a & 255) + ((b & 255) - (a & 255)) * clamped);
                                return `rgb(${r}, ${g}, ${bl})`;
                              };

                              const spectrumStops = [
                                { p: 0.00, hex: '#2563eb' }, // Azul
                                { p: 0.17, hex: '#0ea5e9' }, // Celeste
                                { p: 0.33, hex: '#14b8a6' }, // Turquesa
                                { p: 0.50, hex: '#16a34a' }, // Verde
                                { p: 0.67, hex: '#eab308' }, // Amarillo
                                { p: 0.85, hex: '#f97316' }, // Naranja
                                { p: 1.00, hex: '#dc2626' }  // Rojo
                              ];

                              const getSpectrumColor = (ratio) => {
                                const clamped = Math.max(0, Math.min(1, ratio));
                                for (let i = 0; i < spectrumStops.length - 1; i++) {
                                  const curr = spectrumStops[i];
                                  const next = spectrumStops[i + 1];
                                  if (clamped >= curr.p && clamped <= next.p) {
                                    const localT = (clamped - curr.p) / (next.p - curr.p);
                                    return lerpColor(curr.hex, next.hex, localT);
                                  }
                                }
                                return spectrumStops[spectrumStops.length - 1].hex;
                              };

                              let accentColor = '#dce2ea';
                              if (hasValue) {
                                if (outWarning?.type === 'max' || (rawRatio !== null && rawRatio >= 1)) {
                                  accentColor = '#dc2626'; // Rojo
                                } else if (outWarning?.type === 'min' || (rawRatio !== null && rawRatio <= 0)) {
                                  accentColor = '#2563eb'; // Azul
                                } else if (rawRatio !== null) {
                                  accentColor = getSpectrumColor(rawRatio);
                                } else {
                                  accentColor = '#16a34a';
                                }
                              }

                              // Geometría semicircular con banda más ancha estilo THW Index (cx=160, cy=158, r=114, strokeWidth=42)
                              const cx = 160;
                              const cy = 158;
                              const r = 114;
                              const arcLen = Math.PI * r; // ~358.14
                              const dashOffset = arcLen * (1 - pct);

                              // Coordenadas de la línea indicadora oscura en el extremo del relleno
                              const theta = Math.PI * (1 - pct);
                              const tickInnerR = r - 27;
                              const tickOuterR = r + 21.5;
                              const tx1 = cx + tickInnerR * Math.cos(theta);
                              const ty1 = cy - tickInnerR * Math.sin(theta);
                              const tx2 = cx + tickOuterR * Math.cos(theta);
                              const ty2 = cy - tickOuterR * Math.sin(theta);

                              const valLength = String(convertedValStr).length + unitClean.length;
                              const dynamicFontSize = valLength > 9 ? '1.9rem' : '2.2rem';

                              // Solo mostrar alerta cuando sale del rango (Bajo o Alto); cuando está dentro del rango no se muestra "Óptimo"
                              const alertConfig = (hasValue && outWarning)
                                ? (outWarning.type === 'min'
                                  ? {
                                    label: language === 'en' ? 'Low' : 'Bajo',
                                    color: '#ffffff',
                                    bg: '#2563eb',
                                    border: '#1d4ed8',
                                    dot: '#ffffff',
                                    title: outWarning.msg
                                  }
                                  : {
                                    label: language === 'en' ? 'High' : 'Alto',
                                    color: '#ffffff',
                                    bg: '#dc2626',
                                    border: '#b91c1c',
                                    dot: '#ffffff',
                                    title: outWarning.msg
                                  })
                                : null;

                              if (chartLayoutMode !== 'multiple') {
                                return (
                                  <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100%', flex: '1 1 auto', minHeight: 0, padding: '0.5rem 0.25rem', position: 'relative', zIndex: 2 }}>
                                    {/* Valor principal + Unidad interactiva */}
                                    <div style={{ display: 'inline-flex', alignItems: 'baseline', justifyContent: 'center', gap: '6px', flexWrap: 'wrap' }}>
                                      <span className="notranslate" translate="no" style={{ fontSize: '2.35rem', fontWeight: 800, color: '#1e293b', lineHeight: 1.05, letterSpacing: '-0.02em' }}>
                                        {convertedValStr}
                                      </span>
                                      <span style={{ fontSize: '1.05rem', fontWeight: 700, color: '#475569' }}>
                                        <UnitSwitcherBadge
                                          metricItem={l}
                                          selectedUnitMap={selectedUnitMap}
                                          setSelectedUnitMap={setSelectedUnitMap}
                                          presets={metricasPresets}
                                          isEn={isEn}
                                          withParentheses={false}
                                          unitColor="#475569"
                                        />
                                      </span>
                                    </div>
                                  </div>
                                );
                              }

                              return (
                                <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', width: '100%', flex: '1 1 auto', minHeight: 0, gap: '4px', position: 'relative', zIndex: 2 }}>
                                  <div style={{ position: 'relative', width: '312px', maxWidth: '100%', display: 'flex', flexDirection: 'column', alignItems: 'center' }}>
                                    <svg viewBox="0 0 320 168" style={{ width: '100%', height: 'auto', display: 'block', overflow: 'visible' }}>
                                      {/* Pista base gruesa con bordes planos */}
                                      <path
                                        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
                                        fill="none"
                                        stroke="#dce2ea"
                                        strokeWidth="42"
                                        strokeLinecap="butt"
                                      />
                                      {/* Arco relleno activo */}
                                      <path
                                        d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
                                        fill="none"
                                        stroke={accentColor}
                                        strokeWidth="42"
                                        strokeLinecap="butt"
                                        strokeDasharray={arcLen}
                                        strokeDashoffset={dashOffset}
                                        style={{ transition: 'stroke-dashoffset 0.6s cubic-bezier(0.16, 1, 0.3, 1), stroke 0.35s ease' }}
                                      />
                                      {/* Línea indicadora oscura de precisión */}
                                      {hasValue && (
                                        <line
                                          x1={tx1}
                                          y1={ty1}
                                          x2={tx2}
                                          y2={ty2}
                                          stroke="#1e293b"
                                          strokeWidth="4"
                                          strokeLinecap="butt"
                                        />
                                      )}
                                    </svg>

                                    {/* Valor grande centrado dentro del arco (con auto-scroll horizontal si excede el ancho interno) */}
                                    <div
                                      style={{
                                        position: 'absolute',
                                        left: '58px',
                                        right: '58px',
                                        bottom: '8px',
                                        pointerEvents: 'none'
                                      }}
                                    >
                                      <AutoScrollKPIValue
                                        valueStr={convertedValStr}
                                        unitStr={unitClean}
                                        hasValue={hasValue}
                                        fontSize={dynamicFontSize}
                                      />
                                    </div>
                                  </div>

                                  {/* Etiquetas de mínimo y máximo alineadas bajo los extremos planos del arco */}
                                  {rangeMinLabel !== null && rangeMaxLabel !== null && (
                                    <div style={{ width: '312px', maxWidth: '100%', display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.78rem', fontWeight: 800, color: '#0f172a', padding: '0 32px', boxSizing: 'border-box', marginTop: '4px' }}>
                                      <span>{rangeMinLabel}</span>
                                      <span>{rangeMaxLabel}</span>
                                    </div>
                                  )}

                                  {/* Badge de alerta (solo Bajo / Alto cuando sale del rango) */}
                                  {alertConfig && (
                                    <span
                                      title={alertConfig.title || undefined}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        padding: '2.5px 10px',
                                        borderRadius: '4px',
                                        fontSize: '0.69rem',
                                        fontWeight: 800,
                                        letterSpacing: '0.04em',
                                        textTransform: 'uppercase',
                                        color: alertConfig.color,
                                        backgroundColor: alertConfig.bg,
                                        border: `1px solid ${alertConfig.border}`,
                                        marginTop: '6px',
                                        cursor: alertConfig.title ? 'help' : 'default'
                                      }}
                                    >
                                      <span style={{ width: '6px', height: '6px', borderRadius: '50%', backgroundColor: alertConfig.dot, flexShrink: 0 }} />
                                      {alertConfig.label}
                                    </span>
                                  )}
                                </div>
                              );
                            })()}

                            {/* Timestamp / Estado (reserva siempre el mismo espacio inferior para que el medidor no se mueva ni cambie al mostrar/ocultar fecha; oculto en tarjetas string) */}
                            <div
                              aria-hidden={!shouldShowCardDateTime || isCardStringOnly}
                              style={{
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: '5px',
                                fontSize: '0.72rem',
                                color: '#475569',
                                fontWeight: 700,
                                height: '24px',
                                paddingTop: '6px',
                                marginTop: '4px',
                                borderTop: (shouldShowCardDateTime && !isCardStringOnly && chartLayoutMode === 'multiple') ? '1px solid rgba(148, 163, 184, 0.22)' : '1px solid transparent',
                                width: '100%',
                                flexShrink: 0,
                                visibility: (shouldShowCardDateTime && !isCardStringOnly) ? 'visible' : 'hidden',
                                boxSizing: 'border-box'
                              }}
                            >
                              {shouldShowCardDateTime && !isCardStringOnly && (
                                liveVal === '--' ? (
                                  <span style={{ color: '#94a3b8', fontStyle: 'italic' }}>
                                    {language === 'en' ? 'No data received yet' : 'Aún sin datos recibidos'}
                                  </span>
                                ) : (
                                  <>
                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="12" height="12">
                                      <circle cx="12" cy="12" r="10" />
                                      <polyline points="12 6 12 12 16 12" />
                                    </svg>
                                    <span>{timestamp}</span>
                                  </>
                                )
                              )}
                            </div>
                          </div>
                        );
                      };

                      // MODO 'multiple': Renderizar Tabla Resumen + Tarjetas KPI en L invertida
                      if (chartLayoutMode === 'multiple') {
                        // Agrupar lecturas por sensor para la tabla resumen lateral (excluyendo métricas string/dummy como Pronóstico)
                        const rawSummaryLecturas = (selectedSensorFilter && selectedSensorFilter !== 'all')
                          ? nodoSeleccionado.lecturas.filter(l => getSensorName(l) === selectedSensorFilter)
                          : nodoSeleccionado.lecturas;
                        const summaryTableLecturas = rawSummaryLecturas.filter(l => !isStringMetric(l, metricasPresets));

                        const sensorGroups = {};
                        summaryTableLecturas.forEach(l => {
                          const sName = getSensorName(l) || (language === 'en' ? 'General' : 'General');
                          if (!sensorGroups[sName]) sensorGroups[sName] = [];
                          sensorGroups[sName].push(l);
                        });

                        // Si la tabla tiene pocas lecturas (<= 4, como en la Boya) o la lista activa tiene 2 o menos,
                        // se adapta la altura de la tabla a 1 sola tarjeta (320px) con 1 tarjeta al lado.
                        // Si tiene 5 o más lecturas, se usa la altura de 2 tarjetas (652px) con 2 tarjetas apiladas al lado.
                        const isCompactSummaryTable = summaryTableLecturas.length <= 4 || activeLecturasList.length <= 2;
                        const rightSideKPICount = isCompactSummaryTable ? 1 : Math.min(2, activeLecturasList.length);

                        const rightSideKPIs = activeLecturasList.slice(0, rightSideKPICount);
                        const overflowKPIs = activeLecturasList.slice(rightSideKPICount);
                        const tableFixedHeight = (rightSideKPIs.length <= 1) ? STANDARD_KPI_CARD_HEIGHT : ((2 * STANDARD_KPI_CARD_HEIGHT) + STANDARD_KPI_GAP);

                        return (
                          <div className="multi-layout-summary-container" style={{ width: '100%', marginBottom: '1.5rem' }}>
                            {showMultiSummaryTable ? (
                              <>
                                {/* Fila superior: Tabla de resumen a la izquierda (ocupa 2 columnas) + 2 tarjetas KPI a la derecha */}
                                <div className="multi-summary-top-grid" style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '1rem', alignItems: 'start' }}>
                                  {/* TABLA RESUMEN GENERAL ESTÁTICA ESTILO AMBIENT WEATHER (Ocupa 2 columnas de 3) */}
                                  <div className="multi-summary-table-box" style={{
                                    gridColumn: 'span 2',
                                    background: '#ffffff',
                                    border: '1.5px solid #cbd5e1',
                                    borderRadius: '16px',
                                    overflow: 'visible',
                                    boxShadow: '0 4px 18px rgba(15, 23, 42, 0.08), 0 1px 4px rgba(15, 23, 42, 0.04)',
                                    display: 'flex',
                                    flexDirection: 'column',
                                    height: `${tableFixedHeight}px`,
                                    maxHeight: `${tableFixedHeight}px`,
                                    boxSizing: 'border-box'
                                  }}>
                                    <div style={{ background: '#f8fafc', padding: '0.75rem 0.6rem 0.75rem 1.1rem', borderBottom: '1.5px solid #e2e8f0', borderRadius: '14px 14px 0 0', display: 'flex', alignItems: 'center', justifyContent: 'space-between', position: 'relative', flexShrink: 0, gap: '8px', minWidth: 0 }}>
                                      {/* Lado Izquierdo: SVG Nodo + Nombre del Nodo */}
                                      <span style={{ fontWeight: 800, fontSize: '0.92rem', color: '#0f2c59', display: 'inline-flex', alignItems: 'center', gap: '8px', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}>
                                        <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.2" width="18" height="18" style={{ flexShrink: 0 }}>
                                          <rect x="4" y="4" width="16" height="16" rx="3" />
                                          <circle cx="12" cy="12" r="3" fill="#2563eb" fillOpacity="0.2" />
                                          <line x1="12" y1="1" x2="12" y2="4" strokeLinecap="round" />
                                          <line x1="12" y1="20" x2="12" y2="23" strokeLinecap="round" />
                                          <line x1="1" y1="12" x2="4" y2="12" strokeLinecap="round" />
                                          <line x1="20" y1="12" x2="23" y2="12" strokeLinecap="round" />
                                        </svg>
                                        <span style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{nodoSeleccionado.nombre}</span>
                                      </span>

                                      {/* Lado Derecho: Categoría */}
                                      <div style={{ display: 'flex', alignItems: 'center', flexShrink: 0 }}>
                                        <span style={{ fontSize: '0.78rem', color: '#1e40af', fontWeight: 800, background: '#eff6ff', border: '1.5px solid #bfdbfe', padding: '3px 12px', borderRadius: '14px', letterSpacing: '0.01em', whiteSpace: 'nowrap' }}>
                                          {displayCategoryName}
                                        </span>
                                      </div>
                                    </div>

                                    <div className="multi-summary-table-scroll" style={{ overflowY: 'auto', overflowX: 'auto', flex: '1 1 0', minHeight: 0, borderRadius: '0 0 14px 14px', scrollbarWidth: 'thin', WebkitOverflowScrolling: 'touch' }}>
                                      {Object.keys(sensorGroups).map((sName, gIdx) => {
                                        const groupLecturas = sensorGroups[sName] || [];

                                        return (
                                          <div key={sName || gIdx} style={{ borderBottom: '1px solid #e2e8f0' }}>
                                            {/* Encabezado limpio del Sensor */}
                                            <div style={{ background: '#f1f5f9', padding: '6px 14px', fontSize: '0.78rem', fontWeight: 800, color: '#0f172a', borderBottom: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', gap: '6px', whiteSpace: 'nowrap' }}>
                                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="13" height="13" style={{ color: '#2563eb', flexShrink: 0 }}>
                                                <rect x="4" y="4" width="16" height="16" rx="3" />
                                                <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.25" />
                                              </svg>
                                              <span>{sName}</span>
                                            </div>

                                            {/* Tabla de Lecturas del Sensor (sin flechitas individuales por fila) */}
                                            <div>
                                              <table style={{ width: '100%', minWidth: '100%', borderCollapse: 'collapse', fontSize: '0.82rem' }}>
                                                <tbody>
                                                  {groupLecturas.map((l, lIdx) => {
                                                    const isCardLive = getCardLiveMode(l, l.data_type);
                                                    const liveVal = generarValorLive(l, isCardLive);
                                                    const { valStr, unitStr } = resolveConvertedValueAndUnit(liveVal, l, selectedUnitMap, metricasPresets);
                                                    const varName = language === 'en' ? (l.tipo_en || l.nombre_en || l.tipo) : (l.tipo_es || l.tipo);

                                                    return (
                                                      <tr key={l.data_type || lIdx} style={{ borderBottom: '1px solid #f1f5f9', background: lIdx % 2 === 0 ? '#ffffff' : '#fafafa' }}>
                                                        <td style={{ padding: '8px 14px', color: '#0f172a', fontWeight: 700, whiteSpace: 'nowrap' }}>
                                                          {varName}
                                                        </td>
                                                        <td
                                                          style={{
                                                            padding: '8px 14px',
                                                            textAlign: 'right',
                                                            fontWeight: 800,
                                                            color: valStr === '--' ? '#94a3b8' : '#0f2c59',
                                                            whiteSpace: 'nowrap'
                                                          }}
                                                        >
                                                          <span>{valStr} </span>
                                                          {unitStr && (
                                                            <small style={{ color: '#475569', fontWeight: 750 }}>
                                                              {unitStr}
                                                            </small>
                                                          )}
                                                        </td>
                                                      </tr>
                                                    );
                                                  })}
                                                </tbody>
                                              </table>
                                            </div>
                                          </div>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* Tarjetas KPI de la Derecha (Hasta 2) */}
                                  <div
                                    style={{ display: 'flex', flexDirection: 'column', gap: `${STANDARD_KPI_GAP}px`, width: '100%', justifyContent: 'flex-start' }}
                                  >
                                    {rightSideKPIs.map(l => (
                                      <div key={l.data_type} style={{ width: '100%', height: `${STANDARD_KPI_CARD_HEIGHT}px`, display: 'flex', flexDirection: 'column' }}>
                                        {renderKPICardItem(l)}
                                      </div>
                                    ))}
                                  </div>
                                </div>

                                {/* Fila Inferior: Tarjetas sobrantes (3ra en adelante) distribuidas en filas que balancean el ancho disponible */}
                                {(() => {
                                  if (overflowKPIs.length === 0) return null;

                                  // Agrupar en filas de hasta 3 tarjetas (alineadas con las 3 columnas de la fila superior de la tabla)
                                  const overflowRows = [];
                                  for (let i = 0; i < overflowKPIs.length; i += 3) {
                                    overflowRows.push(overflowKPIs.slice(i, i + 3));
                                  }

                                  return (
                                    <div className="multi-overflow-kpis-wrapper" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1rem', marginTop: '1rem' }}>
                                      {overflowRows.map((row, rIdx) => {
                                        const rowCount = row.length;
                                        // Si la fila tiene 3 tarjetas -> 3 columnas equilibradas
                                        // Si la última fila tiene 2 tarjetas -> se ajustan al 50% cada una
                                        // Si la última fila tiene 1 tarjeta -> se ajusta al 100% del ancho
                                        const gridCols = rowCount === 1 ? '1fr' : rowCount === 2 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)';

                                        return (
                                          <div
                                            key={`overflow-row-${rIdx}`}
                                            className="public-readings-row"
                                            data-count={rowCount}
                                            style={{
                                              display: 'grid',
                                              gridTemplateColumns: gridCols,
                                              gap: '1rem',
                                              alignItems: 'stretch',
                                              width: '100%'
                                            }}
                                          >
                                            {row.map(l => (
                                              <div
                                                key={l.data_type}
                                                style={{
                                                  width: '100%',
                                                  maxWidth: '100%',
                                                  height: `${STANDARD_KPI_CARD_HEIGHT}px`,
                                                  display: 'flex',
                                                  flexDirection: 'column'
                                                }}
                                              >
                                                {renderKPICardItem(l)}
                                              </div>
                                            ))}
                                          </div>
                                        );
                                      })}
                                    </div>
                                  );
                                })()}
                              </>
                            ) : (
                              /* Cuando la tabla está oculta por preferencia, las tarjetas KPI se muestran en filas balanceadas */
                              (() => {
                                const allRows = [];
                                for (let i = 0; i < activeLecturasList.length; i += 3) {
                                  allRows.push(activeLecturasList.slice(i, i + 3));
                                }

                                return (
                                  <div className="multi-overflow-kpis-wrapper" style={{ width: '100%', display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                                    {allRows.map((row, rIdx) => {
                                      const rowCount = row.length;
                                      const gridCols = rowCount === 1 ? '1fr' : rowCount === 2 ? 'repeat(2, 1fr)' : 'repeat(3, 1fr)';

                                      return (
                                        <div
                                          key={`all-kpis-row-${rIdx}`}
                                          className="public-readings-row"
                                          data-count={rowCount}
                                          style={{
                                            display: 'grid',
                                            gridTemplateColumns: gridCols,
                                            gap: '1rem',
                                            alignItems: 'stretch',
                                            width: '100%'
                                          }}
                                        >
                                          {row.map(l => (
                                            <div
                                              key={l.data_type}
                                              style={{
                                                width: '100%',
                                                maxWidth: '100%',
                                                height: `${STANDARD_KPI_CARD_HEIGHT}px`,
                                                display: 'flex',
                                                flexDirection: 'column'
                                              }}
                                            >
                                              {renderKPICardItem(l)}
                                            </div>
                                          ))}
                                        </div>
                                      );
                                    })}
                                  </div>
                                );
                              })()
                            )}
                          </div>
                        );
                      }

                      // MODO 'single': Standard KPI Grid
                      return (
                        <div className="public-readings-grid" style={{
                          display: isSingleCard ? 'flex' : 'grid',
                          justifyContent: isSingleCard ? 'center' : 'stretch',
                          gridTemplateColumns: isSingleCard ? 'none' : 'repeat(auto-fit, minmax(285px, 1fr))',
                          gap: '1rem',
                          marginBottom: '1.5rem'
                        }}>
                          {activeLecturasList.map(l => (
                            <div key={l.id || l.nsm_id || `${l.sensor_id}_${l.data_type}` || `${l.subtopic}_${l.data_type}` || l.data_type} style={{ width: isSingleCard ? '100%' : 'auto', maxWidth: isSingleCard ? '420px' : 'none', margin: isSingleCard ? '0 auto' : '0', height: '100%', display: 'flex', flexDirection: 'column' }}>
                              {renderKPICardItem(l)}
                            </div>
                          ))}
                        </div>
                      );
                    })()}

                    {/* Lienzo del Gráfico Analítico Recharts (Modo Único Combinado vs. Modo Gráficos Individuales Separados) */}
                    {nodoSeleccionado && nodoSeleccionado.lecturas && nodoSeleccionado.lecturas.length > 0 && (
                      chartLayoutMode === 'single' ? (
                        <PublicRechartsChart
                          history={getEffectiveChartHistory(isAnyLiveActive)}
                          nodoSeleccionado={nodoSeleccionado}
                          activeVariables={activeVariables}
                          liveTrigger={liveTrigger}
                          tipoGrafico={tipoGrafico}
                          selectedSensorFilter={selectedSensorFilter}
                          showAreaGradient={showAreaGradient}
                          showDataLabels={showDataLabels}
                          onDescargarClick={handleOpenDescargaModal}
                          onAmpliarClick={() => {
                            const targetKey = (!isByUnitMode && lecturaSeleccionada)
                              ? getLecturaUniqueKey(lecturaSeleccionada)
                              : null;
                            setAmpliadoVariable(targetKey);
                            setIsDayViewMode(false);
                            setDayStartHour(0);
                            setDayEndHour(null);
                            setShowModalAmpliado(true);
                          }}
                          liveMode={isAnyLiveActive}
                          chartLayoutMode={chartLayoutMode}
                          selectedUnitMap={selectedUnitMap}
                          setSelectedUnitMap={setSelectedUnitMap}
                          metricasPresets={metricasPresets}
                          isByUnitMode={isByUnitMode}
                        />
                      ) : showMultiChartsSection ? (
                        (() => {
                          const activeLecturasToRender = filteredLecturas.filter(l => isLecturaActive(l, activeVariables) && !shouldHideMetricFromCharts(l, 'multiple', metricasPresets));
                          const activeCount = activeLecturasToRender.length;

                          return (
                            <div className="hist-multi-charts-section" id="hist-multi-charts-section" style={{ width: '100%' }}>
                              {/* BARRA DE CONTROL GLOBAL Y SELECCIÓN DE MÉTRICAS EN VISTA MÚLTIPLE */}
                              <div
                                className="hist-multi-charts-toolbar"
                                id="hist-multi-charts-toolbar"
                                style={{
                                  display: 'flex',
                                  flexDirection: 'column',
                                  gap: '0.75rem',
                                  backgroundColor: '#ffffff',
                                  border: '1.5px solid #e2e8f0',
                                  borderRadius: '12px',
                                  padding: '0.85rem 1.25rem',
                                  marginBottom: '1.25rem',
                                  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.04)'
                                }}
                              >
                                {/* Fila 1: Sensores a la izquierda + Botones de Control Globale e Icono X a la extrema derecha */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '0.85rem', flexWrap: 'nowrap' }}>
                                  {/* Izquierda: SVG de Sensores + Lista de Sensores */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: '1 1 auto', minWidth: 0, overflow: 'hidden' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', borderRight: '1.5px solid #cbd5e1', paddingRight: '0.85rem', flexShrink: 0 }}>
                                      <svg viewBox="0 0 24 24" fill="none" stroke="#b91c1c" strokeWidth="2.2" width="18" height="18">
                                        <rect x="4" y="4" width="16" height="16" rx="3" />
                                        <circle cx="12" cy="12" r="3" fill="#b91c1c" fillOpacity="0.25" />
                                        <line x1="12" y1="1" x2="12" y2="4" strokeLinecap="round" />
                                        <line x1="12" y1="20" x2="12" y2="23" strokeLinecap="round" />
                                        <line x1="1" y1="12" x2="4" y2="12" strokeLinecap="round" />
                                        <line x1="20" y1="12" x2="23" y2="12" strokeLinecap="round" />
                                      </svg>
                                    </div>

                                    {/* Chips de Dispositivos / Sensores */}
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', flexWrap: 'nowrap', padding: '2px 0', maxWidth: '100%', scrollbarWidth: 'thin' }}>
                                      {availableSensors.length > 1 && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            setSelectedMultiSensorFilter('all');
                                            const nextActives = {};
                                            filteredLecturas.filter(l => !shouldHideMetricFromCharts(l, 'multiple', metricasPresets)).forEach(l => { nextActives[getLecturaUniqueKey(l)] = true; });
                                            setActiveVariables(nextActives);
                                          }}
                                          style={{
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            gap: '4px',
                                            padding: '4px 12px',
                                            borderRadius: '20px',
                                            border: `1.5px solid ${selectedMultiSensorFilter === 'all' ? '#b91c1c' : '#cbd5e1'}`,
                                            backgroundColor: selectedMultiSensorFilter === 'all' ? '#b91c1c' : '#ffffff',
                                            color: selectedMultiSensorFilter === 'all' ? '#ffffff' : '#475569',
                                            fontSize: '0.78rem',
                                            fontWeight: selectedMultiSensorFilter === 'all' ? 800 : 600,
                                            cursor: 'pointer',
                                            transition: 'all 0.15s ease',
                                            whiteSpace: 'nowrap',
                                            boxShadow: selectedMultiSensorFilter === 'all' ? '0 3px 8px rgba(185, 28, 28, 0.3)' : 'none',
                                            flexShrink: 0
                                          }}
                                        >
                                          {language === 'en' ? 'All' : 'Todos'}
                                        </button>
                                      )}
                                      {availableSensors.map(sName => {
                                        const isSelected = selectedMultiSensorFilter === sName || (availableSensors.length === 1 && (selectedMultiSensorFilter === 'all' || selectedMultiSensorFilter === sName));
                                        return (
                                          <button
                                            key={sName}
                                            type="button"
                                            onClick={() => {
                                              setSelectedMultiSensorFilter(sName);
                                              const targetLecturas = filteredLecturas.filter(l => getSensorName(l) === sName && !shouldHideMetricFromCharts(l, 'multiple', metricasPresets));
                                              const nextActives = {};
                                              targetLecturas.forEach(l => { nextActives[getLecturaUniqueKey(l)] = true; });
                                              setActiveVariables(nextActives);
                                            }}
                                            style={{
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '5px',
                                              padding: '4px 12px',
                                              borderRadius: '20px',
                                              border: `1.5px solid ${isSelected ? '#b91c1c' : '#cbd5e1'}`,
                                              backgroundColor: isSelected ? '#b91c1c' : '#ffffff',
                                              color: isSelected ? '#ffffff' : '#475569',
                                              fontSize: '0.78rem',
                                              fontWeight: isSelected ? 800 : 600,
                                              cursor: 'pointer',
                                              transition: 'all 0.15s ease',
                                              whiteSpace: 'nowrap',
                                              boxShadow: isSelected ? '0 3px 8px rgba(185, 28, 28, 0.3)' : 'none',
                                              flexShrink: 0
                                            }}
                                          >
                                            <span>{sName}</span>
                                          </button>
                                        );
                                      })}
                                    </div>
                                  </div>

                                  {/* Extrema derecha: Selector Global de Tipo de Gráfico + Botón de cierre X */}
                                  <div style={{ flexShrink: 0, marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: '8px' }}>
                                    {/* Selector de Tipo de Gráfico Global para todos los gráficos individuales */}
                                    <div className="hist-chart-type-toggle" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '2px' }}>
                                      {/* Reloj de En Vivo Global */}
                                      <button
                                        type="button"
                                        onClick={handleChartsAreaGlobalLiveToggle}
                                        className={`toggle-icon-btn ${isAnyLiveActive ? 'active' : ''}`}
                                        style={{
                                          padding: '4px 6px',
                                          borderRadius: '4px',
                                          background: isAnyLiveActive ? '#10b981' : 'transparent',
                                          color: isAnyLiveActive ? '#ffffff' : '#475569',
                                          border: 'none',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          transition: 'all 0.15s ease'
                                        }}
                                        title={language === 'en' ? 'Toggle Real-Time Telemetry for all' : 'Alternar Telemetría En Vivo para todos'}
                                      >
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="13" height="13">
                                          <circle cx="12" cy="12" r="10" />
                                          <polyline points="12 6 12 12 16 14" />
                                        </svg>
                                      </button>

                                      {/* Botón Línea Global */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          const currentTypes = filteredLecturas ? filteredLecturas.map(l => getCardChartType(getLecturaUniqueKey(l), l.data_type)) : [];
                                          const allLine = currentTypes.length > 0 && currentTypes.every(t => t === 'line');

                                          if (!allLine) {
                                            setTipoGrafico('line');
                                            const newTypes = {};
                                            const newGrads = {};
                                            if (filteredLecturas) {
                                              filteredLecturas.forEach(l => {
                                                const uKey = getLecturaUniqueKey(l);
                                                newTypes[uKey] = 'line';
                                                newGrads[uKey] = false;
                                              });
                                            }
                                            setIndividualChartTypes(newTypes);
                                            setIndividualGradients(newGrads);
                                          } else {
                                            const firstVal = filteredLecturas && filteredLecturas.length > 0 ? getCardGradient(getLecturaUniqueKey(filteredLecturas[0]), filteredLecturas[0].data_type) : false;
                                            const nextGrad = !firstVal;
                                            const newGrads = {};
                                            if (filteredLecturas) filteredLecturas.forEach(l => { newGrads[getLecturaUniqueKey(l)] = nextGrad; });
                                            setIndividualGradients(newGrads);
                                          }
                                        }}
                                        className={`toggle-icon-btn ${tipoGrafico === 'line' ? 'active' : ''}`}
                                        title={language === 'en' ? 'Line Chart for all (click again to toggle shading)' : 'Gráfico de Líneas para todos (clic de nuevo para alternar sombreado)'}
                                      >
                                        {tipoGrafico === 'line' && (filteredLecturas && filteredLecturas.length > 0 && getCardGradient(getLecturaUniqueKey(filteredLecturas[0]), filteredLecturas[0].data_type)) ? (
                                          <svg viewBox="0 0 24 24" width="13" height="13">
                                            <path d="M3 3v18h18" fill="none" stroke="currentColor" strokeWidth="2.2" />
                                            <path d="M3 15l4-4 4 4 5-5 5 5v3H3z" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="2.2" />
                                          </svg>
                                        ) : (
                                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                            <path d="M3 3v18h18" />
                                            <path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3" />
                                          </svg>
                                        )}
                                      </button>

                                      {/* Botón Barra */}
                                      <button
                                        type="button"
                                        onClick={() => {
                                          setTipoGrafico('bar');
                                          setIndividualChartTypes({});
                                        }}
                                        className={`toggle-icon-btn ${tipoGrafico === 'bar' ? 'active' : ''}`}
                                        title={language === 'en' ? 'Bar Chart for all' : 'Gráfico de Barras para todos'}
                                      >
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                          <rect x="3" y="12" width="4" height="8" rx="1" />
                                          <rect x="10" y="8" width="4" height="12" rx="1" />
                                          <rect x="17" y="4" width="4" height="16" rx="1" />
                                        </svg>
                                      </button>

                                      {/* Botón Mostrar/Ocultar Valores (#) */}
                                      <button
                                        type="button"
                                        onClick={handleGlobalDataLabelsToggle}
                                        className={`toggle-icon-btn ${showDataLabels ? 'active' : ''}`}
                                        style={{
                                          padding: '4px 6px',
                                          borderRadius: '4px',
                                          background: showDataLabels ? '#2563eb' : 'transparent',
                                          color: showDataLabels ? '#ffffff' : '#475569',
                                          border: 'none',
                                          cursor: 'pointer',
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          justifyContent: 'center',
                                          transition: 'all 0.15s ease'
                                        }}
                                        title={language === 'en' ? 'Toggle Values on Points (#) for all' : 'Mostrar/Ocultar Valores en Puntos (#) para todos'}
                                      >
                                        <span style={{ fontSize: '0.8rem', fontWeight: 900, lineHeight: 1 }}>#</span>
                                      </button>
                                    </div>

                                    {/* Botón Ojito para ocultar/mostrar gráficos manteniendo la barra */}
                                    <button
                                      type="button"
                                      onClick={() => setChartsSectionVisible(prev => !prev)}
                                      style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        justifyContent: 'center',
                                        background: 'transparent',
                                        border: 'none',
                                        padding: '4px',
                                        color: chartsSectionVisible ? '#475569' : '#94a3b8',
                                        cursor: 'pointer',
                                        transition: 'all 0.15s ease',
                                        flexShrink: 0
                                      }}
                                      title={chartsSectionVisible ? (language === 'en' ? 'Hide charts' : 'Ocultar gráficos') : (language === 'en' ? 'Show charts' : 'Mostrar gráficos')}
                                    >
                                      {chartsSectionVisible ? (
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                          <circle cx="12" cy="12" r="3" />
                                        </svg>
                                      ) : (
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                                          <line x1="1" y1="1" x2="23" y2="23" />
                                        </svg>
                                      )}
                                    </button>
                                  </div>
                                </div>

                                {/* Fila 2: Texto 'Gráficos' a la izquierda + Scroll Horizontal de Métricas al centro + Botón 'Marcar Todas' a la extrema derecha */}
                                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', width: '100%', gap: '0.85rem', borderTop: '1.5px solid #f1f5f9', paddingTop: '0.65rem', flexWrap: 'nowrap' }}>
                                  {/* Etiqueta 'Gráficos' */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', borderRight: '1.5px solid #cbd5e1', paddingRight: '0.85rem', flexShrink: 0 }}>
                                    <svg viewBox="0 0 24 24" fill="none" stroke="#94C11F" strokeWidth="2.2" width="18" height="18">
                                      <rect x="3" y="3" width="8" height="8" rx="1.5" />
                                      <rect x="13" y="3" width="8" height="8" rx="1.5" />
                                      <rect x="3" y="13" width="8" height="8" rx="1.5" />
                                      <rect x="13" y="13" width="8" height="8" rx="1.5" />
                                    </svg>
                                    <span className="hide-on-mobile" style={{ fontSize: '0.88rem', fontWeight: 800, color: '#0f2c59', whiteSpace: 'nowrap' }}>
                                      {language === 'en' ? 'Charts' : 'Gráficos'}
                                    </span>
                                  </div>

                                  {/* Centro: Scroll Horizontal de Chips de Métricas */}
                                  <div style={{ display: 'flex', alignItems: 'center', gap: '6px', overflowX: 'auto', flexWrap: 'nowrap', padding: '4px 2px', flex: '1 1 auto', minWidth: 0, scrollbarWidth: 'thin' }}>
                                    {(() => {
                                      const displayLecturas = (selectedMultiSensorFilter === 'all'
                                        ? filteredLecturas
                                        : filteredLecturas.filter(l => getSensorName(l) === selectedMultiSensorFilter)
                                      ).filter(l => !shouldHideMetricFromCharts(l, 'multiple', metricasPresets));

                                      return displayLecturas.map((l) => {
                                        const uKey = getLecturaUniqueKey(l);
                                        const isChecked = isLecturaActive(l, activeVariables);
                                        const varName = l.alias || (language === 'en' ? (l.tipo_en || l.tipo) : (l.tipo_es || l.tipo));
                                        const tooltipText = (l.description || l.descripcion) || undefined;

                                        return (
                                          <button
                                            key={uKey}
                                            type="button"
                                            onClick={() => handleToggleMetricInMulti(l)}
                                            style={{
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              gap: '6px',
                                              padding: '5px 12px',
                                              borderRadius: '8px',
                                              border: `1.5px solid ${isChecked ? '#94C11F' : '#cbd5e1'}`,
                                              backgroundColor: isChecked ? '#f7fee7' : '#ffffff',
                                              color: isChecked ? '#94C11F' : '#64748b',
                                              fontSize: '0.8rem',
                                              fontWeight: 700,
                                              cursor: 'pointer',
                                              transition: 'all 0.15s ease',
                                              whiteSpace: 'nowrap',
                                              boxSizing: 'border-box',
                                              flexShrink: 0
                                            }}
                                            title={tooltipText}
                                          >
                                            <span style={{
                                              width: '14px',
                                              height: '14px',
                                              borderRadius: '3px',
                                              backgroundColor: isChecked ? '#94C11F' : '#ffffff',
                                              border: `1.5px solid ${isChecked ? '#94C11F' : '#94a3b8'}`,
                                              display: 'inline-flex',
                                              alignItems: 'center',
                                              justifyContent: 'center',
                                              color: '#ffffff',
                                              fontSize: '9px',
                                              fontWeight: 900,
                                              flexShrink: 0
                                            }}>
                                              {isChecked ? '✓' : ''}
                                            </span>
                                            <span>{varName}</span>
                                          </button>
                                        );
                                      });
                                    })()}
                                  </div>

                                  {/* Extrema Derecha: Botón Estático "Marcar Todas" / "Desmarcar todas" */}
                                  {(() => {
                                    const displayLecturas = (selectedMultiSensorFilter === 'all'
                                      ? filteredLecturas
                                      : filteredLecturas.filter(l => getSensorName(l) === selectedMultiSensorFilter)
                                    ).filter(l => !shouldHideMetricFromCharts(l, 'multiple', metricasPresets));
                                    const areAllChecked = displayLecturas.length > 0 && displayLecturas.every(l => isLecturaActive(l, activeVariables));

                                    return (
                                      <button
                                        type="button"
                                        onClick={() => {
                                          if (areAllChecked) {
                                            // Desmarcar todas las métricas del sensor actual sin forzar ninguna
                                            const nextActives = { ...activeVariables };
                                            displayLecturas.forEach(l => {
                                              delete nextActives[getLecturaUniqueKey(l)];
                                              delete nextActives[l.data_type];
                                              if (l.id) delete nextActives[l.id];
                                            });
                                            setActiveVariables(nextActives);
                                          } else {
                                            // Marcar todas las métricas del sensor actual
                                            const nextActives = { ...activeVariables };
                                            displayLecturas.forEach(l => { nextActives[getLecturaUniqueKey(l)] = true; });
                                            setActiveVariables(nextActives);
                                          }
                                        }}
                                        style={{
                                          display: 'inline-flex',
                                          alignItems: 'center',
                                          gap: '6px',
                                          padding: '5px 14px',
                                          borderRadius: '8px',
                                          border: `1.5px solid ${areAllChecked ? '#2563eb' : '#cbd5e1'}`,
                                          backgroundColor: areAllChecked ? '#2563eb' : '#ffffff',
                                          color: areAllChecked ? '#ffffff' : '#0f2c59',
                                          fontSize: '0.78rem',
                                          fontWeight: 800,
                                          cursor: 'pointer',
                                          transition: 'all 0.15s ease',
                                          whiteSpace: 'nowrap',
                                          flexShrink: 0,
                                          marginLeft: 'auto',
                                          boxShadow: areAllChecked ? '0 2px 6px rgba(37, 99, 235, 0.3)' : 'none'
                                        }}
                                      >
                                        <span>
                                          {areAllChecked
                                            ? (language === 'en' ? 'Uncheck All' : 'Desmarcar todas')
                                            : (language === 'en' ? 'Mark All' : 'Marcar todas')}
                                        </span>
                                      </button>
                                    );
                                  })()}
                                </div>
                              </div>

                              {chartsSectionVisible && (
                                <div
                                  className="multiple-charts-grid"
                                  style={{
                                    display: 'grid',
                                    gridTemplateColumns: activeCount === 1 ? '1fr' : 'repeat(2, 1fr)',
                                    gap: '1.25rem',
                                    marginTop: '1rem'
                                  }}
                                >
                                  {activeCount === 0 ? (
                                    <div style={{
                                      gridColumn: '1 / -1',
                                      padding: '3rem 1.5rem',
                                      textAlign: 'center',
                                      color: '#64748b',
                                      background: '#f8fafc',
                                      borderRadius: '16px',
                                      border: '1.5px dashed #cbd5e1',
                                      marginTop: '0.5rem'
                                    }}>
                                      <div style={{ fontSize: '1.8rem', marginBottom: '8px' }}>📊</div>
                                      <div style={{ fontSize: '1.05rem', fontWeight: 800, color: '#334155' }}>
                                        {language === 'en' ? 'No metrics selected' : 'Sin métricas seleccionadas'}
                                      </div>
                                      <div style={{ fontSize: '0.82rem', color: '#94a3b8', marginTop: '4px' }}>
                                        {language === 'en' ? 'Select one or more metrics from the bar above to display their charts' : 'Selecciona una o más métricas en la barra superior para visualizar sus gráficos'}
                                      </div>
                                    </div>
                                  ) : (
                                    activeLecturasToRender.map(l => {
                                      const uKey = getLecturaUniqueKey(l);
                                      const varNombre = l.alias || (language === 'en' ? (l.tipo_en || l.tipo) : (l.tipo_es || l.tipo));
                                      const sensorName = getSensorName(l);
                                      const sub = l.subtopic;

                                      const theme = getTheme(l.data_type, l.icono, 0);
                                      const cardChartType = getCardChartType(uKey, l.data_type);
                                      const isCardDataLabelsActive = getCardDataLabels(uKey, l.data_type);
                                      const isCardLive = getCardLiveMode(uKey, l.data_type);
                                      const isCardGradient = getCardGradient(uKey, l.data_type);

                                      if (shouldHideMetricFromCharts(l, 'multiple', metricasPresets)) {
                                        return null;
                                      }

                                      return (
                                        <div
                                          key={uKey}
                                          className="individual-chart-card"
                                          style={{
                                            background: '#ffffff',
                                            border: chartLayoutMode === 'multiple' ? '1.5px solid #cbd5e1' : `1.5px solid ${theme.hex}66`,
                                            borderRadius: '16px',
                                            padding: '1.15rem 1.25rem',
                                            minHeight: '340px',
                                            display: 'flex',
                                            flexDirection: 'column',
                                            boxShadow: chartLayoutMode === 'multiple' ? '0 4px 14px rgba(0, 0, 0, 0.05), 0 1px 3px rgba(0, 0, 0, 0.03)' : '0 6px 20px rgba(15, 44, 89, 0.08), 0 1px 4px rgba(0, 0, 0, 0.04)',
                                            transition: 'all 0.25s ease'
                                          }}
                                        >
                                          {/* Cabecera de la Tarjeta del Gráfico Individual */}
                                          <div className="individual-chart-card-header" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.65rem', paddingBottom: '0.5rem', borderBottom: '1px solid #f1f5f9' }}>
                                            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                                              <span style={{ width: '24px', height: '24px', borderRadius: '6px', background: 'transparent', padding: '0', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                                                <img src={getMetricSymbolUrl(l)} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />
                                              </span>
                                              <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f2c59', textTransform: 'uppercase', letterSpacing: '0.03em' }}>
                                                {varNombre} {l.unidad ? <small style={{ color: '#64748b', fontWeight: 700 }}>({l.unidad})</small> : null}
                                              </span>
                                            </div>
                                            <div className="individual-chart-card-controls" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                              {(sub || sensorName) && (
                                                <span className="individual-chart-sensor-badge" style={{ fontSize: '0.72rem', fontWeight: 700, color: '#2563eb', background: '#eff6ff', border: '1px solid #bfdbfe', padding: '1px 8px', borderRadius: '6px', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="12" height="12" style={{ flexShrink: 0, display: 'block' }}>
                                                    <rect x="4" y="4" width="16" height="16" rx="3" />
                                                    <circle cx="12" cy="3" fill="currentColor" fillOpacity="0.25" />
                                                    <line x1="12" y1="1" x2="12" y2="4" strokeLinecap="round" />
                                                    <line x1="12" y1="20" x2="12" y2="23" strokeLinecap="round" />
                                                    <line x1="1" y1="12" x2="4" y2="12" strokeLinecap="round" />
                                                    <line x1="20" y1="12" x2="23" y2="12" strokeLinecap="round" />
                                                  </svg>
                                                  <span style={{ lineHeight: 1, display: 'inline-block' }}>{sensorName || sub}</span>
                                                </span>
                                              )}

                                              {/* Selector de Tipo de Gráfico para esta tarjeta (al lado del botón de pantalla completa) */}
                                              <div className="hist-chart-type-toggle" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '2px' }}>
                                                <button
                                                  type="button"
                                                  onClick={() => handleIndividualLineToggle(uKey, l.data_type)}
                                                  className={`toggle-icon-btn ${cardChartType === 'line' ? 'active' : ''}`}
                                                  style={{
                                                    padding: '4px 6px',
                                                    borderRadius: '4px',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                    background: cardChartType === 'line' ? '#b91c1c' : 'transparent',
                                                    color: cardChartType === 'line' ? '#ffffff' : '#475569',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    transition: 'all 0.2s ease'
                                                  }}
                                                  title={
                                                    cardChartType === 'line'
                                                      ? (isCardGradient
                                                        ? (language === 'en' ? "Line chart with shading (click to remove shading)" : "Gráfico de línea con sombreado (clic para quitar sombreado)")
                                                        : (language === 'en' ? "Line chart simple without shading (click to add shading)" : "Gráfico de línea simple sin sombreado (clic para agregar sombreado)"))
                                                      : (language === 'en' ? "Line chart" : "Gráfico de línea")
                                                  }
                                                >
                                                  {cardChartType === 'line' && isCardGradient ? (
                                                    <svg viewBox="0 0 24 24" width="13" height="13">
                                                      <path d="M3 3v18h18" fill="none" stroke="currentColor" strokeWidth="2.2" />
                                                      <path d="M3 15l4-4 4 4 5-5 5 5v3H3z" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="2.2" />
                                                    </svg>
                                                  ) : (
                                                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                                      <path d="M3 3v18h18" />
                                                      <path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3" />
                                                    </svg>
                                                  )}
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => handleIndividualBarSelect(uKey, l.data_type)}
                                                  className={`toggle-icon-btn ${cardChartType === 'bar' ? 'active' : ''}`}
                                                  style={{
                                                    padding: '4px 6px',
                                                    borderRadius: '4px',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                    background: cardChartType === 'bar' ? '#b91c1c' : 'transparent',
                                                    color: cardChartType === 'bar' ? '#ffffff' : '#475569',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    transition: 'all 0.2s ease'
                                                  }}
                                                  title={language === 'en' ? "Bar chart" : "Gráfico de barras"}
                                                >
                                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                                    <rect x="3" y="12" width="4" height="8" rx="1" />
                                                    <rect x="10" y="8" width="4" height="12" rx="1" />
                                                    <rect x="17" y="4" width="4" height="16" rx="1" />
                                                  </svg>
                                                </button>
                                                <button
                                                  type="button"
                                                  onClick={() => handleIndividualDataLabelsToggle(uKey, l.data_type)}
                                                  className={`toggle-icon-btn ${isCardDataLabelsActive ? 'active' : ''}`}
                                                  style={{
                                                    padding: '4px 6px',
                                                    borderRadius: '4px',
                                                    border: 'none',
                                                    cursor: 'pointer',
                                                    background: isCardDataLabelsActive ? '#2563eb' : 'transparent',
                                                    color: isCardDataLabelsActive ? '#ffffff' : '#475569',
                                                    display: 'flex',
                                                    alignItems: 'center',
                                                    justifyContent: 'center',
                                                    transition: 'all 0.2s ease'
                                                  }}
                                                  title={isCardDataLabelsActive ? (isEn ? 'Hide values' : 'Ocultar valores de lecturas') : (isEn ? 'Show values above points' : 'Mostrar valores sobre los puntos')}
                                                >
                                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="13" height="13">
                                                    <line x1="4" y1="9" x2="20" y2="9" />
                                                    <line x1="4" y1="15" x2="20" y2="15" />
                                                    <line x1="10" y1="3" x2="8" y2="21" />
                                                    <line x1="16" y1="3" x2="14" y2="21" />
                                                  </svg>
                                                </button>
                                              </div>
                                            </div>
                                          </div>

                                          {/* Gráfico dedicado exclusivamente a esta variable */}
                                          <PublicRechartsChart
                                            history={getEffectiveChartHistory(liveMode)}
                                            nodoSeleccionado={nodoSeleccionado}
                                            activeVariables={{ [uKey]: true }}
                                            liveTrigger={liveTrigger}
                                            tipoGrafico={cardChartType}
                                            showAreaGradient={isCardGradient}
                                            showDataLabels={isCardDataLabelsActive}
                                            onDescargarClick={() => handleOpenDescargaModal(uKey)}
                                            onAmpliarClick={() => {
                                              setAmpliadoVariable(uKey);
                                              setIsDayViewMode(false);
                                              setDayStartHour(0);
                                              setDayEndHour(null);
                                              setShowModalAmpliado(true);
                                            }}
                                            liveMode={liveMode}
                                            hideLegend={true}
                                            chartLayoutMode={chartLayoutMode}
                                            selectedUnitMap={selectedUnitMap}
                                            metricasPresets={metricasPresets}
                                            setSelectedUnitMap={setSelectedUnitMap}
                                            isByUnitMode={isByUnitMode}
                                          />
                                        </div>
                                      );
                                    })
                                  )}
                                </div>
                              )}
                            </div>
                          );
                        })()
                      ) : null
                    )}
                  </>
                )}

                {/* ── MAPA EMBEBIDO DESPLAZABLE (ACTIVO POR DEFECTO SIN NODO O AL PULSAR BOTÓN "MAPA") ── */}
                {showInlineMap && nodosFiltrados.length > 0 && (
                  <div
                    id="inline-map-wrapper"
                    className={`inline-map-wrapper ${isMapFullscreen ? 'map-fullscreen-active' : ''} ${nodoSeleccionado ? 'has-selected-node' : ''}`}
                    style={{ marginTop: !nodoSeleccionado ? '0' : '2.25rem' }}
                  >
                    {/* Banner de Ubicación Superior (solo cuando NO hay un nodo seleccionado arriba) */}
                    {!nodoSeleccionado && (
                      <div
                        className="inline-map-header-banner"
                        style={{
                          background: '#4A4A49',
                          color: '#ffffff',
                          padding: '0.65rem 1.1rem',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'space-between',
                          fontFamily: 'Montserrat, sans-serif',
                          fontSize: '0.85rem',
                          fontWeight: 600,
                          gap: '10px'
                        }}
                      >
                        <div className="inline-map-banner-left" style={{ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0, overflowX: 'auto', whiteSpace: 'nowrap' }}>
                          <span style={{ color: '#94C11F', display: 'inline-flex', alignItems: 'center', flexShrink: 0 }}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="#94C11F" strokeWidth="2.3" width="17" height="17">
                              <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                              <circle cx="12" cy="10" r="3" />
                            </svg>
                          </span>
                          {(() => {
                            if (!activeTargetNode) {
                              return (
                                <span className="inline-map-location-text">
                                  <strong style={{ color: '#94C11F', marginRight: '4px' }}>{isEn ? 'Ubicación:' : 'Ubicación:'}</strong>
                                  <span style={{ color: '#fca5a5', fontStyle: 'italic', fontWeight: 700 }}>
                                    {isEn ? 'Select a node' : 'Elija un nodo'}
                                  </span>
                                </span>
                              );
                            }
                            return (
                              <span className="inline-map-location-text">
                                <strong style={{ color: '#94C11F', marginRight: '4px' }}>{isEn ? 'Nodo:' : 'Nodo:'}</strong>
                                <span style={{ fontWeight: 800, color: '#ffffff' }}>{activeTargetNode.nombre}</span>
                                {activeTargetNode.ubicacion_nombre && (
                                  <span style={{ color: '#cbd5e1', marginLeft: '6px', fontWeight: 500 }}>
                                    ({activeTargetNode.ubicacion_nombre})
                                  </span>
                                )}
                              </span>
                            );
                          })()}
                        </div>
                        <div className="inline-map-banner-right" style={{ display: 'flex', alignItems: 'center', gap: '12px', flexShrink: 0 }}>
                          <button
                            type="button"
                            onClick={toggleMapFullscreen}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#ffffff',
                              fontSize: '0.82rem',
                              fontWeight: 700,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '5px',
                              opacity: 0.95
                            }}
                            className="inline-map-fullscreen-btn"
                            title={isMapFullscreen ? (isEn ? 'Exit Fullscreen' : 'Salir de Pantalla Completa') : (isEn ? 'Fullscreen' : 'Pantalla Completa')}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="15" height="15">
                              {isMapFullscreen ? (
                                <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" strokeLinecap="round" strokeLinejoin="round" />
                              ) : (
                                <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" strokeLinecap="round" strokeLinejoin="round" />
                              )}
                            </svg>
                            <span className="inline-map-btn-text">{isMapFullscreen ? (isEn ? 'Exit' : 'Salir') : (isEn ? 'Fullscreen' : 'Pantalla Completa')}</span>
                          </button>
                        </div>
                      </div>
                    )}

                    {/* Contenedor del Mapa Leaflet */}
                    <div id="inline-leaflet-map" style={{ width: '100%', height: isMapFullscreen ? '100%' : '520px', position: 'relative' }}>
                      {renderMapNodeInfoPanel(isMapFullscreen)}
                    </div>

                    {/* Lista desplegable / scrollable horizontal con los Nodos de esta Categoría (sólo se muestra cuando NO hay un nodo seleccionado arriba) */}
                    {!nodoSeleccionado && nodosFiltrados.length > 0 && (
                      <div
                        className="inline-map-nodes-scroll-list"
                        style={{
                          background: '#1e293b',
                          borderTop: '1.5px solid #334155',
                          padding: '0.6rem 1rem',
                          display: 'flex',
                          alignItems: 'center',
                          gap: '0.75rem',
                          overflowX: 'auto',
                          whiteSpace: 'nowrap'
                        }}
                      >
                        <div
                          className="inline-map-nodes-list-label"
                          style={{
                            fontSize: '0.75rem',
                            fontWeight: 800,
                            color: '#94a3b8',
                            textTransform: 'uppercase',
                            letterSpacing: '0.05em',
                            flexShrink: 0,
                            display: 'flex',
                            alignItems: 'center',
                            gap: '6px'
                          }}
                        >
                          <span>📍 {isEn ? 'Category Nodes:' : 'Nodos de la Categoría:'}</span>
                          <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: 600 }}>
                            ({nodosFiltrados.length})
                          </span>
                        </div>

                        <div style={{ display: 'flex', alignItems: 'center', gap: '0.5rem', flexWrap: 'nowrap', overflowX: 'auto' }}>
                          {nodosFiltrados.map((n, idx) => {
                            const isSelected = (mapFocusedNode?.id || nodoSeleccionado?.id) === n.id;
                            return (
                              <button
                                key={n.id}
                                type="button"
                                onClick={() => {
                                  handleBottomNodeListClick(n);
                                }}
                                title={`${n.nombre}${n.ubicacion_nombre ? ' - ' + n.ubicacion_nombre : ''}`}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '7px',
                                  background: isSelected ? 'rgba(185, 28, 28, 0.35)' : 'rgba(255, 255, 255, 0.06)',
                                  border: isSelected ? '1.5px solid #b91c1c' : '1px solid rgba(255, 255, 255, 0.12)',
                                  borderRadius: '20px',
                                  padding: '0.35rem 0.85rem',
                                  color: '#ffffff',
                                  cursor: 'pointer',
                                  whiteSpace: 'nowrap',
                                  flexShrink: 0,
                                  transition: 'all 0.2s ease'
                                }}
                              >
                                <span style={{ fontSize: '0.85rem', flexShrink: 0 }}>📍</span>
                                <span style={{ fontWeight: isSelected ? 700 : 500, fontSize: '0.82rem', color: isSelected ? '#ffffff' : '#e2e8f0' }}>
                                  {n.nombre}
                                </span>
                                {n.ubicacion_nombre && (
                                  <span style={{ fontSize: '0.74rem', color: isSelected ? '#fca5a5' : '#94a3b8', fontWeight: 500 }}>
                                    ({n.ubicacion_nombre})
                                  </span>
                                )}
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>
                )}

              </div>
            )}

            {/* TAB 2: GEOLOCALIZACIÓN / MAPA DE LA CATEGORÍA EN PANTALLA COMPLETA */}
            {tabActiva === 'mapa' && (
              <div className={`node-fullscreen-overlay ${modoMapa === 'categoria' ? 'mode-categoria' : 'mode-nodo'}`}>
                {/* Lienzo del mapa Leaflet a pantalla completa */}
                <div id="leaflet-public-map-preview" className="node-fullscreen-map"></div>

                {/* BARRA SUPERIOR FLOTANTE: CATEGORÍA Y UBICACIÓN */}
                <div
                  className="node-fullscreen-top-bar"
                  style={{
                    position: 'absolute',
                    top: '24px',
                    left: '24px',
                    zIndex: 1000,
                    display: 'flex',
                    alignItems: 'center',
                    gap: '12px',
                    backgroundColor: 'rgba(15, 23, 42, 0.92)',
                    backdropFilter: 'blur(12px)',
                    border: '1.5px solid rgba(255, 255, 255, 0.18)',
                    borderRadius: '30px',
                    padding: '8px 20px',
                    boxShadow: '0 10px 30px rgba(0, 0, 0, 0.45)',
                    color: '#ffffff'
                  }}
                >
                  <button
                    onClick={() => {
                      if (modoMapa === 'categoria') {
                        setNodoSeleccionado(null);
                        setLecturaSeleccionada(null);
                        setSearchParams(prev => {
                          const p = new URLSearchParams(prev);
                          p.delete('nodo');
                          p.delete('lectura');
                          return p;
                        }, { replace: true });
                      }
                      setTabActiva('realtime');
                      setShowInlineMap(true);
                      setTimeout(() => {
                        const mapEl = document.getElementById('inline-map-wrapper') || document.getElementById('inline-leaflet-map');
                        if (mapEl) {
                          mapEl.scrollIntoView({ behavior: 'smooth', block: 'center' });
                        }
                      }, 150);
                    }}
                    style={{
                      background: 'none',
                      border: 'none',
                      color: '#38bdf8',
                      fontSize: '1.4rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      lineHeight: 1,
                      padding: 0
                    }}
                    title={language === 'en' ? 'Back to real-time view' : 'Volver a la vista en tiempo real'}
                  >
                    ‹
                  </button>
                  <span style={{ fontWeight: 800, fontSize: '0.88rem', color: '#ffffff' }}>
                    {language === 'en' ? 'Category' : 'Categoría'}: <span style={{ color: '#38bdf8' }}>{displayCategoryName}</span>
                  </span>
                  <span style={{ opacity: 0.4 }}>•</span>
                  <span style={{ fontSize: '0.82rem', color: '#cbd5e1', fontWeight: 600, display: 'flex', alignItems: 'center', gap: '4px' }}>
                    📍 {mapUbicacionNombre}
                  </span>
                </div>

                {/* Tarjeta flotante de información si hay un nodo seleccionado y panel abierto */}
                {renderMapNodeInfoPanel(true)}

                {/* BARRA INFERIOR IZQUIERDA FLOTANTE DE NODOS DE LA CATEGORÍA (SOLO CUANDO NO HAY NODO SELECCIONADO) */}
                {!nodoSeleccionado && modoMapa === 'categoria' && nodosFiltrados.length > 0 && (
                  <div
                    className="public-map-bottom-selector"
                    style={{
                      position: 'absolute',
                      bottom: '24px',
                      left: '24px',
                      transform: 'none',
                      zIndex: 1000,
                      backgroundColor: 'rgba(15, 23, 42, 0.92)',
                      backdropFilter: 'blur(12px)',
                      border: '1.5px solid rgba(255, 255, 255, 0.18)',
                      borderRadius: '35px',
                      padding: '8px 18px',
                      display: 'flex',
                      alignItems: 'center',
                      gap: '10px',
                      boxShadow: '0 12px 35px rgba(0, 0, 0, 0.5)',
                      color: '#ffffff',
                      maxWidth: 'calc(100vw - 440px)'
                    }}
                  >
                    <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontWeight: 800, color: '#38bdf8', fontSize: '0.82rem', whiteSpace: 'nowrap' }}>
                      📍 Dispositivos:
                    </span>

                    <div style={{ display: 'flex', gap: '8px', overflowX: 'auto', maxWidth: '520px', paddingBottom: '2px' }}>
                      {nodosFiltrados.map((n, idx) => {
                        const isSel = (mapFocusedNode?.id || nodoSeleccionado?.id) === n.id;
                        return (
                          <button
                            key={n.id}
                            type="button"
                            onClick={() => {
                              handleBottomNodeListClick(n);
                            }}
                            style={{
                              background: isSel ? '#38bdf8' : 'rgba(255, 255, 255, 0.1)',
                              color: isSel ? '#0f172a' : '#ffffff',
                              border: `1.5px solid ${isSel ? '#38bdf8' : 'rgba(255, 255, 255, 0.25)'}`,
                              borderRadius: '20px',
                              padding: '6px 14px',
                              fontWeight: 800,
                              fontSize: '0.8rem',
                              cursor: 'pointer',
                              whiteSpace: 'nowrap',
                              transition: 'all 0.15s ease',
                              boxShadow: isSel ? '0 4px 12px rgba(56, 189, 248, 0.4)' : 'none'
                            }}
                          >
                            {n.nombre}
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* ── MODAL POPUP: DESCARGAR CSV ── */}
        <ModalExportarCSV
          show={showModalDescarga}
          onClose={() => setShowModalDescarga(false)}
          nodo={nodoSeleccionado}
          initialSensor={getModalInitialSensor()}
          activeVariables={getModalInitialVariables()}
          selectedUnitMap={selectedUnitMap}
        />

        {/* ── MODAL FULLSCREEN: GRÁFICO AMPLIADO ── */}
        {showModalAmpliado && nodoSeleccionado && lecturaSeleccionada && (
          <div
            className="ampliado-modal-overlay"
            style={{ zIndex: 999999 }}
            onClick={() => { setShowModalAmpliado(false); setIsDayViewMode(false); setSelectedDayDate(''); setDayStartHour(0); setDayEndHour(null); }}
          >
            <div
              className="ampliado-modal-card"
              onClick={(e) => e.stopPropagation()}
              style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 32px)', overflow: 'hidden' }}
            >
              {/* Header */}
              <div className="ampliado-modal-header" style={{ flexShrink: 0, padding: '0.85rem 1.25rem' }}>
                <div className="ampliado-modal-info" style={{ display: 'flex', flexDirection: 'row', alignItems: 'center', gap: '8px' }}>
                  <h3 className="ampliado-modal-title" style={{ margin: 0, fontSize: '1.1rem', fontWeight: 800, color: '#0f172a', display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                    <span style={{ color: '#b91c1c', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="20" height="20">
                        <line x1="18" y1="20" x2="18" y2="10" />
                        <line x1="12" y1="20" x2="12" y2="4" />
                        <line x1="6" y1="20" x2="6" y2="14" />
                      </svg>
                    </span>
                    <span>{language === 'en' ? 'Expanded Chart — ' : 'Gráfico Ampliado — '}{nodoSeleccionado.nombre}</span>
                    {(() => {
                      const targetL = ampliadoVariable
                        ? nodoSeleccionado.lecturas?.find(l => getLecturaUniqueKey(l) === String(ampliadoVariable) || l.data_type === ampliadoVariable)
                        : (!isByUnitMode && lecturaSeleccionada ? lecturaSeleccionada : null);
                      if (!targetL) return null;
                      const sensorName = getSensorName(targetL);
                      const metricName = language === 'en'
                        ? (targetL.tipo_en || targetL.nombre_en || targetL.tipo || targetL.data_type)
                        : (targetL.tipo_es || targetL.nombre || targetL.tipo || targetL.data_type);
                      return (
                        <span style={{ fontSize: '0.92rem', fontWeight: 600, color: '#64748b' }}>
                          — {metricName}{sensorName ? ` - ${sensorName}` : ''}
                        </span>
                      );
                    })()}
                  </h3>
                </div>

                {/* Botones de acción arriba a la derecha */}
                <div className="ampliado-modal-actions" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {/* Filtro por Horas (Hora Inicio y Hora Fin) - A la izquierda de 24H cuando está activo */}
                  {isDayViewMode && !(!loadingDayData && (!dayChartData || !dayChartData.some(p => p.hasData))) && (
                    <div className="ampliado-modal-day-filter">
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569' }}>
                          {language === 'en' ? 'From:' : 'Desde:'}
                        </span>
                        <select
                          value={effectiveStartHour}
                          onChange={(e) => setDayStartHour(Number(e.target.value))}
                          className="day-time-select"
                        >
                          {startHourOptions.map(opt => (
                            <option key={opt.hour} value={opt.hour}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      <span style={{ color: '#94a3b8', fontSize: '0.78rem', fontWeight: 600 }}>—</span>

                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                        <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#475569' }}>
                          {language === 'en' ? 'To:' : 'Hasta:'}
                        </span>
                        <select
                          value={effectiveEndHour}
                          onChange={(e) => setDayEndHour(Number(e.target.value))}
                          className="day-time-select"
                        >
                          {endHourOptions.map(opt => (
                            <option key={opt.hour} value={opt.hour}>
                              {opt.label}
                            </option>
                          ))}
                        </select>
                      </div>

                      {(effectiveStartHour !== 0 || effectiveEndHour !== maxDayHour) && (
                        <button
                          type="button"
                          onClick={() => { setDayStartHour(0); setDayEndHour(null); }}
                          title={language === 'en' ? 'Reset to whole day' : 'Restablecer a todo el día transcurrido'}
                          style={{
                            background: '#fee2e2',
                            border: '1px solid #fca5a5',
                            borderRadius: '5px',
                            padding: '2px 6px',
                            fontSize: '0.68rem',
                            fontWeight: 800,
                            color: '#b91c1c',
                            cursor: 'pointer',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '3px',
                            lineHeight: 1.2
                          }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="10" height="10">
                            <path d="M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8" />
                            <path d="M3 3v5h5" />
                          </svg>
                          <span>{language === 'en' ? 'All' : 'Todo'}</span>
                        </button>
                      )}
                    </div>
                  )}

                  {/* Selector de Fecha por Día - Solo SVG de calendario al inicio */}
                  {(() => {
                    const nowD = new Date();
                    const todayStr = `${nowD.getFullYear()}-${String(nowD.getMonth() + 1).padStart(2, '0')}-${String(nowD.getDate()).padStart(2, '0')}`;
                    return (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', position: 'relative' }}>
                        <input
                          ref={dayDateInputRef}
                          type="date"
                          value={selectedDayDate}
                          max={todayStr}
                          onChange={(e) => {
                            const val = e.target.value;
                            if (!val || val > todayStr) return;
                            setSelectedDayDate(val);
                            setDayStartHour(0);
                            setDayEndHour(null);
                            if (!isDayViewMode) {
                              if (ampliadoVariable && getCardLiveMode(ampliadoVariable)) {
                                handleIndividualLiveToggle(ampliadoVariable);
                              } else if (liveMode) {
                                handleGlobalLiveToggle();
                              }
                              setIsDayViewMode(true);
                            }
                            fetchDayData(val);
                          }}
                          style={{
                            position: 'absolute',
                            opacity: 0,
                            width: 0,
                            height: 0,
                            pointerEvents: 'none'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => {
                            if (dayDateInputRef.current?.showPicker) {
                              dayDateInputRef.current.showPicker();
                            } else {
                              dayDateInputRef.current?.click();
                            }
                          }}
                          style={{
                            background: isDayViewMode ? '#fef2f2' : '#f1f5f9',
                            border: `1px solid ${isDayViewMode ? '#b91c1c' : '#cbd5e1'}`,
                            borderRadius: '6px',
                            padding: '5px 8px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '5px',
                            height: '29px',
                            boxSizing: 'border-box',
                            cursor: 'pointer',
                            color: isDayViewMode ? '#b91c1c' : '#0f2c59',
                            fontSize: '0.74rem',
                            fontWeight: 800
                          }}
                          title={language === 'en' ? 'Select a date to view readings for that day' : 'Elige una fecha para ver las lecturas de ese día'}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="14" height="14" style={{ flexShrink: 0 }}>
                            <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                            <line x1="16" y1="2" x2="16" y2="6" />
                            <line x1="8" y1="2" x2="8" y2="6" />
                            <line x1="3" y1="10" x2="21" y2="10" />
                          </svg>
                          {isDayViewMode && selectedDayDate && (
                            <span>{selectedDayDate.split('-').reverse().join('/')}</span>
                          )}
                        </button>
                        {isDayViewMode && (
                          <button
                            type="button"
                            onClick={() => {
                              setIsDayViewMode(false);
                              setSelectedDayDate('');
                              setDayStartHour(0);
                              setDayEndHour(null);
                            }}
                            style={{
                              background: '#b91c1c',
                              color: '#ffffff',
                              border: 'none',
                              borderRadius: '6px',
                              padding: '5px 8px',
                              fontSize: '0.72rem',
                              fontWeight: 800,
                              cursor: 'pointer'
                            }}
                            title={language === 'en' ? 'Return to recent view' : 'Volver a vista reciente'}
                          >
                            {language === 'en' ? 'Recent' : 'Reciente'}
                          </button>
                        )}
                      </div>
                    );
                  })()}

                  {/* Botón Descargar Imagen del Gráfico (PNG) - oculto si el día no tiene lecturas */}
                  {!(isDayViewMode && !loadingDayData && (!dayChartData || !dayChartData.some(p => p.hasData))) && (
                  <button
                    type="button"
                    onClick={handleDownloadChartImage}
                    className="toggle-icon-btn ampliado-modal-download-btn"
                    style={{
                      background: '#f1f5f9',
                      border: '1px solid #cbd5e1',
                      borderRadius: '6px',
                      padding: '6px 8px',
                      cursor: 'pointer',
                      color: '#0f2c59',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}
                    title={language === 'en' ? 'Download Chart PNG' : 'Descargar gráfico en imagen PNG'}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                      <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                      <polyline points="7 10 12 15 17 10" />
                      <line x1="12" y1="15" x2="12" y2="3" />
                    </svg>
                  </button>
                  )}

                  {/* Toggle línea / barras / Reloj */}
                  {!(isDayViewMode && !loadingDayData && (!dayChartData || !dayChartData.some(p => p.hasData))) && (
                  <div className="hist-chart-type-toggle" style={{ margin: 0, display: 'flex', alignItems: 'center', gap: '2px' }}>
                    {(() => {
                      const isModalLive = ampliadoVariable ? getCardLiveMode(ampliadoVariable) : liveMode;
                      return (
                        <button
                          type="button"
                          onClick={ampliadoVariable ? () => handleIndividualLiveToggle(ampliadoVariable) : handleGlobalLiveToggle}
                          className={`toggle-icon-btn ${isModalLive ? 'active' : ''}`}
                          style={{
                            background: isModalLive ? '#10b981' : 'transparent',
                            color: isModalLive ? '#ffffff' : '#475569'
                          }}
                          title={isModalLive ? (language === 'en' ? 'Pause live mode' : 'Pausar tiempo real') : (language === 'en' ? 'Enable live mode' : 'Activar tiempo real')}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                            <circle cx="12" cy="12" r="10" />
                            <polyline points="12 6 12 12 16 12" />
                          </svg>
                        </button>
                      );
                    })()}
                    <button
                      type="button"
                      onClick={ampliadoVariable ? () => handleIndividualLineToggle(ampliadoVariable) : handleLineChartToggle}
                      className={`toggle-icon-btn ${(ampliadoVariable ? getCardChartType(ampliadoVariable) : tipoGrafico) === 'line' ? 'active' : ''}`}
                    >
                      {(ampliadoVariable ? getCardChartType(ampliadoVariable) : tipoGrafico) === 'line' && (ampliadoVariable ? getCardGradient(ampliadoVariable) : showAreaGradient) ? (
                        <svg viewBox="0 0 24 24" width="14" height="14">
                          <path d="M3 3v18h18" fill="none" stroke="currentColor" strokeWidth="2.2" />
                          <path d="M3 15l4-4 4 4 5-5 5 5v3H3z" fill="currentColor" fillOpacity="0.4" stroke="currentColor" strokeWidth="2.2" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                          <path d="M3 3v18h18" />
                          <path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3" />
                        </svg>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={ampliadoVariable ? () => handleIndividualBarSelect(ampliadoVariable) : handleBarChartToggle}
                      className={`toggle-icon-btn ${(ampliadoVariable ? getCardChartType(ampliadoVariable) : tipoGrafico) === 'bar' ? 'active' : ''}`}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <rect x="3" y="12" width="4" height="8" rx="1" />
                        <rect x="10" y="8" width="4" height="13" />
                        <rect x="17" y="4" width="4" height="16" rx="1" />
                      </svg>
                    </button>
                    {(() => {
                      const isDataLabelsActive = ampliadoVariable ? getCardDataLabels(ampliadoVariable) : showDataLabels;
                      return (
                        <button
                          type="button"
                          onClick={ampliadoVariable ? () => handleIndividualDataLabelsToggle(ampliadoVariable) : handleGlobalDataLabelsToggle}
                          className={`toggle-icon-btn ${isDataLabelsActive ? 'active' : ''}`}
                          style={{
                            backgroundColor: isDataLabelsActive ? '#2563eb' : 'transparent',
                            color: isDataLabelsActive ? '#ffffff' : '#475569'
                          }}
                          title={isDataLabelsActive ? (isEn ? 'Hide values' : 'Ocultar valores de lecturas') : (isEn ? 'Show values above points' : 'Mostrar valores sobre los puntos')}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" width="14" height="14">
                            <line x1="4" y1="9" x2="20" y2="9" />
                            <line x1="4" y1="15" x2="20" y2="15" />
                            <line x1="10" y1="3" x2="8" y2="21" />
                            <line x1="16" y1="3" x2="14" y2="21" />
                          </svg>
                        </button>
                      );
                    })()}
                  </div>
                  )}

                  {/* Botón cerrar solo icono SVG */}
                  <button
                    type="button"
                    onClick={() => { setShowModalAmpliado(false); setIsDayViewMode(false); setSelectedDayDate(''); setDayStartHour(0); setDayEndHour(null); }}
                    className="ampliado-modal-close-btn"
                    style={{ padding: '6px 8px', borderRadius: '8px' }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                      <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                    </svg>
                  </button>
                </div>
              </div>

              {/* Overlay global sobre todo el modal al descargar PNG (fuera de chartAmpliadoRef para que no salga en la foto) */}
              {isDownloadingChartImage && (
                <div
                  role="status"
                  aria-live="polite"
                  style={{
                    position: 'absolute',
                    inset: 0,
                    zIndex: 200,
                    background: 'rgba(255, 255, 255, 0.88)',
                    backdropFilter: 'blur(3px)',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    gap: '12px'
                  }}
                >
                  <style>{`@keyframes ampliado-dl-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
                  <svg viewBox="0 0 50 50" width="46" height="46" fill="none" style={{ animation: 'ampliado-dl-spin 0.85s linear infinite' }}>
                    <circle cx="25" cy="25" r="20" stroke="#e2e8f0" strokeWidth="5" />
                    <path d="M25 5 A20 20 0 0 1 45 25" stroke="#b91c1c" strokeWidth="5" strokeLinecap="round" />
                  </svg>
                  <span style={{ fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>
                    {language === 'en' ? 'Downloading image...' : 'Descargando imagen...'}
                  </span>
                </div>
              )}

              {/* Contenedor exportable a imagen PNG (Incluye Nodo, Ubicación, Métrica y Gráfico completo) */}
              <div
                ref={chartAmpliadoRef}
                style={{
                  background: '#ffffff',
                  display: 'flex',
                  flexDirection: 'column',
                  flex: 1,
                  minHeight: 0,
                  padding: '0.75rem 1.25rem',
                  position: 'relative'
                }}
              >
                {/* Encabezado visible dentro de la imagen exportada */}
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', marginBottom: '0.65rem', paddingBottom: '0.5rem', borderBottom: '1px solid #f1f5f9', flexShrink: 0 }}>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}>
                      <span style={{ color: '#b91c1c', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="18" height="18">
                          <rect x="4" y="4" width="16" height="16" rx="2" />
                          <rect x="9" y="9" width="6" height="6" />
                          <path d="M9 1v3M15 1v3M9 20v3M15 20v3M1 9h3M1 15h3M20 9h3M20 15h3" />
                        </svg>
                      </span>
                      <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f2c59' }}>
                        {nodoSeleccionado.nombre}
                      </h3>
                    </div>
                    <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', color: '#64748b', fontSize: '0.78rem', fontWeight: 600 }}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14" style={{ color: '#2563eb' }}>
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                        <circle cx="12" cy="10" r="3" />
                      </svg>
                      <span>{mapUbicacionNombre}</span>
                    </div>
                  </div>

                  {(() => {
                    const targetL = ampliadoVariable
                      ? nodoSeleccionado.lecturas?.find(l => getLecturaUniqueKey(l) === String(ampliadoVariable) || l.data_type === ampliadoVariable)
                      : (!isByUnitMode && lecturaSeleccionada ? lecturaSeleccionada : null);
                    if (!targetL) return null;
                    const sensorName = getSensorName(targetL) || (language === 'en' ? 'Integrated Sensor' : 'Sensor Integrado');
                    const metricName = language === 'en'
                      ? (targetL.tipo_en || targetL.nombre_en || targetL.tipo || targetL.data_type)
                      : (targetL.tipo_es || targetL.nombre || targetL.tipo || targetL.data_type);

                    return (
                      <div style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                        {isDayViewMode && selectedDayDate && (
                          <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px', fontSize: '0.78rem', fontWeight: 800, color: '#b91c1c', background: '#fef2f2', border: '1.5px solid #fecaca', borderRadius: '8px', padding: '4px 10px' }}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="13" height="13">
                              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                              <line x1="16" y1="2" x2="16" y2="6" />
                              <line x1="8" y1="2" x2="8" y2="6" />
                              <line x1="3" y1="10" x2="21" y2="10" />
                            </svg>
                            {selectedDayDate.split('-').reverse().join('/')}
                          </span>
                        )}
                        <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#eff6ff', border: '1.5px solid #bfdbfe', padding: '4px 10px', borderRadius: '8px', color: '#2563eb' }}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="13" height="13" style={{ flexShrink: 0, display: 'block' }}>
                            <rect x="4" y="4" width="16" height="16" rx="3" />
                            <circle cx="12" cy="12" r="3" fill="currentColor" fillOpacity="0.25" />
                            <line x1="12" y1="1" x2="12" y2="4" strokeLinecap="round" />
                            <line x1="12" y1="20" x2="12" y2="23" strokeLinecap="round" />
                            <line x1="1" y1="12" x2="4" y2="12" strokeLinecap="round" />
                            <line x1="20" y1="12" x2="23" y2="12" strokeLinecap="round" />
                          </svg>
                          <span style={{ fontSize: '0.84rem', fontWeight: 800, color: '#2563eb', lineHeight: 1, display: 'inline-block' }}>
                            {metricName} {sensorName ? `- ${sensorName}` : ''}
                          </span>
                        </div>
                      </div>
                    );
                  })()}
                </div>

                {/* Chart canvas — fills remaining vertical height */}
                <div className="ampliado-modal-body" style={{ flex: 1, minHeight: 0, height: '100%', display: 'flex', flexDirection: 'column', padding: 0, position: 'relative' }}>
                  {isDayViewMode && loadingDayData ? (
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '12px', minHeight: '280px' }}>
                      <style>{`@keyframes ampliado-day-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
                      <svg viewBox="0 0 50 50" width="44" height="44" fill="none" style={{ animation: 'ampliado-day-spin 0.85s linear infinite' }}>
                        <circle cx="25" cy="25" r="20" stroke="#dbeafe" strokeWidth="5" />
                        <path d="M25 5 A20 20 0 0 1 45 25" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
                      </svg>
                      <span style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f2c59' }}>
                        {language === 'en' ? 'Loading day readings...' : 'Cargando lecturas del día...'}
                      </span>
                    </div>
                  ) : isDayViewMode && !loadingDayData && (!dayChartData || !dayChartData.some(p => p.hasData)) ? (
                    <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '8px', minHeight: '280px', color: '#64748b' }}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" width="40" height="40">
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <p style={{ margin: 0, fontSize: '0.95rem', fontWeight: 700, color: '#334155' }}>
                        {language === 'en' ? 'No readings were received on this day.' : 'En este día no se recibieron lecturas.'}
                      </p>
                    </div>
                  ) : (() => {
                    const isModalLive = ampliadoVariable ? getCardLiveMode(ampliadoVariable) : liveMode;
                    const modalActiveVariables = ampliadoVariable
                      ? { [ampliadoVariable]: true }
                      : (!isByUnitMode && lecturaSeleccionada ? { [getLecturaUniqueKey(lecturaSeleccionada)]: true } : activeVariables);
                    return (
                      <PublicRechartsChart
                        history={isDayViewMode ? dayChartData : getEffectiveChartHistory(isModalLive)}
                        nodoSeleccionado={nodoSeleccionado}
                        activeVariables={modalActiveVariables}
                        liveTrigger={liveTrigger}
                        selectedSensorFilter={selectedSensorFilter}
                        tipoGrafico={ampliadoVariable ? getCardChartType(ampliadoVariable) : tipoGrafico}
                        showAreaGradient={ampliadoVariable ? getCardGradient(ampliadoVariable) : showAreaGradient}
                        showDataLabels={ampliadoVariable ? getCardDataLabels(ampliadoVariable) : showDataLabels}
                        isAmpliado={true}
                        liveMode={isDayViewMode ? false : isModalLive}
                        hideLegend={Boolean(ampliadoVariable || (!isByUnitMode && lecturaSeleccionada))}
                        chartLayoutMode={chartLayoutMode}
                        selectedUnitMap={selectedUnitMap}
                        setSelectedUnitMap={setSelectedUnitMap}
                        metricasPresets={metricasPresets}
                        isByUnitMode={isByUnitMode}
                        isDayViewMode={isDayViewMode}
                        dayStartSlot={effectiveStartSlot}
                        dayEndSlot={effectiveEndSlot}
                      />
                    );
                  })()}
                </div>
              </div>

              {/* Barra inferior de navegación con flechas (cuando está la opción Varios Gráficos activa) */}
              {chartLayoutMode === 'multiple' && (() => {
                const activeLecturasToRender = filteredLecturas.filter(l => isLecturaActive(l, activeVariables) && !shouldHideMetricFromCharts(l, 'multiple', metricasPresets));
                if (activeLecturasToRender.length <= 1) return null;
                const curIdx = activeLecturasToRender.findIndex(l => getLecturaUniqueKey(l) === String(ampliadoVariable) || l.data_type === ampliadoVariable);
                const validIdx = curIdx >= 0 ? curIdx : 0;
                const curLect = activeLecturasToRender[validIdx];
                const varName = curLect ? (curLect.alias || (language === 'en' ? (curLect.tipo_en || curLect.tipo) : (curLect.tipo_es || curLect.tipo))) : '';
                const sensorName = curLect ? getSensorName(curLect) : '';

                return (
                  <div
                    className="ampliado-modal-nav-bar"
                    style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '16px',
                      padding: '0.6rem 1rem',
                      borderTop: '1px solid #f1f5f9',
                      background: '#f8fafc',
                      flexShrink: 0
                    }}
                  >
                    <button
                      type="button"
                      onClick={handlePrevAmpliado}
                      style={{
                        background: '#ffffff',
                        border: '1.5px solid #cbd5e1',
                        borderRadius: '50%',
                        width: '36px',
                        height: '36px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        color: '#0f2c59',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
                        transition: 'all 0.2s ease'
                      }}
                      title={language === 'en' ? 'Previous Chart' : 'Gráfico Anterior'}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
                        <polyline points="15 18 9 12 15 6" />
                      </svg>
                    </button>

                    <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#0f2c59', userSelect: 'none' }}>
                      {validIdx + 1} / {activeLecturasToRender.length}: {varName}
                    </span>

                    <button
                      type="button"
                      onClick={handleNextAmpliado}
                      style={{
                        background: '#ffffff',
                        border: '1.5px solid #cbd5e1',
                        borderRadius: '50%',
                        width: '36px',
                        height: '36px',
                        display: 'inline-flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        cursor: 'pointer',
                        color: '#0f2c59',
                        boxShadow: '0 2px 6px rgba(0,0,0,0.06)',
                        transition: 'all 0.2s ease'
                      }}
                      title={language === 'en' ? 'Next Chart' : 'Siguiente Gráfico'}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </button>
                  </div>
                );
              })()}
            </div>
          </div>
        )}

      </div>
    </>
  );
}