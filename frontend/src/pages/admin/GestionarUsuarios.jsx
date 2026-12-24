import { API_BASE_URL, fetchWithAuth } from '../../config/api';
import AdminLoader from '../../components/admin/AdminLoader';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import { useLanguage } from '../../context/LanguageContext';
import { useSaving } from '../../context/SavingContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning';
import { checkWritePermission } from '../../utils/rbac';
import '../../styles/components/admin/GestionarUsuarios.css';

const CustomItemsPerPageSelect = ({ value, onChange, options = [5, 10, 20, 50], language = 'es' }) => {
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
          padding: '6px 12px',
          borderRadius: '8px',
          border: '1px solid #cbd5e1',
          background: '#ffffff',
          color: '#1e293b',
          fontSize: '0.82rem',
          fontWeight: '700',
          cursor: 'pointer',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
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
                  borderRadius: '6px',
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

const getRolePrivilegeBadge = (opt) => {
  if (!opt || opt.value === 'todos') return null;
  const isSuper = opt.id === 1 || opt.name?.toLowerCase() === 'superusuario' || opt.value === '1' || opt.label?.toLowerCase() === 'superusuario';
  if (isSuper) {
    return { label: 'Superusuario', bg: '#f5f3ff', color: '#6d28d9', border: '#ddd6fe' };
  }
  const isEditor = (opt.level_permission ?? 1) >= 2;
  if (isEditor) {
    return { label: 'Editor', bg: '#ecfdf5', color: '#047857', border: '#a7f3d0' };
  }
  return { label: 'Lector', bg: '#fef3c7', color: '#b45309', border: '#fde68a' };
};

const CustomRoleSelect = ({ value, onChange, options, disabled, placeholder = "-- Seleccionar Rol --" }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const selectedOpt = options.find(o => String(o.id) === String(value) || String(o.value) === String(value));

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="custom-role-select-container" ref={containerRef} style={{ position: 'relative', width: '100%' }}>
      <button
        type="button"
        className={`custom-role-select-trigger ${open ? 'active' : ''} ${disabled ? 'disabled' : ''}`}
        onClick={() => !disabled && setOpen(!open)}
        disabled={disabled}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
          {selectedOpt ? (
            <>
              {selectedOpt.color && (
                <span className="role-color-dot" style={{ backgroundColor: selectedOpt.color }} />
              )}
              <span className="role-select-name">{selectedOpt.translatedName || selectedOpt.name || selectedOpt.label}</span>
              {(() => {
                const priv = getRolePrivilegeBadge(selectedOpt);
                if (!priv) return null;
                return (
                  <span style={{
                    fontSize: '0.72rem',
                    fontWeight: 700,
                    padding: '2px 8px',
                    borderRadius: '4px',
                    background: priv.bg,
                    color: priv.color,
                    border: `1px solid ${priv.border}`
                  }}>
                    {priv.label}
                  </span>
                );
              })()}
            </>
          ) : (
            <span className="role-select-placeholder">{placeholder}</span>
          )}
        </div>
        <svg 
          className={`role-select-chevron ${open ? 'rotated' : ''}`} 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2.5" 
          width="14" 
          height="14"
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {open && !disabled && (
        <div className="custom-role-select-dropdown">
          {options.map((opt) => {
            const optVal = opt.id !== undefined ? opt.id : opt.value;
            const isSelected = String(optVal) === String(value);
            const priv = getRolePrivilegeBadge(opt);

            return (
              <div
                key={optVal}
                className={`custom-role-select-option ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  onChange(optVal);
                  setOpen(false);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {opt.color && (
                    <span className="role-color-dot" style={{ backgroundColor: opt.color }} />
                  )}
                  <span className="option-name">{opt.name || opt.label}</span>
                  {priv && (
                    <span style={{
                      fontSize: '0.72rem',
                      fontWeight: 700,
                      padding: '2px 8px',
                      borderRadius: '4px',
                      background: priv.bg,
                      color: priv.color,
                      border: `1px solid ${priv.border}`
                    }}>
                      {priv.label}
                    </span>
                  )}
                </div>
                {isSelected && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="#94C11F" strokeWidth="3" width="14" height="14">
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

const CustomUserRoleFilterSelect = ({ value, onChange, roles = [], allRolesText = "Todos los Roles" }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  const safeRoles = Array.isArray(roles) ? roles : [];

  const filterOptions = [
    { value: 'todos', label: allRolesText, color: '#64748b' },
    ...safeRoles.map(r => ({
      value: String(r.id),
      label: r.translatedName || r.name || r.nombre,
      color: r.color || '#3b82f6',
      level_permission: r.level_permission
    }))
  ];

  const selectedOpt = filterOptions.find(o => String(o.value) === String(value)) || filterOptions[0];

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  return (
    <div className="custom-role-select-container" ref={containerRef} style={{ position: 'relative', minWidth: '200px' }}>
      <button
        type="button"
        className={`custom-role-select-trigger ${open ? 'active' : ''}`}
        onClick={() => setOpen(!open)}
        style={{ height: '42px', padding: '0 0.85rem', display: 'flex', alignItems: 'center' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden' }}>
          {selectedOpt.value !== 'todos' ? (
            <span className="role-color-dot" style={{ backgroundColor: selectedOpt.color }} />
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.5" width="13" height="13" style={{ flexShrink: 0 }}>
              <polygon points="12 2 2 7 12 12 22 7 12 2" />
              <polyline points="2 17 12 22 22 17" />
              <polyline points="2 12 17 22 12" />
            </svg>
          )}
          <span className="role-select-name" style={{ fontSize: '0.85rem' }}>{selectedOpt.label}</span>
        </div>
        <svg 
          className={`role-select-chevron ${open ? 'rotated' : ''}`} 
          viewBox="0 0 24 24" 
          fill="none" 
          stroke="currentColor" 
          strokeWidth="2.5" 
          width="14" 
          height="14"
        >
          <polyline points="6 9 12 15 18 9"/>
        </svg>
      </button>

      {open && (
        <div className="custom-role-select-dropdown" style={{ minWidth: '220px' }}>
          {filterOptions.map((opt) => {
            const isSelected = String(opt.value) === String(value);

            return (
              <div
                key={opt.value}
                className={`custom-role-select-option ${isSelected ? 'selected' : ''}`}
                onClick={() => {
                  onChange(opt.value);
                  setOpen(false);
                }}
              >
                <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                  {opt.value !== 'todos' ? (
                    <span className="role-color-dot" style={{ backgroundColor: opt.color }} />
                  ) : (
                    <svg viewBox="0 0 24 24" fill="none" stroke="#64748b" strokeWidth="2.5" width="12" height="12" style={{ flexShrink: 0 }}>
                      <polygon points="12 2 2 7 12 12 22 7 12 2" />
                      <polyline points="2 17 12 22 22 17" />
                      <polyline points="2 12 17 22 12" />
                    </svg>
                  )}
                  <span className="option-name">{opt.label}</span>
                  {(() => {
                    if (opt.value === 'todos') return null;
                    const priv = getRolePrivilegeBadge(opt);
                    if (!priv) return null;
                    return (
                      <span style={{
                        fontSize: '0.72rem',
                        fontWeight: 700,
                        padding: '2px 8px',
                        borderRadius: '4px',
                        background: priv.bg,
                        color: priv.color,
                        border: `1px solid ${priv.border}`
                      }}>
                        {priv.label}
                      </span>
                    );
                  })()}
                </div>
                {isSelected && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="#94C11F" strokeWidth="3" width="14" height="14">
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

export default function GestionarUsuarios() {
  const { language, t } = useLanguage();
  const { showSaving, hideSaving } = useSaving();
  usePageTitle({ es: 'Gestionar Usuarios', en: 'Manage Users' }, 'Admin · IoT ULEAM');
  const [usuarios, setUsuarios] = useState([]);
  const [roles, setRoles] = useState([]);
  const [loading, setLoading] = useState(true);

  // Estados de Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const { pageNum } = useParams();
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
    const usersPath = language === 'en' ? 'users' : 'usuarios';
    if (p === 1) {
      navigate(`${langPrefix}/admin/${usersPath}`);
    } else {
      navigate(`${langPrefix}/admin/${usersPath}/page/${p}`);
    }
  };

  const getRoleDisplayName = (rName) => {
    if (!rName) return '';
    const key = `roles.${rName.toLowerCase().replace(/\s+/g, '_')}`;
    return t(key, rName);
  };

  const translatedRoles = roles.map(r => ({
    ...r,
    translatedName: getRoleDisplayName(r.name || r.nombre)
  }));
  
  // Obtener rol del usuario actualmente autenticado
  const [currentUser, setCurrentUser] = useState(null);

  // Filtros y búsquedas
  const [searchQuery, setSearchQuery] = useState('');
  const [filterRole, setFilterRole] = useState('todos');

  // Resetear página actual al filtrar o buscar
  useEffect(() => {
    setCurrentPage(1);
  }, [searchQuery, filterRole]);

  // Estado del Modal
  const [showModal, setShowModal] = useState(false);
  const [verifiedMasterPin, setVerifiedMasterPin] = useState(null);

  // Alerta de cambios pendientes al recargar o navegar
  useUnsavedChangesWarning(showModal);

  // Estados del Formulario (para crear/editar en el Modal)
  const [editandoId, setEditandoId] = useState(null);
  const [nombre, setNombre] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [roleId, setRoleId] = useState(2);
  const [showPassword, setShowPassword] = useState(false);

  const cargarSesionLocal = () => {
    const sesion = localStorage.getItem('iot_sesion_activa');
    if (sesion) {
      try {
        const parsed = JSON.parse(sesion);
        setCurrentUser(parsed);
      } catch (e) {
        console.error("Error parsing user session", e);
      }
    }
  };

  useEffect(() => {
    cargarSesionLocal();
    cargarUsuarios();
    cargarRoles();

    window.addEventListener('userProfileUpdated', cargarSesionLocal);
    return () => window.removeEventListener('userProfileUpdated', cargarSesionLocal);
  }, []);

  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        setShowModal(false);
      }
    };
    if (showModal) {
      window.addEventListener('keydown', handleKeyDown);
    }
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showModal]);

  const cargarUsuarios = () => {
    setLoading(true);
    fetchWithAuth(`${API_BASE_URL}/users`)
      .then(res => res.json())
      .then(data => {
        setUsuarios(Array.isArray(data) ? data : []);
        setLoading(false);
      })
      .catch(err => {
        console.error("Error fetching users from backend:", err);
        setLoading(false);
      });
  };

  const cargarRoles = () => {
    fetchWithAuth(`${API_BASE_URL}/roles`)
      .then(res => res.json())
      .then(data => setRoles(Array.isArray(data) ? data : []))
      .catch(err => console.error("Error fetching roles:", err));
  };

  const userRoleName = currentUser?.role?.name || currentUser?.rol || (currentUser?.role_id === 1 ? 'Superusuario' : null);
  const isSuperadmin = userRoleName === 'Superusuario' || currentUser?.role_id === 1 || currentUser?.rol === 'Superusuario';

  const abrirCrearModal = () => {
    if (!checkWritePermission()) return;
    if (!isSuperadmin) return;
    setEditandoId(null);
    setNombre('');
    setEmail('');
    setPassword('');
    // Default to standard role or first non-super role
    const defaultRole = roles.find(r => r.name !== 'Superusuario')?.id || 2;
    setRoleId(defaultRole);
    setShowPassword(false);
    setVerifiedMasterPin(null);
    setShowModal(true);
  };

  const abrirEditarModal = async (userItem) => {
    if (!checkWritePermission()) return;
    if (!isSuperadmin) return;
    const isSelf = currentUser && String(userItem.id) === String(currentUser.id);
    let pin = null;
    if (!isSelf && Number(userItem.role_id) === 1) {
      pin = await askMasterPin('editar');
      if (!pin) return;
    }
    setVerifiedMasterPin(pin);
    setEditandoId(userItem.id);
    setNombre(userItem.name);
    setEmail(userItem.email);
    setPassword(''); // dejar vacío por defecto en edición
    setRoleId(userItem.role_id || userItem.role?.id || 2);
    setShowPassword(false);
    setShowModal(true);
  };

  const askMasterPin = async (actionLabel = 'realizar esta acción') => {
    const { value: pin } = await Swal.fire({
      title: 'Clave Maestra Requerida',
      html: `
        <p style="margin: 0 0 14px 0; color: #cbd5e1; font-size: 0.95rem;">
          Ingresa la clave de 4 dígitos para ${actionLabel} un Superusuario:
        </p>
        <div id="swal-pin-boxes" style="display: flex; justify-content: center; gap: 12px; margin: 6px 0;">
          ${[0, 1, 2, 3].map((i) => `
            <input
              type="text"
              inputmode="numeric"
              maxlength="1"
              autocomplete="one-time-code"
              data-lpignore="true"
              data-pin-idx="${i}"
              style="width: 52px; height: 58px; text-align: center; font-size: 1.6rem; font-weight: 700; color: #ffffff; background: #1e293b; border: 2px solid #475569; border-radius: 10px; outline: none;"
            />
          `).join('')}
        </div>
      `,
      showCancelButton: true,
      confirmButtonText: 'Confirmar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2563eb',
      background: '#0b0f19',
      color: '#ffffff',
      didOpen: () => {
        const inputs = Array.from(document.querySelectorAll('#swal-pin-boxes input'));
        inputs.forEach((inp, idx) => {
          inp.value = '';
          inp.addEventListener('focus', () => {
            inp.style.borderColor = '#3b82f6';
          });
          inp.addEventListener('blur', () => {
            inp.style.borderColor = '#475569';
          });
          inp.addEventListener('input', (e) => {
            Swal.resetValidationMessage();
            const clean = (e.target.value || '').replace(/\D/g, '');
            e.target.value = clean.slice(-1);
            if (e.target.value && idx < inputs.length - 1) {
              inputs[idx + 1].focus();
            }
          });
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              Swal.clickConfirm();
            } else if (e.key === 'Backspace') {
              Swal.resetValidationMessage();
              if (!inp.value && idx > 0) {
                inputs[idx - 1].focus();
              }
            }
          });
          inp.addEventListener('paste', (e) => {
            e.preventDefault();
            const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 4);
            pasted.split('').forEach((ch, i) => {
              if (inputs[i]) inputs[i].value = ch;
            });
            const nextIdx = Math.min(pasted.length, inputs.length - 1);
            inputs[nextIdx]?.focus();
          });
        });
        inputs[0]?.focus();
      },
      preConfirm: async () => {
        const inputs = Array.from(document.querySelectorAll('#swal-pin-boxes input'));
        const code = inputs.map((i) => i.value.trim()).join('');
        if (!/^\d{4}$/.test(code)) {
          Swal.showValidationMessage('Debe ser una clave numérica de 4 dígitos.');
          return false;
        }
        try {
          const res = await fetchWithAuth(`${API_BASE_URL}/security/verify-master-pin`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ pin: code })
          });
          if (!res.ok) {
            const err = await res.json().catch(() => ({}));
            Swal.showValidationMessage(err.message || 'Clave maestra incorrecta.');
            return false;
          }
        } catch (_) {
          Swal.showValidationMessage('Error al verificar la clave maestra.');
          return false;
        }
        return code;
      }
    });
    return pin || null;
  };

  const handleChangeMasterPin = async () => {
    const warnSvg = `<svg viewBox="0 0 24 24" width="20" height="20" fill="#ef4444" stroke="#ffffff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13" stroke="#ffffff" stroke-width="2.2"/><line x1="12" y1="17" x2="12.01" y2="17" stroke="#ffffff" stroke-width="2.4"/></svg>`;
    const { value: resultMsg } = await Swal.fire({
      title: 'Cambiar Clave Maestra',
      html: `
        <div style="display:flex;flex-direction:column;gap:10px;text-align:left;">
          <label style="font-size:0.82rem;color:#cbd5e1;">¿Ciudad donde naciste?</label>
          <div style="position:relative;display:flex;align-items:center;">
            <input id="swal-city" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-protonpass-ignore="true" class="swal2-input" style="margin:0;width:100%;padding-right:38px;" placeholder="Ingresa tu respuesta" />
            <span id="err-city" title="Incorrecto" style="display:none;position:absolute;right:10px;cursor:help;line-height:0;">${warnSvg}</span>
          </div>
          <label style="font-size:0.82rem;color:#cbd5e1;">¿Nombre de tu primera mascota?</label>
          <div style="position:relative;display:flex;align-items:center;">
            <input id="swal-pet" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-protonpass-ignore="true" class="swal2-input" style="margin:0;width:100%;padding-right:38px;" placeholder="Ingresa tu respuesta" />
            <span id="err-pet" title="Incorrecto" style="display:none;position:absolute;right:10px;cursor:help;line-height:0;">${warnSvg}</span>
          </div>
          <label style="font-size:0.82rem;color:#cbd5e1;">¿Apodo de infancia?</label>
          <div style="position:relative;display:flex;align-items:center;">
            <input id="swal-nick" autocomplete="off" data-lpignore="true" data-1p-ignore="true" data-protonpass-ignore="true" class="swal2-input" style="margin:0;width:100%;padding-right:38px;" placeholder="Ingresa tu respuesta" />
            <span id="err-nick" title="Incorrecto" style="display:none;position:absolute;right:10px;cursor:help;line-height:0;">${warnSvg}</span>
          </div>
          <label style="font-size:0.82rem;color:#cbd5e1;">Nueva clave de 4 dígitos:</label>
          <div id="swal-change-pin-boxes" style="display:flex;justify-content:center;gap:12px;margin:4px 0;">
            ${[0, 1, 2, 3].map((i) => `
              <input
                type="text"
                inputmode="numeric"
                maxlength="1"
                autocomplete="one-time-code"
                data-lpignore="true"
                data-pin-idx="${i}"
                style="width:52px;height:58px;text-align:center;font-size:1.6rem;font-weight:700;color:#ffffff;background:#1e293b;border:2px solid #475569;border-radius:10px;outline:none;"
              />
            `).join('')}
          </div>
        </div>
      `,
      focusConfirm: false,
      showCancelButton: true,
      confirmButtonText: 'Actualizar Clave',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2563eb',
      background: '#0b0f19',
      color: '#ffffff',
      didOpen: () => {
        const fieldPairs = [
          ['swal-city', 'err-city'],
          ['swal-pet', 'err-pet'],
          ['swal-nick', 'err-nick'],
        ];
        fieldPairs.forEach(([inputId, errId]) => {
          const el = document.getElementById(inputId);
          const errEl = document.getElementById(errId);
          if (el && errEl) {
            el.addEventListener('input', () => {
              errEl.style.display = 'none';
              Swal.resetValidationMessage();
            });
          }
        });
        const inputs = Array.from(document.querySelectorAll('#swal-change-pin-boxes input'));
        inputs.forEach((inp, idx) => {
          inp.value = '';
          inp.addEventListener('focus', () => { inp.style.borderColor = '#3b82f6'; });
          inp.addEventListener('blur', () => { inp.style.borderColor = '#475569'; });
          inp.addEventListener('input', (e) => {
            Swal.resetValidationMessage();
            const clean = (e.target.value || '').replace(/\D/g, '');
            e.target.value = clean.slice(-1);
            if (e.target.value && idx < inputs.length - 1) {
              inputs[idx + 1].focus();
            }
          });
          inp.addEventListener('keydown', (e) => {
            if (e.key === 'Enter') {
              e.preventDefault();
              Swal.clickConfirm();
            } else if (e.key === 'Backspace') {
              Swal.resetValidationMessage();
              if (!inp.value && idx > 0) {
                inputs[idx - 1].focus();
              }
            }
          });
          inp.addEventListener('paste', (e) => {
            e.preventDefault();
            const pasted = (e.clipboardData?.getData('text') || '').replace(/\D/g, '').slice(0, 4);
            pasted.split('').forEach((ch, i) => { if (inputs[i]) inputs[i].value = ch; });
            inputs[Math.min(pasted.length, inputs.length - 1)]?.focus();
          });
        });
      },
      preConfirm: async () => {
        const birth_city = document.getElementById('swal-city').value.trim();
        const first_pet = document.getElementById('swal-pet').value.trim();
        const childhood_nickname = document.getElementById('swal-nick').value.trim();
        const new_pin = Array.from(document.querySelectorAll('#swal-change-pin-boxes input')).map((i) => i.value.trim()).join('');
        if (!birth_city || !first_pet || !childhood_nickname) {
          Swal.showValidationMessage('Responde las 3 preguntas de seguridad.');
          return false;
        }
        if (!/^\d{4}$/.test(new_pin)) {
          Swal.showValidationMessage('La nueva clave debe tener exactamente 4 dígitos numéricos.');
          return false;
        }
        try {
          const res = await fetchWithAuth(`${API_BASE_URL}/security/change-master-pin`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ birth_city, first_pet, childhood_nickname, new_pin })
          });
          const data = await res.json().catch(() => ({}));
          if (!res.ok) {
            if (Array.isArray(data.invalid_fields)) {
              const map = { birth_city: 'err-city', first_pet: 'err-pet', childhood_nickname: 'err-nick' };
              data.invalid_fields.forEach((f) => {
                const errEl = document.getElementById(map[f]);
                if (errEl) errEl.style.display = 'inline-flex';
              });
            }
            Swal.showValidationMessage(data.message || 'Las respuestas de seguridad no coinciden.');
            return false;
          }
          return data.message || 'Clave maestra actualizada correctamente.';
        } catch (err) {
          Swal.showValidationMessage('Error al actualizar la clave maestra.');
          return false;
        }
      }
    });

    if (resultMsg) {
      Swal.fire({ icon: 'success', title: 'Clave actualizada', text: resultMsg, background: '#0b0f19', color: '#ffffff' });
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!isSuperadmin) {
      Swal.fire({
        title: 'Acceso Denegado',
        text: 'No tienes los privilegios necesarios.',
        icon: 'error',
        background: '#0b0f19',
        color: '#ffffff',
        confirmButtonColor: '#ef4444'
      });
      return;
    }

    if (!nombre || !email || (!editandoId && !password)) {
      Swal.fire({
        title: 'Campos Incompletos',
        text: 'Por favor, completa todos los campos del formulario.',
        icon: 'warning',
        background: '#0b0f19',
        color: '#ffffff',
        confirmButtonColor: '#eab308'
      });
      return;
    }

    if (!/^[a-z0-9]+([._-][a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email.trim().toLowerCase())) {
      Swal.fire({
        title: 'Correo Inválido',
        text: 'Usa solo letras, números, puntos (.), guiones (-) o guiones bajos (_), sin espacios, tildes, ñ ni puntos seguidos o al inicio/final.',
        icon: 'warning',
        background: '#0b0f19',
        color: '#ffffff',
        confirmButtonColor: '#eab308'
      });
      return;
    }

    if ((!editandoId || password) && password.length < 6) {
      Swal.fire({
        title: 'Contraseña Inválida',
        text: 'La contraseña debe tener al menos 6 caracteres.',
        icon: 'warning',
        background: '#0b0f19',
        color: '#ffffff',
        confirmButtonColor: '#eab308'
      });
      return;
    }

    const payload = {
      name: nombre,
      email: email,
      role_id: roleId
    };

    if (password) {
      payload.password = password;
    }

    const _sesId = (() => { try { return JSON.parse(localStorage.getItem('iot_sesion_activa') || '{}')?.id; } catch (_) { return null; } })();
    const isSelfEdit = Boolean(editandoId && (currentUser?.id || _sesId) && String(editandoId) === String(currentUser?.id || _sesId));
    const targetUser = editandoId ? usuarios.find(u => String(u.id) === String(editandoId)) : null;
    const sesLocal = (() => { try { return JSON.parse(localStorage.getItem('iot_sesion_activa') || '{}'); } catch (_) { return {}; } })();
    const touchesSuperadmin = Boolean(editandoId && !isSelfEdit && targetUser && Number(targetUser.role_id) === 1);
    if (touchesSuperadmin && !isSelfEdit) {
      const pin = verifiedMasterPin || await askMasterPin(editandoId ? 'editar' : 'crear');
      if (!pin) return;
      payload.master_pin = pin;
    }

    const endpoint = editandoId 
      ? `${API_BASE_URL}/users/${editandoId}` 
      : `${API_BASE_URL}/users`;

    const method = editandoId ? 'PUT' : 'POST';

    showSaving();
    fetchWithAuth(endpoint, {
      method: method,
      headers: {
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    })
      .then(async res => {
        const data = await res.json();
        if (!res.ok) {
          if (res.status === 422 && data.errors && data.errors.email) {
            throw new Error(data.errors.email[0]);
          }
          throw new Error(data.message || 'Error al guardar los datos.');
        }
        return data;
      })
      .then((savedUser) => {
        hideSaving();
        if (editandoId && currentUser && String(editandoId) === String(currentUser.id)) {
          ['iot_sesion_activa', 'app_user'].forEach((key) => {
            try {
              const raw = localStorage.getItem(key);
              if (raw) {
                const parsed = JSON.parse(raw);
                localStorage.setItem(key, JSON.stringify({ ...parsed, ...savedUser }));
              }
            } catch (_) {}
          });
          setShowModal(false);
          Swal.fire({
            toast: true,
            position: 'top-end',
            showConfirmButton: false,
            timer: 1800,
            timerProgressBar: true,
            icon: 'success',
            title: 'Usuario actualizado',
            background: '#0b0f19',
            color: '#ffffff'
          });
          setTimeout(() => {
            setCargando(true);
            window.location.reload();
          }, 1800);
          return;
        }
        Swal.fire({
          toast: true,
          position: 'top-end',
          showConfirmButton: false,
          timer: 2500,
          timerProgressBar: true,
          icon: 'success',
          title: editandoId ? 'Usuario actualizado correctamente' : 'Nuevo usuario registrado con éxito'
        });
        setShowModal(false);
        cargarUsuarios();

        if (isSelfEdit) {
          window.dispatchEvent(new Event('userProfileUpdated'));
          const prevRoleId = Number(targetUser?.role_id || targetUser?.role?.id || sesLocal?.role_id);
          if (Number(roleId) !== prevRoleId) {
            try {
              sesLocal.role_id = Number(roleId);
              localStorage.setItem('iot_sesion_activa', JSON.stringify(sesLocal));
            } catch (_) {}
            window.location.replace(`/${language}/admin/dashboard`);
            return;
          }
        }
      })
      .catch(err => {
        hideSaving();
        Swal.fire({
          title: 'Error al Guardar',
          text: err.message,
          icon: 'error',
          background: '#0b0f19',
          color: '#ffffff',
          confirmButtonColor: '#ef4444'
        });
      });
  };

  const eliminarUsuario = async (id) => {
    if (!checkWritePermission()) return;
    if (!isSuperadmin) return;

    const isSelf = currentUser && String(currentUser.id) === String(id);
    const targetUser = usuarios.find(u => String(u.id) === String(id));
    let deleteUrl = `${API_BASE_URL}/users/${id}`;
    if (!isSelf && targetUser && Number(targetUser.role_id) === 1) {
      const pin = await askMasterPin('eliminar');
      if (!pin) return;
      deleteUrl += `?master_pin=${encodeURIComponent(pin)}`;
    }

    Swal.fire({
      title: isSelf ? '¿Quieres darte de baja del sistema?' : '¿Revocar permisos?',
      text: isSelf
        ? 'Esta acción eliminará tu cuenta permanentemente y cerrará tu sesión.'
        : 'El usuario perderá el acceso a la administración de la red IoT.',
      icon: 'warning',
      showCancelButton: true,
      background: '#0b0f19',
      color: '#ffffff',
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#475569',
      confirmButtonText: isSelf ? 'Sí, darme de baja' : 'Sí, revocar',
      cancelButtonText: 'Cancelar'
    }).then(async (result) => {
      if (result.isConfirmed) {
        fetchWithAuth(deleteUrl, {
          method: 'DELETE'
        })
          .then(async res => {
            const data = await res.json();
            if (!res.ok) throw new Error(data.message || 'Error al eliminar usuario.');
            return data;
          })
          .then(() => {
            // Si el usuario eliminado es el usuario actualmente autenticado
            if (currentUser && String(id) === String(currentUser.id)) {
              localStorage.removeItem('iot_sesion_activa');
              localStorage.removeItem('iot_token_seguro');
              localStorage.removeItem('app_user');
              Swal.fire({
                title: 'Sesión Finalizada',
                text: 'Tu usuario ha sido eliminado del sistema. Serás redirigido al inicio de sesión.',
                icon: 'warning',
                background: '#0b0f19',
                color: '#ffffff',
                confirmButtonColor: '#ef4444'
              }).then(() => {
                window.location.href = '/es/login';
              });
              return;
            }

            Swal.fire({
              toast: true,
              position: 'top-end',
              showConfirmButton: false,
              timer: 2500,
              timerProgressBar: true,
              icon: 'success',
              title: 'Usuario removido del sistema'
            });
            cargarUsuarios();
          })
          .catch(err => {
            Swal.fire({
              title: 'Error',
              text: err.message,
              icon: 'error',
              background: '#0b0f19',
              color: '#ffffff'
            });
          });
      }
    });
  };

  // Filtrado de usuarios por búsqueda y por rol
  const usuariosFiltrados = usuarios.filter(userItem => {
    const matchesSearch = (userItem.name || '').toLowerCase().includes(searchQuery.toLowerCase()) ||
                          (userItem.email || '').toLowerCase().includes(searchQuery.toLowerCase());
    
    if (filterRole === 'todos') {
      return matchesSearch;
    }

    const selectedRole = roles.find(r => String(r.id) === String(filterRole));
    const roleName = selectedRole?.name || selectedRole?.nombre || filterRole;

    const userRoleId = userItem.role_id || userItem.role?.id;
    const userRoleName = userItem.role?.name || userItem.rol;

    return matchesSearch && (
      String(userRoleId) === String(filterRole) ||
      (userRoleName && userRoleName.toLowerCase() === roleName.toLowerCase())
    );
  });

  // Paginación
  const totalPages = Math.ceil(usuariosFiltrados.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const usuariosOrdenados = [...usuariosFiltrados].sort((a, b) => {
    const aSelf = currentUser && String(a.id) === String(currentUser.id) ? -1 : 0;
    const bSelf = currentUser && String(b.id) === String(currentUser.id) ? -1 : 0;
    return aSelf - bSelf;
  });
  const paginatedUsuarios = usuariosOrdenados.slice(startIndex, startIndex + itemsPerPage);

  const isEditingAnotherSuperuser = editandoId && 
    editandoId.toString() !== currentUser?.id?.toString() && 
    (usuarios.find(u => u.id === editandoId)?.role?.name === 'Superusuario' || usuarios.find(u => u.id === editandoId)?.role_id === 1);

  return (
    <div className="gestionar-usuarios-container">
      

      {/* CONTROLES DE BÚSQUEDA, FILTRO Y AGREGAR (ARRIBA DE LA TABLA) */}
      <div className="users-controls-row">
        <div className="search-box-wrapper" style={{ flex: '1 1 auto', maxWidth: 'none' }}>
          <svg className="search-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
            <circle cx="11" cy="11" r="8" />
            <line x1="21" y1="21" x2="16.65" y2="16.65" />
          </svg>
          <input
            type="text"
            className="search-input-field"
            placeholder={t("users.search_placeholder", "Buscar por nombre o correo...")}
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        <div className="filter-and-add-actions">
          <CustomUserRoleFilterSelect
            value={filterRole}
            onChange={(val) => setFilterRole(val)}
            roles={translatedRoles}
            allRolesText={t("users.all_roles", "Todos los Roles")}
          />

          {isSuperadmin && (
            <button 
              type="button" 
              className="orange-btn-primary sen-mobile-full btn-add-user"
              onClick={abrirCrearModal}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="15" height="15">
                <line x1="12" y1="5" x2="12" y2="19" />
                <line x1="5" y1="12" x2="19" y2="12" />
              </svg>
              {t("users.add_user", "Agregar Usuario")}
            </button>
          )}
        </div>
      </div>

      {/* AVISO DE LECTURA SI NO ES SUPERADMIN */}
      {!isSuperadmin && (
        <div className="restricted-access-banner-small">
          <svg viewBox="0 0 24 24" fill="none" stroke="#f43f5e" strokeWidth="2.5" width="20" height="20" style={{ flexShrink: '0' }}>
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          <p className="restricted-notice-text">
            <strong>{language === 'en' ? 'Read-Only Mode:' : 'Modo de Solo Lectura:'}</strong> {t("users.readonly_banner", "Tu rol actual es {{role}}. No dispones de permisos de Superusuario para modificar credenciales o contraseñas.", { role: getRoleDisplayName(userRoleName) || 'Visitante' })}
          </p>
        </div>
      )}

      {/* TABLA PRINCIPAL DE USUARIOS */}
      <div className="users-list-wrapper">
        <h3 className="list-section-title">
          <svg
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            width="16"
            height="16"
            onClick={() => { if (isSuperadmin) handleChangeMasterPin(); }}
            title={isSuperadmin ? 'Cambiar clave maestra de Superusuario' : ''}
            style={{ display: 'inline-block', marginRight: '6px', cursor: isSuperadmin ? 'pointer' : 'default' }}
          >
            <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
            <path d="M7 11V7a5 5 0 0 1 10 0v4" />
          </svg>
          {t("users.network_staff_directory", "Directorio del Personal de Red")}
        </h3>
        
        {loading ? (
          <div className="users-loading-spinner">
            <span className="spinner-dot"></span>
            <span>{t("users.loading", "Cargando directorio de usuarios...")}</span>
          </div>
        ) : (
          <>
            <div className="table-responsive">
              <table className="custom-users-table">
                <thead>
                  <tr>
                    <th>{t("users.col_name", "Nombre")}</th>
                    <th>{t("users.col_email", "Correo Electrónico")}</th>
                    <th>{t("users.col_role", "Rol Asignado")}</th>
                    {isSuperadmin && <th className="text-right-align">{t("users.col_write_ops", "Operaciones de Escritura")}</th>}
                  </tr>
                </thead>
                <tbody>
                  {paginatedUsuarios.length > 0 ? (
                    paginatedUsuarios.map((userItem) => {
                      const rName = userItem.role?.name || (userItem.role_id === 1 ? 'Superusuario' : 'Técnico de Soporte');
                      const rColor = userItem.role?.color || (rName === 'Superusuario' ? '#10b981' : '#3b82f6');
                      const displayRoleName = getRoleDisplayName(rName);

                      return (
                        <tr key={userItem.id}>
                          <td>
                            <div className="user-avatar-row">
      {loading && <AdminLoader />}
                              <div
                                className="avatar-circle"
                                style={{
                                  width: '36px',
                                  height: '36px',
                                  flexShrink: 0,
                                  backgroundColor: '#4A4A49',
                                  color: '#ffffff',
                                  display: 'flex',
                                  alignItems: 'center',
                                  justifyContent: 'center',
                                  fontWeight: 800,
                                  borderRadius: 0
                                }}
                              >
                                {userItem.name.charAt(0).toUpperCase()}
                              </div>
                              <div>
                                <span className="user-fullname" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px' }}>
                                  {userItem.name}
                                  {currentUser && String(userItem.id) === String(currentUser.id) && (
                                    <span
                                      title="En línea"
                                      style={{ width: '9px', height: '9px', borderRadius: '50%', backgroundColor: '#22c55e', display: 'inline-block', flexShrink: 0 }}
                                    />
                                  )}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td>
                            <span className="user-email-text">{userItem.email}</span>
                          </td>
                          <td>
                            <span className="role-badge-indicator" style={{ 
                              display: 'inline-flex',
                              alignItems: 'center',
                              gap: '6px',
                              background: 'rgba(241, 245, 249, 0.8)', 
                              color: '#1e293b', 
                              border: `1px solid ${rColor}60`,
                              padding: '4px 10px',
                              borderRadius: '8px',
                              fontWeight: 700,
                              fontSize: '12px'
                            }}>
                              <span style={{ width: '8px', height: '8px', borderRadius: '50%', backgroundColor: rColor }}></span>
                              {displayRoleName}
                            </span>
                          </td>
                          {isSuperadmin && (
                            <td className="text-right-align">
                              <div className="table-actions">
                                <button
                                  onClick={() => abrirEditarModal(userItem)}
                                  className="table-btn-edit"
                                  title={t("admin.edit", "Editar")}
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                                    <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z" />
                                  </svg>
                                  {t("users.edit_credentials", "Editar")}
                                </button>
                                <button
                                  onClick={() => eliminarUsuario(userItem.id)}
                                  className="table-btn-delete"
                                  title={t("admin.delete", "Eliminar")}
                                >
                                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                    <polyline points="3 6 5 6 21 6" />
                                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                                  </svg>
                                  {t("users.delete_user", "Eliminar")}
                                </button>
                              </div>
                            </td>
                          )}
                        </tr>
                      );
                    })
                  ) : (
                    <tr>
                      <td colSpan={isSuperadmin ? 4 : 3} className="table-empty-message">
                        {t("users.no_users", "No se encontraron usuarios que coincidan con la búsqueda o filtro.")}
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>

            {/* CONTROLES DE PAGINACIÓN */}
            {usuariosFiltrados.length > 0 && (
              <div className="users-pagination-bar">
                <div className="pagination-info-text">
                  {language === 'en' 
                    ? `Showing ${Math.min(startIndex + 1, usuariosFiltrados.length)} to ${Math.min(startIndex + itemsPerPage, usuariosFiltrados.length)} of ${usuariosFiltrados.length} users`
                    : `Mostrando ${Math.min(startIndex + 1, usuariosFiltrados.length)} a ${Math.min(startIndex + itemsPerPage, usuariosFiltrados.length)} de ${usuariosFiltrados.length} usuarios`}
                </div>

                <div className="pagination-controls-group">
                  <CustomItemsPerPageSelect
                    value={itemsPerPage}
                    onChange={(val) => { setItemsPerPage(val); cambiarPagina(1); }}
                    options={[5, 10, 20, 50]}
                    language={language}
                  />

                  <div className="pagination-buttons-wrapper">
                    <button
                      type="button"
                      onClick={() => cambiarPagina(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className={`pagination-nav-btn prev-btn ${currentPage === 1 ? 'disabled' : ''}`}
                      title={language === 'en' ? 'Previous page' : 'Página anterior'}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <polyline points="15 18 9 12 15 6" />
                      </svg>
                      <span className="pagination-btn-label">{language === 'en' ? 'Prev' : 'Anterior'}</span>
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
                      title={language === 'en' ? 'Next page' : 'Página siguiente'}
                    >
                      <span className="pagination-btn-label">{language === 'en' ? 'Next' : 'Siguiente'}</span>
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

      {/* MODAL OVERLAY PARA REGISTRO/EDICIÓN DE USUARIO */}
      {showModal && (
        <div className="user-modal-overlay">
          <div className="user-modal-card">
            <div className="modal-top-accent-bar" />
            
            {/* Header del Modal */}
            <div className="modal-card-header">
              <h3 className="modal-title-main">
                {editandoId ? (
                  <>
                    <svg viewBox="0 0 24 24" fill="none" stroke="#FF0000" strokeWidth="2.5" width="20" height="20" style={{ display: 'inline-block', marginRight: '8px' }}>
                      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                      <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z" />
                    </svg>
                    {t("users.edit_modal_title", "Modificar Credencial de Usuario")}
                  </>
                ) : (
                  <>
                    <svg viewBox="0 0 24 24" fill="none" stroke="#FF0000" strokeWidth="2.5" width="20" height="20" style={{ display: 'inline-block', marginRight: '8px' }}>
                      <path d="M16 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2" />
                      <circle cx="9" cy="7" r="4" />
                      <line x1="19" y1="8" x2="19" y2="14" />
                      <line x1="22" y1="11" x2="16" y2="11" />
                    </svg>
                    {t("users.new_modal_title", "Registrar Nuevo Miembro de Red")}
                  </>
                )}
              </h3>
              <button 
                type="button" 
                className="modal-close-btn"
                onClick={() => setShowModal(false)}
                title={t("common.close", "Cerrar modal")}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Formulario (solo <form> nativo si edita su propio usuario, para evitar gestor de contraseñas en otros usuarios) */}
            {(() => {
              const isEditingSelf = Boolean(editandoId && currentUser && String(editandoId) === String(currentUser.id));
              const ModalFormTag = isEditingSelf ? 'form' : 'div';
              return (
            <ModalFormTag {...(isEditingSelf ? { onSubmit: handleSubmit, autoComplete: 'off' } : {})} className="modal-form-body">
              <div className="modal-fields-stack">
                
                <div className="modal-input-group">
                  <label className="modal-label">{t("users.full_name", "Nombre Completo")}</label>
                  <input
                    type="text"
                    name="new-user-fullname"
                    autoComplete="off"
                    data-lpignore="true"
                    data-1p-ignore="true"
                    data-bwignore="true"
                    data-protonpass-ignore="true"
                    value={nombre}
                    onChange={(e) => setNombre(e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, ''))}
                    placeholder={t("users.full_name_ph", "Nombre y apellido del usuario")}
                    className="modal-text-input"
                    required
                  />
                </div>

                <div className="modal-input-group">
                  <label className="modal-label" style={{ display: 'flex', alignItems: 'center', gap: '0.35rem' }}>
                    <span>{t("users.email", "Correo Institucional (Email)")}</span>
                    {email && !/^[a-z0-9]+([._-][a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email.trim().toLowerCase()) && (
                      <span
                        title="Formato de correo inválido. Usa solo letras, números, puntos (.), guiones (-) o guiones bajos (_), sin espacios, tildes, ñ ni puntos seguidos o al inicio/final."
                        style={{ display: 'inline-flex', alignItems: 'center', cursor: 'help' }}
                      >
                        <svg viewBox="0 0 24 24" fill="#ffffff" stroke="#dc2626" strokeWidth="2" width="17" height="17">
                          <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
                          <line x1="12" y1="9" x2="12" y2="14" stroke="#dc2626" strokeWidth="2.2" strokeLinecap="round" />
                          <circle cx="12" cy="17.2" r="1.1" fill="#dc2626" stroke="none" />
                        </svg>
                      </span>
                    )}
                  </label>
                  <input
                    type="text"
                    name={editandoId && currentUser && String(editandoId) === String(currentUser.id) ? "email" : "new-user-email"}
                    autoComplete={editandoId && currentUser && String(editandoId) === String(currentUser.id) ? "username" : "off"}
                    data-lpignore={editandoId && currentUser && String(editandoId) === String(currentUser.id) ? undefined : "true"}
                    data-1p-ignore={editandoId && currentUser && String(editandoId) === String(currentUser.id) ? undefined : "true"}
                    data-bwignore={editandoId && currentUser && String(editandoId) === String(currentUser.id) ? undefined : "true"}
                    data-protonpass-ignore={editandoId && currentUser && String(editandoId) === String(currentUser.id) ? undefined : "true"}
                    readOnly={!(editandoId && currentUser && String(editandoId) === String(currentUser.id))}
                    onFocus={(e) => e.target.removeAttribute('readonly')}
                    value={email}
                    onChange={(e) => setEmail(e.target.value.toLowerCase().replace(/[^a-z0-9._@-]/g, ''))}
                    placeholder={t("users.email_ph", "Correo electrónico institucional")}
                    className="modal-text-input"
                    style={{ textTransform: 'lowercase' }}
                    required
                  />
                </div>

                <div className="modal-input-group">
                  <label className="modal-label">
                    {editandoId ? t("users.password_new", "Nueva Contraseña (dejar en blanco para conservar)") : t("users.password_access", "Contraseña de Acceso")}
                  </label>
                  <div className="password-input-wrapper" style={{ position: 'relative' }}>
                    <input
                      type={isEditingSelf ? (showPassword ? 'text' : 'password') : 'text'}
                      name={isEditingSelf ? "password" : "new-user-password"}
                      autoComplete="new-password"
                      data-lpignore={isEditingSelf ? undefined : "true"}
                      data-1p-ignore={isEditingSelf ? undefined : "true"}
                      data-bwignore={isEditingSelf ? undefined : "true"}
                      data-protonpass-ignore={isEditingSelf ? undefined : "true"}
                      readOnly={!isEditingSelf}
                      onFocus={(e) => e.target.removeAttribute('readonly')}
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder={editandoId ? t("users.password_edit_ph", "Dejar vacío para conservar la actual") : t("users.password_ph", "Contraseña de acceso")}
                      className="modal-text-input"
                      style={{
                        width: '100%',
                        paddingRight: '2.5rem',
                        ...(!isEditingSelf && !showPassword ? { WebkitTextSecurity: 'disc' } : {})
                      }}
                      required={!editandoId}
                    />
                    <button
                      type="button"
                      className="password-toggle-btn"
                      onClick={() => setShowPassword(!showPassword)}
                      style={{
                        position: 'absolute',
                        right: '0.75rem',
                        top: '50%',
                        transform: 'translateY(-50%)',
                        background: 'none',
                        border: 'none',
                        color: '#64748b',
                        cursor: 'pointer',
                        padding: '0',
                        display: 'flex',
                        alignItems: 'center'
                      }}
                      title={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                    >
                      {showPassword ? (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                          <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />
                          <line x1="1" y1="1" x2="23" y2="23" />
                        </svg>
                      ) : (
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                          <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                          <circle cx="12" cy="12" r="3" />
                        </svg>
                      )}
                    </button>
                  </div>
                </div>

                {/* SELECTOR DE ROL ASIGNADO */}
                <div className="modal-input-group">
                  <label className="modal-label">{t("users.col_role", "Rol Asignado")}</label>
                  <CustomRoleSelect 
                    value={roleId}
                    onChange={(val) => setRoleId(parseInt(val, 10))}
                    options={translatedRoles}
                    disabled={isEditingAnotherSuperuser && !verifiedMasterPin}
                    placeholder={t("users.select_role_ph", "-- Seleccionar Rol --")}
                  />
                  {isEditingAnotherSuperuser && !verifiedMasterPin && (
                    <span style={{ fontSize: '0.72rem', color: '#ef4444', marginTop: '0.25rem', fontWeight: '600' }}>
                      * Operación protegida. No puedes degradar a otro Superusuario del sistema.
                    </span>
                  )}
                </div>

              </div>

              {/* Acciones */}
              <div className="modal-actions-footer">
                <button
                  type="button"
                  className="btn-modal-cancel"
                  onClick={() => setShowModal(false)}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ marginRight: '6px' }}>
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                  {t("admin.cancel", "Cancelar")}
                </button>
                <button
                  type={isEditingSelf ? "submit" : "button"}
                  onClick={isEditingSelf ? undefined : handleSubmit}
                  disabled={
                    !nombre.trim() ||
                    !/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/.test(nombre.trim()) ||
                    !email.trim() ||
                    !/^[a-z0-9]+([._-][a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email.trim().toLowerCase()) ||
                    (editandoId ? (password.length > 0 && password.length < 6) : password.length < 6) ||
                    !roleId
                  }
                  className="btn-modal-save"
                  style={{
                    opacity: (
                      !nombre.trim() ||
                      !/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/.test(nombre.trim()) ||
                      !email.trim() ||
                      !/^[a-z0-9]+([._-][a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email.trim().toLowerCase()) ||
                      (editandoId ? (password.length > 0 && password.length < 6) : password.length < 6) ||
                      !roleId
                    ) ? 0.5 : 1,
                    cursor: (
                      !nombre.trim() ||
                      !/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/.test(nombre.trim()) ||
                      !email.trim() ||
                      !/^[a-z0-9]+([._-][a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email.trim().toLowerCase()) ||
                      (editandoId ? (password.length > 0 && password.length < 6) : password.length < 6) ||
                      !roleId
                    ) ? 'not-allowed' : 'pointer'
                  }}
                >
                  {editandoId ? (
                    <>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ marginRight: '6px' }}>
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z" />
                      </svg>
                      {t("admin.save", "Actualizar")}
                    </>
                  ) : (
                    <>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14" style={{ marginRight: '6px' }}>
                        <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z" />
                        <polyline points="17 21 17 13 7 13 7 21" />
                        <polyline points="7 3 7 8 15 8" />
                      </svg>
                      {t("users.create_user", "Guardar")}
                    </>
                  )}
                </button>
              </div>
            </ModalFormTag>
              );
            })()}

          </div>
        </div>
      )}

    </div>
  );
}
