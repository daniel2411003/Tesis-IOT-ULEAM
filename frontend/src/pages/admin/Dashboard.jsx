import { API_BASE_URL, fetchWithAuth, fetchDeduplicated } from '../../config/api';
import { echo } from '../../config/echo';
import React, { useState, useEffect } from 'react';
import { Link, NavLink, Outlet, useSearchParams } from 'react-router-dom';
import { useLanguage } from '../../context/LanguageContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { AreaChart, Area, BarChart, Bar, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, LabelList, ReferenceLine } from 'recharts';
import html2canvas from 'html2canvas';
import * as L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import '../../styles/components/admin/Dashboard.css';
import '../../styles/pages/admin/MonitorEnVivo.css';
import ModalExportarCSV from '../../components/ModalExportarCSV';
import { formatDecimalValue, resolveConvertedValueAndUnit, UnitSwitcherBadge, directConvert, getStorageBaseUnit, normalizeSourceUnit } from '../../utils/unitConverter';

const formatImageUrl = (url) => {
  const backendHost = API_BASE_URL.replace(/\/api\/?$/, '');
  const cleanUrl = url || '/symbols/default.webp';
  if (cleanUrl.startsWith('http://') || cleanUrl.startsWith('https://') || cleanUrl.startsWith('data:')) return cleanUrl;
  let clean = cleanUrl.trim().replace(/^\/?public\//, '/');
  if (!clean.startsWith('/')) clean = '/' + clean;
  const relativePath = clean.startsWith('/storage/') ? clean.replace('/storage', '') : clean;
  return `${backendHost}${relativePath}`;
};

// Note: formatDecimalValue is imported from unitConverter above

const downloadChartImage = async (elementId, filename = 'grafico.png', onLoadingChange = null) => {
  const el = document.getElementById(elementId);
  if (!el) return;
  if (onLoadingChange) {
    onLoadingChange(true);
    await new Promise(resolve => requestAnimationFrame(() => setTimeout(resolve, 40)));
  }
  const origPaddingBottom = el.style.paddingBottom;
  const origOverflow = el.style.overflow;
  el.style.paddingBottom = '45px';
  el.style.overflow = 'visible';

  const isMainContainer = elementId === 'main-visual-container';

  // 1. Buscar elementos no-export y los distintos encabezados de exportación
  const noExportNodes = Array.from(el.querySelectorAll('.no-export'));
  const mainHeaderNodes = Array.from(el.querySelectorAll('.main-export-header'));
  const individualHeaderNodes = Array.from(el.querySelectorAll('.individual-export-header'));

  const originalNoExportDisplays = noExportNodes.map(node => node.style.display);
  const originalMainHeaderDisplays = mainHeaderNodes.map(node => node.style.display);
  const originalIndivHeaderDisplays = individualHeaderNodes.map(node => node.style.display);

  // 2. Ocultar botones y controles de la interfaz en la descarga
  noExportNodes.forEach(node => {
    node.style.setProperty('display', 'none', 'important');
  });

  // 3. Gestionar visibilidad de encabezados:
  if (isMainContainer) {
    // Para la descarga macro completa: mostrar el encabezado principal ÚNICAMENTE UNA VEZ arriba de todos los gráficos
    mainHeaderNodes.forEach(node => {
      node.style.setProperty('display', 'block', 'important');
    });
    // Ocultar encabezados individuales para que NO se repita Nodo, Ubicación y Categoría en cada tarjeta
    individualHeaderNodes.forEach(node => {
      node.style.setProperty('display', 'none', 'important');
    });
  } else {
    // Para la descarga de una sola tarjeta individual: mostrar el encabezado individual de esa tarjeta
    individualHeaderNodes.forEach(node => {
      node.style.setProperty('display', 'block', 'important');
    });
    mainHeaderNodes.forEach(node => {
      node.style.setProperty('display', 'none', 'important');
    });
  }

  try {
    const targetHeight = el.scrollHeight + 20;
    const canvas = await html2canvas(el, {
      backgroundColor: '#ffffff',
      scale: 2,
      useCORS: true,
      logging: false,
      height: targetHeight,
      windowHeight: targetHeight,
    });

    const dataUrl = canvas.toDataURL('image/png');
    const link = document.createElement('a');
    link.download = filename;
    link.href = dataUrl;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  } catch (err) {
    console.error('Error descargando imagen del gráfico:', err);
  } finally {
    el.style.paddingBottom = origPaddingBottom;
    el.style.overflow = origOverflow;
    // 4. Restablecer exactamente los estilos de la interfaz en pantalla
    noExportNodes.forEach((node, i) => {
      node.style.display = originalNoExportDisplays[i];
    });
    mainHeaderNodes.forEach((node, i) => {
      node.style.display = originalMainHeaderDisplays[i];
    });
    individualHeaderNodes.forEach((node, i) => {
      node.style.display = originalIndivHeaderDisplays[i];
    });
    if (onLoadingChange) onLoadingChange(false);
  }
};

// Dynamic Icons and Themes matching En Vivo interface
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

// Custom Inline SVG Icons matching the image
const NodesIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
    <rect x="2" y="2" width="20" height="8" rx="1.5" />
    <rect x="2" y="14" width="20" height="8" rx="1.5" />
    <circle cx="6" cy="6" r="1.5" fill="currentColor" />
    <circle cx="6" cy="18" r="1.5" fill="currentColor" />
  </svg>
);

const LocationsIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
    <path d="M18 8A6 6 0 0 0 6 8c0 7-6 9-6 9h24s-6-2-6-9z" />
    <path d="M13.73 21a2 2 0 0 1-3.46 0" />
  </svg>
);

const UsersIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
    <path d="M14 9V5a3 3 0 0 0-3-3l-4 9v11h11.28a2 2 0 0 0 2-1.7l1.38-9a2 2 0 0 0-2-2.3zM7 22H4a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2h3" />
  </svg>
);

const StarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
    <polygon points="12 2 15.09 8.26 22 9.27 17 14.14 18.18 21.02 12 17.77 5.82 21.02 7 14.14 2 9.27 8.91 8.26 12 2" />
  </svg>
);
// Componente de Select Personalizado para Estación / Nodo (igual a MonitorEnVivo & HistoricoAgregado)
const DashboardCustomSelectNode = ({ nodos, selectedSerial, onSelect }) => {
  const [open, setOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [expandedCategories, setExpandedCategories] = useState({});
  const ref = React.useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) {
        setOpen(false);
        setSearchQuery('');
        setExpandedCategories({});
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedNode = nodos.find(n => n.serial_number === selectedSerial);

  const groupedNodos = React.useMemo(() => {
    const groups = {};
    (nodos || []).forEach(n => {
      const cat = n.categoria || 'Estación meteorológica';
      if (!groups[cat]) groups[cat] = [];
      groups[cat].push(n);
    });
    return groups;
  }, [nodos]);

  const activeCategoryKey = Object.keys(expandedCategories).find(k => expandedCategories[k]);

  const filteredNodos = React.useMemo(() => {
    if (!searchQuery.trim()) return [];
    const q = searchQuery.toLowerCase();
    return (nodos || []).filter(n =>
      (n.serial_number && n.serial_number.toLowerCase().includes(q)) ||
      (n.nombre && n.nombre.toLowerCase().includes(q)) ||
      (n.categoria && n.categoria.toLowerCase().includes(q))
    );
  }, [nodos, searchQuery]);

  return (
    <div className="dash-select-container" ref={ref} style={{ position: 'relative', zIndex: open ? 999999 : 10 }}>
      <label className="dash-select-label">Seleccione estación</label>
      <button
        type="button"
        className={`dash-select-trigger ${open ? 'active' : ''}`}
        onClick={() => {
          setOpen(!open);
          if (open) {
            setSearchQuery('');
            setExpandedCategories({});
          }
        }}
      >
        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {selectedNode ? (selectedNode.nombre || `${selectedNode.categoria || 'Nodo'} (${selectedNode.serial_number})`) : '-- Nodo --'}
        </span>
        <svg className={`dash-select-chevron ${open ? 'rotated' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div style={{ position: 'absolute', top: '100%', left: 0, marginTop: '6px', zIndex: 9999999, display: 'flex' }}>
          <div className="custom-dropdown-menu" style={{ position: 'relative', top: 0, marginTop: 0, minWidth: '280px', zIndex: 9999999 }}>

            <div className="dropdown-search-wrapper" onClick={e => e.stopPropagation()}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
              <input
                type="text"
                placeholder="Buscar nodo..."
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                autoFocus
              />
            </div>

            <div className="dropdown-list-wrapper">
              {searchQuery.trim() !== '' ? (
                filteredNodos.length > 0 ? (
                  filteredNodos.map(n => (
                    <div
                      key={n.id || n.serial_number}
                      className={`custom-dropdown-item ${selectedSerial === n.serial_number ? 'active' : ''}`}
                      onClick={() => {
                        onSelect(n.serial_number);
                        setOpen(false);
                        setSearchQuery('');
                        setExpandedCategories({});
                      }}
                    >
                      {n.nombre || n.categoria} ({n.serial_number})
                    </div>
                  ))
                ) : (
                  <div className="dropdown-no-results">No se encontraron nodos</div>
                )
              ) : (
                <>
                  <div
                    className={`custom-dropdown-item ${!selectedSerial ? 'active' : ''}`}
                    onClick={() => {
                      onSelect('');
                      setOpen(false);
                      setSearchQuery('');
                      setExpandedCategories({});
                    }}
                  >
                    -- Todos los nodos --
                  </div>
                  {Object.entries(groupedNodos).map(([cat, catNodos]) => (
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
                        <svg className="dropdown-category-chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16" style={{ transform: 'rotate(-90deg)', transition: 'none' }}>
                          <polyline points="6 9 12 15 18 9"></polyline>
                        </svg>
                      </div>
                    </div>
                  ))}
                </>
              )}
            </div>
          </div>

          {/* Sub Menu / Flyout */}
          {searchQuery.trim() === '' && activeCategoryKey && groupedNodos[activeCategoryKey] && (
            <div className="custom-dropdown-menu" style={{ position: 'relative', top: 0, marginTop: 0, marginLeft: '4px', minWidth: '220px' }}>
              <div className="dropdown-category-header" style={{ cursor: 'default', background: '#f8fafc', borderBottom: '1px solid #e2e8f0' }}>
                <span className="dropdown-category-title" style={{ color: '#262626' }}>
                  {activeCategoryKey}
                </span>
              </div>
              <div className="dropdown-list-wrapper">
                {groupedNodos[activeCategoryKey].map(n => (
                  <div
                    key={n.id || n.serial_number}
                    className={`custom-dropdown-item ${selectedSerial === n.serial_number ? 'active' : ''}`}
                    onClick={() => {
                      onSelect(n.serial_number);
                      setOpen(false);
                      setSearchQuery('');
                      setExpandedCategories({});
                    }}
                  >
                    {n.nombre || n.categoria} ({n.serial_number})
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};

// Helper para obtener el nombre del sensor asociado a una variable/lectura
const getSensorName = (l) => {
  if (!l) return '';
  if (typeof l.sensor === 'string' && l.sensor.trim()) return l.sensor.trim();
  if (l.sensor && typeof l.sensor === 'object' && (l.sensor.nombre || l.sensor.name || l.sensor.name_es || l.sensor.name_en)) {
    return (l.sensor.nombre || l.sensor.name || l.sensor.name_es || l.sensor.name_en).trim();
  }
  if (typeof l.sensor_nombre === 'string' && l.sensor_nombre.trim()) return l.sensor_nombre.trim();
  if (typeof l.sensor_name === 'string' && l.sensor_name.trim()) return l.sensor_name.trim();
  if (typeof l.sensor_modelo === 'string' && l.sensor_modelo.trim()) return l.sensor_modelo.trim();
  return '';
};

// Helper para verificar si hay datos telemétricos reales para una métrica/selección en la lista de lecturas
const hasDataForSelection = (sel, dataList) => {
  if (!sel || !dataList || !Array.isArray(dataList) || dataList.length === 0) return false;
  const dataKey = `${sel.serial_number}_${sel.clave_mqtt}`;
  return dataList.some(pt => {
    if (!pt || pt.isPadding || pt.hideLabel || (typeof pt.time === 'string' && pt.time.startsWith('__'))) return false;
    const v1 = sel.unique_key ? pt[sel.unique_key] : undefined;
    const v2 = pt[dataKey];
    const v3 = sel.clave_mqtt ? pt[sel.clave_mqtt] : undefined;
    return (v1 !== undefined && v1 !== null && v1 !== '') ||
      (v2 !== undefined && v2 !== null && v2 !== '') ||
      (v3 !== undefined && v3 !== null && v3 !== '');
  });
};


// Componente de Select Personalizado para Métrica / Variable
const DashboardCustomSelectVar = ({ lecturas, selectedKey, disabled, onSelect }) => {
  const [open, setOpen] = useState(false);
  const ref = React.useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (ref.current && !ref.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const selectedLectura = lecturas.find(l => l.data_type === selectedKey);
  const selectedSensorName = getSensorName(selectedLectura);
  const triggerLabel = selectedKey === 'TODAS'
    ? '-- Todas las variables --'
    : (selectedLectura
      ? (selectedSensorName ? `${selectedLectura.tipo} (${selectedLectura.unidad || ''}) [Sensor: ${selectedSensorName}]` : `${selectedLectura.tipo} (${selectedLectura.unidad || ''})`)
      : '-- Variable --');

  return (
    <div className="dash-select-container" ref={ref} style={{ position: 'relative', zIndex: open ? 999999 : 10 }}>
      <label className="dash-select-label">Seleccione métrica</label>
      <button
        type="button"
        disabled={disabled}
        className={`dash-select-trigger ${open ? 'active' : ''}`}
        onClick={() => !disabled && setOpen(!open)}
      >
        <span style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
          {triggerLabel}
        </span>
        <svg className={`dash-select-chevron ${open ? 'rotated' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && !disabled && (
        <div className="dash-select-dropdown">
          <div
            className={`dash-select-item ${!selectedKey ? 'selected' : ''}`}
            onClick={() => {
              onSelect('');
              setOpen(false);
            }}
          >
            <span>-- Variable --</span>
            {!selectedKey && (
              <svg viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="3" width="14" height="14">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            )}
          </div>

          {/* Opción TODAS las variables */}
          {lecturas.length > 0 && (
            <div
              className={`dash-select-item ${selectedKey === 'TODAS' ? 'selected' : ''}`}
              style={{ fontWeight: 700, color: '#FF0000', background: selectedKey === 'TODAS' ? 'rgba(255, 0, 0, 0.06)' : '#f8fafc', borderBottom: '1px dashed #e2e8f0' }}
              onClick={() => {
                onSelect('TODAS');
                setOpen(false);
              }}
            >
              <span>-- Todas las variables --</span>
              {selectedKey === 'TODAS' && (
                <svg viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="3" width="14" height="14">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
              )}
            </div>
          )}

          {lecturas.map(l => {
            const isSelected = selectedKey === l.data_type;
            const sensorName = getSensorName(l);
            return (
              <div
                key={l.data_type}
                className={`dash-select-item ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  onSelect(l.data_type);
                  setOpen(false);
                }}
              >
                <span>{l.tipo} ({l.unidad || ''}) {sensorName ? `[Sensor: ${sensorName}]` : ''}</span>
                {isSelected && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="3" width="14" height="14">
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

const SensorMenuNameScroll = ({ name }) => {
  const containerRef = React.useRef(null);
  const textRef = React.useRef(null);
  const [isOverflowing, setIsOverflowing] = React.useState(false);
  const [scrollDist, setScrollDist] = React.useState(0);

  React.useEffect(() => {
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

export default function Dashboard() {
  const [searchParams, setSearchParams] = useSearchParams();
  const { language, triggerContentLoading } = useLanguage();
  usePageTitle({ es: 'Panel de Control', en: 'Dashboard' }, 'Admin · IoT ULEAM');
  const [loading, setLoading] = useState(true);
  const [isDownloadingImage, setIsDownloadingImage] = useState(false);
  const [isLoadingDateData, setIsLoadingDateData] = useState(false);
  const [isLoadingBottomSection, setIsLoadingBottomSection] = useState(false);
  const prevTelemetrySerialRef = React.useRef(null);
  const hasInitialCenteredRef = React.useRef(false);
  // Unit switcher state
  const [selectedUnitMap, setSelectedUnitMap] = useState({});
  const [metricasPresets, setMetricasPresets] = useState([]);

  // Helper: returns the currently active (display) unit symbol for a given selection object
  const getActiveUnit = React.useCallback((sel) => {
    if (!sel) return '';
    const metricKey = String(sel.data_type || sel.clave_mqtt || sel.tipo || '').trim().toLowerCase();
    const selectedObj = selectedUnitMap[metricKey];
    return selectedObj ? (selectedObj.unit || selectedObj.name || sel.unidad || '') : (sel.unidad || '');
  }, [selectedUnitMap]);

  useEffect(() => {
    fetchWithAuth(`${API_BASE_URL}/metricas-presets`)
      .then(res => res.json())
      .then(data => { if (Array.isArray(data)) setMetricasPresets(data); })
      .catch(() => { });
  }, []);

  // Database states
  const [nodos, setNodos] = useState([]);
  const [ubicaciones, setUbicaciones] = useState([]);
  const [totalUsuarios, setTotalUsuarios] = useState(0);
  const [noticias, setNoticias] = useState([]);
  const [categorias, setCategorias] = useState([]);

  // Live Dashboard & Historical Date states
  const todayDateStr = React.useMemo(() => {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }, []);

  const [selectedDate, setSelectedDate] = useState(todayDateStr);
  const [selectedHour, setSelectedHour] = useState('latest');
  const [liveData, setLiveData] = useState([]);
  const [allVarsLiveData, setAllVarsLiveData] = useState([]);
  const [chartOffset, setChartOffset] = useState(0); // Offset desde el final de liveData (ventana de 10)

  // Telemetry section category, node & variable selection mode (Same-Unit Multi-variable)
  const [selectedTelemetryCategory, setSelectedTelemetryCategory] = useState('');
  const [categoryDropdownOpen, setCategoryDropdownOpen] = useState(false);
  const [selectedTelemetryNodeSerial, setSelectedTelemetryNodeSerial] = useState('');
  const [checkedVarKeys, setCheckedVarKeys] = useState([]); // array of checked data_type keys
  const [pendingSelections, setPendingSelections] = useState([]);
  const [liveMode, setLiveMode] = useState(false); // false = Base de datos (por fecha), true = En vivo (WebSockets / Buffer)
  const [isByUnitMode, setIsByUnitMode] = useState(false); // false = Navegación libre de variable única, true = Multiselección por unidad
  const [isIndividualMultiMode, setIsIndividualMultiMode] = useState(false); // false = Gráfico único, true = Gráficos individuales por variable
  const [chartMode, setChartMode] = useState('area'); // 'area', 'bar', 'line'
  const [individualChartSettings, setIndividualChartSettings] = useState({}); // { [dataKey]: { chartMode, maxReadingsToShow, showDataLabels } }
  const [showDataLabels, setShowDataLabels] = useState(false); // false = ocultar etiquetas por defecto
  const [selectedSensorFilter, setSelectedSensorFilter] = useState('ALL');
  const [isSensorFilterMenuOpen, setIsSensorFilterMenuOpen] = useState(false);
  const sensorFilterMenuRef = React.useRef(null);

  const [isMapFullscreen, setIsMapFullscreen] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return params.get('fullscreen') === 'true';
    } catch (e) {
      return false;
    }
  });

  const toggleMapFullscreen = React.useCallback(() => {
    setIsMapFullscreen(prev => {
      const next = !prev;
      setTimeout(() => {
        if (mapInstanceRef.current) {
          mapInstanceRef.current.invalidateSize();
        }
      }, 150);
      return next;
    });
  }, []);

  useEffect(() => {
    // 1. Sincronizar parámetro identificador en la URL (?fullscreen=true)
    if (isMapFullscreen) {
      if (searchParams.get('fullscreen') !== 'true') {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.set('fullscreen', 'true');
        setSearchParams(nextParams, { replace: true });
      }
    } else {
      if (searchParams.has('fullscreen')) {
        const nextParams = new URLSearchParams(searchParams);
        nextParams.delete('fullscreen');
        setSearchParams(nextParams, { replace: true });
      }
    }

    // 2. Eliminar completamente barras de desplazamiento en html y body
    if (isMapFullscreen) {
      document.documentElement.classList.add('map-fullscreen-active');
      document.body.classList.add('map-fullscreen-active');
      document.documentElement.style.overflow = 'hidden';
      document.body.style.overflow = 'hidden';
    } else {
      document.documentElement.classList.remove('map-fullscreen-active');
      document.body.classList.remove('map-fullscreen-active');
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
    }

    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isMapFullscreen) {
        setIsMapFullscreen(false);
        setTimeout(() => {
          if (mapInstanceRef.current) {
            mapInstanceRef.current.invalidateSize();
          }
        }, 150);
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.documentElement.classList.remove('map-fullscreen-active');
      document.body.classList.remove('map-fullscreen-active');
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [isMapFullscreen]);

  const [nodeDropdownOpen, setNodeDropdownOpen] = useState(false);
  const [maxReadingsToShow, setMaxReadingsToShow] = useState(() => {
    if (typeof window !== 'undefined' && window.innerWidth <= 768) {
      return 10;
    }
    return 15;
  }); // Límite configurable de lecturas por ventana (10 en celular, 15 en PC)
  const [showExportModal, setShowExportModal] = useState(false);

  // Control de responsividad: En pantallas de celular (<= 768px) por defecto y máximo 10 lecturas
  React.useEffect(() => {
    const handleCheckMobileLimit = () => {
      if (typeof window !== 'undefined' && window.innerWidth <= 768) {
        setMaxReadingsToShow(prev => {
          const val = Number(prev) || 10;
          return val > 10 ? 10 : val;
        });
      }
    };
    handleCheckMobileLimit();
    window.addEventListener('resize', handleCheckMobileLimit);
    return () => window.removeEventListener('resize', handleCheckMobileLimit);
  }, []);

  const categoryDropdownRef = React.useRef(null);
  const nodeDropdownRef = React.useRef(null);
  const dateInputRef = React.useRef(null);
  const hourDropdownRef = React.useRef(null);
  const clockSvgRef = React.useRef(null);

  const [hourDropdownOpen, setHourDropdownOpen] = useState(false);
  const [isDraggingClock, setIsDraggingClock] = useState(false);

  // Derivar el estado del reloj (1..12 y AM/PM) a partir de selectedHour
  const clockState = React.useMemo(() => {
    const hNum = parseInt(selectedHour, 10);
    if (isNaN(hNum)) {
      return { clock12: 12, isPM: true, isPreset: true };
    }
    const isPM = hNum >= 12;
    let clock12 = hNum % 12;
    if (clock12 === 0) clock12 = 12;
    return { clock12, isPM, isPreset: false };
  }, [selectedHour]);

  // Manejador de clics y arrastre sobre el reloj analógico
  const handleClockPointerEvent = React.useCallback((e) => {
    if (!clockSvgRef.current) return;
    const rect = clockSvgRef.current.getBoundingClientRect();
    const touch = e.touches && e.touches[0] ? e.touches[0] : (e.changedTouches && e.changedTouches[0] ? e.changedTouches[0] : e);
    const clientX = touch.clientX;
    const clientY = touch.clientY;

    const dx = clientX - (rect.left + rect.width / 2);
    const dy = clientY - (rect.top + rect.height / 2);

    let angleDeg = Math.atan2(dy, dx) * (180 / Math.PI) + 90;
    if (angleDeg < 0) angleDeg += 360;

    let selectedH = Math.round(angleDeg / 30);
    if (selectedH === 0 || selectedH === 13) selectedH = 12;
    if (selectedH > 12) selectedH = 12;

    const hNum = parseInt(selectedHour, 10);
    const currentIsPM = !isNaN(hNum) ? hNum >= 12 : true;

    let h24 = 0;
    if (currentIsPM) {
      h24 = selectedH === 12 ? 12 : selectedH + 12;
    } else {
      h24 = selectedH === 12 ? 0 : selectedH;
    }
    setSelectedHour(String(h24));
  }, [clockSvgRef, selectedHour]);

  // Alternar entre AM y PM manteniendo la hora de 12 horas seleccionada
  const handleToggleAMPM = (targetIsPM) => {
    let { clock12 } = clockState;
    let h24 = 0;
    if (targetIsPM) {
      h24 = clock12 === 12 ? 12 : clock12 + 12;
    } else {
      h24 = clock12 === 12 ? 0 : clock12;
    }
    setSelectedHour(String(h24));
  };

  // Obtener la etiqueta formateada para el botón principal del selector de hora
  const getHourButtonLabel = () => {
    if (selectedHour === 'latest') return language === 'en' ? 'Latest readings' : 'Últimas lecturas';
    if (selectedHour === 'all') return language === 'en' ? 'Full day' : 'Día entero';
    if (selectedHour === 'morning') return language === 'en' ? 'Morning' : 'Mañana';
    if (selectedHour === 'afternoon') return language === 'en' ? 'Afternoon' : 'Tarde';
    if (selectedHour === 'night') return language === 'en' ? 'Night' : 'Noche';

    const hNum = parseInt(selectedHour, 10);
    if (!isNaN(hNum)) {
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(hNum)}:00`;
    }
    return selectedHour;
  };

  const handleGlobalChartModeChange = (mode) => {
    setChartMode(mode);
    setIndividualChartSettings({});
  };

  const handleGlobalMaxReadingsChange = (valOrFn) => {
    setMaxReadingsToShow(valOrFn);
    setIndividualChartSettings({});
  };

  const handleGlobalShowDataLabelsToggle = () => {
    setShowDataLabels(prev => !prev);
    setIndividualChartSettings({});
  };

  const setIndividualChartMode = (dataKey, mode) => {
    setIndividualChartSettings(prev => ({
      ...prev,
      [dataKey]: {
        ...(prev[dataKey] || {}),
        chartMode: mode
      }
    }));
  };

  const setIndividualMaxReadings = (dataKey, val) => {
    setIndividualChartSettings(prev => ({
      ...prev,
      [dataKey]: {
        ...(prev[dataKey] || {}),
        maxReadingsToShow: val
      }
    }));
  };

  const setIndividualShowDataLabels = (dataKey, val) => {
    setIndividualChartSettings(prev => ({
      ...prev,
      [dataKey]: {
        ...(prev[dataKey] || {}),
        showDataLabels: val
      }
    }));
  };

  const handleOpenDatePicker = () => {
    if (dateInputRef.current) {
      if (typeof dateInputRef.current.showPicker === 'function') {
        dateInputRef.current.showPicker();
      } else {
        dateInputRef.current.focus();
        dateInputRef.current.click();
      }
    }
  };

  // Cerrar menús desplegables al hacer clic en cualquier lugar fuera de ellos
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (categoryDropdownRef.current && !categoryDropdownRef.current.contains(e.target)) {
        setCategoryDropdownOpen(false);
      }
      if (nodeDropdownRef.current && !nodeDropdownRef.current.contains(e.target)) {
        setNodeDropdownOpen(false);
      }
      if (hourDropdownRef.current && !hourDropdownRef.current.contains(e.target)) {
        setHourDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  useEffect(() => {
    const handleMouseUp = () => setIsDraggingClock(false);
    if (isDraggingClock) {
      window.addEventListener('mouseup', handleMouseUp);
      window.addEventListener('touchend', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mouseup', handleMouseUp);
      window.removeEventListener('touchend', handleMouseUp);
    };
  }, [isDraggingClock]);

  // Fecha del día actual en formato legible (Español / Inglés)
  const todayFormatted = React.useMemo(() => {
    const d = new Date();
    const str = d.toLocaleDateString(language === 'en' ? 'en-US' : 'es-ES', {
      weekday: 'long',
      year: 'numeric',
      month: 'long',
      day: 'numeric'
    });
    return str.charAt(0).toUpperCase() + str.slice(1);
  }, [language]);

  // Filtro de lecturas por franja horaria u hora específica
  const filteredLiveDataByHour = React.useMemo(() => {
    if (!liveData || liveData.length === 0) return [];
    if (selectedHour === 'latest' || selectedHour === 'all') return liveData;
    if (selectedHour === 'morning') {
      return liveData.filter(d => {
        const parts = (d.time || '').split(':');
        if (!parts[0]) return true;
        const h = parseInt(parts[0], 10);
        return h >= 6 && h < 12;
      });
    }
    if (selectedHour === 'afternoon') {
      return liveData.filter(d => {
        const parts = (d.time || '').split(':');
        if (!parts[0]) return true;
        const h = parseInt(parts[0], 10);
        return h >= 12 && h < 18;
      });
    }
    if (selectedHour === 'night') {
      return liveData.filter(d => {
        const parts = (d.time || '').split(':');
        if (!parts[0]) return true;
        const h = parseInt(parts[0], 10);
        return h >= 18 || h < 6;
      });
    }
    const targetHour = parseInt(selectedHour, 10);
    return liveData.filter(d => {
      const parts = (d.time || '').split(':');
      if (!parts[0]) return true;
      const h = parseInt(parts[0], 10);
      return h === targetHour;
    });
  }, [liveData, selectedHour]);

  // Formato legible del filtro de hora para la cabecera del gráfico
  const formattedHourFilter = React.useMemo(() => {
    if (selectedHour === 'latest') return language === 'en' ? 'Latest Readings' : 'Últimas Lecturas';
    if (selectedHour === 'all') return language === 'en' ? 'All Hours (24h)' : 'Todas las Horas (24h)';
    if (selectedHour === 'morning') return language === 'en' ? 'Morning (06:00 - 11:59)' : 'Mañana (06:00 - 11:59)';
    if (selectedHour === 'afternoon') return language === 'en' ? 'Afternoon (12:00 - 17:59)' : 'Tarde (12:00 - 17:59)';
    if (selectedHour === 'night') return language === 'en' ? 'Night (18:00 - 23:59)' : 'Noche (18:00 - 23:59)';
    const hNum = parseInt(selectedHour, 10);
    if (!isNaN(hNum)) {
      const pad = (n) => String(n).padStart(2, '0');
      return `${pad(hNum)}:00 - ${pad(hNum)}:59`;
    }
    return selectedHour;
  }, [selectedHour, language]);


  const getPaddedChartData = React.useCallback((dataArray) => {
    if (!dataArray || dataArray.length === 0) return [];
    const first = dataArray[0];
    const last = dataArray[dataArray.length - 1];
    const startPad = { ...first, time: '__start_pad__', isPadding: true, hideLabel: true };
    const endPad = { ...last, time: '__end_pad__', isPadding: true, hideLabel: true };
    return [startPad, ...dataArray, endPad];
  }, []);


  const renderCustomDot = React.useCallback((props) => {
    const { cx, cy, stroke, color, payload, entry } = props;
    if (!cx || !cy) return null;
    const itemData = entry || payload;
    if (itemData?.isPadding || itemData?.hideLabel || itemData?.time === '__start_pad__' || itemData?.time === '__end_pad__' || (typeof itemData?.time === 'string' && itemData.time.startsWith('__'))) {
      return null;
    }
    const strokeColor = stroke || color || '#10b981';
    return (
      <circle
        cx={cx}
        cy={cy}
        r={5}
        fill="#ffffff"
        fillOpacity={1}
        stroke={strokeColor}
        strokeWidth={2.2}
      />
    );
  }, []);

  const renderCustomActiveDot = React.useCallback((props) => {
    const { cx, cy, stroke, fill, color, payload, entry } = props;
    if (!cx || !cy) return null;
    const itemData = entry || payload;
    if (itemData?.isPadding || itemData?.hideLabel || itemData?.time === '__start_pad__' || itemData?.time === '__end_pad__' || (typeof itemData?.time === 'string' && itemData.time.startsWith('__'))) {
      return null;
    }
    const activeColor = (stroke && stroke !== '#ffffff') ? stroke : ((color && color !== '#ffffff') ? color : ((fill && fill !== '#ffffff') ? fill : '#10b981'));
    return (
      <circle
        cx={cx}
        cy={cy}
        r={7.5}
        fill={activeColor}
        fillOpacity={1}
        stroke="#ffffff"
        strokeWidth={2}
      />
    );
  }, []);

  const renderCustomLabel = React.useCallback((props) => {
    const { x, y, width, height, value, payload, entry, index, dataLength, isBarChart, style } = props;
    if (value === null || value === undefined || value === '' || typeof value === 'symbol') return null;
    const itemData = entry || payload;
    if (
      itemData?.isPadding ||
      itemData?.hideLabel ||
      itemData?.time === '__start_pad__' ||
      itemData?.time === '__end_pad__' ||
      (typeof itemData?.time === 'string' && itemData.time.startsWith('__'))
    ) {
      return null;
    }
    // En gráficos de línea y área que usan padding sintético (isBarChart !== true), suprimir index 0 e index dataLength-1
    if (!isBarChart && typeof index === 'number' && typeof dataLength === 'number' && dataLength > 2) {
      if (index === 0 || index === dataLength - 1) {
        return null;
      }
    }

    const displayValue = formatDecimalValue(value);
    const fontSz = style?.fontSize || '11.5px';

    // 1. Gráfico de Barras: Centrado en el medio vertical y horizontal con orientación vertical (-90°) si la barra es estrecha y sombreado negro de alto contraste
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
            fill={style?.fill || '#262626'}
            fontSize={fontSz}
            fontWeight={900}
            textAnchor="middle"
            dominantBaseline="central"
            transform={isNarrow ? `rotate(-90 ${centerX} ${centerY})` : undefined}
            style={{
              pointerEvents: 'none',
              userSelect: 'none',
              textShadow: '0px 1px 2px #ffffff, 0px 0px 2px #ffffff',
              filter: 'drop-shadow(0px 1px 2px rgba(255, 255, 255, 0.9))'
            }}
          >
            {displayValue}
          </text>
        );
      }
    }

    // 2. Gráficos de Línea y Área: Alternar etiquetas (arriba/abajo) cuando hay más de 5 lecturas, o todas arriba si son 5 o menos
    const realCount = (typeof dataLength === 'number' && dataLength > 2) ? dataLength - 2 : (dataLength || 0);
    const shouldAlternate = realCount > 5;
    const isEven = (typeof index === 'number' ? index : 0) % 2 === 0;
    const labelY = (shouldAlternate && !isEven) ? (y + 18) : (y - 13);

    return (
      <text
        x={x}
        y={labelY}
        fill={style?.fill || '#262626'}
        fontSize={fontSz}
        fontWeight={800}
        textAnchor="middle"
        style={{ pointerEvents: 'none', userSelect: 'none' }}
      >
        {displayValue}
      </text>
    );
  }, []);

  const renderCustomTooltip = React.useCallback((props) => {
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
          const formattedVal = formatDecimalValue(entry.value);

          return (
            <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: '6px', color: entryColor, fontSize: '0.85rem', fontWeight: 800, marginTop: '3px' }}>
              <span style={{ display: 'inline-block', width: '8px', height: '8px', borderRadius: '50%', backgroundColor: entryColor, flexShrink: 0 }}></span>
              <span>{`${formattedVal}${unitStr}`}</span>
            </div>
          );
        })}
      </div>
    );
  }, []);

  const renderCustomXAxisTick = React.useCallback((props) => {
    const { x, y, payload, totalTicks } = props;
    const val = payload?.value;
    if (!val || val === '__start_pad__' || val === '__end_pad__' || (typeof val === 'string' && val.startsWith('__'))) {
      return null;
    }
    const tickCount = typeof totalTicks === 'number' ? totalTicks : (props.visibleTicksCount || 10);
    const isDiagonal = tickCount > 3;

    if (!isDiagonal) {
      return (
        <g transform={`translate(${x},${y})`}>
          <text
            x={0}
            y={0}
            dy={14}
            fill="#475569"
            fontSize="10.5"
            fontWeight="600"
            textAnchor="middle"
          >
            {val}
          </text>
        </g>
      );
    }

    return (
      <g transform={`translate(${x},${y})`}>
        <text
          x={0}
          y={0}
          dy={10}
          transform="rotate(-35)"
          fill="#475569"
          fontSize="10"
          fontWeight="600"
          textAnchor="end"
        >
          {val}
        </text>
      </g>
    );
  }, []);

  const renderCustomYAxisTick = React.useCallback((targetItem, color) => (props) => {
    const { x, y, payload, index, visibleTicksCount, orientation } = props;
    const isRight = orientation === 'right';
    const isTopTick = visibleTicksCount > 0 && index === visibleTicksCount - 1;
    const strokeColor = color || '#475569';

    const formattedTickVal = payload.value !== null && payload.value !== undefined && !isNaN(payload.value)
      ? (Number.isInteger(Number(payload.value)) ? String(Number(payload.value)) : formatDecimalValue(payload.value))
      : payload.value;

    if (isTopTick && targetItem && !(isRight && isByUnitMode)) {
      if (typeof targetItem === 'object' && targetItem.nombre_var) {
        return (
          <g transform={`translate(${x},${y})`}>
            <foreignObject x={isRight ? -80 : -2} y={-24} width={260} height={30} style={{ overflow: 'visible' }}>
              <div style={{ display: 'inline-flex', alignItems: 'center', fontSize: '13.5px', fontWeight: 800, color: '#111827', whiteSpace: 'nowrap', userSelect: 'none' }}>
                {!isByUnitMode && <span>{targetItem.nombre_var}&nbsp;</span>}
                <UnitSwitcherBadge
                  metricItem={targetItem}
                  selectedUnitMap={selectedUnitMap}
                  setSelectedUnitMap={setSelectedUnitMap}
                  presets={metricasPresets}
                  isEn={language === 'en'}
                  withParentheses={!isByUnitMode}
                />
              </div>
            </foreignObject>
          </g>
        );
      }
      return (
        <g transform={`translate(${x},${y})`}>
          <text
            x={-2}
            y={0}
            dy={-14}
            textAnchor="start"
            fill="#111827"
            fontSize={13.5}
            fontWeight={800}
          >
            {typeof targetItem === 'string' ? targetItem : formattedTickVal}
          </text>
        </g>
      );
    }

    return (
      <g transform={`translate(${x},${y})`}>
        <text
          x={isRight ? 6 : -6}
          y={0}
          dy={4}
          textAnchor={isRight ? 'start' : 'end'}
          fill={strokeColor}
          fontSize={11}
          fontWeight={600}
        >
          {formattedTickVal}
        </text>
      </g>
    );
  }, [selectedUnitMap, setSelectedUnitMap, metricasPresets, language, isByUnitMode]);



  const getDynamicFontSize = React.useCallback((readingsCount) => {
    const cnt = Number(readingsCount) || 15;
    if (cnt <= 3) return 14;
    if (cnt <= 6) return 13;
    if (cnt <= 10) return 12;
    if (cnt <= 15) return 11.5;
    if (cnt <= 22) return 10.5;
    return 9.5;
  }, []);

  useEffect(() => {
    setChartOffset(0);
  }, [selectedHour]);

  // Al cambiar entre nodos, restablecer a 'latest' (Últimas Lecturas), 10 lecturas en celular / 15 en PC, modo 'area' y offset 0
  useEffect(() => {
    setSelectedHour('latest');
    setMaxReadingsToShow((typeof window !== 'undefined' && window.innerWidth <= 768) ? 10 : 15);
    setChartMode('area');
    setChartOffset(0);
    setIsIndividualMultiMode(false);
    setShowDataLabels(false);
    setIndividualChartSettings({});
  }, [selectedTelemetryNodeSerial]);

  const handlePrevPage = () => {
    setChartOffset(prev => prev + maxReadingsToShow);
  };

  const handleNextPage = () => {
    setChartOffset(prev => Math.max(0, prev - maxReadingsToShow));
  };

  const handleStepPrev = () => {
    setChartOffset(prev => prev + 1);
  };

  const handleStepNext = () => {
    setChartOffset(prev => Math.max(0, prev - 1));
  };

  const handleResetToLatest = () => {
    setChartOffset(0);
  };

  // Toast notifications state
  const [toasts, setToasts] = useState([]);
  const [isShaking, setIsShaking] = useState(false);

  // Map refs and state
  const mapContainerRef = React.useRef(null);
  const mapInstanceRef = React.useRef(null);
  const tileLayerRef = React.useRef(null);
  const markersRefMap = React.useRef({});
  const centerCurrentNodeRef = React.useRef(null);

  const [mapStyle, setMapStyle] = useState('google'); // 'google', 'satellite', 'dark'
  const [selectedActiveNodeIndex, setSelectedActiveNodeIndex] = useState(0);

  // Active nodes filtering & mapping
  const activeNodos = React.useMemo(() => {
    return (nodos || []).filter(n => n.is_online);
  }, [nodos]);

  const targetNavList = React.useMemo(() => {
    return nodos || [];
  }, [nodos]);

  const activeNodeNumberMap = React.useMemo(() => {
    const map = {};
    (nodos || []).forEach((n, idx) => {
      map[n.serial_number || n.id] = idx + 1;
    });
    return map;
  }, [nodos]);

  // Create SVG/HTML numbered pin marker for Leaflet
  const createNumberedMarkerIcon = React.useCallback((number, isActive, isSelected = false) => {
    const bg = isActive ? '#10b981' : '#64748b'; // Green when Online/Active, Gray when Offline
    const borderColor = isSelected ? '#3b82f6' : '#ffffff';
    const borderWidth = isSelected ? '3.5' : '2';

    // Glow and pulse ring colors matching the pin point color
    const ringBg = isActive ? 'rgba(16, 185, 129, 0.45)' : 'rgba(100, 116, 139, 0.45)';
    const ringShadow = isActive ? '0 0 14px rgba(16, 185, 129, 0.85)' : '0 0 14px rgba(100, 116, 139, 0.85)';
    const shadowFilter = isSelected
      ? (isActive ? 'drop-shadow(0px 8px 14px rgba(16, 185, 129, 0.65))' : 'drop-shadow(0px 8px 14px rgba(100, 116, 139, 0.65))')
      : (isActive ? 'drop-shadow(0px 4px 8px rgba(16, 185, 129, 0.45))' : 'drop-shadow(0px 2px 5px rgba(0,0,0,0.25))');

    const pulseRings = isSelected ? `
      <div class="marker-pulse-ring" style="background: ${ringBg}; box-shadow: ${ringShadow};"></div>
      <div class="marker-pulse-ring ring-delay" style="background: ${ringBg}; box-shadow: ${ringShadow};"></div>
    ` : '';

    return new L.DivIcon({
      className: `custom-numbered-leaflet-marker ${isSelected ? 'marker-selected-node' : ''}`,
      html: `
        <div style="position: relative; width: 34px; height: 44px; display: flex; justify-content: center; align-items: flex-start; cursor: pointer;">
          ${pulseRings}
          <svg width="34" height="44" viewBox="0 0 34 44" fill="none" xmlns="http://www.w3.org/2000/svg" style="filter: ${shadowFilter}; position: relative; z-index: 2;">
            <path d="M17 1C8.163 1 1 8.163 1 17C1 27.8 17 43 17 43C17 43 33 27.8 33 17C33 8.163 25.837 1 17 1Z" fill="${bg}" stroke="${borderColor}" stroke-width="${borderWidth}"/>
            <text x="17" y="17" fill="#ffffff" font-size="13" font-weight="800" font-family="'Montserrat', sans-serif" text-anchor="middle" dominant-baseline="central">${number}</text>
          </svg>
        </div>
      `,
      iconSize: [34, 44],
      iconAnchor: [17, 44],
      popupAnchor: [0, -42]
    });
  }, []);

  // Dynamic Map Layer Switcher (Google Roadmap, Google Satellite, CartoDB Dark)
  useEffect(() => {
    if (!mapInstanceRef.current) return;

    if (tileLayerRef.current) {
      mapInstanceRef.current.removeLayer(tileLayerRef.current);
    }

    let tileUrl = 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}';
    let tileAttr = '&copy; Google Maps';
    if (mapStyle === 'satellite') {
      tileUrl = 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}';
      tileAttr = '&copy; Google Maps';
    } else if (mapStyle === 'dark') {
      tileUrl = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
      tileAttr = '&copy; OpenStreetMap contributors &copy; CARTO';
    }

    tileLayerRef.current = L.tileLayer(tileUrl, {
      attribution: tileAttr,
      maxZoom: 20
    }).addTo(mapInstanceRef.current);
  }, [mapStyle]);

  useEffect(() => {
    document.title = "Dashboard - IoT ULEAM";

    // Fetch dashboard stats from backend database APIs with deduplicated requests
    Promise.all([
      fetchDeduplicated(`${API_BASE_URL}/nodos?lang=${language}`).then(res => res.json()),
      fetchWithAuth(`${API_BASE_URL}/ubicaciones?lang=${language}`).then(res => res.json()),
      fetchDeduplicated(`${API_BASE_URL}/noticias?lang=${language}`).then(res => res.json()),
      fetchWithAuth(`${API_BASE_URL}/users/count`).then(res => res.json()),
      fetchDeduplicated(`${API_BASE_URL}/categorias?lang=${language}`).then(res => res.json())
    ])
      .then(([nodosData, ubiData, noticiasData, userCountData, catsData]) => {
        const nodosWithTs = (Array.isArray(nodosData) ? nodosData : []).map(n => ({
          ...n,
          last_seen_timestamp: n.is_online ? Date.now() : 0
        }));
        setNodos(nodosWithTs);
        setUbicaciones(Array.isArray(ubiData) ? ubiData : []);
        setNoticias(Array.isArray(noticiasData) ? noticiasData : []);
        setTotalUsuarios(userCountData?.total_users ?? (typeof userCountData === 'number' ? userCountData : 0));
        setCategorias(Array.isArray(catsData) ? catsData : []);

        if (Array.isArray(nodosData) && nodosData.length > 0) {
          // 1. Verificar parámetro URL ?nodo=nombre-id
          const searchParams = new URLSearchParams(window.location.search);
          const nodoUrlParam = searchParams.get('nodo');
          let foundFromUrl = null;
          if (nodoUrlParam) {
            const parts = nodoUrlParam.split('-');
            const possibleId = parts[parts.length - 1];
            if (possibleId && !isNaN(possibleId)) {
              foundFromUrl = nodosData.find(n => String(n.id) === String(possibleId));
            }
          }

          // 2. Verificar localStorage
          const sharedNodeId = localStorage.getItem('shared_node_id');
          const sharedNodeSerial = localStorage.getItem('shared_node_serial');
          const foundFromStorage = nodosData.find(n => String(n.id) === String(sharedNodeId) || n.serial_number === sharedNodeSerial);

          const initialNode = foundFromUrl || foundFromStorage || nodosData[0];
          if (initialNode) {
            if (initialNode.categoria) {
              setSelectedTelemetryCategory(initialNode.categoria);
            }
            setSelectedTelemetryNodeSerial(initialNode.serial_number);
            localStorage.setItem('shared_node_id', String(initialNode.id));
            localStorage.setItem('shared_node_serial', String(initialNode.serial_number));
          }

          const savedFilters = localStorage.getItem('dashboardFilters');
          if (savedFilters) {
            try {
              const parsedFilters = JSON.parse(savedFilters);
              setPendingSelections(parsedFilters);
            } catch (e) {
              console.error("Error parsing saved filters", e);
            }
          } else {
            const defaultSel = [];
            for (let i = 0; i < Math.min(nodosData.length, 3); i++) {
              const firstVar = nodosData[i].lecturas?.[0];
              if (firstVar) {
                defaultSel.push({
                  serial_number: nodosData[i].serial_number,
                  nombre_nodo: nodosData[i].nombre,
                  clave_mqtt: firstVar.data_type,
                  nombre_var: firstVar.tipo,
                  unidad: firstVar.unidad
                });
              }
            }
            setPendingSelections(defaultSel);
          }
        }
      })
      .catch(err => {
        console.error("Error loading dashboard data from backend APIs:", err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [language]);


  // Sincronizar el nodo seleccionado en el Dashboard hacia el almacenamiento compartido
  useEffect(() => {
    if (selectedTelemetryNodeSerial && nodos.length > 0) {
      const node = nodos.find(n => n.serial_number === selectedTelemetryNodeSerial);
      if (node) {
        localStorage.setItem('shared_node_id', String(node.id));
        localStorage.setItem('shared_node_serial', String(node.serial_number));
      }
    }
    // Mantener la URL limpia en el Dashboard sin parámetros
  }, [selectedTelemetryNodeSerial, nodos]);

  // Sincronizar interacción del mapa con la sección inferior de telemetría y gráficos (Mapa -> Telemetría)
  useEffect(() => {
    if (targetNavList && targetNavList.length > 0) {
      const mapNode = targetNavList[selectedActiveNodeIndex];
      if (mapNode && mapNode.serial_number && mapNode.serial_number !== selectedTelemetryNodeSerial) {
        if (mapNode.categoria) {
          setSelectedTelemetryCategory(mapNode.categoria);
        }
        setSelectedTelemetryNodeSerial(mapNode.serial_number);
      }
    }
  }, [selectedActiveNodeIndex, targetNavList]);

  // Sincronizar interacción inferior con el mapa (Telemetría -> Mapa)
  useEffect(() => {
    if (!selectedTelemetryNodeSerial || !targetNavList || targetNavList.length === 0) return;
    const matchIdx = targetNavList.findIndex(n => (n.serial_number || n.id) === selectedTelemetryNodeSerial);
    if (matchIdx >= 0) {
      if (matchIdx !== selectedActiveNodeIndex) {
        setSelectedActiveNodeIndex(matchIdx);
      }
      const targetNode = targetNavList[matchIdx];
      if (targetNode && mapInstanceRef.current) {
        let lat = parseFloat(targetNode.latitud);
        let lng = parseFloat(targetNode.longitud);
        if (isNaN(lat) || isNaN(lng)) {
          const originalIdx = nodos.findIndex(n => n.id === targetNode.id);
          const numId = Number(targetNode.id) || (originalIdx >= 0 ? originalIdx : 0);
          lat = -0.95 + ((numId % 10) - 5) * 0.002;
          lng = -80.73 + (((numId * 3) % 10) - 5) * 0.002;
        }
        mapInstanceRef.current.flyTo([lat, lng], 15, { animate: true, duration: 0.8 });
      }
    }
  }, [selectedTelemetryNodeSerial, targetNavList]);

  // Map Initialization and Markers
  useEffect(() => {
    if (!mapContainerRef.current) return;

    if (!mapInstanceRef.current) {
      const map = L.map(mapContainerRef.current, { zoomControl: false }).setView([-0.95, -80.73], 13);
      mapInstanceRef.current = map;

      let tileUrl = 'https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}';
      let tileAttr = '&copy; Google Maps';
      if (mapStyle === 'satellite') {
        tileUrl = 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}';
      } else if (mapStyle === 'dark') {
        tileUrl = 'https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png';
        tileAttr = '&copy; OpenStreetMap contributors &copy; CARTO';
      }
      tileLayerRef.current = L.tileLayer(tileUrl, { attribution: tileAttr, maxZoom: 20 }).addTo(map);
    }

    // Clear existing markers
    Object.values(markersRefMap.current).forEach(m => {
      if (mapInstanceRef.current) mapInstanceRef.current.removeLayer(m);
    });
    markersRefMap.current = {};

    nodos.forEach((nodo, idx) => {
      let lat = parseFloat(nodo.latitud);
      let lng = parseFloat(nodo.longitud);
      if (isNaN(lat) || isNaN(lng)) {
        const numId = Number(nodo.id) || idx;
        lat = -0.95 + ((numId % 10) - 5) * 0.002;
        lng = -80.73 + (((numId * 3) % 10) - 5) * 0.002;
      }
      const isActive = nodo.is_online;
      const activeNum = activeNodeNumberMap[nodo.serial_number || nodo.id];
      const displayNum = activeNum ? activeNum : (idx + 1);
      const isSelected = targetNavList[selectedActiveNodeIndex]?.id === nodo.id;

      const icon = createNumberedMarkerIcon(displayNum, isActive, isSelected);

      const statusBadgeText = isActive
        ? (language === 'en' ? '● Online' : '● Activo')
        : (language === 'en' ? '○ Offline' : '○ Inactivo');
      const statusLineText = isActive
        ? (language === 'en' ? '● Online / Transmitting' : '● Activo / Transmitiendo')
        : (language === 'en' ? '○ Offline (No data)' : '○ Inactivo (Sin datos)');

      const lecturasHtml = (nodo.lecturas && nodo.lecturas.length > 0)
        ? `<div style="font-size:0.75rem; color:#475569; margin-top:4px; border-top:1px dashed #cbd5e1; padding-top:4px;">
            <strong>${language === 'en' ? 'Variables:' : 'Variables:'}</strong>
            <ul style="margin:2px 0 0 0; padding-left:14px; list-style-type:disc;">
              ${nodo.lecturas.map(l => {
          const sName = getSensorName(l);
          return `<li>${l.tipo || l.data_type} ${sName ? `<small style="color:#2563eb; font-weight:700;">(Sensor: ${sName})</small>` : ''}</li>`;
        }).join('')}
            </ul>
           </div>`
        : '';

      const popupContent = `
        <div style="font-family:'Montserrat',sans-serif; padding: 4px; min-width: 180px;">
          <div style="font-weight: 800; color: #262626; margin-bottom: 4px;">
            <strong style="color:#262626; font-size:0.95rem;">${nodo.nombre}</strong>
          </div>
          <div style="font-size:0.8rem; color:#64748b; margin-bottom:3px;">
            ${language === 'en' ? 'Category:' : 'Categoría:'} <strong style="color:#262626;">${nodo.categoria || 'N/A'}</strong>
          </div>
          <div style="font-size:0.8rem; color:#64748b; margin-bottom:3px;">Serial: <code style="color:#262626; background:#f1f5f9; padding:1px 4px; border-radius:4px">${nodo.serial_number || 'N/A'}</code></div>
          ${lecturasHtml}
          <div style="font-size:0.8rem; font-weight:700; color:${isActive ? '#10b981' : '#ef4444'}; border-top:1px solid #f1f5f9; padding-top:5px; margin-top:4px;">
            ${statusLineText}
          </div>
        </div>
      `;

      const marker = L.marker([lat, lng], { icon }).bindPopup(popupContent);

      // Open popup on mouse hover (mouseenter / mouseover)
      marker.on('mouseover', function () {
        this.openPopup();
      });

      // Close popup on mouseout
      marker.on('mouseout', function () {
        this.closePopup();
      });

      marker.on('click', () => {
        const matchIdx = targetNavList.findIndex(n => (n.serial_number || n.id) === (nodo.serial_number || nodo.id));
        if (matchIdx >= 0) {
          setSelectedActiveNodeIndex(matchIdx);
        }
        if (nodo.categoria) {
          setSelectedTelemetryCategory(nodo.categoria);
        }
        if (nodo.serial_number) {
          setSelectedTelemetryNodeSerial(nodo.serial_number);
        }
        if (nodo.lecturas && nodo.lecturas.length > 0) {
          setCheckedVarKeys([nodo.lecturas[0].data_type]);
        }
      });

      marker.addTo(mapInstanceRef.current);
      markersRefMap.current[nodo.serial_number || nodo.id] = marker;
    });
  }, [nodos, activeNodos, activeNodeNumberMap, targetNavList, selectedActiveNodeIndex, createNumberedMarkerIcon, mapStyle]);

  // Handler for arrow navigation in map
  const handleNavigateNode = (direction) => {
    if (!targetNavList || targetNavList.length === 0) return;

    let newIndex = 0;
    if (direction === 'next') {
      newIndex = (selectedActiveNodeIndex + 1) % targetNavList.length;
    } else {
      newIndex = (selectedActiveNodeIndex - 1 + targetNavList.length) % targetNavList.length;
    }

    setSelectedActiveNodeIndex(newIndex);
    const targetNode = targetNavList[newIndex];
    if (!targetNode) return;

    let lat = parseFloat(targetNode.latitud);
    let lng = parseFloat(targetNode.longitud);
    if (isNaN(lat) || isNaN(lng)) {
      const originalIdx = nodos.findIndex(n => n.id === targetNode.id);
      const numId = Number(targetNode.id) || (originalIdx >= 0 ? originalIdx : 0);
      lat = -0.95 + ((numId % 10) - 5) * 0.002;
      lng = -80.73 + (((numId * 3) % 10) - 5) * 0.002;
    }

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lng], 15, { animate: true, duration: 0.8 });
    }
  };

  // Handler for centering map on current node with SVG target button under zoom control
  const handleCenterCurrentNode = React.useCallback(() => {
    const currentNode = targetNavList[selectedActiveNodeIndex];
    if (!currentNode) return;

    let lat = parseFloat(currentNode.latitud);
    let lng = parseFloat(currentNode.longitud);
    if (isNaN(lat) || isNaN(lng)) {
      const originalIdx = nodos.findIndex(n => n.id === currentNode.id);
      const numId = Number(currentNode.id) || (originalIdx >= 0 ? originalIdx : 0);
      lat = -0.95 + ((numId % 10) - 5) * 0.002;
      lng = -80.73 + (((numId * 3) % 10) - 5) * 0.002;
    }

    if (mapInstanceRef.current) {
      mapInstanceRef.current.flyTo([lat, lng], 16, { animate: true, duration: 0.8 });
    }
  }, [targetNavList, selectedActiveNodeIndex, nodos]);

  // Keep ref up to date for Leaflet control button
  centerCurrentNodeRef.current = handleCenterCurrentNode;

  // Dynamic location subtitle text for selected node (Clean location name only, no lat/lng)
  const currentNodeLocationText = React.useMemo(() => {
    if (!targetNavList || targetNavList.length === 0) return 'Ubicación y navegación en tiempo real';
    const curr = targetNavList[selectedActiveNodeIndex];
    if (!curr) return 'Ubicación y navegación en tiempo real';

    const ubiMatch = ubicaciones.find(u => String(u.id) === String(curr.ubicacion_id));
    const locationName = curr.ubicacion_nombre || ubiMatch?.nombre || 'Campus ULEAM Manta';

    return locationName;
  }, [targetNavList, selectedActiveNodeIndex, ubicaciones]);

  const formatEcuadorDateTime = (val) => {
    if (!val) return '';
    let d;
    if (typeof val === 'number') {
      d = new Date(val > 1e11 ? val : val * 1000);
    } else if (typeof val === 'string') {
      if (val.includes('/') && val.includes(':')) return val;
      const isoStr = val.includes(' ') && !val.includes('T') ? val.replace(' ', 'T') : val;
      d = new Date(isoStr);
    } else if (val instanceof Date) {
      d = val;
    } else {
      return '';
    }

    if (isNaN(d.getTime())) return '';

    const pad = (n) => String(n).padStart(2, '0');
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  };

  // Helper to generate smooth realistic stream fallback data if backend live history is empty
  const generateMockLiveData = React.useCallback((selections) => {
    if (!selections || selections.length === 0) return [];
    const now = new Date();
    const points = [];
    const pad = (n) => String(n).padStart(2, '0');

    for (let i = 12; i >= 0; i--) {
      const t = new Date(now.getTime() - i * 45 * 1000);
      const timeStr = `${pad(t.getHours())}:${pad(t.getMinutes())}:${pad(t.getSeconds())}`;
      const fullDateTimeStr = `${pad(t.getDate())}/${pad(t.getMonth() + 1)}/${t.getFullYear()} ${timeStr}`;
      const point = { time: timeStr, fullDateTime: fullDateTimeStr };

      selections.forEach(sel => {
        const key = `${sel.serial_number}_${sel.clave_mqtt}`;
        let baseVal = 24.5;
        const nameLower = (sel.nombre_var || '').toLowerCase();
        if (nameLower.includes('humedad')) baseVal = 65.0;
        else if (nameLower.includes('ph')) baseVal = 7.2;
        else if (nameLower.includes('presion') || nameLower.includes('presión')) baseVal = 1013;
        else if (nameLower.includes('conductividad')) baseVal = 450;
        else if (nameLower.includes('oxigeno') || nameLower.includes('oxígeno')) baseVal = 6.8;

        const noise = (Math.sin(i * 0.8 + (sel.serial_number ? sel.serial_number.length : 1)) * 2.2) + ((Math.random() - 0.5) * 0.6);
        point[key] = parseFloat((baseVal + noise).toFixed(2));
      });

      points.push(point);
    }

    return points;
  }, []);

  // Auto-center map on Node #1 ONCE when targetNavList is first available
  useEffect(() => {
    if (!hasInitialCenteredRef.current && targetNavList.length > 0 && mapInstanceRef.current) {
      hasInitialCenteredRef.current = true;
      setSelectedActiveNodeIndex(0);
      const node1 = targetNavList[0];
      let lat = parseFloat(node1.latitud);
      let lng = parseFloat(node1.longitud);
      if (isNaN(lat) || isNaN(lng)) {
        const numId = Number(node1.id) || 0;
        lat = -0.95 + ((numId % 10) - 5) * 0.002;
        lng = -80.73 + (((numId * 3) % 10) - 5) * 0.002;
      }
      mapInstanceRef.current.setView([lat, lng], 15);
    }
  }, [targetNavList]);

  // Auto-seleccionar Categoría 1 por defecto al cargar las categorías
  useEffect(() => {
    if (categorias && categorias.length > 0 && (!selectedTelemetryCategory || !categorias.some(c => c.nombre === selectedTelemetryCategory))) {
      setSelectedTelemetryCategory(categorias[0].nombre);
    }
  }, [categorias, selectedTelemetryCategory]);

  // Nodos pertenecientes a la categoría seleccionada
  const currentCategoryNodes = React.useMemo(() => {
    if (!selectedTelemetryCategory || !nodos) return [];
    return nodos.filter(n => n.categoria === selectedTelemetryCategory);
  }, [nodos, selectedTelemetryCategory]);

  // Computed current telemetry node and active applied selections
  const currentTelemetryNode = React.useMemo(() => {
    if (!nodos || nodos.length === 0) return null;
    const foundBySerial = nodos.find(n => n.serial_number === selectedTelemetryNodeSerial);
    if (foundBySerial) return foundBySerial;
    if (currentCategoryNodes && currentCategoryNodes.length > 0) {
      return currentCategoryNodes[0];
    }
    return nodos[0] || null;
  }, [nodos, currentCategoryNodes, selectedTelemetryNodeSerial]);

  // Métrica / Variables efectivas con clave única (unique_key) para evitar colisiones cuando hay variables con el mismo data_type
  const effectiveLecturas = React.useMemo(() => {
    if (!currentTelemetryNode?.lecturas) return [];
    return currentTelemetryNode.lecturas.map((l, idx) => {
      const sensorName = getSensorName(l);
      const sId = l.sensor_id || l.sensor?.id || sensorName || 's';
      const uKey = l.unique_key || `${sId}_${l.data_type || idx}_${idx}`;
      return {
        ...l,
        sensor_nombre: sensorName,
        unique_key: uKey
      };
    });
  }, [currentTelemetryNode]);

  const hasCompatibleUnits = React.useMemo(() => {
    if (!effectiveLecturas || effectiveLecturas.length < 2) return false;
    const unitCounts = {};
    effectiveLecturas.forEach(l => {
      const u = l.unidad || 's/u';
      unitCounts[u] = (unitCounts[u] || 0) + 1;
    });
    return Object.values(unitCounts).some(count => count >= 2);
  }, [effectiveLecturas]);

  const nodeSensors = React.useMemo(() => {
    if (!currentTelemetryNode) return [];
    const list = [];
    const seen = new Set();

    if (Array.isArray(currentTelemetryNode.sensores)) {
      currentTelemetryNode.sensores.forEach(s => {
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
  }, [currentTelemetryNode, effectiveLecturas]);

  const filteredLecturas = React.useMemo(() => {
    if (!effectiveLecturas || effectiveLecturas.length === 0) return [];
    if (!selectedSensorFilter || selectedSensorFilter === 'ALL') return effectiveLecturas;
    return effectiveLecturas.filter(l => getSensorName(l) === selectedSensorFilter);
  }, [effectiveLecturas, selectedSensorFilter]);

  // Convertir lecturas dinámicamente según la unidad seleccionada en selectedUnitMap
  const convertedLiveDataByHour = React.useMemo(() => {
    if (!filteredLiveDataByHour || filteredLiveDataByHour.length === 0) return [];
    return filteredLiveDataByHour.map(pt => {
      const newPt = { ...pt };
      (effectiveLecturas || []).forEach(l => {
        const sn = l.serial_number || currentTelemetryNode?.serial_number || '';
        const possibleKeys = Array.from(new Set([
          l.data_type,
          l.clave_mqtt,
          sn ? `${sn}_${l.data_type}` : null,
          sn ? `${sn}_${l.clave_mqtt}` : null
        ])).filter(Boolean);

        let rawVal = undefined;
        for (const k of possibleKeys) {
          if (pt[k] !== undefined && pt[k] !== null && pt[k] !== '') {
            rawVal = pt[k];
            break;
          }
        }

        if (rawVal !== undefined && rawVal !== null && rawVal !== '' && !isNaN(rawVal)) {
          const { valStr: convertedValStr } = resolveConvertedValueAndUnit(rawVal, l, selectedUnitMap, metricasPresets, true);
          const converted = !isNaN(parseFloat(convertedValStr)) ? parseFloat(convertedValStr) : Number(rawVal);
          possibleKeys.forEach(k => {
            newPt[k] = converted;
          });
        }
      });
      return newPt;
    });
  }, [filteredLiveDataByHour, effectiveLecturas, selectedUnitMap, currentTelemetryNode]);

  // Adaptabilidad y Zoom Dinámico: Límite configurable de lecturas a mostrar (1 a 30 lecturas en pantalla)
  const { visibleLiveData, startIndex, endIndex, isAtLatest, canGoPrev, canGoNext, showPagination, maxOffset } = React.useMemo(() => {
    const dataToUse = convertedLiveDataByHour;
    if (!dataToUse || dataToUse.length === 0) {
      return { visibleLiveData: [], startIndex: 0, endIndex: 0, isAtLatest: true, canGoPrev: false, canGoNext: false, showPagination: false, maxOffset: 0 };
    }

    const currentLimit = Number(maxReadingsToShow) || 15;
    const pageSize = Math.min(30, Math.max(1, currentLimit));
    const total = dataToUse.length;

    let maxOffset = Math.max(0, total - pageSize);
    let clampedOffset = Math.min(Math.max(0, chartOffset), maxOffset);

    let end = total - clampedOffset;
    let start = Math.max(0, end - pageSize);
    end = Math.min(total, start + pageSize);

    // Ocultar barra de botones si el filtro activo es 'latest' (Últimas Lecturas) O si no hay suficientes lecturas para paginar
    const isLatestMode = selectedHour === 'latest';
    const showPagination = !isLatestMode && total > pageSize;

    return {
      visibleLiveData: dataToUse.slice(start, end),
      startIndex: start + 1,
      endIndex: end,
      isAtLatest: clampedOffset === 0,
      canGoPrev: start > 0,
      canGoNext: clampedOffset > 0,
      showPagination,
      maxOffset
    };
  }, [convertedLiveDataByHour, chartOffset, maxReadingsToShow, selectedHour]);

  const paddedVisibleLiveData = React.useMemo(() => {
    return getPaddedChartData(visibleLiveData);
  }, [visibleLiveData, getPaddedChartData]);

  const getIndividualVisibleData = React.useCallback((sel, localLimit) => {
    const dataToUse = convertedLiveDataByHour;
    if (!dataToUse || dataToUse.length === 0) return [];

    let filteredForSel = dataToUse;
    if (sel && sel.clave_mqtt) {
      const dataKey = `${sel.serial_number}_${sel.clave_mqtt}`;
      filteredForSel = dataToUse.filter(d => d[dataKey] !== undefined && d[dataKey] !== null);
    }

    const currentLimit = Number(localLimit !== undefined && localLimit !== '' ? localLimit : maxReadingsToShow) || 15;
    const pageSize = Math.min(30, Math.max(1, currentLimit));
    const total = filteredForSel.length;

    let maxOff = Math.max(0, total - pageSize);
    let clampedOff = Math.min(Math.max(0, chartOffset), maxOff);

    let end = total - clampedOff;
    let start = Math.max(0, end - pageSize);
    return filteredForSel.slice(start, Math.min(total, start + pageSize));
  }, [convertedLiveDataByHour, chartOffset, maxReadingsToShow]);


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
  }, [currentTelemetryNode?.id, currentTelemetryNode?.serial_number]);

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

  const appliedSelections = React.useMemo(() => {
    if (!currentTelemetryNode || effectiveLecturas.length === 0) return [];
    return effectiveLecturas
      .filter(l => checkedVarKeys.includes(l.unique_key) || checkedVarKeys.includes(l.data_type))
      .map(l => ({
        serial_number: currentTelemetryNode.serial_number,
        nombre_nodo: currentTelemetryNode.nombre,
        clave_mqtt: l.data_type,
        nombre_var: l.tipo,
        unidad: l.unidad,
        sensor: getSensorName(l),
        unique_key: l.unique_key
      }));
  }, [currentTelemetryNode, effectiveLecturas, checkedVarKeys]);

  // Unidad de medida de la primera variable activa seleccionada
  const activeSelectedUnit = React.useMemo(() => {
    if (effectiveLecturas.length === 0 || checkedVarKeys.length === 0) return null;
    const selectedLectura = effectiveLecturas.find(l => checkedVarKeys.includes(l.unique_key) || checkedVarKeys.includes(l.data_type));
    return selectedLectura ? selectedLectura.unidad : null;
  }, [effectiveLecturas, checkedVarKeys]);

  // Determinación de Eje Y (Izquierdo para valores normales, Derecho para magnitudes grandes)
  const getAxisForSelection = React.useCallback((sel) => {
    if (appliedSelections.length <= 1) return 'left';
    const dataKey = `${sel.serial_number}_${sel.clave_mqtt}`;
    let maxVal = 0;
    (liveData || []).forEach(item => {
      if (item && item[dataKey] !== undefined && item[dataKey] !== null) {
        const val = Math.abs(parseFloat(item[dataKey]));
        if (!isNaN(val) && val > maxVal) maxVal = val;
      }
    });
    return maxVal > 100 ? 'right' : 'left';
  }, [liveData, appliedSelections]);

  const hasRightAxisVariables = React.useMemo(() => {
    return appliedSelections.some(sel => getAxisForSelection(sel) === 'right');
  }, [appliedSelections, getAxisForSelection]);

  const hasAnyDataForMainChart = React.useMemo(() => {
    if (!appliedSelections || appliedSelections.length === 0 || !visibleLiveData || visibleLiveData.length === 0) return false;
    return appliedSelections.some(sel => hasDataForSelection(sel, visibleLiveData));
  }, [appliedSelections, visibleLiveData]);

  // Helper para extraer hora HH:mm:ss y fecha completa de cualquier payload telemétrico
  const extractTimeAndDate = (item) => {
    if (!item) return { time: '', fullDateTime: '' };

    let shortT = item.shortTime || item.time;
    let fullT = item.fullDateTime || item.dateTime;

    if (shortT && typeof shortT === 'string' && shortT.length === 8 && shortT.includes(':')) {
      // Ya tiene formato "HH:mm:ss"
    } else if (fullT && typeof fullT === 'string') {
      if (fullT.includes(' ')) {
        const parts = fullT.trim().split(' ');
        shortT = parts[parts.length - 1];
      } else if (fullT.includes('T')) {
        shortT = fullT.split('T')[1].split('.')[0];
      } else if (fullT.includes(',')) {
        shortT = fullT.split(', ')[1];
      }
    } else if (item.created_at) {
      const d = new Date(item.created_at);
      if (!isNaN(d.getTime())) {
        const pad = (n) => String(n).padStart(2, '0');
        shortT = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        fullT = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${shortT}`;
      }
    } else if (item.timestamp) {
      const ts = typeof item.timestamp === 'number' ? (item.timestamp > 1e11 ? item.timestamp : item.timestamp * 1000) : Date.now();
      const d = new Date(ts);
      if (!isNaN(d.getTime())) {
        const pad = (n) => String(n).padStart(2, '0');
        shortT = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
        fullT = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${shortT}`;
      }
    }

    if (!shortT) {
      const d = new Date();
      const pad = (n) => String(n).padStart(2, '0');
      shortT = `${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
      fullT = `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${shortT}`;
    }

    if (shortT) shortT = shortT.replace(/\s*([ap]\.?m\.?|AM|PM)/gi, '').trim();

    return { time: shortT, fullDateTime: fullT || shortT };
  };

  // Helper para formatear cualquier item de telemetría hacia la estructura de Recharts
  const formatTelemetryItemToPoint = (item, selections) => {
    const { time, fullDateTime } = extractTimeAndDate(item);
    const pt = { time, fullDateTime };

    selections.forEach(sel => {
      const dataKey = `${sel.serial_number}_${sel.clave_mqtt}`;
      let val = undefined;

      if (item[dataKey] !== undefined && item[dataKey] !== null) {
        val = parseFloat(item[dataKey]);
      } else if (item[sel.clave_mqtt] !== undefined && item[sel.clave_mqtt] !== null) {
        val = parseFloat(item[sel.clave_mqtt]);
      } else if (item.data_type === sel.clave_mqtt && (item.valor !== undefined || item.value !== undefined)) {
        val = parseFloat(item.valor ?? item.value);
      }

      if (val !== undefined && !isNaN(val)) {
        pt[dataKey] = val;
      }
    });

    return pt;
  };

  const appliedSelectionsKey = React.useMemo(() => JSON.stringify(appliedSelections), [appliedSelections]);
  const lecturasTypesKey = React.useMemo(() => currentTelemetryNode?.lecturas?.map(l => l.data_type).join(',') || '', [currentTelemetryNode]);

  // Cargar historial telemétrico en una ÚNICA llamada a la API por nodo y fecha (sirve para gráfico y tarjetas KPI)
  useEffect(() => {
    if (!currentTelemetryNode || !currentTelemetryNode.lecturas || currentTelemetryNode.lecturas.length === 0) {
      setLiveData([]);
      setAllVarsLiveData([]);
      setIsLoadingBottomSection(false);
      return;
    }

    const serial = currentTelemetryNode.serial_number;
    if (prevTelemetrySerialRef.current && prevTelemetrySerialRef.current !== serial) {
      setIsLoadingBottomSection(true);
    }
    prevTelemetrySerialRef.current = serial;
    const allSelections = currentTelemetryNode.lecturas.map(l => ({
      serial_number: serial,
      nombre_nodo: currentTelemetryNode.nombre,
      clave_mqtt: l.data_type,
      nombre_var: l.tipo,
      unidad: l.unidad
    }));

    if (liveMode) {
      // ── MODO EN VIVO (WEBSOCKETS PUROS & BUFFER INICIAL) ──
      const fetchLiveBuffer = async () => {
        try {
          const res = await fetchDeduplicated(`${API_BASE_URL}/lecturas/recientes?serial_number=${serial}&live=1&limit=15`);
          if (res.ok) {
            const data = await res.json();
            if (Array.isArray(data) && data.length > 0) {
              const formattedPoints = data.map(item => formatTelemetryItemToPoint(item, allSelections));
              setLiveData(prev => {
                const existingMap = new Map();
                (prev || []).forEach(p => { if (p.time || p.fullDateTime) existingMap.set(p.fullDateTime || p.time, p); });
                formattedPoints.forEach(p => {
                  const k = p.fullDateTime || p.time;
                  if (k) {
                    const existing = existingMap.get(k) || {};
                    existingMap.set(k, { ...existing, ...p });
                  }
                });
                const mergedArr = Array.from(existingMap.values()).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
                return mergedArr.slice(-15);
              });

              setAllVarsLiveData(prev => {
                const existingMap = new Map();
                (prev || []).forEach(p => { if (p.time || p.fullDateTime) existingMap.set(p.fullDateTime || p.time, p); });
                formattedPoints.forEach(p => {
                  const k = p.fullDateTime || p.time;
                  if (k) {
                    const existing = existingMap.get(k) || {};
                    existingMap.set(k, { ...existing, ...p });
                  }
                });
                const mergedArr = Array.from(existingMap.values()).sort((a, b) => (a.time || '').localeCompare(b.time || ''));
                return mergedArr.slice(-30);
              });
            }
          }
        } catch (e) {
          console.error("Error loading live buffer:", e);
        } finally {
          setIsLoadingDateData(false);
          setIsLoadingBottomSection(false);
        }
      };

      fetchLiveBuffer();

    } else {
      // ── MODO BASE DE DATOS (HISTORIAL ESTÁTICO POR FECHA - 1 SOLA PETICIÓN PARA TODAS LAS VARIABLES) ──
      fetchDeduplicated(`${API_BASE_URL}/lecturas/live-history`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ selections: allSelections, fecha: selectedDate })
      })
        .then(res => res.json())
        .then(data => {
          if (Array.isArray(data)) {
            setLiveData(data);
            setAllVarsLiveData(data);
          } else {
            setLiveData([]);
            setAllVarsLiveData([]);
          }
        })
        .catch(err => {
          console.error("Error fetching live history for selected date:", err);
          setLiveData([]);
          setAllVarsLiveData([]);
        })
        .finally(() => {
          setIsLoadingDateData(false);
          setIsLoadingBottomSection(false);
        });
    }

  }, [currentTelemetryNode?.serial_number, selectedDate, liveMode, lecturasTypesKey]);

  // Polling continuo en tiempo real cuando se visualiza la fecha de hoy (Actualización sin recargar la página)
  useEffect(() => {
    if (!currentTelemetryNode || selectedDate !== todayDateStr) return;

    const serial = currentTelemetryNode.serial_number;
    const allSelections = (currentTelemetryNode.lecturas || []).map(l => ({
      serial_number: serial,
      nombre_nodo: currentTelemetryNode.nombre,
      clave_mqtt: l.data_type,
      nombre_var: l.tipo,
      unidad: l.unidad
    }));

    const fetchLiveHistoryBuffer = async () => {
      try {
        const res = await fetch(`${API_BASE_URL}/lecturas/live-history`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
          body: JSON.stringify({ selections: allSelections, fecha: selectedDate })
        });
        if (!res.ok) return;
        const data = await res.json();
        if (Array.isArray(data)) {
          setLiveData(data);
          setAllVarsLiveData(data);
        }
      } catch (e) {
        // Fallback silencioso
      }
    };

    fetchLiveHistoryBuffer();
    const liveInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchLiveHistoryBuffer();
    }, 60000);
    return () => clearInterval(liveInterval);
  }, [currentTelemetryNode?.serial_number, selectedDate, todayDateStr, lecturasTypesKey]);

  // Monitorear inactividad en tiempo real (consultar estado de nodos y verificar frecuencia cada 60s)
  useEffect(() => {
    const fetchNodesStatus = () => {
      fetchDeduplicated(`${API_BASE_URL}/nodos?lang=${language}`)
        .then(res => res.json())
        .then(nodosData => {
          if (Array.isArray(nodosData)) {
            const nodosWithTs = nodosData.map(n => ({
              ...n,
              last_seen_timestamp: n.is_online ? Date.now() : 0
            }));
            setNodos(nodosWithTs);
          }
        })
        .catch(() => {});
    };

    fetchNodesStatus();

    const statusCheckInterval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchNodesStatus();
    }, 60000);

    return () => clearInterval(statusCheckInterval);
  }, [language]);

  // WebSockets para Telemetría en Vivo: Suscripción ÚNICA sin duplicaciones
  useEffect(() => {
    if (appliedSelections.length === 0 || selectedDate !== todayDateStr) return;

    const serial = currentTelemetryNode?.serial_number;
    if (!serial) return;

    let channel;
    try {
      channel = echo.channel(`telemetry.${serial}`);

      const handleEvent = (e) => {
        const newData = e.data || e;
        if (!newData) return;

        // Actualizar el estado del nodo a Activo (is_online: true) en el milisegundo exacto en que llega el WebSocket
        setNodos(prevNodos => {
          let changed = false;
          const updated = prevNodos.map(node => {
            if (node.serial_number === serial || String(node.id) === String(serial)) {
              if (!node.is_online || (Date.now() - (node.last_seen_timestamp || 0)) > 2000) {
                changed = true;
                return { ...node, is_online: true, last_seen_timestamp: Date.now() };
              }
            }
            return node;
          });
          return changed ? updated : prevNodos;
        });

        // Nota: Solo se actualiza el estado de conexión del nodo (is_online). La información de gráficos y tarjetas KPI se mantiene fija según el histórico cargado.

      };

      channel.listen('.LecturaRecibida', handleEvent);
      channel.listen('LecturaRecibida', handleEvent);
    } catch (err) {
      console.warn("WebSocket channel error in Dashboard:", err);
    }

    return () => {
      if (channel) {
        channel.stopListening('.LecturaRecibida');
        channel.stopListening('LecturaRecibida');
        try { echo.leaveChannel(`telemetry.${serial}`); } catch (_) { }
      }
    };
  }, [appliedSelections, selectedDate, todayDateStr, liveMode, currentTelemetryNode?.serial_number, currentTelemetryNode?.lecturas]);

  // Pre-seleccionar la 1ra variable por defecto si no hay ningún nodo telemétrico seleccionado
  useEffect(() => {
    if (currentCategoryNodes.length > 0 && !selectedTelemetryNodeSerial) {
      const firstNode = currentCategoryNodes[0];
      setSelectedTelemetryNodeSerial(firstNode.serial_number);
      if (firstNode.lecturas && firstNode.lecturas.length > 0) {
        setCheckedVarKeys([firstNode.lecturas[0].data_type]);
      } else {
        setCheckedVarKeys([]);
      }
    }
  }, [currentCategoryNodes, selectedTelemetryNodeSerial]);

  // Handler para seleccionar una categoría en el menú desplegable de la telemetría
  const handleSelectTelemetryCategory = (catName) => {
    setSelectedTelemetryCategory(catName);
    setCategoryDropdownOpen(false);
    setNodeDropdownOpen(false);

    const catNodes = (nodos || []).filter(n => n.categoria === catName);
    if (catNodes.length > 0) {
      const firstNode = catNodes[0];
      setSelectedTelemetryNodeSerial(firstNode.serial_number);
      if (firstNode.lecturas && firstNode.lecturas.length > 0) {
        setCheckedVarKeys([firstNode.lecturas[0].data_type]);
      } else {
        setCheckedVarKeys([]);
      }
    } else {
      setSelectedTelemetryNodeSerial('');
      setCheckedVarKeys([]);
    }
  };

  // Handler para navegación de nodos dentro de la misma categoría con flechas (< y >)
  const handleNavigateTelemetryNode = (direction) => {
    if (!currentCategoryNodes || currentCategoryNodes.length <= 1) return;
    const currentIdx = currentCategoryNodes.findIndex(n => n.serial_number === selectedTelemetryNodeSerial);
    let newIdx = 0;
    if (direction === 'next') {
      newIdx = (currentIdx + 1) % currentCategoryNodes.length;
    } else {
      newIdx = (currentIdx - 1 + currentCategoryNodes.length) % currentCategoryNodes.length;
    }
    const nextNode = currentCategoryNodes[newIdx];
    if (nextNode) {
      setSelectedTelemetryNodeSerial(nextNode.serial_number);
      if (nextNode.lecturas && nextNode.lecturas.length > 0) {
        setCheckedVarKeys([nextNode.lecturas[0].data_type]);
      } else {
        setCheckedVarKeys([]);
      }
    }
  };

  // Resetear selección a la 1ra variable al cambiar de nodo (preservando la fecha elegida)
  useEffect(() => {
    if (effectiveLecturas.length > 0) {
      setCheckedVarKeys([effectiveLecturas[0].unique_key]);
      setIsByUnitMode(false);
      setIsIndividualMultiMode(false);
    } else {
      setCheckedVarKeys([]);
      setIsByUnitMode(false);
      setIsIndividualMultiMode(false);
    }
  }, [currentTelemetryNode?.serial_number]);

  const handleToggleByUnitMode = () => {
    setIsByUnitMode(prev => {
      const nextMode = !prev;
      if (nextMode) {
        setIsIndividualMultiMode(false);
      } else {
        if (checkedVarKeys.length > 1 && effectiveLecturas.length > 0) {
          const firstChecked = effectiveLecturas.find(l => checkedVarKeys.includes(l.unique_key));
          setCheckedVarKeys([firstChecked ? firstChecked.unique_key : effectiveLecturas[0].unique_key]);
        }
      }
      return nextMode;
    });
  };

  const handleToggleIndividualMultiMode = () => {
    setIsIndividualMultiMode(prev => {
      const nextMode = !prev;
      if (nextMode) {
        setIsByUnitMode(false);
      } else {
        if (checkedVarKeys.length > 1 && effectiveLecturas.length > 0) {
          const firstChecked = effectiveLecturas.find(l => checkedVarKeys.includes(l.unique_key));
          setCheckedVarKeys([firstChecked ? firstChecked.unique_key : effectiveLecturas[0].unique_key]);
        }
      }
      return nextMode;
    });
  };

  // Handler para selección de variables (Navegación individual por defecto vs Multiselección por Unidad vs Multiselección Gráficos Indiv.)
  const handleToggleVarKey = (uniqueKey) => {
    if (effectiveLecturas.length === 0) return;
    const targetVar = effectiveLecturas.find(l => l.unique_key === uniqueKey || l.data_type === uniqueKey);
    if (!targetVar) return;
    const keyToUse = targetVar.unique_key;

    if (!isByUnitMode && !isIndividualMultiMode) {
      // Modo individual (por defecto): marca ÚNICAMENTE la variable seleccionada
      setCheckedVarKeys([keyToUse]);
    } else if (isByUnitMode) {
      // Modo por unidad: permite alternar múltiples variables que compartan la misma unidad
      setCheckedVarKeys(prev => {
        if (prev.includes(keyToUse)) {
          const next = prev.filter(k => k !== keyToUse);
          return next.length === 0 ? [keyToUse] : next;
        } else {
          const firstSelected = effectiveLecturas.find(l => prev.includes(l.unique_key));
          if (!firstSelected || firstSelected.unidad === targetVar.unidad) {
            return [...prev, keyToUse];
          }
          return prev;
        }
      });
    } else if (isIndividualMultiMode) {
      // Modo gráficos individuales: permite marcar cualquier combinación de variables
      setCheckedVarKeys(prev => {
        if (prev.includes(keyToUse)) {
          const next = prev.filter(k => k !== keyToUse);
          return next.length === 0 ? [keyToUse] : next;
        } else {
          return [...prev, keyToUse];
        }
      });
    }
  };

  const handleSelectAllVars = () => {
    if (effectiveLecturas.length === 0) return;
    setIsIndividualMultiMode(true);
    setIsByUnitMode(false);
    setCheckedVarKeys(effectiveLecturas.map(l => l.unique_key));
  };

  const handleRemoveFilter = (index) => {
    const updated = pendingSelections.filter((_, i) => i !== index);
    setPendingSelections(updated);
    localStorage.setItem('dashboardFilters', JSON.stringify(updated));
  };

  const handleApplyFilters = () => {
    if (pendingSelections.length === 0) {
      alert("Debes seleccionar al menos una variable.");
      return;
    }
    localStorage.setItem('dashboardFilters', JSON.stringify(pendingSelections));

    const id = Date.now();
    setToasts(prev => [...prev, { id, msg: "Filtros aplicados correctamente al gráfico" }]);
    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.id !== id));
    }, 3500);
  };

  const totalNodos = nodos.length;
  const totalUbicaciones = ubicaciones.length;
  const totalNoticias = noticias.length;

  // 1. DOUGHNUT RADIAL PERCENTAGE (Right visual card - Dynamic multi-category distribution)
  const doughnutGradient = React.useMemo(() => {
    if (!nodos || nodos.length === 0 || !categorias || categorias.length === 0) {
      return { background: `conic-gradient(#262626 0% 100%)` };
    }

    const defaultColors = ['#FF0000', '#262626', '#94C11F', '#d0182b', '#525252', '#000000', '#737373', '#a3a3a3'];
    const gradientStops = [];
    let currentPct = 0;

    categorias.forEach((cat, idx) => {
      const count = nodos.filter(n => n.categoria === cat.nombre).length;
      const pct = (count / totalNodos) * 100;
      if (pct > 0) {
        const color = cat.color || defaultColors[idx % defaultColors.length];
        gradientStops.push(`${color} ${currentPct}% ${currentPct + pct}%`);
        currentPct += pct;
      }
    });

    if (gradientStops.length === 0) {
      return { background: `conic-gradient(#262626 0% 100%)` };
    }

    if (currentPct < 100) {
      gradientStops.push(`#cbd5e1 ${currentPct}% 100%`);
    }

    return { background: `conic-gradient(${gradientStops.join(', ')})` };
  }, [nodos, categorias]);

  // 2. DOUBLE MONTHLY BAR CHART DATA (Center Card)
  // Months Jan to Sep
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep'];

  // Real counts derived from node timestamp IDs
  const realSeries1 = Array(9).fill(0); // Primary Category
  const realSeries2 = Array(9).fill(0); // Others

  nodos.forEach(nodo => {
    let date;
    try {
      date = new Date(Number(nodo.id));
    } catch (e) {
      date = new Date();
    }
    const m = date.getMonth(); // 0-11
    if (m >= 0 && m < 9) {
      if (nodo.categoria === firstCatName) {
        realSeries1[m] += 1;
      } else {
        realSeries2[m] += 1;
      }
    }
  });

  // Base historic registrations to populate the chart beautifully like the mockup image
  const baseSeries1 = [2, 4, 3, 5, 2, 6, 2, 3, 2];
  const baseSeries2 = [1, 3, 2, 4, 3, 2, 4, 2, 5];

  // Combine baseline + real records
  const finalSeries1 = baseSeries1.map((val, idx) => val + realSeries1[idx]);
  const finalSeries2 = baseSeries2.map((val, idx) => val + realSeries2[idx]);

  const maxBarValue = Math.max(...finalSeries1, ...finalSeries2, 1);

  // We find which month index has the peak registration to display the tooltip pointer (mockup details)
  const maxMonthIdx = finalSeries1.indexOf(Math.max(...finalSeries1));

  // 3. CALENDAR WIDGET DETAILS (Bottom Card Right Column)
  const today = new Date();
  const currentMonthName = today.toLocaleString('es-ES', { month: 'long', year: 'numeric' });
  const currentDay = today.getDate();
  const currentMonth = today.getMonth();
  const currentYear = today.getFullYear();

  // Find node creation days in current month to highlight in navy
  const nodeDays = nodos.map(nodo => {
    try {
      const d = new Date(Number(nodo.id));
      if (d.getMonth() === currentMonth && d.getFullYear() === currentYear) {
        return d.getDate();
      }
    } catch (e) { }
    return null;
  }).filter(Boolean);

  // Calendar cells mapping helper
  const getDaysInMonth = (month, year) => new Date(year, month + 1, 0).getDate();
  const getFirstDayOfMonth = (month, year) => new Date(year, month, 1).getDay(); // 0: Sunday, 1: Monday...

  const daysInMonth = getDaysInMonth(currentMonth, currentYear);
  const firstDay = getFirstDayOfMonth(currentMonth, currentYear);

  const calendarCells = [];
  // Push empty placeholder days
  for (let i = 0; i < firstDay; i++) {
    calendarCells.push({ dayNum: '', isEmpty: true });
  }
  // Push actual days
  for (let d = 1; d <= daysInMonth; d++) {
    const isToday = d === currentDay;
    const isNodeDay = nodeDays.includes(d);
    calendarCells.push({ dayNum: d, isEmpty: false, isToday, isNodeDay });
  }

  // 4. DOUBLE AREA WAVE SVG SHAPE SCALE (Bottom Card Left Column)
  // Scale height slightly based on real metric/sensor entries
  const totalLecturas = nodos.reduce((acc, n) => acc + (n.lecturas?.length || 0), 0);
  const navyWaveOffset = Math.min(totalLecturas * 3, 25);
  const orangeWaveOffset = Math.min(totalNodos * 4, 20);

  if (loading) {
    return (
      <div className="admin-content-loader-overlay" role="status" aria-live="polite">
        <div className="admin-content-loader-box">
          <style>{`
            @keyframes dashboard-spin-blue-svg {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}</style>
          <svg
            viewBox="0 0 50 50"
            width="44"
            height="44"
            fill="none"
            style={{ animation: 'dashboard-spin-blue-svg 0.85s linear infinite', display: 'block' }}
          >
            <circle cx="25" cy="25" r="20" stroke="#dbeafe" strokeWidth="5" />
            <path d="M25 5 A20 20 0 0 1 45 25" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
          </svg>
          <span className="admin-loader-text">
            {language === 'en' ? 'Loading...' : 'Cargando...'}
          </span>
        </div>
      </div>
    );
  }

  return (
    <div className="dashboard-container">
      {isDownloadingImage && (
        <div
          role="status"
          aria-live="polite"
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(255, 255, 255, 0.88)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '12px'
          }}
        >
          <style>{`@keyframes dash-dl-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
          <svg viewBox="0 0 50 50" width="46" height="46" fill="none" style={{ animation: 'dash-dl-spin 0.85s linear infinite' }}>
            <circle cx="25" cy="25" r="20" stroke="#dbeafe" strokeWidth="5" />
            <path d="M25 5 A20 20 0 0 1 45 25" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
          </svg>
          <span style={{ fontSize: '0.98rem', fontWeight: 800, color: '#0f172a' }}>
            {language === 'en' ? 'Downloading image...' : 'Descargando imagen...'}
          </span>
        </div>
      )}

      {/* TOP ROW: 4 KPI CARDS MATCHING MOCKUP */}
      <div className="kpi-row">
        {/* Card 1: Highlighted Navy Card */}
        <div className="kpi-card highlighted">
          <div className="kpi-card-header">
            <span className="kpi-card-title">{language === 'en' ? 'Active Nodes' : 'Nodos Activos'}</span>
            <div className="kpi-card-icon">
              <NodesIcon />
            </div>
          </div>
          <h2 className="kpi-card-value notranslate" translate="no">{totalNodos}</h2>
        </div>

        {/* Card 2: Ubicaciones */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-card-title">{language === 'en' ? 'Locations' : 'Ubicaciones'}</span>
            <div className="kpi-card-icon">
              <LocationsIcon />
            </div>
          </div>
          <h2 className="kpi-card-value notranslate" translate="no">{totalUbicaciones}</h2>
        </div>

        {/* Card 3: Usuarios */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-card-title">{language === 'en' ? 'Users' : 'Usuarios'}</span>
            <div className="kpi-card-icon">
              <UsersIcon />
            </div>
          </div>
          <h2 className="kpi-card-value notranslate" translate="no">{totalUsuarios}</h2>
        </div>

        {/* Card 4: Artículos/Noticias */}
        <div className="kpi-card">
          <div className="kpi-card-header">
            <span className="kpi-card-title">{language === 'en' ? 'Dissemination' : 'Divulgación'}</span>
            <div className="kpi-card-icon">
              <StarIcon />
            </div>
          </div>
          <h2 className="kpi-card-value notranslate" translate="no">{totalNoticias}</h2>
        </div>
      </div>

      {/* MAIN ROW: COMPARATIVE BAR CHART AND CIRCULAR doughnut */}
      <div className="dashboard-main-grid">

        {/* CENTER COLUMN: Leaflet Map */}
        <div
          className="visual-card"
          style={isMapFullscreen ? {
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            width: '100vw',
            height: '100vh',
            maxWidth: '100vw',
            maxHeight: '100vh',
            zIndex: 999999,
            background: '#ffffff',
            borderRadius: 0,
            padding: 0,
            margin: 0,
            border: 'none',
            outline: 'none',
            boxShadow: 'none',
            display: 'flex',
            flexDirection: 'column',
            boxSizing: 'border-box'
          } : {
            padding: 0,
            overflow: 'hidden',
            display: 'flex',
            flexDirection: 'column'
          }}
        >
          {isMapFullscreen ? null : (
            <div className="visual-card-header" style={{ padding: '1.25rem 1.5rem 0.5rem 1.5rem', marginBottom: '0.5rem', display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: '10px' }}>
              <div>
                <h3 className="visual-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', fontFamily: "'Montserrat', sans-serif", fontSize: '1.15rem', fontWeight: 800, color: '#262626', letterSpacing: '-0.01em' }}>
                  {language === 'en' ? 'Node Map' : 'Mapa de Nodos'}
                  {nodos.length > 0 && (
                    <span style={{ fontSize: '0.75rem', padding: '2px 8px', borderRadius: '12px', background: 'transparent', color: '#4A4A49', border: '1px solid #cbd5e1', fontWeight: 700 }}>
                      {nodos.length} {language === 'en' ? 'Nodes' : 'Nodo'}{nodos.length !== 1 ? 's' : ''} ({activeNodos.length} {language === 'en' ? 'Active' : 'Activo'}{activeNodos.length !== 1 ? 's' : ''})
                    </span>
                  )}
                </h3>
                <span style={{ fontSize: '0.82rem', color: '#64748b', display: 'flex', alignItems: 'center', gap: '5px', marginTop: '2px', fontWeight: 600 }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke={targetNavList[selectedActiveNodeIndex]?.is_online ? "#94C11F" : "#64748b"} strokeWidth="2.5" width="13" height="13" style={{ flexShrink: 0 }}>
                    <path d="M12 2a8 8 0 0 0-8 8c0 5.25 8 12 8 12s8-6.75 8-12a8 8 0 0 0-8-8z" />
                    <circle cx="12" cy="10" r="3" fill={targetNavList[selectedActiveNodeIndex]?.is_online ? "#94C11F" : "#64748b"} />
                  </svg>
                  <span style={{ color: '#262626', fontWeight: 700 }}>{language === 'en' ? 'Location:' : 'Ubicación:'}</span> {currentNodeLocationText}
                </span>
              </div>
            </div>
          )}

          <div style={{ flex: 1, minHeight: isMapFullscreen ? '100vh' : '380px', width: '100%', position: 'relative' }}>
            <div ref={mapContainerRef} style={{ height: '100%', width: '100%', minHeight: isMapFullscreen ? '100vh' : '380px', borderRadius: isMapFullscreen ? 0 : undefined, border: isMapFullscreen ? 'none' : undefined }}></div>

            {/* Controles Flotantes Verticales Izquierda Dentro del Mapa */}
            <div
              className="dash-map-left-controls"
              onMouseDown={(e) => e.stopPropagation()}
              onClick={(e) => e.stopPropagation()}
            >
              {/* 1. Zoom + */}
              <button
                type="button"
                onClick={() => mapInstanceRef.current?.zoomIn()}
                className="dash-map-ctrl-btn"
                title={language === 'en' ? 'Zoom in' : 'Acercar (Zoom +)'}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </button>

              {/* 2. Zoom - */}
              <button
                type="button"
                onClick={() => mapInstanceRef.current?.zoomOut()}
                className="dash-map-ctrl-btn"
                title={language === 'en' ? 'Zoom out' : 'Alejar (Zoom -)'}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
              </button>

              {/* 3. Centrar punto rojo */}
              <button
                type="button"
                onClick={handleCenterCurrentNode}
                className="dash-map-ctrl-btn"
                title={language === 'en' ? 'Center on selected red point' : 'Centrar en el punto rojo (nodo seleccionado)'}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                  <circle cx="12" cy="12" r="3" fill="#ef4444" stroke="#ef4444" />
                  <path d="M12 2v3M12 19v3M2 12h3M19 12h3" stroke="#334155" strokeWidth="2" />
                  <circle cx="12" cy="12" r="7" stroke="#334155" strokeWidth="1.5" />
                </svg>
              </button>

              {/* 4. Tipo de mapa (normal o satélite) */}
              <button
                type="button"
                onClick={() => setMapStyle(prev => prev === 'google' ? 'satellite' : 'google')}
                className={`dash-map-ctrl-btn ${mapStyle === 'satellite' ? 'active' : ''}`}
                title={mapStyle === 'google'
                  ? (language === 'en' ? 'Switch to Satellite View' : 'Cambiar a Vista Satélite (Híbrido)')
                  : (language === 'en' ? 'Switch to Standard Map View' : 'Cambiar a Vista Mapa Normal')}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
                  <circle cx="12" cy="12" r="10" />
                  <line x1="2" y1="12" x2="22" y2="12" />
                  <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                </svg>
              </button>

              {/* 5. Pantalla completa */}
              <button
                type="button"
                onClick={toggleMapFullscreen}
                className={`dash-map-ctrl-btn ${isMapFullscreen ? 'active' : ''}`}
                title={isMapFullscreen
                  ? (language === 'en' ? 'Exit Fullscreen (Esc)' : 'Salir de Pantalla Completa (Esc)')
                  : (language === 'en' ? 'Fullscreen Map' : 'Pantalla Completa')}
              >
                {isMapFullscreen ? (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
                    <path d="M8 3v3a2 2 0 0 1-2 2H3m18 0h-3a2 2 0 0 1-2-2V3m0 18v-3a2 2 0 0 1 2-2h3M3 16h3a2 2 0 0 1 2 2v3" />
                  </svg>
                ) : (
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
                    <path d="M8 3H5a2 2 0 0 0-2 2v3m18 0V5a2 2 0 0 0-2-2h-3m0 18h3a2 2 0 0 0 2-2v-3M3 16v3a2 2 0 0 0 2 2h3" />
                  </svg>
                )}
              </button>
            </div>

            {/* Floating Navigation Controls Overlay inside the Map */}
            {targetNavList.length > 0 && (
              <div className="dash-map-nav-overlay">
                <button
                  type="button"
                  className="dash-map-nav-btn"
                  onClick={() => handleNavigateNode('prev')}
                  title={language === 'en' ? "Previous node" : "Nodo anterior"}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="16" height="16">
                    <polyline points="15 18 9 12 15 6" />
                  </svg>
                </button>

                <div className="dash-map-nav-info">
                  <span className="dash-map-nav-badge">
                    {targetNavList[selectedActiveNodeIndex]?.is_online && activeNodeNumberMap[targetNavList[selectedActiveNodeIndex]?.serial_number || targetNavList[selectedActiveNodeIndex]?.id] ? (
                      `${language === 'en' ? 'Node' : 'Nodo'} #${activeNodeNumberMap[targetNavList[selectedActiveNodeIndex]?.serial_number || targetNavList[selectedActiveNodeIndex]?.id]} (${selectedActiveNodeIndex + 1}/${targetNavList.length})`
                    ) : (
                      `${selectedActiveNodeIndex + 1} / ${targetNavList.length}`
                    )}
                  </span>
                  <span className="dash-map-nav-name-box">
                    <span className={`dash-map-nav-name ${(targetNavList[selectedActiveNodeIndex]?.nombre || '').length > 10 ? 'marquee-anim' : ''}`}>
                      {targetNavList[selectedActiveNodeIndex]?.nombre || (language === 'en' ? 'Selecting node...' : 'Seleccionando nodo...')}
                    </span>
                  </span>
                  <span className={`dash-map-nav-status ${targetNavList[selectedActiveNodeIndex]?.is_online ? 'online' : 'offline'}`}>
                    {targetNavList[selectedActiveNodeIndex]?.is_online
                      ? (language === 'en' ? '● Online' : '● Activo')
                      : (language === 'en' ? '○ Offline' : '○ Inactivo')}
                  </span>
                </div>

                <button
                  type="button"
                  className="dash-map-nav-btn"
                  onClick={() => handleNavigateNode('next')}
                  title={language === 'en' ? "Next node" : "Siguiente nodo"}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="16" height="16">
                    <polyline points="9 18 15 12 9 6" />
                  </svg>
                </button>
              </div>
            )}
          </div>
        </div>

        {/* RIGHT COLUMN: Doughnut percentage visualizer */}
        <div className="visual-card">
          <div className="visual-card-header" style={{ marginBottom: '0.75rem', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
            <h3 className="visual-card-title" style={{ fontFamily: "'Montserrat', sans-serif", fontSize: '1.15rem', fontWeight: 800, color: '#262626', letterSpacing: '-0.01em' }}>
              {language === 'en' ? 'Distribution' : 'Distribución'}
            </h3>
            <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 700, background: '#f1f5f9', padding: '2px 8px', borderRadius: '10px' }}>
              <span className="notranslate" translate="no">{categorias.length}</span> {language === 'en' ? 'Categories' : `Categoría${categorias.length !== 1 ? 's' : ''}`}
            </span>
          </div>

          <div className="radial-container">
            <div className="radial-progress-ring" style={doughnutGradient}>
              <div className="radial-progress-mask">
                <span style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', lineHeight: 1 }}>
                  <strong className="notranslate" translate="no" style={{ fontSize: '1.4rem', fontWeight: 800, color: '#262626' }}>{totalNodos}</strong>
                  <small style={{ fontSize: '0.68rem', fontWeight: 700, color: '#64748b', textTransform: 'uppercase', marginTop: '2px' }}>
                    {totalNodos === 1 ? (language === 'en' ? 'Node' : 'Nodo') : (language === 'en' ? 'Nodes' : 'Nodos')}
                  </small>
                </span>
              </div>
            </div>

            <div className="radial-list">
              {categorias.map((cat, idx) => {
                const count = nodos.filter(n => n.categoria === cat.nombre).length;
                const defaultColors = ['#FF0000', '#262626', '#94C11F', '#d0182b', '#525252', '#000000', '#737373', '#a3a3a3'];
                const dotColor = cat.colorHex || defaultColors[idx % defaultColors.length];
                const pct = totalNodos > 0 ? Math.round((count / totalNodos) * 100) : 0;
                return (
                  <div className="radial-list-item" key={cat.id || idx}>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
                      <span className="radial-list-dot" style={{ backgroundColor: dotColor, flexShrink: 0 }} />
                      <span className="radial-list-name" title={cat.nombre} style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                        {cat.nombre}
                      </span>
                    </div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
                      <span className="radial-list-val notranslate" translate="no" style={{ fontWeight: 800 }}>{count}</span>
                      <span className="notranslate" translate="no" style={{ fontSize: '0.72rem', color: '#94a3b8', fontWeight: 600 }}>({pct}%)</span>
                    </div>
                  </div>
                );
              })}
              {categorias.length === 0 && (
                <p className="text-xs text-gray-500 italic text-center py-2">
                  {language === 'en' ? 'No registered categories.' : 'No hay categorías registradas.'}
                </p>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* BOTTOM SECTION: TELEMETRY CHART AND NODE NAVIGATION */}
      <div className="visual-card" style={{ position: 'relative', width: '100%', maxWidth: '100%', minWidth: 0, boxSizing: 'border-box', border: '1px solid #cbd5e1', boxShadow: '0 4px 18px rgba(0, 0, 0, 0.08)', padding: '1.5rem' }}>
        {isLoadingBottomSection && (
          <div
            role="status"
            aria-live="polite"
            style={{
              position: 'absolute',
              inset: 0,
              zIndex: 9999,
              background: '#ffffff',
              borderRadius: '12px',
              display: 'flex',
              flexDirection: 'column',
              alignItems: 'center',
              justifyContent: 'center',
              gap: '10px',
              minHeight: '280px'
            }}
          >
            <style>{`@keyframes dash-dl-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
            <svg viewBox="0 0 50 50" width="44" height="44" fill="none" style={{ animation: 'dash-dl-spin 0.85s linear infinite' }}>
              <circle cx="25" cy="25" r="20" stroke="#dbeafe" strokeWidth="5" />
              <path d="M25 5 A20 20 0 0 1 45 25" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
            </svg>
            <span style={{ fontSize: '0.92rem', fontWeight: 700, color: '#0f2c59' }}>
              {language === 'en' ? 'Loading node data...' : 'Cargando datos del nodo...'}
            </span>
          </div>
        )}

        {/* SECCIÓN 1: CONTROLES DE NAVEGACIÓN Y RUTA DE NODO FIJA */}
        <div style={{ marginBottom: '1.2rem', width: '100%', maxWidth: '100%', minWidth: 0 }}>

          {/* Fila 1: Selectores de Categoría y Nodo */}
          <div className="dash-cat-node-selectors-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '10px', width: '100%' }}>
            <div className="dash-cat-node-selectors-left" style={{ display: 'flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>

              {/* SELECTOR 1: Categoría Dropdown */}
              <div className="dash-cat-select-wrapper" ref={categoryDropdownRef} style={{ position: 'relative', flexShrink: 0, zIndex: categoryDropdownOpen ? 999999 : 10 }}>
                <button
                  type="button"
                  className="dash-select-trigger"
                  onClick={() => setCategoryDropdownOpen(!categoryDropdownOpen)}
                  style={{
                    height: '38px',
                    padding: '0 14px',
                    borderRadius: '10px',
                    border: '1.5px solid #4A4A49',
                    background: '#4A4A49',
                    color: '#ffffff',
                    fontFamily: "'Montserrat', sans-serif",
                    fontWeight: 700,
                    fontSize: '0.86rem',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    cursor: 'pointer',
                    boxShadow: '0 2px 6px rgba(74, 74, 74, 0.15)'
                  }}
                  title={language === 'en' ? "Select Category" : "Seleccionar Categoría"}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
                    <path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z" />
                  </svg>
                  <span>{language === 'en' ? 'Category:' : 'Categoría:'} <strong>{selectedTelemetryCategory || 'Categoría 1'}</strong></span>
                  <svg className={`dash-select-chevron ${categoryDropdownOpen ? 'rotated' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {/* Menú Desplegable de Categorías (Montado por encima con alto zIndex) */}
                {categoryDropdownOpen && (
                  <div className="custom-dropdown-menu" style={{ position: 'absolute', top: '105%', left: 0, minWidth: '240px', zIndex: 9999999, boxShadow: '0 12px 30px rgba(0,0,0,0.22)', borderRadius: '12px', background: '#fff', border: '1px solid #cbd5e1', padding: '4px' }}>

                    <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
                      {categorias
                        .filter(cat => nodos.some(n => n.categoria === cat.nombre))
                        .slice()
                        .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es', { sensitivity: 'base' }))
                        .map((cat, idx) => {
                        const catNodes = nodos.filter(n => n.categoria === cat.nombre);
                        const isSel = cat.nombre === selectedTelemetryCategory;
                        return (
                          <div
                            key={cat.id || idx}
                            onClick={() => handleSelectTelemetryCategory(cat.nombre)}
                            style={{
                              padding: '8px 12px',
                              borderRadius: '8px',
                              fontSize: '0.83rem',
                              fontWeight: isSel ? 800 : 600,
                              color: isSel ? '#FF0000' : '#262626',
                              background: isSel ? 'rgba(255, 0, 0, 0.06)' : 'transparent',
                              cursor: 'pointer',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'space-between',
                              marginBottom: '2px'
                            }}
                          >
                            <span>{cat.nombre}</span>
                            <small style={{ fontSize: '0.72rem', color: catNodes.length > 0 ? '#FF0000' : '#94a3b8', fontStyle: catNodes.length === 0 ? 'italic' : 'normal' }}>
                              {catNodes.length > 0 ? `(${catNodes.length} ${language === 'en' ? 'nodes' : 'nodos'})` : (language === 'en' ? 'No nodes' : 'Sin nodos')}
                            </small>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* SI LA CATEGORÍA NO TIENE NODOS */}
              {currentCategoryNodes.length === 0 ? (
                <div style={{ fontSize: '0.85rem', fontWeight: 600, color: '#94a3b8', fontStyle: 'italic', background: '#f8fafc', border: '1px solid #e2e8f0', padding: '6px 14px', borderRadius: '10px', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="#d97706" strokeWidth="2" width="16" height="16">
                    <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                    <line x1="12" y1="9" x2="12" y2="13" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                  {language === 'en' ? 'No nodes in this category' : 'No hay nodos en esta categoría'}
                </div>
              ) : (
                <div className="dash-node-select-wrapper" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                  {/* Flecha Anterior < */}
                  <button
                    type="button"
                    className="dash-map-nav-btn"
                    disabled={currentCategoryNodes.length <= 1}
                    onClick={() => handleNavigateTelemetryNode('prev')}
                    title={currentCategoryNodes.length <= 1 ? (language === 'en' ? "No more nodes in this category" : "No hay más nodos en esta categoría") : (language === 'en' ? "Previous node" : "Nodo anterior")}
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '10px',
                      background: currentCategoryNodes.length <= 1 ? '#f1f5f9' : '#ffffff',
                      border: '1.5px solid #cbd5e1',
                      color: currentCategoryNodes.length <= 1 ? '#94a3b8' : '#262626',
                      cursor: currentCategoryNodes.length <= 1 ? 'not-allowed' : 'pointer',
                      opacity: currentCategoryNodes.length <= 1 ? 0.45 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: currentCategoryNodes.length <= 1 ? 'none' : '0 2px 4px rgba(0,0,0,0.04)',
                      flexShrink: 0,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="16" height="16">
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                  </button>

                  {/* SELECTOR 2: Selector de Nodos Dropdown */}
                  <div className="dash-node-dropdown-container" ref={nodeDropdownRef} style={{ position: 'relative', flexShrink: 0, zIndex: nodeDropdownOpen ? 999999 : 10 }}>
                    <button
                      type="button"
                      className="dash-select-trigger"
                      onClick={() => setNodeDropdownOpen(!nodeDropdownOpen)}
                      style={{ height: '38px', padding: '0 14px', borderRadius: '10px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#0f2c59', fontFamily: "'Montserrat', sans-serif", fontWeight: 700, fontSize: '0.88rem', display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', boxShadow: '0 1px 3px rgba(0,0,0,0.04)' }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.2" width="16" height="16">
                        <rect x="2" y="2" width="20" height="8" rx="2" />
                        <rect x="2" y="14" width="20" height="8" rx="2" />
                      </svg>
                      <span className="notranslate" translate="no">{currentTelemetryNode ? currentTelemetryNode.nombre : (language === 'en' ? 'Select Node' : 'Seleccionar Nodo')}</span>
                      <svg className={`dash-select-chevron ${nodeDropdownOpen ? 'rotated' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </button>

                    {/* Menú Desplegable de Nodos de esta Categoría (Montado por encima con alto zIndex) */}
                    {nodeDropdownOpen && (
                      <div className="custom-dropdown-menu" style={{ position: 'absolute', top: '105%', left: 0, minWidth: '280px', zIndex: 9999999, boxShadow: '0 12px 30px rgba(0,0,0,0.22)', borderRadius: '12px', background: '#fff', border: '1px solid #cbd5e1', padding: '6px' }}>

                        <div style={{ maxHeight: '220px', overflowY: 'auto' }}>
                          {currentCategoryNodes.map((n, idx) => {
                            const ubiName = n.ubicacion_nombre || ubicaciones.find(u => String(u.id) === String(n.ubicacion_id))?.nombre || 'Campus ULEAM';
                            const isSelected = n.serial_number === selectedTelemetryNodeSerial;
                            return (
                              <div
                                key={n.serial_number || idx}
                                onClick={() => {
                                  if (selectedTelemetryNodeSerial !== n.serial_number) {
                                    setIsLoadingBottomSection(true);
                                    setSelectedTelemetryNodeSerial(n.serial_number);
                                    localStorage.setItem('shared_node_id', String(n.id));
                                    localStorage.setItem('shared_node_serial', String(n.serial_number));
                                  }
                                  if (n.lecturas && n.lecturas.length > 0) {
                                    setCheckedVarKeys([n.lecturas[0].data_type]);
                                  } else {
                                    setCheckedVarKeys([]);
                                  }
                                  setNodeDropdownOpen(false);
                                }}
                                style={{
                                  padding: '8px 12px',
                                  borderRadius: '6px',
                                  fontSize: '0.82rem',
                                  fontWeight: isSelected ? 800 : 600,
                                  color: isSelected ? '#FF0000' : '#262626',
                                  background: isSelected ? 'rgba(255, 0, 0, 0.06)' : 'transparent',
                                  cursor: 'pointer',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'space-between',
                                  marginBottom: '2px',
                                  gap: '8px'
                                }}
                              >
                                <span className="notranslate" translate="no">{n.nombre}</span>
                                <small className="notranslate" translate="no" style={{ fontSize: '0.72rem', color: '#94a3b8' }}>({ubiName})</small>
                              </div>
                            );
                          })}
                        </div>
                      </div>
                    )}
                  </div>

                  {/* Flecha Siguiente > */}
                  <button
                    type="button"
                    className="dash-map-nav-btn"
                    disabled={currentCategoryNodes.length <= 1}
                    onClick={() => handleNavigateTelemetryNode('next')}
                    title={currentCategoryNodes.length <= 1 ? (language === 'en' ? "No more nodes in this category" : "No hay más nodos en esta categoría") : (language === 'en' ? "Next node" : "Siguiente nodo")}
                    style={{
                      width: '38px',
                      height: '38px',
                      borderRadius: '10px',
                      background: currentCategoryNodes.length <= 1 ? '#f1f5f9' : '#ffffff',
                      border: '1.5px solid #cbd5e1',
                      color: currentCategoryNodes.length <= 1 ? '#94a3b8' : '#262626',
                      cursor: currentCategoryNodes.length <= 1 ? 'not-allowed' : 'pointer',
                      opacity: currentCategoryNodes.length <= 1 ? 0.45 : 1,
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      boxShadow: currentCategoryNodes.length <= 1 ? 'none' : '0 2px 4px rgba(0,0,0,0.04)',
                      flexShrink: 0,
                      transition: 'all 0.2s ease'
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="16" height="16">
                      <polyline points="9 18 15 12 9 6" />
                    </svg>
                  </button>
                </div>
              )}
            </div>

            {/* Insignia de Estado Activo/Inactivo y Botón de Exportar CSV (Fijos a la Derecha) */}
            {currentTelemetryNode && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flexShrink: 0 }}>
                <span style={{
                  background: currentTelemetryNode.is_online ? 'rgba(148, 193, 31, 0.12)' : 'rgba(255, 0, 0, 0.1)',
                  color: currentTelemetryNode.is_online ? '#94C11F' : '#FF0000',
                  border: currentTelemetryNode.is_online ? '1px solid #94C11F' : '1px solid #FF0000',
                  padding: '6px 14px',
                  borderRadius: '10px',
                  fontSize: '0.82rem',
                  fontWeight: 800,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  flexShrink: 0
                }}>
                  {currentTelemetryNode.is_online ? '● ' : '○ '}
                  {currentTelemetryNode.is_online
                    ? (language === 'en' ? 'Online' : 'Activo')
                    : (language === 'en' ? 'Offline' : 'Inactivo')}
                </span>

                {/* Botón de Exportar CSV */}
                <button
                  type="button"
                  onClick={() => setShowExportModal(true)}
                  title={language === 'en' ? "Export node telemetry to CSV" : "Exportar lecturas de este nodo a CSV"}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '8px',
                    background: 'rgba(148, 193, 31, 0.08)',
                    color: '#4A4A49',
                    border: '1.5px solid #94C11F',
                    borderRadius: '10px',
                    padding: '6px 14px',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    boxShadow: '0 2px 5px rgba(0, 0, 0, 0.04)',
                    flexShrink: 0
                  }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="#94C11F" strokeWidth="2.3" width="16" height="16">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span style={{ color: '#4A4A49' }}>{language === 'en' ? 'Export CSV' : 'Exportar CSV'}</span>
                </button>
              </div>
            )}
          </div>

          {/* Fila 2: BARRA DE RUTA/BREADCRUMB FIJA EN SU PROPIA LÍNEA (SIEMPRE FIJA ABAJO) */}
          {currentTelemetryNode && (
            <div style={{ width: '100%', marginTop: '0.75rem', paddingTop: '0.6rem', borderTop: '1px solid #f1f5f9', fontSize: '0.85rem', fontWeight: 600, color: '#64748b', display: 'flex', alignItems: 'center', gap: '6px', flexWrap: 'wrap' }}>
              <span style={{ color: '#cbd5e1', fontWeight: 800 }}>/</span>
              <span style={{ color: '#4A4A49', fontWeight: 700 }}>{currentTelemetryNode.categoria || 'IoT'}</span>
              <span style={{ color: '#cbd5e1', fontWeight: 800 }}>/</span>
              <span className="notranslate" translate="no" style={{ color: '#475569' }}>
                {currentTelemetryNode.ubicacion_nombre || ubicaciones.find(u => String(u.id) === String(currentTelemetryNode.ubicacion_id))?.nombre || 'Campus ULEAM'}
              </span>
              <span style={{ color: '#cbd5e1', fontWeight: 800 }}>/</span>
              <strong className="notranslate" translate="no" style={{ color: '#0f2c59' }}>{currentTelemetryNode.nombre}</strong>
            </div>
          )}

        </div>

        {/* SECCIÓN 2: SELECCIÓN DE VARIABLES, FECHA, HORA Y ACCIONES EN ÚNICA LÍNEA */}
        <div style={{ marginTop: '0.75rem', marginBottom: '1.25rem', width: '100%', maxWidth: '100%', position: 'relative', zIndex: 100 }}>
          <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: '12px', marginBottom: '10px' }}>
            {/* Lado Izquierdo: Label Variables Disponibles + Selector Fecha + Selector Hora */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
              <label style={{ fontSize: '0.83rem', fontWeight: 700, color: '#475569', display: 'flex', alignItems: 'center', gap: '6px' }}>
                <span>{language === 'en' ? 'Available variables:' : 'Variables disponibles:'}</span>
                <span style={{ fontSize: '0.75rem', fontWeight: 700, color: '#0f2c59', background: '#f1f5f9', padding: '2px 8px', borderRadius: '10px' }}>
                  <strong className="notranslate" translate="no">{checkedVarKeys.length}</strong> {language === 'en' ? 'of' : 'de'} <strong className="notranslate" translate="no">{effectiveLecturas.length}</strong> {language === 'en' ? 'selected' : 'marcadas'}
                </span>
              </label>

              {/* Contenedor Fila de Selectores de Fecha y Hora (En la misma línea en Celular) */}
              <div className="dash-date-hour-row" style={{ display: 'inline-flex', alignItems: 'center', gap: '8px', flexWrap: 'nowrap' }}>
                {/* Selector Interactivo de Fecha */}
                <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                  <div
                    onClick={handleOpenDatePicker}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: '#ffffff',
                      border: '1px solid #cbd5e1',
                      padding: '4px 10px',
                      borderRadius: '8px',
                      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
                      cursor: 'pointer',
                      fontWeight: 700,
                      fontSize: '0.78rem',
                      color: '#334155',
                      userSelect: 'none',
                      transition: 'all 0.2s ease',
                      position: 'relative'
                    }}
                    title={language === 'en' ? "Click to select date" : "Click para seleccionar fecha"}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.2" width="14" height="14" style={{ pointerEvents: 'none' }}>
                      <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                      <line x1="16" y1="2" x2="16" y2="6" />
                      <line x1="8" y1="2" x2="8" y2="6" />
                      <line x1="3" y1="10" x2="21" y2="10" />
                    </svg>
                    <span className="notranslate" translate="no" style={{ pointerEvents: 'none' }}>
                      <span className="dash-date-label-text">{language === 'en' ? 'Date:' : 'Fecha:'} </span><strong style={{ color: '#0f2c59', pointerEvents: 'none' }}>{selectedDate}</strong>
                    </span>
                    <svg viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" width="13" height="13" style={{ pointerEvents: 'none' }}>
                      <polyline points="6 9 12 15 18 9" />
                    </svg>

                    <input
                      ref={dateInputRef}
                      id="dash-date-picker"
                      type="date"
                      value={selectedDate}
                      max={todayDateStr}
                      onChange={(e) => {
                        if (e.target.value && e.target.value !== selectedDate) {
                          setIsLoadingDateData(true);
                          setSelectedDate(e.target.value);
                        }
                      }}
                      style={{
                        position: 'absolute',
                        top: 0,
                        left: 0,
                        width: '100%',
                        height: '100%',
                        opacity: 0,
                        cursor: 'pointer',
                        zIndex: 10
                      }}
                    />
                  </div>
                </div>

                {/* Selector Interactivo de Hora con Preajustes y Reloj Analógico */}
                <div ref={hourDropdownRef} style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                  <div
                    onClick={() => setHourDropdownOpen(prev => !prev)}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      background: hourDropdownOpen ? '#f1f5f9' : '#ffffff',
                      border: hourDropdownOpen ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                      padding: '4px 10px',
                      borderRadius: '8px',
                      boxShadow: '0 1px 3px rgba(0, 0, 0, 0.04)',
                      cursor: 'pointer',
                      fontWeight: 700,
                      fontSize: '0.78rem',
                      color: '#334155',
                      userSelect: 'none',
                      transition: 'all 0.2s ease'
                    }}
                    title={language === 'en' ? "Click to open clock and select hour filter" : "Click para abrir reloj y elegir la hora"}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.2" width="16" height="16" style={{ pointerEvents: 'none', flexShrink: 0 }}>
                      <circle cx="12" cy="12" r="10" />
                      <polyline points="12 6 12 12 16 14" />
                    </svg>
                    <span className="notranslate" translate="no" style={{ color: '#0f2c59', pointerEvents: 'none' }}>
                      {getHourButtonLabel()}
                    </span>
                    <svg viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" width="13" height="13" style={{ pointerEvents: 'none', transform: hourDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s ease' }}>
                      <polyline points="6 9 12 15 18 9" />
                    </svg>
                  </div>

                  {/* Popover Desplegable con Rangos/Preajustes y Reloj Analógico Interactivo */}
                  {hourDropdownOpen && (
                    <div
                      className="dash-hour-popover"
                      style={{
                        position: 'absolute',
                        top: 'calc(100% + 6px)',
                        left: 0,
                        zIndex: 10000,
                        background: '#ffffff',
                        border: '1px solid #cbd5e1',
                        borderRadius: '14px',
                        boxShadow: '0 12px 32px rgba(0,0,0,0.22)',
                        padding: '12px',
                        width: '270px',
                        maxHeight: '440px',
                        overflowY: 'auto',
                        userSelect: 'none'
                      }}
                    >
                      {/* 1. Preajustes y Rangos */}
                      <div style={{ paddingBottom: '10px', borderBottom: '1px solid #e2e8f0', marginBottom: '10px' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                          {language === 'en' ? 'Presets & Ranges' : 'Filtro por Rango / Preajuste'}
                        </div>
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '6px' }}>
                          <button
                            type="button"
                            onClick={() => { setSelectedHour('latest'); setHourDropdownOpen(false); }}
                            style={{
                              padding: '6px 8px',
                              borderRadius: '8px',
                              fontSize: '0.75rem',
                              fontWeight: selectedHour === 'latest' ? 800 : 600,
                              textAlign: 'left',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              border: selectedHour === 'latest' ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                              background: selectedHour === 'latest' ? '#eff6ff' : '#ffffff',
                              color: selectedHour === 'latest' ? '#1d4ed8' : '#334155',
                              cursor: 'pointer'
                            }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="13" height="13" style={{ flexShrink: 0 }}>
                              <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                            </svg>
                            <span>{language === 'en' ? 'Latest readings' : 'Últimas lecturas'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => { setSelectedHour('all'); setHourDropdownOpen(false); }}
                            style={{
                              padding: '6px 8px',
                              borderRadius: '8px',
                              fontSize: '0.75rem',
                              fontWeight: selectedHour === 'all' ? 800 : 600,
                              textAlign: 'left',
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              border: selectedHour === 'all' ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                              background: selectedHour === 'all' ? '#eff6ff' : '#ffffff',
                              color: selectedHour === 'all' ? '#1d4ed8' : '#334155',
                              cursor: 'pointer'
                            }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="13" height="13" style={{ flexShrink: 0 }}>
                              <circle cx="12" cy="12" r="10" />
                              <line x1="2" y1="12" x2="22" y2="12" />
                              <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                            </svg>
                            <span>{language === 'en' ? 'Full day' : 'Día entero'}</span>
                          </button>
                        </div>

                        {/* Rangos de la jornada */}
                        <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: '4px', marginTop: '6px' }}>
                          <button
                            type="button"
                            onClick={() => { setSelectedHour('morning'); setHourDropdownOpen(false); }}
                            style={{
                              padding: '5px 4px',
                              borderRadius: '6px',
                              fontSize: '0.72rem',
                              fontWeight: selectedHour === 'morning' ? 800 : 600,
                              textAlign: 'center',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px',
                              border: selectedHour === 'morning' ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                              background: selectedHour === 'morning' ? '#eff6ff' : '#ffffff',
                              color: selectedHour === 'morning' ? '#1d4ed8' : '#334155',
                              cursor: 'pointer'
                            }}
                            title="06:00 - 11:59"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="12" height="12" style={{ flexShrink: 0 }}>
                              <path d="M17 18a5 5 0 0 0-10 0" />
                              <line x1="12" y1="2" x2="12" y2="9" />
                              <line x1="1" y1="18" x2="23" y2="18" />
                            </svg>
                            <span>{language === 'en' ? 'Morning' : 'Mañana'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => { setSelectedHour('afternoon'); setHourDropdownOpen(false); }}
                            style={{
                              padding: '5px 4px',
                              borderRadius: '6px',
                              fontSize: '0.72rem',
                              fontWeight: selectedHour === 'afternoon' ? 800 : 600,
                              textAlign: 'center',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px',
                              border: selectedHour === 'afternoon' ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                              background: selectedHour === 'afternoon' ? '#eff6ff' : '#ffffff',
                              color: selectedHour === 'afternoon' ? '#1d4ed8' : '#334155',
                              cursor: 'pointer'
                            }}
                            title="12:00 - 17:59"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="12" height="12" style={{ flexShrink: 0 }}>
                              <circle cx="12" cy="12" r="5" />
                              <line x1="12" y1="1" x2="12" y2="3" />
                              <line x1="12" y1="21" x2="12" y2="23" />
                              <line x1="1" y1="12" x2="3" y2="12" />
                              <line x1="21" y1="12" x2="23" y2="12" />
                            </svg>
                            <span>{language === 'en' ? 'Afternoon' : 'Tarde'}</span>
                          </button>
                          <button
                            type="button"
                            onClick={() => { setSelectedHour('night'); setHourDropdownOpen(false); }}
                            style={{
                              padding: '5px 4px',
                              borderRadius: '6px',
                              fontSize: '0.72rem',
                              fontWeight: selectedHour === 'night' ? 800 : 600,
                              textAlign: 'center',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '4px',
                              border: selectedHour === 'night' ? '1.5px solid #2563eb' : '1px solid #e2e8f0',
                              background: selectedHour === 'night' ? '#eff6ff' : '#ffffff',
                              color: selectedHour === 'night' ? '#1d4ed8' : '#334155',
                              cursor: 'pointer'
                            }}
                            title="18:00 - 23:59"
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="12" height="12" style={{ flexShrink: 0 }}>
                              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                            </svg>
                            <span>{language === 'en' ? 'Night' : 'Noche'}</span>
                          </button>
                        </div>
                      </div>

                      {/* 2. Reloj Analógico Interactivo con Horas, Rejillas y Aguja */}
                      <div style={{ textAlign: 'center' }}>
                        <div style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', marginBottom: '8px', textTransform: 'uppercase', letterSpacing: '0.5px' }}>
                          {language === 'en' ? 'Exact Hour Clock Selector' : 'Reloj para Seleccionar Hora Exacta'}
                        </div>

                        {/* Esfera SVG del reloj */}
                        <div style={{ display: 'inline-block', position: 'relative', cursor: 'pointer', touchAction: 'none' }}>
                          <svg
                            ref={clockSvgRef}
                            width="190"
                            height="190"
                            viewBox="0 0 200 200"
                            onMouseDown={(e) => { setIsDraggingClock(true); handleClockPointerEvent(e); }}
                            onMouseMove={(e) => { if (isDraggingClock) handleClockPointerEvent(e); }}
                            onMouseUp={() => setIsDraggingClock(false)}
                            onTouchStart={(e) => { setIsDraggingClock(true); handleClockPointerEvent(e); }}
                            onTouchMove={(e) => { if (isDraggingClock) handleClockPointerEvent(e); }}
                            onTouchEnd={() => setIsDraggingClock(false)}
                            style={{ display: 'block', margin: '0 auto' }}
                          >
                            {/* Fondo de la esfera */}
                            <circle cx="100" cy="100" r="94" fill="#f8fafc" stroke="#e2e8f0" strokeWidth="2" />
                            <circle cx="100" cy="100" r="90" fill="#ffffff" stroke="#cbd5e1" strokeWidth="1" />

                            {/* Rejillas / Ticks de la hora y minutos */}
                            {Array.from({ length: 60 }).map((_, i) => {
                              const isMajor = i % 5 === 0;
                              const angleRad = (i * 6 * Math.PI) / 180;
                              const innerR = isMajor ? 75 : 81;
                              const outerR = 85;
                              const x1 = 100 + innerR * Math.sin(angleRad);
                              const y1 = 100 - innerR * Math.cos(angleRad);
                              const x2 = 100 + outerR * Math.sin(angleRad);
                              const y2 = 100 - outerR * Math.cos(angleRad);
                              return (
                                <line
                                  key={i}
                                  x1={x1}
                                  y1={y1}
                                  x2={x2}
                                  y2={y2}
                                  stroke={isMajor ? '#475569' : '#cbd5e1'}
                                  strokeWidth={isMajor ? 2.2 : 1}
                                  strokeLinecap="round"
                                />
                              );
                            })}

                            {/* Horas del 1 al 12 */}
                            {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => {
                              const angleRad = (h * 30 * Math.PI) / 180;
                              const numR = 60;
                              const nx = 100 + numR * Math.sin(angleRad);
                              const ny = 100 - numR * Math.cos(angleRad);
                              const isSelected = !clockState.isPreset && clockState.clock12 === h;

                              return (
                                <g key={h} style={{ cursor: 'pointer' }}>
                                  <circle
                                    cx={nx}
                                    cy={ny}
                                    r="13"
                                    fill={isSelected ? '#2563eb' : '#ffffff'}
                                    stroke={isSelected ? '#1d4ed8' : '#e2e8f0'}
                                    strokeWidth={isSelected ? '2' : '1'}
                                    style={{ transition: 'all 0.15s ease' }}
                                  />
                                  <text
                                    x={nx}
                                    y={ny}
                                    textAnchor="middle"
                                    dominantBaseline="central"
                                    fill={isSelected ? '#ffffff' : '#1e293b'}
                                    fontSize="12"
                                    fontWeight={isSelected ? '900' : '700'}
                                    style={{ pointerEvents: 'none', userSelect: 'none' }}
                                  >
                                    {h}
                                  </text>
                                </g>
                              );
                            })}

                            {/* Aguja apuntando a la hora seleccionada */}
                            {(() => {
                              const handAngleRad = (clockState.clock12 * 30 * Math.PI) / 180;
                              const handR = 50;
                              const hx = 100 + handR * Math.sin(handAngleRad);
                              const hy = 100 - handR * Math.cos(handAngleRad);
                              return (
                                <g style={{ pointerEvents: 'none' }}>
                                  <line
                                    x1="100"
                                    y1="100"
                                    x2={hx}
                                    y2={hy}
                                    stroke="#2563eb"
                                    strokeWidth="3.5"
                                    strokeLinecap="round"
                                  />
                                  <circle cx={hx} cy={hy} r="4" fill="#2563eb" />
                                  <circle cx="100" cy="100" r="6" fill="#2563eb" stroke="#ffffff" strokeWidth="2" />
                                </g>
                              );
                            })()}
                          </svg>
                        </div>

                        {/* Botones de conmutación AM / PM con Iconos SVG */}
                        <div style={{ display: 'flex', justifyContent: 'center', gap: '8px', marginTop: '10px' }}>
                          <button
                            type="button"
                            onClick={() => handleToggleAMPM(false)}
                            style={{
                              flex: 1,
                              padding: '5px 10px',
                              borderRadius: '20px',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              border: !clockState.isPM && !clockState.isPreset ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                              background: !clockState.isPM && !clockState.isPreset ? '#2563eb' : '#f8fafc',
                              color: !clockState.isPM && !clockState.isPreset ? '#ffffff' : '#475569',
                              boxShadow: !clockState.isPM && !clockState.isPreset ? '0 2px 6px rgba(37,99,235,0.3)' : 'none',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="13" height="13">
                              <circle cx="12" cy="12" r="5" />
                              <line x1="12" y1="1" x2="12" y2="3" />
                              <line x1="12" y1="21" x2="12" y2="23" />
                              <line x1="1" y1="12" x2="3" y2="12" />
                              <line x1="21" y1="12" x2="23" y2="12" />
                            </svg>
                            AM
                          </button>
                          <button
                            type="button"
                            onClick={() => handleToggleAMPM(true)}
                            style={{
                              flex: 1,
                              padding: '5px 10px',
                              borderRadius: '20px',
                              fontSize: '0.75rem',
                              fontWeight: 800,
                              cursor: 'pointer',
                              display: 'inline-flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              gap: '6px',
                              border: clockState.isPM && !clockState.isPreset ? '1.5px solid #2563eb' : '1px solid #cbd5e1',
                              background: clockState.isPM && !clockState.isPreset ? '#2563eb' : '#f8fafc',
                              color: clockState.isPM && !clockState.isPreset ? '#ffffff' : '#475569',
                              boxShadow: clockState.isPM && !clockState.isPreset ? '0 2px 6px rgba(37,99,235,0.3)' : 'none',
                              transition: 'all 0.15s ease'
                            }}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="13" height="13">
                              <path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z" />
                            </svg>
                            PM
                          </button>
                        </div>

                        {/* Resumen de hora activa en formato 24 horas directo */}
                        <div style={{ marginTop: '10px', fontSize: '0.75rem', fontWeight: 700, color: '#0f2c59', background: '#f1f5f9', padding: '6px', borderRadius: '8px' }}>
                          {!clockState.isPreset ? (
                            <span>
                              {language === 'en' ? 'Selected hour: ' : 'Hora marcada: '}
                              <strong style={{ color: '#2563eb' }}>
                                {String(selectedHour).padStart(2, '0')}:00
                              </strong>
                            </span>
                          ) : (
                            <span style={{ color: '#64748b' }}>
                              {language === 'en' ? 'Click or drag clock hand to set hour' : 'Haz clic o mueve la aguja del reloj'}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* Lado Derecho: Botón Marcar varias (Izquierda) + Botón Marcar por unidad con la Unidad Activa FLOTANTE FIJA ARRIBA */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
              {/* Botón Marcar Varias (Gráficos Individuales) */}
              {effectiveLecturas.length >= 2 && (
                <button
                  type="button"
                  disabled={isByUnitMode}
                  onClick={handleToggleIndividualMultiMode}
                  style={{
                    padding: '6px 14px',
                    borderRadius: '8px',
                    border: isIndividualMultiMode ? '1.5px solid #2563eb' : (isByUnitMode ? '1px solid #e2e8f0' : '1px solid #cbd5e1'),
                    background: isIndividualMultiMode ? '#2563eb' : (isByUnitMode ? '#f8fafc' : '#ffffff'),
                    color: isIndividualMultiMode ? '#ffffff' : (isByUnitMode ? '#94a3b8' : '#475569'),
                    fontSize: '0.78rem',
                    fontWeight: 700,
                    cursor: isByUnitMode ? 'not-allowed' : 'pointer',
                    opacity: isByUnitMode ? 0.5 : 1,
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '6px',
                    boxShadow: isIndividualMultiMode ? '0 2px 8px rgba(37, 99, 235, 0.3)' : 'none',
                    transition: 'all 0.2s ease'
                  }}
                  title={isByUnitMode ? (language === 'en' ? "Disabled: Disable 'Mark by Unit' first" : "Deshabilitado: Desactiva 'Marcar por unidad' primero") : (isIndividualMultiMode ? (language === 'en' ? "Disable individual multi-selection" : "Desactivar multiselección de varios gráficos") : (language === 'en' ? "Mark multiple variables to show an individual chart for each" : "Marcar varias variables para mostrar un gráfico individual por cada una"))}
                >
                  <span style={{
                    width: '14px',
                    height: '14px',
                    borderRadius: '3px',
                    border: isIndividualMultiMode ? '1.5px solid #ffffff' : '1.5px solid #64748b',
                    background: isIndividualMultiMode ? '#2563eb' : '#ffffff',
                    display: 'inline-flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#ffffff',
                    fontSize: '10px',
                    fontWeight: 900
                  }}>
                    {isIndividualMultiMode ? '✓' : ''}
                  </span>
                  {language === 'en' ? 'Mark Multiple' : 'Marcar varias'}
                </button>
              )}

              {/* Contenedor del Botón Marcar por Unidad con la Unidad Activa Posicionada de forma Absoluta Fija Arriba */}
              {(hasCompatibleUnits || isByUnitMode) && (
                <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center' }}>
                  {isByUnitMode && activeSelectedUnit && (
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
                      {language === 'en' ? `Active Unit: ${activeSelectedUnit}` : `Unidad activa: ${activeSelectedUnit}`}
                    </span>
                  )}
                  <button
                    type="button"
                    disabled={isIndividualMultiMode}
                    onClick={handleToggleByUnitMode}
                    style={{
                      padding: '6px 14px',
                      borderRadius: '8px',
                      border: isByUnitMode ? '1.5px solid #2563eb' : (isIndividualMultiMode ? '1px solid #e2e8f0' : '1px solid #cbd5e1'),
                      background: isByUnitMode ? '#2563eb' : (isIndividualMultiMode ? '#f8fafc' : '#ffffff'),
                      color: isByUnitMode ? '#ffffff' : (isIndividualMultiMode ? '#94a3b8' : '#475569'),
                      fontSize: '0.78rem',
                      fontWeight: 700,
                      cursor: isIndividualMultiMode ? 'not-allowed' : 'pointer',
                      opacity: isIndividualMultiMode ? 0.5 : 1,
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      boxShadow: isByUnitMode ? '0 2px 8px rgba(37, 99, 235, 0.3)' : 'none',
                      transition: 'all 0.2s ease'
                    }}
                    title={isIndividualMultiMode ? (language === 'en' ? "Disabled: Disable 'Mark Multiple' first" : "Deshabilitado: Desactiva 'Marcar varias' primero") : (isByUnitMode ? (language === 'en' ? "Disable unit multi-selection" : "Desactivar multiselección por unidad") : (language === 'en' ? "Enable unit multi-selection" : "Marcar variables por misma unidad de medida"))}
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
                    {language === 'en' ? 'Mark by Unit' : 'Marcar por unidad'}
                  </button>
                </div>
              )}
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
                const isChecked = checkedVarKeys.includes(l.unique_key);
                const isSameUnit = !activeSelectedUnit || l.unidad === activeSelectedUnit;
                const palette = ['#10b981', '#3b82f6', '#f97316', '#8b5cf6', '#ec4899', '#06b6d4', '#eab308', '#6366f1'];
                const mainColor = palette[idx % palette.length];

                // Bloqueo de mouse sólo aplica en modo Multiselección "Marcar por Unidad"
                const isBlocked = isByUnitMode && !isChecked && !isSameUnit;
                const tooltipText = isBlocked
                  ? (language === 'en' ? `Different measurement units (${l.unidad} vs ${activeSelectedUnit})` : `Unidades de medidas diferentes (${l.unidad} vs ${activeSelectedUnit})`)
                  : (isByUnitMode || isIndividualMultiMode)
                    ? (isChecked
                      ? (language === 'en' ? 'Click to deselect variable' : 'Click para desmarcar variable')
                      : (language === 'en' ? 'Click to select variable' : 'Click para seleccionar variable'))
                    : (language === 'en' ? `Show ${l.tipo} (${l.unidad})` : `Mostrar ${l.tipo} (${l.unidad})`);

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
                    {(isByUnitMode || isIndividualMultiMode) && (
                      <span style={{ width: '16px', height: '16px', borderRadius: '4px', border: `1.5px solid ${isBlocked ? '#cbd5e1' : isChecked ? mainColor : '#94a3b8'}`, background: isBlocked ? '#f1f5f9' : isChecked ? mainColor : '#ffffff', display: 'flex', alignItems: 'center', justifyContent: 'center', color: '#ffffff', fontSize: '10px', fontWeight: 900 }}>
                        {isChecked ? '✓' : isBlocked ? '✕' : ''}
                      </span>
                    )}
                    <span>
                      {l.tipo}{' '}
                      <UnitSwitcherBadge
                        metricItem={l}
                        selectedUnitMap={selectedUnitMap}
                        setSelectedUnitMap={setSelectedUnitMap}
                        presets={metricasPresets}
                        isEn={language === 'en'}
                        withParentheses={true}
                      />
                    </span>
                  </button>
                );
              })
            ) : (
              <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic' }}>
                {language === 'en' ? 'This node has no registered telemetry variables.' : 'Este nodo no tiene variables de telemetría registradas.'}
              </span>
            )}
          </div>
        </div>

        {/* SECCIÓN 3: BARRA UNIFICADA DE CONTROLES Y GRÁFICO RECHARTS */}
        <div className="dashboard-chart-card" style={{ width: '100%', maxWidth: '100%', marginTop: '0.75rem' }}>

          {/* Barra Unificada de Controles Directamente sobre el Gráfico */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.25rem', flexWrap: 'wrap', gap: '10px' }}>
            {/* Lado Izquierdo: Fecha y Filtro de Hora Seleccionado */}
            <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', fontSize: '0.82rem', fontWeight: 800, color: '#334155', background: '#f8fafc', padding: '5px 12px', borderRadius: '8px', border: '1px solid #cbd5e1' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.2" width="15" height="15">
                <rect x="3" y="4" width="18" height="18" rx="2" />
                <line x1="16" y1="2" x2="16" y2="6" />
                <line x1="8" y1="2" x2="8" y2="6" />
                <line x1="3" y1="10" x2="21" y2="10" />
              </svg>
              <span>
                <strong>Fecha:</strong> {selectedDate} {formattedHourFilter ? `· ${formattedHourFilter}` : ''}
              </span>
            </div>

            {/* Contenedor Fila de Lecturas a Mostrar y Vista de Gráficos (Misma línea en Celular) */}
            <div className="dash-readings-view-controls-row" style={{ display: 'inline-flex', alignItems: 'center', gap: '10px', flexWrap: 'wrap' }}>
              {/* Selector e Input de Lecturas a Mostrar */}
              <div style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', background: '#f8fafc', padding: '3px 10px', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                <span className="dash-readings-label-text" style={{ fontSize: '0.78rem', fontWeight: 700, color: '#334155', whiteSpace: 'nowrap' }}>
                  {language === 'en' ? 'Readings to show:' : 'Lecturas a mostrar:'}
                </span>
                <div style={{ display: 'inline-flex', alignItems: 'center', gap: '2px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '7px', padding: '1px 3px' }}>
                  <button
                    type="button"
                    onClick={() => handleGlobalMaxReadingsChange(prev => Math.max(1, (Number(prev) || 1) - 1))}
                    disabled={Number(maxReadingsToShow) <= 1}
                    style={{ border: 'none', background: 'none', color: Number(maxReadingsToShow) <= 1 ? '#cbd5e1' : '#262626', fontWeight: 900, cursor: Number(maxReadingsToShow) <= 1 ? 'not-allowed' : 'pointer', padding: '1px 5px', fontSize: '0.78rem' }}
                  >
                    ▼
                  </button>
                  <input
                    type="text"
                    inputMode="numeric"
                    className="no-spinners"
                    maxLength={2}
                    value={maxReadingsToShow}
                    onKeyDown={(e) => {
                      if (['Backspace', 'Delete', 'ArrowLeft', 'ArrowRight', 'Tab', 'Enter'].includes(e.key)) {
                        return;
                      }
                      if (!/^[0-9]$/.test(e.key)) {
                        e.preventDefault();
                      }
                    }}
                    onChange={(e) => {
                      const val = e.target.value;
                      if (val === '') {
                        handleGlobalMaxReadingsChange('');
                        return;
                      }
                      const cleanVal = val.replace(/[^0-9]/g, '');
                      if (!cleanVal) return;

                      const sliced = cleanVal.slice(0, 2);
                      const num = parseInt(sliced, 10);
                      const maxCap = (typeof window !== 'undefined' && window.innerWidth <= 768) ? 10 : 30;

                      if (num === 0) return;
                      if (num > maxCap) {
                        handleGlobalMaxReadingsChange(maxCap);
                      } else {
                        handleGlobalMaxReadingsChange(num);
                      }
                    }}
                    onBlur={() => {
                      const maxCap = (typeof window !== 'undefined' && window.innerWidth <= 768) ? 10 : 30;
                      if (!maxReadingsToShow || Number(maxReadingsToShow) < 1) {
                        handleGlobalMaxReadingsChange(1);
                      } else if (Number(maxReadingsToShow) > maxCap) {
                        handleGlobalMaxReadingsChange(maxCap);
                      }
                    }}
                    style={{
                      width: '28px',
                      textAlign: 'center',
                      fontSize: '0.82rem',
                      fontWeight: 900,
                      color: '#4A4A49',
                      border: 'none',
                      outline: 'none',
                      background: 'transparent',
                      padding: '0'
                    }}
                  />
                  <button
                    type="button"
                    onClick={() => {
                      const maxCap = (typeof window !== 'undefined' && window.innerWidth <= 768) ? 10 : 30;
                      handleGlobalMaxReadingsChange(prev => Math.min(maxCap, (Number(prev) || 1) + 1));
                    }}
                    disabled={Number(maxReadingsToShow) >= ((typeof window !== 'undefined' && window.innerWidth <= 768) ? 10 : 30)}
                    style={{ border: 'none', background: 'none', color: Number(maxReadingsToShow) >= ((typeof window !== 'undefined' && window.innerWidth <= 768) ? 10 : 30) ? '#cbd5e1' : '#262626', fontWeight: 900, cursor: Number(maxReadingsToShow) >= ((typeof window !== 'undefined' && window.innerWidth <= 768) ? 10 : 30) ? 'not-allowed' : 'pointer', padding: '1px 5px', fontSize: '0.78rem' }}
                  >
                    ▲
                  </button>
                </div>
              </div>

              {/* Conmutador de Modo de Gráfico */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '6px', background: '#f1f5f9', padding: '4px 8px', borderRadius: '10px' }}>
                <span className="dash-view-label-text" style={{ fontSize: '0.75rem', fontWeight: 700, color: '#64748b', margin: '0 2px 0 4px' }}>{language === 'en' ? 'View:' : 'Vista:'}</span>

                <button
                  type="button"
                  onClick={() => handleGlobalChartModeChange(chartMode === 'area' ? 'line' : 'area')}
                  className={`dash-btn-style ${chartMode === 'area' || chartMode === 'line' ? 'active' : ''}`}
                  style={{ padding: '5px 10px', borderRadius: '7px', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }}
                  title={
                    chartMode === 'area'
                      ? (language === 'en' ? "Shaded Line Chart (Click for Simple Line)" : "Línea con Sombreado (Clic para Línea Simple)")
                      : (language === 'en' ? "Simple Line Chart (Click for Shaded Area)" : "Línea Simple (Clic para Línea con Sombreado)")
                  }
                >
                  {chartMode === 'area' ? (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
                      <path d="M3 3v18h18" />
                      <path d="M7 15l4-5 4 3 5-7v9H7z" fill="currentColor" fillOpacity="0.3" />
                      <path d="M7 15l4-5 4 3 5-7" />
                    </svg>
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                      <path d="M3 3v18h18" />
                      <polyline points="6 15 11 9 15 13 21 6" />
                      <circle cx="6" cy="15" r="2" fill="currentColor" />
                      <circle cx="11" cy="9" r="2" fill="currentColor" />
                      <circle cx="15" cy="13" r="2" fill="currentColor" />
                      <circle cx="21" cy="6" r="2" fill="currentColor" />
                    </svg>
                  )}
                </button>
                <button type="button" onClick={() => handleGlobalChartModeChange('bar')} className={`dash-btn-style ${chartMode === 'bar' ? 'active' : ''}`} style={{ padding: '5px 10px', borderRadius: '7px', display: 'flex', alignItems: 'center', gap: '4px', cursor: 'pointer' }} title={language === 'en' ? "Bar Chart" : "Gráfico de Barras"}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16"><rect x="5" y="11" width="3" height="9" rx="1" fill="currentColor" fillOpacity="0.3" /><rect x="11" y="6" width="3" height="14" rx="1" fill="currentColor" fillOpacity="0.3" /><rect x="17" y="14" width="3" height="6" rx="1" fill="currentColor" fillOpacity="0.3" /><path d="M3 21h18" /></svg>
                </button>

                {/* Botón SVG para alternar mostrar/ocultar los valores de las lecturas (Solo SVG) */}
                <button
                  type="button"
                  onClick={handleGlobalShowDataLabelsToggle}
                  className={`dash-btn-style ${showDataLabels ? 'active' : ''}`}
                  style={{
                    padding: '5px 10px',
                    borderRadius: '7px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    backgroundColor: showDataLabels ? '#2563eb' : '#ffffff',
                    color: showDataLabels ? '#ffffff' : '#475569',
                    border: showDataLabels ? '1px solid #2563eb' : '1px solid #cbd5e1',
                    fontWeight: 700,
                    transition: 'all 0.2s ease'
                  }}
                  title={showDataLabels ? (language === 'en' ? 'Hide data values' : 'Ocultar valores de lecturas') : (language === 'en' ? 'Show data values above points' : 'Mostrar valores de lecturas sobre los puntos')}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
                    <path d="M4 9h16M4 15h16M10 3v18M14 3v18" />
                  </svg>
                </button>
              </div>

              {/* Botón Exportar Imagen del Gráfico Completo (Solo visible si hay lecturas) */}
              {hasAnyDataForMainChart && (
                <button
                  type="button"
                  className="dash-download-img-btn"
                  onClick={() => downloadChartImage('main-visual-container', 'grafico-iot-completo.png', setIsDownloadingImage)}
                  style={{
                    padding: '5px 12px',
                    borderRadius: '8px',
                    display: 'flex',
                    alignItems: 'center',
                    gap: '5px',
                    cursor: 'pointer',
                    backgroundColor: '#ffffff',
                    color: '#334155',
                    border: '1px solid #cbd5e1',
                    fontWeight: 700,
                    fontSize: '0.78rem',
                    boxShadow: '0 1px 2px rgba(0,0,0,0.04)',
                    transition: 'all 0.2s ease'
                  }}
                  title={language === 'en' ? 'Download main chart image' : 'Descargar imagen del gráfico principal'}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="15" height="15">
                    <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                    <polyline points="7 10 12 15 17 10" />
                    <line x1="12" y1="15" x2="12" y2="3" />
                  </svg>
                  <span>{language === 'en' ? 'Image' : 'Imagen'}</span>
                </button>
              )}

            </div>
          </div>

          {/* Área del Gráfico con Leyenda Recharts Incluida */}
          <div id="main-visual-container" style={{ width: '100%', maxWidth: '100%', minWidth: 0, height: (appliedSelections.length === 0 || visibleLiveData.length === 0 || !hasAnyDataForMainChart) ? 'auto' : (isIndividualMultiMode && appliedSelections.length > 1 ? 'auto' : '520px'), position: 'relative', overflow: 'hidden', padding: '10px', background: '#ffffff', borderRadius: '12px' }}>
            {isLoadingDateData && (
              <div
                role="status"
                aria-live="polite"
                style={{
                  position: 'absolute',
                  inset: 0,
                  zIndex: 20,
                  background: 'rgba(255, 255, 255, 0.88)',
                  backdropFilter: 'blur(2px)',
                  borderRadius: '12px',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '10px',
                  minHeight: '220px'
                }}
              >
                <style>{`@keyframes dash-dl-spin { 0% { transform: rotate(0deg); } 100% { transform: rotate(360deg); } }`}</style>
                <svg viewBox="0 0 50 50" width="42" height="42" fill="none" style={{ animation: 'dash-dl-spin 0.85s linear infinite' }}>
                  <circle cx="25" cy="25" r="20" stroke="#dbeafe" strokeWidth="5" />
                  <path d="M25 5 A20 20 0 0 1 45 25" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
                </svg>
                <span style={{ fontSize: '0.9rem', fontWeight: 700, color: '#0f2c59' }}>
                  {language === 'en' ? 'Loading readings...' : 'Cargando lecturas...'}
                </span>
              </div>
            )}
            {/* Encabezado completo visible EXCLUSIVAMENTE al descargar la imagen completa (Muestra información una sola vez arriba del todo con SVGs) */}
            <div className="export-only-header main-export-header" style={{ display: 'none', marginBottom: '1rem', padding: '12px 16px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #cbd5e1' }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px', paddingBottom: '6px', borderBottom: '1.5px dashed #cbd5e1' }}>
                <h3 style={{ margin: 0, fontSize: '1.1rem', color: '#0f2c59', fontWeight: 900, display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.2" width="18" height="18"><rect x="3" y="3" width="18" height="18" rx="2" /><path d="M7 16v-4M12 16V8M17 16v-6" /></svg>
                  <span>{language === 'en' ? 'IoT Telemetry Report' : 'Análisis e Indicadores IoT'}</span>
                </h3>
                <span style={{ fontSize: '0.85rem', fontWeight: 800, color: '#64748b', display: 'flex', alignItems: 'center', gap: '5px' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" width="15" height="15"><rect x="3" y="4" width="18" height="18" rx="2" /><line x1="16" y1="2" x2="16" y2="6" /><line x1="8" y1="2" x2="8" y2="6" /><line x1="3" y1="10" x2="21" y2="10" /></svg>
                  <span>{selectedDate} {selectedHour !== 'latest' && selectedHour !== 'all' ? `· ${selectedHour}:00` : ''}</span>
                </span>
              </div>
              <div style={{ display: 'flex', alignItems: 'center', gap: '18px', fontSize: '0.88rem', color: '#334155', fontWeight: 700, flexWrap: 'wrap' }}>
                {currentTelemetryNode?.nombre && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" width="15" height="15"><circle cx="12" cy="12" r="2" /><path d="M16.24 7.76a6 6 0 0 1 0 8.49M7.76 16.24a6 6 0 0 1 0-8.49" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 19.07a10 10 0 0 1 0-14.14" /></svg>
                    <span><strong>Nodo:</strong> {currentTelemetryNode.nombre}</span>
                  </span>
                )}
                {(currentTelemetryNode?.ubicacion_nombre || ubicaciones.find(u => String(u.id) === String(currentTelemetryNode?.ubicacion_id))?.nombre) && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2" width="15" height="15"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
                    <span><strong>Ubicación:</strong> {currentTelemetryNode?.ubicacion_nombre || ubicaciones.find(u => String(u.id) === String(currentTelemetryNode?.ubicacion_id))?.nombre}</span>
                  </span>
                )}
                {(currentTelemetryNode?.categoria || selectedTelemetryCategory) && (
                  <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                    <svg viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2" width="15" height="15"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" /></svg>
                    <span><strong>Categoría:</strong> {currentTelemetryNode?.categoria || selectedTelemetryCategory}</span>
                  </span>
                )}
              </div>
            </div>
            {appliedSelections.length === 0 ? (
              <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '220px', height: 'auto', background: '#f8fafc', borderRadius: '12px', border: '2px dashed #cbd5e1', color: '#64748b', gap: '12px', padding: '2rem', textAlign: 'center' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" width="48" height="48"><path d="M3 3v18h18" /><path d="M18.7 8l-5.1 5.2-2.8-2.7L7 14.3" strokeDasharray="3 3" /><circle cx="12" cy="12" r="9" stroke="#cbd5e1" strokeDasharray="2 2" /></svg>
                <div>
                  <h4 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#262626' }}>{language === 'en' ? 'No variables selected' : 'Sin variables seleccionadas'}</h4>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.85rem', color: '#64748b' }}>{language === 'en' ? 'Select a node and check one or more variables above to visualize.' : 'Selecciona un nodo y marca una o varias de sus variables arriba para visualizar.'}</p>
                </div>
              </div>
            ) : (visibleLiveData.length === 0 || !hasAnyDataForMainChart) ? (
              <div className="dash-empty-state-box" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', minHeight: '220px', height: 'auto', background: '#f8fafc', borderRadius: '12px', border: '1px dashed #cbd5e1', color: '#64748b', gap: '10px', padding: '1.75rem 1rem', textAlign: 'center' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" width="44" height="44">
                  <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
                  <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
                </svg>
                <div>
                  <h4 style={{ margin: 0, fontSize: '1rem', fontWeight: 800, color: '#262626' }}>
                    {language === 'en' ? 'No readings in this period' : 'No hay lecturas en este periodo'}
                  </h4>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                    {language === 'en' ? 'Try selecting another date or hour from the filter menu above.' : 'Prueba seleccionando otra fecha u hora desde el menú de filtros arriba.'}
                  </p>
                </div>
              </div>
            ) : isIndividualMultiMode && appliedSelections.length > 1 ? (
              /* RENDERING DE GRÁFICOS INDIVIDUALES PARA CADA VARIABLE SELECCIONADA CON CONTROLES PROPIOS */
              <div style={{ display: 'flex', flexDirection: 'column', gap: '1.5rem', width: '100%' }}>
                {showPagination && (
                  <div className="no-export" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '8px 16px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 2px 6px -2px rgba(0,0,0,0.05)', flexWrap: 'wrap', gap: '10px' }}>
                    <button
                      type="button"
                      onClick={handleStepPrev}
                      disabled={!canGoPrev}
                      title={language === 'en' ? 'Shift 1 reading back' : 'Desplazar 1 lectura atrás (1 a 1)'}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 16px', fontSize: '0.85rem', fontWeight: 700, borderRadius: '8px', border: '1px solid #cbd5e1',
                        background: canGoPrev ? '#10b981' : '#f1f5f9', color: canGoPrev ? '#ffffff' : '#94a3b8', cursor: canGoPrev ? 'pointer' : 'not-allowed',
                        boxShadow: canGoPrev ? '0 2px 5px rgba(16, 185, 129, 0.3)' : 'none', transition: 'all 0.15s ease'
                      }}
                    >
                      <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>◀</span>
                      <span className="dash-pag-btn-text">{language === 'en' ? 'Prev Reading' : 'Anterior Lectura'}</span>
                    </button>

                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                      <button
                        type="button"
                        onClick={handlePrevPage}
                        disabled={!canGoPrev}
                        style={{ padding: '5px 12px', fontSize: '0.8rem', fontWeight: 800, borderRadius: '6px', border: '1px solid #cbd5e1', background: canGoPrev ? '#ffffff' : '#f8fafc', color: canGoPrev ? '#0f172a' : '#94a3b8', cursor: canGoPrev ? 'pointer' : 'not-allowed' }}
                      >
                        <span style={{ fontSize: '1rem', lineHeight: 1 }}>⏮</span><span className="dash-pag-btn-text"> {language === 'en' ? `More Oldest (${maxReadingsToShow})` : `Más Antiguas (${maxReadingsToShow})`}</span>
                      </button>
                      <span className="dash-pag-counter-text">
                        {language === 'en' ? `Readings ${startIndex} - ${endIndex} of ${filteredLiveDataByHour.length}` : `Lecturas ${startIndex} - ${endIndex} de ${filteredLiveDataByHour.length}`}
                      </span>
                      <button
                        type="button"
                        onClick={handleNextPage}
                        disabled={!canGoNext}
                        style={{ padding: '5px 12px', fontSize: '0.8rem', fontWeight: 800, borderRadius: '6px', border: '1px solid #cbd5e1', background: canGoNext ? '#ffffff' : '#f8fafc', color: canGoNext ? '#0f172a' : '#94a3b8', cursor: canGoNext ? 'pointer' : 'not-allowed' }}
                      >
                        <span className="dash-pag-btn-text">{language === 'en' ? `More Newest (${maxReadingsToShow})` : `Más Recientes (${maxReadingsToShow})`} </span><span style={{ fontSize: '1rem', lineHeight: 1 }}>⏭</span>
                      </button>
                    </div>

                    <button
                      type="button"
                      onClick={handleStepNext}
                      disabled={!canGoNext}
                      title={language === 'en' ? 'Shift 1 reading forward' : 'Desplazar 1 lectura adelante (1 a 1)'}
                      style={{
                        display: 'flex', alignItems: 'center', gap: '8px', padding: '6px 16px', fontSize: '0.85rem', fontWeight: 700, borderRadius: '8px', border: '1px solid #cbd5e1',
                        background: canGoNext ? '#10b981' : '#f1f5f9', color: canGoNext ? '#ffffff' : '#94a3b8', cursor: canGoNext ? 'pointer' : 'not-allowed',
                        boxShadow: canGoNext ? '0 2px 5px rgba(16, 185, 129, 0.3)' : 'none', transition: 'all 0.15s ease'
                      }}
                    >
                      <span className="dash-pag-btn-text">{language === 'en' ? 'Next Reading' : 'Siguiente Lectura'}</span>
                      <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>▶</span>
                    </button>
                  </div>
                )}
                {appliedSelections.map((sel, idx) => {
                  const palette = ['#10b981', '#3b82f6', '#f97316', '#8b5cf6', '#ec4899', '#06b6d4', '#eab308', '#6366f1'];
                  const origIdx = filteredLecturas.findIndex(l => l.unique_key === sel.unique_key || (l.data_type === sel.clave_mqtt && getSensorName(l) === sel.sensor));
                  const color = origIdx >= 0 ? palette[origIdx % palette.length] : palette[idx % palette.length];
                  const dataKey = `${sel.serial_number}_${sel.clave_mqtt}`;
                  const localSettings = individualChartSettings[dataKey] || {};
                  const localChartMode = localSettings.chartMode || chartMode;
                  const localMaxReadings = localSettings.maxReadings !== undefined ? localSettings.maxReadings : maxReadingsToShow;
                  const localShowDataLabels = localSettings.showDataLabels !== undefined ? localSettings.showDataLabels : showDataLabels;
                  const localLiveData = getIndividualVisibleData(sel, localMaxReadings);
                  const hasDataForThisCard = hasDataForSelection(sel, localLiveData);
                  const localFontSize = `${getDynamicFontSize(localLiveData.length || localMaxReadings)}px`;
                  const chartDomId = `individual-chart-card-${dataKey}`;


                  const nodeLocation = currentTelemetryNode?.ubicacion_nombre || ubicaciones.find(u => String(u.id) === String(currentTelemetryNode?.ubicacion_id))?.nombre || '';
                  const nodeCategory = currentTelemetryNode?.categoria || selectedTelemetryCategory || '';

                  return (
                    <div id={chartDomId} key={sel.unique_key || `${sel.clave_mqtt}_${idx}`} style={{ background: '#ffffff', border: `1.5px solid ${color}40`, borderRadius: '12px', padding: '1rem 1.2rem', boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
                      {/* Encabezado completo visible EXCLUSIVAMENTE al descargar la imagen de este gráfico individual con SVGs */}
                      <div className="export-only-header individual-export-header" style={{ display: 'none', marginBottom: '1rem', padding: '12px 16px', background: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0' }}>
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px', paddingBottom: '6px', borderBottom: '1.5px dashed #cbd5e1' }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                            <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: color, display: 'inline-block' }} />
                            <strong style={{ fontSize: '1.05rem', color: '#0f2c59', fontWeight: 900 }}>{sel.nombre_var} ({sel.unidad || 's/u'})</strong>
                          </div>
                          <span style={{ fontSize: '0.82rem', fontWeight: 700, color: '#475569', display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2" width="14" height="14">
                              <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                              <line x1="16" y1="2" x2="16" y2="6" />
                              <line x1="8" y1="2" x2="8" y2="6" />
                              <line x1="3" y1="10" x2="21" y2="10" />
                            </svg>
                            <span>{selectedDate}</span>
                          </span>
                        </div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: '16px', fontSize: '0.85rem', color: '#334155', fontWeight: 700, flexWrap: 'wrap' }}>
                          {currentTelemetryNode?.nombre && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                              <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" width="14" height="14"><circle cx="12" cy="12" r="2" /><path d="M16.24 7.76a6 6 0 0 1 0 8.49M7.76 16.24a6 6 0 0 1 0-8.49" /><path d="M19.07 4.93a10 10 0 0 1 0 14.14M4.93 19.07a10 10 0 0 1 0-14.14" /></svg>
                              <span><strong>Nodo:</strong> {currentTelemetryNode.nombre}</span>
                            </span>
                          )}
                          {nodeLocation && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                              <svg viewBox="0 0 24 24" fill="none" stroke="#ea580c" strokeWidth="2" width="14" height="14"><path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" /><circle cx="12" cy="10" r="3" /></svg>
                              <span><strong>Ubicación:</strong> {nodeLocation}</span>
                            </span>
                          )}
                          {nodeCategory && (
                            <span style={{ display: 'inline-flex', alignItems: 'center', gap: '5px' }}>
                              <svg viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2" width="14" height="14"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z" /><line x1="7" y1="7" x2="7.01" y2="7" /></svg>
                              <span><strong>Categoría:</strong> {nodeCategory}</span>
                            </span>
                          )}
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '0.75rem', paddingBottom: '0.5rem', borderBottom: '1px solid #f1f5f9', flexWrap: 'wrap', gap: '8px' }}>
                        {/* Lado Izquierdo: Nombre de la Variable y Sensor al lado (Figura 2) */}
                        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                          <span style={{ width: '12px', height: '12px', borderRadius: '50%', backgroundColor: color, display: 'inline-block', flexShrink: 0 }} />
                          <strong style={{ fontSize: '0.95rem', color: '#262626' }}>{sel.nombre_var}</strong>
                          <UnitSwitcherBadge
                            metricItem={sel}
                            selectedUnitMap={selectedUnitMap}
                            setSelectedUnitMap={setSelectedUnitMap}
                            presets={metricasPresets}
                            isEn={language === 'en'}
                            withParentheses={true}
                          />
                          {sel.sensor && (
                            <span style={{ fontSize: '0.74rem', fontWeight: 700, color: '#2563eb', background: '#eff6ff', border: '1px solid #bfdbfe', padding: '2px 8px', borderRadius: '6px', whiteSpace: 'nowrap', display: 'inline-flex', alignItems: 'center', gap: '4px' }}>
                              <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2" width="12" height="12"><circle cx="12" cy="12" r="3" /><path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z" /></svg>
                              <span>Sensor: {sel.sensor}</span>
                            </span>
                          )}
                        </div>

                        {/* Lado Derecho: Barra de Controles Locales (Oculta en la descarga de imagen) */}
                        <div className="no-export" style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto', flexWrap: 'wrap' }}>
                          {/* Conmutador de Vista Local */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: '4px', background: '#f1f5f9', padding: '3px 6px', borderRadius: '8px' }}>
                            <button
                              type="button"
                              onClick={() => setIndividualChartMode(dataKey, localChartMode === 'area' ? 'line' : 'area')}
                              className={`dash-btn-style ${localChartMode === 'area' || localChartMode === 'line' ? 'active' : ''}`}
                              style={{ padding: '4px 8px', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '3px', cursor: 'pointer', fontSize: '0.75rem' }}
                              title={localChartMode === 'area' ? 'Línea con Sombreado' : 'Línea Simple'}
                            >
                              {localChartMode === 'area' ? (
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="14" height="14">
                                  <path d="M3 3v18h18" />
                                  <path d="M7 15l4-5 4 3 5-7v9H7z" fill="currentColor" fillOpacity="0.3" />
                                  <path d="M7 15l4-5 4 3 5-7" />
                                </svg>
                              ) : (
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                                  <path d="M3 3v18h18" />
                                  <polyline points="6 15 11 9 15 13 21 6" />
                                  <circle cx="6" cy="15" r="2" fill="currentColor" />
                                  <circle cx="11" cy="9" r="2" fill="currentColor" />
                                  <circle cx="15" cy="13" r="2" fill="currentColor" />
                                  <circle cx="21" cy="6" r="2" fill="currentColor" />
                                </svg>
                              )}
                            </button>
                            <button
                              type="button"
                              onClick={() => setIndividualChartMode(dataKey, 'bar')}
                              className={`dash-btn-style ${localChartMode === 'bar' ? 'active' : ''}`}
                              style={{ padding: '4px 8px', borderRadius: '6px', display: 'flex', alignItems: 'center', gap: '3px', cursor: 'pointer', fontSize: '0.75rem' }}
                              title="Gráfico de Barras"
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="14" height="14">
                                <rect x="5" y="11" width="3" height="9" rx="1" fill="currentColor" fillOpacity="0.3" />
                                <rect x="11" y="6" width="3" height="14" rx="1" fill="currentColor" fillOpacity="0.3" />
                                <rect x="17" y="14" width="3" height="6" rx="1" fill="currentColor" fillOpacity="0.3" />
                                <path d="M3 21h18" />
                              </svg>
                            </button>
                          </div>

                          {/* Conmutador de Mostrar/Ocultar Valores Local */}
                          <button
                            type="button"
                            onClick={() => setIndividualShowDataLabels(dataKey, !localShowDataLabels)}
                            className={`dash-btn-style ${localShowDataLabels ? 'active' : ''}`}
                            style={{
                              padding: '4px 8px',
                              borderRadius: '6px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              cursor: 'pointer',
                              backgroundColor: localShowDataLabels ? '#2563eb' : '#ffffff',
                              color: localShowDataLabels ? '#ffffff' : '#475569',
                              border: localShowDataLabels ? '1px solid #2563eb' : '1px solid #cbd5e1',
                              fontWeight: 700
                            }}
                            title={localShowDataLabels ? (language === 'en' ? 'Hide data values' : 'Ocultar valores de lecturas') : (language === 'en' ? 'Show data values' : 'Mostrar valores de lecturas')}
                          >
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="14" height="14">
                              <path d="M4 9h16M4 15h16M10 3v18M14 3v18" />
                            </svg>
                          </button>

                          {/* Botón Descargar Imagen del Gráfico Individual (Solo si hay lecturas) */}
                          {hasDataForThisCard && (
                            <button
                              type="button"
                              className="dash-download-img-btn"
                              onClick={() => downloadChartImage(chartDomId, `grafico-${sel.nombre_var.toLowerCase().replace(/\s+/g, '-')}.png`, setIsDownloadingImage)}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '4px',
                                padding: '4px 8px',
                                borderRadius: '7px',
                                backgroundColor: '#ffffff',
                                border: '1px solid #cbd5e1',
                                color: '#334155',
                                fontSize: '0.75rem',
                                fontWeight: 700,
                                cursor: 'pointer',
                                transition: 'all 0.2s ease',
                                boxShadow: '0 1px 2px rgba(0,0,0,0.04)'
                              }}
                              title={language === 'en' ? 'Download chart image' : 'Descargar imagen del gráfico'}
                            >
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="14" height="14">
                                <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                                <polyline points="7 10 12 15 17 10" />
                                <line x1="12" y1="15" x2="12" y2="3" />
                              </svg>
                              <span>{language === 'en' ? 'Image' : 'Imagen'}</span>
                            </button>
                          )}
                        </div>
                      </div>

                      <div style={{ width: '100%', height: '320px' }}>
                        {!hasDataForThisCard ? (
                          <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', height: '100%', background: '#f8fafc', borderRadius: '10px', border: '1.5px dashed #cbd5e1', color: '#64748b', gap: '8px', textAlign: 'center' }}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" width="36" height="36">
                              <polyline points="22 12 16 12 14 15 10 15 8 12 2 12" />
                              <path d="M5.45 5.11L2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z" />
                            </svg>
                            <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#262626' }}>
                              {language === 'en' ? 'No readings in this period for this metric' : 'Sin lecturas registradas para esta métrica'}
                            </h4>
                            <p style={{ margin: 0, fontSize: '0.8rem', color: '#64748b' }}>
                              {language === 'en' ? 'Try selecting another date or time from the filters.' : 'Prueba seleccionando otra fecha u hora desde los filtros.'}
                            </p>
                          </div>
                        ) : (
                          <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                            {(() => {
                              const localPadded = getPaddedChartData(localLiveData);
                              const localLen = localPadded.length;
                              const localRealTicks = localLiveData ? localLiveData.map(d => d.time).filter(t => t && !t.startsWith('__')) : [];
                              return localChartMode === 'area' ? (
                                <AreaChart data={localPadded} margin={{ top: 35, right: 10, left: 12, bottom: 10 }}>
                                  <CartesianGrid vertical={false} horizontal={false} />
                                  <XAxis dataKey="time" ticks={localRealTicks} interval={0} height={55} padding={{ left: 0, right: 0 }} tick={(props) => renderCustomXAxisTick({ ...props, totalTicks: localRealTicks.length })} axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} />
                                  <YAxis orientation="left" axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} width={65} domain={[(min) => (min < 0 ? Math.floor(min * 1.15) : 0), (max) => (max > 0 ? Math.ceil(max * 1.15) : 4)]} tick={renderCustomYAxisTick(getActiveUnit(sel) ? `${sel.nombre_var} (${getActiveUnit(sel)})` : sel.nombre_var, '#475569')} />
                                  <Tooltip content={renderCustomTooltip} cursor={{ stroke: '#2563eb', strokeWidth: 1.5, strokeDasharray: '4 4' }} />
                                  <Area
                                    connectNulls={true}
                                    unit={getActiveUnit(sel)}
                                    type="monotone"
                                    name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                                    dataKey={dataKey}
                                    stroke={color}
                                    fillOpacity={0.2}
                                    fill={color}
                                    strokeWidth={2.5}
                                    dot={(props) => renderCustomDot({ ...props, stroke: color, color, dataLength: localLen })}
                                    activeDot={(props) => renderCustomActiveDot({ ...props, stroke: color, color, dataLength: localLen })}
                                    isAnimationActive={false}
                                  >
                                    {localShowDataLabels && <LabelList dataKey={dataKey} content={(props) => renderCustomLabel({ ...props, dataLength: localLen, isBarChart: false })} style={{ fontSize: localFontSize, fontWeight: 800, fill: color }} />}
                                  </Area>
                                </AreaChart>
                              ) : localChartMode === 'bar' ? (
                                <BarChart data={localLiveData} margin={{ top: 35, right: 10, left: 12, bottom: 10 }}>
                                  <CartesianGrid vertical={false} horizontal={false} />
                                  <XAxis dataKey="time" ticks={localRealTicks} interval={0} height={55} padding={{ left: 0, right: 0 }} tick={(props) => renderCustomXAxisTick({ ...props, totalTicks: localRealTicks.length })} axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} />
                                  <YAxis orientation="left" axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} width={65} domain={[(min) => (min < 0 ? Math.floor(min * 1.15) : 0), (max) => (max > 0 ? Math.ceil(max * 1.15) : 4)]} tick={renderCustomYAxisTick(sel, '#475569')} />
                                  <Tooltip content={renderCustomTooltip} cursor={{ fill: 'rgba(37, 99, 235, 0.05)' }} />
                                  <Bar
                                    name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                                    unit={getActiveUnit(sel)}
                                    dataKey={dataKey}
                                    fill={color}
                                    radius={[4, 4, 0, 0]}
                                    activeBar={{ stroke: '#262626', strokeWidth: 2, fillOpacity: 0.95 }}
                                    isAnimationActive={false}
                                  >
                                    {localShowDataLabels && <LabelList dataKey={dataKey} content={(props) => renderCustomLabel({ ...props, dataLength: localLiveData.length, isBarChart: true })} style={{ fontSize: localFontSize, fontWeight: 800, fill: color }} />}
                                  </Bar>
                                </BarChart>
                              ) : (
                                <LineChart data={localPadded} margin={{ top: 35, right: 10, left: 12, bottom: 10 }}>
                                  <CartesianGrid strokeDasharray="3 3" vertical={true} horizontal={true} stroke="#94a3b8" strokeOpacity={0.55} />
                                  <XAxis dataKey="time" ticks={localRealTicks} interval={0} height={55} padding={{ left: 0, right: 0 }} tick={(props) => renderCustomXAxisTick({ ...props, totalTicks: localRealTicks.length })} axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} />
                                  <YAxis orientation="left" axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} width={65} domain={[(min) => (min < 0 ? Math.floor(min * 1.15) : 0), (max) => (max > 0 ? Math.ceil(max * 1.15) : 4)]} tick={renderCustomYAxisTick(sel, '#475569')} />
                                  <Tooltip content={renderCustomTooltip} cursor={{ stroke: '#2563eb', strokeWidth: 1.5, strokeDasharray: '4 4' }} />
                                  <Line
                                    connectNulls={true}
                                    unit={getActiveUnit(sel)}
                                    type="monotone"
                                    name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                                    dataKey={dataKey}
                                    stroke={color}
                                    strokeWidth={2.5}
                                    dot={(props) => renderCustomDot({ ...props, stroke: color, color, dataLength: localLen })}
                                    activeDot={(props) => renderCustomActiveDot({ ...props, stroke: color, color, dataLength: localLen })}
                                    isAnimationActive={false}
                                  >
                                    {localShowDataLabels && <LabelList dataKey={dataKey} content={(props) => renderCustomLabel({ ...props, dataLength: localLen, isBarChart: false })} style={{ fontSize: localFontSize, fontWeight: 800, fill: color }} />}
                                  </Line>
                                </LineChart>
                              );
                            })()}
                          </ResponsiveContainer>
                        )}
                      </div>

                    </div>
                  );
                })}
              </div>
            ) : (
              <ResponsiveContainer width="100%" height="100%" minWidth={0}>
                {(() => {
                  const palette = ['#10b981', '#3b82f6', '#f97316', '#8b5cf6', '#ec4899', '#06b6d4', '#eab308', '#6366f1'];
                  const mainFontSize = `${getDynamicFontSize(visibleLiveData.length || maxReadingsToShow)}px`;
                  const primarySel = appliedSelections[0];
                  const rightSel = appliedSelections.find(s => getAxisForSelection(s) === 'right');
                  const visLen = paddedVisibleLiveData.length;
                  const mainRealTicks = visibleLiveData ? visibleLiveData.map(d => d.time).filter(t => t && !t.startsWith('__')) : [];

                  return chartMode === 'area' ? (
                    <AreaChart data={paddedVisibleLiveData} margin={{ top: 35, right: hasRightAxisVariables ? 15 : 10, left: 12, bottom: 15 }}>
                      <CartesianGrid vertical={false} horizontal={false} />
                      <XAxis dataKey="time" ticks={mainRealTicks} interval={0} height={55} padding={{ left: 0, right: 0 }} tick={(props) => renderCustomXAxisTick({ ...props, totalTicks: mainRealTicks.length })} axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} />
                      <YAxis yAxisId="left" orientation="left" axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} width={65} domain={[(min) => (min < 0 ? Math.floor(min * 1.15) : 0), (max) => (max > 0 ? Math.ceil(max * 1.15) : 4)]} tick={renderCustomYAxisTick(primarySel, '#475569')} />
                      {hasRightAxisVariables && <YAxis yAxisId="right" orientation="right" axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} width={60} domain={[(min) => (min < 0 ? Math.floor(min * 1.15) : 0), (max) => (max > 0 ? Math.ceil(max * 1.15) : 4)]} tick={renderCustomYAxisTick(rightSel, '#f97316')} />}
                      <Tooltip content={renderCustomTooltip} cursor={{ stroke: '#2563eb', strokeWidth: 1.5, strokeDasharray: '4 4' }} />
                      <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '0.85rem', fontWeight: 700, paddingTop: '12px' }} formatter={(val) => <span title={`sensor: ${val}`} style={{ cursor: 'pointer' }}>{val}</span>} />
                      {appliedSelections.map((sel, idx) => {
                        const origIdx = filteredLecturas.findIndex(l => l.unique_key === sel.unique_key || (l.data_type === sel.clave_mqtt && getSensorName(l) === sel.sensor));
                        const color = origIdx >= 0 ? palette[origIdx % palette.length] : palette[idx % palette.length];
                        const axisId = getAxisForSelection(sel);
                        const selDataKey = `${sel.serial_number}_${sel.clave_mqtt}`;
                        return (
                          <Area
                            key={sel.unique_key || `${sel.clave_mqtt}_${idx}`}
                            yAxisId={axisId}
                            unit={getActiveUnit(sel)}
                            connectNulls={true}
                            type="monotone"
                            name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                            dataKey={selDataKey}
                            stroke={color}
                            fillOpacity={0.2}
                            fill={color}
                            strokeWidth={2.5}
                            dot={(props) => {
                              if (hasRightAxisVariables && ((axisId === 'left' && props.index === 0) || (axisId === 'right' && props.index === visLen - 1)) && props.cx != null && props.cy != null) {
                                return <circle key={`edge-dot-${axisId}-${props.index}`} cx={props.cx} cy={props.cy} r={5.5} fill={color} stroke="#ffffff" strokeWidth={1.5} />;
                              }
                              return renderCustomDot({ ...props, stroke: color, color, dataLength: visLen });
                            }}
                            activeDot={(props) => renderCustomActiveDot({ ...props, stroke: color, color, dataLength: visLen })}
                            isAnimationActive={false}
                          >
                            {showDataLabels && <LabelList dataKey={selDataKey} content={(props) => renderCustomLabel({ ...props, dataLength: visLen, isBarChart: false })} style={{ fontSize: mainFontSize, fontWeight: 800, fill: color }} />}
                          </Area>
                        );
                      })}
                    </AreaChart>
                  ) : chartMode === 'bar' ? (
                    <BarChart data={visibleLiveData} margin={{ top: 35, right: hasRightAxisVariables ? 15 : 10, left: 12, bottom: 15 }}>
                      <CartesianGrid vertical={false} horizontal={false} />
                      <XAxis dataKey="time" ticks={mainRealTicks} interval={0} height={55} padding={{ left: 0, right: 0 }} tick={(props) => renderCustomXAxisTick({ ...props, totalTicks: mainRealTicks.length })} axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} />
                      <YAxis yAxisId="left" orientation="left" axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} width={65} domain={[(min) => (min < 0 ? Math.floor(min * 1.15) : 0), (max) => (max > 0 ? Math.ceil(max * 1.15) : 4)]} tick={renderCustomYAxisTick(primarySel, '#475569')} />
                      {hasRightAxisVariables && <YAxis yAxisId="right" orientation="right" axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} width={60} domain={[(min) => (min < 0 ? Math.floor(min * 1.15) : 0), (max) => (max > 0 ? Math.ceil(max * 1.15) : 4)]} tick={renderCustomYAxisTick(rightSel, '#f97316')} />}
                      <Tooltip content={renderCustomTooltip} cursor={{ fill: 'rgba(37, 99, 235, 0.05)' }} />
                      <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '0.85rem', fontWeight: 700, paddingTop: '12px' }} formatter={(val) => <span title={`sensor: ${val}`} style={{ cursor: 'pointer' }}>{val}</span>} />
                      {appliedSelections.map((sel, idx) => {
                        const origIdx = filteredLecturas.findIndex(l => l.unique_key === sel.unique_key || (l.data_type === sel.clave_mqtt && getSensorName(l) === sel.sensor));
                        const color = origIdx >= 0 ? palette[origIdx % palette.length] : palette[idx % palette.length];
                        const axisId = getAxisForSelection(sel);
                        const selDataKey = `${sel.serial_number}_${sel.clave_mqtt}`;
                        return (
                          <Bar
                            key={sel.unique_key || `${sel.clave_mqtt}_${idx}`}
                            yAxisId={axisId}
                            unit={getActiveUnit(sel)}
                            name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                            dataKey={selDataKey}
                            fill={color}
                            radius={[4, 4, 0, 0]}
                            activeBar={{ stroke: '#262626', strokeWidth: 2, fillOpacity: 0.95 }}
                            isAnimationActive={false}
                          >
                            {showDataLabels && <LabelList dataKey={selDataKey} content={(props) => renderCustomLabel({ ...props, dataLength: visibleLiveData.length, isBarChart: true })} style={{ fontSize: mainFontSize, fontWeight: 800, fill: color }} />}
                          </Bar>
                        );
                      })}
                    </BarChart>
                  ) : (
                    <LineChart data={paddedVisibleLiveData} margin={{ top: 35, right: hasRightAxisVariables ? 15 : 10, left: 12, bottom: 15 }}>
                      <CartesianGrid yAxisId="left" strokeDasharray="3 3" vertical={true} horizontal={true} stroke="#94a3b8" strokeOpacity={0.55} />
                      <XAxis dataKey="time" ticks={mainRealTicks} interval={0} height={55} padding={{ left: 0, right: 0 }} tick={(props) => renderCustomXAxisTick({ ...props, totalTicks: mainRealTicks.length })} axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} />
                      <YAxis yAxisId="left" orientation="left" axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} width={65} domain={[(min) => (min < 0 ? Math.floor(min * 1.15) : 0), (max) => (max > 0 ? Math.ceil(max * 1.15) : 4)]} tick={renderCustomYAxisTick(primarySel, '#475569')} />
                      {hasRightAxisVariables && <YAxis yAxisId="right" orientation="right" axisLine={{ stroke: '#64748b', strokeWidth: 1.8 }} tickLine={{ stroke: '#64748b', strokeWidth: 1.5 }} width={60} domain={[(min) => (min < 0 ? Math.floor(min * 1.15) : 0), (max) => (max > 0 ? Math.ceil(max * 1.15) : 4)]} tick={renderCustomYAxisTick(rightSel, '#f97316')} />}
                      <Tooltip content={renderCustomTooltip} cursor={{ stroke: '#2563eb', strokeWidth: 1.5, strokeDasharray: '4 4' }} />
                      <Legend verticalAlign="bottom" height={36} wrapperStyle={{ fontSize: '0.85rem', fontWeight: 700, paddingTop: '12px' }} formatter={(val) => <span title={`sensor: ${val}`} style={{ cursor: 'pointer' }}>{val}</span>} />
                      {appliedSelections.map((sel, idx) => {
                        const origIdx = filteredLecturas.findIndex(l => l.unique_key === sel.unique_key || (l.data_type === sel.clave_mqtt && getSensorName(l) === sel.sensor));
                        const color = origIdx >= 0 ? palette[origIdx % palette.length] : palette[idx % palette.length];
                        const axisId = getAxisForSelection(sel);
                        const selDataKey = `${sel.serial_number}_${sel.clave_mqtt}`;
                        return (
                          <Line
                            key={sel.unique_key || `${sel.clave_mqtt}_${idx}`}
                            yAxisId={axisId}
                            unit={getActiveUnit(sel)}
                            connectNulls={true}
                            type="monotone"
                            name={sel.sensor ? `${sel.nombre_var} (${sel.sensor})` : sel.nombre_var}
                            dataKey={selDataKey}
                            stroke={color}
                            strokeWidth={2.5}
                            dot={(props) => {
                              if (hasRightAxisVariables && ((axisId === 'left' && props.index === 0) || (axisId === 'right' && props.index === visLen - 1)) && props.cx != null && props.cy != null) {
                                return <circle key={`edge-dot-${axisId}-${props.index}`} cx={props.cx} cy={props.cy} r={5.5} fill={color} stroke="#ffffff" strokeWidth={1.5} />;
                              }
                              return renderCustomDot({ ...props, stroke: color, color, dataLength: visLen });
                            }}
                            activeDot={(props) => renderCustomActiveDot({ ...props, stroke: color, color, dataLength: visLen })}
                          >
                            {showDataLabels && <LabelList dataKey={selDataKey} content={(props) => renderCustomLabel({ ...props, dataLength: visLen, isBarChart: false })} style={{ fontSize: mainFontSize, fontWeight: 800, fill: color }} />}
                          </Line>
                        );
                      })}
                    </LineChart>
                  );
                })()}
              </ResponsiveContainer>
            )}
          </div>

          {showPagination && (
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: '10px', padding: '8px 16px', background: '#ffffff', borderRadius: '10px', border: '1px solid #cbd5e1', boxShadow: '0 2px 6px -2px rgba(0,0,0,0.05)', flexWrap: 'wrap', gap: '10px' }}>
              {/* Botón Anterior Lectura (Desplaza 1 en 1) */}
              <button
                type="button"
                onClick={handleStepPrev}
                disabled={!canGoPrev}
                title={language === 'en' ? 'Shift 1 reading back' : 'Desplazar 1 lectura atrás (1 a 1)'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '6px 16px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: canGoPrev ? '#10b981' : '#f1f5f9',
                  color: canGoPrev ? '#ffffff' : '#94a3b8',
                  cursor: canGoPrev ? 'pointer' : 'not-allowed',
                  boxShadow: canGoPrev ? '0 2px 5px rgba(16, 185, 129, 0.3)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>◀</span>
                <span className="dash-pag-btn-text">{language === 'en' ? 'Prev Reading' : 'Anterior Lectura'}</span>
              </button>

              {/* Centro: Más Antiguas (N en N), Contador, Más Recientes (N en N) */}
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px', fontSize: '0.85rem', fontWeight: 800, color: '#334155' }}>
                <button
                  type="button"
                  onClick={handlePrevPage}
                  disabled={!canGoPrev}
                  title={language === 'en' ? `Shift ${maxReadingsToShow} readings back` : `Desplazar ${maxReadingsToShow} lecturas atrás`}
                  style={{ padding: '5px 12px', fontSize: '0.8rem', fontWeight: 800, borderRadius: '6px', border: '1px solid #cbd5e1', background: canGoPrev ? '#ffffff' : '#f8fafc', color: canGoPrev ? '#0f172a' : '#94a3b8', cursor: canGoPrev ? 'pointer' : 'not-allowed', transition: 'all 0.15s ease' }}
                >
                  <span style={{ fontSize: '1rem', lineHeight: 1 }}>⏮</span><span className="dash-pag-btn-text"> {language === 'en' ? `More Oldest (${maxReadingsToShow})` : `Más Antiguas (${maxReadingsToShow})`}</span>
                </button>

                <span className="dash-pag-counter-text">
                  {language === 'en' ? `Readings ${startIndex} - ${endIndex} of ${filteredLiveDataByHour.length}` : `Lecturas ${startIndex} - ${endIndex} de ${filteredLiveDataByHour.length}`}
                </span>

                <button
                  type="button"
                  onClick={handleNextPage}
                  disabled={!canGoNext}
                  title={language === 'en' ? `Shift ${maxReadingsToShow} readings forward` : `Desplazar ${maxReadingsToShow} lecturas adelante`}
                  style={{ padding: '5px 12px', fontSize: '0.8rem', fontWeight: 800, borderRadius: '6px', border: '1px solid #cbd5e1', background: canGoNext ? '#ffffff' : '#f8fafc', color: canGoNext ? '#0f172a' : '#94a3b8', cursor: canGoNext ? 'pointer' : 'not-allowed', transition: 'all 0.15s ease' }}
                >
                  <span className="dash-pag-btn-text">{language === 'en' ? `More Newest (${maxReadingsToShow})` : `Más Recientes (${maxReadingsToShow})`} </span><span style={{ fontSize: '1rem', lineHeight: 1 }}>⏭</span>
                </button>
              </div>

              {/* Botón Siguiente Lectura (Desplaza 1 en 1) */}
              <button
                type="button"
                onClick={handleStepNext}
                disabled={!canGoNext}
                title={language === 'en' ? 'Shift 1 reading forward' : 'Desplazar 1 lectura adelante (1 a 1)'}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '6px 16px',
                  fontSize: '0.85rem',
                  fontWeight: 700,
                  borderRadius: '8px',
                  border: '1px solid #cbd5e1',
                  background: canGoNext ? '#10b981' : '#f1f5f9',
                  color: canGoNext ? '#ffffff' : '#94a3b8',
                  cursor: canGoNext ? 'pointer' : 'not-allowed',
                  boxShadow: canGoNext ? '0 2px 5px rgba(16, 185, 129, 0.3)' : 'none',
                  transition: 'all 0.15s ease'
                }}
              >
                <span className="dash-pag-btn-text">{language === 'en' ? 'Next Reading' : 'Siguiente Lectura'}</span>
                <span style={{ fontSize: '1.1rem', lineHeight: 1 }}>▶</span>
              </button>
            </div>
          )}
        </div>

      </div>

      {/* TOAST NOTIFICATIONS & CSS */}
      <style>{`
        @keyframes shake-blink {
          0% { transform: translateX(0); background-color: #ef4444; }
          25% { transform: translateX(-4px); background-color: #ef4444; }
          50% { transform: translateX(4px); background-color: #ef4444; }
          75% { transform: translateX(-4px); background-color: #ef4444; }
          100% { transform: translateX(0); background-color: #10b981; }
        }
        .add-btn-custom {
          background: #10b981; border: none; padding: 0.4rem 1.2rem; border-radius: 50px; color: #fff; font-weight: 600; cursor: pointer; transition: all 0.2s; display: flex; align-items: center; gap: 0.3rem; box-shadow: 0 2px 4px rgba(16, 185, 129, 0.2);
        }
        .add-btn-custom:hover:not(.btn-shake) {
          background: #059669; transform: translateY(-1px);
        }
        .btn-shake {
          animation: shake-blink 0.4s ease-in-out;
          background-color: #ef4444 !important;
        }
        .toast-container {
          position: fixed;
          bottom: 20px;
          right: 20px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          z-index: 9999;
        }
        .toast-item {
          background-color: #1e293b;
          color: white;
          padding: 12px 16px;
          border-radius: 8px;
          box-shadow: 0 10px 15px -3px rgba(0,0,0,0.1), 0 4px 6px -2px rgba(0,0,0,0.05);
          display: flex;
          align-items: center;
          gap: 12px;
          font-size: 0.9rem;
          font-weight: 500;
          border-left: 4px solid #ef4444;
          animation: slide-in-toast 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275) forwards;
        }
        @keyframes slide-in-toast {
          0% { transform: translateX(120%); opacity: 0; }
          100% { transform: translateX(0); opacity: 1; }
        }
        .toast-close {
          background: none;
          border: none;
          color: rgba(255,255,255,0.5);
          cursor: pointer;
          font-size: 1.2rem;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0;
          transition: color 0.2s;
          margin-left: 10px;
        }
        .toast-close:hover {
          color: white;
        }
      `}</style>
      <div className="toast-container">
        {toasts.map(toast => (
          <div key={toast.id} className="toast-item">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="8" x2="12" y2="12"></line><line x1="12" y1="16" x2="12.01" y2="16"></line></svg>
            <span>{toast.msg}</span>
            <button className="toast-close" onClick={() => setToasts(prev => prev.filter(t => t.id !== toast.id))}>×</button>
          </div>
        ))}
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
                <span>{language === 'en' ? 'Filter by Sensor' : 'FILTRAR POR SENSOR'}</span>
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
                    <span>{language === 'en' ? 'All Sensors' : 'Todos'}</span>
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
            title={language === 'en' ? "Select Node Sensor" : "Seleccionar Sensor del Nodo"}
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

      {/* Modal de Exportación CSV (Individual por métrica/variable) */}
      <ModalExportarCSV
        show={showExportModal}
        onClose={() => setShowExportModal(false)}
        nodo={currentTelemetryNode}
        activeVariables={checkedVarKeys.reduce((acc, key) => ({ ...acc, [key]: true }), {})}
        isHistorico={false}
        selectedUnitMap={selectedUnitMap}
      />

    </div>
  );
}
