import { API_BASE_URL, fetchWithAuth } from '../../config/api';
import { echo } from '../../config/echo';
import React, { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import AdminLoader from '../../components/admin/AdminLoader';
import { useSearchParams, useNavigate, useParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import { useLanguage } from '../../context/LanguageContext';
import { useSaving } from '../../context/SavingContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import Combobox from '../../components/Combobox';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning';
import { checkWritePermission, checkSuperadminPermission, isUserSuperadmin } from '../../utils/rbac';
import '../../styles/components/admin/RegistrarNodo.css';
import iotLogoDefault from '../../assets/IOT-LOGO.png';
import KPICardRenderer from '../../components/common/KPICardRenderer';

const formatImageUrl = (urlStr) => {
  if (!urlStr) return iotLogoDefault;
  if (urlStr.startsWith('data:') || urlStr.startsWith('http://') || urlStr.startsWith('https://')) {
    return urlStr;
  }
  const backendHost = API_BASE_URL.replace(/\/api\/?$/, '');
  const cleanPath = urlStr.startsWith('/') ? urlStr : `/${urlStr}`;
  const relativePath = cleanPath.startsWith('/storage/') ? cleanPath.replace('/storage', '') : cleanPath;
  return `${backendHost}${relativePath}`;
};

const EyeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="18" height="18">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
    <circle cx="12" cy="12" r="3" />
  </svg>
);

const EyeOffIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="18" height="18">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
    <line x1="1" y1="1" x2="23" y2="23" />
  </svg>
);

