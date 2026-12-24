import Echo from 'laravel-echo';
import Pusher from 'pusher-js';

if (typeof window !== 'undefined') {
  window.Pusher = Pusher;
}

/* ==========================================================================
 * 🚀 CONFIGURACIÓN ACTIVA: MÁQUINA LOCAL / RED LOCAL (IP: 192.168.101.7)
 * ==========================================================================
 * Funciona en tu PC y en los teléfonos de los estudiantes en la misma red Wi-Fi.
 * Puerto Reverb: 8080
 * Protocolo: ws:// (HTTP)
 */
export const echo = new Echo({
  broadcaster: 'reverb',
  key: import.meta.env.VITE_REVERB_APP_KEY || 'rc7n4lowtj8tna8o0eug',
  wsHost: import.meta.env.VITE_REVERB_HOST || ((typeof window !== 'undefined' && window.location.hostname) 
    ? window.location.hostname 
    : '192.168.101.16'),
  wsPort: Number(import.meta.env.VITE_REVERB_PORT) || 8080,
  wssPort: Number(import.meta.env.VITE_REVERB_PORT) || 8080,
  forceTLS: false,
  enabledTransports: ['ws', 'wss'],
});

/* ==========================================================================
 * 🌐 CONFIGURACIÓN PARA EL SERVIDOR DEBIAN EN PRODUCCIÓN (NGINX + HTTPS)
 * ==========================================================================
 * Cuando vayas a subir a Debian (iot.uleam.edu.ec) con SSL/HTTPS:
 * Comenta el bloque export const echo de arriba y descomenta este:
 *
 * export const echo = new Echo({
 *   broadcaster: 'reverb',
 *   key: import.meta.env.VITE_REVERB_APP_KEY || 'rc7n4lowtj8tna8o0eug',
 *   wsHost: (typeof window !== 'undefined' && window.location.hostname) 
 *     ? window.location.hostname 
 *     : 'iot.uleam.edu.ec',
 *   wsPort: 443,                // Pasa por NGINX seguro
 *   wssPort: 443,               // Pasa por NGINX seguro
 *   forceTLS: true,             // Obligatorio para HTTPS (WSS)
 *   enabledTransports: ['ws', 'wss'],
 * });
 * ========================================================================== */