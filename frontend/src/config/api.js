import { getUrlLanguage } from "../utils/routeMapping";

// URL base del backend configurada a través de variables de entorno (Vite)
export const API_BASE_URL = import.meta.env.VITE_API_BASE_URL;

const pendingRequests = new Map();

/**
 * Deduplica solicitudes HTTP (GET, POST, etc.) simultáneas o cercanas para evitar ráfagas duplicadas al backend
 */
export async function fetchDeduplicated(url, options = {}) {
  const token = localStorage.getItem('iot_token_seguro');
  const mergedHeaders = {
    ...(options.headers || {}),
    ...(token && !(options.headers && options.headers.Authorization) ? { Authorization: `Bearer ${token}` } : {})
  };
  const finalOptions = { ...options, headers: mergedHeaders };

  const method = (finalOptions.method || 'GET').toUpperCase();
  const bodyKey = finalOptions.body ? (typeof finalOptions.body === 'string' ? finalOptions.body : JSON.stringify(finalOptions.body)) : '';
  const requestKey = `${method}:${url}:${bodyKey}:${token || ''}`;

  if (pendingRequests.has(requestKey)) {
    const existing = pendingRequests.get(requestKey);
    return existing.then(res => res.clone());
  }

  const fetchPromise = fetch(url, finalOptions)
    .then(res => {
      setTimeout(() => {
        pendingRequests.delete(requestKey);
      }, 500);
      return res;
    })
    .catch(err => {
      pendingRequests.delete(requestKey);
      throw err;
    });

  pendingRequests.set(requestKey, fetchPromise);
  const res = await fetchPromise.then(r => r.clone());

  if (res.status === 401 && token && !window.__iotSessionExpiredHandled) {
    window.__iotSessionExpiredHandled = true;
    const currentLang = getUrlLanguage();
    localStorage.removeItem('iot_token_seguro');
    localStorage.removeItem('iot_sesion_activa');
    localStorage.removeItem('app_user');
    const isEn = currentLang === 'en';
    const Swal = (await import('sweetalert2')).default;
    await Swal.fire({
      icon: 'warning',
      title: isEn ? 'Session closed' : 'Sesión cerrada',
      text: isEn
        ? 'Your credentials were updated. Your session has been closed.'
        : 'Tus credenciales fueron modificadas. Tu sesión se ha cerrado.',
      confirmButtonText: isEn ? 'Go to Login' : 'Ir al Login',
      confirmButtonColor: '#2563eb',
      allowOutsideClick: false
    });
    window.location.href = `/${currentLang}/login`;
  }

  return res;
}

/**
 * Añade automáticamente el parámetro ?lang=es|en a cualquier URL de API
 */
export function appendLangToUrl(url) {
  const currentLang = getUrlLanguage();
  if (!url) return url;

  const separator = url.includes('?') ? '&' : '?';
  if (!url.includes('lang=')) {
    return `${url}${separator}lang=${currentLang}`;
  }
  return url;
}

/**
 * Función auxiliar para realizar peticiones HTTP autenticadas adjuntando el Token Bearer Sanctum y el idioma activo de la URL
 */
export async function fetchWithAuth(url, options = {}) {
  const token = localStorage.getItem('iot_token_seguro');
  const currentLang = getUrlLanguage();
  const urlWithLang = appendLangToUrl(url);

  const headers = {
    'Accept': 'application/json',
    'Accept-Language': currentLang,
    ...(options.headers || {}),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  const res = await fetchDeduplicated(urlWithLang, {
    ...options,
    headers,
  });

  if (res.status === 401 && token && !window.__iotSessionExpiredHandled) {
    window.__iotSessionExpiredHandled = true;
    localStorage.removeItem('iot_token_seguro');
    localStorage.removeItem('iot_sesion_activa');
    localStorage.removeItem('app_user');
    const isEn = currentLang === 'en';
    const Swal = (await import('sweetalert2')).default;
    await Swal.fire({
      icon: 'warning',
      title: isEn ? 'Session closed' : 'Sesión cerrada',
      text: isEn
        ? 'Your credentials were updated. Your session has been closed.'
        : 'Tus credenciales fueron modificadas. Tu sesión se ha cerrado.',
      confirmButtonText: isEn ? 'Go to Login' : 'Ir al Login',
      confirmButtonColor: '#2563eb',
      allowOutsideClick: false
    });
    window.location.href = `/${currentLang}/login`;
  }

  return res;
}
