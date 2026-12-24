import { API_BASE_URL, fetchWithAuth } from '../../config/api';
import AdminLoader from '../../components/admin/AdminLoader';
import React, { useState, useEffect, useRef } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { useLanguage } from '../../context/LanguageContext';
import { useSaving } from '../../context/SavingContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning';
import { checkWritePermission, checkSuperadminPermission } from '../../utils/rbac';
import '../../styles/components/admin/GestionarMetricas.css';
import Combobox from '../../components/Combobox';
import iotLogoDefault from '../../assets/IOT-LOGO.png';

const CustomItemsPerPageSelect = ({ value, onChange, options = [6, 12, 24, 48], language = 'es' }) => {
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
          color: '#0f2c59',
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

const convertImageToWebP = (file, quality = 0.85) => {
  return new Promise((resolve, reject) => {
    const img = new Image();
    const url = URL.createObjectURL(file);
    img.src = url;
    img.onload = () => {
      URL.revokeObjectURL(url);
      const canvas = document.createElement('canvas');
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext('2d');
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((blob) => {
        if (blob) {
          const webpFile = new File([blob], file.name.replace(/\.[^/.]+$/, "") + ".webp", { type: "image/webp" });
          resolve({ webpFile, dataUrl: canvas.toDataURL('image/webp', quality) });
        } else {
          reject(new Error("Canvas toBlob failed"));
        }
      }, 'image/webp', quality);
    };
    img.onerror = (err) => {
      URL.revokeObjectURL(url);
      reject(err);
    };
  });
};

export default function GestionarMetricas() {
  const { language } = useLanguage();
  const { showSaving, hideSaving } = useSaving();
  const isEn = language === 'en';
  const { pageNum } = useParams();
  const navigate = useNavigate();

  usePageTitle({ es: 'Métricas / Unidades', en: 'Metrics / Units' }, 'Admin · IoT ULEAM');

  const [metricas, setMetricas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editandoId, setEditandoId] = useState(null);

  // Alerta de cambios pendientes al recargar o navegar
  useUnsavedChangesWarning(showForm);

  const symbolFileInputRef = useRef(null);

  // Metric General Form Fields
  const [nombre, setNombre] = useState('');
  const [baseUnit, setBaseUnit] = useState('');
  const [symbolImage, setSymbolImage] = useState('');
  const [symbolFile, setSymbolFile] = useState(null);

  // Subvariables / Unidades (Array of rows)
  const [subvariables, setSubvariables] = useState([]);

  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (saving) {
      showSaving();
    } else {
      hideSaving();
    }
  }, [saving, showSaving, hideSaving]);
  const [busqueda, setBusqueda] = useState('');
  const [orden, setOrden] = useState(null);
  const [showOrdenPanel, setShowOrdenPanel] = useState(false);

  const filterDropdownRef = useRef(null);

  // Close filter panel on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (filterDropdownRef.current && !filterDropdownRef.current.contains(event.target)) {
        setShowOrdenPanel(false);
      }
    };
    if (showOrdenPanel) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showOrdenPanel]);

  // Pagination
  const [itemsPerPage, setItemsPerPage] = useState(6);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState([]);

  // Sincronización de paginación con la URL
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
    const metricsPath = language === 'en' ? 'metrics' : 'metricas';
    if (p === 1) {
      navigate(`${langPrefix}/admin/${metricsPath}`);
    } else {
      navigate(`${langPrefix}/admin/${metricsPath}/page/${p}`);
    }
  };

  useEffect(() => {
    if (currentPage !== 1 && busqueda) {
      cambiarPagina(1);
    }
  }, [busqueda, orden]);

  const metricasFiltradas = metricas
    .filter(m => {
      const query = busqueda.toLowerCase().trim();
      if (!query) return true;
      const nameStr = (m.name || m.name_es || m.nombre || '').toLowerCase();
      const matchName = nameStr.includes(query);

      const unitsList = m.units || [];
      const matchUnits = unitsList.some(u => {
        const uName = (u.name || u.name_es || '').toLowerCase();
        const uSymbol = (u.unit || '').toLowerCase();
        const uKeys = u.json_keys || [];
        return uName.includes(query) || uSymbol.includes(query) || uKeys.some(k => (k.key_name || '').toLowerCase().includes(query));
      });

      const keysList = m.json_keys || [];
      const matchKeys = keysList.some(k => (k.key_name || '').toLowerCase().includes(query));

      return matchName || matchUnits || matchKeys;
    })
    .sort((a, b) => {
      const nameA = a.name || a.name_es || a.nombre || '';
      const nameB = b.name || b.name_es || b.nombre || '';
      if (orden === 'name_asc') return nameA.localeCompare(nameB);
      if (orden === 'name_desc') return nameB.localeCompare(nameA);
      if (orden === 'desc') return b.id - a.id;
      return a.id - b.id;
    });

  const totalPages = Math.ceil(metricasFiltradas.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const paginatedMetricas = metricasFiltradas.slice(startIndex, startIndex + itemsPerPage);

  const cargarMetricas = () => {
    setLoading(true);
    setSelectedIds([]);
    fetch(`${API_BASE_URL}/metricas?lang=${language}`)
      .then(r => r.json())
      .then(data => { setMetricas(Array.isArray(data) ? data : []); })
      .catch((err) => {
        console.error('Error loading metrics:', err);
        setMetricas([]);
      })
      .finally(() => setLoading(false));
  };

  useEffect(() => { cargarMetricas(); }, [language]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (!e.target.closest('.met-filter-group-orden')) {
        setShowOrdenPanel(false);
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  const obtenerTextoOrden = () => {
    if (orden === 'desc') return isEn ? 'Newest first' : 'Más recientes primero';
    if (orden === 'name_asc') return isEn ? 'Name (A-Z)' : 'Nombre (A-Z)';
    if (orden === 'name_desc') return isEn ? 'Name (Z-A)' : 'Nombre (Z-A)';
    if (orden === 'asc') return isEn ? 'Oldest first' : 'Más antiguos primero';
    return isEn ? 'Sort' : 'Ordenar';
  };

  const sortSubvariablesByBaseUnit = (subsList, targetBaseUnit) => {
    if (!targetBaseUnit || !targetBaseUnit.trim() || !subsList || subsList.length === 0) {
      return subsList;
    }
    const cleanTarget = targetBaseUnit.trim().toLowerCase();
    const matchIdx = subsList.findIndex(s => (s.unit || '').trim().toLowerCase() === cleanTarget);
    if (matchIdx > 0) {
      const listCopy = [...subsList];
      const [matchedItem] = listCopy.splice(matchIdx, 1);
      listCopy.unshift(matchedItem);
      return listCopy;
    }
    return subsList;
  };

  const handleSetUniversalUnit = (subIdx) => {
    const targetSub = subvariables[subIdx];
    if (!targetSub) return;
    const unitVal = (targetSub.unit || '').trim();

    if (!unitVal) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Missing Unit' : 'Unidad vacía',
        text: isEn
          ? 'Please enter a unit symbol (e.g. °C, m/s) in this row before setting it as Universal.'
          : 'Por favor ingresa un símbolo de unidad (ej. °C, m/s) en la fila antes de designarla como Universal.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    setBaseUnit(unitVal);
    setSubvariables(prev => sortSubvariablesByBaseUnit(prev, unitVal));

    Swal.fire({
      icon: 'success',
      title: isEn ? 'Universal Unit Set!' : '¡Unidad Universal Establecida!',
      text: isEn
        ? `"${unitVal}" is now designated as the Base/Universal Unit.`
        : `"${unitVal}" ha sido designada como la Unidad Base / Universal.`,
      toast: true,
      position: 'top-end',
      showConfirmButton: false,
      timer: 2200
    });
  };

  const limpiar = () => {
    setEditandoId(null);
    setNombre('');
    setBaseUnit('');
    setSymbolImage('');
    setSymbolFile(null);
    setSubvariables([]);
    setSaving(false);
  };

  const abrirCreacion = () => {
    if (!checkWritePermission()) return;
    limpiar();
    setSubvariables([
      {
        id: null,
        name: '',
        unit: '',
        input_formula: '',
        output_formula: '',
        min_expected: '',
        max_expected: '',
        json_keys: [{ key_name: '', is_standard: true }],
        standard_json_key: '',
        new_key_input: ''
      }
    ]);
    setShowForm(true);
  };

  const cancelar = () => { limpiar(); setShowForm(false); };

  const handleImageChange = async (e) => {
    const file = e.target.files[0];
    if (!file) return;

    if (file.size > 5 * 1024 * 1024) {
      Swal.fire({
        icon: 'error',
        title: isEn ? 'File too large' : 'Archivo demasiado grande',
        text: isEn ? 'Image must be smaller than 5MB.' : 'La imagen debe ser menor a 5MB.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    try {
      const { webpFile, dataUrl } = await convertImageToWebP(file);
      setSymbolFile(webpFile);
      setSymbolImage(dataUrl);
    } catch (err) {
      console.error('Error converting image to WebP:', err);
      setSymbolFile(file);
      const reader = new FileReader();
      reader.onloadend = () => { setSymbolImage(reader.result); };
      reader.readAsDataURL(file);
    }
  };

  const removeImage = () => {
    setSymbolImage('/symbols/default.webp');
    setSymbolFile(null);
  };

  // Subvariables Handler Functions
  const handleAddSubvariable = () => {
    setSubvariables(prev => [
      ...prev,
      {
        id: null,
        name: '',
        unit: '',
        input_formula: '',
        output_formula: '',
        min_expected: '',
        max_expected: '',
        json_keys: [{ key_name: '', is_standard: true }],
        standard_json_key: '',
        new_key_input: '',
        expanded_keys: false
      }
    ]);
  };

  const handleRemoveSubvariable = (subIdx) => {
    setSubvariables(prev => prev.filter((_, idx) => idx !== subIdx));
  };

  const handleUpdateSubvariable = (subIdx, field, val) => {
    setSubvariables(prev => prev.map((item, idx) => {
      if (idx === subIdx) {
        let finalVal = val;
        if (field === 'input_formula' || field === 'output_formula') {
          finalVal = val.replace(/[a-wy-zA-WY-Z]/g, '');
        }
        return { ...item, [field]: finalVal };
      }
      return item;
    }));
  };

  const handleToggleExpandKeys = (subIdx) => {
    setSubvariables(prev => prev.map((item, idx) => {
      if (idx === subIdx) {
        return { ...item, expanded_keys: !item.expanded_keys };
      }
      return item;
    }));
  };

  const handleRemoveKeyFromSubvariable = (subIdx, keyNameToRemove) => {
    setSubvariables(prev => prev.map((item, idx) => {
      if (idx === subIdx) {
        const nextKeys = item.json_keys.filter(k => {
          const kName = typeof k === 'string' ? k : k.key_name;
          return kName.toLowerCase() !== keyNameToRemove.toLowerCase();
        });

        const currentStd = item.standard_json_key || '';
        const wasStd = currentStd.toLowerCase() === keyNameToRemove.toLowerCase();
        const firstKey = nextKeys[0] ? (typeof nextKeys[0] === 'string' ? nextKeys[0] : nextKeys[0].key_name) : '';
        const newStd = wasStd ? firstKey : currentStd;

        const updatedKeys = nextKeys.map(k => {
          const kName = typeof k === 'string' ? k : k.key_name;
          return {
            key_name: kName,
            is_standard: kName.toLowerCase() === newStd.toLowerCase()
          };
        });

        return {
          ...item,
          standard_json_key: newStd,
          json_keys: updatedKeys
        };
      }
      return item;
    }));
  };

  // Add JSON key to specific subvariable row
  const handleAddKeyToSubvariable = (subIdx, directKeyName = null) => {
    const sub = subvariables[subIdx];
    if (!sub) return;
    const rawVal = directKeyName != null ? directKeyName : sub.new_key_input;
    const clean = (rawVal || '').trim().replace(/\s+/g, '_').replace(/[^a-zA-Z0-9_.-]/g, '');
    if (!clean) return;

    if (sub.json_keys.some(k => (typeof k === 'string' ? k : k.key_name).toLowerCase() === clean.toLowerCase())) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Key exists' : 'Clave ya existe',
        text: isEn ? 'This JSON key is already added to this unit.' : 'Esta clave JSON ya está agregada a esta unidad.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    const isFirst = sub.json_keys.length === 0;

    setSubvariables(prev => prev.map((item, idx) => {
      if (idx === subIdx) {
        const nextKeys = [...item.json_keys, { key_name: clean, is_standard: isFirst }];
        return {
          ...item,
          json_keys: nextKeys,
          standard_json_key: isFirst ? clean : item.standard_json_key,
          new_key_input: ''
        };
      }
      return item;
    }));
  };

  // Select standard key for subvariable row
  const handleSelectStandardKey = (subIdx, selectedKeyName) => {
    setSubvariables(prev => prev.map((item, idx) => {
      if (idx === subIdx) {
        const nextKeys = item.json_keys.map(k => {
          const kName = typeof k === 'string' ? k : k.key_name;
          return {
            key_name: kName,
            is_standard: kName.toLowerCase() === selectedKeyName.toLowerCase()
          };
        });
        return {
          ...item,
          standard_json_key: selectedKeyName,
          json_keys: nextKeys
        };
      }
      return item;
    }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!nombre.trim()) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Incomplete fields' : 'Campos incompletos',
        text: isEn ? 'Please enter metric name.' : 'Por favor ingresa el nombre de la métrica.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    if (subvariables.length === 0) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Missing subvariables' : 'Faltan subvariables',
        text: isEn ? 'Please add at least one unit/subvariable row.' : 'Por favor añade al menos una fila de subvariable / unidad.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    // Validar que TODOS los campos requeridos de CADA subvariable estén completamente llenos
    for (let i = 0; i < subvariables.length; i++) {
      const sub = subvariables[i];
      const rowNum = i + 1;

      if (!sub.name || !sub.name.trim()) {
        Swal.fire({
          icon: 'warning',
          title: isEn ? 'Incomplete field' : 'Campo incompleto',
          text: isEn
            ? `Subvariable #${rowNum} is missing a Name.`
            : `Por favor ingresa el Nombre para la subvariable #${rowNum}.`,
          confirmButtonColor: '#2563eb'
        });
        return;
      }

      if (!sub.unit || !sub.unit.trim()) {
        Swal.fire({
          icon: 'warning',
          title: isEn ? 'Incomplete field' : 'Campo incompleto',
          text: isEn
            ? `Subvariable #${rowNum} is missing a Unit.`
            : `Por favor ingresa la Unidad para la subvariable #${rowNum}.`,
          confirmButtonColor: '#2563eb'
        });
        return;
      }

      const stdKey = sub.standard_json_key || (sub.json_keys && sub.json_keys[0] ? (typeof sub.json_keys[0] === 'string' ? sub.json_keys[0] : sub.json_keys[0].key_name) : '');
      if (!stdKey || !stdKey.trim()) {
        Swal.fire({
          icon: 'warning',
          title: isEn ? 'Incomplete field' : 'Campo incompleto',
          text: isEn
            ? `Subvariable #${rowNum} is missing a Standard JSON Key.`
            : `Por favor asigna o crea una Clave JSON Estándar para la subvariable #${rowNum}.`,
          confirmButtonColor: '#2563eb'
        });
        return;
      }
    }

    // Validar que no existan dos subvariables con la misma unidad dentro de la métrica
    const unitTracker = new Set();
    for (const sub of subvariables) {
      const uSym = (sub.unit || '').trim().toLowerCase();
      if (uSym && unitTracker.has(uSym)) {
        Swal.fire({
          icon: 'warning',
          title: isEn ? 'Duplicate Unit' : 'Unidad duplicada',
          text: isEn
            ? `The unit "${sub.unit}" is repeated in this metric. Each subvariable/unit inside a metric must be different.`
            : `La unidad "${sub.unit}" está repetida en esta métrica. Las subvariables de una misma métrica deben tener unidades diferentes.`,
          confirmButtonColor: '#2563eb'
        });
        return;
      }
      if (uSym) unitTracker.add(uSym);
    }

    setSaving(true);

    try {
      let metricId = editandoId;

      let cleanSymbolImage = symbolImage;
      if (cleanSymbolImage && cleanSymbolImage.startsWith('data:')) {
        cleanSymbolImage = undefined;
      }

      const formattedUnits = subvariables.map(s => {
        const validKeys = s.json_keys
          .map(k => typeof k === 'string' ? { key_name: k, is_standard: false } : k)
          .filter(k => k.key_name && k.key_name.trim());

        const stdKey = s.standard_json_key || (validKeys[0] ? validKeys[0].key_name : '');

        const minVal = (s.min_expected !== '' && s.min_expected !== null && s.min_expected !== undefined)
          ? parseFloat(s.min_expected)
          : 0;

        const maxVal = (s.max_expected !== '' && s.max_expected !== null && s.max_expected !== undefined)
          ? parseFloat(s.max_expected)
          : 100;

        return {
          id: s.id || null,
          name: s.name.trim() || nombre.trim(),
          unit: s.unit.trim(),
          input_formula: s.input_formula && s.input_formula.trim() ? s.input_formula.trim() : null,
          output_formula: s.output_formula && s.output_formula.trim() ? s.output_formula.trim() : null,
          min_expected: isNaN(minVal) ? 0 : minVal,
          max_expected: isNaN(maxVal) ? 100 : maxVal,
          standard_json_key: stdKey,
          json_keys: validKeys
        };
      });

      const payload = {
        name: nombre.trim(),
        base_unit: baseUnit.trim() || null,
        units: formattedUnits
      };
      if (cleanSymbolImage !== undefined) {
        payload.symbol_image = cleanSymbolImage;
      }

      if (editandoId) {
        const res = await fetchWithAuth(`${API_BASE_URL}/metricas/${editandoId}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error();
      } else {
        const res = await fetchWithAuth(`${API_BASE_URL}/metricas`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload)
        });
        if (!res.ok) throw new Error();
        const createdMetric = await res.json();
        metricId = createdMetric.id;
      }

      if (symbolFile && metricId) {
        const formData = new FormData();
        formData.append('image', symbolFile);

        await fetchWithAuth(`${API_BASE_URL}/metricas/${metricId}/upload-symbol`, {
          method: 'POST',
          body: formData
        });
      }

      Swal.fire({
        icon: 'success',
        title: editandoId ? (isEn ? 'Updated!' : '¡Actualizado!') : (isEn ? 'Registered!' : '¡Registrado!'),
        text: editandoId ? (isEn ? 'Metric updated successfully.' : 'La métrica se actualizó correctamente.') : (isEn ? 'Metric created successfully.' : 'La métrica se creó correctamente.'),
        confirmButtonColor: '#2563eb'
      });

      cancelar();
      cargarMetricas();
    } catch (err) {
      console.error("Error saving metric:", err);
      Swal.fire({
        icon: 'error',
        title: isEn ? 'Something went wrong' : 'Algo salió mal',
        text: isEn ? 'Could not save metric. Try again.' : 'No se pudo guardar la métrica. Inténtalo de nuevo.',
        confirmButtonColor: '#2563eb'
      });
    } finally {
      setSaving(false);
    }
  };

  const cargarEdicion = (m) => {
    if (!checkWritePermission()) return;
    setEditandoId(m.id);
    setNombre(m.name || m.name_es || m.nombre || '');
    const bUnit = m.base_unit || '';
    setBaseUnit(bUnit);
    setSymbolImage(m.symbol_image || m.imagen || '/symbols/default.webp');
    setSymbolFile(null);

    const unitsList = m.units || [];
    let mappedSubs = [];
    if (unitsList.length > 0) {
      mappedSubs = unitsList.map(u => {
        const keys = (u.json_keys || []).map(k => ({
          id: k.id,
          key_name: k.key_name || '',
          is_standard: Boolean(k.is_standard)
        }));
        const stdKeyObj = keys.find(k => k.is_standard) || keys[0];
        return {
          id: u.id,
          name: u.name || u.name_es || '',
          unit: u.unit || '',
          input_formula: u.input_formula || '',
          output_formula: u.output_formula || '',
          min_expected: u.min_expected !== null && u.min_expected !== undefined ? String(u.min_expected) : '',
          max_expected: u.max_expected !== null && u.max_expected !== undefined ? String(u.max_expected) : '',
          json_keys: keys,
          standard_json_key: stdKeyObj ? stdKeyObj.key_name : '',
          new_key_input: ''
        };
      });
    } else {
      const keys = (m.json_keys || []).map(k => ({
        id: k.id,
        key_name: k.key_name || '',
        is_standard: Boolean(k.is_standard)
      }));
      const stdKeyObj = keys.find(k => k.is_standard) || keys[0];
      mappedSubs = [
        {
          id: null,
          name: m.name || m.name_es || '',
          unit: m.unit || '',
          input_formula: '',
          output_formula: '',
          min_expected: m.min_expected !== null && m.min_expected !== undefined ? String(m.min_expected) : '',
          max_expected: m.max_expected !== null && m.max_expected !== undefined ? String(m.max_expected) : '',
          json_keys: keys,
          standard_json_key: stdKeyObj ? stdKeyObj.key_name : '',
          new_key_input: ''
        }
      ];
    }

    setSubvariables(sortSubvariablesByBaseUnit(mappedSubs, bUnit));
    setShowForm(true);
  };

  const eliminar = (id) => {
    if (!checkWritePermission()) return;
    const met = metricas.find(m => m.id === id);
    const mName = met?.name || met?.name_es || met?.nombre || '';

    Swal.fire({
      title: isEn ? 'Delete metric?' : '¿Eliminar métrica?',
      text: isEn ? `"${mName}" and all its subvariables will be deleted.` : `"${mName}" y todas sus subvariables serán eliminadas.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#4b5563',
      confirmButtonText: isEn ? 'Yes, delete' : 'Sí, eliminar',
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
    }).then(async (r) => {
      if (!r.isConfirmed) return;
      try {
        const res = await fetchWithAuth(`${API_BASE_URL}/metricas/${id}`, { method: 'DELETE' });
        const data = await res.json().catch(() => ({}));
        if (!res.ok || data.success === false || data.error) {
          Swal.fire({
            icon: 'error',
            title: isEn ? 'Cannot Delete' : 'No se puede eliminar',
            text: data.error || data.message || (isEn ? 'Could not delete metric. Try again.' : 'No se pudo eliminar la métrica. Inténtalo de nuevo.'),
            confirmButtonColor: '#2563eb'
          });
          return;
        }
        if (editandoId === id) cancelar();
        cargarMetricas();
      } catch (err) {
        Swal.fire({
          icon: 'error',
          title: isEn ? 'Cannot Delete' : 'No se puede eliminar',
          text: err.message || (isEn ? 'Could not delete metric. Try again.' : 'No se pudo eliminar la métrica. Inténtalo de nuevo.'),
          confirmButtonColor: '#2563eb'
        });
      }
    });
  };

  const ejecutarTruncateGlobalMetricas = async () => {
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

    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/metricas/truncate`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setMetricas([]);
        setSelectedIds([]);
        Swal.fire({
          icon: 'success',
          title: isEn ? 'Metrics Truncated!' : '¡Métricas Vaciadas (TRUNCATE)!',
          text: isEn ? 'All data has been permanently deleted from the database.' : 'Todos los datos han sido eliminados de forma permanente de la base de datos.',
          confirmButtonColor: '#ff9f1c'
        });
        cargarMetricas();
      } else {
        throw new Error(data.error || data.message || 'Error');
      }
    } catch (err) {
      console.error("Error truncating metrics:", err);
      Swal.fire({
        icon: 'error',
        title: isEn ? 'Error' : 'Error al vaciar',
        text: err.message || (isEn ? 'Could not truncate metrics table.' : 'No se pudo vaciar la tabla de métricas.'),
        confirmButtonColor: '#ff9f1c'
      });
    }
  };

  const toggleSelectOne = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (metricasFiltradas.length > 0 && metricasFiltradas.every(m => selectedIds.includes(m.id))) {
      setSelectedIds(prev => prev.filter(id => !metricasFiltradas.some(m => m.id === id)));
    } else {
      const newIds = new Set([...selectedIds, ...metricasFiltradas.map(m => m.id)]);
      setSelectedIds(Array.from(newIds));
    }
  };

  const handleDeleteSelected = async () => {
    if (!checkWritePermission()) return;
    if (selectedIds.length === 0) return;

    const count = selectedIds.length;
    const resConfirm = await Swal.fire({
      title: isEn ? `Delete ${count} Selected Metrics?` : `¿Eliminar ${count} Métricas Seleccionadas?`,
      text: isEn
        ? `Are you sure you want to delete the ${count} selected metrics? This will execute a DELETE for each selected metric.`
        : `¿Estás seguro de que deseas eliminar las ${count} métricas seleccionadas? Esta acción ejecutará la eliminación (DELETE) de los registros seleccionados.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#475569',
      confirmButtonText: isEn ? `Yes, delete (${count})` : `Sí, eliminar (${count})`,
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
    });

    if (!resConfirm.isConfirmed) return;

    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/metricas/bulk-delete`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds })
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success !== false && !data.error) {
        Swal.fire({
          icon: 'success',
          title: isEn ? 'Metrics Deleted' : 'Métricas Eliminadas',
          text: data.message || (isEn ? `${count} metrics have been removed.` : `Se han eliminado ${count} métricas correctamente.`),
          timer: 2000,
          showConfirmButton: false,
          toast: true,
          position: 'top-end'
        });
        setSelectedIds([]);
        cargarMetricas();
      } else {
        Swal.fire({
          icon: 'error',
          title: isEn ? 'Cannot Delete' : 'No se puede eliminar',
          text: data.error || data.message || (isEn ? 'Could not delete selected metrics.' : 'No se pudieron eliminar las métricas seleccionadas.'),
          confirmButtonColor: '#262626'
        });
      }
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: err.message || (isEn ? 'Could not delete selected metrics.' : 'No se pudieron eliminar las métricas seleccionadas.'),
        confirmButtonColor: '#262626'
      });
    }
  };

  return (
    <div className="met-page">

      {/* ══════════════════════════════════════════
          MODO FORMULARIO — Visual Design from Image 3
      ══════════════════════════════════════════ */}
      {showForm ? (
        <div className="met-form-fullscreen">

          {/* ── Cabecera del formulario ── */}
          <div className="met-form-topbar">
            <h2 className="met-form-heading">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '8px', color: '#0f2c59' }}>
                <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
              </svg>
              {editandoId ? (isEn ? 'Modify Metric' : 'Modificar Métrica') : (isEn ? 'Register New Metric' : 'Registrar Nueva Métrica')}
            </h2>

            <button
              type="button"
              onClick={cancelar}
              className="met-btn-volver"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="15" height="15">
                <polyline points="15 18 9 12 15 6" />
              </svg>
              {isEn ? 'Back to List' : 'Volver al Listado'}
            </button>
          </div>

          {/* ── Cuerpo en dos columnas (Imagen 3) ── */}
          <form onSubmit={handleSubmit} className="met-form-body">

            {/* ── COL IZQUIERDA: Nombre de la Métrica + Imagen de Símbolo ── */}
            <div className="met-form-left">
              <div className="met-field-group">
                <label className="met-label">{isEn ? 'Metric Name' : 'NOMBRE DE LA MÉTRICA'}</label>
                <input
                  autoFocus
                  type="text"
                  value={nombre}
                  onChange={e => setNombre(e.target.value)}
                  placeholder={isEn ? 'e.g. Temperature, Distance / Length' : 'ej. Temperatura, Distancia / Longitud'}
                  className="met-input met-input--full"
                  style={{ width: '100%', maxWidth: '100%' }}
                />
              </div>

              {/* Unidad Universal / Base */}
              <div className="met-field-group">
                <label className="met-label" style={{ color: '#059669', display: 'flex', alignItems: 'center', gap: '6px' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                    <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                  </svg>
                  {isEn ? 'Universal / Base Unit' : 'UNIDAD BASE / UNIVERSAL'}
                </label>
                <input
                  type="text"
                  value={baseUnit}
                  onChange={e => {
                    const val = e.target.value;
                    setBaseUnit(val);
                    if (val.trim()) {
                      setSubvariables(prev => sortSubvariablesByBaseUnit(prev, val));
                    }
                  }}
                  placeholder={isEn ? 'e.g. °C, m/s, Pa' : 'ej. °C, m/s, Pa'}
                  className="met-input met-input--full"
                  style={{ width: '100%', maxWidth: '100%', border: '1.5px solid #a7f3d0', background: '#f0fdf4' }}
                />
              </div>

              {/* Imagen de Símbolo */}
              <div className="met-field-group" style={{ flex: 1 }}>
                <label className="met-label">{isEn ? 'Symbol Image (.webp in /symbols/)' : 'IMAGEN DE SÍMBOLO (.WEBP EN /SYMBOLS/)'}</label>
                <input
                  type="file"
                  ref={symbolFileInputRef}
                  accept="image/*"
                  onChange={handleImageChange}
                  style={{ display: 'none' }}
                />

                <div className="met-symbol-upload-box" style={{
                  border: '2px dashed #cbd5e1',
                  borderRadius: '14px',
                  padding: '24px',
                  textAlign: 'center',
                  background: '#ffffff',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  minHeight: '220px',
                  gap: '12px',
                  boxShadow: '0 4px 12px rgba(0,0,0,0.02)',
                  transition: 'all 0.2s ease',
                  position: 'relative'
                }}>
                  {symbolImage ? (
                    <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '14px', width: '100%' }}>
                      <div style={{
                        width: '110px',
                        height: '110px',
                        borderRadius: '14px',
                        background: '#ffffff',
                        border: '1.5px solid #e2e8f0',
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        padding: '10px',
                        boxShadow: '0 6px 16px rgba(0,0,0,0.06)'
                      }}>
                        <img
                          src={formatImageUrl(symbolImage)}
                          alt="Vista previa símbolo"
                          style={{ maxWidth: '100%', maxHeight: '100%', objectFit: 'contain' }}
                          onError={(e) => {
                            e.target.onerror = null;
                            e.target.src = iotLogoDefault;
                          }}
                        />
                      </div>

                      <div style={{ display: 'flex', gap: '8px', flexWrap: 'wrap', justifyContent: 'center' }}>
                        <button
                          type="button"
                          onClick={() => symbolFileInputRef.current?.click()}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '6px',
                            padding: '7px 16px',
                            borderRadius: '8px',
                            background: '#2563eb',
                            color: '#ffffff',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            border: 'none',
                            cursor: 'pointer',
                            boxShadow: '0 2px 6px rgba(37,99,235,0.2)',
                            transition: 'transform 0.15s ease'
                          }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                            <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                            <polyline points="17 8 12 3 7 8" />
                            <line x1="12" y1="3" x2="12" y2="15" />
                          </svg>
                          {isEn ? 'Change Image' : 'Cambiar Imagen'}
                        </button>

                        <button
                          type="button"
                          onClick={removeImage}
                          style={{
                            display: 'inline-flex',
                            alignItems: 'center',
                            gap: '4px',
                            padding: '7px 12px',
                            borderRadius: '8px',
                            background: '#ffffff',
                            color: '#ef4444',
                            fontWeight: 700,
                            fontSize: '0.82rem',
                            border: '1.5px solid #fca5a5',
                            cursor: 'pointer',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                            <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
                          </svg>
                          {isEn ? 'Reset' : 'Restablecer'}
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div
                      onClick={() => symbolFileInputRef.current?.click()}
                      style={{
                        cursor: 'pointer',
                        display: 'flex',
                        flexDirection: 'column',
                        alignItems: 'center',
                        gap: '8px',
                        padding: '12px',
                        width: '100%'
                      }}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="#262626" strokeWidth="1.8" width="44" height="44">
                        <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4" />
                        <polyline points="17 8 12 3 7 8" />
                        <line x1="12" y1="3" x2="12" y2="15" />
                      </svg>
                      <span style={{ fontWeight: 700, color: '#262626', fontSize: '0.88rem' }}>
                        {isEn ? 'Click to upload symbol image' : 'Haz clic para subir imagen de símbolo'}
                      </span>
                    </div>
                  )}
                </div>
              </div>
            </div>

            {/* ── COL DERECHA: Subvariables de Métricas (Imagen 3) ── */}
            <div className="met-form-right">
              <div className="met-subs-section met-subs-section--full" style={{ background: '#ffffff', border: '1.5px solid #e2e8f0', borderRadius: '16px', padding: '20px' }}>

                {/* Subvariables Header Section */}
                <div style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  marginBottom: '16px',
                  paddingBottom: '10px',
                  borderBottom: '1.5px solid #e2e8f0'
                }}>
                  <span style={{
                    fontSize: '0.82rem',
                    fontWeight: 800,
                    color: '#262626',
                    textTransform: 'uppercase',
                    letterSpacing: '0.06em'
                  }}>
                    {isEn ? 'Metric Subvariables' : 'Subvariables de Métrica'}
                  </span>
                  <button
                    type="button"
                    onClick={handleAddSubvariable}
                    className="met-btn-add-row-top"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="12" height="12">
                      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    {isEn ? 'Add Row' : 'Añadir Fila'}
                  </button>
                </div>

                {/* Subvariables Header Columns */}
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: '1.4fr 0.8fr 1.8fr 0.8fr 0.8fr 40px',
                  gap: '10px',
                  marginBottom: '10px',
                  padding: '0 6px'
                }}>
                  <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#4A4A49', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{isEn ? 'NAME' : 'NOMBRE'}</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#4A4A49', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{isEn ? 'UNIT' : 'UNIDAD'}</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#4A4A49', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{isEn ? 'STANDARD JSON KEY' : 'CLAVE JSON ESTÁNDAR'}</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#4A4A49', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{isEn ? 'MIN' : 'MIN'}</span>
                  <span style={{ fontSize: '0.75rem', fontWeight: 900, color: '#4A4A49', textTransform: 'uppercase', letterSpacing: '0.05em' }}>{isEn ? 'MAX' : 'MAX'}</span>
                  <span></span>
                </div>

                {/* Subvariables Rows List */}
                <div className="met-subs-list" style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                  {subvariables.length === 0 ? (
                    <div style={{ padding: '24px', textAlign: 'center', color: '#94a3b8', fontStyle: 'italic', background: '#f8fafc', borderRadius: '12px' }}>
                      {isEn ? 'No subvariables added. Click "Add Row" above.' : 'Sin subvariables. Haz clic en "Añadir Fila" arriba.'}
                    </div>
                  ) : (
                    subvariables.map((sub, sIdx) => {
                      const keysList = sub.json_keys || [];
                      const isUniversal = Boolean(
                        baseUnit &&
                        sub.unit &&
                        sub.unit.trim().toLowerCase() === baseUnit.trim().toLowerCase()
                      );

                      return (
                        <div key={sIdx} style={{
                          display: 'flex',
                          flexDirection: 'column',
                          gap: '10px',
                          background: isUniversal ? '#f0fdf4' : '#ffffff',
                          border: isUniversal ? '2px solid #34d399' : '1.5px solid #e2e8f0',
                          borderRadius: '12px',
                          padding: '12px',
                          boxShadow: isUniversal ? '0 4px 12px rgba(16, 185, 129, 0.08)' : '0 2px 6px rgba(0,0,0,0.02)',
                          transition: 'all 0.2s ease'
                        }}>
                          {/* Top Bar de Fila: Indicador # y Distintivo / Botón de Acción Universal */}
                          <div style={{
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'space-between',
                            paddingBottom: '6px',
                            borderBottom: '1px solid #f1f5f9'
                          }}>
                            <span style={{ fontSize: '0.75rem', fontWeight: 800, color: '#64748b' }}>
                              #{sIdx + 1} {isEn ? 'Subvariable' : 'Subvariable'}
                            </span>

                            {isUniversal ? (
                              <span style={{
                                display: 'inline-flex',
                                alignItems: 'center',
                                gap: '5px',
                                fontSize: '0.72rem',
                                fontWeight: 900,
                                padding: '3px 10px',
                                borderRadius: '20px',
                                background: '#10b981',
                                color: '#ffffff',
                                boxShadow: '0 2px 6px rgba(16,185,129,0.3)',
                                textTransform: 'uppercase',
                                letterSpacing: '0.04em'
                              }}>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                  <circle cx="12" cy="12" r="10" /><line x1="2" y1="12" x2="22" y2="12" /><path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                                </svg>
                                {isEn ? 'UNIVERSAL / BASE UNIT' : 'UNIDAD BASE / UNIVERSAL'}
                              </span>
                            ) : (
                              <button
                                type="button"
                                onClick={() => handleSetUniversalUnit(sIdx)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  gap: '5px',
                                  fontSize: '0.72rem',
                                  fontWeight: 800,
                                  padding: '3px 10px',
                                  borderRadius: '20px',
                                  background: '#ffffff',
                                  color: '#059669',
                                  border: '1.5px solid #a7f3d0',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease'
                                }}
                                title={isEn ? "Designate this unit as the Universal Base Unit" : "Designar esta subvariable como la Unidad Universal principal"}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                                  <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
                                </svg>
                                {isEn ? 'Set as Universal' : 'Designar como Universal'}
                              </button>
                            )}
                          </div>

                          {/* Grid Principal de Subvariable */}
                          <div style={{
                            display: 'grid',
                            gridTemplateColumns: '1.4fr 0.8fr 1.8fr 0.8fr 0.8fr 80px',
                            gap: '10px',
                            alignItems: 'center'
                          }}>
                            {/* NOMBRE (ej. Grados Celsius) */}
                            <input
                              type="text"
                              value={sub.name}
                              onChange={e => handleUpdateSubvariable(sIdx, 'name', e.target.value)}
                              placeholder={isEn ? 'e.g. Degrees Celsius' : 'ej. Grados Celsius'}
                              style={{
                                width: '100%',
                                padding: '8px 12px',
                                borderRadius: '8px',
                                border: '1.5px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#262626',
                                fontWeight: 700,
                                fontSize: '0.85rem'
                              }}
                            />

                            {/* UNIDAD (ej. ºC) */}
                            <input
                              type="text"
                              value={sub.unit}
                              onChange={e => {
                                const val = e.target.value;
                                handleUpdateSubvariable(sIdx, 'unit', val);
                                if (isUniversal) {
                                  setBaseUnit(val);
                                }
                              }}
                              placeholder={isEn ? 'e.g. °C' : 'ej. °C'}
                              style={{
                                width: '100%',
                                padding: '8px 12px',
                                borderRadius: '8px',
                                border: isUniversal ? '1.5px solid #10b981' : '1.5px solid #cbd5e1',
                                background: isUniversal ? '#f0fdf4' : '#ffffff',
                                color: '#262626',
                                fontWeight: 700,
                                fontSize: '0.85rem'
                              }}
                            />

                            {/* CLAVE JSON ESTÁNDAR + Botón Desplegable de Claves */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flex: 1, minWidth: 0 }}>
                              <div style={{ flex: 1, minWidth: 0 }}>
                                <Combobox
                                  value={sub.standard_json_key || (keysList[0] ? (typeof keysList[0] === 'string' ? keysList[0] : keysList[0].key_name) : '')}
                                  options={keysList.map(k => ({
                                    label: typeof k === 'string' ? k : k.key_name,
                                    value: typeof k === 'string' ? k : k.key_name,
                                    is_standard: typeof k === 'object' ? Boolean(k.is_standard) : false
                                  }))}
                                  placeholder={isEn ? 'Select key...' : 'Seleccionar clave...'}
                                  allowCreate={true}
                                  createLabelPrefix={isEn ? "CREAR LLAVE" : "CREAR LLAVE"}
                                  noOptionsMessage={isEn ? "No JSON keys found" : "Sin claves JSON"}
                                  onChange={(selected) => {
                                    const selectedName = typeof selected === 'object' ? (selected.value || selected.label) : selected;
                                    handleSelectStandardKey(sIdx, selectedName);
                                  }}
                                  onCreate={(newKeyName) => {
                                    handleAddKeyToSubvariable(sIdx, newKeyName);
                                  }}
                                />
                              </div>

                              {/* Botón con flecha hacia abajo para desplegar claves */}
                              <button
                                type="button"
                                onClick={() => handleToggleExpandKeys(sIdx)}
                                style={{
                                  display: 'inline-flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  gap: '4px',
                                  padding: '8px 10px',
                                  borderRadius: '8px',
                                  background: sub.expanded_keys ? '#262626' : '#ffffff',
                                  color: sub.expanded_keys ? '#ffffff' : '#262626',
                                  border: '1.5px solid #262626',
                                  fontWeight: 800,
                                  fontSize: '0.78rem',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease',
                                  flexShrink: 0
                                }}
                                title={isEn ? "Toggle JSON keys list" : "Desplegar / ocultar claves JSON asociadas"}
                              >
                                <svg
                                  viewBox="0 0 24 24"
                                  fill="none"
                                  stroke="currentColor"
                                  strokeWidth="3"
                                  width="12"
                                  height="12"
                                  style={{
                                    transform: sub.expanded_keys ? 'rotate(180deg)' : 'rotate(0deg)',
                                    transition: 'transform 0.2s ease'
                                  }}
                                >
                                  <polyline points="6 9 12 15 18 9" />
                                </svg>
                              </button>
                            </div>

                            {/* MIN */}
                            <input
                              type="number"
                              step="any"
                              value={sub.min_expected}
                              onChange={e => handleUpdateSubvariable(sIdx, 'min_expected', e.target.value)}
                              placeholder="0"
                              style={{
                                width: '100%',
                                padding: '8px 10px',
                                borderRadius: '8px',
                                border: '1.5px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#0f2c59',
                                fontWeight: 700,
                                fontSize: '0.85rem',
                                textAlign: 'center'
                              }}
                            />

                            {/* MAX */}
                            <input
                              type="number"
                              step="any"
                              value={sub.max_expected}
                              onChange={e => handleUpdateSubvariable(sIdx, 'max_expected', e.target.value)}
                              placeholder="100"
                              style={{
                                width: '100%',
                                padding: '8px 10px',
                                borderRadius: '8px',
                                border: '1.5px solid #cbd5e1',
                                background: '#ffffff',
                                color: '#0f2c59',
                                fontWeight: 700,
                                fontSize: '0.85rem',
                                textAlign: 'center'
                              }}
                            />

                            {/* Action Buttons: Formula SVG + Delete */}
                            <div style={{ display: 'flex', alignItems: 'center', gap: '4px' }}>
                              {/* Formula SVG Toggle Button */}
                              <button
                                type="button"
                                onClick={() => handleUpdateSubvariable(sIdx, 'show_formula', !Boolean(sub.show_formula || sub.input_formula || sub.output_formula))}
                                style={{
                                  width: '34px',
                                  height: '34px',
                                  borderRadius: '8px',
                                  background: (sub.show_formula || sub.input_formula || sub.output_formula) ? '#eff6ff' : '#ffffff',
                                  color: (sub.show_formula || sub.input_formula || sub.output_formula) ? '#2563eb' : '#64748b',
                                  border: (sub.show_formula || sub.input_formula || sub.output_formula) ? '1.5px solid #93c5fd' : '1.5px solid #cbd5e1',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  transition: 'all 0.15s ease'
                                }}
                                title={isEn ? "Toggle conversion formulas" : "Mostrar / ocultar fórmulas de conversión (fx)"}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                                  <path d="M4 19l4-14h4l-4 14H4z" />
                                  <path d="M12 12h8" />
                                  <path d="M15 9l3 3-3 3" />
                                </svg>
                              </button>

                              {/* Delete Button */}
                              <button
                                type="button"
                                onClick={() => handleRemoveSubvariable(sIdx)}
                                className="met-btn-delete-row"
                                title={isEn ? 'Remove row' : 'Eliminar fila'}
                                style={{ width: '34px', height: '34px' }}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                                  <polyline points="3 6 5 6 21 6" />
                                  <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                </svg>
                              </button>
                            </div>
                          </div>

                          {/* Sub-row para Fórmulas de Conversión (Ingesta y Salida) Ocultable */}
                          {(sub.show_formula || sub.input_formula || sub.output_formula) && (
                            <div style={{
                              display: 'grid',
                              gridTemplateColumns: '1fr 1fr',
                              gap: '12px',
                              background: '#f8fafc',
                              borderRadius: '8px',
                              padding: '8px 12px',
                              border: '1px solid #e2e8f0',
                              marginTop: '2px',
                              animation: 'metFormIn 0.15s ease'
                            }}>
                              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                <label style={{ fontSize: '0.68rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                  <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.5" width="12" height="12">
                                    <polyline points="8 17 12 21 16 17" />
                                    <line x1="12" y1="3" x2="12" y2="21" />
                                  </svg>
                                  {isEn ? 'Ingestion Formula (to Base Unit x)' : 'Fórmula de Ingesta (a Unidad Base x)'}
                                </label>
                                <input
                                  type="text"
                                  value={sub.input_formula || ''}
                                  onChange={e => handleUpdateSubvariable(sIdx, 'input_formula', e.target.value)}
                                  placeholder={isEn ? 'Inserte formula ingesta' : 'Inserte formula ingesta'}
                                  style={{
                                    padding: '6px 10px',
                                    borderRadius: '6px',
                                    border: '1px solid #cbd5e1',
                                    fontSize: '0.8rem',
                                    fontFamily: 'monospace',
                                    fontWeight: 700,
                                    color: '#0f2c59',
                                    background: '#ffffff'
                                  }}
                                />
                              </div>

                              <div style={{ display: 'flex', flexDirection: 'column', gap: '3px' }}>
                                <label style={{ fontSize: '0.68rem', fontWeight: 800, color: '#475569', textTransform: 'uppercase', letterSpacing: '0.04em', display: 'flex', alignItems: 'center', gap: '5px' }}>
                                  <svg viewBox="0 0 24 24" fill="none" stroke="#10b981" strokeWidth="2.5" width="12" height="12">
                                    <polyline points="16 7 12 3 8 7" />
                                    <line x1="12" y1="21" x2="12" y2="3" />
                                  </svg>
                                  {isEn ? 'Output Formula (from Base Unit x)' : 'Fórmula de Salida (desde Unidad Base x)'}
                                </label>
                                <input
                                  type="text"
                                  value={sub.output_formula || ''}
                                  onChange={e => handleUpdateSubvariable(sIdx, 'output_formula', e.target.value)}
                                  placeholder={isEn ? 'Inserte formula de salida' : 'Inserte formula de salida'}
                                  style={{
                                    padding: '6px 10px',
                                    borderRadius: '6px',
                                    border: '1px solid #cbd5e1',
                                    fontSize: '0.8rem',
                                    fontFamily: 'monospace',
                                    fontWeight: 700,
                                    color: '#0f2c59',
                                    background: '#ffffff'
                                  }}
                                />
                              </div>
                            </div>
                          )}

                          {/* Sub-row Desplegable: Claves asociadas a la unidad con botón X para borrar */}
                          {sub.expanded_keys && (
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: '10px',
                              marginTop: '6px',
                              paddingTop: '8px',
                              borderTop: '1px dashed #cbd5e1',
                              animation: 'metFormIn 0.15s ease'
                            }}>
                              <span style={{ fontSize: '0.72rem', fontWeight: 800, color: '#64748b', textTransform: 'uppercase' }}>
                                {isEn ? 'Keys linked to this unit:' : 'Claves asociadas a esta unidad:'}
                              </span>
                              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '6px', alignItems: 'center', flex: 1 }}>
                                {keysList.length === 0 ? (
                                  <span style={{ fontSize: '0.75rem', color: '#94a3b8', fontStyle: 'italic' }}>
                                    {isEn ? 'No keys linked yet' : 'Sin claves asociadas aún'}
                                  </span>
                                ) : (
                                  keysList.map((k, kIdx) => {
                                    const kName = typeof k === 'string' ? k : k.key_name;
                                    const isStd = (typeof k === 'object' && k.is_standard) || (sub.standard_json_key === kName);
                                    return (
                                      <span key={kIdx} style={{
                                        display: 'inline-flex',
                                        alignItems: 'center',
                                        gap: '5px',
                                        fontSize: '0.75rem',
                                        fontWeight: 800,
                                        padding: '3px 8px',
                                        borderRadius: '6px',
                                        background: isStd ? 'rgba(148, 193, 31, 0.12)' : '#ffffff',
                                        color: isStd ? '#4A4A49' : '#475569',
                                        border: isStd ? '1.5px solid #94C11F' : '1.5px solid #cbd5e1',
                                        boxShadow: '0 1px 2px rgba(0,0,0,0.03)'
                                      }}>
                                        <span>{kName}</span>
                                        <button
                                          type="button"
                                          onClick={() => handleRemoveKeyFromSubvariable(sIdx, kName)}
                                          style={{
                                            background: 'transparent',
                                            border: 'none',
                                            color: '#ef4444',
                                            fontWeight: 900,
                                            fontSize: '0.85rem',
                                            lineHeight: 1,
                                            cursor: 'pointer',
                                            padding: '0 2px',
                                            marginLeft: '2px',
                                            borderRadius: '4px',
                                            display: 'inline-flex',
                                            alignItems: 'center',
                                            justifyContent: 'center'
                                          }}
                                          title={isEn ? "Delete key" : "Borrar clave"}
                                        >
                                          ×
                                        </button>
                                      </span>
                                    );
                                  })
                                )}
                              </div>
                              <div style={{ display: 'flex', gap: '6px' }}>
                                <input
                                  type="text"
                                  value={sub.new_key_input || ''}
                                  onChange={e => handleUpdateSubvariable(sIdx, 'new_key_input', e.target.value)}
                                  onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); handleAddKeyToSubvariable(sIdx); } }}
                                  placeholder={isEn ? 'New key (e.g. temp)...' : 'Nueva clave (ej. temp)...'}
                                  style={{
                                    padding: '4px 10px',
                                    fontSize: '0.78rem',
                                    borderRadius: '6px',
                                    border: '1px solid #cbd5e1',
                                    background: '#ffffff',
                                    color: '#0f2c59',
                                    fontWeight: 600,
                                    width: '150px'
                                  }}
                                />
                                <button
                                  type="button"
                                  onClick={() => handleAddKeyToSubvariable(sIdx)}
                                  className="met-btn-add-key"
                                >
                                  {isEn ? '+ Key' : '+ Clave'}
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>

                {/* Add Row Button at Bottom */}
                <div style={{ marginTop: '16px', display: 'flex', justifyContent: 'flex-start' }}>
                  <button
                    type="button"
                    onClick={handleAddSubvariable}
                    className="met-btn-add-sub-bottom"
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="14" height="14">
                      <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                    </svg>
                    {isEn ? 'Add Subvariable / Unit' : 'Añadir Subvariable / Unidad'}
                  </button>
                </div>

              </div>

              {/* Actions */}
              <div className="met-form-actions" style={{ marginTop: '20px' }}>
                <button type="button" onClick={cancelar} className="met-btn-cancel">{isEn ? 'Cancel' : 'Cancelar'}</button>
                <button type="submit" className="met-btn-save" disabled={saving}>
                  {saving ? (
                    isEn ? 'Saving...' : 'Guardando...'
                  ) : (
                    <>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '6px' }}>
                        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                        <polyline points="17 21 17 13 7 13 7 21" />
                        <polyline points="7 3 7 8 15 8" />
                      </svg>
                      {isEn ? 'Save' : 'Guardar'}
                    </>
                  )}
                </button>
              </div>
            </div>

          </form>
        </div>

      ) : (
        /* ══════════════════════════════════════════
            MODO LISTADO
        ══════════════════════════════════════════ */
        <>
          {/* ── Toolbar única sticky ── */}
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
          <div className="sen-top-controls-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap', position: 'relative', zIndex: 30 }}>
            <div className="sen-top-controls-left" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, flexWrap: 'wrap', minWidth: '280px' }}>
              {/* Búsqueda */}
              <div className="nodos-search-box-wrapper sen-mobile-full" style={{ flex: 1, minWidth: '220px' }}>
                <svg className="nodos-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  placeholder={isEn ? 'Search metric or subvariable...' : 'Buscar métrica o subvariable...'}
                  value={busqueda}
                  onChange={e => setBusqueda(e.target.value)}
                  className="nodos-search-input"
                />
              </div>

              {/* Ordenar */}
              <div className="pub-news-filter-group sen-mobile-full" ref={filterDropdownRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className={`pub-news-unified-filter-btn sen-mobile-full ${showOrdenPanel ? 'open' : ''} ${orden ? 'active-filter' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowOrdenPanel(!showOrdenPanel);
                  }}
                  style={{ height: '42px', borderRadius: '12px' }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                    <path d="M3 12h18M3 6h18M3 18h18" />
                  </svg>
                  <span>{obtenerTextoOrden()}</span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12" className="select-arrow-icon">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {showOrdenPanel && (
                  <div className="pub-news-unified-filter-panel met-order-dropdown-panel" style={{ minWidth: '220px', left: 0 }}>
                    <div className="filter-panel-section" style={{ width: '100%' }}>
                      <span className="filter-panel-section-title">{isEn ? 'Sort by' : 'Ordenar por'}</span>
                      <div className="filter-panel-options-list">
                        <button
                          type="button"
                          className={`filter-panel-option-item ${orden === 'desc' ? 'active' : ''}`}
                          onClick={() => {
                            setOrden(orden === 'desc' ? null : 'desc');
                            setShowOrdenPanel(false);
                          }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                            <line x1="12" y1="5" x2="12" y2="19" />
                            <polyline points="19 12 12 19 5 12" />
                          </svg>
                          <span>{isEn ? 'Newest first' : 'Más recientes primero'}</span>
                        </button>
                        <button
                          type="button"
                          className={`filter-panel-option-item ${orden === 'asc' ? 'active' : ''}`}
                          onClick={() => {
                            setOrden(orden === 'asc' ? null : 'asc');
                            setShowOrdenPanel(false);
                          }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                            <line x1="12" y1="19" x2="12" y2="5" />
                            <polyline points="5 12 12 5 19 12" />
                          </svg>
                          <span>{isEn ? 'Oldest first' : 'Más antiguos primero'}</span>
                        </button>
                        <button
                          type="button"
                          className={`filter-panel-option-item ${orden === 'name_asc' ? 'active' : ''}`}
                          onClick={() => {
                            setOrden(orden === 'name_asc' ? null : 'name_asc');
                            setShowOrdenPanel(false);
                          }}
                        >
                          <span>{isEn ? 'Name (A-Z)' : 'Nombre (A-Z)'}</span>
                        </button>
                        <button
                          type="button"
                          className={`filter-panel-option-item ${orden === 'name_desc' ? 'active' : ''}`}
                          onClick={() => {
                            setOrden(orden === 'name_desc' ? null : 'name_desc');
                            setShowOrdenPanel(false);
                          }}
                        >
                          <span>{isEn ? 'Name (Z-A)' : 'Nombre (Z-A)'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Botones de acción (Truncate y Agregar) */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
              {/* Botón Global de Purga / TRUNCATE de Métricas */}
              <div className="global-truncate-btn-wrapper" style={{ position: 'relative', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={ejecutarTruncateGlobalMetricas}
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
                  title={isEn ? "TRUNCATE ALL metrics and related data (Superuser only)" : "VACIAR (TRUNCATE) todas las métricas y datos relacionados (Solo Superusuario)"}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  </svg>
                </button>
              </div>

              {/* Botón agregar */}
              <button className="orange-btn-primary sen-mobile-full" onClick={abrirCreacion} style={{ flexShrink: 0, height: '42px', borderRadius: '12px' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                  <line x1="12" y1="5" x2="12" y2="19" /><line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                {isEn ? 'Add Metric' : 'Agregar Métrica'}
              </button>
            </div>
          </div>
          </div>

          {/* BARRA DE SELECCIÓN MÚLTIPLE (TOOLBAR) */}
          {!loading && metricasFiltradas.length > 0 && (
            <div className="art-bulk-toolbar-bar" style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: '1rem',
              backgroundColor: '#f8fafc',
              border: '1.5px solid #e2e8f0',
              borderRadius: '12px',
              padding: '0.6rem 1rem',
              marginBottom: '1.5rem',
              flexWrap: 'wrap',
              width: '100%',
              boxSizing: 'border-box'
            }}>
              <label style={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: '8px',
                cursor: 'pointer',
                fontSize: '0.85rem',
                fontWeight: 800,
                color: '#334155',
                userSelect: 'none'
              }}>
                <input
                  type="checkbox"
                  checked={metricasFiltradas.length > 0 && metricasFiltradas.every(m => selectedIds.includes(m.id))}
                  onChange={toggleSelectAll}
                  style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#ef4444' }}
                />
                <span>{isEn ? 'Select all' : 'Seleccionar todos'}</span>
                {selectedIds.length > 0 && (
                  <span style={{
                    fontSize: '0.75rem',
                    fontWeight: 800,
                    color: '#ef4444',
                    background: '#fef2f2',
                    border: '1px solid #fee2e2',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    marginLeft: '4px'
                  }}>
                    ({selectedIds.length} {isEn ? 'selected' : 'seleccionados'})
                  </span>
                )}
              </label>

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: '7px',
                    background: '#ef4444',
                    color: '#ffffff',
                    fontFamily: 'Montserrat, sans-serif',
                    fontWeight: 800,
                    fontSize: '0.85rem',
                    padding: '0 1.25rem',
                    height: '38px',
                    border: 'none',
                    borderRadius: '10px',
                    cursor: 'pointer',
                    transition: 'all 0.22s ease',
                    boxShadow: '0 4px 12px rgba(239, 68, 68, 0.25)',
                    flexShrink: 0
                  }}
                  onMouseEnter={e => { e.currentTarget.style.background = '#dc2626'; e.currentTarget.style.transform = 'translateY(-1px)'; }}
                  onMouseLeave={e => { e.currentTarget.style.background = '#ef4444'; e.currentTarget.style.transform = 'none'; }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="15" height="15">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  </svg>
                  {isEn ? `Delete selected (${selectedIds.length})` : `Eliminar seleccionados (${selectedIds.length})`}
                </button>
              )}
            </div>
          )}

          {/* ── Tabla de Métricas (Formato Lista/Tabla Eficiente) ── */}
          <div className="met-table-wrapper" style={{ overflowX: 'auto', background: '#ffffff', borderRadius: '12px', border: '1px solid #e2e8f0', boxShadow: '0 4px 16px rgba(15, 23, 42, 0.04)', marginBottom: '1.5rem' }}>
            {loading && <div className="met-loading-text" style={{ padding: '2.5rem', textAlign: 'center', fontWeight: '700', color: '#64748b' }}>{isEn ? 'Loading metrics...' : 'Cargando métricas...'}</div>}
            {!loading && metricasFiltradas.length === 0 && (
              <div className="met-empty-state" style={{ padding: '3rem', textAlign: 'center', fontWeight: '700', color: '#64748b' }}>{isEn ? 'No registered metrics found.' : 'No se encontraron métricas registradas.'}</div>
            )}

            {!loading && metricasFiltradas.length > 0 && (
              <table className="met-data-table" style={{ width: '100%', borderCollapse: 'collapse', textAlign: 'left' }}>
                <thead>
                  <tr style={{ background: '#f8fafc', borderBottom: '1.5px solid #e2e8f0', color: '#475569', fontSize: '0.82rem', fontWeight: '800', textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    <th style={{ padding: '14px 16px', width: '40px', textAlign: 'center' }}>
                      <input
                        type="checkbox"
                        checked={metricasFiltradas.length > 0 && metricasFiltradas.every(m => selectedIds.includes(m.id))}
                        onChange={toggleSelectAll}
                        style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#ef4444' }}
                      />
                    </th>
                    <th style={{ padding: '14px 16px', width: '60px' }}>#</th>
                    <th style={{ padding: '14px 16px', width: '80px' }}>{isEn ? 'Icon' : 'Símbolo'}</th>
                    <th style={{ padding: '14px 16px', minWidth: '180px' }}>{isEn ? 'Metric Name' : 'Nombre de Métrica'}</th>
                    <th style={{ padding: '14px 16px' }}>{isEn ? 'Subvariables / Units' : 'Subvariables / Unidades'}</th>
                    <th style={{ padding: '14px 16px', textAlign: 'right', width: '180px' }}>{isEn ? 'Actions' : 'Acciones'}</th>
                  </tr>
                </thead>
                <tbody>
                  {paginatedMetricas.map((m, idx) => {
                    const mName = m.name || m.name_es || m.nombre || 'Métrica';
                    const unitsList = m.units || [];
                    const isSelected = selectedIds.includes(m.id);

                    return (
                      <tr key={m.id} style={{ borderBottom: '1px solid #f1f5f9', transition: 'background 0.15s ease', background: isSelected ? 'rgba(239, 68, 68, 0.04)' : undefined }} className="met-table-row">
                        {/* Checkbox */}
                        <td style={{ padding: '14px 16px', width: '40px', textAlign: 'center' }}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectOne(m.id)}
                            style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#ef4444' }}
                          />
                        </td>

                        {/* Index */}
                        <td style={{ padding: '14px 16px', fontSize: '0.85rem', fontWeight: 800, color: '#64748b' }}>
                          #{startIndex + idx + 1}
                        </td>

                        {/* Símbolo */}
                        <td style={{ padding: '14px 16px' }}>
                          <div style={{ width: '42px', height: '42px', borderRadius: '8px', background: '#ffffff', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', justifyContent: 'center', overflow: 'hidden', padding: '4px' }}>
                            <img
                              src={formatImageUrl(m.symbol_image || m.imagen)}
                              alt={mName}
                              style={{ maxWidth: '30px', maxHeight: '30px', objectFit: 'contain' }}
                              onError={(e) => { e.target.onerror = null; e.target.src = iotLogoDefault; }}
                            />
                          </div>
                        </td>

                        {/* Nombre Métrica */}
                        <td style={{ padding: '14px 16px' }}>
                          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                            <span style={{ fontSize: '0.95rem', fontWeight: 800, color: '#0f172a' }}>{mName}</span>
                          </div>
                        </td>

                        {/* Subvariables / Unidades (Con Scroll Horizontal Autocontenido) */}
                        <td style={{ padding: '14px 16px', maxWidth: '380px' }}>
                          {unitsList.length === 0 ? (
                            <span style={{ fontSize: '0.8rem', color: '#94a3b8', fontStyle: 'italic' }}>
                              {isEn ? 'No units registered' : 'Sin unidades registradas'}
                            </span>
                          ) : (
                            <div className="met-subvariables-scroll-container">
                              {[...unitsList]
                                .sort((a, b) => {
                                  const aIsBase = m.base_unit && a.unit && a.unit.trim().toLowerCase() === m.base_unit.trim().toLowerCase();
                                  const bIsBase = m.base_unit && b.unit && b.unit.trim().toLowerCase() === m.base_unit.trim().toLowerCase();
                                  if (aIsBase && !bIsBase) return -1;
                                  if (!aIsBase && bIsBase) return 1;
                                  return 0;
                                })
                                .map((u, uIdx) => {
                                  const uName = u.name || u.name_es || 'Unidad';
                                  const uSymbol = u.unit ? `(${u.unit})` : '';
                                  const isUnivChip = m.base_unit && u.unit && u.unit.trim().toLowerCase() === m.base_unit.trim().toLowerCase();
                                  const stdKeyName = u.key_name || u.key || u.code || '';

                                  return (
                                    <div key={uIdx} className="met-subvariable-chip" style={{
                                      border: isUnivChip ? '1.5px solid #2563eb' : undefined,
                                      background: isUnivChip ? '#eff6ff' : undefined
                                    }}>
                                      {isUnivChip && (
                                        <svg
                                          viewBox="0 0 24 24"
                                          fill="none"
                                          stroke="#2563eb"
                                          strokeWidth="2.5"
                                          width="13"
                                          height="13"
                                          style={{ flexShrink: 0 }}
                                          title={isEn ? "Universal / Base Unit" : "Unidad Universal / Base"}
                                        >
                                          <circle cx="12" cy="12" r="10" />
                                          <line x1="2" y1="12" x2="22" y2="12" />
                                          <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
                                        </svg>
                                      )}
                                      <span style={{ fontWeight: 800, color: '#0f2c59' }}>{uName}</span>
                                      {uSymbol && <span style={{ fontWeight: 800, color: '#4A4A49' }}>{uSymbol}</span>}
                                    </div>
                                  );
                                })}
                            </div>
                          )}
                        </td>

                        {/* Acciones */}
                        <td style={{ padding: '14px 16px', textAlign: 'right' }}>
                          <div style={{ display: 'inline-flex', gap: '8px', justifyContent: 'flex-end' }}>
                            <button className="met-btn-edit" onClick={() => cargarEdicion(m)} title={isEn ? 'Edit' : 'Editar'}>
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                              </svg>
                              <span className="met-btn-text">{isEn ? 'Edit' : 'Editar'}</span>
                            </button>
                            <button className="met-btn-delete" onClick={() => eliminar(m.id)} title={isEn ? 'Delete' : 'Eliminar'}>
                              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                <polyline points="3 6 5 6 21 6" />
                                <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              </svg>
                              <span className="met-btn-text">{isEn ? 'Delete' : 'Eliminar'}</span>
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {/* CONTROLES DE PAGINACIÓN */}
          {!loading && metricasFiltradas.length > 0 && (
            <div className="metrics-pagination-bar">
              <div className="pagination-info-text">
                {isEn
                  ? `Showing ${Math.min(startIndex + 1, metricasFiltradas.length)} to ${Math.min(startIndex + itemsPerPage, metricasFiltradas.length)} of ${metricasFiltradas.length} metrics`
                  : `Mostrando ${Math.min(startIndex + 1, metricasFiltradas.length)} a ${Math.min(startIndex + itemsPerPage, metricasFiltradas.length)} de ${metricasFiltradas.length} métricas`}
              </div>

              <div className="pagination-controls-group">
                <CustomItemsPerPageSelect
                  value={itemsPerPage}
                  onChange={(val) => { setItemsPerPage(val); cambiarPagina(1); }}
                  options={[6, 12, 24, 48]}
                  language={language}
                />

                <div className="pagination-buttons-wrapper">
                  <button
                    type="button"
                    onClick={() => cambiarPagina(Math.max(1, currentPage - 1))}
                    disabled={currentPage === 1}
                    className={`pagination-nav-btn prev-btn ${currentPage === 1 ? 'disabled' : ''}`}
                    title={isEn ? 'Previous page' : 'Página anterior'}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                      <polyline points="15 18 9 12 15 6" />
                    </svg>
                    <span className="pagination-btn-label">{isEn ? 'Prev' : 'Anterior'}</span>
                  </button>

                  <div className="pagination-number-list">
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => cambiarPagina(p)}
                        className={`pagination-num-btn ${p === currentPage ? 'active' : ''}`}
                      >
                        {p}
                      </button>
                    ))}
                  </div>

                  <button
                    type="button"
                    onClick={() => cambiarPagina(Math.min(totalPages, currentPage + 1))}
                    disabled={currentPage === totalPages}
                    className={`pagination-nav-btn next-btn ${currentPage === totalPages ? 'disabled' : ''}`}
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
          )}
        </>
      )}
    </div>
  );
}
