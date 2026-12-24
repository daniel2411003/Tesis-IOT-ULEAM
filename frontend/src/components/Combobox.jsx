import React, { useState, useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';

function OptionLabelMarquee({ text, isSelected }) {
  const containerRef = useRef(null);
  const textRef = useRef(null);
  const [isOverflowing, setIsOverflowing] = useState(false);
  const [scrollDist, setScrollDist] = useState(0);

  useEffect(() => {
    const checkOverflow = () => {
      if (containerRef.current && textRef.current) {
        const textW = Math.ceil(textRef.current.scrollWidth || textRef.current.getBoundingClientRect().width);
        const containerW = Math.floor(containerRef.current.clientWidth || containerRef.current.getBoundingClientRect().width);
        const hasOverflow = textW > containerW + 2;
        setIsOverflowing(hasOverflow);
        if (hasOverflow) {
          setScrollDist(textW - containerW + 6);
        } else {
          setScrollDist(0);
        }
      }
    };

    checkOverflow();
    const t1 = setTimeout(checkOverflow, 40);
    const t2 = setTimeout(checkOverflow, 180);
    window.addEventListener('resize', checkOverflow);
    return () => {
      clearTimeout(t1);
      clearTimeout(t2);
      window.removeEventListener('resize', checkOverflow);
    };
  }, [text]);

  const duration = Math.max(4.5, Math.min(10, scrollDist / 16 + 2.5));

  return (
    <div
      ref={containerRef}
      style={{
        overflow: 'hidden',
        whiteSpace: 'nowrap',
        minWidth: 0,
        flex: 1,
        position: 'relative',
        display: 'flex',
        alignItems: 'center'
      }}
    >
      <span
        ref={textRef}
        title={text}
        style={{
          display: 'inline-block',
          whiteSpace: 'nowrap',
          willChange: isOverflowing ? 'transform' : 'auto',
          ...(isOverflowing ? {
            '--combobox-marquee-dist': `-${scrollDist}px`,
            animation: `comboboxMarqueeScroll ${duration}s cubic-bezier(0.45, 0.05, 0.55, 0.95) infinite alternate`
          } : {})
        }}
      >
        {text}
      </span>
    </div>
  );
}

export default function Combobox({
  value = '',
  onChange,
  onInputChange,
  options = [],
  placeholder = 'Buscar o seleccionar...',
  allowCreate = true,
  allowFreeInput = false,
  createLabelPrefix = 'CREAR SENSOR',
  noOptionsMessage = 'No se encontraron coincidencias',
  onCreate,
  disabled = false,
  className = '',
  style = {},
  hideDetails = false,
  hideUnitsBadge = false
}) {
  const [isOpen, setIsOpen] = useState(false);
  const [inputValue, setInputValue] = useState('');
  const [coords, setCoords] = useState({ top: 0, left: 0, width: 220 });
  const containerRef = useRef(null);
  const inputRef = useRef(null);

  // Normalize options array into [{ label, value, original, code, subtext }]
  const normalizedOptions = options.map((opt) => {
    if (typeof opt === 'object' && opt !== null) {
      return {
        label: opt.name || opt.label || opt.key_name || String(opt.id || ''),
        value: opt.id !== undefined ? opt.id : (opt.value !== undefined ? opt.value : opt.key_name),
        code: opt.code || '',
        subtext: opt.code || opt.brand || '',
        original: opt
      };
    }
    return { label: String(opt), value: String(opt), code: '', subtext: '', original: opt };
  });

  // Keep input synchronized with controlled value prop ONLY when closed (not user-typing)
  useEffect(() => {
    if (isOpen) return; // don't overwrite while user is actively typing / dropdown open
    if (typeof value === 'object' && value !== null) {
      setInputValue(value.name || value.label || value.key_name || '');
    } else {
      const match = normalizedOptions.find((o) => String(o.value) === String(value) || String(o.label) === String(value));
      setInputValue(match ? match.label : String(value || ''));
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value, options]);

  // State for dynamic fixed positioning of the floating portal dropdown
  const [dropdownStyle, setDropdownStyle] = useState({
    position: 'fixed',
    top: 0,
    left: 0,
    width: 220
  });

  // Update floating portal coordinates based on container position
  const updateCoords = () => {
    if (containerRef.current) {
      const rect = containerRef.current.getBoundingClientRect();
      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;

      // Close popover if container is scrolled out of viewport
      if (rect.bottom < 0 || rect.top > viewportHeight || rect.right < 0 || rect.left > viewportWidth) {
        setIsOpen(false);
        return;
      }

      const estimatedMaxHeight = 210;
      const spaceBelow = viewportHeight - rect.bottom;

      // If space below is less than 210px AND space above is larger, flip upwards
      const openUpward = spaceBelow < estimatedMaxHeight && rect.top > spaceBelow;

      if (openUpward) {
        setDropdownStyle({
          position: 'fixed',
          bottom: `${Math.max(10, viewportHeight - rect.top + 4)}px`,
          left: `${rect.left}px`,
          width: `${Math.max(rect.width, 180)}px`
        });
      } else {
        setDropdownStyle({
          position: 'fixed',
          top: `${rect.bottom + 4}px`,
          left: `${rect.left}px`,
          width: `${Math.max(rect.width, 180)}px`
        });
      }
    }
  };

  useEffect(() => {
    if (isOpen) {
      updateCoords();
      window.addEventListener('resize', updateCoords);
      window.addEventListener('scroll', updateCoords, true);
      return () => {
        window.removeEventListener('resize', updateCoords);
        window.removeEventListener('scroll', updateCoords, true);
      };
    }
  }, [isOpen]);

  // Handle click outside to close dropdown
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        // Also check if click was inside the portaled dropdown
        const portalEl = document.getElementById('combobox-portal-dropdown');
        if (portalEl && portalEl.contains(e.target)) return;
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  // Filter options based on input text (matching name or code)
  const filteredOptions = normalizedOptions.filter((opt) => {
    const q = inputValue.toLowerCase().trim();
    if (!q) return true;
    return (
      opt.label.toLowerCase().includes(q) ||
      (opt.code && opt.code.toLowerCase().includes(q)) ||
      (opt.subtext && opt.subtext.toLowerCase().includes(q))
    );
  });

  const exactMatch = normalizedOptions.some(
    (opt) =>
      opt.label.toLowerCase() === inputValue.trim().toLowerCase() ||
      (opt.code && opt.code.toLowerCase() === inputValue.trim().toLowerCase()) ||
      (opt.code && `${opt.label} [${opt.code}]`.toLowerCase() === inputValue.trim().toLowerCase())
  );

  const showCreateOption = allowCreate && inputValue.trim().length > 0 && !exactMatch;

  const handleSelect = (opt) => {
    setInputValue(opt.code ? `${opt.label} [${opt.code}]` : `${opt.label}`);
    setIsOpen(false);
    if (onChange) {
      onChange(opt.original !== undefined ? opt.original : opt);
    }
  };

  const handleCreate = () => {
    const nameToCreate = inputValue.trim();
    setIsOpen(false);
    if (onCreate) {
      onCreate(nameToCreate);
    } else if (onChange) {
      onChange({ name: nameToCreate, label: nameToCreate, value: nameToCreate, isNew: true });
    }
  };

  const handleClear = (e) => {
    e.stopPropagation();
    setInputValue('');
    if (onChange) {
      onChange('');
    }
    setIsOpen(true);
    if (inputRef.current) {
      inputRef.current.focus();
    }
  };

  const handleKeyDown = (e) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      if (filteredOptions.length > 0) {
        handleSelect(filteredOptions[0]);
      } else if (showCreateOption) {
        handleCreate();
      } else if (allowFreeInput) {
        setIsOpen(false);
      }
    }
  };

  const dropdownMenu = isOpen && !disabled ? (
    <div
      id="combobox-portal-dropdown"
      style={{
        ...dropdownStyle,
        background: '#ffffff',
        border: '1.5px solid #cbd5e1',
        borderRadius: '12px',
        boxShadow: '0 18px 42px rgba(15, 23, 42, 0.22), 0 6px 16px rgba(15, 23, 42, 0.1)',
        maxHeight: '210px',
        overflowY: 'auto',
        zIndex: 999999,
        padding: '6px 0',
        fontFamily: "'Plus Jakarta Sans', 'Outfit', sans-serif"
      }}
    >
      <style>{`
        @keyframes comboboxMarqueeScroll {
          0%, 20% {
            transform: translateX(0);
          }
          50%, 75% {
            transform: translateX(var(--combobox-marquee-dist, 0px));
          }
          95%, 100% {
            transform: translateX(0);
          }
        }
      `}</style>
      {filteredOptions.length > 0 ? (
        filteredOptions.map((opt, idx) => {
          const isSelected = String(opt.value) === String(value) || String(opt.label) === String(value) || (typeof value === 'object' && value !== null && (String(value.id) === String(opt.value) || String(value.key_name) === String(opt.value) || String(value.name) === String(opt.label)));
          const isDisabled = Boolean(opt.original?.disabled || opt.disabled);
          const optUnits = (opt.original && Array.isArray(opt.original.units)) ? opt.original.units : (Array.isArray(opt.units) ? opt.units : []);
          const unitsSummaryStr = optUnits.map(u => `${u.name || u.unit} (${u.unit || ''})`).filter(Boolean).join(', ');

          return (
            <div
              key={opt.value + '-' + idx}
              title={unitsSummaryStr ? `Unidades asociadas a ${opt.label}: ${unitsSummaryStr}` : opt.label}
              onClick={() => {
                if (isDisabled) return;
                handleSelect(opt);
              }}
              style={{
                padding: '9px 14px',
                cursor: isDisabled ? 'not-allowed' : 'pointer',
                fontSize: '0.88rem',
                opacity: isDisabled ? 0.85 : 1,
                color: isDisabled ? '#475569' : (isSelected ? '#15803d' : '#1e293b'),
                fontWeight: isDisabled ? '700' : (isSelected ? '800' : '600'),
                background: isDisabled ? '#f1f5f9' : (isSelected ? 'rgba(148, 193, 31, 0.12)' : 'transparent'),
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: '8px',
                transition: 'all 0.15s ease'
              }}
              onMouseEnter={(e) => {
                if (!isSelected && !isDisabled) e.currentTarget.style.background = '#f8fafc';
              }}
              onMouseLeave={(e) => {
                if (!isSelected && !isDisabled) e.currentTarget.style.background = 'transparent';
              }}
            >
              <div style={{ display: 'flex', alignItems: 'center', gap: '8px', overflow: 'hidden', minWidth: 0, flex: 1 }}>
                {isSelected && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="#94C11F" strokeWidth="3" width="13" height="13" style={{ flexShrink: 0 }}>
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
                <OptionLabelMarquee text={opt.label} isSelected={isSelected} />
                {opt.code && (
                  <span
                    style={{
                      background: 'rgba(29, 78, 216, 0.08)',
                      color: '#1d4ed8',
                      border: '1px solid rgba(29, 78, 216, 0.2)',
                      padding: '1px 6px',
                      borderRadius: '5px',
                      fontSize: '0.72rem',
                      fontWeight: '800',
                      fontFamily: 'monospace',
                      letterSpacing: '0.4px'
                    }}
                  >
                    {opt.code}
                  </span>
                )}
              </div>
              {(!hideDetails && !hideUnitsBadge && optUnits.length > 0) ? (
                <span
                  style={{
                    fontSize: '0.72rem',
                    color: isSelected ? '#15803d' : '#475569',
                    background: isSelected ? '#dcfce7' : '#e2e8f0',
                    border: isSelected ? '1px solid #86efac' : '1px solid #cbd5e1',
                    padding: '2px 8px',
                    borderRadius: '6px',
                    fontWeight: '700',
                    whiteSpace: 'nowrap',
                    flexShrink: 0
                  }}
                >
                  {optUnits.length} {optUnits.length === 1 ? 'unidad' : 'unidades'} ({optUnits.map(u => u.unit).filter(Boolean).join(', ')})
                </span>
              ) : (!hideDetails && opt.original && opt.original.is_standard) ? (
                <span style={{ fontSize: '0.72rem', background: '#dcfce7', color: '#15803d', border: '1px solid #86efac', padding: '2px 8px', borderRadius: '4px', fontWeight: '800' }}>
                  estándar
                </span>
              ) : null}
            </div>
          );
        })
      ) : !showCreateOption ? (
        <div style={{ padding: '10px 14px', fontSize: '0.85rem', color: '#94a3b8', fontStyle: 'italic' }}>
          {noOptionsMessage}
        </div>
      ) : null}

      {showCreateOption && (
        <div
          onClick={handleCreate}
          style={{
            padding: '9px 14px',
            cursor: 'pointer',
            fontSize: '0.88rem',
            color: '#2563eb',
            fontWeight: '700',
            background: 'rgba(37, 99, 235, 0.06)',
            borderTop: '1px solid #e2e8f0',
            display: 'flex',
            alignItems: 'center',
            gap: '6px'
          }}
          onMouseEnter={(e) => (e.currentTarget.style.background = 'rgba(37, 99, 235, 0.12)')}
          onMouseLeave={(e) => (e.currentTarget.style.background = 'rgba(37, 99, 235, 0.06)')}
        >
          <span>{createLabelPrefix} "{inputValue.trim()}"</span>
        </div>
      )}
    </div>
  ) : null;

  return (
    <div
      ref={containerRef}
      className={`combobox-container ${className}`}
      style={{ position: 'relative', width: '100%', ...style }}
    >
      <div style={{ position: 'relative', display: 'flex', alignItems: 'center' }}>
        <input
          ref={inputRef}
          type="text"
          value={inputValue}
          disabled={disabled}
          placeholder={placeholder}
          onFocus={() => setIsOpen(true)}
          onKeyDown={handleKeyDown}
          onChange={(e) => {
            const val = e.target.value;
            setInputValue(val);
            setIsOpen(true);
            if (onInputChange) {
              onInputChange(val);
            }
            if (allowFreeInput && onChange) {
              onChange(val);
            }
          }}
          style={{
            width: '100%',
            padding: disabled || !inputValue ? '9px 30px 9px 12px' : (showCreateOption ? '9px 72px 9px 12px' : '9px 48px 9px 12px'),
            borderRadius: '8px',
            border: '1.5px solid #cbd5e1',
            fontSize: '0.9rem',
            fontFamily: "'Plus Jakarta Sans', 'Outfit', sans-serif",
            fontWeight: '600',
            color: '#1e293b',
            background: disabled ? '#f8fafc' : '#ffffff',
            outline: 'none',
            boxSizing: 'border-box',
            transition: 'border-color 0.2s ease, box-shadow 0.2s ease'
          }}
        />

        {showCreateOption && !disabled && (
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              handleCreate();
            }}
            title="Esta clave/valor no existe en el sistema. Haz clic para registrarla nuevamente."
            style={{
              position: 'absolute',
              right: '48px',
              top: '50%',
              transform: 'translateY(-50%)',
              background: '#f0fdf4',
              border: '1.5px solid #86efac',
              borderRadius: '50%',
              width: '19px',
              height: '19px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#16a34a',
              fontSize: '0.72rem',
              fontWeight: '800',
              padding: 0,
              transition: 'all 0.2s ease',
              zIndex: 2,
              boxShadow: '0 1px 4px rgba(22, 163, 74, 0.18)'
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#16a34a';
              e.currentTarget.style.color = '#ffffff';
              e.currentTarget.style.borderColor = '#16a34a';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#f0fdf4';
              e.currentTarget.style.color = '#16a34a';
              e.currentTarget.style.borderColor = '#86efac';
            }}
          >
            N
          </button>
        )}

        {inputValue.length > 0 && !disabled && (
          <button
            type="button"
            onClick={handleClear}
            title="Borrar búsqueda / Mostrar todos los resultados"
            style={{
              position: 'absolute',
              right: '28px',
              top: '50%',
              transform: 'translateY(-50%)',
              background: '#f1f5f9',
              border: 'none',
              borderRadius: '50%',
              width: '18px',
              height: '18px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              color: '#64748b',
              padding: 0,
              transition: 'all 0.2s ease',
              zIndex: 2
            }}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = '#ef4444';
              e.currentTarget.style.color = '#ffffff';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = '#f1f5f9';
              e.currentTarget.style.color = '#64748b';
            }}
          >
            <svg viewBox="0 0 24 24" width="11" height="11" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        )}

        <span
          onClick={() => !disabled && setIsOpen(!isOpen)}
          style={{
            position: 'absolute',
            right: '10px',
            cursor: disabled ? 'default' : 'pointer',
            color: '#64748b',
            display: 'flex',
            alignItems: 'center'
          }}
        >
          <svg
            viewBox="0 0 24 24"
            width="16"
            height="16"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            style={{ transform: isOpen ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s' }}
          >
            <polyline points="6 9 12 15 18 9" />
          </svg>
        </span>
      </div>

      {dropdownMenu && createPortal(dropdownMenu, document.body)}
    </div>
  );
}
