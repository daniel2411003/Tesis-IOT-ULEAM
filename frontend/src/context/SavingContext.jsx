import React, { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { useLanguage } from './LanguageContext';

const SavingContext = createContext();

export function SavingProvider({ children }) {
  const [isSaving, setIsSaving] = useState(false);
  const [customText, setCustomText] = useState('');
  const { language } = useLanguage();

  const showSaving = useCallback((text = '') => {
    setCustomText(text);
    setIsSaving(true);
  }, []);

  const hideSaving = useCallback(() => {
    setIsSaving(false);
    setCustomText('');
  }, []);

  // Permitir también disparar mediante eventos personalizados del navegador si fuera necesario
  useEffect(() => {
    const handleStart = (e) => {
      showSaving(e.detail?.text || '');
    };
    const handleStop = () => {
      hideSaving();
    };

    window.addEventListener('admin:saving:start', handleStart);
    window.addEventListener('admin:saving:stop', handleStop);

    return () => {
      window.removeEventListener('admin:saving:start', handleStart);
      window.removeEventListener('admin:saving:stop', handleStop);
    };
  }, [showSaving, hideSaving]);

  const defaultText = language === 'en' ? 'SAVING...' : 'GUARDANDO...';
  const displayText = customText || defaultText;

  return (
    <SavingContext.Provider value={{ isSaving, showSaving, hideSaving, setIsSaving }}>
      {children}
      {isSaving && (
        <>
          <style>{`
            .admin-saving-loader-overlay {
              background: #ffffff !important;
              background-color: #ffffff !important;
              backdrop-filter: none !important;
            }
            .admin-saving-loader-box {
              background: transparent !important;
              box-shadow: none !important;
              border: none !important;
            }
          `}</style>
          <div
            className="admin-saving-loader-overlay"
            role="status"
            aria-live="polite"
          >
          <div className="admin-saving-loader-box" style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: '8px' }}>
            <div className="admin-saving-spinner" />
            <span className="admin-saving-text">{displayText}</span>
            <span style={{ fontSize: '0.85rem', color: '#64748b', fontWeight: 500, textAlign: 'center' }}>
              {language === 'en'
                ? 'Please wait, this may take a moment...'
                : 'Por favor espera, esto puede tomar un momento...'}
            </span>
          </div>
        </div>
        </>
      )}
    </SavingContext.Provider>
  );
}

export const useSaving = () => {
  const context = useContext(SavingContext);
  if (!context) {
    return {
      isSaving: false,
      showSaving: () => {},
      hideSaving: () => {},
      setIsSaving: () => {}
    };
  }
  return context;
};

export default SavingContext;
