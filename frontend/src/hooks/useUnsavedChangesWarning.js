import { useEffect } from 'react';
import Swal from 'sweetalert2';
import { useLanguage } from '../context/LanguageContext';
import { useSaving } from '../context/SavingContext';

/**
 * Hook personalizado para prevenir la pérdida accidental de datos al recargar la página (F5/Ctrl+R),
 * usar el botón de atrás del navegador o hacer clic en enlaces de navegación interna
 * cuando se está creando, editando o guardando un registro en las interfaces de administración.
 *
 * @param {boolean} isEditing - Indica si el formulario/modal de edición o creación está activo
 * @param {boolean} hasChanges - Opcional. Indica si hay cambios específicos (por defecto true si está activo)
 */
export function useUnsavedChangesWarning(isEditing, hasChanges = true) {
  const { language } = useLanguage();
  const { isSaving } = useSaving();
  const isEn = language === 'en';

  const shouldWarn = Boolean(isEditing || isSaving);

  useEffect(() => {
    if (!shouldWarn) return;

    const handleBeforeUnload = () => {};

    // 2. Interceptar teclado para F5, Ctrl+R y Cmd+R para mostrar alerta elegante SweetAlert2
    const handleKeyDown = (e) => {
      const isReloadKey = e.key === 'F5' || ((e.ctrlKey || e.metaKey) && (e.key === 'r' || e.key === 'R'));
      if (!isReloadKey) return;

      e.preventDefault();
      e.stopPropagation();

      Swal.fire({
        title: isEn ? "Are you sure you want to reload?" : "¿Seguro que quieres recargar?",
        text: isSaving
          ? (isEn ? "Data is currently being saved to the server. If you reload now, the operation may be interrupted." : "Se está guardando la información en el servidor. Si recargas ahora, la operación podría quedar incompleta.")
          : (isEn ? "You are creating or editing. If you reload now, any unsaved changes will be lost." : "Actualmente estás creando o editando un registro. Si recargas la página ahora, se perderán todos los datos ingresados."),
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#ef4444",
        cancelButtonColor: "#475569",
        confirmButtonText: isEn ? "Yes, reload" : "Sí, recargar",
        cancelButtonText: isEn ? "Continue editing" : "Continuar editando",
        background: "#0b0f19",
        color: "#ffffff"
      }).then((result) => {
        if (result.isConfirmed) {
          window.removeEventListener('beforeunload', handleBeforeUnload);
          window.location.reload();
        }
      });
    };

    window.addEventListener('keydown', handleKeyDown, true);

    // 3. Botón de Atrás / Adelante del navegador (popstate)
    const stateKey = `unsaved_${Date.now()}`;
    const pushedState = { ...(window.history.state || {}), unsavedWarning: true, stateKey };
    window.history.pushState(pushedState, '');

    const handlePopState = () => {
      Swal.fire({
        title: isEn ? "Are you sure you want to leave?" : "¿Seguro que quieres salir?",
        text: isSaving
          ? (isEn ? "Data is currently being saved. If you leave now, the operation may be interrupted." : "Se está guardando la información en el servidor. Si retrocedes ahora, el proceso podría interrumpirse.")
          : (isEn ? "You are creating or editing. If you go back now, all unsaved changes will be lost." : "Actualmente estás creando o editando un registro. Si retrocedes ahora, perderás todos los cambios no guardados."),
        icon: "warning",
        showCancelButton: true,
        confirmButtonColor: "#ef4444",
        cancelButtonColor: "#475569",
        confirmButtonText: isEn ? "Yes, leave" : "Sí, salir",
        cancelButtonText: isEn ? "Stay and continue" : "Continuar editando",
        background: "#0b0f19",
        color: "#ffffff"
      }).then((result) => {
        if (result.isConfirmed) {
          window.removeEventListener('beforeunload', handleBeforeUnload);
          window.removeEventListener('popstate', handlePopState);
          window.history.back();
        } else {
          // Reinsertar estado fantasma para volver a atrapar el siguiente clic en Atrás
          window.history.pushState(pushedState, '');
        }
      });
    };

    window.addEventListener('popstate', handlePopState);

    // 4. Clics en enlaces internos de navegación (Sidebar / Navbar)
    const handleInternalClick = (e) => {
      const anchor = e.target.closest('a[href]');
      if (!anchor) return;

      const href = anchor.getAttribute('href');
      if (!href || href.startsWith('#') || href.startsWith('javascript:') || anchor.getAttribute('target') === '_blank') return;

      const currentPath = window.location.pathname;
      if (href !== currentPath && href !== currentPath + window.location.search) {
        e.preventDefault();
        e.stopPropagation();

        Swal.fire({
          title: isEn ? "Are you sure you want to leave?" : "¿Seguro que quieres salir?",
          text: isSaving
            ? (isEn ? "Data is currently being saved. If you leave now, the operation may be interrupted." : "Se está guardando la información en el servidor. Si sales ahora, el proceso podría interrumpirse.")
            : (isEn ? "You are creating or editing. If you leave now, all unsaved changes will be lost." : "Actualmente estás creando o editando un registro. Si sales de esta pantalla, perderás todos los cambios no guardados."),
          icon: "warning",
          showCancelButton: true,
          confirmButtonColor: "#ef4444",
          cancelButtonColor: "#475569",
          confirmButtonText: isEn ? "Yes, leave" : "Sí, salir",
          cancelButtonText: isEn ? "Stay and continue" : "Continuar editando",
          background: "#0b0f19",
          color: "#ffffff"
        }).then((result) => {
          if (result.isConfirmed) {
            window.removeEventListener('beforeunload', handleBeforeUnload);
            Swal.fire({
              title: 'Cargando...',
              allowOutsideClick: false,
              allowEscapeKey: false,
              showConfirmButton: false,
              background: '#0b0f19',
              color: '#ffffff',
              didOpen: () => Swal.showLoading()
            });
            window.location.href = href;
          }
        });
      }
    };

    document.addEventListener('click', handleInternalClick, true);

    return () => {
      window.removeEventListener('beforeunload', handleBeforeUnload);
      window.removeEventListener('keydown', handleKeyDown, true);
      window.removeEventListener('popstate', handlePopState);
      document.removeEventListener('click', handleInternalClick, true);
    };
  }, [shouldWarn, isSaving, isEn]);
}

export default useUnsavedChangesWarning;
