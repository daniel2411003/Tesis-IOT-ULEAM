// Polyfill para evitar que Google Translate provoque errores Uncaught NotFoundError: Failed to execute 'removeChild' en React al desmontar elementos
if (typeof Node !== 'undefined' && Node.prototype) {
  const originalRemoveChild = Node.prototype.removeChild;
  Node.prototype.removeChild = function (child) {
    if (child && child.parentNode !== this) {
      if (child.parentNode) {
        child.parentNode.removeChild(child);
      }
      return child;
    }
    return originalRemoveChild.apply(this, arguments);
  };

  const originalInsertBefore = Node.prototype.insertBefore;
  Node.prototype.insertBefore = function (newNode, referenceNode) {
    if (referenceNode && referenceNode.parentNode !== this) {
      if (this.appendChild) {
        return this.appendChild(newNode);
      }
    }
    return originalInsertBefore.apply(this, arguments);
  };
}

import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { HelmetProvider } from 'react-helmet-async'
import Swal from 'sweetalert2'
import './index.css'
import App from './App.jsx'

// Evitar que las alertas de SweetAlert2 se cierren al hacer clic fuera de la ventana
const originalSwalFire = Swal.fire.bind(Swal);
Swal.fire = (opts, ...rest) => {
  if (opts && typeof opts === 'object') {
    return originalSwalFire({ allowOutsideClick: false, allowEnterKey: true, allowEscapeKey: true, ...opts }, ...rest);
  }
  return originalSwalFire(opts, ...rest);
};

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <HelmetProvider>
      <App />
    </HelmetProvider>
  </StrictMode>,
)
