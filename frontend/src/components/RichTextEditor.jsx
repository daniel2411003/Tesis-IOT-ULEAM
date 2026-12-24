import React, { useRef, useEffect } from 'react';
import '../styles/components/RichTextEditor.css';

export default function RichTextEditor({
  value = '',
  onChange,
  placeholder = 'Escribe aquí el contenido...',
  language = 'es'
}) {
  const editorRef = useRef(null);
  const isEn = language === 'en';

  // Sincronizar contenido inicial o externo sin mover el cursor si el usuario está escribiendo
  useEffect(() => {
    if (editorRef.current) {
      const currentHtml = editorRef.current.innerHTML;
      if (value !== currentHtml) {
        if (document.activeElement !== editorRef.current) {
          editorRef.current.innerHTML = value || '';
        }
      }
    }
  }, [value]);

  const triggerChange = () => {
    if (editorRef.current && onChange) {
      onChange(editorRef.current.innerHTML);
    }
  };

  const executeCommand = (command, val = null) => {
    if (editorRef.current) {
      editorRef.current.focus();
    }
    document.execCommand(command, false, val);
    triggerChange();
  };

  const insertTabSpace = (e) => {
    if (e) {
      e.preventDefault();
    }
    if (editorRef.current) {
      editorRef.current.focus();
    }
    // Inserta 4 espacios no rompibles (tabulador real sin saltar de foco)
    document.execCommand('insertHTML', false, '&emsp;&emsp;');
    triggerChange();
  };

  const handleKeyDown = (e) => {
    // Soporte para la tecla TAB del teclado físico
    if (e.key === 'Tab') {
      e.preventDefault();
      if (e.shiftKey) {
        executeCommand('outdent');
      } else {
        insertTabSpace();
      }
    }
  };

  return (
    <div className="rte-container">
      {/* Barra de Herramientas Estilo Moodle */}
      <div className="rte-toolbar" role="toolbar" aria-label="Herramientas de formato">
        
        {/* Grupo 1: Formato básico */}
        <div className="rte-toolbar-group">
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('bold'); }}
            title={isEn ? "Bold (Ctrl+B)" : "Negrita (Ctrl+B)"}
          >
            <b>B</b>
          </button>
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('italic'); }}
            title={isEn ? "Italic (Ctrl+I)" : "Cursiva (Ctrl+I)"}
            style={{ fontStyle: 'italic', fontFamily: 'serif' }}
          >
            I
          </button>
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('underline'); }}
            title={isEn ? "Underline (Ctrl+U)" : "Subrayado (Ctrl+U)"}
            style={{ textDecoration: 'underline' }}
          >
            U
          </button>
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('strikeThrough'); }}
            title={isEn ? "Strikethrough" : "Tachado"}
            style={{ textDecoration: 'line-through' }}
          >
            S
          </button>
        </div>

        <div className="rte-separator" />

        {/* Grupo 2: Alineación */}
        <div className="rte-toolbar-group">
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('justifyLeft'); }}
            title={isEn ? "Align Left" : "Alinear a la izquierda"}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="15" y2="12" />
              <line x1="3" y1="18" x2="18" y2="18" />
            </svg>
          </button>
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('justifyCenter'); }}
            title={isEn ? "Align Center" : "Centrar"}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="6" y1="12" x2="18" y2="12" />
              <line x1="4" y1="18" x2="20" y2="18" />
            </svg>
          </button>
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('justifyRight'); }}
            title={isEn ? "Align Right" : "Alinear a la derecha"}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="9" y1="12" x2="21" y2="12" />
              <line x1="6" y1="18" x2="21" y2="18" />
            </svg>
          </button>
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('justifyFull'); }}
            title={isEn ? "Justify" : "Justificar"}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="3" y1="12" x2="21" y2="12" />
              <line x1="3" y1="18" x2="21" y2="18" />
            </svg>
          </button>
        </div>

        <div className="rte-separator" />

        {/* Grupo 3: Listas (tres puntos / viñetas y números) */}
        <div className="rte-toolbar-group">
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('insertUnorderedList'); }}
            title={isEn ? "Bulleted List (Dots)" : "Lista con viñetas (tres puntos)"}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="9" y1="6" x2="20" y2="6" />
              <line x1="9" y1="12" x2="20" y2="12" />
              <line x1="9" y1="18" x2="20" y2="18" />
              <circle cx="4" cy="6" r="1.5" fill="currentColor" />
              <circle cx="4" cy="12" r="1.5" fill="currentColor" />
              <circle cx="4" cy="18" r="1.5" fill="currentColor" />
            </svg>
          </button>
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('insertOrderedList'); }}
            title={isEn ? "Numbered List" : "Lista numerada (1, 2, 3)"}
          >
            <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="10" y1="6" x2="20" y2="6" />
              <line x1="10" y1="12" x2="20" y2="12" />
              <line x1="10" y1="18" x2="20" y2="18" />
              <text x="2" y="7.5" fontSize="7" fontWeight="bold" fill="currentColor" stroke="none">1</text>
              <text x="2" y="13.5" fontSize="7" fontWeight="bold" fill="currentColor" stroke="none">2</text>
              <text x="2" y="19.5" fontSize="7" fontWeight="bold" fill="currentColor" stroke="none">3</text>
            </svg>
          </button>
        </div>

        <div className="rte-separator" />

        {/* Grupo 4: Tabulador y Sangrías */}
        <div className="rte-toolbar-group">
          <button
            type="button"
            className="rte-btn rte-btn-tab"
            onMouseDown={insertTabSpace}
            title={isEn ? "Insert Tab (Indent current word/cursor)" : "Insertar Tabulador (sangría a la palabra o cursor)"}
          >
            <span>⇥ Tab</span>
          </button>
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('indent'); }}
            title={isEn ? "Increase Indent (Paragraph)" : "Aumentar sangría de párrafo"}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="9" y1="12" x2="21" y2="12" />
              <line x1="9" y1="18" x2="21" y2="18" />
              <polyline points="4 9 7 12 4 15" />
            </svg>
          </button>
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('outdent'); }}
            title={isEn ? "Decrease Indent" : "Reducir sangría"}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="3" y1="6" x2="21" y2="6" />
              <line x1="9" y1="12" x2="21" y2="12" />
              <line x1="9" y1="18" x2="21" y2="18" />
              <polyline points="7 9 4 12 7 15" />
            </svg>
          </button>
        </div>

        <div className="rte-separator" />

        {/* Grupo 5: Herramientas adicionales */}
        <div className="rte-toolbar-group">
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('insertHorizontalRule'); }}
            title={isEn ? "Insert Horizontal Line" : "Insertar línea divisoria"}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5">
              <line x1="3" y1="12" x2="21" y2="12" />
            </svg>
          </button>
          <button
            type="button"
            className="rte-btn"
            onMouseDown={(e) => { e.preventDefault(); executeCommand('removeFormat'); }}
            title={isEn ? "Clear Formatting" : "Limpiar formato"}
          >
            <svg viewBox="0 0 24 24" width="14" height="14" fill="none" stroke="currentColor" strokeWidth="2.5">
              <path d="M4 7h16" />
              <path d="M10 7v10" />
              <path d="M14 17l4-4" />
            </svg>
          </button>
        </div>

      </div>

      {/* Área Editable */}
      <div
        ref={editorRef}
        contentEditable
        suppressContentEditableWarning
        className="rte-editor"
        data-placeholder={placeholder}
        onInput={triggerChange}
        onBlur={triggerChange}
        onKeyUp={triggerChange}
        onKeyDown={handleKeyDown}
      />
    </div>
  );
}

