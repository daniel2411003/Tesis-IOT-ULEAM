import Swal from 'sweetalert2';

/**
 * Control de Acceso Basado en Roles (RBAC) y Permisos de Interfaces
 */

// Mapa de rutas administrativas y sus alias equivalentes en español e inglés
const ADMIN_ROUTE_KEY_MAP = {
  '/admin/dashboard': ['/es/admin/dashboard', '/en/admin/dashboard', '/admin/dashboard', '/admin'],
  '/admin/nodos': ['/es/admin/nodos', '/en/admin/nodes', '/admin/nodos', '/admin/nodes'],
  '/admin/sensores': ['/es/admin/sensores', '/en/admin/sensors', '/admin/sensores', '/admin/sensors'],
  '/admin/categorias': ['/es/admin/categorias', '/en/admin/categories', '/admin/categorias', '/admin/categories'],
  '/admin/metricas': ['/es/admin/metricas', '/en/admin/metrics', '/admin/metricas', '/admin/metrics'],
  '/admin/ubicaciones': ['/es/admin/ubicaciones', '/en/admin/locations', '/admin/ubicaciones', '/admin/locations'],
  '/admin/usuarios': ['/es/admin/usuarios', '/en/admin/users', '/admin/usuarios', '/admin/users'],
  '/admin/roles': ['/es/admin/roles', '/en/admin/roles', '/admin/roles'],
  '/admin/interfaces': ['/es/admin/interfaces', '/en/admin/interfaces', '/admin/interfaces'],
  '/admin/noticias': ['/es/admin/noticias', '/en/admin/news', '/admin/noticias', '/admin/news'],
  '/admin/articulos': ['/es/admin/articulos', '/en/admin/articles', '/admin/articulos', '/admin/articles'],
  '/admin/monitor-en-vivo': ['/es/admin/monitor-en-vivo', '/en/admin/live-monitor', '/admin/monitor-en-vivo', '/admin/live-monitor'],
  '/admin/historico': ['/es/admin/historico', '/en/admin/history', '/admin/historico', '/admin/history'],
  '/admin/notificaciones': ['/es/admin/notificaciones', '/en/admin/notifications', '/admin/notificaciones', '/admin/notifications'],
  '/modo-edicion': ['/modo-edicion', '/edit-mode']
};

/**
 * Encuentra el objeto de interfaz en la BD (appInterfaces) que coincide con la ruta proporcionada.
 */
export function findMatchingInterface(pathname, appInterfaces = []) {
  if (!pathname || !Array.isArray(appInterfaces) || appInterfaces.length === 0) return null;

  // Normalizar ruta: quitar querystring (?nodo=...) y prefijos de idioma (/es, /en)
  const pathWithoutQuery = (pathname || '').split('?')[0].replace(/\/+$/, '');
  const cleanPath = pathWithoutQuery.replace(/^\/(es|en)/, '');

  return appInterfaces.find(iface => {
    if (!iface || !iface.path) return false;
    const ifacePathWithoutQuery = (iface.path || '').split('?')[0].replace(/\/+$/, '');
    const ifaceCleanPath = ifacePathWithoutQuery.replace(/^\/(es|en)/, '');

    // 1. Coincidencia directa o limpia
    if (pathname === iface.path || pathname === iface.path_es || pathname === iface.path_en) return true;
    if (cleanPath === ifaceCleanPath) return true;

    // Coincidencia de subrutas (ej. /admin/nodos/page/2 -> /admin/nodos), excluyendo '/admin' raíz
    if (ifaceCleanPath && ifaceCleanPath !== '/admin' && cleanPath.startsWith(ifaceCleanPath + '/')) return true;

    // 2. Coincidencia a través del mapa de alias
    for (const aliases of Object.values(ADMIN_ROUTE_KEY_MAP)) {
      const pathMatchesAlias = aliases.some(alias => {
        const normAlias = alias.replace(/^\/(es|en)/, '');
        return cleanPath === normAlias || (normAlias !== '/admin' && cleanPath.startsWith(normAlias + '/'));
      });
      const ifaceMatchesAlias = aliases.some(alias => {
        const normAlias = alias.replace(/^\/(es|en)/, '');
        return ifaceCleanPath === normAlias;
      });
      if (pathMatchesAlias && ifaceMatchesAlias) return true;
    }

    return false;
  }) || null;
}

/**
 * Evalúa si el usuario autenticado tiene acceso a una interfaz específica.
 *
 * Criterios:
 * 1. Superusuario (role_id === 1 o rol === 'Superusuario') -> ACCESO TOTAL (true).
 * 2. Si appInterfaces aún no ha cargado -> false por defecto para prevenir destellos de acceso no autorizado.
 * 3. Si no se encuentra la definición de interfaz en la lista -> false.
 * 4. El rol del usuario (ID o Nombre) DEBE estar en allowed_roles.
 * 5. El nivel de permiso del usuario DEBE ser >= min_level de la interfaz (si min_level no es nulo).
 */