const CustomItemsPerPageSelect = ({ value, onChange, options = [6, 9, 12, 18, 24], language = 'es' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suffix = language === 'en' ? 'page' : 'pág';

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 14px',
          borderRadius: '10px',
          border: '1.5px solid #cbd5e1',
          background: '#ffffff',
          color: '#262626',
          fontWeight: '700',
          fontSize: '0.82rem',
          cursor: 'pointer',
          boxShadow: '0 2px 4px rgba(0,0,0,0.04)',
          transition: 'all 0.2s ease',
          outline: 'none'
        }}
      >
        <span>{value} / {suffix}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          width="12"
          height="12"
          style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            bottom: 'calc(100% + 6px)',
            left: '50%',
            transform: 'translateX(-50%)',
            background: '#ffffff',
            border: '1.5px solid #e2e8f0',
            borderRadius: '12px',
            boxShadow: '0 12px 28px rgba(15, 23, 42, 0.18)',
            padding: '6px',
            minWidth: '115px',
            zIndex: 1100,
            maxWidth: '90vw',
            boxSizing: 'border-box'
          }}
        >
          {options.map((opt) => {
            const isSelected = Number(opt) === Number(value);
            return (
              <div
                key={opt}
                onClick={() => {
                  onChange(Number(opt));
                  setOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  padding: '7px 10px',
                  borderRadius: '8px',
                  background: isSelected ? 'rgba(37, 99, 235, 0.08)' : 'transparent',
                  color: isSelected ? '#1e40af' : '#334155',
                  fontWeight: isSelected ? '800' : '600',
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.15s ease',
                  boxSizing: 'border-box'
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) e.currentTarget.style.background = '#f8fafc';
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) e.currentTarget.style.background = 'transparent';
                }}
              >
                <span>{opt} / {suffix}</span>
                {isSelected && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="#1e40af" strokeWidth="3" width="12" height="12">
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

const NodeAutoScrollTitle = ({ text }) => {
  const containerRef = useRef(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    let animId = null;
    let isHovered = false;
    let direction = 1;
    let currentPos = 0;

    const handleMouseEnter = () => { isHovered = true; };
    const handleMouseLeave = () => {
      isHovered = false;
      if (el) currentPos = el.scrollLeft;
    };
    const handleTouchStart = () => { isHovered = true; };
    const handleTouchEnd = () => {
      isHovered = false;
      if (el) currentPos = el.scrollLeft;
    };

    el.addEventListener('mouseenter', handleMouseEnter);
    el.addEventListener('mouseleave', handleMouseLeave);
    el.addEventListener('touchstart', handleTouchStart, { passive: true });
    el.addEventListener('touchend', handleTouchEnd, { passive: true });

    el.scrollLeft = 0;
    currentPos = 0;

    const scrollStep = () => {
      if (!isHovered && el) {
        const maxScroll = el.scrollWidth - el.clientWidth;
        if (maxScroll > 1) {
          if (direction === 1) {
            currentPos += 0.2; // Velocidad reducida significativamente más lenta
            if (currentPos >= maxScroll) {
              currentPos = maxScroll;
              direction = -1;
            }
          } else {
            currentPos -= 0.2;
            if (currentPos <= 0) {
              currentPos = 0;
              direction = 1;
            }
          }
          el.scrollLeft = currentPos;
        }
      }
      animId = requestAnimationFrame(scrollStep);
    };

    const timer = setTimeout(() => {
      animId = requestAnimationFrame(scrollStep);
    }, 150);

    return () => {
      clearTimeout(timer);
      if (animId) cancelAnimationFrame(animId);
      if (el) {
        el.removeEventListener('mouseenter', handleMouseEnter);
        el.removeEventListener('mouseleave', handleMouseLeave);
        el.removeEventListener('touchstart', handleTouchStart);
        el.removeEventListener('touchend', handleTouchEnd);
      }
    };
  }, [text]);

  return (
    <div
      ref={containerRef}
      style={{
        width: '100%',
        overflowX: 'auto',
        whiteSpace: 'nowrap',
        scrollbarWidth: 'none',
        msOverflowStyle: 'none',
        textAlign: 'left',
        cursor: 'grab'
      }}
    >
      <h4
        className="node-card-title"
        style={{
          margin: 0,
          fontSize: '1.1rem',
          fontWeight: '800',
          color: '#0f172a',
          textAlign: 'left',
          display: 'inline-block'
        }}
      >
        {text}
      </h4>
    </div>
  );
};

const LocationAutoScrollLink = ({ href, name, isEn }) => {
  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      className="node-card-location"
      onClick={(e) => e.stopPropagation()}
      style={{
        width: '100%',
        boxSizing: 'border-box',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        gap: '6px',
        textDecoration: 'none',
        cursor: 'pointer',
        marginBottom: '8px'
      }}
      title={isEn ? "Open location in Google Maps" : "Abrir ubicación en Google Maps"}
    >
      {/* Fixed Left Pin SVG */}
      <svg viewBox="0 0 24 24" fill="none" stroke="#ef4444" strokeWidth="2.5" width="14" height="14" style={{ flexShrink: 0 }}>
        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
        <circle cx="12" cy="10" r="3" />
      </svg>

      {/* Center manual-only scrollable container */}
      <div
        style={{
          flex: 1,
          minWidth: 0,
          overflowX: 'auto',
          whiteSpace: 'nowrap',
          scrollbarWidth: 'none',
          msOverflowStyle: 'none'
        }}
      >
        <span style={{ display: 'inline-block' }}>{name}</span>
      </div>

      {/* Fixed Right External Link SVG */}
      <svg viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.5" width="11" height="11" style={{ flexShrink: 0 }}>
        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
        <polyline points="15 3 21 3 21 9" />
        <line x1="10" y1="14" x2="21" y2="3" />
      </svg>
    </a>
  );
};

export default function RegistrarNodo() {
  const { t, language, triggerContentLoading } = useLanguage();
  const { showSaving, hideSaving } = useSaving();
  usePageTitle({ es: 'Registrar / Editar Nodo', en: 'Register / Edit Node' }, 'Admin · IoT ULEAM');
  const [ubicaciones, setUbicaciones] = useState([]);
  const [nodosRegistrados, setNodosRegistrados] = useState([]);
  const [loadingNodos, setLoadingNodos] = useState(true);
  const [categorias, setCategorias] = useState([]);
  const [metricasPresets, setMetricasPresets] = useState([]);

  // Estados para Sensores y Métricas Refactorizados
  const [sensorsList, setSensorsList] = useState([]);
  const [metricsList, setMetricsList] = useState([]);
  const [globalJsonKeys, setGlobalJsonKeys] = useState([]);
  const [sensorCards, setSensorCards] = useState([]);
  const [previewModalState, setPreviewModalState] = useState({ open: false, plantilla: null, metric: null, sensorName: '' });

  const isEn = language === 'en';

  const uniqueMetricsOptions = React.useMemo(() => {
    const map = new Map();
    (metricsList || []).forEach(m => {
      const nameStr = isEn ? (m.name_en || m.name) : m.name;
      const keyName = (nameStr || '').trim().toLowerCase();
      if (!keyName) return;

      if (!map.has(keyName)) {
        map.set(keyName, {
          ...m,
          id: m.id,
          name: nameStr,
          label: nameStr,
          units: m.units ? [...m.units] : []
        });
      } else {
        const existing = map.get(keyName);
        const existingUnits = existing.units || [];
        const existingIds = new Set(existingUnits.map(u => String(u.id || u.unit)));
        (m.units || []).forEach(u => {
          const uId = String(u.id || u.unit);
          if (!existingIds.has(uId)) {
            existingUnits.push(u);
            existingIds.add(uId);
          }
        });
        existing.units = existingUnits;
      }
    });
    return Array.from(map.values());
  }, [metricsList, isEn]);

  const duplicateJsonKeysMap = React.useMemo(() => {
    const counts = {};
    (sensorCards || []).forEach(card => {
      const cardSubtopic = (card.subtopic || '').trim().replace(/^\/+/, '').toLowerCase();
      (card.metrics || []).forEach(m => {
        const key = (m.json_key || '').trim().toLowerCase();
        if (key) {
          const composite = `${cardSubtopic}::${key}`;
          counts[composite] = (counts[composite] || 0) + 1;
        }
      });
    });
    return counts;
  }, [sensorCards]);

  // Recopilar todas las claves JSON del sistema (desde backend, metricsList y sensorCards)
  const allAvailableSystemKeys = React.useMemo(() => {
    const keyMap = new Map();

    const addKey = (name, isStandard = false, metricId = null, unitId = null) => {
      if (!name || typeof name !== 'string') return;
      const clean = name.trim();
      if (!clean) return;
      const lower = clean.toLowerCase();
      if (!keyMap.has(lower)) {
        keyMap.set(lower, {
          key_name: clean,
          is_standard: Boolean(isStandard),
          metric_ids: metricId ? [String(metricId)] : [],
          unit_ids: unitId ? [String(unitId)] : []
        });
      } else {
        const existing = keyMap.get(lower);
        if (isStandard) existing.is_standard = true;
        if (metricId && !existing.metric_ids.includes(String(metricId))) {
          existing.metric_ids.push(String(metricId));
        }
        if (unitId && !existing.unit_ids.includes(String(unitId))) {
          existing.unit_ids.push(String(unitId));
        }
      }
    };

    // 1. Claves globales desde endpoint
    (globalJsonKeys || []).forEach(k => {
      addKey(k.key_name, k.is_standard, k.metric_id, k.metric_unit_id);
    });

    // 2. Claves desde la lista de métricas y unidades
    (metricsList || []).forEach(m => {
      (m.json_keys || []).forEach(k => {
        const name = typeof k === 'string' ? k : k.key_name;
        addKey(name, typeof k === 'object' ? k.is_standard : false, m.id, null);
      });
      (m.units || []).forEach(u => {
        (u.json_keys || []).forEach(k => {
          const name = typeof k === 'string' ? k : k.key_name;
          addKey(name, typeof k === 'object' ? k.is_standard : false, m.id, u.id);
        });
      });
    });

    // 3. Claves presentes en sensorCards actuales
    (sensorCards || []).forEach(card => {
      (card.metrics || []).forEach(m => {
        if (m.json_key && m.json_key.trim()) {
          addKey(m.json_key.trim(), false, m.metric_id, m.selected_unit_id || m.metric_unit_id);
        }
        (m.available_keys || []).forEach(k => {
          const name = typeof k === 'string' ? k : k.key_name;
          addKey(name, typeof k === 'object' ? k.is_standard : false, m.metric_id, m.selected_unit_id || m.metric_unit_id);
        });
      });
    });

    return Array.from(keyMap.values()).sort((a, b) => a.key_name.localeCompare(b.key_name));
  }, [globalJsonKeys, metricsList, sensorCards]);

  const getRowKeyOptions = React.useCallback((card, metric, cIdx, mIdx) => {
    const cardSub = (card.subtopic || '').trim().replace(/^\/+/, '').toLowerCase();
    const currentKey = (metric.json_key || '').trim().toLowerCase();
    const currentUnitId = metric.selected_unit_id || metric.metric_unit_id;

    // 1. Identificar el objeto de la unidad seleccionada
    let unitObj = null;
    if (metric.available_units && metric.available_units.length > 0) {
      unitObj = metric.available_units.find(u => (currentUnitId && String(u.id) === String(currentUnitId)) || (metric.unit && u.unit === metric.unit));
      if (!unitObj && metric.available_units.length === 1) {
        unitObj = metric.available_units[0];
      }
    }

    if (!unitObj && metric.metric_id) {
      const parentM = metricsList.find(m => String(m.id) === String(metric.metric_id));
      if (parentM && Array.isArray(parentM.units)) {
        unitObj = parentM.units.find(u => (currentUnitId && String(u.id) === String(currentUnitId)) || (metric.unit && u.unit === metric.unit)) || (parentM.units.length === 1 ? parentM.units[0] : null);
      }
    }

    const keyMap = new Map();

    const addKeyOption = (kName, isStd = false) => {
      if (!kName || typeof kName !== 'string') return;
      const clean = kName.trim();
      if (!clean) return;
      const lower = clean.toLowerCase();
      if (!keyMap.has(lower)) {
        keyMap.set(lower, {
          key_name: clean,
          is_standard: Boolean(isStd)
        });
      } else if (isStd) {
        keyMap.get(lower).is_standard = true;
      }
    };

    // A. Claves pertenecientes a la unidad seleccionada (estándar y secundarias de esa unidad)
    if (unitObj && Array.isArray(unitObj.json_keys)) {
      unitObj.json_keys.forEach(jk => {
        const kName = typeof jk === 'string' ? jk : jk.key_name;
        const isStd = typeof jk === 'object' ? Boolean(jk.is_standard) : false;
        addKeyOption(kName, isStd);
      });
    }

    // B. Claves del endpoint global que pertenezcan a esta unidad específica
    if (unitObj && unitObj.id && Array.isArray(globalJsonKeys)) {
      globalJsonKeys.forEach(k => {
        if (String(k.metric_unit_id) === String(unitObj.id)) {
          addKeyOption(k.key_name, k.is_standard);
        }
      });
    }

    // C. Claves en metric.available_keys específicas de la fila
    if (Array.isArray(metric.available_keys)) {
      metric.available_keys.forEach(jk => {
        const kName = typeof jk === 'string' ? jk : jk.key_name;
        const isStd = typeof jk === 'object' ? Boolean(jk.is_standard) : false;
        addKeyOption(kName, isStd);
      });
    }

    // D. Si no hay unidad seleccionada todavía pero sí métrica, mostrar solo las claves de esa métrica
    if (keyMap.size === 0 && metric.metric_id) {
      const parentM = metricsList.find(m => String(m.id) === String(metric.metric_id));
      if (parentM) {
        (parentM.json_keys || []).forEach(jk => {
          const kName = typeof jk === 'string' ? jk : jk.key_name;
          const isStd = typeof jk === 'object' ? Boolean(jk.is_standard) : false;
          addKeyOption(kName, isStd);
        });
        (parentM.units || []).forEach(u => {
          (u.json_keys || []).forEach(jk => {
            const kName = typeof jk === 'string' ? jk : jk.key_name;
            const isStd = typeof jk === 'object' ? Boolean(jk.is_standard) : false;
            addKeyOption(kName, isStd);
          });
        });
      }
    }

    // E. Si la fila ya tiene una clave asignada/escrita en este nodo, mantenerla en la lista para que se visualice
    if (metric.json_key && metric.json_key.trim()) {
      addKeyOption(metric.json_key.trim(), false);
    }

    return Array.from(keyMap.values()).map(k => {
      const kVal = k.key_name;
      const kNorm = kVal.toLowerCase();
      const isUsedElsewhereInTopic = kNorm && kNorm !== currentKey && (duplicateJsonKeysMap[`${cardSub}::${kNorm}`] || 0) > 0;

      let badge = '';
      if (isUsedElsewhereInTopic) {
        badge = isEn ? ' (In use)' : ' (En uso)';
      }

      return {
        label: `${kVal}${badge}`,
        value: kVal,
        is_standard: k.is_standard,
        priority: k.is_standard ? 1 : 2
      };
    }).sort((a, b) => {
      if (a.priority !== b.priority) return a.priority - b.priority;
      return a.value.localeCompare(b.value);
    });
  }, [globalJsonKeys, metricsList, duplicateJsonKeysMap, isEn]);

  // Estados de Paginación para Listado de Nodos
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(9);

  const { pageNum } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const categoriaFiltro = searchParams.get('categoria');
  const navigate = useNavigate();

  useEffect(() => {
    if (pageNum) {
      const parsed = parseInt(pageNum, 10);
      if (!isNaN(parsed) && parsed > 0) {
        setCurrentPage(parsed);
      }
    } else {
      setCurrentPage(1);
    }
  }, [pageNum]);

  const cambiarPagina = (p) => {
    setCurrentPage(p);
    const langPrefix = language === 'en' ? '/en' : '/es';
    const nodesPath = language === 'en' ? 'nodes' : 'nodos';
    if (p === 1) {
      navigate(`${langPrefix}/admin/${nodesPath}`);
    } else {
      navigate(`${langPrefix}/admin/${nodesPath}/page/${p}`);
    }
  };

  // Estados del Formulario y Vista
  const [mostrarFormulario, setMostrarFormulario] = useState(false);
  const [editandoId, setEditandoId] = useState(null);
  const [nombreNodo, setNombreNodo] = useState('');
  const [serialNumber, setSerialNumber] = useState('');
  const [estadoNodo, setEstadoNodo] = useState(true);
  const [ubicacionId, setUbicacionId] = useState('');
  const [selectedUserId, setSelectedUserId] = useState('');
  const [estudiantes, setEstudiantes] = useState([]);
  const [isStudentDropdownOpen, setIsStudentDropdownOpen] = useState(false);
  const [loadingForm, setLoadingForm] = useState(() => {
    try {
      const p = new URLSearchParams(window.location.search);
      return p.has('editar') || p.get('accion') === 'crear';
    } catch {
      return false;
    }
  });

  useEffect(() => {
    if (mostrarFormulario) {
      const timer = setTimeout(() => setLoadingForm(false), 1200);
      return () => clearTimeout(timer);
    }
  }, [mostrarFormulario]);
  const studentDropdownRef = useRef(null);
  const originalNodeRef = useRef(null);

  useEffect(() => {
    const handleClickOutsideStudent = (e) => {
      if (studentDropdownRef.current && !studentDropdownRef.current.contains(e.target)) {
        setIsStudentDropdownOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutsideStudent);
    return () => document.removeEventListener('mousedown', handleClickOutsideStudent);
  }, []);

  const isStudentUser = React.useMemo(() => {
    try {
      const raw = localStorage.getItem('iot_sesion_activa') || localStorage.getItem('app_user');
      if (!raw) return false;
      const u = JSON.parse(raw);
      const rName = (u?.role?.nombre || u?.role?.name || u?.role_name || '').toLowerCase();
      return rName.includes('estudiante') || rName.includes('student');
    } catch {
      return false;
    }
  }, []);

  useEffect(() => {
    fetchWithAuth(`${API_BASE_URL}/users`)
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        const list = Array.isArray(data) ? data : (data?.data || []);
        const onlyStudents = list.filter(u => {
          const rName = (u.role?.nombre || u.role?.name || u.role_name || '').toLowerCase();
          return rName.includes('estudiante') || rName.includes('student');
        });
        setEstudiantes(onlyStudents);
      })
      .catch(() => setEstudiantes([]));
  }, []);
  const [categoria, setCategoria] = useState('');
  const [lecturas, setLecturas] = useState([]);
  const [protocolo, setProtocolo] = useState('mqtt');
  const isApiRest = protocolo === 'api_rest';
  const [urlApi, setUrlApi] = useState('');
  const [applicationKey, setApplicationKey] = useState('');
  const [apiKey, setApiKey] = useState('');
  const [broker, setBroker] = useState('');
  const [port, setPort] = useState('');
  const [topicData, setTopicData] = useState('');
  const [clientId, setClientId] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showAppKey, setShowAppKey] = useState(false);
  const [useMqttV5, setUseMqttV5] = useState(false);
  const [isSimulated, setIsSimulated] = useState(false);
  const [saveFrequencyMinutes, setSaveFrequencyMinutes] = useState('1');
  const [liveFrequencyMinutes, setLiveFrequencyMinutes] = useState('1');
  const [instabilityAlertInterval, setInstabilityAlertInterval] = useState('300');
  const [plantillaId, setPlantillaId] = useState('');
  const [plantillasList, setPlantillasList] = useState([]);
  const [isPlantillaDropdownOpen, setIsPlantillaDropdownOpen] = useState(false);
  const [showModalPlantillaPreview, setShowModalPlantillaPreview] = useState(false);
  const [isUbiDropdownOpen, setIsUbiDropdownOpen] = useState(false);
  const [initialState, setInitialState] = useState(null);
  const [isCatDropdownOpen, setIsCatDropdownOpen] = useState(false);
  const [isAlertIntervalDropdownOpen, setIsAlertIntervalDropdownOpen] = useState(false);

  // Estados para Modales Inline de Creación (Ubicación y Categoría)
  const [showModalUbicacion, setShowModalUbicacion] = useState(false);
  const [newUbiNombre, setNewUbiNombre] = useState('');
  const [newUbiLatitud, setNewUbiLatitud] = useState('-0.953760');
  const [newUbiLongitud, setNewUbiLongitud] = useState('-80.744570');
  const [newUbiDescripcion, setNewUbiDescripcion] = useState('');
  const [newUbiGoogleLink, setNewUbiGoogleLink] = useState('');
  const [savingUbi, setSavingUbi] = useState(false);

  const [showModalCategoria, setShowModalCategoria] = useState(false);
  const [newCatNombre, setNewCatNombre] = useState('');
  const [newCatColor, setNewCatColor] = useState('#FF0000');
  const [savingCat, setSavingCat] = useState(false);
  const [savingNode, setSavingNode] = useState(false);

  useEffect(() => {
    if (savingNode || savingUbi || savingCat) {
      showSaving();
    } else {
      hideSaving();
    }
  }, [savingNode, savingUbi, savingCat, showSaving, hideSaving]);

  const extractCoordinatesFromText = (text) => {
    if (!text || typeof text !== 'string') return null;
    const str = text.trim();
    const atMatch = str.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
    if (atMatch) return { lat: parseFloat(atMatch[1]), lng: parseFloat(atMatch[2]) };
    const queryMatch = str.match(/(?:q=|query=|place\/)(-?\d+\.\d+),(?:%20|\s)?(-?\d+\.\d+)/i);
    if (queryMatch) return { lat: parseFloat(queryMatch[1]), lng: parseFloat(queryMatch[2]) };
    const rawCoordMatch = str.match(/^@?(-?\d+\.\d+)(?:,\s*|\s+)(-?\d+\.\d+)$/);
    if (rawCoordMatch) return { lat: parseFloat(rawCoordMatch[1]), lng: parseFloat(rawCoordMatch[2]) };
    return null;
  };

  const handleCargarLinkGoogleMapsInline = () => {
    if (!newUbiGoogleLink.trim()) return;
    const coords = extractCoordinatesFromText(newUbiGoogleLink);
    if (coords) {
      setNewUbiLatitud(coords.lat.toFixed(6));
      setNewUbiLongitud(coords.lng.toFixed(6));
      Swal.fire({
        icon: 'success',
        title: isEn ? 'Link Loaded' : 'Enlace Cargado',
        text: `Lat: ${coords.lat.toFixed(6)}, Lng: ${coords.lng.toFixed(6)}`,
        timer: 1800,
        showConfirmButton: false
      });
    } else {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Invalid Link' : 'Enlace No Válido',
        text: isEn ? 'Please paste a valid Google Maps URL or coordinates.' : 'Por favor, pega un enlace válido de Google Maps.',
        confirmButtonColor: '#2563eb'
      });
    }
  };

  // Leaflet map initializer for inline location creation modal
  useEffect(() => {
    if (!showModalUbicacion) {
      if (window.leafletInlineModalMap) {
        window.leafletInlineModalMap.remove();
        window.leafletInlineModalMap = null;
      }
      return;
    }

    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const initInlineMap = () => {
      if (window.leafletInlineModalMap) {
        window.leafletInlineModalMap.remove();
        window.leafletInlineModalMap = null;
      }

      const initialLat = parseFloat(newUbiLatitud) || -0.9517;
      const initialLng = parseFloat(newUbiLongitud) || -80.7476;

      const container = document.getElementById('leaflet-modal-map-inline');
      if (!container) return;

      const map = window.L.map(container).setView([initialLat, initialLng], 15);
      window.leafletInlineModalMap = map;

      window.L.tileLayer('https://mt1.google.com/vt/lyrs=m&x={x}&y={y}&z={z}', {
        attribution: '&copy; Google Maps',
        maxZoom: 20
      }).addTo(map);

      const mapPinIcon = window.L.divIcon({
        html: `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="32" height="32" style="filter: drop-shadow(0 3px 6px rgba(0,0,0,0.4));">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" fill="#ef4444" stroke="#ffffff" stroke-width="1.5"/>
            <circle cx="12" cy="10" r="3" fill="#ffffff"/>
          </svg>
        `,
        className: 'custom-map-pin-icon',
        iconSize: [32, 32],
        iconAnchor: [16, 32]
      });

      const marker = window.L.marker([initialLat, initialLng], {
        icon: mapPinIcon,
        draggable: true
      }).addTo(map);

      marker.on('dragend', function () {
        const pos = marker.getLatLng();
        setNewUbiLatitud(pos.lat.toFixed(6));
        setNewUbiLongitud(pos.lng.toFixed(6));
      });

      map.on('click', function (e) {
        const pos = e.latlng;
        marker.setLatLng(pos);
        setNewUbiLatitud(pos.lat.toFixed(6));
        setNewUbiLongitud(pos.lng.toFixed(6));
      });
    };

    if (!window.L) {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.async = true;
      script.onload = () => initInlineMap();
      document.body.appendChild(script);
    } else {
      const timer = setTimeout(() => initInlineMap(), 150);
      return () => clearTimeout(timer);
    }

    return () => {
      if (window.leafletInlineModalMap) {
        window.leafletInlineModalMap.remove();
        window.leafletInlineModalMap = null;
      }
    };
  }, [showModalUbicacion]);

  // Sync inline map when lat/lng inputs change manually
  useEffect(() => {
    if (window.leafletInlineModalMap && showModalUbicacion) {
      const lat = parseFloat(newUbiLatitud);
      const lng = parseFloat(newUbiLongitud);
      if (!isNaN(lat) && !isNaN(lng)) {
        window.leafletInlineModalMap.setView([lat, lng]);
        window.leafletInlineModalMap.eachLayer((layer) => {
          if (layer instanceof window.L.Marker) {
            layer.setLatLng([lat, lng]);
          }
        });
      }
    }
  }, [newUbiLatitud, newUbiLongitud, showModalUbicacion]);

  const handleCrearUbicacionInline = (e) => {
    e.preventDefault();
    if (!newUbiNombre.trim()) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Required Field' : 'Campo Requerido',
        text: isEn ? 'Please enter a location name.' : 'Por favor ingresa un nombre para la ubicación.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    setSavingUbi(true);
    const payload = {
      nombre: newUbiNombre.trim(),
      latitud: parseFloat(newUbiLatitud) || -0.953760,
      longitud: parseFloat(newUbiLongitud) || -80.744570,
      descripcion: newUbiDescripcion.trim()
    };

    fetchWithAuth(`${API_BASE_URL}/ubicaciones?lang=${language}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => {
        if (!res.ok) throw new Error('Error creating location');
        return res.json();
      })
      .then(newItem => {
        triggerContentLoading();
        setUbicaciones(prev => [...prev, newItem]);
        setUbicacionId(String(newItem.id));
        setShowModalUbicacion(false);
        setNewUbiNombre('');
        setNewUbiDescripcion('');
        setNewUbiGoogleLink('');
        Swal.fire({
          icon: 'success',
          title: isEn ? 'Location Created!' : '¡Ubicación Creada!',
          text: isEn ? 'The new location was created and selected.' : 'La ubicación fue creada y seleccionada automáticamente.',
          toast: true,
          position: 'top-end',
          showConfirmButton: false,
          timer: 2500
        });
      })
      .catch(err => {
        console.error('Error creating location inline:', err);
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: isEn ? 'Could not create location.' : 'No se pudo crear la ubicación.',
          confirmButtonColor: '#2563eb'
        });
      })
      .finally(() => {
        setSavingUbi(false);
      });
  };

  const handleCrearCategoriaInline = (e) => {
    e.preventDefault();
    if (!newCatNombre.trim()) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Required Field' : 'Campo Requerido',
        text: isEn ? 'Please enter a category name.' : 'Por favor ingresa un nombre para la categoría.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    setSavingCat(true);
    const payload = {
      nombre: newCatNombre.trim(),
      color: newCatColor,
      colorHex: newCatColor
    };

    fetchWithAuth(`${API_BASE_URL}/categorias`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => {
        if (!res.ok) throw new Error('Error creating category');
        return res.json();
      })
      .then(newItem => {
        triggerContentLoading();
        setCategorias(prev => [...prev, newItem]);
        setCategoria(newItem.nombre);
        setShowModalCategoria(false);
        setNewCatNombre('');
        Swal.fire({
          icon: 'success',
          title: isEn ? 'Category Created!' : '¡Categoría Creada!',
          text: isEn ? 'The new category was created and selected.' : 'La categoría fue creada y seleccionada automáticamente.',
          toast: true,
          position: 'top-end',
          showConfirmButton: false,
          timer: 2500
        });
      })
      .catch(err => {
        console.error('Error creating category inline:', err);
        Swal.fire({
          icon: 'error',
          title: 'Error',
          text: isEn ? 'Could not create category.' : 'No se pudo crear la categoría.',
          confirmButtonColor: '#2563eb'
        });
      })
      .finally(() => {
        setSavingCat(false);
      });
  };



  // Estados de Filtros en Listado
  const [busqueda, setBusqueda] = useState('');
  const [filtroUbicacion, setFiltroUbicacion] = useState(null);
  const [filtroCategoria, setFiltroCategoria] = useState(null);
  const [previewNode, setPreviewNode] = useState(null); // stores the node to preview
  const [latestReadings, setLatestReadings] = useState([]); // stores real-time readings fetched from backend
  const [selectedVariable, setSelectedVariable] = useState(null); // currently active variable selected in fullscreen preview card
  const [ordenFecha, setOrdenFecha] = useState(null); // desc = más nuevo primero, asc = más antiguo
  const [showUbiPanel, setShowUbiPanel] = useState(false);
  const [showCatPanel, setShowCatPanel] = useState(false);
  const [showOrdenPanel, setShowOrdenPanel] = useState(false);

  // Resetear paginación al cambiar cualquier filtro
  useEffect(() => {
    setCurrentPage(1);
  }, [busqueda, filtroUbicacion, filtroCategoria, ordenFecha, categoriaFiltro]);

  // Helper to generate node + location slug for URL
  const getNodeMapSlug = (node, ubiList) => {
    if (!node) return '';
    const ubi = (ubiList || []).find(u => String(u.id) === String(node.ubicacion_id));
    const cleanStr = (str) => String(str || '')
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '');

    const nodePart = cleanStr(node.nombre);
    const ubiPart = ubi ? cleanStr(ubi.nombre) : '';
    return ubiPart ? `${nodePart}-${ubiPart}` : nodePart;
  };

  // Derive active location corresponding to the previewNode
  const activeUbi = previewNode ? ubicaciones.find(u => u.id.toString() === previewNode.ubicacion_id.toString()) : null;

  // Sync URL when map preview modal opens/closes
  useEffect(() => {
    if (!previewNode) {
      if (searchParams.has('ver')) {
        const newParams = new URLSearchParams(searchParams);
        newParams.delete('ver');
        setSearchParams(newParams, { replace: true });
      }
      return;
    }

    const mapSlug = getNodeMapSlug(previewNode, ubicaciones);
    if (mapSlug && searchParams.get('ver') !== mapSlug) {
      const newParams = new URLSearchParams(searchParams);
      newParams.set('ver', mapSlug);
      setSearchParams(newParams, { replace: true });
    }
  }, [previewNode, ubicaciones, searchParams, setSearchParams]);

  // Open map preview automatically if URL contains ver=slug
  useEffect(() => {
    const verParam = searchParams.get('ver');
    if (verParam && nodosRegistrados && nodosRegistrados.length > 0 && !previewNode) {
      const matchedNode = nodosRegistrados.find(n => {
        const slug = getNodeMapSlug(n, ubicaciones);
        return slug === verParam || slug.startsWith(verParam);
      });
      if (matchedNode) {
        setPreviewNode(matchedNode);
      }
    }
  }, [searchParams, nodosRegistrados, ubicaciones]);

  // Fetch latest readings periodically when previewNode changes
  useEffect(() => {
    if (!previewNode) {
      setLatestReadings([]);
      setSelectedVariable(null);
      return;
    }

    // Auto-select first metric if available
    if (previewNode.lecturas && previewNode.lecturas.length > 0) {
      setSelectedVariable(previewNode.lecturas[0]);
    } else {
      setSelectedVariable(null);
    }

    const fetchReadings = () => {
      // 1. Consultar buffer en vivo en caché del servidor (actualizaciones inmediatas)
      fetch(`${API_BASE_URL}/lecturas/recientes?serial_number=${previewNode.serial_number}&live=1`)
        .then(res => res.ok ? res.json() : [])
        .then(liveBuf => {
          if (Array.isArray(liveBuf) && liveBuf.length > 0) {
            const lastEntry = liveBuf[liveBuf.length - 1];
            const nowIso = lastEntry.dateTime || new Date().toISOString();
            setLatestReadings(prev => {
              const next = Array.isArray(prev) ? [...prev] : [];
              Object.entries(lastEntry).forEach(([k, v]) => {
                if (k === 'serial_number' || k === 'node_id' || k === 'created_at' || k === 'Sensor' || k === 'timestamp' || k === 'dateTime' || k === 'node') return;
                const normK = String(k).trim().toLowerCase();
                const idx = next.findIndex(r => String(r.clave_mqtt || r.json_key || r.data_type || '').trim().toLowerCase() === normK);
                if (idx >= 0) {
                  next[idx] = { ...next[idx], valor: v, fecha: nowIso, is_live_ws: true };
                } else {
                  next.push({ clave_mqtt: k, data_type: k, json_key: k, valor: v, fecha: nowIso, is_live_ws: true });
                }
              });
              return [...next];
            });
          }
        })
        .catch(() => { });

      // 2. Consultar métricas guardadas en BD (metadatos)
      fetch(`${API_BASE_URL}/lecturas/ultimas?node_id=${previewNode.id}`)
        .then(res => res.ok ? res.json() : [])
        .then(data => {
          if (!Array.isArray(data)) return;
          setLatestReadings(prev => {
            const next = Array.isArray(prev) ? [...prev] : [];
            data.forEach(dbItem => {
              if (!dbItem || !dbItem.clave_mqtt) return;
              const normKey = String(dbItem.clave_mqtt).trim().toLowerCase();
              const idx = next.findIndex(r => String(r.clave_mqtt || r.json_key || r.data_type || '').trim().toLowerCase() === normKey);
              if (idx >= 0) {
                // Preservar lectura en vivo de WebSocket/Cache si fue recibida recientemente (menos de 15s)
                const existingTime = next[idx].fecha ? new Date(next[idx].fecha).getTime() : 0;
                if (next[idx].is_live_ws && (Date.now() - existingTime) < 15000) {
                  return;
                }
                next[idx] = { ...next[idx], ...dbItem };
              } else {
                next.push(dbItem);
              }
            });
            return [...next];
          });
        })
        .catch(err => console.error("Error fetching latest node readings:", err));
    };

    fetchReadings();
    const interval = setInterval(() => {
      if (typeof document !== 'undefined' && document.hidden) return;
      fetchReadings();
    }, 4000); // Live polling fallback cada 4s

    // WebSockets en tiempo real vía Echo (Reverb / Pusher)
    let channel = null;
    const channelName = `telemetry.${previewNode.serial_number}`;
    try {
      channel = echo.channel(channelName);

      const handleReadingEvent = (e) => {
        console.log("WebSocket LecturaRecibida Event:", e);
        let payload = e.data || e;
        if (payload && payload.data && typeof payload.data === 'object') {
          payload = payload.data;
        }
        if (payload && typeof payload === 'object') {
          const nowIso = new Date().toISOString();
          setLatestReadings(prev => {
            const next = Array.isArray(prev) ? [...prev] : [];
            Object.entries(payload).forEach(([k, v]) => {
              if (k === 'serial_number' || k === 'node_id' || k === 'created_at' || k === 'Sensor' || k === 'timestamp' || k === 'dateTime' || k === 'node') return;
              const normK = String(k).trim().toLowerCase();
              const idx = next.findIndex(r => String(r.clave_mqtt || r.json_key || r.data_type || '').trim().toLowerCase() === normK);
              if (idx >= 0) {
                next[idx] = { ...next[idx], valor: v, fecha: nowIso, is_live_ws: true };
              } else {
                next.push({ clave_mqtt: k, data_type: k, json_key: k, valor: v, fecha: nowIso, is_live_ws: true });
              }
            });
            return [...next];
          });
        }
      };

      channel.listen('.LecturaRecibida', handleReadingEvent);
      channel.listen('LecturaRecibida', handleReadingEvent);
      channel.listen('.TelemetryReceived', handleReadingEvent);
      channel.listen('TelemetryReceived', handleReadingEvent);
    } catch (err) {
      console.warn("Reverb WebSockets setup notice:", err);
    }

    return () => {
      clearInterval(interval);
      if (channel) {
        try {
          channel.stopListening('.LecturaRecibida');
          channel.stopListening('LecturaRecibida');
          channel.stopListening('.TelemetryReceived');
          channel.stopListening('TelemetryReceived');
          echo.leave(channelName);
        } catch (e) { }
      }
    };
  }, [previewNode]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target.closest('.nodos-filter-group-ubi')) {
        setShowUbiPanel(false);
      }
      if (!e.target.closest('.nodos-filter-group-cat')) {
        setShowCatPanel(false);
      }
      if (!e.target.closest('.nodos-filter-group-orden')) {
        setShowOrdenPanel(false);
      }
      if (!e.target.closest('.ubi-dropdown-container')) setIsUbiDropdownOpen(false);
      if (!e.target.closest('.cat-dropdown-container')) setIsCatDropdownOpen(false);
      if (!e.target.closest('.frec-dropdown-container')) setIsAlertIntervalDropdownOpen(false);
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  // Helper to determine the dynamic status index based on node subvariables
  const getVariableIndexStatus = (variable, valueRaw) => {
    if (!variable) return null;
    const val = parseFloat(valueRaw);
    if (isNaN(val)) return null;

    // Extraer mínimo y máximo configurados en la métrica (si existen)
    const minExp = (variable.minExpected !== undefined && variable.minExpected !== null && variable.minExpected !== '')
      ? parseFloat(variable.minExpected)
      : (variable.min_expected !== undefined && variable.min_expected !== null && variable.min_expected !== '')
        ? parseFloat(variable.min_expected)
        : null;

    const maxExp = (variable.maxExpected !== undefined && variable.maxExpected !== null && variable.maxExpected !== '')
      ? parseFloat(variable.maxExpected)
      : (variable.max_expected !== undefined && variable.max_expected !== null && variable.max_expected !== '')
        ? parseFloat(variable.max_expected)
        : null;

    // Si la métrica tiene configurados Mínimo o Máximo esperados válidos
    if (minExp !== null || maxExp !== null) {
      let label = 'Medio';
      let color = '#10b981'; // Verde para dentro del rango (Medio / Óptimo)
      let percent = 50;
      let isOutOfRange = false;
      let outWarningMsg = null;

      if (minExp !== null && val < minExp) {
        label = 'Bajo';
        color = '#3b82f6'; // Azul para nivel bajo por debajo del mínimo
        percent = 2; // Filo izquierdo de la barra indicadora
        isOutOfRange = true;
        outWarningMsg = `El valor registrado (${val} ${variable.unidad || ''}) está por debajo del mínimo esperado (${minExp} ${variable.unidad || ''})`;
      } else if (maxExp !== null && val > maxExp) {
        label = 'Alto';
        color = '#ef4444'; // Rojo para nivel alto por encima del máximo
        percent = 98; // Filo derecho de la barra indicadora
        isOutOfRange = true;
        outWarningMsg = `El valor registrado (${val} ${variable.unidad || ''}) sobrepasa el máximo esperado (${maxExp} ${variable.unidad || ''})`;
      } else {
        label = 'Medio';
        color = '#10b981'; // Verde para el rango medio / normal
        if (minExp !== null && maxExp !== null && maxExp > minExp) {
          const ratio = (val - minExp) / (maxExp - minExp);
          percent = 15 + ratio * 70; // Centrado dentro del rango óptimo
        } else {
          percent = 50;
        }
      }

      return {
        title: variable.tipo || variable.nombre || 'Variable',
        value: `${val} ${variable.unidad || ''}`.trim(),
        label,
        color,
        percent: Math.min(Math.max(percent, 2), 98),
        type: 'custom_range',
        range: ['Bajo', 'Medio', 'Alto'],
        isOutOfRange,
        outWarningMsg
      };
    }

    const key = (variable.data_type || variable.claveMqtt || '').toLowerCase();
    const nombre = (variable.tipo || variable.nombre || '').toLowerCase();

    // 1. CALIDAD DEL AIRE / AQI
    if (key.includes('aqi')) {
      let label = 'Buena';
      let color = '#10b981';
      let percent = Math.min((val / 500) * 100, 100);
      if (val > 300) {
        label = 'Peligroso';
        color = '#7f1d1d';
      } else if (val > 200) {
        label = 'Muy Dañina';
        color = '#a855f7';
      } else if (val > 150) {
        label = 'Dañina';
        color = '#ef4444';
      } else if (val > 100) {
        label = 'Mala';
        color = '#f97316';
      } else if (val > 50) {
        label = 'Moderada';
        color = '#eab308';
      }
      return {
        title: 'Índice de Calidad del Aire (AQI)',
        value: val.toString(),
        label,
        color,
        percent,
        type: 'air',
        range: ['Buena', 'Moderada', 'Mala', 'Dañina', 'Muy Dañina', 'Peligroso']
      };
    }

    // 2. DIÓXIDO DE CARBONO (CO2)
    if (key.includes('co2')) {
      let label = 'Excelente';
      let color = '#10b981';
      let percent = Math.min((val / 2000) * 100, 100);
      if (val > 2000) {
        label = 'Malo';
        color = '#ef4444';
      } else if (val > 1000) {
        label = 'Regular';
        color = '#f59e0b';
      } else if (val > 400) {
        label = 'Bueno';
        color = '#10b981';
      }
      return {
        title: 'Concentración de CO2',
        value: `${val} ppm`,
        label,
        color,
        percent,
        type: 'co2',
        range: ['Excelente', 'Bueno', 'Regular', 'Malo']
      };
    }

    // 3. HUMEDAD (DE SUELO O AMBIENTAL)
    if (key.includes('hum') || key.includes('soil') || key.includes('water')) {
      let label = 'Óptimo';
      let color = '#10b981';
      let percent = val;
      if (val > 80) {
        label = 'Saturado';
        color = '#2563eb';
      } else if (val > 50) {
        label = 'Óptimo';
        color = '#10b981';
      } else if (val > 30) {
        label = 'Moderado';
        color = '#eab308';
      } else {
        label = 'Seco';
        color = '#f97316';
      }
      return {
        title: nombre.includes('suelo') ? 'Humedad del Suelo' : 'Humedad Relativa',
        value: `${val}%`,
        label,
        color,
        percent,
        type: 'soil',
        range: ['Seco', 'Moderado', 'Óptimo', 'Saturado']
      };
    }

    // 4. TEMPERATURA
    if (key.includes('temp')) {
      let label = 'Confortable';
      let color = '#10b981';
      let percent = Math.min(Math.max(((val - 10) / 30) * 100, 0), 100);
      if (val > 30) {
        label = 'Caliente';
        color = '#ef4444';
      } else if (val > 25) {
        label = 'Cálido';
        color = '#f59e0b';
      } else if (val > 18) {
        label = 'Confortable';
        color = '#10b981';
      } else if (val > 12) {
        label = 'Fresco';
        color = '#60a5fa';
      } else {
        label = 'Frío';
        color = '#3b82f6';
      }
      return {
        title: 'Sensación Térmica',
        value: `${val} °C`,
        label,
        color,
        percent,
        type: 'thermal',
        range: ['Frío', 'Fresco', 'Confortable', 'Cálido', 'Caliente']
      };
    }

    // 5. PRESIÓN ATMOSFÉRICA
    if (key.includes('press') || key.includes('pres')) {
      let label = 'Normal';
      let color = '#10b981';
      let percent = Math.min(Math.max(((val - 990) / 40) * 100, 0), 100);
      if (val > 1015) {
        label = 'Alta';
        color = '#2563eb';
      } else if (val < 1009) {
        label = 'Baja';
        color = '#f59e0b';
      }
      return {
        title: 'Presión Barométrica',
        value: `${val} hPa`,
        label,
        color,
        percent,
        type: 'pressure',
        range: ['Baja', 'Normal', 'Alta']
      };
    }

    // Default fallback
    return {
      title: variable.tipo || variable.nombre || 'Variable',
      value: `${val} ${variable.unidad || ''}`.trim(),
      label: 'Medio',
      color: '#10b981',
      percent: 50,
      type: 'default',
      range: ['Bajo', 'Medio', 'Alto']
    };
  };



  const loadInitialData = useCallback(() => {
    setLoadingNodos(true);

    const pUbicaciones = fetch(`${API_BASE_URL}/ubicaciones`)
      .then(res => {
        if (!res.ok) throw new Error("HTTP error " + res.status);
        return res.json();
      })
      .then(ubiData => {
        if (Array.isArray(ubiData)) {
          setUbicaciones(ubiData);
        }
      })
      .catch(err => {
        console.error("Error fetching locations in nodes registration:", err);
        setUbicaciones([]);
      });

    const pNodos = fetchWithAuth(`${API_BASE_URL}/nodos?include_credentials=true`)
      .then(res => {
        if (!res.ok) throw new Error("HTTP error " + res.status);
        return res.json();
      })
      .then(nodosData => {
        if (Array.isArray(nodosData)) {
          setNodosRegistrados(nodosData);
        }
      })
      .catch(err => {
        console.error("Error fetching nodes from PostgreSQL backend:", err);
        setNodosRegistrados([]);
      });

    const pCategorias = fetch(`${API_BASE_URL}/categorias`)
      .then(res => {
        if (!res.ok) throw new Error("HTTP error " + res.status);
        return res.json();
      })
      .then(catsData => {
        if (Array.isArray(catsData)) {
          setCategorias(catsData);
          if (categoriaFiltro) {
            setCategoria(categoriaFiltro);
          }
        }
      })
      .catch(err => {
        console.error("Error fetching categories from backend:", err);
        setCategorias([]);
        if (categoriaFiltro) {
          setCategoria(categoriaFiltro);
        }
      });

    fetch(`${API_BASE_URL}/plantillas`)
      .then(res => res.ok ? res.json() : [])
      .then(data => {
        if (Array.isArray(data)) setPlantillasList(data);
      })
      .catch(err => console.error("Error fetching plantillas:", err));

    const pMetricas = fetch(`${API_BASE_URL}/metricas?lang=${language}`)
      .then(res => {
        if (!res.ok) throw new Error("HTTP error " + res.status);
        return res.json();
      })
      .then(metricData => {
        if (Array.isArray(metricData)) {
          setMetricasPresets(metricData);
          setMetricsList(metricData);
        }
      })
      .catch(err => {
        console.error("Error fetching metrics presets from PostgreSQL backend:", err);
        setMetricasPresets([]);
        setMetricsList([]);
      });

    const pSensorsList = fetch(`${API_BASE_URL}/sensors?lang=${language}`)
      .then(res => {
        if (!res.ok) throw new Error("HTTP error " + res.status);
        return res.json();
      })
      .then(sensorsData => {
        if (Array.isArray(sensorsData)) {
          setSensorsList(sensorsData);
        }
      })
      .catch(err => {
        console.error("Error fetching sensors list:", err);
        setSensorsList([]);
      });

    const pMetricJsonKeys = fetch(`${API_BASE_URL}/metric-json-keys`)
      .then(res => res.ok ? res.json() : [])
      .then(keysData => {
        if (Array.isArray(keysData)) {
          setGlobalJsonKeys(keysData);
        }
      })
      .catch(err => {
        console.error("Error fetching metric-json-keys:", err);
      });

    Promise.allSettled([pUbicaciones, pNodos, pCategorias, pMetricas, pSensorsList, pMetricJsonKeys]).finally(() => {
      setLoadingNodos(false);
    });
  }, [categoriaFiltro, language]);

  useEffect(() => {
    loadInitialData();
  }, [loadInitialData]);

  // Sincronización del estado de la vista con la URL (Historial del Navegador)
  useEffect(() => {
    if (loadingNodos) return;
    const editarIdParam = searchParams.get('editar');
    const accionParam = searchParams.get('accion');

    if (editarIdParam) {
      if (!checkWritePermission()) {
        const newParams = new URLSearchParams(searchParams);
        newParams.delete('editar');
        setSearchParams(newParams);
        return;
      }
      if (String(editandoId) !== String(editarIdParam) || !mostrarFormulario) {
        const foundNode = nodosRegistrados.find(n => String(n.id) === String(editarIdParam));
        if (foundNode) {
          cargarEdicion(foundNode, false);
        } else {
          fetchWithAuth(`${API_BASE_URL}/nodos/${editarIdParam}?include_credentials=true&lang=${language}`)
            .then(res => res.ok ? res.json() : null)
            .then(freshNodo => {
              if (freshNodo && freshNodo.id) cargarEdicion(freshNodo, false);
            })
            .catch(() => { });
        }
      }
    } else if (accionParam === 'crear') {
      if (!checkWritePermission()) {
        const newParams = new URLSearchParams(searchParams);
        newParams.delete('accion');
        setSearchParams(newParams);
        return;
      }
      if (!mostrarFormulario || editandoId !== null) {
        setEditandoId(null);
        setMostrarFormulario(true);
      }
    } else {
      if (mostrarFormulario) {
        setEditandoId(null);
        setMostrarFormulario(false);
      }
    }
  }, [searchParams, loadingNodos]);

  // Alerta de cambios pendientes al recargar, retroceder o navegar
  useUnsavedChangesWarning(mostrarFormulario || showModalUbicacion || showModalCategoria);

  // Leaflet Map Initialization for Location Preview Modal
  useEffect(() => {
    if (!previewNode || !activeUbi) {
      if (window.leafletPreviewMapInstance) {
        window.leafletPreviewMapInstance.remove();
        window.leafletPreviewMapInstance = null;
      }
      return;
    }

    // Load Leaflet assets dynamically if not present
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }

    const initPreviewMap = () => {
      if (window.leafletPreviewMapInstance) {
        window.leafletPreviewMapInstance.remove();
        window.leafletPreviewMapInstance = null;
      }

      const lat = parseFloat(activeUbi.latitud);
      const lng = parseFloat(activeUbi.longitud);

      const map = window.L.map('leaflet-map-preview').setView([lat, lng], 17);
      window.leafletPreviewMapInstance = map;

      // Google Maps Hybrid satellite
      window.L.tileLayer('https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}', {
        attribution: '&copy; Google Maps',
        maxZoom: 20
      }).addTo(map);

      // Custom Map Pin SVG Icon (estilo Google Maps)
      const mapPinIcon = window.L.divIcon({
        html: `
          <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="40" height="40" style="filter: drop-shadow(0 4px 8px rgba(0,0,0,0.45));">
            <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" fill="#ef4444" stroke="#ffffff" stroke-width="1.5"/>
            <circle cx="12" cy="10" r="3.2" fill="#ffffff"/>
          </svg>
        `,
        className: 'custom-map-pin-icon',
        iconSize: [40, 40],
        iconAnchor: [20, 40],
        popupAnchor: [0, -40]
      });

      // Create static marker
      window.L.marker([lat, lng], {
        icon: mapPinIcon
      }).addTo(map);
    };

    if (!window.L) {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.async = true;
      script.onload = () => {
        initPreviewMap();
      };
      document.body.appendChild(script);
    } else {
      const timer = setTimeout(() => {
        initPreviewMap();
      }, 100);
      return () => clearTimeout(timer);
    }

    return () => {
      if (window.leafletPreviewMapInstance) {
        window.leafletPreviewMapInstance.remove();
        window.leafletPreviewMapInstance = null;
      }
    };
  }, [previewNode]);



  const cargarPlantillaSensor = (sensorTemplate) => {
    if (!sensorTemplate.subvariables || sensorTemplate.subvariables.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Empty Template' : 'Plantilla Vacía',
        text: isEn ? 'This sensor has no configured subvariables.' : 'Este sensor no tiene subvariables configuradas.',
        confirmButtonColor: '#ff9f1c'
      });
      return;
    }

    const nuevasLecturas = sensorTemplate.subvariables.map(sub => ({
      sensor: sensorTemplate.nombre,
      tipo: sub.nombre,
      unidad: sub.unidad,
      icono: sub.icono || '',
      data_type: sub.claveMqtt
    }));

    // If there is only one empty row, overwrite it; otherwise, append!
    const esFilaInicialVacia = lecturas.length === 1 &&
      lecturas[0].data_type === '' &&
      lecturas[0].tipo === 'Temperatura';

    if (esFilaInicialVacia) {
      setLecturas(nuevasLecturas);
    } else {
      setLecturas([...lecturas, ...nuevasLecturas]);
    }

    Swal.fire({
      icon: 'success',
      title: isEn ? 'Subvariables Loaded!' : '¡Subvariables Cargadas!',
      text: isEn
        ? `Added ${nuevasLecturas.length} subvariables from sensor "${sensorTemplate.nombre}".`
        : `Se agregaron ${nuevasLecturas.length} subvariables del sensor "${sensorTemplate.nombre}".`,
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 3000,
      timerProgressBar: true
    });
  };

  const handleLecturaChange = (index, field, value) => {
    const nuevasLecturas = [...lecturas];
    nuevasLecturas[index][field] = value;

    // Auto-fill unit, JSON MQTT key, and sensor name when metric subvariable type is selected
    if (field === 'tipo') {
      // Flatten all subvariables from presets, keeping their parent sensor group name
      const allSubs = [];
      metricasPresets.forEach(preset => {
        if (preset.subvariables) {
          preset.subvariables.forEach(s => {
            allSubs.push({ ...s, parentSensor: preset.nombre });
          });
        }
      });

      const found = allSubs.find(sub => sub.nombre === value);
      if (found) {
        nuevasLecturas[index]['sensor'] = found.parentSensor || '';
        nuevasLecturas[index]['unidad'] = found.unidad || '';
        nuevasLecturas[index]['icono'] = found.icono || '';
        nuevasLecturas[index]['data_type'] = found.claveMqtt || '';
      }
    }

    setLecturas(nuevasLecturas);
  };

  const agregarFilaLectura = () => {
    setLecturas([...lecturas, { sensor: '', data_type: '', tipo: '', unidad: '' }]);
  };

  // Helper handlers for Sensor Cards and Metrics
  const handleAddExistingSensor = (sensorObj) => {
    if (!sensorObj) return;

    const existingSensor = sensorsList.find(s => String(s.id) === String(sensorObj.id) || s.name.toLowerCase() === (sensorObj.name || sensorObj.label || '').toLowerCase());

    const cardMetrics = (existingSensor?.metrics || []).map(m => {
      const metricInList = metricsList.find(ml => String(ml.id) === String(m.id)) || m;
      const units = metricInList.units || m.units || [];
      const firstUnit = units.find(u => u.unit === m.unit) || units[0] || null;
      const keys = firstUnit ? (firstUnit.json_keys || []) : (m.json_keys || m.jsonKeys || []);
      return {
        metric_id: m.id,
        name: language === 'en' ? (m.name_en || m.name) : m.name,
        name_es: m.name,
        name_en: m.name_en || m.name,
        unit: firstUnit ? firstUnit.unit : (m.unit || ''),
        selected_unit_id: firstUnit ? firstUnit.id : null,
        min_expected: firstUnit && firstUnit.min_expected !== null && firstUnit.min_expected !== undefined ? String(firstUnit.min_expected) : (m.min_expected !== null && m.min_expected !== undefined ? String(m.min_expected) : ''),
        max_expected: firstUnit && firstUnit.max_expected !== null && firstUnit.max_expected !== undefined ? String(firstUnit.max_expected) : (m.max_expected !== null && m.max_expected !== undefined ? String(m.max_expected) : ''),
        symbol_image: m.symbol_image || '/symbols/default.webp',
        json_key: m.json_key || '',
        available_units: units,
        available_keys: keys
      };
    });

    setSensorCards(prev => [
      ...prev,
      {
        sensor_id: existingSensor ? existingSensor.id : null,
        name: sensorObj.name || sensorObj.label,
        subtopic: '',
        code: existingSensor ? existingSensor.code : (sensorObj.code || ''),
        brand: existingSensor ? existingSensor.brand : '',
        description: existingSensor ? existingSensor.description : '',
        metrics: cardMetrics
      }
    ]);
  };

  const handleAddCustomVariable = () => {
    const defaultSensorDesc = nombreNodo ? (isEn ? `Station Node (${nombreNodo})` : `Nodo de la Estación (${nombreNodo})`) : '';
    const newSensorCard = {
      sensor_id: null,
      is_custom: true,
      name: '',
      subtopic: '',
      brand: language === 'en' ? 'Custom Sensor' : 'Sensor Personalizado',
      description: defaultSensorDesc,
      metrics: [
        {
          metric_id: null,
          name: '',
          name_es: '',
          name_en: '',
          unit: '',
          selected_unit_id: null,
          min_expected: '',
          max_expected: '',
          symbol_image: '/symbols/default.webp',
          json_key: '',
          available_units: [],
          available_keys: []
        }
      ]
    };

    setSensorCards(prev => [...prev, newSensorCard]);
  };

  const handleCreateSensorCard = (sensorName) => {
    if (!sensorName.trim()) return;
    const defaultSensorDesc = nombreNodo ? (isEn ? `Station Node (${nombreNodo})` : `Nodo de la Estación (${nombreNodo})`) : '';

    fetchWithAuth(`${API_BASE_URL}/sensors?lang=${language}`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        name: sensorName.trim(),
        description: defaultSensorDesc
      })
    })
      .then(res => res.json())
      .then(newSensor => {
        if (newSensor && newSensor.id) {
          setSensorsList(prev => [...prev, newSensor]);
          setSensorCards(prev => [
            ...prev,
            {
              sensor_id: newSensor.id,
              name: newSensor.name,
              subtopic: '',
              code: newSensor.code || '',
              brand: newSensor.brand || '',
              description: newSensor.description || defaultSensorDesc,
              metrics: []
            }
          ]);
        }
      })
      .catch(() => {
        setSensorCards(prev => [
          ...prev,
          {
            sensor_id: null,
            name: sensorName.trim(),
            subtopic: '',
            brand: '',
            description: defaultSensorDesc,
            metrics: []
          }
        ]);
      });
  };

  const handleRemoveSensorCard = (cardIdx) => {
    setSensorCards(prev => prev.filter((_, idx) => idx !== cardIdx));
  };

  const handleAddMetricToCard = (cardIdx) => {
    const newMetricRow = {
      metric_id: null,
      name: '',
      alias: '',
      description: '',
      descripcion: '',
      source_unit: 'Normal',
      input_mode: 'Normal',
      symbol_image: '/symbols/default.webp',
      json_key: '',
      min_expected: '',
      max_expected: '',
      available_keys: []
    };

    setSensorCards(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      next[cardIdx].metrics.push(newMetricRow);
      return next;
    });
  };

  const handleRemoveMetricFromCard = (cardIdx, metricIdx) => {
    setSensorCards(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      next[cardIdx].metrics = next[cardIdx].metrics.filter((_, idx) => idx !== metricIdx);
      return next;
    });
  };

  const handleMoveSensorUp = (cardIdx) => {
    if (cardIdx <= 0) return;
    setSensorCards(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      const temp = next[cardIdx];
      next[cardIdx] = next[cardIdx - 1];
      next[cardIdx - 1] = temp;
      return next;
    });
  };

  const handleMoveSensorDown = (cardIdx) => {
    setSensorCards(prev => {
      if (cardIdx >= prev.length - 1) return prev;
      const next = JSON.parse(JSON.stringify(prev));
      const temp = next[cardIdx];
      next[cardIdx] = next[cardIdx + 1];
      next[cardIdx + 1] = temp;
      return next;
    });
  };

  const handleMoveMetricUp = (cardIdx, metricIdx) => {
    if (metricIdx <= 0) return;
    setSensorCards(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      const metrics = next[cardIdx].metrics;
      const temp = metrics[metricIdx];
      metrics[metricIdx] = metrics[metricIdx - 1];
      metrics[metricIdx - 1] = temp;
      return next;
    });
  };

  const handleMoveMetricDown = (cardIdx, metricIdx) => {
    setSensorCards(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      const metrics = next[cardIdx].metrics;
      if (metricIdx >= metrics.length - 1) return prev;
      const temp = metrics[metricIdx];
      metrics[metricIdx] = metrics[metricIdx + 1];
      metrics[metricIdx + 1] = temp;
      return next;
    });
  };

  const handleSelectMetricForRow = (cardIdx, metricIdx, metricObj) => {
    const rawName = typeof metricObj === 'string' ? metricObj : (metricObj?.name || metricObj?.label || '');

    // Si se presiona la "x" para limpiar la métrica, limpiar métrica y unidad pero CONSERVAR la clave json
    if (!rawName.trim()) {
      setSensorCards(prev => {
        const next = JSON.parse(JSON.stringify(prev));
        const currentM = next[cardIdx].metrics[metricIdx];
        next[cardIdx].metrics[metricIdx] = {
          ...currentM,
          metric_id: null,
          name: '',
          name_es: '',
          name_en: '',
          unit: '',
          selected_unit_id: null,
          metric_unit_id: null,
          available_units: [],
          json_key: currentM.json_key || ''
        };
        return next;
      });
      return;
    }

    const selected = metricsList.find(m =>
      (metricObj.id && String(m.id) === String(metricObj.id)) ||
      m.name.toLowerCase() === rawName.toLowerCase() ||
      (m.name_en && m.name_en.toLowerCase() === rawName.toLowerCase())
    );

    if (selected) {
      const units = selected.units || [];
      const displayName = language === 'en' ? (selected.name_en || selected.name) : selected.name;

      setSensorCards(prev => {
        const next = JSON.parse(JSON.stringify(prev));
        const currentM = next[cardIdx].metrics[metricIdx];
        next[cardIdx].metrics[metricIdx] = {
          ...currentM,
          metric_id: selected.id,
          name: displayName,
          name_es: selected.name,
          name_en: selected.name_en || selected.name,
          unit: '',
          selected_unit_id: null,
          metric_unit_id: null,
          source_unit: 'Normal',
          input_mode: 'Normal',
          symbol_image: selected.symbol_image || '/symbols/default.webp',
          min_expected: '',
          max_expected: '',
          json_key: currentM.json_key || '',
          available_units: units,
          available_keys: selected.json_keys || []
        };
        return next;
      });
    } else if (rawName.trim()) {
      fetchWithAuth(`${API_BASE_URL}/metrics?lang=${language}`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ name: rawName.trim(), unit: 'unidad' })
      })
        .then(res => res.json())
        .then(createdMetric => {
          if (createdMetric && createdMetric.id) {
            setMetricsList(prev => [...prev, createdMetric]);
            const units = createdMetric.units || [];
            const firstUnit = units[0] || null;

            setSensorCards(prev => {
              const next = JSON.parse(JSON.stringify(prev));
              const currentM = next[cardIdx].metrics[metricIdx];
              next[cardIdx].metrics[metricIdx] = {
                ...currentM,
                metric_id: createdMetric.id,
                name: rawName.trim(),
                name_es: rawName.trim(),
                name_en: rawName.trim(),
                unit: firstUnit ? firstUnit.unit : 'unidad',
                selected_unit_id: firstUnit ? firstUnit.id : null,
                metric_unit_id: firstUnit ? firstUnit.id : null,
                symbol_image: createdMetric.symbol_image || '/symbols/default.webp',
                min_expected: '',
                max_expected: '',
                json_key: currentM.json_key || '',
                available_units: units,
                available_keys: []
              };
              return next;
            });
          }
        })
        .catch(() => {
          setSensorCards(prev => {
            const next = JSON.parse(JSON.stringify(prev));
            const currentM = next[cardIdx].metrics[metricIdx];
            next[cardIdx].metrics[metricIdx] = {
              ...currentM,
              name: rawName,
              metric_id: null,
              json_key: currentM.json_key || '',
              unit: '',
              available_units: [],
              available_keys: []
            };
            return next;
          });
        });
    }
  };

  const handleSelectUnitForRow = (cardIdx, metricIdx, selectedUnitVal) => {
    setSensorCards(prev => {
      const next = JSON.parse(JSON.stringify(prev));
      const metricRow = next[cardIdx].metrics[metricIdx];
      const availableUnits = metricRow.available_units || [];
      const matchedUnit = availableUnits.find(u => String(u.id) === String(selectedUnitVal) || u.unit === selectedUnitVal);

      if (matchedUnit) {
        const keys = matchedUnit.json_keys || [];

        metricRow.unit = matchedUnit.unit;
        metricRow.selected_unit_id = matchedUnit.id;
        metricRow.metric_unit_id = matchedUnit.id;
        metricRow.min_expected = matchedUnit.min_expected !== null && matchedUnit.min_expected !== undefined ? String(matchedUnit.min_expected) : '';
        metricRow.max_expected = matchedUnit.max_expected !== null && matchedUnit.max_expected !== undefined ? String(matchedUnit.max_expected) : '';
        metricRow.available_keys = keys;
        // Do NOT overwrite or clear json_key; keep existing
      } else {
        metricRow.unit = selectedUnitVal || '';
        metricRow.selected_unit_id = null;
        metricRow.metric_unit_id = null;
        // Do NOT overwrite or clear json_key; keep existing
      }
      return next;
    });
  };

  const handleCreateJsonKey = (cardIdx, metricIdx, newKeyName) => {
    const card = sensorCards[cardIdx];
    const metricRow = card?.metrics[metricIdx];
    if (!metricRow || !newKeyName.trim()) return;

    // Sanitize: replace spaces with underscores, remove invalid chars (preserve case)
    const cleanKey = newKeyName.trim().replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_.-]/g, '');

    if (metricRow.metric_id) {
      fetchWithAuth(`${API_BASE_URL}/metric-json-keys`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          metric_id: metricRow.metric_id,
          metric_unit_id: metricRow.selected_unit_id || metricRow.metric_unit_id || null,
          key_name: cleanKey
        })
      })
        .then(res => res.json())
        .then(createdKey => {
          setSensorCards(prev => {
            const next = JSON.parse(JSON.stringify(prev));
            const row = next[cardIdx].metrics[metricIdx];
            row.json_key = cleanKey;
            if (row.available_keys && !row.available_keys.some(k => (typeof k === 'string' ? k : k.key_name) === cleanKey)) {
              row.available_keys.push(createdKey);
            }
            return next;
          });
        })
        .catch(() => {
          setSensorCards(prev => {
            const next = JSON.parse(JSON.stringify(prev));
            const row = next[cardIdx].metrics[metricIdx];
            row.json_key = cleanKey;
            return next;
          });
        });
    } else {
      setSensorCards(prev => {
        const next = JSON.parse(JSON.stringify(prev));
        const row = next[cardIdx].metrics[metricIdx];
        row.json_key = cleanKey;
        return next;
      });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (savingNode) return;
    if (!nombreNodo || !serialNumber || !ubicacionId || !categoria) {
      Swal.fire({
        icon: 'error',
        title: isEn ? 'Incomplete Fields' : 'Campos Incompletos',
        text: isEn
          ? 'Please complete all main fields (Name, Serial, Location, and Category).'
          : 'Por favor, completa todos los campos principales (Nombre, Serial, Ubicación y Categoría).',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    // Validar que existan sensores y que TODAS las filas estén completas
    if (sensorCards.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Missing Sensors' : 'Faltan Sensores',
        text: isEn
          ? 'Please add at least one sensor with metrics before saving.'
          : 'Por favor, añade al menos un sensor con métricas antes de guardar.',
        confirmButtonColor: '#ff9f1c'
      });
      return;
    }

    for (const card of sensorCards) {
      const metrics = card.metrics || [];
      if (metrics.length === 0) {
        Swal.fire({
          icon: 'warning',
          title: isEn ? 'Empty Sensor' : 'Sensor sin Métricas',
          text: isEn
            ? `The sensor "${card.name}" does not have any metrics assigned. Please add at least one metric or remove the empty sensor.`
            : `El sensor "${card.name}" no tiene métricas asignadas. Agrega al menos una métrica o elimina el sensor vacío.`,
          confirmButtonColor: '#ff9f1c'
        });
        return;
      }

      for (let i = 0; i < metrics.length; i++) {
        const m = metrics[i];
        const hasMetric = m.name && m.name.trim() !== '';
        const hasUnit = m.unit && m.unit.trim() !== '';
        const hasKey = m.json_key && m.json_key.trim() !== '';

        if (!hasMetric || !hasUnit || !hasKey) {
          Swal.fire({
            icon: 'warning',
            title: isEn ? 'Incomplete Metric Row' : 'Fila de Métrica Incompleta',
            text: isEn
              ? `In sensor "${card.name}", row #${i + 1} is missing fields. You must select a Metric, Unit, and MQTT/JSON key for all configured rows.`
              : `En el sensor "${card.name}", la fila #${i + 1} tiene campos incompletos. Debes seleccionar la Métrica, Unidad y Clave MQTT/JSON para todas las filas.`,
            confirmButtonColor: '#ff9f1c'
          });
          return;
        }
      }
    }



    // Validar que no existan claves JSON / MQTT duplicadas dentro del mismo topic / subtopic
    const seenJsonKeys = new Map();
    for (const card of sensorCards) {
      const cardSubtopic = (card.subtopic || '').trim().replace(/^\/+/, '').toLowerCase();
      for (let i = 0; i < (card.metrics || []).length; i++) {
        const m = card.metrics[i];
        const rawKey = (m.json_key || '').trim();
        const normKey = rawKey.toLowerCase();
        if (normKey) {
          const compositeKey = `${cardSubtopic}::${normKey}`;
          if (seenJsonKeys.has(compositeKey)) {
            const previousMatch = seenJsonKeys.get(compositeKey);
            const topicLabel = cardSubtopic ? `/${cardSubtopic}` : (isEn ? 'Macro Topic' : 'Topic Macro');
            Swal.fire({
              icon: 'warning',
              title: isEn ? 'Duplicate JSON / MQTT Key' : 'Clave JSON / MQTT Duplicada',
              html: isEn
                ? `<div style="text-align:left; font-size:0.9rem; line-height:1.5;">
                    <p style="margin-bottom:8px;">The JSON key <strong style="color:#ef4444;">"${rawKey}"</strong> is assigned to multiple metrics under the same topic context (<code>${topicLabel}</code>):</p>
                    <ul style="margin-top:6px; padding-left:20px; color:#1e293b;">
                      <li><strong>${previousMatch.sensorName}</strong> (Row #${previousMatch.rowIdx + 1}: <em>${previousMatch.metricName}</em>)</li>
                      <li><strong>${card.name}</strong> (Row #${i + 1}: <em>${m.name || 'Metric'}</em>)</li>
                    </ul>
                    <p style="margin-top:12px; color:#64748b; font-size:0.85rem;">Metrics sharing the same topic or subtopic must have distinct JSON keys so incoming values can be routed unambiguously.</p>
                   </div>`
                : `<div style="text-align:left; font-size:0.9rem; line-height:1.5;">
                    <p style="margin-bottom:8px;">La clave JSON/MQTT <strong style="color:#ef4444;">"${rawKey}"</strong> está repetida en el mismo contexto de topic (<code>${topicLabel}</code>):</p>
                    <ul style="margin-top:6px; padding-left:20px; color:#1e293b;">
                      <li><strong>${previousMatch.sensorName}</strong> (Fila #${previousMatch.rowIdx + 1}: <em>${previousMatch.metricName}</em>)</li>
                      <li><strong>${card.name}</strong> (Fila #${i + 1}: <em>${m.name || 'Métrica'}</em>)</li>
                    </ul>
                    <p style="margin-top:12px; color:#64748b; font-size:0.85rem;">Las métricas bajo el mismo topic o subtopic deben tener claves JSON distintas para procesar los datos correctamente.</p>
                   </div>`,
              confirmButtonColor: '#ff9f1c',
              confirmButtonText: isEn ? 'Understood' : 'Entendido'
            });
            return;
          }
          seenJsonKeys.set(compositeKey, { sensorName: card.name, rowIdx: i, metricName: m.name || '', key: rawKey });
        }
      }
    }

    const lecturasValidas = [];
    sensorCards.forEach(card => {
      (card.metrics || []).forEach(m => {
        if (m.json_key && m.json_key.trim()) {
          lecturasValidas.push({
            sensor: card.name,
            tipo: m.name,
            unidad: m.unit,
            alias: m.alias || '',
            description: m.description || m.descripcion || '',
            icono: m.symbol_image,
            data_type: m.json_key,
            is_simulated: Boolean(m.is_simulated)
          });
        }
      });
    });

    const payload = {
      nombre: nombreNodo,
      serial_number: serialNumber,
      ubicacion_id: ubicacionId,
      user_id: selectedUserId ? Number(selectedUserId) : null,
      categoria: categoria,
      estado: estadoNodo,
      protocolo: protocolo,
      url_api: isApiRest ? (urlApi || null) : null,
      application_key: isApiRest ? (applicationKey || null) : null,
      api_key: isApiRest ? (apiKey || null) : null,
      sensors: sensorCards.map(c => ({
        ...c,
        subtopic: c.subtopic && c.subtopic.trim() ? c.subtopic.trim().replace(/^\/+/, '') : null,
        description: (c.description && c.description.trim())
          ? c.description.trim()
          : (nombreNodo ? (isEn ? `Station Node (${nombreNodo})` : `Nodo de la Estación (${nombreNodo})`) : '')
      })),
      broker: isApiRest ? null : (broker || null),
      port: isApiRest ? null : (port || null),
      topic_data: isApiRest ? null : (topicData || null),
      client_id: isApiRest ? null : (clientId || null),
      username: isApiRest ? null : (username || null),
      password: isApiRest ? null : (password || null),
      use_mqtt_v5: isApiRest ? false : useMqttV5,
      is_simulated: isSimulated,
      save_frequency: ((parseInt(saveFrequencyMinutes, 10) >= 0 && parseInt(saveFrequencyMinutes, 10) <= 10) ? parseInt(saveFrequencyMinutes, 10) : 1) * 60,
      live_frequency: ((parseInt(liveFrequencyMinutes, 10) >= 1 && parseInt(liveFrequencyMinutes, 10) <= 10) ? parseInt(liveFrequencyMinutes, 10) : 1) * 60,
      instability_alert_interval: parseInt(instabilityAlertInterval, 10) || 300,
      plantilla_id: plantillaId ? parseInt(plantillaId, 10) : null
    };

    if (editandoId) {
      let cambiosHtml = obtenerCambiosDetallados();

      if (!cambiosHtml) {
        cambiosHtml = `<p style="font-size:0.88rem; color:#334155; margin-top:6px;">${isEn ? 'Confirm updating node configuration.' : 'Confirma que deseas actualizar la configuración del nodo.'}</p>`;
      }

      Swal.fire({
        title: isEn ? 'Save Changes?' : '¿Guardar Cambios?',
        html: `${isEn ? 'You are about to update the node configuration.' : 'Estás a punto de actualizar la configuración del nodo.'}<br/>${cambiosHtml}`,
        icon: 'question',
        showCancelButton: true,
        confirmButtonColor: '#2563eb',
        cancelButtonColor: '#4b5563',
        confirmButtonText: isEn ? 'Yes, save' : 'Sí, guardar',
        cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
      }).then(async (result) => {
        if (result.isConfirmed) {
          const origNode = originalNodeRef.current || nodosRegistrados.find(n => String(n.id) === String(editandoId));
          const origList = origNode?.lecturas || origNode?.node_sensor_metrics || [];
          const newMetrics = (payload.sensors || []).flatMap(c =>
            (c.metrics || []).map(m => ({ ...m, sensor_id: c.sensor_id }))
          );
          const changedKeys = [];
          newMetrics.forEach((s, idx) => {
            const orig = (s.id ? origList.find(ol => String(ol.id) === String(s.id)) : null)
              || origList[idx]
              || origList.find(ol => String(ol.sensor_id) === String(s.sensor_id) && String(ol.metric_id) === String(s.metric_id));
            const oldKey = (orig?.json_key || orig?.data_type || orig?.clave_mqtt || '').trim();
            const newKey = (s.json_key || s.data_type || s.clave_mqtt || '').trim();
            if (oldKey && newKey && oldKey !== newKey) {
              changedKeys.push({ old_key: oldKey, new_key: newKey });
            }
          });

          if (changedKeys.length > 0) {
            const listStr = changedKeys.map(k => `<b>${k.old_key}</b> → <b>${k.new_key}</b>`).join('<br/>');
            const migRes = await Swal.fire({
              title: '¿Traspasar lecturas guardadas?',
              html: `Cambiaste la clave JSON:<br/>${listStr}<br/><br/>¿Quieres traspasar todas las lecturas históricas a la nueva clave?`,
              icon: 'question',
              showDenyButton: true,
              showCancelButton: true,
              confirmButtonColor: '#2563eb',
              denyButtonColor: '#ef4444',
              cancelButtonColor: '#4b5563',
              confirmButtonText: 'Sí, traspasar',
              denyButtonText: 'No, eliminarlas',
              cancelButtonText: 'Cancelar'
            });
            if (migRes.isDismissed) return;
            const action = migRes.isConfirmed ? 'transfer' : 'delete';
            payload.json_key_migrations = changedKeys.map(k => ({ ...k, action }));

            Swal.fire({
              title: action === 'transfer' ? 'Traspasando lecturas a la nueva clave...' : 'Eliminando lecturas anteriores...',
              text: 'Esto puede tomar un momento.',
              allowOutsideClick: false,
              allowEscapeKey: false,
              showConfirmButton: false,
              didOpen: () => Swal.showLoading()
            });
          }

          setSavingNode(true);
          fetchWithAuth(`${API_BASE_URL}/nodos/${editandoId}`, {
            method: 'PUT',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
          })
            .then(res => {
              if (!res.ok) throw new Error("Duplicate or validation error");
              return res.json();
            })
            .then(() => {
              triggerContentLoading();
              // Re-fetch the full nodes list with credentials to get properly mapped data
              return fetchWithAuth(`${API_BASE_URL}/nodos?include_credentials=true`);
            })
            .then(res => res.json())
            .then(nodosData => {
              if (Array.isArray(nodosData)) setNodosRegistrados(nodosData);

              Swal.fire({
                icon: 'success',
                title: isEn ? 'Node Updated!' : '¡Nodo Actualizado!',
                text: isEn ? 'Changes saved successfully.' : 'Los cambios se han guardado con éxito.',
                confirmButtonColor: '#ff9f1c'
              });
              cerrarFormulario();
            })
            .catch(err => {
              console.error("Error updating node:", err);
              Swal.fire({
                icon: 'error',
                title: isEn ? 'Update Error' : 'Error al Modificar',
                text: isEn
                  ? 'Could not save station (make sure the serial number is unique).'
                  : 'No se pudo guardar la estación (asegúrate de que el número de serie sea único).',
                confirmButtonColor: '#ff9f1c'
              });
            })
            .finally(() => {
              setSavingNode(false);
            });
        }
      });

    } else {
      // API CREATE NODE (POST)
      setSavingNode(true);
      fetchWithAuth(`${API_BASE_URL}/nodos`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      })
        .then(res => {
          if (!res.ok) throw new Error("Duplicate or validation error");
          return res.json();
        })
        .then(() => {
          triggerContentLoading();
          return fetchWithAuth(`${API_BASE_URL}/nodos?include_credentials=true`);
        })
        .then(res => res.json())
        .then(nodosData => {
          if (Array.isArray(nodosData)) setNodosRegistrados(nodosData);

          Swal.fire({
            icon: 'success',
            title: isEn ? 'Node Registered!' : '¡Nodo Registrado!',
            text: isEn ? 'The node has been created successfully.' : 'El nodo ha sido creado con éxito.',
            confirmButtonColor: '#ff9f1c'
          });

          cerrarFormulario();
        })
        .catch(err => {
          console.error("Error creating node:", err);
          Swal.fire({
            icon: 'error',
            title: isEn ? 'Registration Error' : 'Error al Registrar',
            text: isEn
              ? 'Could not save station (make sure the serial number is unique).'
              : 'No se pudo guardar la estación (asegúrate de que el número de serie sea único).',
            confirmButtonColor: '#ff9f1c'
          });
        })
        .finally(() => {
          setSavingNode(false);
        });
    }
  };


  const cargarEdicion = (nodo, updateUrl = true) => {
    originalNodeRef.current = nodo;
    if (!checkWritePermission()) return;
    if (updateUrl && nodo && nodo.id) {
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('accion');
      newParams.set('editar', String(nodo.id));
      setSearchParams(newParams);
    }
    // Fetch fresh individual node data with full relations and credentials
    fetchWithAuth(`${API_BASE_URL}/nodos/${nodo.id}?include_credentials=true&lang=${language}`)
      .then(res => res.ok ? res.json() : Promise.reject(res))
      .then(freshNodo => {
        setEditandoId(freshNodo.id);
        const nameVal = isEn ? (freshNodo.nombre_en || freshNodo.nombre) : (freshNodo.nombre_es || freshNodo.nombre);
        setNombreNodo(nameVal || '');
        setSerialNumber(freshNodo.serial_number || '');
        setEstadoNodo(freshNodo.estado !== false && freshNodo.estado !== 0);
        setPlantillaId(freshNodo.plantilla_id ? String(freshNodo.plantilla_id) : '');
        // Use numeric comparison-friendly ID: keep as string since ubicacionId state is string
        setUbicacionId(freshNodo.ubicacion_id != null ? String(freshNodo.ubicacion_id) : '');
        setSelectedUserId(freshNodo.user_id != null ? String(freshNodo.user_id) : '');
        setCategoria(freshNodo.categoria_es || freshNodo.categoria || '');

        // Map metrics from subvariables
        const mappedLecturas = (freshNodo.lecturas && freshNodo.lecturas.length > 0)
          ? freshNodo.lecturas.map(l => ({
            sensor: l.sensor || 'Sensor Integrado',
            data_type: l.data_type,
            tipo: l.tipo,
            unidad: l.unidad,
            icono: l.icono || ''
          }))
          : [{ sensor: '', data_type: '', tipo: 'Temperatura', unidad: '\u00b0C' }];

        setLecturas(mappedLecturas);

        let loadedCards = [];
        if (freshNodo.sensor_cards && freshNodo.sensor_cards.length > 0) {
          // Normalize cards: backend uses 'id' for sensor id but frontend tracks 'sensor_id'
          loadedCards = freshNodo.sensor_cards.map(card => {
            const matchedSensor = sensorsList.find(s => String(s.id) === String(card.sensor_id || card.id));
            return {
              sensor_id: card.sensor_id || card.id || null,
              name: card.name || (matchedSensor ? matchedSensor.name : ''),
              subtopic: card.subtopic ?? '',
              code: card.code || (matchedSensor ? matchedSensor.code : ''),
              brand: card.brand || (matchedSensor ? matchedSensor.brand : ''),
              description: card.description || (matchedSensor ? matchedSensor.description : ''),
              metrics: (card.metrics || []).map(m => {
                const metricInList = metricsList.find(ml =>
                  (m.metric_id && String(ml.id) === String(m.metric_id)) ||
                  (m.name && ml.name.toLowerCase() === m.name.toLowerCase())
                );
                const units = (m.available_units && m.available_units.length > 0)
                  ? m.available_units
                  : (metricInList ? (metricInList.units || []) : (m.units || []));

                const targetUnitId = m.selected_unit_id || m.metric_unit_id;
                const matchedUnit = (targetUnitId ? units.find(u => String(u.id) === String(targetUnitId)) : null) || units.find(u => u.unit === m.unit) || units[0] || null;
                const unitKeys = matchedUnit ? (matchedUnit.json_keys || []) : [];

                return {
                  metric_id: m.metric_id || (metricInList ? metricInList.id : null),
                  metric_unit_id: matchedUnit ? matchedUnit.id : (targetUnitId || null),
                  selected_unit_id: matchedUnit ? matchedUnit.id : (targetUnitId || null),
                  name: m.name || (metricInList ? (isEn ? (metricInList.name_en || metricInList.name) : metricInList.name) : ''),
                  name_es: m.name_es || m.name || (metricInList ? metricInList.name : ''),
                  name_en: m.name_en || m.name || (metricInList ? (metricInList.name_en || metricInList.name) : ''),
                  unit: m.unit || (matchedUnit ? matchedUnit.unit : ''),
                  alias: m.alias || '',
                  description: m.description || m.descripcion || '',
                  descripcion: m.description || m.descripcion || '',
                  source_unit: m.source_unit || m.input_mode || 'Normal',
                  input_mode: m.source_unit || m.input_mode || 'Normal',
                  symbol_image: m.symbol_image || (metricInList ? metricInList.symbol_image : '/symbols/default.webp') || '/symbols/default.webp',
                  json_key: m.json_key || '',
                  plantilla_id: m.plantilla_id || m.plantilla?.id || m.plantilla_kpi_id || null,
          is_simulated: Boolean(m.is_simulated),
                  min_expected: m.min_expected !== null && m.min_expected !== undefined ? String(m.min_expected) : (matchedUnit && matchedUnit.min_expected !== null ? String(matchedUnit.min_expected) : ''),
                  max_expected: m.max_expected !== null && m.max_expected !== undefined ? String(m.max_expected) : (matchedUnit && matchedUnit.max_expected !== null ? String(matchedUnit.max_expected) : ''),
                  available_units: units,
                  available_keys: unitKeys
                };
              })
            };
          });
        } else if (freshNodo.lecturas && freshNodo.lecturas.length > 0) {
          const cardsMap = {};
          freshNodo.lecturas.forEach(l => {
            const matchedSensor = sensorsList.find(s => String(s.id) === String(l.sensor_id) || s.name.toLowerCase() === (l.sensor || '').toLowerCase());
            const sName = matchedSensor ? matchedSensor.name : (l.sensor || 'Sensor Integrado');
            if (!cardsMap[sName]) {
              cardsMap[sName] = {
                sensor_id: l.sensor_id || (matchedSensor ? matchedSensor.id : null),
                name: sName,
                subtopic: l.subtopic ?? '',
                code: matchedSensor ? matchedSensor.code : '',
                brand: matchedSensor ? matchedSensor.brand : '',
                description: matchedSensor ? matchedSensor.description : '',
                metrics: []
              };
            } else if (l.subtopic && !cardsMap[sName].subtopic) {
              cardsMap[sName].subtopic = l.subtopic;
            }
            const metricInList = metricsList.find(ml =>
              (l.metric_id && String(ml.id) === String(l.metric_id)) ||
              (l.tipo && ml.name.toLowerCase() === l.tipo.toLowerCase())
            );
            const units = metricInList ? (metricInList.units || []) : [];
            const targetUnitId = l.selected_unit_id || l.metric_unit_id;
            const matchedUnit = (targetUnitId ? units.find(u => String(u.id) === String(targetUnitId)) : null) || units.find(u => u.unit === l.unidad) || units[0] || null;
            const keysFromList = matchedUnit ? (matchedUnit.json_keys || []) : [];

            cardsMap[sName].metrics.push({
              metric_id: l.metric_id || (metricInList ? metricInList.id : null),
              metric_unit_id: matchedUnit ? matchedUnit.id : (targetUnitId || null),
              selected_unit_id: matchedUnit ? matchedUnit.id : (targetUnitId || null),
              name: l.tipo || (metricInList ? metricInList.name : ''),
              unit: l.unidad || (matchedUnit ? matchedUnit.unit : ''),
              alias: l.alias || '',
              description: l.description || l.descripcion || '',
              descripcion: l.description || l.descripcion || '',
              source_unit: l.source_unit || l.input_mode || 'Normal',
              input_mode: l.source_unit || l.input_mode || 'Normal',
              symbol_image: l.symbol_image || l.icono || (metricInList ? metricInList.symbol_image : '/symbols/default.webp'),
              json_key: l.data_type || '',
              plantilla_id: l.plantilla_id || l.plantilla?.id || l.plantilla_kpi_id || null,
          is_simulated: Boolean(l.is_simulated),
              min_expected: l.min_expected !== null && l.min_expected !== undefined ? String(l.min_expected) : '',
              max_expected: l.max_expected !== null && l.max_expected !== undefined ? String(l.max_expected) : '',
              available_units: units,
              available_keys: keysFromList
            });
          });
          loadedCards = Object.values(cardsMap);
        }

        setSensorCards(loadedCards);

        setProtocolo(freshNodo.protocolo ?? 'mqtt');
        setUrlApi(freshNodo.url_api ?? '');
        setApplicationKey(freshNodo.application_key ?? '');
        setApiKey(freshNodo.api_key ?? '');
        setBroker(freshNodo.broker ?? '');
        setPort(freshNodo.port != null ? String(freshNodo.port) : '');
        setTopicData(freshNodo.topic_data ?? '');
        setClientId(freshNodo.client_id ?? '');
        setUsername(freshNodo.username ?? '');
        setPassword(freshNodo.password ?? '');
        setShowPassword(false);
        setShowApiKey(false);
        setShowAppKey(false);
        setUseMqttV5(freshNodo.use_mqtt_v5 ?? false);
        setIsSimulated(freshNodo.is_simulated ?? false);
        const loadedSaveSec = freshNodo.save_frequency != null ? Number(freshNodo.save_frequency) : 60;
        const loadedSaveMin = loadedSaveSec === 0 ? 0 : (Math.max(1, Math.min(10, Math.round(loadedSaveSec / 60))) || 1);
        setSaveFrequencyMinutes(String(loadedSaveMin));
        const loadedLiveSec = freshNodo.live_frequency != null ? Number(freshNodo.live_frequency) : 60;
        const loadedLiveMin = Math.max(1, Math.min(10, Math.round(loadedLiveSec / 60))) || 1;
        setLiveFrequencyMinutes(String(loadedLiveMin));
        setInstabilityAlertInterval(freshNodo.instability_alert_interval != null ? String(freshNodo.instability_alert_interval) : '300');

        setInitialState({
          nombreNodo: freshNodo.nombre_es || freshNodo.nombre || '',
          serialNumber: freshNodo.serial_number || '',
          estadoNodo: freshNodo.estado !== false && freshNodo.estado !== 0,
          ubicacionId: freshNodo.ubicacion_id != null ? String(freshNodo.ubicacion_id) : '',
          categoria: freshNodo.categoria_es || freshNodo.categoria || '',
          sensorCards: JSON.parse(JSON.stringify(loadedCards)),
          protocolo: freshNodo.protocolo ?? 'mqtt',
          urlApi: freshNodo.url_api ?? '',
          applicationKey: freshNodo.application_key ?? '',
          apiKey: freshNodo.api_key ?? '',
          broker: freshNodo.broker ?? '',
          port: freshNodo.port != null ? String(freshNodo.port) : '',
          topicData: freshNodo.topic_data ?? '',
          clientId: freshNodo.client_id ?? '',
          username: freshNodo.username ?? '',
          password: freshNodo.password ?? '',
          useMqttV5: freshNodo.use_mqtt_v5 ?? false,
          isSimulated: freshNodo.is_simulated ?? false,
          saveFrequencyMinutes: String(loadedSaveMin),
          liveFrequencyMinutes: String(loadedLiveMin),
          instabilityAlertInterval: freshNodo.instability_alert_interval != null ? String(freshNodo.instability_alert_interval) : '300'
        });

        setMostrarFormulario(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      })
      .catch(err => {
        console.error('Error loading node for edit:', err);
        // Fallback to list data if individual fetch fails
        setEditandoId(nodo.id);
        setNombreNodo(nodo.nombre_es || nodo.nombre || '');
        setSerialNumber(nodo.serial_number || '');
        setEstadoNodo(nodo.estado !== false && nodo.estado !== 0);
        setUbicacionId(nodo.ubicacion_id != null ? String(nodo.ubicacion_id) : '');
        setSelectedUserId(nodo.user_id != null ? String(nodo.user_id) : '');
        setCategoria(nodo.categoria_es || nodo.categoria || '');
        const fallbackLecturas = (nodo.lecturas && nodo.lecturas.length > 0)
          ? nodo.lecturas.map(l => ({ sensor: l.sensor || 'Sensor Integrado', data_type: l.data_type, tipo: l.tipo_es || l.tipo, unidad: l.unidad }))
          : [{ sensor: '', data_type: '', tipo: 'Temperatura', unidad: '°C' }];
        setLecturas(fallbackLecturas);
        setProtocolo(nodo.protocolo ?? 'mqtt');
        setUrlApi(nodo.url_api ?? '');
        setApplicationKey(nodo.application_key ?? '');
        setApiKey(nodo.api_key ?? '');
        setBroker(nodo.broker ?? '');
        setPort(nodo.port != null ? String(nodo.port) : '');
        setTopicData(nodo.topic_data ?? '');
        setClientId(nodo.client_id ?? '');
        setUsername(nodo.username ?? '');
        setPassword(nodo.password ?? '');
        setShowPassword(false);
        setShowApiKey(false);
        setShowAppKey(false);
        setUseMqttV5(nodo.use_mqtt_v5 ?? false);
        setIsSimulated(nodo.is_simulated ?? false);
        const fallbackSaveSec = nodo.save_frequency != null ? Number(nodo.save_frequency) : 60;
        const fallbackSaveMin = fallbackSaveSec === 0 ? 0 : (Math.max(1, Math.min(10, Math.round(fallbackSaveSec / 60))) || 1);
        setSaveFrequencyMinutes(String(fallbackSaveMin));
        const fallbackLiveSec = nodo.live_frequency != null ? Number(nodo.live_frequency) : 60;
        setLiveFrequencyMinutes(String(Math.max(1, Math.min(10, Math.round(fallbackLiveSec / 60))) || 1));
        setInstabilityAlertInterval(nodo.instability_alert_interval != null ? String(nodo.instability_alert_interval) : '300');
        setInitialState(null);
        setMostrarFormulario(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
  };

  // Estados para Modal de Purga / Eliminación de Datos
  const [purgeNodeTarget, setPurgeNodeTarget] = useState(null); // node object or 'ALL'
  const [purgeOption, setPurgeOption] = useState('node_all'); // 'all_nodes', 'node_all', 'node_range'
  const [purgeRangeQuick, setPurgeRangeQuick] = useState('24h'); // '24h', '7d', '30d', 'custom'
  const [purgeFromDate, setPurgeFromDate] = useState('');
  const [purgeToDate, setPurgeToDate] = useState('');
  const [isPurging, setIsPurging] = useState(false);

  const abrirModalEliminarNodoOData = (nodo = null) => {
    if (!checkWritePermission()) return;
    setPurgeNodeTarget(nodo);
    setPurgeOption(nodo ? 'node_all' : 'all_nodes');
    setPurgeRangeQuick('24h');
    setPurgeFromDate('');
    setPurgeToDate('');
  };

  const ejecutarTruncateGlobalSistema = async () => {
    if (!checkSuperadminPermission()) return;
    const resConfirm = await Swal.fire({
      title: isEn ? 'TRUNCATE ALL DATA?' : '¿VACIAR (TRUNCATE) TODOS LOS DATOS?',
      html: isEn
        ? '<b>SECURITY WARNING!</b><br/>This action will execute a <b>TRUNCATE</b> permanently deleting all data from the database.<br/><br/>Do you wish to continue?'
        : '<b>¡ADVERTENCIA DE SEGURIDAD!</b><br/>Esta acción ejecutará una orden <b>TRUNCATE</b> eliminando de forma permanente todos los datos de la base de datos.<br/><br/>¿Deseas continuar?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#b91c1c',
      cancelButtonColor: '#374151',
      confirmButtonText: isEn ? 'Yes, TRUNCATE ALL' : 'Sí, VACIAR TODO EL SISTEMA',
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
    });

    if (!resConfirm.isConfirmed) return;

    setIsPurging(true);
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/lecturas/purge`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ purge_type: 'all_nodes' })
      });
      const data = await res.json();
      setIsPurging(false);

      if (res.ok && data.success) {
        setNodosRegistrados([]);
        Swal.fire({
          icon: 'success',
          title: isEn ? 'System Truncated!' : '¡Sistema Vaciado (TRUNCATE)!',
          text: isEn ? 'All data has been permanently deleted from the database.' : 'Todos los datos han sido eliminados de forma permanente de la base de datos.',
          confirmButtonColor: '#ff9f1c'
        });
        loadInitialData();
      } else {
        throw new Error(data.error || data.message || 'Error');
      }
    } catch (err) {
      setIsPurging(false);
      console.error("Error truncating readings and nodes:", err);
      Swal.fire({
        icon: 'error',
        title: isEn ? 'Error' : 'Error al vaciar',
        text: err.message || (isEn ? 'Could not truncate telemetry and nodes tables.' : 'No se pudo vaciar la tabla de nodos y lecturas.'),
        confirmButtonColor: '#ff9f1c'
      });
    }
  };

  const ejecutarPurga = async () => {
    if (purgeOption === 'delete_node') {
      if (!purgeNodeTarget || purgeNodeTarget === 'ALL') return;
      setPurgeNodeTarget(null);
      eliminarNodo(purgeNodeTarget.id);
      return;
    }

    let payload = { purge_type: purgeOption };
    let confirmMsg = '';

    if (purgeOption === 'all_nodes') {
      if (!checkSuperadminPermission()) return;
      confirmMsg = isEn
        ? 'Are you sure you want to TRUNCATE and delete ALL nodes, telemetry readings, and related records in the system? This action cannot be undone.'
        : '¿Estás seguro de que deseas VACIAR (TRUNCATE CASCADE) y borrar TODOS los nodos, lecturas y datos relacionados del sistema? Esta acción no se puede deshacer.';
    } else if (purgeOption === 'node_all') {
      confirmMsg = isEn
        ? `Are you sure you want to delete ALL telemetry readings for node "${purgeNodeTarget?.nombre}"?`
        : `¿Estás seguro de que deseas eliminar TODAS las lecturas de telemetría registradas para el nodo "${purgeNodeTarget?.nombre}"?`;
      payload.node_id = purgeNodeTarget?.id;
    } else if (purgeOption === 'node_range') {
      payload.node_id = purgeNodeTarget?.id;
      let fromStr = purgeFromDate;
      let toStr = purgeToDate;

      if (purgeRangeQuick !== 'custom') {
        const now = new Date();
        let toD = now.toISOString().split('T')[0];
        let fromDObj = new Date();
        if (purgeRangeQuick === '24h') fromDObj.setDate(now.getDate() - 1);
        else if (purgeRangeQuick === '7d') fromDObj.setDate(now.getDate() - 7);
        else if (purgeRangeQuick === '30d') fromDObj.setDate(now.getDate() - 30);
        else if (purgeRangeQuick === 'older_30d') {
          fromDObj.setFullYear(2000, 0, 1);
          const thirtyAgo = new Date();
          thirtyAgo.setDate(now.getDate() - 30);
          toD = thirtyAgo.toISOString().split('T')[0];
        }
        fromStr = fromDObj.toISOString().split('T')[0];
        toStr = toD;
      }

      if (!fromStr && !toStr) {
        Swal.fire({
          icon: 'warning',
          title: isEn ? 'Select dates' : 'Selecciona fechas',
          text: isEn ? 'Please select a date range to proceed with the deletion.' : 'Por favor selecciona un rango de fechas para continuar.'
        });
        return;
      }

      payload.from_date = fromStr;
      payload.to_date = toStr;
      confirmMsg = isEn
        ? `Are you sure you want to delete readings for "${purgeNodeTarget?.nombre}" between ${fromStr || 'beginning'} and ${toStr || 'today'}?`
        : `¿Estás seguro de eliminar las lecturas del nodo "${purgeNodeTarget?.nombre}" registradas entre ${fromStr || 'inicio'} y ${toStr || 'hoy'}?`;
    }

    const resConfirm = await Swal.fire({
      title: isEn ? 'Confirm Purge' : 'Confirmar Purga de Lecturas',
      text: confirmMsg,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#374151',
      confirmButtonText: isEn ? 'Yes, purge data' : 'Sí, eliminar datos',
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
    });

    if (!resConfirm.isConfirmed) return;

    setIsPurging(true);
    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/lecturas/purge`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload)
      });
      const data = await res.json();
      setIsPurging(false);

      if (res.ok && data.success) {
        try {
          localStorage.setItem('iot_purge_event', JSON.stringify({
            nodeId: purgeNodeTarget?.id,
            serialNumber: purgeNodeTarget?.serial_number,
            t: Date.now()
          }));
        } catch (_) {}
        setPurgeNodeTarget(null);
        if (purgeOption === 'all_nodes') {
          setNodosRegistrados([]);
        }
        Swal.fire({
          icon: 'success',
          title: isEn ? 'Data Purged!' : '¡Datos Purgados!',
          text: data.message || (isEn ? 'Readings deleted successfully.' : 'Lecturas eliminadas exitosamente.'),
          confirmButtonColor: '#ff9f1c'
        });
        loadInitialData();
      } else {
        throw new Error(data.error || data.message || 'Error');
      }
    } catch (err) {
      setIsPurging(false);
      console.error("Error purging readings:", err);
      Swal.fire({
        icon: 'error',
        title: isEn ? 'Error' : 'Error al purgar',
        text: err.message || (isEn ? 'Could not purge readings.' : 'No se pudo purgar las lecturas.'),
        confirmButtonColor: '#ff9f1c'
      });
    }
  };

  const eliminarNodo = (id) => {
    if (!checkWritePermission()) return;
    Swal.fire({
      title: isEn ? 'Are you sure?' : '¿Estás seguro?',
      text: isEn ? 'This action cannot be undone and will unlink this node from the system.' : 'Esta acción no se puede deshacer y desvinculará este nodo del sistema.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#374151',
      confirmButtonText: isEn ? 'Yes, delete' : 'Sí, eliminar',
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        // API DELETE
        fetchWithAuth(`${API_BASE_URL}/nodos/${id}`, { method: 'DELETE' })
          .then(() => {
            const listaActualizada = nodosRegistrados.filter(nodo => nodo.id !== id);
            setNodosRegistrados(listaActualizada);

            Swal.fire({
              icon: 'success',
              title: isEn ? 'Deleted!' : '¡Eliminado!',
              text: isEn ? 'The node has been removed from the system.' : 'El nodo ha sido removido del sistema.',
              confirmButtonColor: '#ff9f1c'
            });

            if (editandoId === id) {
              cerrarFormulario();
            }
          })
          .catch(err => {
            console.error("Error deleting node:", err);
            Swal.fire({
              icon: 'error',
              title: isEn ? 'Network Error' : 'Error de Red',
              text: isEn ? 'Could not delete node in database.' : 'No se pudo eliminar el nodo en la base de datos.',
              confirmButtonColor: '#ff9f1c'
            });
          });
      }
    });
  };


  const limpiarFormulario = () => {
    setEditandoId(null);
    setNombreNodo('');
    setSerialNumber('');
    setEstadoNodo(true);
    setUbicacionId('');
    setCategoria('');
    setLecturas([]);
    setSensorCards([]);
    setProtocolo('mqtt');
    setUrlApi('');
    setApplicationKey('');
    setApiKey('');
    setBroker('');
    setPort('');
    setTopicData('');
    setClientId('');
    setUsername('');
    setPassword('');
    setShowPassword(false);
    setShowApiKey(false);
    setShowAppKey(false);
    setUseMqttV5(false);
    setIsSimulated(false);
    setSaveFrequencyMinutes('1');
    setLiveFrequencyMinutes('1');
    setInstabilityAlertInterval('300');
    setInitialState(null);

    // Resetear el scroll al inicio superior de la página
    try {
      window.scrollTo({ top: 0, behavior: 'smooth' });
      document.documentElement.scrollTop = 0;
      document.body.scrollTop = 0;
      const mainContainer = document.querySelector('.admin-content') || document.querySelector('.admin-main') || document.querySelector('.admin-page-container') || document.querySelector('main');
      if (mainContainer) {
        mainContainer.scrollTo({ top: 0, behavior: 'smooth' });
        mainContainer.scrollTop = 0;
      }
    } catch (_) { }
  };

  const handleCambiarAProtocoloMqtt = async () => {
    if (protocolo === 'mqtt') return;

    const res = await Swal.fire({
      title: isEn ? 'Switch to MQTT Broker?' : '¿Cambiar a Broker MQTT?',
      html: isEn
        ? 'Switching protocol will clear all configured <b>API REST</b> parameters.<br/><br/>Do you want to continue?'
        : 'Al cambiar al protocolo <b>Broker MQTT</b> se borrarán los parámetros configurados de la <b>API REST</b>.<br/><br/>¿Deseas continuar?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#2563eb',
      cancelButtonColor: '#64748b',
      confirmButtonText: isEn ? 'Yes, continue' : 'Sí, continuar',
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
    });

    if (res.isConfirmed) {
      setUrlApi('');
      setApplicationKey('');
      setApiKey('');
      setShowApiKey(false);
      setShowAppKey(false);
      setProtocolo('mqtt');
    }
  };

  const handleCambiarAProtocoloApiRest = async () => {
    if (protocolo === 'api_rest') return;

    const res = await Swal.fire({
      title: isEn ? 'Switch to API REST?' : '¿Cambiar a API REST?',
      html: isEn
        ? 'Switching protocol will clear all configured <b>MQTT Broker</b> parameters.<br/><br/>Do you want to continue?'
        : 'Al cambiar al protocolo <b>API REST</b> se borrarán los parámetros configurados del <b>Broker MQTT</b>.<br/><br/>¿Deseas continuar?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#059669',
      cancelButtonColor: '#64748b',
      confirmButtonText: isEn ? 'Yes, continue' : 'Sí, continuar',
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
    });

    if (res.isConfirmed) {
      setBroker('');
      setPort('');
      setTopicData('');
      setClientId('');
      setUsername('');
      setPassword('');
      setShowPassword(false);
      setProtocolo('api_rest');
    }
  };

  const obtenerCambiosDetallados = () => {
    if (!initialState) return '';
    const cambios = [];

    const labelNombre = isEn ? 'Name' : 'Nombre';
    const labelSerial = isEn ? 'Serial' : 'Serial';
    const labelEstado = isEn ? 'Node Status' : 'Estado del Nodo';
    const labelUbicacion = isEn ? 'Location' : 'Ubicación';
    const labelCategoria = isEn ? 'Category' : 'Categoría';
    const labelProtocolo = isEn ? 'Protocol' : 'Protocolo';
    const labelUrlApi = isEn ? 'External API URL' : 'URL de API Externa';
    const labelAppKey = isEn ? 'Application Key' : 'Application Key';
    const labelApiKey = isEn ? 'API Key' : 'API Key';
    const labelBroker = isEn ? 'Broker' : 'Broker';
    const labelPuerto = isEn ? 'Port' : 'Puerto';
    const labelTopic = isEn ? 'MQTT Topic' : 'Topic MQTT';
    const labelClient = isEn ? 'Client ID' : 'Client ID';
    const labelUser = isEn ? 'MQTT User' : 'Usuario MQTT';
    const labelPass = isEn ? 'MQTT Password' : 'Clave MQTT';
    const labelV5 = isEn ? 'MQTT v5' : 'MQTT v5';
    const labelSim = isEn ? 'Simulated' : 'Simulado';
    const labelFrec = isEn ? 'Save Freq.' : 'Frec. Guardado';
    const labelLiveFrec = isEn ? 'Live Frec.' : 'Frec. en Vivo';
    const labelAlert = isEn ? 'Alert Frec.' : 'Frec. Alerta';
    const labelMetricas = isEn ? 'Metrics' : 'Métricas';

    const textEmpty = isEn ? '(empty)' : '(vacío)';
    const textAuto = isEn ? '(automatic)' : '(automático)';
    const textYes = isEn ? 'Yes' : 'Sí';
    const textNo = isEn ? 'No' : 'No';
    const textPublic = isEn ? 'Enabled' : 'Habilitado';
    const textHidden = isEn ? 'Disabled' : 'Deshabilitado';

    if (Boolean(estadoNodo) !== Boolean(initialState.estadoNodo)) {
      const estadoAntes = initialState.estadoNodo ? textPublic : textHidden;
      const estadoDespues = estadoNodo ? textPublic : textHidden;
      cambios.push(`<b>${labelEstado}:</b> ${estadoAntes} &rarr; ${estadoDespues}`);
    }
    if (nombreNodo !== initialState.nombreNodo) cambios.push(`<b>${labelNombre}:</b> ${initialState.nombreNodo || textEmpty} &rarr; ${nombreNodo}`);
    if (serialNumber !== initialState.serialNumber) cambios.push(`<b>${labelSerial}:</b> ${initialState.serialNumber || textEmpty} &rarr; ${serialNumber}`);
    if (String(ubicacionId) !== String(initialState.ubicacionId)) {
      const ubiAntes = ubicaciones.find(u => String(u.id) === String(initialState.ubicacionId))?.nombre || textEmpty;
      const ubiDespues = ubicaciones.find(u => String(u.id) === String(ubicacionId))?.nombre || textEmpty;
      cambios.push(`<b>${labelUbicacion}:</b> ${ubiAntes} &rarr; ${ubiDespues}`);
    }
    if (categoria !== initialState.categoria) cambios.push(`<b>${labelCategoria}:</b> ${initialState.categoria || textEmpty} &rarr; ${categoria}`);

    if (protocolo !== initialState.protocolo) {
      const pAntes = initialState.protocolo === 'api_rest' ? 'API REST (HTTP)' : 'Broker MQTT';
      const pDespues = protocolo === 'api_rest' ? 'API REST (HTTP)' : 'Broker MQTT';
      cambios.push(`<b>${labelProtocolo}:</b> ${pAntes} &rarr; ${pDespues}`);
    }
    if (urlApi !== initialState.urlApi) cambios.push(`<b>${labelUrlApi}:</b> ${initialState.urlApi || textEmpty} &rarr; ${urlApi || textEmpty}`);
    if (applicationKey !== initialState.applicationKey) cambios.push(`<b>${labelAppKey}:</b> ${(initialState.applicationKey ? '****' : textEmpty)} &rarr; ${(applicationKey ? '****' : textEmpty)}`);
    if (apiKey !== initialState.apiKey) cambios.push(`<b>${labelApiKey}:</b> ${(initialState.apiKey ? '****' : textEmpty)} &rarr; ${(apiKey ? '****' : textEmpty)}`);
    if (broker !== initialState.broker) cambios.push(`<b>${labelBroker}:</b> ${initialState.broker} &rarr; ${broker}`);
    if (String(port) !== String(initialState.port)) cambios.push(`<b>${labelPuerto}:</b> ${initialState.port} &rarr; ${port}`);
    if (topicData !== initialState.topicData) cambios.push(`<b>${labelTopic}:</b> ${initialState.topicData} &rarr; ${topicData}`);
    if (clientId !== initialState.clientId) cambios.push(`<b>${labelClient}:</b> ${initialState.clientId || textAuto} &rarr; ${clientId || textAuto}`);
    if (username !== initialState.username) cambios.push(`<b>${labelUser}:</b> ${initialState.username || textEmpty} &rarr; ${username || textEmpty}`);
    if (password !== initialState.password) cambios.push(`<b>${labelPass}:</b> ${(initialState.password ? '****' : textEmpty)} &rarr; ${(password ? '****' : textEmpty)}`);

    if (saveFrequencyMinutes !== initialState.saveFrequencyMinutes) {
      const oldFrec = initialState.saveFrequencyMinutes === '0' ? (isEn ? '0 min (Never save / Live only)' : '0 min (Sin guardado en BD / Solo en vivo)') : `${initialState.saveFrequencyMinutes || '1'} min`;
      const newFrec = saveFrequencyMinutes === '0' ? (isEn ? '0 min (Never save / Live only)' : '0 min (Sin guardado en BD / Solo en vivo)') : `${saveFrequencyMinutes || '1'} min`;
      cambios.push(`<b>${labelFrec}:</b> ${oldFrec} &rarr; ${newFrec}`);
    }
    if (liveFrequencyMinutes !== initialState.liveFrequencyMinutes) cambios.push(`<b>${labelLiveFrec}:</b> ${initialState.liveFrequencyMinutes || '1'} min &rarr; ${liveFrequencyMinutes || '1'} min`);
    if (instabilityAlertInterval !== initialState.instabilityAlertInterval) cambios.push(`<b>${labelAlert}:</b> ${initialState.instabilityAlertInterval}s &rarr; ${instabilityAlertInterval}s`);

    if (JSON.stringify(sensorCards) !== JSON.stringify(initialState.sensorCards)) {
      const msgMetricas = isEn
        ? `Sensors & Metrics updated (${(initialState.sensorCards || []).length} sensors &rarr; ${sensorCards.length} sensors)`
        : `Sensores y Métricas actualizados (${(initialState.sensorCards || []).length} sensores &rarr; ${sensorCards.length} sensores)`;
      cambios.push(`<b>${labelMetricas}:</b> ${msgMetricas}`);
    }

    if (cambios.length === 0) return '';

    const headerTitle = isEn ? 'Registered changes (BEFORE &rarr; AFTER):' : 'Cambios registrados (ANTES &rarr; DESPUÉS):';
    return `<div style="text-align: left; font-size: 0.9rem; max-height: 200px; overflow-y: auto; background: #f8fafc; padding: 12px; border-radius: 8px; border: 1px solid #e2e8f0; margin-top: 10px;">
      <p style="font-weight: 600; margin-bottom: 8px; color: #0f172a;">${headerTitle}</p>
      <ul style="margin: 0; padding-left: 20px; color: #334155;">
        ${cambios.map(c => `<li style="margin-bottom: 4px;">${c}</li>`).join('')}
      </ul>
    </div>`;
  };

  const confirmarCerrar = () => {
    let tieneCambios = false;
    if (editandoId !== null && initialState) {
      const isCardsSame = JSON.stringify(sensorCards) === JSON.stringify(initialState.sensorCards);
      tieneCambios =
        Boolean(estadoNodo) !== Boolean(initialState.estadoNodo) ||
        nombreNodo !== initialState.nombreNodo ||
        serialNumber !== initialState.serialNumber ||
        String(ubicacionId) !== String(initialState.ubicacionId) ||
        categoria !== initialState.categoria ||
        protocolo !== initialState.protocolo ||
        urlApi !== initialState.urlApi ||
        applicationKey !== initialState.applicationKey ||
        apiKey !== initialState.apiKey ||
        broker !== initialState.broker ||
        String(port) !== String(initialState.port) ||
        topicData !== initialState.topicData ||
        clientId !== initialState.clientId ||
        username !== initialState.username ||
        password !== initialState.password ||
        useMqttV5 !== initialState.useMqttV5 ||
        isSimulated !== initialState.isSimulated ||
        saveFrequencyMinutes !== initialState.saveFrequencyMinutes ||
        liveFrequencyMinutes !== initialState.liveFrequencyMinutes ||
        instabilityAlertInterval !== initialState.instabilityAlertInterval ||
        !isCardsSame;
    } else {
      tieneCambios = nombreNodo.trim() !== '' || serialNumber.trim() !== '' || ubicacionId !== '' || categoria !== '' || (sensorCards && sensorCards.length > 0);
    }

    if (tieneCambios) {
      const cambiosHtml = editandoId ? obtenerCambiosDetallados() : '';
      Swal.fire({
        title: t("common.discard_title", isEn ? "Discard changes?" : "¿Descartar cambios?"),
        html: `${t("common.discard_text", isEn ? "There are unsaved form data. If you leave, unsaved changes will be lost." : "Hay datos en el formulario. Si sales, se perderán los cambios no guardados.")}<br/>${cambiosHtml}`,
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#4b5563',
        confirmButtonText: t("common.yes_exit", isEn ? "Yes, leave" : "Sí, salir"),
        cancelButtonText: t("common.keep_editing", isEn ? "Keep editing" : "Seguir editando")
      }).then((result) => {
        if (result.isConfirmed) {
          cerrarFormulario();
        }
      });
    } else {
      cerrarFormulario();
    }
  };

  const cerrarFormulario = () => {
    limpiarFormulario();
    setMostrarFormulario(false);
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('accion');
    newParams.delete('editar');
    setSearchParams(newParams, { replace: true });
  };

  const abrirCreacion = () => {
    if (!checkWritePermission()) return;
    setLoadingForm(true);
    limpiarFormulario();
    if (categoriaFiltro) {
      setCategoria(categoriaFiltro);
    }
    setMostrarFormulario(true);
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('editar');
    setLoadingForm(true);
    newParams.set('accion', 'crear');
    setSearchParams(newParams);
    setTimeout(() => setLoadingForm(false), 180);
  };

  // Helper to construct dynamic button text
  const obtenerTextoFiltro = () => {
    const filtrosActivos = [];
    if (filtroUbicacion) {
      const u = ubicaciones.find(x => x.id.toString() === filtroUbicacion.toString());
      if (u) filtrosActivos.push(u.nombre);
    }
    if (filtroCategoria) {
      filtrosActivos.push(filtroCategoria);
    }
    if (ordenFecha === 'asc') {
      filtrosActivos.push('Antiguos');
    } else if (ordenFecha === 'desc') {
      filtrosActivos.push('Recientes');
    } else if (ordenFecha === 'name_asc') {
      filtrosActivos.push('A-Z');
    } else if (ordenFecha === 'name_desc') {
      filtrosActivos.push('Z-A');
    }
    return filtrosActivos.join(' • ');
  };



  // Filtrado y Ordenamiento Dinámico de Nodos
  const nodosFiltrados = useMemo(() => {
    return nodosRegistrados
      .filter(n => {
        const matchBusqueda = (n.nombre || '').toLowerCase().includes(busqueda.toLowerCase()) ||
          (n.serial_number || '').toLowerCase().includes(busqueda.toLowerCase());

        const matchUbi = filtroUbicacion ? n.ubicacion_id.toString() === filtroUbicacion.toString() : true;
        const matchCat = filtroCategoria
          ? n.categoria === filtroCategoria
          : (categoriaFiltro ? n.categoria?.toLowerCase() === categoriaFiltro.toLowerCase() : true);

        return matchBusqueda && matchUbi && matchCat;
      })
      .sort((nodeA, nodeB) => {
        if (ordenFecha === 'name_asc') return (nodeA.nombre || '').localeCompare(nodeB.nombre || '');
        if (ordenFecha === 'name_desc') return (nodeB.nombre || '').localeCompare(nodeA.nombre || '');
        if (ordenFecha === 'asc') return Number(nodeA.id) - Number(nodeB.id);
        return Number(nodeB.id) - Number(nodeA.id);
      });
  }, [nodosRegistrados, busqueda, filtroUbicacion, filtroCategoria, categoriaFiltro, ordenFecha]);

  const totalPages = Math.ceil(nodosFiltrados.length / itemsPerPage) || 1;

  const paginatedNodos = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return nodosFiltrados.slice(start, start + itemsPerPage);
  }, [nodosFiltrados, currentPage, itemsPerPage]);

  return (
    <div className="iot-container">

      {/* MODO FORMULARIO: REGISTRO / EDICIÓN */}
                      <style>{`
                        .node-card, .node-card:hover,
                        .node-card-v2, .node-card-v2:hover,
                        .node-card-item, .node-card-item:hover,
                        .node-card-actions-v2 button, .node-card-actions-v2 button:hover {
                          transform: none !important;
                          transition: none !important;
                        }
                      `}</style>
                      {loadingForm && <AdminLoader />}
      {mostrarFormulario ? (
        <div>
          {/* ── Cabecera del formulario ── */}
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1.75rem', paddingBottom: '1.25rem', borderBottom: '1px solid #f1f5f9' }}>

            {/* Título con icono */}
            <h2 className="iot-title" style={{ margin: 0 }}>
              {editandoId ? (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="22" height="22" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '8px', color: '#262626' }}>
                  <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                  <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                </svg>
              ) : (
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="22" height="22" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '8px', color: '#262626' }}>
                  <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                </svg>
              )}
              {editandoId ? (isEn ? 'Modify Sensor Node' : 'Modificar Nodo Sensor') : (isEn ? 'Register New Node' : 'Registrar Nuevo Nodo')}
            </h2>

            {/* Botón volver con flecha SVG */}
            <button
              onClick={confirmarCerrar}
              className="navy-btn-outline"
              style={{ display: 'inline-flex', alignItems: 'center', gap: '8px' }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              {isEn ? 'Back to List' : 'Volver al Listado'}
            </button>
          </div>


          <form onSubmit={handleSubmit} autoComplete="off" onKeyDown={(e) => { if (e.key === 'Enter' && e.target.tagName === 'INPUT') e.preventDefault(); }} className="space-y-6">

            {/* 1. Datos Generales */}
            <div className="form-section-title" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: '12px' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <span className="title-number">01</span>
                <h4>{isEn ? 'General Device Information' : 'Información General del Dispositivo'}</h4>
              </div>

              {/* Check de Habilitado / Deshabilitado para Visibilidad Pública (columna estado) */}
              <label
                style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '8px',
                  padding: '6px 14px',
                  borderRadius: 0,
                  border: `1.5px solid ${estadoNodo ? '#94C11F' : '#cbd5e1'}`,
                  backgroundColor: estadoNodo ? '#f7fee7' : '#f8fafc',
                  color: estadoNodo ? '#3f6212' : '#64748b',
                  fontWeight: 700,
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  userSelect: 'none',
                  transition: 'all 0.2s ease',
                  boxShadow: estadoNodo ? '0 2px 8px rgba(148, 193, 31, 0.2)' : 'none'
                }}
                title={isEn ? 'Nodes marked as disabled will not appear on public interfaces.' : 'Los nodos deshabilitados no aparecerán en las interfaces públicas.'}
              >
                <input
                  type="checkbox"
                  checked={estadoNodo}
                  onChange={(e) => setEstadoNodo(e.target.checked)}
                  style={{
                    accentColor: '#94C11F',
                    width: '16px',
                    height: '16px',
                    cursor: 'pointer'
                  }}
                />
                <span style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                  <span style={{
                    width: '8px',
                    height: '8px',
                    borderRadius: '50%',
                    backgroundColor: estadoNodo ? '#94C11F' : '#94a3b8',
                    display: 'inline-block'
                  }} />
                  {isEn ? 'Enable/Disable Node' : 'Habilitar/Deshabilitar Nodo'}
                </span>
              </label>
            </div>
            <div className="iot-section-box iot-grid" style={{ position: 'relative', zIndex: isStudentDropdownOpen ? 100 : 'auto' }}>
              <div>
                <label className="iot-label">{isEn ? 'Station / Node Name' : 'Nombre de la Estación / Nodo'}</label>
                <input
                  type="text"
                  value={nombreNodo}
                  onChange={(e) => setNombreNodo(e.target.value)}
                  placeholder={isEn ? 'FCVT Weather Station' : 'Estación Meteorológica FCVT'}
                  className="iot-input"
                />
              </div>
              <div>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '4px' }}>
                  <label className="iot-label" style={{ margin: 0 }}>
                    {isEn ? 'Serial Number / Unique Node ID' : 'Número de Serie / ID Único del Nodo'}
                  </label>
                  {!serialNumber && (
                    <button
                      type="button"
                      onClick={() => {
                        const prefix = protocolo === 'api_rest' ? 'REST' : 'NODE';
                        const randomId = `${prefix}-${Math.random().toString(36).substring(2, 8).toUpperCase()}`;
                        setSerialNumber(randomId);
                      }}
                      style={{ background: 'transparent', border: 'none', color: '#2563eb', fontSize: '0.78rem', fontWeight: 700, cursor: 'pointer', textDecoration: 'none', display: 'inline-flex', alignItems: 'center', gap: '4px' }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                        <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                      </svg>
                      <span>{isEn ? 'Auto-generate ID' : 'Generar ID Automático'}</span>
                    </button>
                  )}
                </div>
                <input
                  type="text"
                  value={serialNumber}
                  onChange={(e) => setSerialNumber(e.target.value)}
                  placeholder={protocolo === 'api_rest' ? (isEn ? "e.g. AMBIENT-WS2902-01 or REST-8A3F" : "ej. AMBIENT-WS2902-01 o REST-8A3F") : "ej. ESP32-WROOM-01"}
                  className="iot-input"
                />
              </div>
              <div className="ubi-dropdown-container custom-dropdown-container">
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <div style={{ flex: 1, position: 'relative' }}>
                    <div
                      className={`custom-dropdown-input ${isUbiDropdownOpen ? 'active' : ''} ${!ubicacionId ? 'empty' : ''}`}
                      onClick={() => setIsUbiDropdownOpen(!isUbiDropdownOpen)}
                    >
                      <span style={{ display: 'flex', alignItems: 'center' }}>
                        <span style={{ color: '#64748b', marginRight: '6px', fontWeight: '800', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{isEn ? 'CAMPUS LOCATION:' : 'UBICACIÓN GEOGRÁFICA CAMPUS:'}</span>
                        <span style={{ fontWeight: '600', color: ubicacionId ? '#0f172a' : '#94a3b8' }}>
                          {ubicacionId ? ubicaciones.find(u => u.id == ubicacionId)?.nombre : (isEn ? '-- Select --' : '-- Seleccionar --')}
                        </span>
                      </span>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ transform: isUbiDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', color: '#64748b' }}>
                        <polyline points="6 9 12 15 18 9"></polyline>
                      </svg>
                    </div>
                    {isUbiDropdownOpen && (
                      <div className="custom-dropdown-menu">
                        {ubicaciones.map((u) => (
                          <div
                            key={u.id}
                            className={`custom-dropdown-item ${ubicacionId == u.id ? 'selected' : ''}`}
                            onClick={() => { setUbicacionId(u.id); setIsUbiDropdownOpen(false); }}
                          >
                            {u.nombre}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {!isStudentUser && (
                  <button
                    type="button"
                    onClick={() => setShowModalUbicacion(true)}
                    className="btn-add-inline"
                    title={isEn ? "Add new location" : "Añadir nueva ubicación"}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="16" height="16">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </button>
                  )}
                </div>
              </div>
              <div className="cat-dropdown-container custom-dropdown-container">
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <div style={{ flex: 1, position: 'relative' }}>
                    <div
                      className={`custom-dropdown-input ${isCatDropdownOpen ? 'active' : ''} ${!categoria ? 'empty' : ''}`}
                      onClick={() => setIsCatDropdownOpen(!isCatDropdownOpen)}
                    >
                      <span style={{ display: 'flex', alignItems: 'center' }}>
                        <span style={{ color: '#64748b', marginRight: '6px', fontWeight: '800', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{isEn ? 'RESEARCH LINE (CATEGORY):' : 'LÍNEA DE INVESTIGACIÓN (CATEGORÍA):'}</span>
                        <span style={{ fontWeight: '600', color: categoria ? '#0f172a' : '#94a3b8' }}>
                          {categoria ? categoria : (isEn ? '-- Select --' : '-- Seleccionar --')}
                        </span>
                      </span>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ transform: isCatDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', color: '#64748b' }}>
                        <polyline points="6 9 12 15 18 9"></polyline>
                      </svg>
                    </div>
                    {isCatDropdownOpen && (
                      <div className="custom-dropdown-menu">
                        {categorias.map((c) => (
                          <div
                            key={c.id}
                            className={`custom-dropdown-item ${categoria == c.nombre ? 'selected' : ''}`}
                            onClick={() => { setCategoria(c.nombre); setIsCatDropdownOpen(false); }}
                          >
                            {c.nombre}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                  {!isStudentUser && (
                  <button
                    type="button"
                    onClick={() => setShowModalCategoria(true)}
                    className="btn-add-inline"
                    title={isEn ? "Add new category" : "Añadir nueva categoría"}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="16" height="16">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                  </button>
                  )}
                </div>
              </div>
              {/* Frecuencia de Guardado en BD (Minutos 0-10) */}
              <div className="custom-dropdown-container">
                <div style={{ position: 'relative' }}>
                  <label className="iot-label" style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: '800', letterSpacing: '0.06em', marginBottom: '6px', display: 'block' }}>
                    {isEn ? 'DB SAVE FREQUENCY (MINUTES, 0 - 10):' : 'FRECUENCIA DE GUARDADO EN BD (MINUTOS, 0 - 10):'}
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input
                      type="number"
                      min="0"
                      max="10"
                      step="1"
                      value={saveFrequencyMinutes}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '') {
                          setSaveFrequencyMinutes('');
                        } else {
                          const num = parseInt(val, 10);
                          if (!isNaN(num)) {
                            const clamped = Math.max(0, Math.min(10, num));
                            setSaveFrequencyMinutes(String(clamped));
                            const newSaveSec = clamped * 60;
                            if (clamped > 0 && parseInt(instabilityAlertInterval, 10) < newSaveSec) {
                              setInstabilityAlertInterval(String(newSaveSec));
                            }
                          }
                        }
                      }}
                      onBlur={() => {
                        if (saveFrequencyMinutes === '' || isNaN(parseInt(saveFrequencyMinutes, 10))) {
                          setSaveFrequencyMinutes('1');
                          if (parseInt(instabilityAlertInterval, 10) < 60) {
                            setInstabilityAlertInterval('60');
                          }
                        }
                      }}
                      placeholder="1"
                      className="iot-input"
                      style={{ flex: 1, padding: '8px 12px', fontWeight: '700', borderRadius: '10px' }}
                    />
                    <span style={{
                      fontSize: '0.82rem',
                      fontWeight: '700',
                      color: parseInt(saveFrequencyMinutes, 10) === 0 ? '#b45309' : '#16a34a',
                      background: parseInt(saveFrequencyMinutes, 10) === 0 ? '#fef3c7' : '#f0fdf4',
                      padding: '8px 14px',
                      borderRadius: '10px',
                      border: parseInt(saveFrequencyMinutes, 10) === 0 ? '1.5px solid #fde68a' : '1.5px solid #bbf7d0',
                      whiteSpace: 'nowrap'
                    }}>
                      {parseInt(saveFrequencyMinutes, 10) === 0
                        ? (isEn ? '0 sec (Never save / Live only)' : '0 seg (Nunca guardar / Solo en vivo)')
                        : `= ${((parseInt(saveFrequencyMinutes, 10) || 1) * 60)} ${isEn ? 'sec' : 'seg'}`}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px', display: 'block', fontStyle: 'italic' }}>
                    {parseInt(saveFrequencyMinutes, 10) === 0 ? (
                      <strong style={{ color: '#d97706' }}>
                        {isEn
                          ? '⚠️ 0 = Real-time monitoring only. Readings will NEVER be saved to the database (ideal for tests / simulations).'
                          : '⚠️ 0 = Monitoreo solo en tiempo real. NO se guardarán lecturas en la base de datos (ideal para pruebas y datos simulados).'}
                      </strong>
                    ) : (
                      isEn
                        ? 'Allowed: 0 to 10 minutes (0 = Never save to DB). Default: 1 minute (60 seconds).'
                        : 'Rango permitido: 0 a 10 minutos (0 = Nunca guardar en BD). Por defecto: 1 minuto (60 segundos).'
                    )}
                  </span>
                </div>
              </div>

              {/* Frecuencia de Transmisión en Vivo (Minutos 1-10) */}
              <div className="custom-dropdown-container" style={{ marginBottom: '12px' }}>
                <div style={{ position: 'relative' }}>
                  <label className="iot-label" style={{ fontSize: '0.72rem', color: '#64748b', textTransform: 'uppercase', fontWeight: '800', letterSpacing: '0.06em', marginBottom: '6px', display: 'block' }}>
                    {isEn ? 'LIVE TRANSMISSION FREQUENCY (MINUTES, 1 - 10):' : 'FRECUENCIA DE TRANSMISIÓN EN VIVO (MINUTOS, 1 - 10):'}
                  </label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                    <input
                      type="number"
                      min="1"
                      max="10"
                      step="1"
                      value={liveFrequencyMinutes}
                      onChange={(e) => {
                        const val = e.target.value;
                        if (val === '') {
                          setLiveFrequencyMinutes('');
                        } else {
                          const num = parseInt(val, 10);
                          if (!isNaN(num)) {
                            const clamped = Math.max(1, Math.min(10, num));
                            setLiveFrequencyMinutes(String(clamped));
                          }
                        }
                      }}
                      onBlur={() => {
                        if (!liveFrequencyMinutes || isNaN(parseInt(liveFrequencyMinutes, 10))) {
                          setLiveFrequencyMinutes('1');
                        }
                      }}
                      placeholder="1"
                      className="iot-input"
                      style={{ flex: 1, padding: '8px 12px', fontWeight: '700', borderRadius: '10px' }}
                    />
                    <span style={{ fontSize: '0.82rem', fontWeight: '700', color: '#2563eb', background: '#eff6ff', padding: '8px 14px', borderRadius: '10px', border: '1.5px solid #bfdbfe', whiteSpace: 'nowrap' }}>
                      = {((parseInt(liveFrequencyMinutes, 10) || 1) * 60)} {isEn ? 'sec' : 'seg'}
                    </span>
                  </div>
                  <span style={{ fontSize: '0.72rem', color: '#64748b', marginTop: '4px', display: 'block', fontStyle: 'italic' }}>
                    {isEn ? 'Optional. Allowed: 1 to 10 minutes. Default: 1 minute (60 seconds).' : 'Opcional. Rango permitido: 1 a 10 minutos. Por defecto: 1 minuto (60 segundos).'}
                  </span>
                </div>
              </div>

              <div className="frec-dropdown-container custom-dropdown-container">
                <div style={{ position: 'relative' }}>
                  <div
                    className={`custom-dropdown-input ${isAlertIntervalDropdownOpen ? 'active' : ''}`}
                    onClick={() => setIsAlertIntervalDropdownOpen(!isAlertIntervalDropdownOpen)}
                  >
                    <span style={{ display: 'flex', alignItems: 'center' }}>
                      <span style={{ color: '#64748b', marginRight: '6px', fontWeight: '800', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em' }}>{isEn ? 'INSTABILITY ALERT EVERY:' : 'ALERTA POR INESTABILIDAD CADA:'}</span>
                      <span style={{ fontWeight: '600', color: '#0f172a' }}>
                        {
                          [
                            { v: '30', l: isEn ? '30 seconds' : '30 segundos' },
                            { v: '60', l: isEn ? '1 minute' : '1 minuto' },
                            { v: '120', l: isEn ? '2 minutes' : '2 minutos' },
                            { v: '180', l: isEn ? '3 minutes' : '3 minutos' },
                            { v: '300', l: isEn ? '5 minutes' : '5 minutos' },
                            { v: '600', l: isEn ? '10 minutes' : '10 minutos' },
                            { v: '1200', l: isEn ? '20 minutes' : '20 minutos' },
                            { v: '1800', l: isEn ? '30 minutes' : '30 minutos' },
                            { v: '3600', l: isEn ? '1 hour' : '1 hora' }
                          ].find(o => o.v === instabilityAlertInterval)?.l || (isEn ? '5 minutes' : '5 minutos')
                        }
                      </span>
                    </span>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ transform: isAlertIntervalDropdownOpen ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s', color: '#64748b' }}>
                      <polyline points="6 9 12 15 18 9"></polyline>
                    </svg>
                  </div>
                  {isAlertIntervalDropdownOpen && (
                    <div className="custom-dropdown-menu">
                      <div className="frec-grid">
                        {[
                          { v: '30', l: isEn ? '30 sec' : '30 seg', sec: 30 },
                          { v: '60', l: isEn ? '1 min' : '1 min', sec: 60 },
                          { v: '120', l: isEn ? '2 min' : '2 min', sec: 120 },
                          { v: '180', l: isEn ? '3 min' : '3 min', sec: 180 },
                          { v: '300', l: isEn ? '5 min' : '5 min', sec: 300 },
                          { v: '600', l: isEn ? '10 min' : '10 min', sec: 600 },
                          { v: '1200', l: isEn ? '20 min' : '20 min', sec: 1200 },
                          { v: '1800', l: isEn ? '30 min' : '30 min', sec: 1800 },
                          { v: '3600', l: isEn ? '1 hour' : '1 hora', sec: 3600 }
                        ]
                          .filter(opt => opt.sec >= ((parseInt(saveFrequencyMinutes, 10) || 0) * 60))
                          .map(opt => (
                            <button
                              key={opt.v}
                              type="button"
                              className={`frec-btn ${instabilityAlertInterval === opt.v ? 'selected' : ''}`}
                              onClick={() => { setInstabilityAlertInterval(opt.v); setIsAlertIntervalDropdownOpen(false); }}
                            >
                              {opt.l}
                            </button>
                          ))}
                      </div>
                    </div>
                  )}
                </div>
              </div>

              {!isStudentUser && (
                <div ref={studentDropdownRef} className="custom-dropdown-container" style={{ position: 'relative', zIndex: isStudentDropdownOpen ? 99999 : 'auto' }}>
                  <style>{`
                    @keyframes student-marquee-slide {
                      0%, 20% { transform: translateX(0%); }
                      50%, 70% { transform: translateX(-35%); }
                      100% { transform: translateX(0%); }
                    }
                  `}</style>
                  <div style={{ position: 'relative' }}>
                    <div
                      className={`custom-dropdown-input ${isStudentDropdownOpen ? 'active' : ''}`}
                      onClick={() => setIsStudentDropdownOpen(!isStudentDropdownOpen)}
                      title={(() => {
                        if (!selectedUserId) return '';
                        const found = estudiantes.find(est => String(est.id) === String(selectedUserId));
                        return found ? found.email : '';
                      })()}
                    >
                      <span style={{ display: 'flex', alignItems: 'center', overflow: 'hidden', whiteSpace: 'nowrap', maxWidth: '100%', flex: 1, minWidth: 0 }}>
                        <span style={{ color: '#64748b', marginRight: '6px', fontWeight: '800', fontSize: '0.72rem', textTransform: 'uppercase', letterSpacing: '0.06em', flexShrink: 0 }}>
                          {isEn ? 'ASSIGNED STUDENT:' : 'ESTUDIANTE ASIGNADO:'}
                        </span>
                        <span style={{ display: 'inline-block', overflow: 'hidden', flex: 1, minWidth: 0 }}>
                          <span
                            style={{
                              display: 'inline-block',
                              fontWeight: '600',
                              color: '#0f172a',
                              whiteSpace: 'nowrap',
                              animation: selectedUserId ? 'student-marquee-slide 7s ease-in-out infinite' : 'none'
                            }}
                          >
                            {(() => {
                              if (!selectedUserId) return isEn ? 'Unassigned (Optional)' : 'Sin asignar (Opcional)';
                              const found = estudiantes.find(est => String(est.id) === String(selectedUserId));
                              return found ? found.name : (isEn ? 'Unassigned (Optional)' : 'Sin asignar (Opcional)');
                            })()}
                          </span>
                        </span>
                      </span>
                      <svg className={`custom-dropdown-arrow ${isStudentDropdownOpen ? 'open' : ''}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <polyline points="6 9 12 15 18 9" />
                      </svg>
                    </div>
                    {isStudentDropdownOpen && (
                      <div className="custom-dropdown-menu" style={{ top: '100%', bottom: 'auto', marginTop: '4px', maxHeight: '210px', overflowY: 'auto', overflowX: 'hidden', animation: 'none', transition: 'none', transform: 'none', zIndex: 99999 }}>
                        <div
                          className={`custom-dropdown-item ${!selectedUserId ? 'selected' : ''}`}
                          onClick={() => { setSelectedUserId(''); setIsStudentDropdownOpen(false); }}
                        >
                          {isEn ? '-- None (Unassigned) --' : '-- Ninguno (Sin asignar) --'}
                        </div>
                        {estudiantes.map(est => (
                          <div
                            key={est.id}
                            className={`custom-dropdown-item ${String(selectedUserId) === String(est.id) ? 'selected' : ''}`}
                            onClick={() => { setSelectedUserId(String(est.id)); setIsStudentDropdownOpen(false); }}
                            title={est.email}
                          >
                            {est.name}
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Credenciales de Conexión MQTT / API REST */}
            <div className="form-section-title mt-6">
              <span className="title-number">02</span>
              <h4>{isEn ? 'Connection Parameters & Protocol' : 'Parámetros y Protocolo de Conexión'}</h4>
            </div>

            <div className="iot-section-box space-y-4">
              {/* Selector de Protocolo de Conexión */}
              <div>
                <label className="iot-label" style={{ marginBottom: '8px', display: 'block', fontWeight: 800 }}>
                  {isEn ? 'Data Ingestion Protocol' : 'Protocolo de Ingesta de Datos'}
                </label>
                <div style={{ display: 'flex', gap: '12px', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    onClick={handleCambiarAProtocoloMqtt}
                    style={{
                      flex: '1 1 200px',
                      padding: '12px 18px',
                      borderRadius: '12px',
                      border: `2px solid ${protocolo === 'mqtt' ? '#2563eb' : '#cbd5e1'}`,
                      background: protocolo === 'mqtt' ? '#eff6ff' : '#ffffff',
                      color: protocolo === 'mqtt' ? '#1e40af' : '#475569',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      transition: 'all 0.2s ease',
                      boxShadow: protocolo === 'mqtt' ? '0 4px 12px rgba(37, 99, 235, 0.12)' : 'none'
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20">
                      <path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5" />
                    </svg>
                    <span>{isEn ? 'MQTT Broker' : 'Broker MQTT'}</span>
                  </button>

                  <button
                    type="button"
                    onClick={handleCambiarAProtocoloApiRest}
                    style={{
                      flex: '1 1 200px',
                      padding: '12px 18px',
                      borderRadius: '12px',
                      border: `2px solid ${protocolo === 'api_rest' ? '#059669' : '#cbd5e1'}`,
                      background: protocolo === 'api_rest' ? '#ecfdf5' : '#ffffff',
                      color: protocolo === 'api_rest' ? '#047857' : '#475569',
                      fontWeight: 800,
                      fontSize: '0.9rem',
                      cursor: 'pointer',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      gap: '8px',
                      transition: 'all 0.2s ease',
                      boxShadow: protocolo === 'api_rest' ? '0 4px 12px rgba(5, 150, 105, 0.12)' : 'none'
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20">
                      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                    </svg>
                    <span>{isEn ? 'API REST (HTTP POST)' : 'API REST (HTTP POST)'}</span>
                  </button>
                </div>
              </div>

              {/* Checkbox de Nodo Simulado */}
              <div style={{
                display: 'flex',
                alignItems: 'center',
                gap: '14px',
                padding: '14px 18px',
                background: isSimulated ? '#f0fdf4' : '#f8fafc',
                border: `1.5px solid ${isSimulated ? '#86efac' : '#cbd5e1'}`,
                borderRadius: '10px',
                transition: 'all 0.2s ease',
                marginTop: '1rem',
                marginBottom: '1rem'
              }}>
                {(() => {
                  const hasAnySimulatedMetric = sensorCards.some(c => (c.metrics || []).some(m => m.is_simulated));
                  return (
                    <>
                      <input
                        type="checkbox"
                        id="isSimulatedCheckbox"
                        checked={isSimulated || hasAnySimulatedMetric}
                        disabled={hasAnySimulatedMetric}
                        onChange={(e) => setIsSimulated(e.target.checked)}
                        title={hasAnySimulatedMetric ? (isEn ? 'There is a metric with simulated data' : 'Existe métrica con datos simulados') : ''}
                        style={{ width: '20px', height: '20px', accentColor: '#16a34a', cursor: hasAnySimulatedMetric ? 'not-allowed' : 'pointer' }}
                      />
                      <label
                        htmlFor="isSimulatedCheckbox"
                        title={hasAnySimulatedMetric ? (isEn ? 'There is a metric with simulated data' : 'Existe métrica con datos simulados') : ''}
                        style={{ cursor: hasAnySimulatedMetric ? 'not-allowed' : 'pointer', margin: 0, display: 'flex', flexDirection: 'column' }}
                      >
                        <span style={{ fontWeight: '700', fontSize: '0.95rem', color: (isSimulated || hasAnySimulatedMetric) ? '#15803d' : '#334155', display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                            <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                          </svg>
                          <span>{isEn ? 'Enable random data for specific metrics' : 'Activar función para recibir datos aleatorios a determinadas métricas'}</span>
                        </span>
                        <span style={{ fontSize: '0.82rem', color: '#64748b' }}>
                          {isEn
                            ? 'When enabled, you can check "Simulate" on individual metrics to generate random values within their min/max range.'
                            : 'Al activarlo, podrás marcar la casilla "Simular" en cada métrica para generar valores aleatorios dentro de su rango mín/máx esperado.'}
                        </span>
                      </label>
                    </>
                  );
                })()}
              </div>

              {/* OPCIÓN 1: MQTT */}
              {protocolo === 'mqtt' && (
                <>
                  <div className="iot-grid">
                    <div>
                      <label className="iot-label">{isEn ? 'MQTT Broker' : 'Broker MQTT'}</label>
                      <input
                        type="text"
                        value={broker}
                        onChange={(e) => setBroker(e.target.value)}
                        placeholder="broker.hivemq.com"
                        className="iot-input"
                      />
                    </div>
                    <div>
                      <label className="iot-label">{isEn ? 'Port' : 'Puerto'}</label>
                      <input
                        type="number"
                        value={port}
                        onChange={(e) => setPort(e.target.value)}
                        placeholder="1883"
                        className="iot-input"
                      />
                    </div>
                    <div>
                      <label className="iot-label">{isEn ? 'MQTT Topic (Data)' : 'Topic MQTT (Datos)'}</label>
                      <input
                        type="text"
                        value={topicData}
                        onChange={(e) => setTopicData(e.target.value)}
                        placeholder="iot_uleam/laboratorio"
                        className="iot-input"
                      />
                    </div>
                    <div>
                      <label className="iot-label">{isEn ? 'Client ID (Optional)' : 'Client ID (Opcional)'}</label>
                      <input
                        type="text"
                        value={clientId}
                        onChange={(e) => setClientId(e.target.value)}
                        placeholder={isEn ? 'Leave empty to generate automatically' : 'Dejar vacío para generar uno automático'}
                        className="iot-input"
                      />
                    </div>
                    <div>
                      <label className="iot-label">{isEn ? 'MQTT Username (Optional)' : 'Usuario MQTT (Opcional)'}</label>
                      <input
                        type="text"
                        name="mqtt_user_config_no_save"
                        value={username}
                        onChange={(e) => setUsername(e.target.value)}
                        placeholder="mqtt-user"
                        className="iot-input"
                        autoComplete="off"
                        autoCapitalize="none"
                        spellCheck="false"
                        data-lpignore="true"
                      />
                    </div>
                    <div>
                      <label className="iot-label">{isEn ? 'MQTT Password (Optional)' : 'Contraseña MQTT (Opcional)'}</label>
                      <div style={{ position: 'relative', width: '100%', marginTop: '0.2rem' }}>
                        <input
                          type="text"
                          name="mqtt_pass_config_no_save"
                          value={password}
                          onChange={(e) => setPassword(e.target.value)}
                          placeholder="••••••••"
                          className="iot-input"
                          autoComplete="off"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          data-bwignore="true"
                          data-form-type="other"
                          style={{
                            marginTop: 0,
                            paddingRight: '2.75rem',
                            WebkitTextSecurity: showPassword ? 'none' : 'disc'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowPassword(!showPassword)}
                          aria-label={showPassword ? (isEn ? "Hide password" : "Ocultar contraseña") : (isEn ? "Show password" : "Mostrar contraseña")}
                          title={showPassword ? (isEn ? "Hide password" : "Ocultar contraseña") : (isEn ? "Show password" : "Mostrar contraseña")}
                          style={{
                            position: 'absolute',
                            right: '0.75rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'none',
                            border: 'none',
                            color: '#64748b',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 2,
                            transition: 'color 0.2s',
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.color = '#0f172a'}
                          onMouseLeave={(e) => e.currentTarget.style.color = '#64748b'}
                        >
                          {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                        </button>
                      </div>
                    </div>
                  </div>

                  <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginTop: '1rem', padding: '12px 16px', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '8px' }}>
                    <input
                      type="checkbox"
                      id="use_mqtt_v5"
                      checked={useMqttV5}
                      onChange={(e) => setUseMqttV5(e.target.checked)}
                      style={{ width: '1.2rem', height: '1.2rem', accentColor: '#0f172a', cursor: 'pointer' }}
                    />
                    <label htmlFor="use_mqtt_v5" className="text-sm font-semibold text-slate-700 cursor-pointer">
                      {isEn ? 'Use MQTT v5 protocol (Uncheck for v3.1.1)' : 'Utilizar protocolo MQTT v5 (Desmarcar para v3.1.1)'}
                    </label>
                  </div>
                </>
              )}

              {/* OPCIÓN 2: API REST (HTTP POST) */}
              {protocolo === 'api_rest' && (
                <div className="space-y-4" style={{ marginTop: '1rem' }}>
                  <div>
                    <label className="iot-label">{isEn ? 'Direct REST API URL' : 'URL Directa de la API REST'}</label>
                    <input
                      type="url"
                      value={urlApi}
                      onChange={(e) => {
                        const val = e.target.value;
                        setUrlApi(val);
                        // Auto-extraer API Key si viene en los parámetros de la URL y no se ha escrito manualmente
                        const mKey = val.match(/[?&](?:api-key|apiKey)=([^&]+)/i);
                        if (mKey && mKey[1] && !apiKey) {
                          setApiKey(mKey[1]);
                        }
                      }}
                      placeholder="https://api.weatherlink.com/v2/current/248106?api-key=... o https://api.servicio-iot.com/v1/..."
                      className="iot-input"
                      autoComplete="off"
                      spellCheck="false"
                    />

                    {/* Detección inteligente de proveedor */}
                    {urlApi.toLowerCase().includes('weatherlink.com') && (
                      <div style={{ padding: '0.75rem 1rem', background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '6px', fontSize: '0.85rem', color: '#1e40af', marginTop: '0.6rem', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <span style={{ fontSize: '1.25rem', lineHeight: 1 }}>🌤️</span>
                        <div>
                          <strong style={{ color: '#1e3a8a' }}>{isEn ? 'Davis WeatherLink Detected' : 'Davis WeatherLink Detectado'}</strong>
                          <div style={{ color: '#2563eb', marginTop: '3px', lineHeight: 1.45 }}>
                            {isEn
                              ? 'Enter your API Secret below. The backend will automatically handle authentication headers (X-Api-Secret) and signature generation.'
                              : 'Ingresa abajo tu API Secret de WeatherLink. El backend generará automáticamente las cabeceras de autenticación y la firma de seguridad.'}
                          </div>
                        </div>
                      </div>
                    )}

                    {urlApi.toLowerCase().includes('ambientweather.net') && (
                      <div style={{ padding: '0.75rem 1rem', background: '#f0fdf4', border: '1px solid #bbf7d0', borderRadius: '6px', fontSize: '0.85rem', color: '#166534', marginTop: '0.6rem', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <span style={{ fontSize: '1.25rem', lineHeight: 1 }}>☁️</span>
                        <div>
                          <strong style={{ color: '#14532d' }}>{isEn ? 'Ambient Weather Detected' : 'Ambient Weather Detectado'}</strong>
                          <div style={{ color: '#15803d', marginTop: '3px', lineHeight: 1.45 }}>
                            {isEn
                              ? 'Enter your Ambient Weather Application Key and API Key.'
                              : 'Ingresa tu Application Key y tu API Key de Ambient Weather.'}
                          </div>
                        </div>
                      </div>
                    )}

                    {urlApi.trim() && !urlApi.toLowerCase().includes('weatherlink.com') && !urlApi.toLowerCase().includes('ambientweather.net') && (
                      <div style={{ padding: '0.75rem 1rem', background: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '6px', fontSize: '0.85rem', color: '#475569', marginTop: '0.6rem', display: 'flex', alignItems: 'flex-start', gap: '10px' }}>
                        <span style={{ fontSize: '1.25rem', lineHeight: 1 }}>🔗</span>
                        <div>
                          <strong style={{ color: '#1e293b' }}>{isEn ? 'Generic REST API Endpoint' : 'API REST Genérica (Petición Directa)'}</strong>
                          <div style={{ color: '#64748b', marginTop: '3px', lineHeight: 1.45 }}>
                            {isEn
                              ? 'The system will query this URL directly. If credentials are included in the URL or not required, you can leave the fields below empty.'
                              : 'El sistema consultará esta URL directamente. Si los parámetros ya están incluidos en el enlace o no requiere claves, puedes dejar los campos inferiores vacíos.'}
                          </div>
                        </div>
                      </div>
                    )}
                  </div>

                  <div className="iot-grid">
                    <div>
                      <label className="iot-label">
                        {urlApi.toLowerCase().includes('weatherlink.com')
                          ? (isEn ? 'API Secret (Required for WeatherLink)' : 'API Secret (Requerido para WeatherLink)')
                          : (urlApi.toLowerCase().includes('ambientweather.net')
                              ? (isEn ? 'Application Key' : 'Application Key')
                              : (isEn ? 'Application Key / API Secret (Optional)' : 'Application Key / API Secret (Opcional)'))}
                      </label>
                      <div style={{ position: 'relative', width: '100%', marginTop: '0.2rem' }}>
                        <input
                          type="text"
                          name="rest_appkey_config_no_save"
                          value={applicationKey}
                          onChange={(e) => setApplicationKey(e.target.value)}
                          placeholder={
                            urlApi.toLowerCase().includes('weatherlink.com')
                              ? (isEn ? 'WeatherLink API Secret' : 'API Secret de WeatherLink')
                              : (isEn ? 'Application Key / Secret' : 'Application Key / Secret')
                          }
                          className="iot-input"
                          autoComplete="off"
                          spellCheck="false"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          data-bwignore="true"
                          data-form-type="other"
                          style={{
                            marginTop: 0,
                            paddingRight: '2.75rem',
                            WebkitTextSecurity: showAppKey ? 'none' : 'disc'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowAppKey(!showAppKey)}
                          aria-label={showAppKey ? (isEn ? "Hide Secret" : "Ocultar") : (isEn ? "Show Secret" : "Mostrar")}
                          title={showAppKey ? (isEn ? "Hide Secret" : "Ocultar") : (isEn ? "Show Secret" : "Mostrar")}
                          style={{
                            position: 'absolute',
                            right: '0.75rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'none',
                            border: 'none',
                            color: '#64748b',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 2,
                            transition: 'color 0.2s',
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.color = '#0f172a'}
                          onMouseLeave={(e) => e.currentTarget.style.color = '#64748b'}
                        >
                          {showAppKey ? <EyeOffIcon /> : <EyeIcon />}
                        </button>
                      </div>
                    </div>
                    <div>
                      <label className="iot-label">
                        {urlApi.toLowerCase().includes('weatherlink.com')
                          ? (isEn ? 'API Key' : 'API Key')
                          : (urlApi.toLowerCase().includes('ambientweather.net')
                              ? (isEn ? 'API Key' : 'API Key')
                              : (isEn ? 'API Key / Token (Optional)' : 'API Key / Token (Opcional)'))}
                      </label>
                      <div style={{ position: 'relative', width: '100%', marginTop: '0.2rem' }}>
                        <input
                          type="text"
                          name="rest_apikey_config_no_save"
                          value={apiKey}
                          onChange={(e) => setApiKey(e.target.value)}
                          placeholder="API Key / Clave de Acceso"
                          className="iot-input"
                          autoComplete="off"
                          spellCheck="false"
                          data-lpignore="true"
                          data-1p-ignore="true"
                          data-bwignore="true"
                          data-form-type="other"
                          style={{
                            marginTop: 0,
                            paddingRight: '2.75rem',
                            WebkitTextSecurity: showApiKey ? 'none' : 'disc'
                          }}
                        />
                        <button
                          type="button"
                          onClick={() => setShowApiKey(!showApiKey)}
                          aria-label={showApiKey ? (isEn ? "Hide API Key" : "Ocultar API Key") : (isEn ? "Show API Key" : "Mostrar API Key")}
                          title={showApiKey ? (isEn ? "Hide API Key" : "Ocultar API Key") : (isEn ? "Show API Key" : "Mostrar API Key")}
                          style={{
                            position: 'absolute',
                            right: '0.75rem',
                            top: '50%',
                            transform: 'translateY(-50%)',
                            background: 'none',
                            border: 'none',
                            color: '#64748b',
                            cursor: 'pointer',
                            padding: '4px',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            zIndex: 2,
                            transition: 'color 0.2s',
                          }}
                          onMouseEnter={(e) => e.currentTarget.style.color = '#0f172a'}
                          onMouseLeave={(e) => e.currentTarget.style.color = '#64748b'}
                        >
                          {showApiKey ? <EyeOffIcon /> : <EyeIcon />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* 3. Parametrización de Sensores y Métricas */}
            <div className="form-section-title mt-6">
              <span className="title-number">03</span>
              <h4>{isEn ? 'Sensors & Metrics Configuration' : 'Configuración de Sensores y Métricas'}</h4>
            </div>

            <div className="iot-section-box space-y-6">
              {/* Selector de Sensores principales y botón de variable individual en la misma línea */}
              <div style={{ background: '#ffffff', padding: '1.25rem 1.5rem', borderRadius: '16px', border: '1.5px solid #cbd5e1', boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)' }}>
                <label className="iot-label" style={{ marginBottom: '4px', fontSize: '0.92rem', fontWeight: 800 }}>
                  {isEn ? 'Assign Sensor Model or Add Variables' : 'Asignar Sensor o Agregar Variables'}
                </label>
                <p style={{ margin: '0 0 12px 0', fontSize: '0.82rem', color: '#64748b', fontWeight: 500 }}>
                  {isEn ? 'Select an existing sensor model (e.g. DHT22) to auto-load metrics, or add individual custom variables directly.' : 'Selecciona un modelo de sensor (ej. DHT22) para cargar sus métricas o agrega variables individuales directamente.'}
                </p>

                <div style={{ display: 'flex', alignItems: 'center', gap: '12px', flexWrap: 'wrap' }}>
                  <div style={{ flex: '1 1 280px', minWidth: '220px' }}>
                    <Combobox
                      options={sensorsList}
                      placeholder={isEn ? 'Type to search physical sensor model (e.g. DHT22, BME280)...' : 'Escribe para buscar modelo de sensor (ej. DHT22, BME280)...'}
                      allowCreate={false}
                      noOptionsMessage={isEn ? "No matching sensors found." : "No se encontró el modelo de sensor."}
                      onChange={(selected) => {
                        if (!selected) return;
                        if (typeof selected === 'object' && !selected.isNew) {
                          handleAddExistingSensor(selected);
                        }
                      }}
                    />
                  </div>

                  <button
                    type="button"
                    className="orange-btn-primary sen-mobile-full"
                    onClick={handleAddCustomVariable}
                    style={{ height: '42px', borderRadius: '10px', fontSize: '0.85rem', whiteSpace: 'nowrap', flexShrink: 0 }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                      <line x1="12" y1="5" x2="12" y2="19" />
                      <line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    <span className="btn-action-text">{isEn ? 'Sensor / Metrics' : 'Sensor / Métricas'}</span>
                  </button>
                </div>
              </div>

              {/* Tarjetas por Sensor */}
              {sensorCards.length === 0 ? (
                <div style={{ textAlign: 'center', padding: '2rem 1rem', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', color: '#64748b' }}>
                  <p style={{ margin: 0, fontWeight: '600', fontSize: '0.92rem' }}>
                    {isEn ? 'No sensors assigned to this node yet.' : 'Aún no has asignado sensores a este nodo.'}
                  </p>
                  <p style={{ margin: '4px 0 0 0', fontSize: '0.82rem', color: '#94a3b8' }}>
                    {isEn ? 'Use the search input above to select an existing sensor model, or click "+ Sensor / Metrics" to configure standalone metrics.' : 'Usa el buscador de arriba para seleccionar un modelo de sensor, o presiona "+ Sensor / Métricas" para parametrizar variables independientes.'}
                  </p>
                </div>
              ) : (
                sensorCards.map((card, cIdx) => (
                  <div key={cIdx} className="sensor-card" style={{ background: '#ffffff', borderRadius: '14px', border: '1.5px solid #cbd5e1', padding: '1.25rem', marginBottom: '1.25rem', boxShadow: '0 4px 12px rgba(15, 23, 42, 0.05)' }}>
                    <div className="sensor-card-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', flexWrap: 'wrap', gap: '10px' }}>
                      <div className="sensor-card-title" style={{ display: 'flex', alignItems: 'center', gap: '8px', flex: 1, flexWrap: 'wrap' }}>
                        {card.is_custom ? (
                          <input
                            type="text"
                            value={card.name}
                            onChange={(e) => {
                              const newName = e.target.value;
                              setSensorCards(prev => {
                                const next = JSON.parse(JSON.stringify(prev));
                                next[cIdx].name = newName;
                                return next;
                              });
                            }}
                            onBlur={(e) => {
                              const typedName = e.target.value.trim();
                              if (typedName && !card.sensor_id) {
                                const defaultDesc = nombreNodo ? (isEn ? `Station Node (${nombreNodo})` : `Nodo de la Estación (${nombreNodo})`) : '';
                                fetchWithAuth(`${API_BASE_URL}/sensors?lang=${language}`, {
                                  method: 'POST',
                                  headers: { 'Content-Type': 'application/json' },
                                  body: JSON.stringify({
                                    name: typedName,
                                    description: defaultDesc
                                  })
                                })
                                  .then(res => res.json())
                                  .then(newSensor => {
                                    if (newSensor && newSensor.id) {
                                      setSensorsList(prev => [...prev, newSensor]);
                                      setSensorCards(prev => {
                                        const next = JSON.parse(JSON.stringify(prev));
                                        if (next[cIdx]) {
                                          next[cIdx].sensor_id = newSensor.id;
                                          next[cIdx].code = newSensor.code || '';
                                          next[cIdx].description = newSensor.description || defaultDesc;
                                        }
                                        return next;
                                      });
                                    }
                                  })
                                  .catch(err => console.error('Error creating sensor from custom card:', err));
                              }
                            }}
                            placeholder={isEn ? "Sensor name (e.g. Soil Sensor 1)..." : "Nombre del sensor (ej. Sensor de Suelo 1)..."}
                            className="iot-input"
                            style={{
                              fontWeight: '800',
                              color: '#262626',
                              background: '#ffffff',
                              border: '1.5px solid #cbd5e1',
                              borderRadius: '8px',
                              padding: '6px 12px',
                              fontSize: '0.92rem',
                              maxWidth: '340px',
                              fontFamily: "'Montserrat', sans-serif"
                            }}
                          />
                        ) : (
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <span className="sensor-card-name" style={{ fontFamily: "'Montserrat', sans-serif", fontSize: '1.1rem', fontWeight: 800, color: '#262626' }}>
                              {card.name}
                            </span>
                            {card.code && (
                              <span style={{
                                background: 'rgba(29, 78, 216, 0.1)',
                                color: '#1d4ed8',
                                border: '1px solid rgba(29, 78, 216, 0.25)',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '0.75rem',
                                fontWeight: '800',
                                letterSpacing: '0.5px',
                                fontFamily: 'monospace'
                              }}>
                                {card.code}
                              </span>
                            )}
                          </div>
                        )}

                        {/* Subtopic MQTT por sensor */}
                        {!isApiRest && (
                          <div
                            style={{
                              display: 'inline-flex',
                              alignItems: 'center',
                              background: '#ffffff',
                              border: '1.5px solid #cbd5e1',
                              borderRadius: '8px',
                              padding: '3px 10px',
                              gap: '6px',
                              fontSize: '0.85rem',
                              marginLeft: '8px',
                              boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
                            }}
                            title={isEn ? "MQTT Subtopic for this sensor (optional, inherits macro topic by default)" : "Subtopic MQTT para este sensor (opcional, por defecto hereda el topic macro)"}
                          >
                            <span style={{
                              color: '#0284c7',
                              fontWeight: '800',
                              fontFamily: 'monospace',
                              userSelect: 'none',
                              fontSize: '0.88rem'
                            }}>
                              #/
                            </span>
                            <input
                              type="text"
                              value={card.subtopic || ''}
                              onChange={(e) => {
                                const cleanVal = e.target.value.replace(/^\/+/, '');
                                setSensorCards(prev => {
                                  const next = JSON.parse(JSON.stringify(prev));
                                  if (next[cIdx]) {
                                    next[cIdx].subtopic = cleanVal;
                                  }
                                  return next;
                                });
                              }}
                              placeholder={isEn ? "subtópico..." : "subtópico..."}
                              style={{
                                border: 'none',
                                background: 'transparent',
                                outline: 'none',
                                fontSize: '0.85rem',
                                fontWeight: '600',
                                fontFamily: 'monospace',
                                color: '#0f172a',
                                width: '120px',
                                padding: '2px 0'
                              }}
                            />
                          </div>
                        )}
                      </div>
                      <div className="sensor-card-actions" style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                        {/* Botón Subir Sensor */}
                        <button
                          type="button"
                          className="btn-delete-row"
                          disabled={cIdx === 0}
                          onClick={() => handleMoveSensorUp(cIdx)}
                          title={isEn ? "Move sensor up" : "Subir sensor de posición"}
                          style={{
                            opacity: cIdx === 0 ? 0.3 : 1,
                            cursor: cIdx === 0 ? 'not-allowed' : 'pointer',
                            padding: '4px',
                            width: '32px',
                            height: '32px',
                            minWidth: '32px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: '8px'
                          }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="15" height="15">
                            <polyline points="18 15 12 9 6 15" />
                          </svg>
                        </button>

                        {/* Botón Bajar Sensor */}
                        <button
                          type="button"
                          className="btn-delete-row"
                          disabled={cIdx === sensorCards.length - 1}
                          onClick={() => handleMoveSensorDown(cIdx)}
                          title={isEn ? "Move sensor down" : "Bajar sensor de posición"}
                          style={{
                            opacity: cIdx === sensorCards.length - 1 ? 0.3 : 1,
                            cursor: cIdx === sensorCards.length - 1 ? 'not-allowed' : 'pointer',
                            padding: '4px',
                            width: '32px',
                            height: '32px',
                            minWidth: '32px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: '8px'
                          }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="15" height="15">
                            <polyline points="6 9 12 15 18 9" />
                          </svg>
                        </button>

                        <button
                          type="button"
                          className="btn-add-metric-card"
                          onClick={() => handleAddMetricToCard(cIdx)}
                          title={isEn ? 'Add Metric' : 'Agregar Métrica'}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="14" height="14">
                            <line x1="12" y1="5" x2="12" y2="19" />
                            <line x1="5" y1="12" x2="19" y2="12" />
                          </svg>
                          <span className="btn-action-text">{isEn ? 'Add Metric' : 'Agregar Métrica'}</span>
                        </button>
                        <button
                          type="button"
                          className="btn-delete-row"
                          onClick={() => handleRemoveSensorCard(cIdx)}
                          title={isEn ? 'Remove Sensor' : 'Eliminar Sensor'}
                          style={{
                            padding: '4px',
                            width: '32px',
                            height: '32px',
                            minWidth: '32px',
                            display: 'inline-flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            borderRadius: '8px'
                          }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                            <polyline points="3 6 5 6 21 6" />
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                          </svg>
                        </button>
                      </div>
                    </div>

                    <div className="sensor-card-body">
                      {card.metrics.length === 0 ? (
                        <p style={{ fontSize: '0.85rem', color: '#94a3b8', fontStyle: 'italic', margin: 0 }}>
                          {isEn ? 'No metrics assigned yet. Click "+ Add Metric" above.' : 'Sin métricas asignadas aún. Haz clic en "+ Agregar Métrica".'}
                        </p>
                      ) : (
                        <div className="sensor-metrics-table-wrapper" style={{ width: '100%' }}>
                          <table className="sensor-metrics-table" style={{ width: '100%', borderCollapse: 'separate', borderSpacing: '0 8px', minWidth: '680px' }}>
                            <thead>
                              <tr style={{ background: '#f8fafc', color: '#64748b', fontSize: '0.74rem', textTransform: 'uppercase', fontWeight: 800, letterSpacing: '0.05em' }}>
                                <th style={{ padding: '8px 12px', textAlign: 'left', borderRadius: '8px 0 0 8px' }}>{isEn ? 'Metric' : 'Métrica'}</th>
                                <th style={{ padding: '8px 12px', textAlign: 'left' }}>{isEn ? 'Unit' : 'Unidad'}</th>
                                <th style={{ padding: '8px 12px', textAlign: 'left' }}>{isEn ? 'Alias (Display Name)' : 'Alias (Nombre a Mostrar)'}</th>
                                <th style={{ padding: '8px 12px', textAlign: 'left' }}>{isEn ? 'Description (Optional)' : 'Descripción (Opcional)'}</th>
                                <th style={{ padding: '8px 12px', textAlign: 'left' }}>{isEn ? 'Input Mode / Source Unit' : 'Modo Entrada / Subvariable Origen'}</th>
                                <th style={{ padding: '8px 12px', textAlign: 'left' }}>{isEn ? 'MQTT / JSON Key' : 'Clave MQTT / JSON'}</th>
                                <th style={{ padding: '8px 12px', textAlign: 'center', width: '110px' }}>{isEn ? 'Min. Exp.' : 'Mín. Esperado'}</th>
                                <th style={{ padding: '8px 12px', textAlign: 'center', width: '110px' }}>{isEn ? 'Max. Exp.' : 'Máx. Esperado'}</th>
                                <th style={{ padding: '8px 12px', textAlign: 'left', minWidth: '170px' }}>{isEn ? 'KPI Template' : 'Plantilla KPI'}</th>
                                {isSimulated && (
                                  <th style={{ padding: '8px 10px', textAlign: 'center', width: '80px' }}>{isEn ? 'Simulate' : 'Simular'}</th>
                                )}
                                <th style={{ padding: '8px 12px', textAlign: 'center', width: '105px', borderRadius: '0 8px 8px 0' }}>{isEn ? 'Action' : 'Acción'}</th>
                              </tr>
                            </thead>
                            <tbody>
                              {card.metrics.map((metric, mIdx) => (
                                <tr key={mIdx} style={{ background: '#ffffff', boxShadow: '0 2px 6px rgba(15, 23, 42, 0.04)', borderRadius: '10px' }}>
                                  {/* 1. Métrica Combobox */}
                                  <td style={{ padding: '8px 12px', verticalAlign: 'middle', minWidth: '170px', position: 'relative' }}>
                                    <Combobox
                                      value={metric.metric_id
                                        ? { id: metric.metric_id, name: metric.name, label: metric.name }
                                        : metric.name}
                                      options={uniqueMetricsOptions}
                                      placeholder={isEn ? 'Select metric...' : 'Seleccionar métrica...'}
                                      allowCreate={false}
                                      hideDetails={true}
                                      hideUnitsBadge={true}
                                      noOptionsMessage={isEn ? "No metrics found" : "Métrica no encontrada"}
                                      onChange={(selected) => handleSelectMetricForRow(cIdx, mIdx, selected)}
                                    />
                                  </td>

                                  {/* 2. Unidad Select Dropdown */}
                                  <td style={{ padding: '8px 12px', verticalAlign: 'middle', minWidth: '150px', position: 'relative' }}>
                                    {metric.available_units && metric.available_units.length > 0 ? (
                                      <Combobox
                                        value={metric.selected_unit_id || metric.metric_unit_id
                                          ? { id: metric.selected_unit_id || metric.metric_unit_id, label: (() => { const u = metric.available_units.find(u => String(u.id) === String(metric.selected_unit_id || metric.metric_unit_id) || u.unit === metric.unit); return isEn ? (u?.name_en || u?.name || metric.unit) : (u?.name || metric.unit); })() }
                                          : (metric.unit ? { id: metric.unit, label: metric.unit } : null)}
                                        options={metric.available_units.map(u => {
                                          const uNameStr = isEn ? (u.name_en || u.name) : u.name;
                                          const displayLabel = u.unit ? `${uNameStr} (${u.unit})` : uNameStr;
                                          return {
                                            id: u.id,
                                            value: u.id,
                                            label: displayLabel,
                                            disabled: false
                                          };
                                        })}
                                        placeholder={isEn ? 'Select unit...' : 'Seleccionar unidad...'}
                                        allowCreate={false}
                                        hideDetails={true}
                                        noOptionsMessage={isEn ? "No units found" : "Unidad no encontrada"}
                                        onChange={(selected) => {
                                          const unitVal = typeof selected === 'object' ? (selected.value !== undefined ? selected.value : selected.id) : selected;
                                          handleSelectUnitForRow(cIdx, mIdx, unitVal);
                                        }}
                                      />
                                    ) : (
                                      <input
                                        type="text"
                                        value={metric.unit || ''}
                                        onChange={(e) => handleSelectUnitForRow(cIdx, mIdx, e.target.value)}
                                        placeholder="°C / % / ppm"
                                        className="iot-input"
                                        style={{ background: '#ffffff', color: '#262626', fontWeight: '700', padding: '6px 10px', fontSize: '0.85rem' }}
                                      />
                                    )}
                                  </td>

                                  {/* 2b. Alias */}
                                  <td style={{ padding: '8px 12px', verticalAlign: 'middle', minWidth: '140px' }}>
                                    <input
                                      type="text"
                                      value={metric.alias || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setSensorCards(prev => {
                                          const next = JSON.parse(JSON.stringify(prev));
                                          next[cIdx].metrics[mIdx].alias = val;
                                          return next;
                                        });
                                      }}
                                      placeholder={isEn ? 'Optional display name...' : 'Nombre a mostrar (opcional)...'}
                                      className="iot-input"
                                      style={{ padding: '6px 10px', fontSize: '0.85rem', fontStyle: 'italic', color: '#0f2c59' }}
                                    />
                                  </td>

                                  {/* 2c. Descripción (Opcional) */}
                                  <td style={{ padding: '8px 12px', verticalAlign: 'middle', minWidth: '140px' }}>
                                    <input
                                      type="text"
                                      value={metric.description || metric.descripcion || ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setSensorCards(prev => {
                                          const next = JSON.parse(JSON.stringify(prev));
                                          next[cIdx].metrics[mIdx].description = val;
                                          next[cIdx].metrics[mIdx].descripcion = val;
                                          return next;
                                        });
                                      }}
                                      placeholder={isEn ? 'Optional description...' : 'Descripción (opcional)...'}
                                      className="iot-input"
                                      style={{ padding: '6px 10px', fontSize: '0.85rem', fontStyle: 'italic', color: '#0f2c59' }}
                                    />
                                  </td>

                                  {/* 2.5 Modo Entrada / Subvariable Origen Select Dropdown */}
                                  <td style={{ padding: '8px 12px', verticalAlign: 'middle', minWidth: '170px', position: 'relative' }}>
                                    <Combobox
                                      value={metric.source_unit || metric.input_mode || 'Normal'}
                                      options={[
                                        { id: 'Normal', label: isEn ? 'Normal (Raw value)' : 'Normal (Dato crudo)', value: 'Normal' },
                                        ...(metric.available_units || []).map(u => ({
                                          id: u.name || u.unit,
                                          value: u.name || u.unit,
                                          label: isEn ? (u.name_en || u.name) : u.name
                                        }))
                                      ]}
                                      placeholder={isEn ? 'Select input mode...' : 'Seleccionar modo entrada...'}
                                      allowCreate={false}
                                      hideDetails={true}
                                      onChange={(selected) => {
                                        const selectedVal = typeof selected === 'object' ? (selected.value || selected.id || selected.label) : selected;
                                        setSensorCards(prev => {
                                          const next = JSON.parse(JSON.stringify(prev));
                                          next[cIdx].metrics[mIdx].source_unit = selectedVal;
                                          next[cIdx].metrics[mIdx].input_mode = selectedVal;
                                          return next;
                                        });
                                      }}
                                    />
                                  </td>

                                  {/* 3. JSON Key Combobox */}
                                  <td style={{ padding: '8px 12px', verticalAlign: 'middle', minWidth: '170px', position: 'relative' }}>
                                    {(() => {
                                      const cardSub = (card.subtopic || '').trim().replace(/^\/+/, '').toLowerCase();
                                      const currentKey = (metric.json_key || '').trim().toLowerCase();
                                      const isKeyDuplicated = currentKey ? ((duplicateJsonKeysMap[`${cardSub}::${currentKey}`] || 0) > 1) : false;

                                      return (
                                        <div style={{ position: 'relative' }}>
                                          <div style={{
                                            borderRadius: '8px',
                                            border: isKeyDuplicated ? '2px solid #ef4444' : 'none',
                                            boxShadow: isKeyDuplicated ? '0 0 0 3px rgba(239, 68, 68, 0.15)' : 'none',
                                            transition: 'all 0.2s ease'
                                          }}>
                                            <Combobox
                                              value={metric.json_key}
                                              options={getRowKeyOptions(card, metric, cIdx, mIdx)}
                                              placeholder={isEn ? 'Select or type key...' : 'Seleccionar o escribir clave...'}
                                              allowCreate={false}
                                              allowFreeInput={true}
                                              noOptionsMessage={isEn ? "Escribe cualquier clave personalizada..." : "Escribe cualquier clave personalizada..."}
                                              onChange={(selected) => {
                                                const keyVal = typeof selected === 'object' ? (selected.value || selected.label || selected.key_name) : selected;
                                                const cleanKeyVal = (keyVal || '').trim();
                                                const cleanNorm = cleanKeyVal.toLowerCase();

                                                // Advertencia inmediata si ya está en uso en el mismo topic/subtopic
                                                if (cleanNorm) {
                                                  let alreadyExists = false;
                                                  let existingSensor = '';
                                                  sensorCards.forEach((otherCard, oIdx) => {
                                                    const otherSub = (otherCard.subtopic || '').trim().replace(/^\/+/, '').toLowerCase();
                                                    if (otherSub === cardSub) {
                                                      (otherCard.metrics || []).forEach((otherM, oMIdx) => {
                                                        if (oIdx !== cIdx || oMIdx !== mIdx) {
                                                          if ((otherM.json_key || '').trim().toLowerCase() === cleanNorm) {
                                                            alreadyExists = true;
                                                            existingSensor = otherCard.name || (isEn ? 'another sensor' : 'otro sensor');
                                                          }
                                                        }
                                                      });
                                                    }
                                                  });

                                                  if (alreadyExists) {
                                                    const topicLabel = cardSub ? `/${cardSub}` : (isEn ? 'Macro Topic' : 'Topic Macro');
                                                    Swal.fire({
                                                      icon: 'warning',
                                                      title: isEn ? 'Duplicate Key in Same Topic' : 'Clave Repetida en el Mismo Topic',
                                                      html: isEn
                                                        ? `The JSON key <strong style="color:#ef4444;">"${cleanKeyVal}"</strong> is already assigned to <strong>${existingSensor}</strong> under <code>${topicLabel}</code>.<br><br>Metrics sharing the same topic or subtopic must have unique keys.`
                                                        : `La clave JSON <strong style="color:#ef4444;">"${cleanKeyVal}"</strong> ya está asignada a <strong>${existingSensor}</strong> en el contexto <code>${topicLabel}</code>.<br><br>Las métricas bajo el mismo topic o subtopic deben tener claves únicas.`,
                                                      confirmButtonColor: '#ff9f1c',
                                                      confirmButtonText: isEn ? 'Understood' : 'Entendido'
                                                    });
                                                  }
                                                }

                                                setSensorCards(prev => {
                                                  const next = JSON.parse(JSON.stringify(prev));
                                                  next[cIdx].metrics[mIdx].json_key = cleanKeyVal;
                                                  return next;
                                                });
                                              }}
                                            />
                                          </div>
                                          {isKeyDuplicated && (
                                            <div style={{
                                              color: '#ef4444',
                                              fontSize: '0.72rem',
                                              fontWeight: '700',
                                              marginTop: '4px',
                                              display: 'flex',
                                              alignItems: 'center',
                                              gap: '4px'
                                            }}>
                                              <svg viewBox="0 0 24 24" width="12" height="12" fill="none" stroke="currentColor" strokeWidth="2.5">
                                                <circle cx="12" cy="12" r="10" />
                                                <line x1="12" y1="8" x2="12" y2="12" />
                                                <line x1="12" y1="16" x2="12.01" y2="16" />
                                              </svg>
                                              <span>{isEn ? 'Duplicate key in this topic!' : '¡Clave repetida en este topic!'}</span>
                                            </div>
                                          )}
                                        </div>
                                      );
                                    })()}
                                  </td>

                                  {/* 4. Min. Esperado */}
                                  <td style={{ padding: '8px 12px', verticalAlign: 'middle', width: '110px' }}>
                                    <input
                                      type="number"
                                      step="any"
                                      value={metric.min_expected ?? ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setSensorCards(prev => {
                                          const next = JSON.parse(JSON.stringify(prev));
                                          next[cIdx].metrics[mIdx].min_expected = val;
                                          return next;
                                        });
                                      }}
                                      placeholder="0"
                                      className="iot-input"
                                      style={{ textAlign: 'center', padding: '6px 8px', fontSize: '0.85rem' }}
                                    />
                                  </td>

                                  {/* 5. Max. Esperado */}
                                  <td style={{ padding: '8px 12px', verticalAlign: 'middle', width: '110px' }}>
                                    <input
                                      type="number"
                                      step="any"
                                      value={metric.max_expected ?? ''}
                                      onChange={(e) => {
                                        const val = e.target.value;
                                        setSensorCards(prev => {
                                          const next = JSON.parse(JSON.stringify(prev));
                                          next[cIdx].metrics[mIdx].max_expected = val;
                                          return next;
                                        });
                                      }}
                                      placeholder="100"
                                      className="iot-input"
                                      style={{ textAlign: 'center', padding: '6px 8px', fontSize: '0.85rem' }}
                                    />
                                  </td>

                                  {/* 6. Plantilla KPI */}
                                  <td style={{ padding: '8px 12px', verticalAlign: 'middle', minWidth: '170px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '6px' }}>
                                      <Combobox
                                        value={metric.plantilla_id ? (plantillasList.find(p => String(p.id) === String(metric.plantilla_id)) ? { id: metric.plantilla_id, value: metric.plantilla_id, label: `${plantillasList.find(p => String(p.id) === String(metric.plantilla_id)).nombre} (#${metric.plantilla_id})` } : metric.plantilla_id) : ''}
                                        options={[
                                          { id: '', label: isEn ? 'Default Standard KPI' : 'Plantilla Estándar (Por Defecto)', value: null },
                                          ...(plantillasList || []).map(p => ({
                                            id: p.id,
                                            value: p.id,
                                            label: `${p.nombre} (#${p.id})`
                                          }))
                                        ]}
                                        placeholder={isEn ? 'Default Standard KPI' : 'Plantilla Estándar (Por Defecto)'}
                                        allowCreate={false}
                                        hideDetails={true}
                                        onChange={(selected) => {
                                          const val = typeof selected === 'object' ? (selected.value !== undefined ? selected.value : selected.id) : selected;
                                          const parsedVal = val ? parseInt(val, 10) : null;
                                          setSensorCards(prev => {
                                            const next = JSON.parse(JSON.stringify(prev));
                                            next[cIdx].metrics[mIdx].plantilla_id = parsedVal;
                                            return next;
                                          });
                                        }}
                                      />
                                      {metric.plantilla_id && (
                                        <button
                                          type="button"
                                          onClick={() => {
                                            const pFound = plantillasList.find(p => String(p.id) === String(metric.plantilla_id));
                                            if (pFound) {
                                              setPreviewModalState({ open: true, plantilla: pFound, metric: metric, sensorName: card.name });
                                            }
                                          }}
                                          title={isEn ? "Preview Template" : "Ver Vista Previa"}
                                          style={{
                                            background: '#3b82f6',
                                            color: '#ffffff',
                                            border: 'none',
                                            borderRadius: '6px',
                                            padding: '6px 8px',
                                            cursor: 'pointer',
                                            display: 'flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                          }}
                                        >
                                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                                            <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                                            <circle cx="12" cy="12" r="3" />
                                          </svg>
                                        </button>
                                      )}
                                    </div>
                                  </td>

                                  {/* 6.5 Simular métrica individual */}
                                  {isSimulated && (
                                  <td style={{ padding: '8px 10px', verticalAlign: 'middle', textAlign: 'center', width: '80px' }}>
                                    <input
                                      type="checkbox"
                                      checked={Boolean(metric.is_simulated)}
                                      onChange={(e) => {
                                        const checked = e.target.checked;
                                        setSensorCards(prev => prev.map((c, ci) =>
                                          ci === cIdx
                                            ? { ...c, metrics: c.metrics.map((m, mi) => mi === mIdx ? { ...m, is_simulated: checked } : m) }
                                            : c
                                        ));
                                      }}
                                      title={isEn ? 'Generate random values within min/max expected' : 'Generar datos aleatorios dentro de mín/máx esperado'}
                                      style={{ width: '17px', height: '17px', accentColor: '#2563eb', cursor: 'pointer' }}
                                    />
                                  </td>
                                  )}

                                  {/* 7. Actions (Reorder Up/Down & Delete) */}
                                  <td style={{ padding: '8px 12px', verticalAlign: 'middle', textAlign: 'center', width: '105px' }}>
                                    <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '4px' }}>
                                      <button
                                        type="button"
                                        className="btn-delete-row"
                                        disabled={mIdx === 0}
                                        onClick={() => handleMoveMetricUp(cIdx, mIdx)}
                                        title={isEn ? "Move metric up" : "Subir posición"}
                                        style={{ opacity: mIdx === 0 ? 0.3 : 1, cursor: mIdx === 0 ? 'not-allowed' : 'pointer', padding: '4px', width: '28px', height: '28px', minWidth: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                                      >
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                                          <polyline points="18 15 12 9 6 15" />
                                        </svg>
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-delete-row"
                                        disabled={mIdx === card.metrics.length - 1}
                                        onClick={() => handleMoveMetricDown(cIdx, mIdx)}
                                        title={isEn ? "Move metric down" : "Bajar posición"}
                                        style={{ opacity: mIdx === card.metrics.length - 1 ? 0.3 : 1, cursor: mIdx === card.metrics.length - 1 ? 'not-allowed' : 'pointer', padding: '4px', width: '28px', height: '28px', minWidth: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                                      >
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                                          <polyline points="6 9 12 15 18 9" />
                                        </svg>
                                      </button>
                                      <button
                                        type="button"
                                        className="btn-delete-row"
                                        onClick={() => handleRemoveMetricFromCard(cIdx, mIdx)}
                                        title={isEn ? "Remove metric" : "Eliminar métrica"}
                                        style={{ padding: '4px', width: '28px', height: '28px', minWidth: '28px', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}
                                      >
                                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                                          <polyline points="3 6 5 6 21 6" />
                                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                        </svg>
                                      </button>
                                    </div>
                                  </td>
                                </tr>
                              ))}
                            </tbody>
                          </table>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
            </div>

            <div className="form-actions-bar">
              <button
                type="button"
                onClick={confirmarCerrar}
                className="btn-secondary-outline"
              >
                {isEn ? 'Cancel' : 'Cancelar'}
              </button>
              <button type="submit" disabled={savingNode} className="btn-submit-primary" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', opacity: savingNode ? 0.7 : 1, cursor: savingNode ? 'not-allowed' : 'pointer' }}>
                {savingNode ? (
                  <span>{isEn ? 'Saving...' : 'Guardando...'}</span>
                ) : editandoId ? (
                  <>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                      <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                      <polyline points="17 21 17 13 7 13 7 21"></polyline>
                      <polyline points="7 3 7 8 15 8"></polyline>
                    </svg>
                    <span>{isEn ? 'Save Changes' : 'Guardar Cambios'}</span>
                  </>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                      <path d="M22 2L11 13M22 2l-7 20-4-9-9-4 20-7z"></path>
                    </svg>
                    <span>{isEn ? 'Complete Registration' : 'Completar Registro'}</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* MODO LISTADO DE NODOS ACTIVO (PRIMERA INTERFAZ) */
        <div>
          {/* ── TOOLBAR ÚNICA CON FILTROS SEPARADOS ESTILIZADOS ── */}
          <div
            style={{
              position: 'sticky',
              top: '70px',
              zIndex: 100,
              background: '#ffffff',
              paddingTop: '0.75rem',
              paddingBottom: '0.75rem',
              marginBottom: '1.5rem',
              borderBottom: '1.5px solid #e2e8f0',
              boxShadow: '0 4px 12px -2px rgba(15, 23, 42, 0.06)'
            }}
          >
          <div className="nodos-toolbar" style={{ position: 'relative', zIndex: 30, margin: 0 }}>
            {/* Búsqueda */}
            <div className="search-box-wrapper" style={{ flex: '1 1 200px', minWidth: '160px' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" className="search-box-icon">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                placeholder={isEn ? 'Name or MQTT serial...' : 'Nombre o serial MQTT...'}
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                className="filter-input search-box-input"
              />
            </div>

            {/* Filtro Ubicación */}
            <div className="pub-news-filter-group nodos-filter-group-ubi" style={{ position: 'relative' }}>
              <button
                type="button"
                className={`pub-news-unified-filter-btn ${showUbiPanel ? 'open' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowUbiPanel(!showUbiPanel);
                  setShowCatPanel(false);
                  setShowOrdenPanel(false);
                }}
                style={{ height: '42px', borderRadius: '12px' }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>
                  {filtroUbicacion
                    ? (ubicaciones.find(u => u.id.toString() === filtroUbicacion.toString())?.nombre || (isEn ? 'Filter Location' : 'Filtrar Ubicación'))
                    : (isEn ? 'Filter Location' : 'Filtrar Ubicación')}
                </span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12" className="select-arrow-icon">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {showUbiPanel && (
                <div className="pub-news-unified-filter-panel" style={{ minWidth: '240px', left: 0 }}>
                  <div className="filter-panel-section" style={{ width: '100%' }}>
                    <span className="filter-panel-section-title">{isEn ? 'Location' : 'Ubicación'}</span>
                    <div className="filter-panel-options-list" style={{ maxHeight: '200px', overflowY: 'auto' }}>
                      {ubicaciones.map(u => (
                        <button
                          key={u.id}
                          type="button"
                          className={`filter-panel-option-item ${String(filtroUbicacion) === String(u.id) ? 'active' : ''}`}
                          onClick={() => {
                            if (String(filtroUbicacion) === String(u.id)) {
                              setFiltroUbicacion(null);
                            } else {
                              setFiltroUbicacion(String(u.id));
                            }
                            setShowUbiPanel(false);
                          }}
                        >
                          {u.nombre}
                        </button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Filtro Línea de Investigación */}
            {!categoriaFiltro && (
              <div className="pub-news-filter-group nodos-filter-group-cat" style={{ position: 'relative' }}>
                <button
                  type="button"
                  className={`pub-news-unified-filter-btn ${showCatPanel ? 'open' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowCatPanel(!showCatPanel);
                    setShowUbiPanel(false);
                    setShowOrdenPanel(false);
                  }}
                  style={{ height: '42px', borderRadius: '12px' }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                    <path d="M12 2 2 7 12 12 22 7 12 2v0zM2 17l10 5 10-5M2 12l10 5 10-5" />
                  </svg>
                  <span>
                    {filtroCategoria || (isEn ? 'Filter Line' : 'Filtrar Línea')}
                  </span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12" className="select-arrow-icon">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {showCatPanel && (
                  <div className="pub-news-unified-filter-panel" style={{ minWidth: '240px', left: 0 }}>
                    <div className="filter-panel-section" style={{ width: '100%' }}>
                      <span className="filter-panel-section-title">{isEn ? 'Research Line' : 'Línea de Investigación'}</span>
                      <div className="filter-panel-options-list" style={{ maxHeight: '200px', overflowY: 'auto' }}>
                        {categorias.map(c => (
                          <button
                            key={c.id}
                            type="button"
                            className={`filter-panel-option-item ${filtroCategoria === c.nombre ? 'active' : ''}`}
                            onClick={() => {
                              if (filtroCategoria === c.nombre) {
                                setFiltroCategoria(null);
                              } else {
                                setFiltroCategoria(c.nombre);
                              }
                              setShowCatPanel(false);
                            }}
                          >
                            {c.nombre}
                          </button>
                        ))}
                      </div>
                    </div>
                  </div>
                )}
              </div>
            )}

            {/* Ordenamiento */}
            <div className="pub-news-filter-group nodos-filter-group-orden" style={{ position: 'relative' }}>
              <button
                type="button"
                className={`pub-news-unified-filter-btn ${showOrdenPanel ? 'open' : ''}`}
                onClick={(e) => {
                  e.stopPropagation();
                  setShowOrdenPanel(!showOrdenPanel);
                  setShowUbiPanel(false);
                  setShowCatPanel(false);
                }}
                style={{ height: '42px', borderRadius: '12px' }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                  <path d="M3 12h18M3 6h18M3 18h18" />
                </svg>
                <span>
                  {ordenFecha ? (
                    ordenFecha === 'desc' ? (isEn ? 'Newest' : 'Más Recientes') :
                      ordenFecha === 'asc' ? (isEn ? 'Oldest' : 'Más Antiguos') :
                        ordenFecha === 'name_asc' ? (isEn ? 'Name (A-Z)' : 'Nombre (A-Z)') : (isEn ? 'Name (Z-A)' : 'Nombre (Z-A)')
                  ) : (isEn ? 'Sort' : 'Ordenar')}
                </span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12" className="select-arrow-icon">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {showOrdenPanel && (
                <div className="pub-news-unified-filter-panel" style={{ minWidth: '180px', left: 0 }}>
                  <div className="filter-panel-section" style={{ width: '100%' }}>
                    <span className="filter-panel-section-title">{isEn ? 'Sort by' : 'Ordenar por'}</span>
                    <div className="filter-panel-options-list">
                      <button
                        type="button"
                        className={`filter-panel-option-item ${ordenFecha === 'desc' ? 'active' : ''}`}
                        onClick={() => {
                          if (ordenFecha === 'desc') {
                            setOrdenFecha(null);
                          } else {
                            setOrdenFecha('desc');
                          }
                          setShowOrdenPanel(false);
                        }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                          <line x1="12" y1="5" x2="12" y2="19" />
                          <polyline points="19 12 12 19 5 12" />
                        </svg>
                        <span>{isEn ? 'Newest' : 'Más recientes'}</span>
                      </button>
                      <button
                        type="button"
                        className={`filter-panel-option-item ${ordenFecha === 'asc' ? 'active' : ''}`}
                        onClick={() => {
                          if (ordenFecha === 'asc') {
                            setOrdenFecha(null);
                          } else {
                            setOrdenFecha('asc');
                          }
                          setShowOrdenPanel(false);
                        }}
                      >
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                          <line x1="12" y1="19" x2="12" y2="5" />
                          <polyline points="5 12 12 5 19 12" />
                        </svg>
                        <span>{isEn ? 'Oldest' : 'Más antiguos'}</span>
                      </button>
                      <button
                        type="button"
                        className={`filter-panel-option-item ${ordenFecha === 'name_asc' ? 'active' : ''}`}
                        onClick={() => {
                          if (ordenFecha === 'name_asc') {
                            setOrdenFecha(null);
                          } else {
                            setOrdenFecha('name_asc');
                          }
                          setShowOrdenPanel(false);
                        }}
                      >
                        {isEn ? 'Name (A-Z)' : 'Nombre (A-Z)'}
                      </button>
                      <button
                        type="button"
                        className={`filter-panel-option-item ${ordenFecha === 'name_desc' ? 'active' : ''}`}
                        onClick={() => {
                          if (ordenFecha === 'name_desc') {
                            setOrdenFecha(null);
                          } else {
                            setOrdenFecha('name_desc');
                          }
                          setShowOrdenPanel(false);
                        }}
                      >
                        {isEn ? 'Name (Z-A)' : 'Nombre (Z-A)'}
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Botón Global de Purga / TRUNCATE del Sistema (Hover reveal) */}
            {!isStudentUser && (
            <div className="global-truncate-btn-wrapper" style={{ position: 'relative', flexShrink: 0 }}>
              <button
                type="button"
                onClick={ejecutarTruncateGlobalSistema}
                className="btn-global-truncate-trash"
                style={{
                  height: '42px',
                  width: '42px',
                  borderRadius: '12px',
                  background: '#fef2f2',
                  border: '1.5px solid #fca5a5',
                  color: '#dc2626',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  cursor: 'pointer',
                  transition: 'all 0.2s ease',
                  boxShadow: '0 2px 8px rgba(220, 38, 38, 0.12)'
                }}
                title={isEn ? "TRUNCATE ALL system nodes and telemetry data (Superuser only)" : "VACIAR (TRUNCATE) todos los nodos y telemetría del sistema (Solo Superusuario)"}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
                  <polyline points="3 6 5 6 21 6" />
                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                  <line x1="10" y1="11" x2="10" y2="17" />
                  <line x1="14" y1="11" x2="14" y2="17" />
                </svg>
              </button>
            </div>
            )}

            {/* Botón Crear */}
            <button onClick={abrirCreacion} className="orange-btn-primary" style={{ flexShrink: 0, height: '42px', borderRadius: '12px' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {isEn ? 'Create New Node' : 'Crear Nuevo Nodo'}
            </button>
          </div>
          </div>

          {/* CARDS GRID DISPLAY & LOADER */}
          {loadingNodos ? (
            <div className="admin-content-loader-overlay" role="status" aria-live="polite">
              <div className="admin-content-loader-box">
                <style>{`
                  @keyframes nodos-spin-blue-svg {
                    0% { transform: rotate(0deg); }
                    100% { transform: rotate(360deg); }
                  }
                `}</style>
                <svg
                  viewBox="0 0 50 50"
                  width="44"
                  height="44"
                  fill="none"
                  style={{ animation: 'nodos-spin-blue-svg 0.85s linear infinite', display: 'block' }}
                >
                  <circle cx="25" cy="25" r="20" stroke="#dbeafe" strokeWidth="5" />
                  <path d="M25 5 A20 20 0 0 1 45 25" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
                </svg>
                <span className="admin-loader-text">
                  {isEn ? 'Loading...' : 'Cargando...'}
                </span>
              </div>
            </div>
          ) : nodosFiltrados.length === 0 ? (
            <div className="text-center py-10 bg-gray-50 border rounded-xl" style={{ padding: '3rem 1.5rem', textAlign: 'center', background: '#f8fafc', border: '1px dashed #cbd5e1', borderRadius: '14px' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" width="44" height="44" style={{ margin: '0 auto 12px auto' }}>
                <rect x="2" y="2" width="20" height="8" rx="2" />
                <rect x="2" y="14" width="20" height="8" rx="2" />
                <line x1="6" y1="6" x2="6.01" y2="6" strokeWidth="3" />
                <line x1="6" y1="18" x2="6.01" y2="18" strokeWidth="3" />
              </svg>
              <p className="text-gray-500 italic text-sm" style={{ margin: 0, fontSize: '0.9rem', color: '#64748b', fontWeight: 600 }}>
                {isEn ? 'No registered nodes found matching the applied filters.' : 'No se encontraron nodos registrados que coincidan con los filtros aplicados.'}
              </p>
            </div>
          ) : (
            <>
              <div className="node-grid">
                {paginatedNodos.map((nodo) => {
                  const ubiInfo = ubicaciones.find(u => u.id == nodo.ubicacion_id);

                  return (
                    <div
                      key={nodo.id}
                      className="node-card"
                      style={{
                        background: '#182235',
                        border: '1px solid #2b3a55',
                        borderRadius: '16px',
                        padding: '16px',
                        color: '#f8fafc',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: '12px',
                        boxShadow: '0 8px 24px rgba(15, 23, 42, 0.18)'
                      }}
                    >
                      {/* 1. Cabecera: Ícono + Categoría */}
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', paddingBottom: '10px', borderBottom: '1px solid #2b3a55' }}>
                        <div style={{ width: '34px', height: '34px', borderRadius: '8px', background: 'rgba(20, 184, 166, 0.14)', border: '1px solid rgba(20, 184, 166, 0.3)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" width="18" height="18">
                            <path d="M4.9 19.1C1 15.2 1 8.8 4.9 4.9" />
                            <path d="M7.8 16.2c-2.3-2.3-2.3-6.1 0-8.5" />
                            <circle cx="12" cy="12" r="2" fill="#2dd4bf" />
                            <path d="M16.2 7.8c2.3 2.3 2.3 6.1 0 8.5" />
                            <path d="M19.1 4.9C23 8.8 23 15.1 19.1 19" />
                          </svg>
                        </div>
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ fontSize: '0.88rem', fontWeight: 700, color: '#f8fafc', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {nodo.categoria || (isEn ? 'Uncategorized' : 'Sin categoría')}
                          </div>
                          <div style={{ fontSize: '0.72rem', color: '#94a3b8' }}>
                            {isEn ? 'Monitoring category' : 'Categoría de monitoreo'}
                          </div>
                        </div>
                      </div>

                      {/* 2. Nombre del Nodo */}
                      <div style={{ fontSize: '1.15rem', fontWeight: 800, color: '#ffffff', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={nodo.nombre}>
                        {nodo.nombre}
                      </div>

                      {/* 3. Cápsula de Ubicación */}
                      <div style={{ background: '#223049', border: '1px solid #2e4061', borderRadius: '10px', padding: '10px 12px', display: 'flex', alignItems: 'center', gap: '10px' }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" strokeWidth="2" width="18" height="18" style={{ flexShrink: 0 }}>
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                          <circle cx="12" cy="10" r="3" />
                        </svg>
                        <div style={{ flex: 1, minWidth: 0 }}>
                          {ubiInfo ? (
                            <a
                              href={
                                (ubiInfo.latitud && ubiInfo.longitud)
                                  ? `https://www.google.com/maps?q=${ubiInfo.latitud},${ubiInfo.longitud}`
                                  : `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(ubiInfo.nombre)}`
                              }
                              target="_blank"
                              rel="noopener noreferrer"
                              style={{ color: '#f8fafc', fontWeight: 700, fontSize: '0.85rem', textDecoration: 'none', display: 'block', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}
                              title={ubiInfo.nombre}
                            >
                              {ubiInfo.nombre}
                            </a>
                          ) : (
                            <span style={{ color: '#94a3b8', fontSize: '0.85rem', fontWeight: 600 }}>
                              {isEn ? 'Unknown Location' : 'Ubicación Desconocida'}
                            </span>
                          )}
                        </div>
                      </div>

                      {/* 4. Identificador + Wi-Fi */}
                      {nodo.serial_number && (
                        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '8px' }}>
                          <div style={{ minWidth: 0, flex: 1 }}>
                            <div style={{ fontSize: '0.68rem', fontWeight: 700, color: '#94a3b8', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: '2px' }}>
                              {isEn ? 'IDENTIFIER' : 'IDENTIFICADOR'}
                            </div>
                            <div style={{ fontSize: '0.85rem', fontWeight: 700, color: '#f8fafc', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }} title={nodo.serial_number}>
                              {nodo.serial_number}
                            </div>
                          </div>
                          <div style={{ width: '30px', height: '30px', borderRadius: '8px', background: 'rgba(45, 212, 191, 0.14)', border: '1px solid rgba(45, 212, 191, 0.28)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                            <svg viewBox="0 0 24 24" fill="none" stroke="#2dd4bf" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
                              <path d="M5 12.55a11 11 0 0 1 14.08 0" />
                              <path d="M1.42 9a16 16 0 0 1 21.16 0" />
                              <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
                              <circle cx="12" cy="20" r="1" fill="#2dd4bf" />
                            </svg>
                          </div>
                        </div>
                      )}

                      {/* 5. Fila de Botones de Acción (Editar, Eliminar) */}
                      <div className="node-card-actions-v2" onClick={(e) => e.stopPropagation()}>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setLoadingForm(true);
                            cargarEdicion(nodo);
                          }}
                          className="btn-card-edit"
                          title={isEn ? 'Edit Node' : 'Editar Nodo'}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                            <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                            <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                          </svg>
                          <span>{isEn ? 'Edit' : 'Editar'}</span>
                        </button>

                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            abrirModalEliminarNodoOData(nodo);
                          }}
                          className="btn-card-delete"
                          title={isEn ? 'Delete / Manage Telemetry' : 'Eliminar / Gestionar Datos'}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                            <polyline points="3 6 5 6 21 6"></polyline>
                            <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                          </svg>
                          <span>{isEn ? 'Delete' : 'Eliminar'}</span>
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* PAGINACIÓN DE NODOS */}
              <div className="nodes-pagination-bar">
                <div className="pagination-info-text">
                  {isEn ? 'Showing ' : 'Mostrando '}
                  <strong>
                    {nodosFiltrados.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}
                  </strong>
                  {isEn ? ' to ' : ' a '}
                  <strong>
                    {Math.min(currentPage * itemsPerPage, nodosFiltrados.length)}
                  </strong>
                  {isEn ? ' of ' : ' de '}
                  <strong>{nodosFiltrados.length}</strong>
                  {isEn ? ' nodes' : ' nodos'}
                </div>

                <div className="pagination-controls-group">
                  <CustomItemsPerPageSelect
                    value={itemsPerPage}
                    onChange={(val) => { setItemsPerPage(val); cambiarPagina(1); }}
                    options={[6, 9, 12, 18, 24]}
                    language={language}
                  />

                  <div className="pagination-buttons-wrapper">
                    <button
                      type="button"
                      disabled={currentPage === 1}
                      onClick={() => cambiarPagina(Math.max(1, currentPage - 1))}
                      className={`pagination-nav-btn prev-btn ${currentPage === 1 ? 'disabled' : ''}`}
                      title={isEn ? 'Previous page' : 'Página anterior'}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <polyline points="15 18 9 12 15 6" />
                      </svg>
                      <span className="pagination-btn-label">{isEn ? 'Prev' : 'Anterior'}</span>
                    </button>

                    <div className="pagination-number-list">
                      {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => {
                        if (
                          totalPages <= 7 ||
                          page === 1 ||
                          page === totalPages ||
                          (page >= currentPage - 1 && page <= currentPage + 1)
                        ) {
                          const isSelected = page === currentPage;
                          return (
                            <button
                              key={page}
                              type="button"
                              onClick={() => cambiarPagina(page)}
                              className={`pagination-num-btn ${isSelected ? 'active' : ''}`}
                            >
                              {page}
                            </button>
                          );
                        }
                        if (
                          (page === 2 && currentPage > 3) ||
                          (page === totalPages - 1 && currentPage < totalPages - 2)
                        ) {
                          return <span key={page} className="pagination-ellipsis">...</span>;
                        }
                        return null;
                      })}
                    </div>

                    <button
                      type="button"
                      disabled={currentPage >= totalPages}
                      onClick={() => cambiarPagina(Math.min(totalPages, currentPage + 1))}
                      className={`pagination-nav-btn next-btn ${currentPage >= totalPages ? 'disabled' : ''}`}
                      title={isEn ? 'Next page' : 'Página siguiente'}
                    >
                      <span className="pagination-btn-label">{isEn ? 'Next' : 'Siguiente'}</span>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </button>
                  </div>
                </div>
              </div>
            </>
          )}
        </div>
      )}

      {/* ── FULL SCREEN MAP & SENSOR INFO OVERLAY PREVIEW ── */}
      {previewNode && activeUbi && (
        <div className="node-fullscreen-overlay">
          {/* Map canvas fills 100% of viewport */}
          <div id="leaflet-map-preview" className="node-fullscreen-map"></div>

          {/* Re-center Home Button underneath Zoom Controls */}
          <button
            type="button"
            className="node-fullscreen-home-btn"
            onClick={() => {
              if (window.leafletPreviewMapInstance && activeUbi) {
                const lat = parseFloat(activeUbi.latitud);
                const lng = parseFloat(activeUbi.longitud);
                window.leafletPreviewMapInstance.setView([lat, lng], 17);
              }
            }}
            title={isEn ? "Center map on location" : "Centrar mapa en la ubicación"}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="#475569" strokeWidth="2.5" width="16" height="16">
              <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
              <polyline points="9 22 9 12 15 12 15 22" />
            </svg>
          </button>

          {/* Floating Dark Info Card on Left Side */}
          <div className="node-fullscreen-card">
            {/* Header info */}
            <div className="node-fullscreen-header">
              <div className="node-fullscreen-header-main">
                <span className="node-fullscreen-info-label">{isEn ? 'INFORMATION' : 'INFORMACIÓN'}</span>
                <button
                  type="button"
                  className="node-fullscreen-close-btn"
                  onClick={() => setPreviewNode(null)}
                  title={isEn ? "Close view" : "Cerrar vista"}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="16" height="16">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>

              <h3 className="node-fullscreen-node-name">
                {previewNode.nombre}
              </h3>

              <p className="node-fullscreen-address" style={{ display: 'flex', alignItems: 'center', gap: '5px' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" width="16" height="16" style={{ flexShrink: 0 }}>
                  <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z" />
                  <circle cx="12" cy="10" r="3" />
                </svg>
                <span>{activeUbi.nombre}</span>
              </p>

              {activeUbi.descripcion && (
                <p className="node-fullscreen-desc">
                  {activeUbi.descripcion}
                </p>
              )}

              {/* Connection Status Badge based on node frequency & live telemetry timestamp */}
              {(() => {
                let mostRecentTimeMs = null;
                latestReadings.forEach(r => {
                  if (r && r.fecha) {
                    const t = new Date(r.fecha).getTime();
                    if (!isNaN(t) && (!mostRecentTimeMs || t > mostRecentTimeMs)) {
                      mostRecentTimeMs = t;
                    }
                  }
                });

                const saveFreqSec = parseInt(previewNode.save_frequency, 10);
                const liveFreqSec = parseInt(previewNode.live_frequency, 10);
                const baseFreq = (!isNaN(liveFreqSec) && liveFreqSec > 0) ? liveFreqSec : ((!isNaN(saveFreqSec) && saveFreqSec > 0) ? saveFreqSec : 60);
                const windowThresholdSec = Math.max(baseFreq * 2.5, 120);

                const isLive = mostRecentTimeMs ? (((Date.now() - mostRecentTimeMs) / 1000) <= windowThresholdSec) : false;
                const hasSavedData = latestReadings.some(r => r && r.valor !== null && r.valor !== undefined) ||
                  (previewNode.lecturas && previewNode.lecturas.some(l => l.valor !== null && l.valor !== undefined));

                return (
                  <div style={{ marginTop: '8px', marginBottom: '8px', display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                    <span style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      fontSize: '0.72rem',
                      fontWeight: 800,
                      padding: '3px 10px',
                      borderRadius: '12px',
                      letterSpacing: '0.3px',
                      background: isLive ? 'rgba(16, 185, 129, 0.15)' : (hasSavedData ? 'rgba(59, 130, 246, 0.15)' : 'rgba(239, 68, 68, 0.15)'),
                      color: isLive ? '#10b981' : (hasSavedData ? '#60a5fa' : '#f87171'),
                      border: `1px solid ${isLive ? 'rgba(16, 185, 129, 0.3)' : (hasSavedData ? 'rgba(59, 130, 246, 0.3)' : 'rgba(239, 68, 68, 0.3)')}`
                    }}>
                      <span style={{
                        width: '7px',
                        height: '7px',
                        borderRadius: '50%',
                        backgroundColor: isLive ? '#10b981' : (hasSavedData ? '#3b82f6' : '#ef4444'),
                        boxShadow: isLive ? '0 0 8px #10b981' : 'none'
                      }}></span>
                      {isLive
                        ? (isEn ? 'TRANSMITTING LIVE' : 'TRANSMITIENDO EN VIVO')
                        : (hasSavedData
                          ? (isEn ? 'LAST SAVED DATA (DB)' : 'ÚLTIMO DATO GUARDADO EN BD')
                          : (isEn ? 'NO DATA RECORDED' : 'SIN DATOS REGISTRADOS'))}
                    </span>
                    <span style={{ fontSize: '0.7rem', color: '#94a3b8', fontWeight: 600 }}>
                      {isEn ? `Freq: ${baseFreq}s` : `Frecuencia: ${baseFreq}s`}
                    </span>
                  </div>
                );
              })()}
            </div>

            {/* Gauge section */}
            {(() => {
              if (!selectedVariable) return null;

              const resolveValue = (lectura) => {
                if (!lectura) return '--';
                const lKey = String(lectura.data_type || lectura.json_key || lectura.clave_mqtt || lectura.tipo || '').trim().toLowerCase();

                const realValObj = latestReadings.find(r => {
                  if (!r) return false;
                  const rKey = String(r.clave_mqtt || r.json_key || r.data_type || '').trim().toLowerCase();
                  return rKey === lKey || (rKey && lKey && (rKey.includes(lKey) || lKey.includes(rKey)));
                });

                if (realValObj && realValObj.valor !== null && realValObj.valor !== undefined) {
                  const v = realValObj.valor;
                  return typeof v === 'number' ? v.toString() : String(v);
                }

                if (lectura.valor !== undefined && lectura.valor !== null && lectura.valor !== '') {
                  return String(lectura.valor);
                }
                if (lectura.last_value !== undefined && lectura.last_value !== null && lectura.last_value !== '') {
                  return String(lectura.last_value);
                }
                if (lectura.value !== undefined && lectura.value !== null && lectura.value !== '') {
                  return String(lectura.value);
                }

                return '--';
              };

              const valStr = resolveValue(selectedVariable);
              const status = getVariableIndexStatus(selectedVariable, valStr);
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

                  {/* Color bar indicator */}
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
                    {status.range.map((r, i) => (
                      <span key={i} className={status.label === r ? 'active' : ''}>{r}</span>
                    ))}
                  </div>
                </div>
              );
            })()}

            {/* Sensor Readings List */}
            <div className="node-fullscreen-readings-section">
              <span className="node-fullscreen-section-label">
                {isEn ? 'Device Readings (Click to view index)' : 'Lecturas del Dispositivo (Haz clic para ver índice)'}
              </span>

              <div className="node-fullscreen-readings-list">
                {previewNode.lecturas && previewNode.lecturas.length > 0 ? (
                  previewNode.lecturas.map((l, idx) => {
                    const resolveValue = (lectura) => {
                      if (!lectura) return '--';
                      const lKey = String(lectura.data_type || lectura.json_key || lectura.clave_mqtt || lectura.tipo || '').trim().toLowerCase();

                      const realValObj = latestReadings.find(r => {
                        if (!r) return false;
                        const rKey = String(r.clave_mqtt || r.json_key || r.data_type || '').trim().toLowerCase();
                        return rKey === lKey || (rKey && lKey && (rKey.includes(lKey) || lKey.includes(rKey)));
                      });

                      if (realValObj && realValObj.valor !== null && realValObj.valor !== undefined) {
                        const v = realValObj.valor;
                        return typeof v === 'number' ? v.toString() : String(v);
                      }

                      if (lectura.valor !== undefined && lectura.valor !== null && lectura.valor !== '') {
                        return String(lectura.valor);
                      }
                      if (lectura.last_value !== undefined && lectura.last_value !== null && lectura.last_value !== '') {
                        return String(lectura.last_value);
                      }
                      if (lectura.value !== undefined && lectura.value !== null && lectura.value !== '') {
                        return String(lectura.value);
                      }

                      return '--';
                    };

                    const simVal = resolveValue(l);
                    const isTemp = l.data_type.toLowerCase().includes('temp');
                    const isHum = l.data_type.toLowerCase().includes('hum') || l.data_type.toLowerCase().includes('soil');
                    const isAqi = l.data_type.toLowerCase().includes('aqi') || l.data_type.toLowerCase().includes('co2') || l.data_type.toLowerCase().includes('pm');
                    const isSelected = selectedVariable?.data_type === l.data_type;

                    const minExp = (l.minExpected !== undefined && l.minExpected !== null && l.minExpected !== '')
                      ? parseFloat(l.minExpected)
                      : (l.min_expected !== undefined && l.min_expected !== null && l.min_expected !== '')
                        ? parseFloat(l.min_expected)
                        : null;

                    const maxExp = (l.maxExpected !== undefined && l.maxExpected !== null && l.maxExpected !== '')
                      ? parseFloat(l.maxExpected)
                      : (l.max_expected !== undefined && l.max_expected !== null && l.max_expected !== '')
                        ? parseFloat(l.max_expected)
                        : null;

                    const numVal = parseFloat(simVal);
                    let outWarning = null;

                    if (!isNaN(numVal)) {
                      if (minExp !== null && !isNaN(minExp) && numVal < minExp) {
                        outWarning = {
                          type: 'min',
                          msg: isEn
                            ? `Recorded value (${numVal} ${l.unidad || ''}) is below expected minimum (${minExp} ${l.unidad || ''})`
                            : `El valor registrado (${numVal} ${l.unidad || ''}) está por debajo del mínimo esperado (${minExp} ${l.unidad || ''})`
                        };
                      } else if (maxExp !== null && !isNaN(maxExp) && numVal > maxExp) {
                        outWarning = {
                          type: 'max',
                          msg: isEn
                            ? `Recorded value (${numVal} ${l.unidad || ''}) exceeds expected maximum (${maxExp} ${l.unidad || ''})`
                            : `El valor registrado (${numVal} ${l.unidad || ''}) sobrepasa el máximo esperado (${maxExp} ${l.unidad || ''})`
                        };
                      }
                    }

                    return (
                      <div
                        className={`node-fullscreen-reading-item ${isSelected ? 'active' : ''}`}
                        key={idx}
                        onClick={() => setSelectedVariable(l)}
                        style={{ cursor: 'pointer' }}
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
                          <span className="node-fullscreen-reading-name">{l.tipo}</span>
                        </div>
                        <span className="node-fullscreen-reading-value font-mono notranslate" translate="no" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                          <span className="notranslate" translate="no">{simVal}</span> <span className="node-fullscreen-reading-unit notranslate" translate="no">{l.unidad}</span>
                          {outWarning && (
                            <span
                              title={outWarning.msg}
                              style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                color: outWarning.type === 'min' ? '#3b82f6' : '#ef4444',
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
                  })
                ) : (
                  <div className="node-fullscreen-no-readings">
                    {isEn ? 'No variables configured on this node.' : 'Sin variables configuradas en este nodo.'}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}



      {/* ── MODAL INLINE CREAR UBICACIÓN ── */}
      {showModalUbicacion && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px 28px', maxWidth: '580px', width: '100%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', border: '1.5px solid #e2e8f0', animation: 'sensorFormIn 0.2s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1.5px solid #f1f5f9' }}>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 900, color: '#262626' }}>
                {isEn ? 'Create New Location' : 'Crear Nueva Ubicación'}
              </h3>
              <button type="button" onClick={() => setShowModalUbicacion(false)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '6px 12px', cursor: 'pointer', fontWeight: 800, color: '#64748b' }}>
                ✕
              </button>
            </div>
            <form onSubmit={handleCrearUbicacionInline}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
                <div>
                  <label className="iot-label" style={{ marginBottom: '4px' }}>{isEn ? 'Location / Campus Name *' : 'Nombre de la Ubicación / Campus *'}</label>
                  <input
                    type="text"
                    value={newUbiNombre}
                    onChange={e => setNewUbiNombre(e.target.value)}
                    placeholder={isEn ? 'e.g. Campus Chone ULEAM' : 'ej. Campus Chone ULEAM'}
                    className="iot-input"
                    required
                  />
                </div>

                <div>
                  <label className="iot-label" style={{ marginBottom: '4px' }}>{isEn ? 'Description' : 'Descripción / Detalles de Acceso'}</label>
                  <textarea
                    value={newUbiDescripcion}
                    onChange={e => setNewUbiDescripcion(e.target.value)}
                    placeholder={isEn ? 'Brief description of the campus location...' : 'Descripción de la ubicación o detalles de acceso...'}
                    className="iot-input"
                    style={{ minHeight: '60px', resize: 'vertical' }}
                  />
                </div>

                {/* Google Maps Link Input */}
                <div>
                  <label className="iot-label" style={{ marginBottom: '4px' }}>{isEn ? 'Google Maps Link or Search' : 'Enlace de Google Maps o Coordenadas'}</label>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    <input
                      type="text"
                      value={newUbiGoogleLink}
                      onChange={e => {
                        setNewUbiGoogleLink(e.target.value);
                        const coords = extractCoordinatesFromText(e.target.value);
                        if (coords) {
                          setNewUbiLatitud(coords.lat.toFixed(6));
                          setNewUbiLongitud(coords.lng.toFixed(6));
                        }
                      }}
                      placeholder={isEn ? 'Paste Google Maps URL here...' : 'Pega el enlace de Google Maps aquí...'}
                      className="iot-input"
                      style={{ flex: 1 }}
                    />
                    <button
                      type="button"
                      onClick={handleCargarLinkGoogleMapsInline}
                      style={{ padding: '8px 14px', borderRadius: '10px', background: '#262626', color: '#ffffff', border: 'none', fontWeight: 800, fontSize: '0.8rem', cursor: 'pointer', flexShrink: 0 }}
                    >
                      {isEn ? 'Load Link' : 'Cargar Link'}
                    </button>
                  </div>
                </div>

                {/* Interactive Leaflet Map Container */}
                <div>
                  <label className="iot-label" style={{ marginBottom: '4px' }}>{isEn ? 'Georeferencing Point (Click map or drag pin)' : 'Punto Geográfico (Haz clic en el mapa o arrastra el pin)'}</label>
                  <div id="leaflet-modal-map-inline" style={{ height: '170px', borderRadius: '12px', border: '1.5px solid #cbd5e1', width: '100%' }} />
                </div>

                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '12px' }}>
                  <div>
                    <label className="iot-label" style={{ marginBottom: '4px' }}>{isEn ? 'Latitude' : 'Latitud'}</label>
                    <input
                      type="text"
                      value={newUbiLatitud}
                      onChange={e => setNewUbiLatitud(e.target.value)}
                      className="iot-input"
                    />
                  </div>
                  <div>
                    <label className="iot-label" style={{ marginBottom: '4px' }}>{isEn ? 'Longitude' : 'Longitud'}</label>
                    <input
                      type="text"
                      value={newUbiLongitud}
                      onChange={e => setNewUbiLongitud(e.target.value)}
                      className="iot-input"
                    />
                  </div>
                </div>
              </div>

              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '20px', paddingTop: '14px', borderTop: '1.5px solid #f1f5f9' }}>
                <button type="button" onClick={() => setShowModalUbicacion(false)} className="navy-btn-outline" style={{ padding: '8px 16px' }}>
                  {isEn ? 'Cancel' : 'Cancelar'}
                </button>
                <button type="submit" disabled={savingUbi} className="orange-btn-primary" style={{ padding: '8px 20px', borderRadius: '10px' }}>
                  {savingUbi ? (isEn ? 'Saving...' : 'Guardando...') : (isEn ? 'Save & Select' : 'Guardar y Seleccionar')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL INLINE CREAR CATEGORÍA ── */}
      {showModalCategoria && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15, 23, 42, 0.65)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div style={{ background: '#ffffff', borderRadius: '20px', padding: '28px', maxWidth: '440px', width: '100%', boxShadow: '0 20px 40px rgba(0,0,0,0.2)', border: '1.5px solid #e2e8f0', animation: 'sensorFormIn 0.2s ease-out' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '20px', paddingBottom: '12px', borderBottom: '1.5px solid #f1f5f9' }}>
              <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: '#262626' }}>
                {isEn ? 'Create New Category' : 'Crear Nueva Categoría'}
              </h3>
              <button type="button" onClick={() => setShowModalCategoria(false)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '6px 12px', cursor: 'pointer', fontWeight: 800, color: '#64748b' }}>
                ✕
              </button>
            </div>
            <form onSubmit={handleCrearCategoriaInline}>
              <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
                <div>
                  <label className="iot-label" style={{ marginBottom: '6px' }}>{isEn ? 'Category Name *' : 'Nombre de la Categoría *'}</label>
                  <input
                    type="text"
                    value={newCatNombre}
                    onChange={e => setNewCatNombre(e.target.value)}
                    placeholder={isEn ? 'e.g. Air Quality / Weather' : 'ej. Calidad del Aire / Meteorología'}
                    className="iot-input"
                    required
                  />
                </div>
                <div>
                  <label className="iot-label" style={{ marginBottom: '6px' }}>{isEn ? 'Badge Color' : 'Color de Identificación'}</label>
                  <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                    <input
                      type="color"
                      value={newCatColor}
                      onChange={e => setNewCatColor(e.target.value)}
                      style={{ width: '42px', height: '42px', border: 'none', borderRadius: '10px', cursor: 'pointer', background: 'transparent' }}
                    />
                    <span style={{ fontSize: '0.88rem', fontWeight: 800, color: '#262626', textTransform: 'uppercase' }}>{newCatColor}</span>
                  </div>
                </div>
              </div>
              <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '24px', paddingTop: '14px', borderTop: '1.5px solid #f1f5f9' }}>
                <button type="button" onClick={() => setShowModalCategoria(false)} className="navy-btn-outline" style={{ padding: '8px 16px' }}>
                  {isEn ? 'Cancel' : 'Cancelar'}
                </button>
                <button type="submit" disabled={savingCat} className="orange-btn-primary" style={{ padding: '8px 20px', borderRadius: '10px' }}>
                  {savingCat ? (isEn ? 'Saving...' : 'Guardando...') : (isEn ? 'Save & Select' : 'Guardar y Seleccionar')}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ── MODAL VISTA PREVIA DE PLANTILLAS KPI ── */}
      {showModalPlantillaPreview && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 9999, background: 'rgba(15, 23, 42, 0.7)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '20px' }}>
          <div style={{ background: '#ffffff', borderRadius: '20px', padding: '24px', maxWidth: '880px', width: '100%', maxHeight: '85vh', overflowY: 'auto', boxShadow: '0 25px 50px rgba(0,0,0,0.3)', border: '1.5px solid #e2e8f0' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', paddingBottom: '12px', borderBottom: '1.5px solid #f1f5f9' }}>
              <div>
                <h3 style={{ margin: 0, fontSize: '1.25rem', fontWeight: 900, color: '#0f172a' }}>
                  {isEn ? 'KPI Card Templates Gallery' : 'Galería de Plantillas de Tarjetas KPI'}
                </h3>
                <p style={{ margin: '4px 0 0', fontSize: '0.82rem', color: '#64748b' }}>
                  {isEn ? 'Preview how sensor readings will look for this node with each template.' : 'Visualiza cómo se mostrarán las lecturas de los sensores en este nodo con cada plantilla.'}
                </p>
              </div>
              <button type="button" onClick={() => setShowModalPlantillaPreview(false)} style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '6px 12px', cursor: 'pointer', fontWeight: 800, color: '#64748b' }}>
                ✕
              </button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(320px, 1fr))', gap: '20px', margin: '20px 0' }}>
              {/* Plantilla Estándar Por Defecto */}
              <div
                style={{
                  border: !plantillaId ? '2.5px solid #2563eb' : '1.5px solid #cbd5e1',
                  borderRadius: '14px',
                  padding: '16px',
                  backgroundColor: !plantillaId ? '#eff6ff' : '#ffffff',
                  display: 'flex',
                  flexDirection: 'column',
                  justifyContent: 'space-between'
                }}
              >
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                    <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#1e293b' }}>
                      {isEn ? 'Default System Template' : 'Plantilla Estándar (Por Defecto)'}
                    </h4>
                    {!plantillaId && (
                      <span style={{ fontSize: '0.72rem', backgroundColor: '#2563eb', color: '#ffffff', padding: '2px 8px', borderRadius: '10px', fontWeight: 700 }}>
                        {isEn ? 'Selected' : 'Seleccionada'}
                      </span>
                    )}
                  </div>
                  <div style={{ margin: '10px 0' }}>
                    <KPICardRenderer plantilla={null} data={{ valor: '267.64', unidad: '°k', sensor: 'BME280', variable: 'TEMPERATURA', fecha: '16/09/2026, 20:28:40' }} isPreview={true} />
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => { setPlantillaId(''); setShowModalPlantillaPreview(false); }}
                  style={{
                    width: '100%',
                    padding: '8px',
                    borderRadius: '8px',
                    border: 'none',
                    backgroundColor: !plantillaId ? '#1e40af' : '#2563eb',
                    color: '#ffffff',
                    fontWeight: 700,
                    fontSize: '0.82rem',
                    cursor: 'pointer',
                    marginTop: '12px'
                  }}
                >
                  {!plantillaId ? (isEn ? 'Currently Selected' : 'Seleccionada Actualmente') : (isEn ? 'Use Default Template' : 'Usar Plantilla Estándar')}
                </button>
              </div>

              {/* Plantillas dinámicas de la BD */}
              {plantillasList.map((p) => {
                const isSelected = plantillaId == p.id;
                return (
                  <div
                    key={p.id}
                    style={{
                      border: isSelected ? '2.5px solid #2563eb' : '1.5px solid #e2e8f0',
                      borderRadius: '14px',
                      padding: '16px',
                      backgroundColor: isSelected ? '#eff6ff' : '#ffffff',
                      display: 'flex',
                      flexDirection: 'column',
                      justifyContent: 'space-between'
                    }}
                  >
                    <div>
                      <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px' }}>
                        <h4 style={{ margin: 0, fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>
                          {p.nombre}
                        </h4>
                        {isSelected && (
                          <span style={{ fontSize: '0.72rem', backgroundColor: '#2563eb', color: '#ffffff', padding: '2px 8px', borderRadius: '10px', fontWeight: 700 }}>
                            {isEn ? 'Selected' : 'Seleccionada'}
                          </span>
                        )}
                      </div>
                      {p.descripcion && (
                        <p style={{ fontSize: '0.78rem', color: '#64748b', margin: '0 0 10px 0' }}>{p.descripcion}</p>
                      )}
                      <div style={{ margin: '10px 0' }}>
                        <KPICardRenderer plantilla={p} data={{ valor: '267.64', unidad: '°k', sensor: 'BME280', variable: 'TEMPERATURA', fecha: '16/09/2026, 20:28:40' }} isPreview={true} />
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => { setPlantillaId(p.id); setShowModalPlantillaPreview(false); }}
                      style={{
                        width: '100%',
                        padding: '8px',
                        borderRadius: '8px',
                        border: 'none',
                        backgroundColor: isSelected ? '#1e40af' : '#2563eb',
                        color: '#ffffff',
                        fontWeight: 700,
                        fontSize: '0.82rem',
                        cursor: 'pointer',
                        marginTop: '12px'
                      }}
                    >
                      {isSelected ? (isEn ? 'Currently Selected' : 'Seleccionada Actualmente') : (isEn ? 'Select Template' : 'Seleccionar esta Plantilla')}
                    </button>
                  </div>
                );
              })}
            </div>

            <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: '16px', paddingTop: '12px', borderTop: '1.5px solid #f1f5f9' }}>
              <button type="button" onClick={() => setShowModalPlantillaPreview(false)} className="navy-btn-outline" style={{ padding: '8px 20px' }}>
                {isEn ? 'Close' : 'Cerrar'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── MODAL PURGAR Y ELIMINAR REGISTROS DE TELEMETRÍA O NODO ── */}
      {purgeNodeTarget !== null && (
        <div style={{ position: 'fixed', inset: 0, zIndex: 999999, background: 'rgba(15, 23, 42, 0.75)', backdropFilter: 'blur(4px)', display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '16px' }}>
          <div className="purge-modal-card" style={{ background: '#ffffff', borderRadius: '20px', padding: '26px 30px', maxWidth: '540px', width: '100%', maxHeight: '90vh', overflowY: 'auto', boxShadow: '0 25px 50px -12px rgba(0, 0, 0, 0.35)', border: '1.5px solid #cbd5e1', animation: 'sensorFormIn 0.2s ease-out' }}>

            {/* Header del Modal */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '18px', paddingBottom: '14px', borderBottom: '1.5px solid #f1f5f9' }}>
              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                <div style={{ width: '36px', height: '36px', borderRadius: '10px', background: '#fef2f2', border: '1px solid #fca5a5', color: '#dc2626', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0 }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  </svg>
                </div>
                <div>
                  <h3 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 900, color: '#0f172a', lineHeight: 1.2 }}>
                    {isEn ? 'Purge Telemetry / Manage Node' : 'Gestión de Borrado de Datos'}
                  </h3>
                  <span style={{ fontSize: '0.78rem', color: '#64748b', fontWeight: 700 }}>
                    {purgeNodeTarget === 'ALL'
                      ? (isEn ? 'System-wide Telemetry Cleanup' : 'Limpieza General de Telemetría')
                      : (isEn ? `Node: ${purgeNodeTarget.nombre}` : `Nodo: ${purgeNodeTarget.nombre}`)}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setPurgeNodeTarget(null)}
                style={{ background: '#f1f5f9', border: 'none', borderRadius: '8px', padding: '6px 12px', cursor: 'pointer', fontWeight: 800, color: '#64748b' }}
              >
                ✕
              </button>
            </div>

            {/* Opciones de Borrado */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: '16px' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 800, color: '#334155', textTransform: 'uppercase', letterSpacing: '0.04em' }}>
                {isEn ? 'Select Deletion Scope:' : 'Selecciona qué deseas eliminar:'}
              </span>

              {/* Opción 1: Borrar TODAS las lecturas de este nodo */}
              {purgeNodeTarget !== 'ALL' && (
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '12px 14px', borderRadius: '12px', border: purgeOption === 'node_all' ? '2px solid #ef4444' : '1.5px solid #cbd5e1', background: purgeOption === 'node_all' ? '#fef2f2' : '#ffffff', cursor: 'pointer', transition: 'all 0.2s ease' }}>
                  <input
                    type="radio"
                    name="purgeOption"
                    value="node_all"
                    checked={purgeOption === 'node_all'}
                    onChange={() => setPurgeOption('node_all')}
                    style={{ marginTop: '3px', accentColor: '#ef4444' }}
                  />
                  <div>
                    <strong style={{ fontSize: '0.9rem', color: '#0f172a', display: 'block' }}>
                      {isEn ? 'Clear ALL telemetry for this node (SQL Delete)' : 'Vaciar TODAS las lecturas de este nodo'}
                    </strong>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                      {isEn ? 'Deletes all historic sensor values recorded for this node without removing node configuration.' : 'Elimina de forma directa todas las lecturas registradas para este nodo manteniendo la configuración.'}
                    </span>
                  </div>
                </label>
              )}

              {/* Opción 2: Rango de Fechas en este nodo */}
              {purgeNodeTarget !== 'ALL' && (
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '12px 14px', borderRadius: '12px', border: purgeOption === 'node_range' ? '2px solid #ef4444' : '1.5px solid #cbd5e1', background: purgeOption === 'node_range' ? '#fef2f2' : '#ffffff', cursor: 'pointer', transition: 'all 0.2s ease' }}>
                  <input
                    type="radio"
                    name="purgeOption"
                    value="node_range"
                    checked={purgeOption === 'node_range'}
                    onChange={() => setPurgeOption('node_range')}
                    style={{ marginTop: '3px', accentColor: '#ef4444' }}
                  />
                  <div style={{ width: '100%' }}>
                    <strong style={{ fontSize: '0.9rem', color: '#0f172a', display: 'block' }}>
                      {isEn ? 'Filter by Date Range / Period' : 'Filtrar por Rango de Fechas o Período'}
                    </strong>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                      {isEn ? 'Select a specific date frame to delete only matching telemetry.' : 'Permite eliminar únicamente las lecturas comprendidas en un lapso de tiempo específico.'}
                    </span>

                    {/* Despliegue de Opciones de Rango */}
                    {purgeOption === 'node_range' && (
                      <div style={{ marginTop: '12px', paddingTop: '10px', borderTop: '1px solid #fca5a5', display: 'flex', flexDirection: 'column', gap: '10px' }} onClick={(e) => e.stopPropagation()}>
                        <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                          <button
                            type="button"
                            onClick={() => setPurgeRangeQuick('24h')}
                            style={{ padding: '5px 10px', borderRadius: '8px', border: purgeRangeQuick === '24h' ? '1.5px solid #ef4444' : '1px solid #cbd5e1', background: purgeRangeQuick === '24h' ? '#ef4444' : '#ffffff', color: purgeRangeQuick === '24h' ? '#ffffff' : '#475569', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer' }}
                          >
                            {isEn ? 'Last 24 Hours' : 'Últimas 24h'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPurgeRangeQuick('7d')}
                            style={{ padding: '5px 10px', borderRadius: '8px', border: purgeRangeQuick === '7d' ? '1.5px solid #ef4444' : '1px solid #cbd5e1', background: purgeRangeQuick === '7d' ? '#ef4444' : '#ffffff', color: purgeRangeQuick === '7d' ? '#ffffff' : '#475569', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer' }}
                          >
                            {isEn ? 'Last 7 Days' : 'Últimos 7 días'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPurgeRangeQuick('30d')}
                            style={{ padding: '5px 10px', borderRadius: '8px', border: purgeRangeQuick === '30d' ? '1.5px solid #ef4444' : '1px solid #cbd5e1', background: purgeRangeQuick === '30d' ? '#ef4444' : '#ffffff', color: purgeRangeQuick === '30d' ? '#ffffff' : '#475569', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer' }}
                          >
                            {isEn ? 'Last 30 Days' : 'Últimos 30 días'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPurgeRangeQuick('older_30d')}
                            style={{ padding: '5px 10px', borderRadius: '8px', border: purgeRangeQuick === 'older_30d' ? '1.5px solid #ef4444' : '1px solid #cbd5e1', background: purgeRangeQuick === 'older_30d' ? '#ef4444' : '#ffffff', color: purgeRangeQuick === 'older_30d' ? '#ffffff' : '#475569', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer' }}
                          >
                            {isEn ? 'Older than 30 Days' : 'Anteriores a 30 días'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setPurgeRangeQuick('custom')}
                            style={{ padding: '5px 10px', borderRadius: '8px', border: purgeRangeQuick === 'custom' ? '1.5px solid #ef4444' : '1px solid #cbd5e1', background: purgeRangeQuick === 'custom' ? '#ef4444' : '#ffffff', color: purgeRangeQuick === 'custom' ? '#ffffff' : '#475569', fontSize: '0.78rem', fontWeight: 800, cursor: 'pointer' }}
                          >
                            {isEn ? 'Custom Range' : 'Rango Personalizado'}
                          </button>
                        </div>

                        {purgeRangeQuick === 'custom' && (
                          <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px', marginTop: '6px' }}>
                            <div>
                              <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '3px' }}>
                                {isEn ? 'From Date:' : 'Desde (Fecha Inicio):'}
                              </label>
                              <input
                                type="date"
                                value={purgeFromDate}
                                onChange={(e) => setPurgeFromDate(e.target.value)}
                                className="iot-input"
                                style={{ padding: '6px 10px', fontSize: '0.82rem' }}
                              />
                            </div>
                            <div>
                              <label style={{ fontSize: '0.75rem', fontWeight: 700, color: '#475569', display: 'block', marginBottom: '3px' }}>
                                {isEn ? 'To Date:' : 'Hasta (Fecha Fin):'}
                              </label>
                              <input
                                type="date"
                                value={purgeToDate}
                                onChange={(e) => setPurgeToDate(e.target.value)}
                                className="iot-input"
                                style={{ padding: '6px 10px', fontSize: '0.82rem' }}
                              />
                            </div>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </label>
              )}


              {/* Opción 4: Eliminar completamente la estructura del nodo */}
              {purgeNodeTarget !== 'ALL' && (
                <label style={{ display: 'flex', alignItems: 'flex-start', gap: '12px', padding: '12px 14px', borderRadius: '12px', border: purgeOption === 'delete_node' ? '2px solid #475569' : '1.5px solid #cbd5e1', background: purgeOption === 'delete_node' ? '#f8fafc' : '#ffffff', cursor: 'pointer', transition: 'all 0.2s ease' }}>
                  <input
                    type="radio"
                    name="purgeOption"
                    value="delete_node"
                    checked={purgeOption === 'delete_node'}
                    onChange={() => setPurgeOption('delete_node')}
                    style={{ marginTop: '3px', accentColor: '#475569' }}
                  />
                  <div>
                    <strong style={{ fontSize: '0.9rem', color: '#1e293b', display: 'block' }}>
                      {isEn ? 'Unlink & Delete Node Record' : 'Eliminar el Nodo Completo (Desvincular del sistema)'}
                    </strong>
                    <span style={{ fontSize: '0.78rem', color: '#64748b' }}>
                      {isEn ? 'Removes node registration, topic configurations, and metrics from the system.' : 'Remueve completamente el nodo, sus tópicos MQTT y parametrización de la base de datos.'}
                    </span>
                  </div>
                </label>
              )}
            </div>

            {/* Footer con Acciones */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '10px', marginTop: '24px', paddingTop: '16px', borderTop: '1.5px solid #f1f5f9' }}>
              <button
                type="button"
                onClick={() => setPurgeNodeTarget(null)}
                className="navy-btn-outline"
                style={{ padding: '8px 16px', borderRadius: '10px' }}
              >
                {isEn ? 'Cancel' : 'Cancelar'}
              </button>
              <button
                type="button"
                disabled={isPurging}
                onClick={ejecutarPurga}
                style={{ padding: '8px 20px', borderRadius: '10px', background: purgeOption === 'delete_node' ? '#334155' : '#dc2626', color: '#ffffff', border: 'none', fontWeight: 800, fontSize: '0.88rem', cursor: isPurging ? 'wait' : 'pointer', opacity: isPurging ? 0.7 : 1, display: 'inline-flex', alignItems: 'center', gap: '6px' }}
              >
                {isPurging ? (
                  <span>{isEn ? 'Processing...' : 'Procesando...'}</span>
                ) : (
                  <span>{purgeOption === 'delete_node' ? (isEn ? 'Delete Node' : 'Eliminar Nodo') : (isEn ? 'Purge Selected Data' : 'Purgar Lecturas')}</span>
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal de Vista Previa en Vivo de Plantilla KPI */}
      {previewModalState.open && previewModalState.plantilla && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 999999,
            background: 'rgba(15, 23, 42, 0.75)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '20px'
          }}
          onClick={() => setPreviewModalState({ open: false, plantilla: null, metric: null, sensorName: '' })}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              padding: '24px',
              maxWidth: '560px',
              width: '100%',
              boxShadow: '0 25px 50px -12px rgba(0,0,0,0.35)'
            }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <div>
                <h3 style={{ margin: 0, color: '#0f2c59', fontSize: '1.2rem', fontWeight: 800 }}>
                  {isEn ? 'KPI Template Preview' : 'Vista Previa de Plantilla KPI'}
                </h3>
                <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 600 }}>
                  {previewModalState.plantilla.nombre} (#{previewModalState.plantilla.id})
                </span>
              </div>
              <button
                type="button"
                onClick={() => setPreviewModalState({ open: false, plantilla: null, metric: null, sensorName: '' })}
                style={{
                  background: '#f1f5f9',
                  border: 'none',
                  borderRadius: '50%',
                  width: '32px',
                  height: '32px',
                  cursor: 'pointer',
                  fontWeight: 'bold',
                  color: '#64748b',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                ✕
              </button>
            </div>

            <div style={{ background: '#0f172a', padding: '24px', borderRadius: '14px', display: 'flex', justifyContent: 'center', alignItems: 'center', minHeight: '280px' }}>
              <KPICardRenderer
                plantilla={previewModalState.plantilla}
                data={{
                  valor: '28.50',
                  unidad: previewModalState.metric?.unit || '°C',
                  sensor: previewModalState.sensorName || 'Sensor IoT',
                  variable: previewModalState.metric?.alias || previewModalState.metric?.name || 'TEMPERATURA',
                  fecha: new Date().toLocaleString()
                }}
                metricItem={{
                  minExpected: previewModalState.metric?.min_expected || 0,
                  maxExpected: previewModalState.metric?.max_expected || 100,
                  alias: previewModalState.metric?.alias || previewModalState.metric?.name,
                  description: previewModalState.metric?.description || previewModalState.metric?.descripcion || ''
                }}
                isPreview={true}
              />
            </div>

            <div style={{ marginTop: '20px', display: 'flex', justifyContent: 'flex-end' }}>
              <button
                type="button"
                onClick={() => setPreviewModalState({ open: false, plantilla: null, metric: null, sensorName: '' })}
                style={{
                  background: '#ff9f1c',
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '8px',
                  padding: '10px 24px',
                  fontWeight: '700',
                  fontSize: '0.9rem',
                  cursor: 'pointer'
                }}
              >
                {isEn ? 'Close' : 'Cerrar'}
              </button>
            </div>
          </div>
        </div>
      )}

    </div>
  );
}

