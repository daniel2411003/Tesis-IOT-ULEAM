import React from 'react';
import { useLanguage } from '../../context/LanguageContext';

export default function AdminLoader() {
  const { language } = useLanguage();
  const isEn = language === 'en';

  return (
    <div
      className="admin-content-loader-overlay"
      role="status"
      aria-live="polite"
      style={{
        position: 'fixed',
        top: '70px',
        left: 0,
        right: 0,
        bottom: 0,
        zIndex: 150,
        backgroundColor: 'rgba(248, 250, 252, 0.92)',
        backdropFilter: 'blur(4px)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center'
      }}
    >
      <div className="admin-content-loader-box">
        <style>{`
          @keyframes admin-loader-spin-blue {
            0% { transform: rotate(0deg); }
            100% { transform: rotate(360deg); }
          }
        `}</style>
        <svg
          viewBox="0 0 50 50"
          width="44"
          height="44"
          fill="none"
          style={{ animation: 'admin-loader-spin-blue 0.85s linear infinite', display: 'block' }}
        >
          <circle cx="25" cy="25" r="20" stroke="#dbeafe" strokeWidth="5" />
          <path d="M25 5 A20 20 0 0 1 45 25" stroke="#2563eb" strokeWidth="5" strokeLinecap="round" />
        </svg>
        <span className="admin-loader-text">
          {isEn ? 'Loading...' : 'Cargando...'}
        </span>
      </div>
    </div>
  );
}
