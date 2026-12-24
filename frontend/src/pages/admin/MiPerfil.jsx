import React, { useState, useEffect, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import Swal from 'sweetalert2';
import { API_BASE_URL, fetchWithAuth } from '../../config/api';
import { useLanguage } from '../../context/LanguageContext';
import { useAuth } from '../../context/AuthContext';

const getInitials = (fullName = '') => {
  const parts = fullName.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return 'U';
  if (parts.length === 1) return parts[0].charAt(0).toUpperCase();
  return (parts[0].charAt(0) + parts[1].charAt(0)).toUpperCase();
};

const resolveAvatarUrl = (avatarPath) => {
  if (!avatarPath) return null;
  if (avatarPath.startsWith('http') || avatarPath.startsWith('blob:') || avatarPath.startsWith('data:')) {
    return avatarPath;
  }
  const baseUrl = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${baseUrl}${avatarPath.startsWith('/') ? '' : '/'}${avatarPath}`;
};

const FieldWarning = ({ message }) => {
  const [hovered, setHovered] = useState(false);
  if (!message) return null;
  return (
    <span
      onMouseEnter={() => setHovered(true)}
      onMouseLeave={() => setHovered(false)}
      style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', marginLeft: '0.25rem', cursor: 'help' }}
    >
      <svg viewBox="0 0 24 24" fill="#dc2626" stroke="#dc2626" strokeWidth="1.5" width="18" height="18">
        <path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z" />
        <line x1="12" y1="9" x2="12" y2="14" stroke="#ffffff" strokeWidth="2.2" strokeLinecap="round" />
        <circle cx="12" cy="17.2" r="1" fill="#ffffff" stroke="none" />
      </svg>
      {hovered && (
        <span style={{
          position: 'absolute',
          bottom: 'calc(100% + 6px)',
          left: '0',
          background: '#1e293b',
          color: '#ffffff',
          fontSize: '0.78rem',
          fontWeight: 500,
          padding: '0.45rem 0.7rem',
          borderRadius: '8px',
          width: 'max-content',
          maxWidth: 'min(280px, 75vw)',
          whiteSpace: 'normal',
          zIndex: 50,
          boxShadow: '0 6px 16px rgba(0,0,0,0.2)',
          pointerEvents: 'none'
        }}>
          {message}
        </span>
      )}
    </span>
  );
};

const EyeIcon = ({ visible }) => (
  visible ? (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
      <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94" />
      <path d="M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19" />
      <line x1="1" y1="1" x2="23" y2="23" />
    </svg>
  ) : (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
      <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
      <circle cx="12" cy="12" r="3" />
    </svg>
  )
);

const MiPerfil = () => {
  const { language } = useLanguage();
  const { user, setUser } = useAuth();
  const navigate = useNavigate();
  const isEn = language === 'en';
  const fileInputRef = useRef(null);

  const [originalData, setOriginalData] = useState({
    name: '',
    email: '',
    roleName: '',
    securityQuestion: '',
    securityAnswer: '',
    avatar: null
  });

  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [roleName, setRoleName] = useState('');
  const [securityQuestion, setSecurityQuestion] = useState('');
  const [securityAnswer, setSecurityAnswer] = useState('');
  const [avatarUrl, setAvatarUrl] = useState(null);
  const [avatarFile, setAvatarFile] = useState(null);
  const [removeAvatar, setRemoveAvatar] = useState(false);

  const [password, setPassword] = useState('');
  const [passwordConfirmation, setPasswordConfirmation] = useState('');

  const [isEditing, setIsEditing] = useState(false);
  const [avatarHovered, setAvatarHovered] = useState(false);
  const [hoverBtn, setHoverBtn] = useState(null);
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [serverEmailError, setServerEmailError] = useState('');
  const [serverPasswordError, setServerPasswordError] = useState('');

  // Estados del modal de recorte 1:1
  const [cropModalOpen, setCropModalOpen] = useState(false);
  const [cropImageSrc, setCropImageSrc] = useState(null);
  const [cropZoom, setCropZoom] = useState(1);
  const [cropOffset, setCropOffset] = useState({ x: 0, y: 0 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartRef = useRef({ x: 0, y: 0 });
  const pinchStartDistRef = useRef(null);
  const pinchStartZoomRef = useRef(1);
  const cropImgRef = useRef(null);

  const clampOffset = (offset, zoom) => {
    const img = cropImgRef.current;
    if (!img || !img.offsetWidth || !img.offsetHeight) return offset;
    const circleSize = 220;
    const drawnW = img.offsetWidth * zoom;
    const drawnH = img.offsetHeight * zoom;
    const maxX = Math.max(0, (drawnW - circleSize) / 2);
    const maxY = Math.max(0, (drawnH - circleSize) / 2);
    return {
      x: Math.min(maxX, Math.max(-maxX, offset.x)),
      y: Math.min(maxY, Math.max(-maxY, offset.y))
    };
  };

  const applyUserData = (data) => {
    if (!data) return;
    const next = {
      name: data.name || '',
      email: data.email || '',
      roleName: data.role?.name || data.rol || '',
      securityQuestion: data.security_question || '',
      securityAnswer: data.security_answer || '',
      avatar: data.avatar || null
    };
    setOriginalData(next);
    setName(next.name);
    setEmail(next.email);
    setRoleName(next.roleName);
    setSecurityQuestion(next.securityQuestion);
    setSecurityAnswer(next.securityAnswer);
    setAvatarUrl(next.avatar);
    setAvatarFile(null);
    setRemoveAvatar(false);
  };

  useEffect(() => {
    let initialUser = user;
    if (!initialUser || !initialUser.email) {
      try {
        const stored = localStorage.getItem('iot_sesion_activa');
        if (stored && stored.trim().startsWith('{')) {
          initialUser = JSON.parse(stored);
        }
      } catch (_) { }
    }

    if (initialUser) {
      applyUserData(initialUser);
    }

    const loadProfile = async () => {
      try {
        const stored = localStorage.getItem('iot_sesion_activa');
        const parsed = stored && stored.trim().startsWith('{') ? JSON.parse(stored) : null;
        const targetId = parsed?.id || user?.id;
        if (!targetId) {
          setLoading(false);
          return;
        }
        const res = await fetchWithAuth(`${API_BASE_URL}/users/${targetId}`);
        if (res.ok) {
          const data = await res.json();
          if (data && (data.name || data.email)) {
            applyUserData(data);
          }
        }
      } catch (err) {
        console.error('Error loading profile:', err);
      } finally {
        setLoading(false);
      }
    };
    loadProfile();
  }, [user]);

  const hasUnsavedChanges = () => {
    return (
      name !== originalData.name ||
      email !== originalData.email ||
      securityQuestion !== originalData.securityQuestion ||
      securityAnswer !== originalData.securityAnswer ||
      avatarFile !== null ||
      removeAvatar ||
      password !== '' ||
      passwordConfirmation !== ''
    );
  };

  // Alerta al refrescar o cambiar URL en el navegador si hay cambios sin guardar
  useEffect(() => {
    const handleBeforeUnload = (e) => {
      if (isEditing && hasUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = '';
      }
    };
    window.addEventListener('beforeunload', handleBeforeUnload);
    return () => window.removeEventListener('beforeunload', handleBeforeUnload);
  });

  // Alerta SweetAlert2 al cambiar de interfaz (clic en enlaces del menú) si hay cambios sin guardar
  useEffect(() => {
    if (!isEditing) return;
    const handleLinkClick = async (e) => {
      const anchor = e.target.closest('a[href]');
      if (!anchor) return;
      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('http')) return;
      if (href === window.location.pathname) return;

      if (hasUnsavedChanges()) {
        e.preventDefault();
        e.stopPropagation();
        const result = await Swal.fire({
          icon: 'warning',
          title: isEn ? 'Unsaved changes' : 'Cambios sin guardar',
          text: isEn
            ? 'You have unsaved changes. Do you want to leave without saving?'
            : 'Tienes cambios sin guardar. ¿Deseas salir sin guardar?',
          showCancelButton: true,
          confirmButtonText: isEn ? 'Yes, leave' : 'Sí, salir',
          cancelButtonText: isEn ? 'Keep editing' : 'Seguir editando',
          confirmButtonColor: '#dc2626',
          cancelButtonColor: '#64748b',
          reverseButtons: true
        });
        if (result.isConfirmed) {
          setIsEditing(false);
          navigate(href);
        }
      }
    };
    document.addEventListener('click', handleLinkClick, true);
    return () => document.removeEventListener('click', handleLinkClick, true);
  }, [isEditing, name, email, securityQuestion, securityAnswer, avatarFile, removeAvatar, password, passwordConfirmation]);

  // Alerta al retroceder con el navegador si hay cambios sin guardar
  useEffect(() => {
    if (!isEditing) return;
    window.history.pushState(null, '', window.location.href);
    const handlePopState = async () => {
      if (hasUnsavedChanges()) {
        window.history.pushState(null, '', window.location.href);
        const result = await Swal.fire({
          icon: 'warning',
          title: isEn ? 'Unsaved changes' : 'Cambios sin guardar',
          text: isEn
            ? 'You have unsaved changes. Do you want to leave without saving?'
            : 'Tienes cambios sin guardar. ¿Deseas salir sin guardar?',
          showCancelButton: true,
          confirmButtonText: isEn ? 'Yes, leave' : 'Sí, salir',
          cancelButtonText: isEn ? 'Keep editing' : 'Seguir editando',
          confirmButtonColor: '#dc2626',
          cancelButtonColor: '#64748b',
          reverseButtons: true
        });
        if (result.isConfirmed) {
          setIsEditing(false);
          window.history.go(-2);
        }
      }
    };
    window.addEventListener('popstate', handlePopState);
    return () => window.removeEventListener('popstate', handlePopState);
  }, [isEditing, name, email, securityQuestion, securityAnswer, avatarFile, removeAvatar, password, passwordConfirmation]);

  const handleFileSelect = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    if (!file.type.startsWith('image/')) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Invalid file' : 'Archivo inválido',
        text: isEn ? 'Please select an image file.' : 'Por favor selecciona un archivo de imagen.'
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      setCropImageSrc(reader.result);
      setCropZoom(1);
      setCropOffset({ x: 0, y: 0 });
      setCropModalOpen(true);
    };
    reader.readAsDataURL(file);
  };

  const handleCropConfirm = () => {
    const img = cropImgRef.current;
    if (!img) return;

    const outputSize = 300;
    const circleSize = 220;
    const canvas = document.createElement('canvas');
    canvas.width = outputSize;
    canvas.height = outputSize;
    const ctx = canvas.getContext('2d');

    ctx.fillStyle = '#ffffff';
    ctx.fillRect(0, 0, outputSize, outputSize);

    // Escala base para que la imagen cubra completamente el círculo a zoom = 1
    const baseScale = Math.max(circleSize / img.naturalWidth, circleSize / img.naturalHeight);
    const totalScale = baseScale * cropZoom * (outputSize / circleSize);

    const drawW = img.naturalWidth * totalScale;
    const drawH = img.naturalHeight * totalScale;
    const drawX = (outputSize - drawW) / 2 + cropOffset.x * (outputSize / circleSize);
    const drawY = (outputSize - drawH) / 2 + cropOffset.y * (outputSize / circleSize);

    ctx.drawImage(img, drawX, drawY, drawW, drawH);

    canvas.toBlob((blob) => {
      if (!blob) return;
      const croppedFile = new File([blob], 'avatar.jpg', { type: 'image/jpeg' });
      const previewUrl = URL.createObjectURL(blob);
      setAvatarFile(croppedFile);
      setAvatarUrl(previewUrl);
      setRemoveAvatar(false);
      setCropModalOpen(false);
      setCropImageSrc(null);
    }, 'image/jpeg', 0.9);
  };

  const handleRemoveAvatar = () => {
    setAvatarFile(null);
    setAvatarUrl(null);
    setRemoveAvatar(true);
  };

  const handleCancel = async () => {
    if (hasUnsavedChanges()) {
      const result = await Swal.fire({
        icon: 'warning',
        title: isEn ? 'Unsaved changes' : 'Cambios sin guardar',
        text: isEn
          ? 'You have unsaved changes. Do you want to discard them?'
          : 'Tienes cambios sin guardar. ¿Deseas descartarlos?',
        showCancelButton: true,
        confirmButtonText: isEn ? 'Yes, discard' : 'Sí, descartar',
        cancelButtonText: isEn ? 'Keep editing' : 'Seguir editando',
        confirmButtonColor: '#dc2626',
        cancelButtonColor: '#64748b',
        reverseButtons: true
      });
      if (!result.isConfirmed) return;
    }

    setName(originalData.name);
    setEmail(originalData.email);
    setSecurityQuestion(originalData.securityQuestion);
    setSecurityAnswer(originalData.securityAnswer);
    setAvatarUrl(originalData.avatar);
    setAvatarFile(null);
    setRemoveAvatar(false);
    setPassword('');
    setPasswordConfirmation('');
    setShowPassword(false);
    setShowConfirmPassword(false);
    setIsEditing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    if (!hasUnsavedChanges()) {
      Swal.fire({
        icon: 'info',
        title: isEn ? 'No changes' : 'Sin cambios',
        text: isEn ? 'No changes were detected to save.' : 'No se han detectado cambios para guardar.'
      });
      return;
    }

    if (nameError || emailError || passwordError || confirmPasswordError) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Validation required' : 'Validaciones pendientes',
        text: isEn ? 'Please meet all field validations before saving.' : 'Por favor cumpla con las validaciones antes de guardar.'
      });
      return;
    }

    const trimmedName = name.trim();
    const trimmedEmail = email.trim().toLowerCase();

    if (!trimmedName || !trimmedEmail) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Required fields' : 'Campos requeridos',
        text: isEn ? 'Name and email are required.' : 'El nombre y el correo electrónico son obligatorios.'
      });
      return;
    }

    if (!/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/.test(trimmedName)) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Invalid name' : 'Nombre inválido',
        text: isEn ? 'Name can only contain letters and spaces.' : 'El nombre solo puede contener letras y espacios.'
      });
      return;
    }

    if (!/^[a-z0-9]+([._-][a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(trimmedEmail)) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Invalid email' : 'Correo inválido',
        text: isEn
          ? 'Use only lowercase letters, numbers, dots (.), hyphens (-) or underscores (_), without spaces, accents, ñ, or consecutive/leading/trailing dots.'
          : 'Usa solo letras, números, puntos (.), guiones (-) o guiones bajos (_), sin espacios, tildes, ñ ni puntos seguidos o al inicio/final.'
      });
      return;
    }

    if (password && password.length < 6) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Invalid password' : 'Contraseña inválida',
        text: isEn ? 'Password must be at least 6 characters.' : 'La contraseña debe tener al menos 6 caracteres.'
      });
      return;
    }

    if (password !== passwordConfirmation) {
      Swal.fire({
        icon: 'warning',
        title: isEn ? 'Passwords do not match' : 'Las contraseñas no coinciden',
        text: isEn ? 'Please verify your new password.' : 'Por favor verifica tu nueva contraseña.'
      });
      return;
    }

    setSaving(true);
    try {
      const formData = new FormData();
      formData.append('_method', 'PUT');
      formData.append('name', trimmedName);
      formData.append('email', trimmedEmail);
      formData.append('security_question', securityQuestion.trim() || '');
      formData.append('security_answer', securityAnswer.trim() || '');
      if (password) {
        formData.append('password', password);
        formData.append('password_confirmation', passwordConfirmation);
      }
      if (avatarFile) {
        formData.append('avatar', avatarFile);
      }
      if (removeAvatar) {
        formData.append('remove_avatar', '1');
      }

      const res = await fetchWithAuth(`${API_BASE_URL}/mi-perfil`, {
        method: 'POST',
        body: formData
      });

      const data = await res.json();
      if (!res.ok) {
        const emailErr = data?.errors?.email?.[0];
        if (emailErr) {
          const friendlyEmailErr = /taken|usado/i.test(emailErr)
            ? (isEn ? 'This email is already in use.' : 'Este correo ya está usado.')
            : emailErr;
          setServerEmailError(friendlyEmailErr);
        }
        if (res.status === 422 && data?.message && data.message.toLowerCase().includes('contraseña')) {
          setServerPasswordError(data.message);
        }
        const firstError = data?.errors ? Object.values(data.errors)[0]?.[0] : null;
        throw new Error(firstError || data?.message || (isEn ? 'Error updating profile' : 'Error al actualizar el perfil'));
      }

      const storedSession = localStorage.getItem('iot_sesion_activa');
      if (storedSession && storedSession.trim().startsWith('{')) {
        try {
          const parsed = JSON.parse(storedSession);
          localStorage.setItem('iot_sesion_activa', JSON.stringify({ ...parsed, ...data }));
        } catch (_) { }
      }
      if (typeof setUser === 'function') {
        setUser(prev => ({ ...(prev || user || {}), ...data }));
      }
      window.dispatchEvent(new Event('userProfileUpdated'));

      applyUserData(data);
      setPassword('');
      setPasswordConfirmation('');
      setShowPassword(false);
      setShowConfirmPassword(false);
      setIsEditing(false);

      Swal.fire({
        icon: 'success',
        title: isEn ? 'Profile updated' : 'Perfil actualizado',
        text: isEn ? 'Your changes have been saved.' : 'Tus cambios han sido guardados.',
        timer: 2000,
        showConfirmButton: false
      });
    } catch (err) {
      Swal.fire({
        icon: 'error',
        title: isEn ? 'Error' : 'Error',
        text: err.message
      });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return null;
  }

  const inputStyle = {
    width: '100%',
    padding: '0.68rem 0.9rem',
    borderRadius: '10px',
    border: '1px solid #cbd5e1',
    fontSize: '0.95rem',
    color: '#0f172a',
    background: isEditing ? '#ffffff' : '#f8fafc',
    boxSizing: 'border-box',
    outline: 'none',
    cursor: isEditing ? 'text' : 'default'
  };

  const labelStyle = {
    display: 'flex',
    alignItems: 'center',
    gap: '0.45rem',
    fontSize: '0.88rem',
    fontWeight: 600,
    color: '#1e293b',
    marginBottom: '0.45rem'
  };

  const resolvedAvatar = resolveAvatarUrl(avatarUrl);

  // Validaciones en tiempo real para el triángulo de advertencia en cada label
  const nameError = isEditing
    ? (!name.trim()
      ? (isEn ? 'Name is required.' : 'El nombre es obligatorio.')
      : (!/^[a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]+$/.test(name.trim())
        ? (isEn ? 'Name can only contain letters and spaces.' : 'El nombre solo puede contener letras y espacios.')
        : ''))
    : '';

  const emailError = isEditing
    ? (serverEmailError || (!email.trim()
      ? (isEn ? 'Email is required.' : 'El correo electrónico es obligatorio.')
      : (!/^[a-z0-9]+([._-][a-z0-9]+)*@[a-z0-9-]+(\.[a-z0-9-]+)+$/.test(email.trim().toLowerCase())
        ? (isEn
          ? 'Invalid email format. Use only lowercase letters, numbers, dots (.), hyphens (-) or underscores (_), without spaces, accents, ñ, or consecutive/leading/trailing dots.'
          : 'Formato de correo inválido. Usa solo letras, números, puntos (.), guiones (-) o guiones bajos (_), sin espacios, tildes, ñ ni puntos seguidos o al inicio/final.')
        : '')))
    : '';

  const passwordError = isEditing
    ? (serverPasswordError || (password && password.length < 6
      ? (isEn ? 'Password must be at least 6 characters.' : 'La contraseña debe tener al menos 6 caracteres.')
      : ''))
    : '';

  const confirmPasswordError = isEditing && (password || passwordConfirmation) && password !== passwordConfirmation
    ? (isEn ? 'Passwords do not match.' : 'Las contraseñas no coinciden.')
    : '';

  const isFormValid = hasUnsavedChanges() && !nameError && !emailError && !passwordError && !confirmPasswordError;

  return (
    <div style={{ width: '100%', paddingTop: '1.5rem' }}>
      <form onSubmit={handleSubmit} style={{ width: '100%' }}>
        <div style={{
          display: 'flex',
          flexWrap: 'wrap',
          gap: '2rem',
          alignItems: 'center',
          width: '100%'
        }}>
          {/* Columna izquierda: Foto / Iniciales */}
          <div style={{
            flex: '0 0 230px',
            margin: '0 auto',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '0.9rem'
          }}>
            <span style={{ textAlign: 'center', fontSize: '1.5rem', fontWeight: 700, color: '#1e293b' }}>
              {isEn ? 'Profile photo' : 'Foto de perfil'}
            </span>
            <input
              ref={fileInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              onChange={handleFileSelect}
              style={{ display: 'none' }}
            />
            <div
              onMouseEnter={() => isEditing && setAvatarHovered(true)}
              onMouseLeave={() => setAvatarHovered(false)}
              onClick={() => {
                if (!isEditing) return;
                if (resolvedAvatar) {
                  setCropImageSrc(resolvedAvatar);
                  setCropZoom(1);
                  setCropOffset({ x: 0, y: 0 });
                  setCropModalOpen(true);
                } else {
                  fileInputRef.current?.click();
                }
              }}
              style={{
                width: '210px',
                height: '210px',
                borderRadius: '50%',
                background: '#212121',
                color: '#ffffff',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                fontWeight: 700,
                fontSize: '4.2rem',
                letterSpacing: '1px',
                boxShadow: '0 8px 20px rgba(0, 0, 0, 0.22)',
                overflow: 'hidden',
                position: 'relative',
                cursor: isEditing ? 'pointer' : 'default'
              }}
            >
              {resolvedAvatar ? (
                <img
                  src={resolvedAvatar}
                  alt={name || 'Avatar'}
                  style={{ width: '100%', height: '100%', objectFit: 'cover' }}
                />
              ) : (
                getInitials(name)
              )}

              {isEditing && avatarHovered && (
                <div style={{
                  position: 'absolute',
                  inset: 0,
                  background: 'rgba(15, 23, 42, 0.65)',
                  display: 'flex',
                  flexDirection: 'column',
                  alignItems: 'center',
                  justifyContent: 'center',
                  gap: '0.35rem',
                  color: '#ffffff',
                  fontSize: '0.88rem',
                  fontWeight: 600
                }}>
                  {resolvedAvatar ? (
                    <>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
                        <path d="M12 20h9" />
                        <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
                      </svg>
                      <span>{isEn ? 'Edit' : 'Editar'}</span>
                    </>
                  ) : (
                    <>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="24" height="24">
                        <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
                        <circle cx="12" cy="13" r="4" />
                      </svg>
                      <span>{isEn ? 'Upload photo' : 'Subir foto'}</span>
                    </>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Columna derecha: Campos */}
          <div style={{ flex: '1 1 360px', display: 'flex', flexDirection: 'column', gap: '1.25rem', minWidth: 0 }}>
            <div>
              <label style={labelStyle}>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                  <path d="M20 21v-2a4 4 0 0 0-4-4H8a4 4 0 0 0-4 4v2" />
                  <circle cx="12" cy="7" r="4" />
                </svg>
                {isEn ? 'Full Name' : 'Nombre completo'}
                <FieldWarning message={nameError} />
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value.replace(/[^a-zA-ZáéíóúÁÉÍÓÚüÜñÑ\s]/g, ''))}
                disabled={!isEditing}
                required
                style={inputStyle}
              />
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                    <rect x="2" y="4" width="20" height="16" rx="2" />
                    <path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7" />
                  </svg>
                  {isEn ? 'Email Address' : 'Correo Electrónico'}
                  <FieldWarning message={emailError} />
                </label>
                <input
                  type="text"
                  inputMode="email"
                  value={email}
                  onChange={(e) => {
                    setServerEmailError('');
                    setEmail(e.target.value.toLowerCase().replace(/[^a-z0-9._@-]/g, ''));
                  }}
                  disabled={!isEditing}
                  required
                  style={{ ...inputStyle, textTransform: 'lowercase' }}
                />
              </div>

              <div>
                <label style={labelStyle}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
                  </svg>
                  {isEn ? 'Role' : 'Rol'}
                </label>
                <div style={{
                  ...inputStyle,
                  background: '#f1f5f9',
                  color: '#0b57d0',
                  fontWeight: 600,
                  borderColor: '#e2e8f0',
                  cursor: 'default'
                }}>
                  {roleName || '-'}
                </div>
              </div>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round" width="16" height="16">
                    <path d="M9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3" />
                    <line x1="12" y1="17" x2="12.01" y2="17" />
                  </svg>
                  {isEn ? 'Security Question' : 'Pregunta de seguridad'}
                </label>
                <input
                  type="text"
                  value={securityQuestion}
                  onChange={(e) => setSecurityQuestion(e.target.value.toUpperCase())}
                  disabled={!isEditing}
                  placeholder={isEn ? 'Optional' : 'Opcional'}
                  style={{ ...inputStyle, textTransform: 'uppercase' }}
                />
              </div>

              <div>
                <label style={labelStyle}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                    <path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />
                  </svg>
                  {isEn ? 'Security Answer' : 'Respuesta de seguridad'}
                </label>
                <input
                  type="text"
                  value={securityAnswer}
                  onChange={(e) => setSecurityAnswer(e.target.value.toUpperCase())}
                  disabled={!isEditing}
                  placeholder={isEn ? 'Optional' : 'Opcional'}
                  style={{ ...inputStyle, textTransform: 'uppercase' }}
                />
              </div>
            </div>

            <hr style={{ border: 'none', borderTop: '1px solid #e2e8f0', margin: '0.25rem 0' }} />

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: '1rem' }}>
              <div>
                <label style={labelStyle}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  {isEn ? 'New Password' : 'Nueva Contraseña'}
                  <FieldWarning message={passwordError} />
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => {
                      setServerPasswordError('');
                      setPassword(e.target.value);
                    }}
                    disabled={!isEditing}
                    placeholder={isEn ? 'Leave blank to keep' : 'Dejar vacío para mantener'}
                    style={{ ...inputStyle, paddingRight: '2.5rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword(prev => !prev)}
                    disabled={!isEditing}
                    style={{
                      position: 'absolute',
                      right: '0.65rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      color: '#475569',
                      cursor: isEditing ? 'pointer' : 'default',
                      display: 'flex',
                      padding: 0
                    }}
                  >
                    <EyeIcon visible={showPassword} />
                  </button>
                </div>
              </div>

              <div>
                <label style={labelStyle}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                    <rect x="3" y="11" width="18" height="11" rx="2" ry="2" />
                    <path d="M7 11V7a5 5 0 0 1 10 0v4" />
                  </svg>
                  {isEn ? 'Confirm Password' : 'Confirmar Contraseña'}
                  <FieldWarning message={confirmPasswordError} />
                </label>
                <div style={{ position: 'relative' }}>
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={passwordConfirmation}
                    onChange={(e) => setPasswordConfirmation(e.target.value)}
                    disabled={!isEditing}
                    placeholder={isEn ? 'Confirm password' : 'Confirmar contraseña'}
                    style={{ ...inputStyle, paddingRight: '2.5rem' }}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword(prev => !prev)}
                    disabled={!isEditing}
                    style={{
                      position: 'absolute',
                      right: '0.65rem',
                      top: '50%',
                      transform: 'translateY(-50%)',
                      background: 'transparent',
                      border: 'none',
                      color: '#475569',
                      cursor: isEditing ? 'pointer' : 'default',
                      display: 'flex',
                      padding: 0
                    }}
                  >
                    <EyeIcon visible={showConfirmPassword} />
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        <div style={{
          display: 'flex',
          justifyContent: 'flex-end',
          gap: '0.85rem',
          borderTop: '1px solid #e2e8f0',
          paddingTop: '1.25rem',
          marginTop: '1.25rem'
        }}>
          {!isEditing ? (
            <button
              type="button"
              onClick={() => setIsEditing(true)}
              onMouseEnter={() => setHoverBtn('edit')}
              onMouseLeave={() => setHoverBtn(null)}
              style={{
                background: hoverBtn === 'edit' ? '#16a34a' : '#ffffff',
                color: hoverBtn === 'edit' ? '#ffffff' : '#16a34a',
                border: '1.5px solid #16a34a',
                borderRadius: '999px',
                padding: '0.65rem 1.6rem',
                fontSize: '0.95rem',
                fontWeight: 600,
                cursor: 'pointer',
                display: 'inline-flex',
                alignItems: 'center',
                gap: '0.45rem',
                transition: 'all 0.2s ease'
              }}
            >
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="17" height="17">
                <path d="M12 20h9" />
                <path d="M16.5 3.5a2.121 2.121 0 0 1 3 3L7 19l-4 1 1-4L16.5 3.5z" />
              </svg>
              {isEn ? 'Edit' : 'Editar'}
            </button>
          ) : (
            <>
              <button
                type="button"
                onClick={handleCancel}
                disabled={saving}
                onMouseEnter={() => setHoverBtn('cancel')}
                onMouseLeave={() => setHoverBtn(null)}
                style={{
                  background: hoverBtn === 'cancel' ? '#dc2626' : '#fee2e2',
                  color: hoverBtn === 'cancel' ? '#ffffff' : '#b91c1c',
                  border: `1px solid ${hoverBtn === 'cancel' ? '#dc2626' : '#fecaca'}`,
                  borderRadius: '999px',
                  padding: '0.65rem 1.4rem',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  cursor: saving ? 'not-allowed' : 'pointer',
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  transition: 'all 0.2s ease'
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
                {isEn ? 'Cancel' : 'Cancelar'}
              </button>
              <button
                type="submit"
                disabled={saving}
                onMouseEnter={() => isFormValid && setHoverBtn('save')}
                onMouseLeave={() => setHoverBtn(null)}
                style={{
                  background: !isFormValid ? '#212121' : (hoverBtn === 'save' ? '#0b57d0' : '#212121'),
                  color: '#ffffff',
                  border: 'none',
                  borderRadius: '999px',
                  padding: '0.65rem 1.5rem',
                  fontSize: '0.95rem',
                  fontWeight: 600,
                  cursor: (saving || !isFormValid) ? 'not-allowed' : 'pointer',
                  opacity: (saving || !isFormValid) ? 0.55 : 1,
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '0.45rem',
                  transition: 'all 0.2s ease'
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="17" height="17">
                  <polyline points="20 6 9 17 4 12" />
                </svg>
                {saving
                  ? (isEn ? 'Saving...' : 'Guardando...')
                  : (isEn ? 'Save Changes' : 'Guardar Cambios')}
              </button>
            </>
          )}
        </div>
      </form>

      {/* Modal de recorte 1:1 (300x300) */}
      {cropModalOpen && cropImageSrc && (
        <div style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(15, 23, 42, 0.65)',
          zIndex: 9999,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          padding: '1rem'
        }}>
          <div style={{
            background: '#ffffff',
            borderRadius: '16px',
            padding: '1.5rem',
            width: '100%',
            maxWidth: '480px',
            boxShadow: '0 20px 40px rgba(0,0,0,0.28)',
            display: 'flex',
            flexDirection: 'column',
            gap: '1rem'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h3 style={{ margin: 0, fontSize: '1.2rem', fontWeight: 700, color: '#0f172a' }}>
                {isEn ? 'Adjust profile photo' : 'Ajustar foto de perfil'}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setCropModalOpen(false);
                  setCropImageSrc(null);
                }}
                aria-label="Cerrar"
                style={{
                  background: 'transparent',
                  border: 'none',
                  color: '#475569',
                  cursor: 'pointer',
                  padding: '0.25rem',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="20" height="20">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            <div
              onWheel={(e) => {
                e.preventDefault();
                const delta = e.deltaY < 0 ? 0.1 : -0.1;
                setCropZoom(prev => {
                  const nextZoom = Math.min(3, Math.max(1, +(prev + delta).toFixed(2)));
                  setCropOffset(off => clampOffset(off, nextZoom));
                  return nextZoom;
                });
              }}
              onMouseDown={(e) => {
                setIsDragging(true);
                dragStartRef.current = { x: e.clientX - cropOffset.x, y: e.clientY - cropOffset.y };
              }}
              onMouseMove={(e) => {
                if (!isDragging) return;
                setCropOffset(clampOffset({
                  x: e.clientX - dragStartRef.current.x,
                  y: e.clientY - dragStartRef.current.y
                }, cropZoom));
              }}
              onMouseUp={() => setIsDragging(false)}
              onMouseLeave={() => setIsDragging(false)}
              onTouchStart={(e) => {
                if (e.touches.length === 1) {
                  setIsDragging(true);
                  dragStartRef.current = {
                    x: e.touches[0].clientX - cropOffset.x,
                    y: e.touches[0].clientY - cropOffset.y
                  };
                } else if (e.touches.length === 2) {
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  pinchStartDistRef.current = Math.hypot(dx, dy);
                  pinchStartZoomRef.current = cropZoom;
                }
              }}
              onTouchMove={(e) => {
                if (e.touches.length === 1 && isDragging) {
                  setCropOffset(clampOffset({
                    x: e.touches[0].clientX - dragStartRef.current.x,
                    y: e.touches[0].clientY - dragStartRef.current.y
                  }, cropZoom));
                } else if (e.touches.length === 2 && pinchStartDistRef.current) {
                  const dx = e.touches[0].clientX - e.touches[1].clientX;
                  const dy = e.touches[0].clientY - e.touches[1].clientY;
                  const dist = Math.hypot(dx, dy);
                  const nextZoom = Math.min(3, Math.max(1, +(pinchStartZoomRef.current * (dist / pinchStartDistRef.current)).toFixed(2)));
                  setCropZoom(nextZoom);
                  setCropOffset(off => clampOffset(off, nextZoom));
                }
              }}
              onTouchEnd={() => {
                setIsDragging(false);
                pinchStartDistRef.current = null;
              }}
              style={{
                width: '100%',
                height: '290px',
                borderRadius: '10px',
                overflow: 'hidden',
                position: 'relative',
                cursor: isDragging ? 'grabbing' : 'grab',
                background: '#09090b',
                userSelect: 'none',
                touchAction: 'none',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center'
              }}
            >
              <img
                ref={cropImgRef}
                src={cropImageSrc}
                alt="Crop preview"
                draggable={false}
                onLoad={(e) => {
                  const el = e.currentTarget;
                  if (el.naturalWidth < el.naturalHeight) {
                    el.style.width = '220px';
                    el.style.height = 'auto';
                  } else {
                    el.style.height = '220px';
                    el.style.width = 'auto';
                  }
                }}
                style={{
                  position: 'absolute',
                  top: '50%',
                  left: '50%',
                  maxWidth: 'none',
                  maxHeight: 'none',
                  transform: `translate(calc(-50% + ${cropOffset.x}px), calc(-50% + ${cropOffset.y}px)) scale(${cropZoom})`,
                  pointerEvents: 'none'
                }}
              />
              {/* Máscara circular con cuadrícula */}
              <div style={{
                width: '220px',
                height: '220px',
                borderRadius: '50%',
                border: '2px solid rgba(255,255,255,0.9)',
                boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.55)',
                pointerEvents: 'none',
                position: 'relative'
              }} />
            </div>

            <div style={{ width: '100%', display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
              <span style={{ fontSize: '0.82rem', fontWeight: 600, color: '#475569' }}>Zoom</span>
              <input
                type="range"
                min="1"
                max="3"
                step="0.05"
                value={cropZoom}
                onChange={(e) => {
                  const nextZoom = parseFloat(e.target.value);
                  setCropZoom(nextZoom);
                  setCropOffset(off => clampOffset(off, nextZoom));
                }}
                style={{ flex: 1 }}
              />
            </div>

            <div style={{
              display: 'flex',
              justifyContent: 'space-between',
              alignItems: 'center',
              gap: '0.75rem',
              borderTop: '1px solid #e2e8f0',
              paddingTop: '1rem',
              flexWrap: 'wrap'
            }}>
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                style={{
                  background: '#ffffff',
                  color: '#0b57d0',
                  border: '1px solid #0b57d0',
                  borderRadius: '999px',
                  padding: '0.5rem 1rem',
                  fontSize: '0.88rem',
                  fontWeight: 600,
                  cursor: 'pointer'
                }}
              >
                {isEn ? 'Choose new photo' : 'Elegir nueva foto'}
              </button>

              <div style={{ display: 'flex', gap: '0.6rem' }}>
                {resolvedAvatar && (
                  <button
                    type="button"
                    onClick={() => {
                      handleRemoveAvatar();
                      setCropModalOpen(false);
                      setCropImageSrc(null);
                    }}
                    style={{
                      background: '#fee2e2',
                      color: '#b91c1c',
                      border: '1px solid #fecaca',
                      borderRadius: '999px',
                      padding: '0.5rem 1.05rem',
                      fontSize: '0.88rem',
                      fontWeight: 600,
                      cursor: 'pointer'
                    }}
                  >
                    {isEn ? 'Delete photo' : 'Eliminar foto'}
                  </button>
                )}
                <button
                  type="button"
                  onClick={handleCropConfirm}
                  style={{
                    background: '#0b57d0',
                    color: '#ffffff',
                    border: 'none',
                    borderRadius: '999px',
                    padding: '0.5rem 1.25rem',
                    fontSize: '0.88rem',
                    fontWeight: 600,
                    cursor: 'pointer'
                  }}
                >
                  ✓ {isEn ? 'Save' : 'Guardar'}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default MiPerfil;
