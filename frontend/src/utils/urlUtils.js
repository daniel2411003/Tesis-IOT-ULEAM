import { API_BASE_URL } from '../config/api';

/**
 * Formats an external URL or backend file URL so that it always includes a valid protocol.
 * - Handles relative backend paths like '/uploads/pdf/...'
 * - Handles standard schemes like 'https://', 'http://', 'blob:'
 * - Defaults other external links (like 'uleam.edu.ec') to 'https://'
 * 
 * @param {string} url - The URL string to format.
 * @returns {string} The formatted absolute URL string.
 */
export const formatExternalUrl = (url) => {
  if (!url) return '';
  const trimmed = String(url).trim();
  if (!trimmed) return '';
  
  // If it already starts with a protocol, standard scheme, or blob, return as is
  if (/^(https?:\/\/|ftp:\/\/|mailto:|\/\/|blob:)/i.test(trimmed)) {
    return trimmed;
  }

  // If it is a backend upload path (e.g. /uploads/pdf/...)
  if (trimmed.startsWith('/uploads/') || trimmed.startsWith('uploads/')) {
    const backendHost = (API_BASE_URL || '').replace(/\/api\/?$/, '');
    return `${backendHost}${trimmed.startsWith('/') ? '' : '/'}${trimmed}`;
  }
  
  return `https://${trimmed}`;
};

