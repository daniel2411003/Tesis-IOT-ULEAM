import { API_BASE_URL } from '../config/api';
import React, { useState } from 'react';
import { useNavigate, Navigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { usePageTitle } from '../hooks/usePageTitle';
import Swal from 'sweetalert2';
import LogoImg from '../assets/LOGO.png';
import IotLogoImg from '../assets/ULEAM-FONDO.jpg';
import IotBrandLogo from '../assets/IOT-LOGO.png';
import '../styles/Login.css';

const ArrowLeftIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16" style={{ marginRight: "6px", display: "inline-block", verticalAlign: "middle" }}>
    <line x1="19" y1="12" x2="5" y2="12"></line>
    <polyline points="12 19 5 12 12 5"></polyline>
  </svg>
);

const EyeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path>
    <circle cx="12" cy="12" r="3"></circle>
  </svg>
);

const EyeOffIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18">
    <path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24"></path>
    <line x1="1" y1="1" x2="23" y2="23"></line>
  </svg>
);

export default function Login() {
  const { login, isLoggedIn } = useAuth();
  const { language, t } = useLanguage();
  usePageTitle(language === 'en' ? 'Login' : 'Iniciar Sesión');
  const session = localStorage.getItem('iot_sesion_activa') || localStorage.getItem('iot_token_seguro');

  if (session || isLoggedIn) {
    return <Navigate to={`/${language}/admin/dashboard`} replace />;
  }

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const navigate = useNavigate();

  const handleBackToHome = (e) => {
    e.preventDefault();
    setEmail('');
    setPassword('');
    setTimeout(() => {
      navigate(`/${language}`);
    }, 50);
  };

  const iniciarRecuperacionContrasena = async (initialEmail = '') => {
    const emailPrompt = await Swal.fire({
      title: 'Recuperar Contraseña',
      text: 'Ingresa tu correo electrónico para verificar tu cuenta:',
      input: 'email',
      inputValue: initialEmail,
      inputPlaceholder: 'correo@ejemplo.com',
      background: '#0b0f19',
      color: '#ffffff',
      showCancelButton: true,
      confirmButtonText: 'Continuar',
      cancelButtonText: 'Cancelar',
      confirmButtonColor: '#2563eb',
      cancelButtonColor: '#64748b',
      inputValidator: (value) => {
        if (!value || !value.trim()) {
          return 'Por favor ingresa tu correo electrónico.';
        }
      }
    });

    if (!emailPrompt.isConfirmed) return;
    const targetEmail = emailPrompt.value.trim().toLowerCase();

    try {
      const resQ = await fetch(`${API_BASE_URL}/recuperar/pregunta`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({ email: targetEmail })
      });
      const dataQ = await resQ.json();

      if (!resQ.ok) {
        Swal.fire({
          title: 'Correo no encontrado',
          text: dataQ.message || 'No existe una cuenta registrada con ese correo.',
          icon: 'error',
          background: '#0b0f19',
          color: '#ffffff',
          confirmButtonColor: '#d0182b'
        });
        return;
      }

      if (!dataQ.has_question) {
        Swal.fire({
          title: 'Método no disponible',
          text: 'Usted no cuenta con el método para recuperar contraseña.',
          icon: 'warning',
          background: '#0b0f19',
          color: '#ffffff',
          confirmButtonColor: '#eab308'
        });
        return;
      }

      const answerPrompt = await Swal.fire({
        title: 'Pregunta de Seguridad',
        html: `<p style="color:#cbd5e1;margin-bottom:10px;">${dataQ.security_question}</p>`,
        input: 'text',
        inputPlaceholder: 'Escribe tu respuesta',
        background: '#0b0f19',
        color: '#ffffff',
        showCancelButton: true,
        confirmButtonText: 'Verificar',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#2563eb',
        cancelButtonColor: '#64748b',
        showLoaderOnConfirm: true,
        didOpen: () => {
          const input = Swal.getInput();
          if (input) {
            input.setAttribute('autocomplete', 'off');
            input.setAttribute('data-lpignore', 'true');
            input.style.textTransform = 'uppercase';
            input.addEventListener('input', () => {
              input.value = input.value.toUpperCase();
              Swal.resetValidationMessage();
            });
          }
        },
        preConfirm: async (value) => {
          const answer = (value || '').trim().toUpperCase();
          if (!answer) {
            Swal.showValidationMessage('Por favor ingresa tu respuesta de seguridad.');
            return false;
          }
          try {
            const resV = await fetch(`${API_BASE_URL}/recuperar/verificar`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
              body: JSON.stringify({ email: targetEmail, security_answer: answer })
            });
            const dataV = await resV.json();
            if (!resV.ok || !dataV.valid) {
              Swal.showValidationMessage(dataV.message || 'Respuesta incorrecta.');
              return false;
            }
            return answer;
          } catch (_) {
            Swal.showValidationMessage('Error de conexión con el servidor.');
            return false;
          }
        }
      });

      if (!answerPrompt.isConfirmed || !answerPrompt.value) return;
      const answer = answerPrompt.value;

      const passPrompt = await Swal.fire({
        title: 'Nueva Contraseña',
        html: `
          <input id="swal-new-pass" type="password" autocomplete="new-password" data-lpignore="true" class="swal2-input" placeholder="Nueva contraseña (mín. 6 caracteres)" style="color:#fff;">
          <input id="swal-confirm-pass" type="password" autocomplete="new-password" data-lpignore="true" class="swal2-input" placeholder="Confirmar nueva contraseña" style="color:#fff;">
          <p id="swal-pass-hint" style="color:#f87171;font-size:0.82rem;margin-top:8px;">Mínimo 6 caracteres y ambas contraseñas deben coincidir.</p>
        `,
        background: '#0b0f19',
        color: '#ffffff',
        showCancelButton: true,
        confirmButtonText: 'Guardar Contraseña',
        cancelButtonText: 'Cancelar',
        confirmButtonColor: '#16a34a',
        cancelButtonColor: '#64748b',
        didOpen: () => {
          const confirmBtn = Swal.getConfirmButton();
          const p1 = document.getElementById('swal-new-pass');
          const p2 = document.getElementById('swal-confirm-pass');
          const hint = document.getElementById('swal-pass-hint');
          confirmBtn.disabled = true;

          const validate = () => {
            const valid = p1.value.length >= 6 && p1.value === p2.value;
            confirmBtn.disabled = !valid;
            hint.style.display = valid ? 'none' : 'block';
          };

          p1.addEventListener('input', validate);
          p2.addEventListener('input', validate);
        },
        preConfirm: () => {
          const p1 = document.getElementById('swal-new-pass').value;
          const p2 = document.getElementById('swal-confirm-pass').value;
          if (p1.length < 6 || p1 !== p2) {
            return false;
          }
          return { password: p1, password_confirmation: p2 };
        }
      });

      if (!passPrompt.isConfirmed || !passPrompt.value) return;

      const resR = await fetch(`${API_BASE_URL}/recuperar/restablecer`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Accept': 'application/json' },
        body: JSON.stringify({
          email: targetEmail,
          security_answer: answer,
          password: passPrompt.value.password,
          password_confirmation: passPrompt.value.password_confirmation
        })
      });
      const dataR = await resR.json();

      if (!resR.ok) {
        Swal.fire({
          title: 'Error',
          text: dataR.message || 'No se pudo actualizar la contraseña.',
          icon: 'error',
          background: '#0b0f19',
          color: '#ffffff',
          confirmButtonColor: '#d0182b'
        });
        return;
      }

      Swal.fire({
        title: 'Contraseña Actualizada',
        text: 'Tu contraseña ha sido cambiada. Ahora puedes iniciar sesión con tu nueva clave.',
        icon: 'success',
        background: '#0b0f19',
        color: '#ffffff',
        confirmButtonColor: '#16a34a'
      });
    } catch (err) {
      Swal.fire({
        title: 'Error de Conexión',
        text: 'No se pudo establecer conexión con el servidor.',
        icon: 'error',
        background: '#0b0f19',
        color: '#ffffff',
        confirmButtonColor: '#d0182b'
      });
    }
  };

  const handleLogin = async (e) => {
    e.preventDefault();
    setLoading(true);

    if (!email || !password) {
      Swal.fire({
        title: t("common.warning", "Atención"),
        text: t("login.fill_fields", "Por favor, completa todos los campos."),
        icon: 'warning',
        background: '#0b0f19',
        color: '#ffffff',
        confirmButtonColor: '#d0182b'
      });
      setLoading(false);
      return;
    }

    try {
      const response = await fetch(`${API_BASE_URL}/login?lang=${language}`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Accept': 'application/json',
          'Accept-Language': language
        },
        body: JSON.stringify({ email, password }),
      });

      const data = await response.json();

      if (response.ok && data.success) {
        localStorage.setItem('iot_token_seguro', data.access_token);
        localStorage.setItem('iot_sesion_activa', JSON.stringify(data.user));

        Swal.fire({
          title: t("login.access_granted", "¡Acceso Concedido!"),
          text: `${t("login.welcome", "Bienvenido al Panel")}, ${data.user.name}`,
          icon: 'success',
          background: '#0b0f19',
          color: '#ffffff',
          confirmButtonColor: '#d0182b',
          timer: 1600,
          timerProgressBar: true,
          showConfirmButton: false
        }).then(() => {
          if (login) {
            login(email, password);
          }
          navigate(`/${language}/admin/dashboard`);
          window.location.reload();
        });
      } else {
        const result = await Swal.fire({
          title: t("login.error_title", "Error de Acceso"),
          text: data.message || t("login.invalid_credentials", "Credenciales inválidas."),
          icon: 'error',
          background: '#0b0f19',
          color: '#ffffff',
          confirmButtonText: 'Intentar nuevamente',
          confirmButtonColor: '#d0182b',
          showDenyButton: true,
          denyButtonText: 'Recuperar contraseña',
          denyButtonColor: '#2563eb'
        });

        if (result.isDenied) {
          await iniciarRecuperacionContrasena(email);
        }
      }
    } catch (error) {
      console.error('Error de conexión con la API:', error);
      Swal.fire({
        title: t("common.error", "Error de Conexión"),
        text: t("contact.error_message", "No se pudo establecer conexión con el servidor."),
        icon: 'error',
        background: '#0b0f19',
        color: '#ffffff',
        confirmButtonColor: '#d0182b'
      });
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="login-page-container">
      <div className="login-image-column" style={{ backgroundImage: `url(${IotLogoImg})` }}>
        <div className="login-image-overlay"></div>
        <div className="login-brand-info">
          <img src={IotBrandLogo} alt="IoT Logo" className="login-brand-logo-img" />
          <div className="login-brand-text-wrapper">
            <h1 className="login-brand-title">INTERNET OF THINGS</h1>
            <div className="login-brand-footer">
              <span className="login-brand-sub">ULEAM</span>
            </div>
          </div>
        </div>
      </div>

      <div className="login-form-column">
        <div className="login-form-wrapper">
          <button type="button" onClick={handleBackToHome} className="login-back-btn">
            <ArrowLeftIcon /> {t("login.back_to_portal", "Volver al Portal Público")}
          </button>

          <div className="login-form-header">
            <h2 className="login-form-title">{t("login.title", "INICIAR SESIÓN")}</h2>
            <div className="login-logo-wrapper">
              <img src={LogoImg} alt="Universidad Logo" className="login-assets-logo" />
            </div>
          </div>

          <form onSubmit={handleLogin} className="login-actual-form">
            <div className="login-input-group">
              <input
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder={t("login.email", "Correo Electrónico")}
                required
                disabled={loading}
              />
            </div>

            <div className="login-input-group">
              <div className="password-input-wrapper" style={{ position: "relative" }}>
                <input
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder={t("login.password", "Contraseña")}
                  required
                  disabled={loading}
                  style={{ width: "100%", paddingRight: "3rem" }}
                />
                <button
                  type="button"
                  onClick={() => setShowPassword(!showPassword)}
                  className="password-toggle-btn"
                  aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"}
                >
                  {showPassword ? <EyeOffIcon /> : <EyeIcon />}
                </button>
              </div>
            </div>

            <button type="submit" className="login-submit-action-btn" disabled={loading}>
              {loading ? t("login.authenticating", "Autenticando...") : t("login.submit", "Ingresar")}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}