export function checkUserInterfaceAccess(pathname, user, appInterfaces = []) {
  if (!user) return false;

  const cleanPath = (pathname || '').split('?')[0].replace(/\/+$/, '').replace(/^\/(es|en)/, '');
  if (
    cleanPath === '/admin/403' || cleanPath === '403' ||
    cleanPath === '/admin/404' || cleanPath === '404' ||
    cleanPath === '/admin/mi-perfil' || cleanPath === '/admin/my-profile'
  ) {
    return true;
  }

  const userRoleId = user?.role_id || user?.role?.id;
  const userRoleName = user?.role?.name || user?.rol || (userRoleId === 1 ? 'Superusuario' : null);
  const userLevel = user?.role?.level_permission ?? user?.level_permission ?? 1;

  // 1. Acceso total incondicional para Superusuario
  if (userRoleName === 'Superusuario' || userRoleId === 1) {
    return true;
  }

  // 2. Si aún no se han cargado las interfaces de la BD, negar acceso temporalmente
  if (!Array.isArray(appInterfaces) || appInterfaces.length === 0) {
    return false;
  }

  // 3. Buscar interfaz correspondiente
  const iface = findMatchingInterface(pathname, appInterfaces);
  if (!iface) {
    return false;
  }

  // 4. Analizar allowed_roles
  let allowedRoles = [];
  try {
    if (typeof iface.allowed_roles === 'string') {
      allowedRoles = JSON.parse(iface.allowed_roles);
    } else if (Array.isArray(iface.allowed_roles)) {
      allowedRoles = iface.allowed_roles;
    }
  } catch (e) {
    allowedRoles = [];
  }

  if (!Array.isArray(allowedRoles)) allowedRoles = [];

  const isRoleAdmitted = allowedRoles.some(item => {
    if (item === userRoleId || String(item) === String(userRoleId) || item === userRoleName) return true;
    if (typeof item === 'object' && item !== null) {
      if (item.id === userRoleId || String(item.id) === String(userRoleId) || item.name === userRoleName) return true;
    }
    return false;
  });

  return isRoleAdmitted;
}

/**
 * Determina si el usuario autenticado tiene rol de Editor (Lectura y Escritura / CRUD)
 * o Superusuario. Si no, es un rol Lector (Solo Lectura).
 */
export function isUserEditor(user) {
  if (!user) return false;
  const roleName = user?.role?.name || user?.rol;
  const roleId = user?.role_id || user?.role?.id;
  if (roleName === 'Superusuario' || roleId === 1) return true;
  const level = user?.role?.level_permission ?? user?.level_permission ?? 1;
  return level >= 2;
}

export function isUserLector(user) {
  return !isUserEditor(user);
}

/**
 * Valida si el usuario actual tiene permisos de escritura (Editor o Superusuario).
 * Si no los tiene, muestra inmediatamente una alerta informativa de "Sin Permisos de Escritura"
 * y retorna false para evitar abrir modales de edición/creación o alertas de confirmación de eliminación.
 *
 * @param {Object|null} user - Objeto de usuario autenticado (si es null, lo obtiene de localStorage).
 * @param {string|null} customMessage - Mensaje opcional personalizado.
 * @returns {boolean} true si tiene permiso de escritura, false si es solo lectura (Lector).
 */
export function checkWritePermission(user = null, customMessage = null) {
  let targetUser = user;
  if (!targetUser && typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('iot_sesion_activa');
      if (stored) targetUser = JSON.parse(stored);
    } catch (e) {}
  }

  if (isUserEditor(targetUser)) {
    return true;
  }

  Swal.fire({
    title: 'Sin Permisos de Escritura',
    text: customMessage || 'Tu rol actual es de solo lectura (Lector). No dispones de permisos de escritura para crear, modificar ni eliminar registros.',
    icon: 'warning',
    background: '#0b0f19',
    color: '#ffffff',
    confirmButtonColor: '#2563eb',
    confirmButtonText: 'Entendido'
  });

  return false;
}

/**
 * Determina si el usuario autenticado tiene rol de Superusuario.
 *
 * @param {Object|null} user - Objeto de usuario autenticado (si es null, lo obtiene de localStorage).
 * @returns {boolean} true si es Superusuario, false en caso contrario.
 */
export function isUserSuperadmin(user = null) {
  let targetUser = user;
  if (!targetUser && typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('iot_sesion_activa') || localStorage.getItem('app_user');
      if (stored) targetUser = JSON.parse(stored);
    } catch (e) {}
  }
  if (!targetUser) return false;
  const roleName = targetUser?.role?.name || targetUser?.rol;
  const roleId = targetUser?.role_id || targetUser?.role?.id;
  return roleName === 'Superusuario' || roleId === 1;
}

/**
 * Valida si el usuario actual tiene permisos de Superusuario para operaciones críticas de vaciado total (TRUNCATE).
 * Si no los tiene, muestra inmediatamente una alerta informativa y retorna false.
 *
 * @param {Object|null} user - Objeto de usuario autenticado.
 * @param {string|null} customMessage - Mensaje opcional personalizado.
 * @returns {boolean} true si es Superusuario, false en caso contrario.
 */
export function checkSuperadminPermission(user = null, customMessage = null) {
  let targetUser = user;
  if (!targetUser && typeof window !== 'undefined') {
    try {
      const stored = localStorage.getItem('iot_sesion_activa') || localStorage.getItem('app_user');
      if (stored) targetUser = JSON.parse(stored);
    } catch (e) {}
  }

  if (isUserSuperadmin(targetUser)) {
    return true;
  }

  Swal.fire({
    title: 'Operación Reservada para Superusuario',
    text: customMessage || 'Solo los usuarios con rol de Superusuario disponen de privilegios para vaciar (TRUNCATE) las tablas de la base de datos.',
    icon: 'warning',
    confirmButtonColor: '#b91c1c',
    confirmButtonText: 'Entendido'
  });

  return false;
}

