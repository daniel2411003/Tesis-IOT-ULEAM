import { API_BASE_URL, fetchWithAuth } from '../../config/api';
import AdminLoader from '../../components/admin/AdminLoader';
import React, { useState, useEffect, useMemo, useRef } from 'react';
import { useSearchParams, useNavigate, useParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import { useLanguage } from '../../context/LanguageContext';
import { useSaving } from '../../context/SavingContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning';
import { checkWritePermission, checkSuperadminPermission } from '../../utils/rbac';
import '../../styles/components/admin/GestionarSensores.css';
import iotLogoDefault from '../../assets/IOT-LOGO.png';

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

const CustomItemsPerPageSelect = ({ value, onChange, options = [6, 9, 12, 18, 24], language = 'es' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = React.useRef(null);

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
                  background: isSelected ? 'rgba(148, 193, 31, 0.12)' : 'transparent',
                  color: isSelected ? '#4A4A49' : '#334155',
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
                  <svg viewBox="0 0 24 24" fill="none" stroke="#94C11F" strokeWidth="3" width="12" height="12">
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

export default function GestionarSensores() {
  const { language, triggerContentLoading } = useLanguage();
  const { showSaving, hideSaving } = useSaving();
  const isEn = language === 'en';

  usePageTitle({ es: 'Gestionar Sensores', en: 'Manage Sensors' }, 'Admin · IoT ULEAM');

  const [searchParams, setSearchParams] = useSearchParams();
  const [sensors, setSensors] = useState([]);
  const [metricsList, setMetricsList] = useState([]);
  const [loading, setLoading] = useState(true);

  // Form State
  const [showForm, setShowForm] = useState(false);

  // Alerta de cambios pendientes al recargar o navegar
  useUnsavedChangesWarning(showForm);
  const [editingId, setEditingId] = useState(null);
  const [name, setName] = useState('');
  const [code, setCode] = useState('');
  const [brand, setBrand] = useState('');
  const [description, setDescription] = useState('');
  const [selectedMetricIds, setSelectedMetricIds] = useState([]);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (saving) {
      showSaving();
    } else {
      hideSaving();
    }
  }, [saving, showSaving, hideSaving]);
  const [metricSearch, setMetricSearch] = useState('');
  const [imagePreview, setImagePreview] = useState(null);
  const [imageBase64, setImageBase64] = useState(null);
  const [removeImage, setRemoveImage] = useState(false);

  // Controls State
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState('');
  const [showSortPanel, setShowSortPanel] = useState(false);
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(9);
  const [selectedIds, setSelectedIds] = useState([]);

  const filterDropdownRef = useRef(null);
  const { pageNum } = useParams();
  const navigate = useNavigate();

  // Load Data from API
  const loadData = () => {
    setLoading(true);
    setSelectedIds([]);
    const pSensors = fetchWithAuth(`${API_BASE_URL}/sensors?lang=${language}`)
      .then(res => res.ok ? res.json() : [])
      .then(data => Array.isArray(data) ? data : []);

    const pMetrics = fetchWithAuth(`${API_BASE_URL}/metricas?lang=${language}`)
      .then(res => res.ok ? res.json() : [])
      .then(data => Array.isArray(data) ? data : []);

    Promise.all([pSensors, pMetrics])
      .then(([sData, mData]) => {
        setSensors(sData);
        setMetricsList(mData);
      })
      .catch(err => {
        console.error('Error loading sensors data:', err);
      })
      .finally(() => {
        setLoading(false);
      });
  };

  useEffect(() => {
    loadData();
  }, [language]);

  // Close filter dropdown on outside click
  useEffect(() => {
    const handleClickOutside = (event) => {
      if (filterDropdownRef.current && !filterDropdownRef.current.contains(event.target)) {
        setShowSortPanel(false);
      }
    };
    if (showSortPanel) {
      document.addEventListener('mousedown', handleClickOutside);
    }
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, [showSortPanel]);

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
    const sensorsPath = language === 'en' ? 'sensors' : 'sensores';
    if (p === 1) {
      navigate(`${langPrefix}/admin/${sensorsPath}`);
    } else {
      navigate(`${langPrefix}/admin/${sensorsPath}/page/${p}`);
    }
  };

  // Sync state with URL search params
  useEffect(() => {
    if (loading) return;
    const editarParam = searchParams.get('editar');
    const accionParam = searchParams.get('accion');

    if (editarParam) {
      if (!checkWritePermission()) {
        const newParams = new URLSearchParams(searchParams);
        newParams.delete('editar');
        setSearchParams(newParams);
        return;
      }
      const found = sensors.find(s => String(s.id) === String(editarParam));
      if (found) {
        openEditForm(found, false);
      }
    } else if (accionParam === 'crear') {
      if (!checkWritePermission()) {
        const newParams = new URLSearchParams(searchParams);
        newParams.delete('accion');
        setSearchParams(newParams);
        return;
      }
      openCreateForm(false);
    } else {
      if (showForm) {
        resetForm();
        setShowForm(false);
      }
    }
  }, [searchParams, loading, sensors]);

  const openImageModal = (imgUrl, title) => {
    Swal.fire({
      title: title,
      imageUrl: imgUrl,
      imageAlt: title,
      showCloseButton: true,
      showConfirmButton: false,
      customClass: {
        image: 'swal-full-sensor-img'
      }
    });
  };
  const generateRandomCode = (sensorName = '') => {
    const cleanPrefix = sensorName.trim()
      ? sensorName.trim().toUpperCase().replace(/[^A-Z0-9]/g, '').substring(0, 5) || 'SEN'
      : 'SEN';
    const randomChars = Math.random().toString(36).substring(2, 6).toUpperCase();
    return `${cleanPrefix}-${randomChars}`;
  };

  const handleAutoGenerateCode = () => {
    setCode(generateRandomCode(name));
  };

  const resetForm = () => {
    setEditingId(null);
    setName('');
    setCode('');
    setBrand('');
    setDescription('');
    setSelectedMetricIds([]);
    setImagePreview(null);
    setImageBase64(null);
    setRemoveImage(false);
    setMetricSearch('');
  };

  const openCreateForm = (updateUrl = true) => {
    if (!checkWritePermission()) return;
    resetForm();
    setShowForm(true);
    if (updateUrl) {
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('editar');
      newParams.set('accion', 'crear');
      setSearchParams(newParams);
    }
  };

  const openEditForm = (sensor, updateUrl = true) => {
    if (!checkWritePermission()) return;
    setEditingId(sensor.id);
    setName(sensor.name || '');
    setCode(sensor.code || '');
    setBrand(sensor.brand || '');
    setDescription(sensor.description || '');
    const metricIds = (sensor.metrics || []).map(m => m.id);
    setSelectedMetricIds(metricIds);
    setImagePreview(sensor.image ? formatImageUrl(sensor.image) : null);
    setImageBase64(null);
    setRemoveImage(false);
    setMetricSearch('');
    setShowForm(true);

    if (updateUrl) {
      const newParams = new URLSearchParams(searchParams);
      newParams.delete('accion');
      newParams.set('editar', String(sensor.id));
      setSearchParams(newParams);
    }
  };

  const handleImageSelect = (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) {
      const reader = new FileReader();
      reader.onloadend = () => {
        setImagePreview(reader.result);
        setImageBase64(reader.result);
        setRemoveImage(false);
      };
      reader.readAsDataURL(file);
    }
  };

  const handleRemoveImage = () => {
    setImagePreview(null);
    setImageBase64(null);
    setRemoveImage(true);
  };

  const closeForm = () => {
    resetForm();
    setShowForm(false);
    const newParams = new URLSearchParams(searchParams);
    newParams.delete('accion');
    newParams.delete('editar');
    setSearchParams(newParams);
  };

  const toggleMetricSelection = (mId) => {
    setSelectedMetricIds(prev =>
      prev.includes(mId) ? prev.filter(id => id !== mId) : [...prev, mId]
    );
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!name.trim()) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Missing Name' : 'Nombre Requerido',
        text: isEn ? 'Please enter a sensor name.' : 'Por favor ingresa un nombre para el sensor.',
        confirmButtonColor: '#262626'
      });
      return;
    }

    setSaving(true);
    const payload = {
      name: name.trim(),
      code: code.trim(), // If empty string, backend automatically generates unique code
      brand: brand.trim(),
      description: description.trim(),
      metric_ids: selectedMetricIds,
      image_base64: imageBase64,
      remove_image: removeImage
    };

    const url = editingId ? `${API_BASE_URL}/sensors/${editingId}?lang=${language}` : `${API_BASE_URL}/sensors?lang=${language}`;
    const method = editingId ? 'PUT' : 'POST';

    fetchWithAuth(url, {
      method,
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload)
    })
      .then(res => {
        if (!res.ok) {
          return res.json().then(errData => {
            throw new Error(errData.message || (errData.errors && Object.values(errData.errors).flat().join(', ')) || 'Error saving sensor');
          });
        }
        return res.json();
      })
      .then(() => {
        triggerContentLoading();
        Swal.fire({
          icon: 'success',
          title: editingId ? (isEn ? 'Sensor Updated!' : '¡Sensor Actualizado!') : (isEn ? 'Sensor Created!' : '¡Sensor Creado!'),
          toast: true,
          position: 'top-end',
          showConfirmButton: false,
          timer: 2500
        });
        closeForm();
        loadData();
      })
      .catch(err => {
        console.error('Error saving sensor:', err);
        Swal.fire({
          icon: 'error',
          title: isEn ? 'Error' : 'Error',
          text: err.message || (isEn ? 'Could not save sensor.' : 'No se pudo guardar el sensor.'),
          confirmButtonColor: '#262626'
        });
      })
      .finally(() => {
        setSaving(false);
      });
  };

  const handleDelete = (sensor) => {
    if (!checkWritePermission()) return;
    Swal.fire({
      title: isEn ? 'Delete Sensor?' : '¿Eliminar Sensor?',
      text: isEn ? `Are you sure you want to delete "${sensor.name}"?` : `¿Estás seguro de eliminar el sensor "${sensor.name}"?`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#475569',
      confirmButtonText: isEn ? 'Yes, delete' : 'Sí, eliminar',
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
    }).then((res) => {
      if (res.isConfirmed) {
        fetchWithAuth(`${API_BASE_URL}/sensors/${sensor.id}`, { method: 'DELETE' })
          .then(async r => {
            const data = await r.json().catch(() => ({}));
            if (!r.ok || data.success === false || data.error) {
              Swal.fire({
                icon: 'error',
                title: isEn ? 'Cannot Delete' : 'No se puede eliminar',
                text: data.error || data.message || (isEn ? 'Could not delete sensor.' : 'No se pudo eliminar el sensor.'),
                confirmButtonColor: '#262626'
              });
              return;
            }
            Swal.fire({
              icon: 'success',
              title: isEn ? 'Sensor Deleted' : 'Sensor Eliminado',
              toast: true,
              position: 'top-end',
              showConfirmButton: false,
              timer: 2000
            });
            loadData();
          })
          .catch((err) => {
            Swal.fire({
              icon: 'error',
              title: isEn ? 'Cannot Delete' : 'No se puede eliminar',
              text: err.message || (isEn ? 'Could not delete sensor.' : 'No se pudo eliminar el sensor.'),
              confirmButtonColor: '#262626'
            });
          });
      }
    });
  };

  const ejecutarTruncateGlobalSensores = async () => {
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
      const res = await fetchWithAuth(`${API_BASE_URL}/sensors/truncate`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setSensors([]);
        setSelectedIds([]);
        Swal.fire({
          icon: 'success',
          title: isEn ? 'Sensors Truncated!' : '¡Sensores Vaciados (TRUNCATE)!',
          text: isEn ? 'All data has been permanently deleted from the database.' : 'Todos los datos han sido eliminados de forma permanente de la base de datos.',
          confirmButtonColor: '#ff9f1c'
        });
        loadData();
      } else {
        throw new Error(data.error || data.message || 'Error');
      }
    } catch (err) {
      console.error("Error truncating sensors:", err);
      Swal.fire({
        icon: 'error',
        title: isEn ? 'Error' : 'Error al vaciar',
        text: err.message || (isEn ? 'Could not truncate sensors table.' : 'No se pudo vaciar la tabla de sensores.'),
        confirmButtonColor: '#ff9f1c'
      });
    }
  };

  // Filter & Sort Metrics inside Form
  const filteredMetricsList = useMemo(() => {
    if (!metricSearch.trim()) return metricsList;
    const q = metricSearch.toLowerCase().trim();
    return metricsList.filter(m => {
      const mName = (m.name || m.name_es || m.name_en || '').toLowerCase();
      const unitsText = (m.units || []).map(u => (u.unit_symbol || u.unit || '')).join(' ').toLowerCase();
      return mName.includes(q) || unitsText.includes(q);
    });
  }, [metricsList, metricSearch]);

  // Filter & Sort Sensors
  const filteredSensors = useMemo(() => {
    let result = [...sensors];
    if (searchQuery.trim()) {
      const q = searchQuery.toLowerCase().trim();
      result = result.filter(s =>
        (s.name && s.name.toLowerCase().includes(q)) ||
        (s.code && s.code.toLowerCase().includes(q)) ||
        (s.brand && s.brand.toLowerCase().includes(q)) ||
        (s.description && s.description.toLowerCase().includes(q))
      );
    }
    if (sortBy === 'desc') {
      result.sort((a, b) => (b.id || 0) - (a.id || 0));
    } else if (sortBy === 'asc') {
      result.sort((a, b) => (a.id || 0) - (b.id || 0));
    } else if (sortBy === 'name_asc') {
      result.sort((a, b) => (a.name || '').localeCompare(b.name || ''));
    } else if (sortBy === 'name_desc') {
      result.sort((a, b) => (b.name || '').localeCompare(a.name || ''));
    } else if (sortBy === 'metrics_desc') {
      result.sort((a, b) => (b.metrics || []).length - (a.metrics || []).length);
    }
    return result;
  }, [sensors, searchQuery, sortBy]);

  // Pagination
  const totalPages = Math.ceil(filteredSensors.length / itemsPerPage) || 1;
  const paginatedSensors = useMemo(() => {
    const start = (currentPage - 1) * itemsPerPage;
    return filteredSensors.slice(start, start + itemsPerPage);
  }, [filteredSensors, currentPage, itemsPerPage]);

  const toggleSelectOne = (id) => {
    setSelectedIds(prev =>
      prev.includes(id) ? prev.filter(item => item !== id) : [...prev, id]
    );
  };

  const toggleSelectAll = () => {
    if (filteredSensors.length > 0 && filteredSensors.every(s => selectedIds.includes(s.id))) {
      setSelectedIds(prev => prev.filter(id => !filteredSensors.some(s => s.id === id)));
    } else {
      const newIds = new Set([...selectedIds, ...filteredSensors.map(s => s.id)]);
      setSelectedIds(Array.from(newIds));
    }
  };

  const handleDeleteSelected = async () => {
    if (!checkWritePermission()) return;
    if (selectedIds.length === 0) return;

    const count = selectedIds.length;
    const resConfirm = await Swal.fire({
      title: isEn ? `Delete ${count} Selected Sensors?` : `¿Eliminar ${count} Sensores Seleccionados?`,
      text: isEn
        ? `Are you sure you want to delete the ${count} selected sensors? This will execute a DELETE for the selected sensors.`
        : `¿Estás seguro de que deseas eliminar los ${count} sensores seleccionados? Esta acción ejecutará la eliminación (DELETE) de los registros seleccionados.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#475569',
      confirmButtonText: isEn ? `Yes, delete (${count})` : `Sí, eliminar (${count})`,
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
    });

    if (!resConfirm.isConfirmed) return;

    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/sensors/bulk-delete`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ ids: selectedIds })
      });
      const data = await res.json().catch(() => ({}));

      if (res.ok && data.success !== false && !data.error) {
        Swal.fire({
          icon: 'success',
          title: isEn ? 'Sensors Deleted' : 'Sensores Eliminados',
          text: data.message || (isEn ? `${count} sensors have been removed.` : `Se han eliminado ${count} sensores correctamente.`),
          timer: 2000,
          showConfirmButton: false,
          toast: true,
          position: 'top-end'
        });
        setSelectedIds([]);
        loadData();
      } else {
        Swal.fire({
          icon: 'error',
          title: isEn ? 'Cannot Delete' : 'No se puede eliminar',
          text: data.error || data.message || (isEn ? 'Could not delete selected sensors.' : 'No se pudieron eliminar los sensores seleccionados.'),
          confirmButtonColor: '#262626'
        });
      }
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: 'Error',
        text: err.message || (isEn ? 'Could not delete selected sensors.' : 'No se pudieron eliminar los sensores seleccionados.'),
        confirmButtonColor: '#262626'
      });
    }
  };

  return (
    <div className="sen-container">
      {/* ── MODE 1: FORM OVERLAY ── */}
      {showForm ? (
        <div className="sen-form-wrapper">
          <div className="sen-form-header">
            <h3>{editingId ? (isEn ? 'Modify Sensor' : 'Modificar Sensor') : (isEn ? 'Register New Sensor' : 'Registrar Nuevo Sensor')}</h3>
            <button
              type="button"
              onClick={closeForm}
              className="sen-btn-back-hover"
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '6px' }}>
                <polyline points="15 18 9 12 15 6" />
              </svg>
              {isEn ? 'Back to List' : 'Volver al Listado'}
            </button>
          </div>

          <form onSubmit={handleSubmit}>
            <div className="sen-form-grid">
              <div className="sen-field">
                <label className="sen-label">{isEn ? 'Sensor Name *' : 'Nombre del Sensor *'}</label>
                <input
                  type="text"
                  value={name}
                  onChange={e => setName(e.target.value)}
                  placeholder={isEn ? 'e.g. DHT22 / BME280 / MQ-135' : 'ej. DHT22 / BME280 / MQ-135'}
                  className="sen-input"
                  required
                />
              </div>

              <div className="sen-field">
                <label className="sen-label">{isEn ? 'Code / Sensor Model' : 'Código / Modelo del Sensor'}</label>
                <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                  <input
                    type="text"
                    value={code}
                    onChange={e => setCode(e.target.value)}
                    placeholder={isEn ? 'Auto-generated if left blank' : 'Generado automáticamente si se deja en blanco'}
                    className="sen-input"
                    style={{ flex: 1 }}
                  />
                  <button
                    type="button"
                    onClick={handleAutoGenerateCode}
                    title={isEn ? 'Generate automatic unique code' : 'Generar código único automáticamente'}
                    style={{
                      display: 'inline-flex',
                      alignItems: 'center',
                      gap: '6px',
                      height: '42px',
                      padding: '0 14px',
                      borderRadius: '10px',
                      border: '1.5px solid #cbd5e1',
                      background: '#f8fafc',
                      color: '#1e293b',
                      fontWeight: '700',
                      fontSize: '0.8rem',
                      cursor: 'pointer',
                      whiteSpace: 'nowrap',
                      transition: 'all 0.2s ease',
                      boxShadow: '0 1px 3px rgba(0,0,0,0.05)'
                    }}
                    onMouseEnter={e => {
                      e.currentTarget.style.background = '#e2e8f0';
                      e.currentTarget.style.borderColor = '#94a3b8';
                    }}
                    onMouseLeave={e => {
                      e.currentTarget.style.background = '#f8fafc';
                      e.currentTarget.style.borderColor = '#cbd5e1';
                    }}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                      <path d="M21.5 2v6h-6M21.34 15.57a10 10 0 1 1-.57-8.38l5.67-5.67" />
                    </svg>
                    <span>{isEn ? 'Auto Code' : 'Generar'}</span>
                  </button>
                </div>
              </div>

              <div className="sen-field sen-field--full">
                <label className="sen-label">{isEn ? 'Brand / Manufacturer' : 'Marca / Fabricante'}</label>
                <input
                  type="text"
                  value={brand}
                  onChange={e => setBrand(e.target.value)}
                  placeholder={isEn ? 'e.g. Aosong / Bosch / DFRobot' : 'ej. Aosong / Bosch / DFRobot'}
                  className="sen-input"
                />
              </div>

              <div className="sen-field sen-field--full">
                <label className="sen-label">{isEn ? 'Description' : 'Descripción'}</label>
                <textarea
                  rows="3"
                  value={description}
                  onChange={e => setDescription(e.target.value)}
                  placeholder={isEn ? 'Sensor details...' : 'Detalles sobre el sensor...'}
                  className="sen-input"
                />
              </div>

              {/* Sensor Image / Photo Upload */}
              <div className="sen-field sen-field--full">
                <label className="sen-label">{isEn ? 'Sensor Photo / Image' : 'Foto / Imagen del Sensor'}</label>
                <div style={{ display: 'flex', alignItems: 'center', gap: '16px', background: '#f8fafc', border: '1.5px dashed #cbd5e1', borderRadius: '12px', padding: '16px', flexWrap: 'wrap' }}>
                  <div style={{ width: '64px', height: '64px', borderRadius: '10px', overflow: 'hidden', background: '#ffffff', border: '1px solid #cbd5e1', display: 'flex', alignItems: 'center', justifyContent: 'center', flexShrink: 0, boxShadow: '0 2px 6px rgba(0,0,0,0.05)' }}>
                    {imagePreview ? (
                      <img src={imagePreview} alt="Sensor Preview" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />
                    ) : (
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="28" height="28" style={{ color: '#94a3b8' }}>
                        <rect x="2" y="6" width="20" height="12" rx="3" />
                        <path d="M6 12h4m4 0h4" />
                      </svg>
                    )}
                  </div>

                  <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', flex: 1, minWidth: '200px' }}>
                    <div style={{ display: 'flex', gap: '10px', flexWrap: 'wrap' }}>
                      <label className="orange-btn-primary" style={{ height: '36px', fontSize: '0.8rem', padding: '0 14px', borderRadius: '8px', cursor: 'pointer', margin: 0 }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4M17 8l-5-5-5 5M12 3v12" />
                        </svg>
                        <span>{imagePreview ? (isEn ? 'Change Photo' : 'Cambiar Foto') : (isEn ? 'Upload Photo' : 'Subir Foto')}</span>
                        <input
                          type="file"
                          accept="image/*"
                          style={{ display: 'none' }}
                          onChange={handleImageSelect}
                        />
                      </label>

                      {imagePreview && (
                        <button
                          type="button"
                          onClick={handleRemoveImage}
                          className="sen-btn-cancel-hover"
                          style={{ height: '36px', fontSize: '0.8rem', padding: '0 14px', borderRadius: '8px' }}
                        >
                          {isEn ? 'Remove Photo' : 'Quitar Foto'}
                        </button>
                      )}
                    </div>
                    <span style={{ fontSize: '0.75rem', color: '#64748b', fontWeight: 500 }}>
                      {isEn ? 'Allowed formats: PNG, JPG, WEBP (max 5MB).' : 'Formatos permitidos: PNG, JPG, WEBP (máx. 5MB).'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Metric Associations Picker with Search & Scroll */}
              <div className="sen-field sen-field--full">
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '10px', flexWrap: 'wrap', gap: '10px' }}>
                  <label className="sen-label" style={{ margin: 0 }}>{isEn ? 'Select Associated Metrics' : 'Seleccionar Métricas Asociadas'}</label>

                  {/* Metric search input with Lupa */}
                  <div className="nodos-search-box-wrapper" style={{ height: '36px', minWidth: '180px', maxWidth: '260px', padding: '0 0.8rem 0 2.2rem', borderRadius: '10px' }}>
                    <svg className="nodos-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ left: '0.8rem' }}>
                      <circle cx="11" cy="11" r="8" />
                      <line x1="21" y1="21" x2="16.65" y2="16.65" />
                    </svg>
                    <input
                      type="text"
                      value={metricSearch}
                      onChange={e => setMetricSearch(e.target.value)}
                      placeholder={isEn ? 'Search metric...' : 'Buscar métrica...'}
                      className="nodos-search-input"
                      style={{ fontSize: '0.8rem' }}
                    />
                  </div>
                </div>

                <div className="sen-metrics-picker-grid" style={{ maxHeight: '280px', overflowY: 'auto', paddingRight: '4px' }}>
                  {filteredMetricsList.length === 0 ? (
                    <div style={{ padding: '20px', textAlign: 'center', color: '#94a3b8', fontSize: '0.85rem', fontStyle: 'italic', gridColumn: '1 / -1' }}>
                      {isEn ? 'No metrics match your search.' : 'No hay métricas que coincidan con la búsqueda.'}
                    </div>
                  ) : (
                    filteredMetricsList.map((m, index) => {
                      const isSelected = selectedMetricIds.includes(m.id);
                      const unitsText = (m.units || []).map(u => u.unit_symbol).filter(Boolean).join(', ');
                      const mName = isEn ? (m.name_en || m.name) : m.name;

                      return (
                        <div
                          key={`picker_metric_${m.id}_${index}`}
                          className={`sen-metric-item ${isSelected ? 'selected' : ''}`}
                          onClick={() => toggleMetricSelection(m.id)}
                        >
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => { }}
                            className="sen-checkbox"
                          />
                          <img
                            src={formatImageUrl(m.symbol_image)}
                            alt={mName}
                            style={{ width: '24px', height: '24px', objectFit: 'contain' }}
                            onError={e => { e.target.onerror = null; e.target.src = iotLogoDefault; }}
                          />
                          <div className="sen-metric-item-info">
                            <span className="sen-metric-item-name">{mName}</span>
                            <span className="sen-metric-item-units">{unitsText ? `(${unitsText})` : ''}</span>
                          </div>
                        </div>
                      );
                    })
                  )}
                </div>
              </div>
            </div>

            {/* Actions with Hover & Submit Lock */}
            <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '12px', paddingTop: '16px', borderTop: '1.5px solid #f1f5f9' }}>
              <button
                type="button"
                onClick={closeForm}
                className="sen-btn-cancel-hover"
              >
                {isEn ? 'Cancel' : 'Cancelar'}
              </button>
              <button
                type="submit"
                disabled={saving}
                className="sen-btn-save-hover"
              >
                {saving ? (
                  <>
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ display: 'inline-block', verticalAlign: 'middle', marginRight: '6px', animation: 'spin 1s linear infinite' }}>
                      <circle cx="12" cy="12" r="10" strokeOpacity="0.25" />
                      <path d="M12 2 a10 10 0 0 1 10 10" />
                    </svg>
                    {isEn ? 'Saving...' : 'Guardando...'}
                  </>
                ) : (
                  editingId ? (isEn ? 'Apply Changes' : 'Aplicar Cambios') : (isEn ? 'Save Sensor' : 'Guardar Sensor')
                )}
              </button>
            </div>
          </form>
        </div>
      ) : (
        /* ── MODE 2: SENSORS LIST GRID ── */
        <>
          {/* Top Controls Row sticky */}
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
          <div className="sen-top-controls-row" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: '1rem', flexWrap: 'wrap' }}>
            <div className="sen-top-controls-left" style={{ display: 'flex', alignItems: 'center', gap: '0.75rem', flex: 1, flexWrap: 'wrap', minWidth: '280px' }}>
              {/* Search Box - Occupies all remaining space */}
              <div className="nodos-search-box-wrapper sen-mobile-full" style={{ flex: 1, minWidth: '220px' }}>
                <svg className="nodos-search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                  <circle cx="11" cy="11" r="8" />
                  <line x1="21" y1="21" x2="16.65" y2="16.65" />
                </svg>
                <input
                  type="text"
                  value={searchQuery}
                  onChange={e => setSearchQuery(e.target.value)}
                  placeholder={isEn ? 'Search sensor by name, brand...' : 'Buscar sensor por nombre, marca...'}
                  className="nodos-search-input"
                />
              </div>

              {/* Sort Filter Dropdown */}
              <div className="pub-news-filter-group sen-mobile-full" ref={filterDropdownRef} style={{ position: 'relative' }}>
                <button
                  type="button"
                  className={`pub-news-unified-filter-btn sen-mobile-full ${showSortPanel ? 'open' : ''} ${sortBy ? 'active-filter' : ''}`}
                  onClick={(e) => {
                    e.stopPropagation();
                    setShowSortPanel(!showSortPanel);
                  }}
                  style={{ height: '42px', borderRadius: '12px' }}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                    <path d="M3 12h18M3 6h18M3 18h18" />
                  </svg>
                  <span>
                    {sortBy === 'desc' ? (isEn ? 'Newest first' : 'Más recientes primero') :
                      sortBy === 'asc' ? (isEn ? 'Oldest first' : 'Más antiguos primero') :
                        sortBy === 'name_asc' ? (isEn ? 'Name (A-Z)' : 'Nombre (A-Z)') :
                          sortBy === 'name_desc' ? (isEn ? 'Name (Z-A)' : 'Nombre (Z-A)') :
                            sortBy === 'metrics_desc' ? (isEn ? 'Metrics (Most)' : 'Métricas (Más a menos)') :
                              (isEn ? 'Sort' : 'Ordenar')}
                  </span>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12" className="select-arrow-icon">
                    <polyline points="6 9 12 15 18 9" />
                  </svg>
                </button>

                {showSortPanel && (
                  <div className="pub-news-unified-filter-panel" style={{ minWidth: '220px', left: 0 }}>
                    <div className="filter-panel-section" style={{ width: '100%' }}>
                      <span className="filter-panel-section-title">{isEn ? 'Sort by' : 'Ordenar por'}</span>
                      <div className="filter-panel-options-list">
                        <button
                          type="button"
                          className={`filter-panel-option-item ${sortBy === 'desc' ? 'active' : ''}`}
                          onClick={() => { setSortBy(sortBy === 'desc' ? '' : 'desc'); setShowSortPanel(false); }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                            <line x1="12" y1="5" x2="12" y2="19" />
                            <polyline points="19 12 12 19 5 12" />
                          </svg>
                          <span>{isEn ? 'Newest first' : 'Más recientes primero'}</span>
                        </button>
                        <button
                          type="button"
                          className={`filter-panel-option-item ${sortBy === 'asc' ? 'active' : ''}`}
                          onClick={() => { setSortBy(sortBy === 'asc' ? '' : 'asc'); setShowSortPanel(false); }}
                        >
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                            <line x1="12" y1="19" x2="12" y2="5" />
                            <polyline points="5 12 12 5 19 12" />
                          </svg>
                          <span>{isEn ? 'Oldest first' : 'Más antiguos primero'}</span>
                        </button>
                        <button
                          type="button"
                          className={`filter-panel-option-item ${sortBy === 'name_asc' ? 'active' : ''}`}
                          onClick={() => { setSortBy(sortBy === 'name_asc' ? '' : 'name_asc'); setShowSortPanel(false); }}
                        >
                          <span>{isEn ? 'Name (A-Z)' : 'Nombre (A-Z)'}</span>
                        </button>
                        <button
                          type="button"
                          className={`filter-panel-option-item ${sortBy === 'name_desc' ? 'active' : ''}`}
                          onClick={() => { setSortBy(sortBy === 'name_desc' ? '' : 'name_desc'); setShowSortPanel(false); }}
                        >
                          <span>{isEn ? 'Name (Z-A)' : 'Nombre (Z-A)'}</span>
                        </button>
                        <button
                          type="button"
                          className={`filter-panel-option-item ${sortBy === 'metrics_desc' ? 'active' : ''}`}
                          onClick={() => { setSortBy(sortBy === 'metrics_desc' ? '' : 'metrics_desc'); setShowSortPanel(false); }}
                        >
                          <span>{isEn ? 'Metrics (Most to least)' : 'Métricas (Más a menos)'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Add Sensor and Global Truncate Buttons at far right */}
            {!showForm && (
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                {/* Botón Global de Purga / TRUNCATE de Sensores */}
                <div className="global-truncate-btn-wrapper" style={{ position: 'relative', flexShrink: 0 }}>
                  <button
                    type="button"
                    onClick={ejecutarTruncateGlobalSensores}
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
                    title={isEn ? "TRUNCATE ALL sensors and related data (Superuser only)" : "VACIAR (TRUNCATE) todos los sensores y datos relacionados (Solo Superusuario)"}
                  >
                    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
                      <polyline points="3 6 5 6 21 6" />
                      <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                      <line x1="10" y1="11" x2="10" y2="17" />
                      <line x1="14" y1="11" x2="14" y2="17" />
                    </svg>
                  </button>
                </div>

                <button type="button" onClick={() => openCreateForm()} className="orange-btn-primary sen-mobile-full" style={{ flexShrink: 0, height: '42px', borderRadius: '12px' }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                    <line x1="12" y1="5" x2="12" y2="19" />
                    <line x1="5" y1="12" x2="19" y2="12" />
                  </svg>
                  {isEn ? 'Add Sensor' : 'Agregar Sensor'}
                </button>
              </div>
            )}
          </div>
          </div>

          {/* BARRA DE SELECCIÓN MÚLTIPLE (TOOLBAR) */}
          {!loading && filteredSensors.length > 0 && (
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
                  checked={filteredSensors.length > 0 && filteredSensors.every(s => selectedIds.includes(s.id))}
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

          {loading ? null : paginatedSensors.length === 0 ? (
            <div style={{ padding: '48px', textAlign: 'center', background: '#ffffff', border: '1.5px dashed #cbd5e1', borderRadius: '20px', color: '#64748b' }}>
              <p style={{ fontSize: '1rem', fontWeight: 700, margin: 0 }}>
                {isEn ? 'No sensors found matching the filter.' : 'No se encontraron sensores que coincidan con el filtro.'}
              </p>
            </div>
          ) : (
            <div className="sen-grid">
              {paginatedSensors.map(sensor => {
                const sName = isEn ? (sensor.name_en || sensor.name) : sensor.name;
                const mList = sensor.metrics || [];
                const isSelected = selectedIds.includes(sensor.id);

                return (
                  <div key={sensor.id} className={`sen-card ${isSelected ? 'card-selected' : ''}`} style={{ display: 'flex', flexDirection: 'column', justifyContent: 'space-between', height: '100%' }}>
                    <div>
                      {/* BARRA SUPERIOR DE SELECCIÓN DE TARJETA */}
                      <div style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        marginBottom: '10px',
                        paddingBottom: '8px',
                        borderBottom: '1px solid #f1f5f9'
                      }}>
                        <label style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', cursor: 'pointer', userSelect: 'none' }}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectOne(sensor.id)}
                            style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#ef4444' }}
                          />
                          <span style={{
                            fontSize: '0.8rem',
                            fontWeight: 700,
                            color: isSelected ? '#dc2626' : '#64748b'
                          }}>
                            {isSelected ? (isEn ? 'Selected' : 'Seleccionado') : (isEn ? 'Select' : 'Seleccionar')}
                          </span>
                        </label>
                      </div>

                      <div className="sen-card-header" style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', gap: '12px', marginBottom: '12px' }}>
                        {/* Left side: Sensor Name and Manufacturer */}
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px', flex: 1, minWidth: 0 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexWrap: 'wrap' }}>
                            <h3 className="sen-card-name" style={{ wordBreak: 'break-word', margin: 0 }}>{sName}</h3>
                            {sensor.code && (
                              <span style={{
                                background: 'rgba(29, 78, 216, 0.1)',
                                color: '#1d4ed8',
                                border: '1px solid rgba(29, 78, 216, 0.25)',
                                padding: '2px 8px',
                                borderRadius: '6px',
                                fontSize: '0.72rem',
                                fontWeight: '800',
                                letterSpacing: '0.5px',
                                fontFamily: 'monospace'
                              }}>
                                {sensor.code}
                              </span>
                            )}
                          </div>
                          {sensor.brand ? (
                            <span className="sen-card-brand" style={{ alignSelf: 'flex-start' }}>{sensor.brand}</span>
                          ) : (
                            <span className="sen-card-brand sen-card-brand--empty" style={{ alignSelf: 'flex-start', background: '#f1f5f9', color: '#94a3b8', border: '1px solid #cbd5e1' }}>
                              {isEn ? 'No brand' : 'Sin fabricante'}
                            </span>
                          )}
                        </div>

                        {/* Right side: Sensor Photo with Diagonal Arrow Preview Button */}
                        <div
                          className="sen-card-image-box"
                          style={{
                            position: 'relative',
                            width: '56px',
                            height: '56px',
                            borderRadius: '10px',
                            overflow: 'hidden',
                            background: '#ffffff',
                            border: '1.5px solid #cbd5e1',
                            display: 'flex',
                            alignItems: 'center',
                            justifyContent: 'center',
                            flexShrink: 0,
                            boxShadow: '0 2px 6px rgba(0,0,0,0.06)'
                          }}
                          onClick={() => sensor.image && openImageModal(formatImageUrl(sensor.image), sName)}
                        >
                          {sensor.image ? (
                            <>
                              <img
                                src={formatImageUrl(sensor.image)}
                                alt={sName}
                                style={{ width: '100%', height: '100%', objectFit: 'contain' }}
                              />
                              <button
                                type="button"
                                onClick={(e) => {
                                  e.stopPropagation();
                                  openImageModal(formatImageUrl(sensor.image), sName);
                                }}
                                title={isEn ? 'View photo in full screen' : 'Ver foto a pantalla completa'}
                                style={{
                                  position: 'absolute',
                                  top: '2px',
                                  right: '2px',
                                  width: '20px',
                                  height: '20px',
                                  borderRadius: '50%',
                                  background: 'rgba(15, 44, 89, 0.88)',
                                  color: '#ffffff',
                                  border: 'none',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  cursor: 'pointer',
                                  padding: 0,
                                  boxShadow: '0 1px 4px rgba(0,0,0,0.3)'
                                }}
                              >
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="10" height="10">
                                  <polyline points="15 3 21 3 21 9" />
                                  <line x1="10" y1="14" x2="21" y2="3" />
                                </svg>
                              </button>
                            </>
                          ) : (
                            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="26" height="26" style={{ color: '#94a3b8' }}>
                              <rect x="2" y="6" width="20" height="12" rx="3" />
                              <path d="M6 12h4m4 0h4" />
                            </svg>
                          )}
                        </div>
                      </div>

                      <p className="sen-card-desc">
                        {sensor.description || (isEn ? 'No description registered for this sensor.' : 'Sin descripción registrada para este sensor.')}
                      </p>

                      <div className="sen-metrics-section">
                        <div className="sen-metrics-label">
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                            <path d="M12 2v20M2 12h20" />
                          </svg>
                          {isEn ? `Associated Metrics (${mList.length})` : `Métricas Asociadas (${mList.length})`}
                        </div>

                        <div className="sen-metrics-list" style={{ maxHeight: '160px', overflowY: 'auto', paddingRight: '4px' }}>
                          {mList.length === 0 ? (
                            <span style={{ fontSize: '0.78rem', color: '#94a3b8', fontStyle: 'italic' }}>
                              {isEn ? 'No metrics assigned' : 'Sin métricas asignadas'}
                            </span>
                          ) : (
                            mList.map((m, mIdx) => {
                              const mName = isEn ? (m.name_en || m.name) : m.name;
                              return (
                                <div key={`card_${sensor.id}_m_${m.id}_${mIdx}`} className="sen-metric-badge">
      {loading && <AdminLoader />}
                                  <img
                                    src={formatImageUrl(m.symbol_image)}
                                    alt={mName}
                                    className="sen-metric-thumb"
                                    onError={e => { e.target.onerror = null; e.target.src = iotLogoDefault; }}
                                  />
                                  <span>{mName}</span>
                                </div>
                              );
                            })
                          )}
                        </div>
                      </div>
                    </div>

                    <div className="sen-card-actions">
                      <button type="button" onClick={() => openEditForm(sensor)} className="sen-btn-edit">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                          <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                          <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                        </svg>
                        {isEn ? 'Edit' : 'Editar'}
                      </button>

                      <button type="button" onClick={() => handleDelete(sensor)} className="sen-btn-delete">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="14" height="14">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                        {isEn ? 'Delete' : 'Eliminar'}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {/* CONTROLES DE PAGINACIÓN DE SENSORES */}
          {!loading && filteredSensors.length > 0 && (
            <div className="sensors-pagination-bar" style={{ marginTop: '28px' }}>
              <div className="pagination-info-text">
                {isEn ? 'Showing ' : 'Mostrando '}
                <strong>
                  {filteredSensors.length > 0 ? (currentPage - 1) * itemsPerPage + 1 : 0}
                </strong>
                {isEn ? ' to ' : ' a '}
                <strong>
                  {Math.min(currentPage * itemsPerPage, filteredSensors.length)}
                </strong>
                {isEn ? ' of ' : ' de '}
                <strong>{filteredSensors.length}</strong>
                {isEn ? ' sensors' : ' sensores'}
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
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map(page => (
                      <button
                        key={page}
                        type="button"
                        onClick={() => cambiarPagina(page)}
                        className={`pagination-num-btn ${page === currentPage ? 'active' : ''}`}
                      >
                        {page}
                      </button>
                    ))}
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
          )}
        </>
      )}
    </div>
  );
}
