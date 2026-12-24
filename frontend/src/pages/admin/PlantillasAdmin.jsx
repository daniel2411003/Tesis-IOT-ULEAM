import React, { useState, useEffect, useRef, useMemo } from 'react';
import AdminLoader from '../../components/admin/AdminLoader';
import Swal from 'sweetalert2';
import { useLanguage } from '../../context/LanguageContext';
import { useSaving } from '../../context/SavingContext';
import KPICardRenderer from '../../components/common/KPICardRenderer';
import { resolveConvertedValueAndUnit } from '../../utils/unitConverter';
import { API_BASE_URL, fetchWithAuth } from '../../config/api';
import { checkWritePermission } from '../../utils/rbac';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning';
import '../../styles/components/admin/RegistrarNodo.css';
import '../../styles/components/admin/PlantillasAdmin.css';

const SUGGESTED_KPI_PROMPT = `Actúa como un Diseñador Frontend Senior y Desarrollador UI/UX especializado en dashboards IoT.
Necesito que crees una plantilla personalizada para una tarjeta KPI que se mostrará en una plataforma de monitoreo IoT en tiempo real.

--- PARÁMETROS DE LA PLANTILLA ---
1. Nombre de la Plantilla: [Ejemplo: Termómetro Radial Exterior / Batería Solar / Nivel de Tanque / Temperatura y Humedad Interior]
2. Tipo de Métrica / Sensor: [Ejemplo: Temperatura, Humedad, Presión, Viento, Batería, Nivel de Agua, etc.]
3. Tipo de Visualización Deseada: [Ejemplo: Tacómetro semicircular / Barras comparativas verticales / Gauge radial / Círculo de porcentaje / Termómetro de mercurio / Widget numérico minimalista]
4. ¿Es de una sola variable o múltiple?: [Ejemplo: Métrica única (solo valor y unidad) O Multivariable (ej. Temperatura y Humedad juntas)]
5. Rango típico de valores: [Ejemplo: Mínimo 0, Máximo 50 O 0 a 100%]
6. Estilo visual y paleta de colores: [Ejemplo: Moderno, fondo blanco, acentos azul (#2563eb) y turquesa, sombras suaves estilo Tailwind]

--- ESPECIFICACIONES TÉCNICAS OBLIGATORIAS DE LA PLATAFORMA ---
La tarjeta debe ser 100% compatible con el componente KPICardRenderer del sistema:
- Altura exacta estándar: La tarjeta se renderiza con una altura fija de 320px (height: 100%; min-height: 320px; max-height: 320px;). Todo el contenido visual debe encajar perfectamente sin generar scroll vertical y con box-sizing: border-box.
- Ancho: Debe ser flexible y ocupar el 100% de su contenedor (width: 100%).
- Estructura vertical limpia (Flexbox column):
  1. Cabecera (Header): Título de la métrica ({{VARIABLE}}) en mayúsculas negrita y subtítulo de sensor ({{SENSOR}}).
  2. Cuerpo central (Body): Gráfico, SVG, barras o valor destacado (flex: 1 1 auto; display: flex; align-items: center; justify-content: center;).
  3. Pie inferior (Footer): Espacio reservado para la fecha ({{FECHA}}).
- No incluyas scripts externos pesados, dependencias de frameworks ni librerías de terceros (solo HTML5, SVG y CSS nativo puro).

--- VARIABLES DISPONIBLES EN EL SISTEMA (PLACEHOLDERS) ---
Usa exactamente estas etiquetas donde corresponda para que el sistema las reemplace dinámicamente:
• {{VALOR}} : Valor numérico o texto principal convertido (ej. 24.5).
• {{UNIDAD}} : Símbolo de la unidad activa (ej. °C, %, hPa, km/h). Al incluirlo, la plataforma le agrega interactividad para cambiar de unidad con un clic.
• {{VARIABLE}} : Nombre de la métrica (ej. Temperatura Exterior).
• {{SENSOR}} : Nombre del sensor o subtema (ej. Davis Vantage Pro2).
• {{FECHA}} : Fecha y hora de la última lectura recibida.
• {{ESTADO}} : Estado de la métrica ('Óptimo', 'Alto', 'Bajo').
• {{PORCENTAJE}} : Número de 0 a 100 calculado en tiempo real según el rango del sensor.
• {{ANGULO}} : Grados de 0 a 360 para agujas o diales rotativos.
• {{ANGULO_280}} : Grados de -140 a +140 para tacómetros semicirculares en arco.
• {{VALOR_MIN}} / {{VALOR_MID}} / {{VALOR_MAX}} : Límites de escala en la unidad activa.
• {{CONV:numero}} : Convierte un valor de escala fijo (ej. {{CONV:0}}, {{CONV:50}}, {{CONV:100}}) automáticamente a la unidad elegida por el usuario.
• Para tarjetas multivariables (ej. dos métricas):
  - {{VALOR:temp}} y {{VALOR:hum}}
  - {{UNIDAD:temp}} y {{UNIDAD:hum}}
  - {{BAR_PCT:temp:50}} y {{BAR_PCT:hum:100}}

--- FORMATO DE RESPUESTA REQUERIDO ---
Entrégame la respuesta dividida exactamente en estos 3 bloques para copiar y pegar directamente en los campos del formulario de la plataforma:
1. Código HTML: Solo el marcado HTML (con etiquetas y SVGs limpios).
2. Código CSS: Todas las clases y estilos encapsulados con un prefijo único.
3. Código JS (Opcional): Si requiere animación o cálculo matemático adicional en JavaScript nativo, de lo contrario indicar "No requiere JS".`;

export default function PlantillasAdmin() {
  const { language } = useLanguage();
  const { showSaving, hideSaving } = useSaving();
  const isEn = language === 'en';

  const [plantillas, setPlantillas] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [busqueda, setBusqueda] = useState('');
  const [copiedPrompt, setCopiedPrompt] = useState(false);
  const [showPromptWizard, setShowPromptWizard] = useState(false);
  const [promptStep, setPromptStep] = useState(1); // 1: tipo, 2: detalles, 3: diseño, 4: resultado
  const [promptMode, setPromptMode] = useState('single'); // 'single' | 'multi'
  const [promptDetails, setPromptDetails] = useState('');
  const [promptMultipleFields, setPromptMultipleFields] = useState([
    { label: '', jsonKey: '' },
    { label: '', jsonKey: '' }
  ]);
  const [promptStepError, setPromptStepError] = useState('');

  const closePromptWizard = () => {
    setShowPromptWizard(false);
    setPromptStep(1);
    setPromptMode('single');
    setPromptDetails('');
    setPromptMultipleFields([
      { label: '', jsonKey: '' },
      { label: '', jsonKey: '' }
    ]);
    setPromptDesignType('image');
    setPromptDesignText('');
    setPromptStepError('');
  };
  const [promptDesignType, setPromptDesignType] = useState('text'); // 'text' | 'image'
  const [promptDesignText, setPromptDesignText] = useState('');

  const buildInteractivePrompt = () => {
    const baseRules = `Actúa como desarrollador Frontend experto en HTML5, CSS3 y SVG puro (sin librerías externas ni JavaScript).
Genera el código HTML y CSS embebido (<style>...</style> + <div class="kpi-custom-card" data-unit="{{UNIDAD}}">...</div>) para una tarjeta KPI IoT responsiva, dinámica y autocontenida.
ESTILO VISUAL BASE OBLIGATORIO:
- Contenedor principal: background #ffffff, border 1.8px solid #cbd5e1, border-radius 20px, padding 14px 16px 12px, box-shadow 0 4px 18px -2px rgba(0,0,0,0.07), width 100%, max-width 420px, max-height 290px, overflow hidden, box-sizing border-box, margin 0 auto.
- Tamaño del gráfico SVG: compacto (alto máximo 120px-140px, width 100% o viewBox escalable) para que todo el contenido (título, valor, gráfico y pie) quepa dentro de la tarjeta sin desbordarse ni cortarse.
- Título ({{VARIABLE}}): font-size 0.88rem, font-weight 800, color #475569, text-transform uppercase, letter-spacing 0.04em, centrado.
- Debajo del título, badge del sensor ({{VALOR:sensor}}) con fondo #f8fafc y borde #cbd5e1.
- Valor principal ({{VALOR}}) en #4A4A49, font-weight 900, junto a {{UNIDAD}} y estado ({{ESTADO}}).
- Pie de tarjeta con {{FOOTER_LABEL}} y {{FECHA}}.
REGLAS CLAVE DE INTERACTIVIDAD Y UNIDADES:
- La plantilla debe ser 100% dinámica: agujas, barras, niveles o indicadores visuales deben moverse automáticamente usando CSS inline con {{PORCENTAJE}} (0 a 100), {{ANGULO}} (0 a 360) o {{ANGULO_280}} (-140 a +140).
- Nunca escribas unidades ni escalas fijas (no pongas "°C" ni "0..50" fijos); usa siempre {{UNIDAD}}, {{VALOR_MIN}}, {{VALOR_MID}} y {{VALOR_MAX}} (o {{CONV:numero}}) para que si el usuario cambia de unidad (ej. de °C a °F), la tarjeta y sus ejes se ajusten automáticamente.`;

    const modeBlock = promptMode === 'single'
      ? `TIPO DE PLANTILLA: Una sola variable.
Usa obligatoriamente estos placeholders EXACTOS (en MAYÚSCULAS):
- {{VALOR}} : valor numérico actual
- {{UNIDAD}} : unidad de medida activa (ej. °C, %, hPa)
- {{VARIABLE}} : nombre de la variable/métrica
- {{SENSOR}} : nombre del sensor
- {{VALOR_MIN}}, {{VALOR_MID}}, {{VALOR_MAX}} : límites mínimo, medio y máximo en la unidad activa
- {{PORCENTAJE}} : porcentaje 0 a 100 para barras/niveles
- {{ANGULO}} / {{ANGULO_280}} : grados para agujas/tacómetros
${promptDetails.trim() ? `Detalle de la variable: ${promptDetails.trim()}` : ''}`
      : `TIPO DE PLANTILLA: Múltiples métricas en una misma tarjeta.
IMPORTANTE: Cada métrica depende de su clave JSON exacta que llega del sensor. Usa los placeholders con el nombre de cada clave JSON entre llaves dobles, por ejemplo {{temperatura}}, {{humedad}}, etc. y {{UNIDAD}}.
${
  promptMultipleFields.some((f) => f.jsonKey.trim() || f.label.trim())
    ? 'Métricas a incluir (Nombre visible -> Clave JSON exacta):\n' +
      promptMultipleFields
        .filter((f) => f.jsonKey.trim() || f.label.trim())
        .map((f) => `- ${f.label.trim() || f.jsonKey.trim()}: usar {{VALOR:${f.jsonKey.trim() || 'clave'}}}`)
        .join('\n')
    : 'Incluye ejemplos claros con claves JSON como {{VALOR:clave_1}}, {{VALOR:clave_2}}.'
}`;

    const designBlock = promptDesignType === 'image'
      ? `DISEÑO DE REFERENCIA: Adjunto una imagen de referencia. Replica fielmente su estructura visual, colores, tipografía y distribución usando HTML/CSS/SVG.${promptDesignText.trim() ? ` Notas adicionales: ${promptDesignText.trim()}` : ''}`
      : `DISEÑO SOLICITADO: ${promptDesignText.trim() || 'Diseño limpio, profesional y moderno con buena jerarquía visual.'}`;

    return `${baseRules}\n\n${modeBlock}\n\n${designBlock}\n\nIMPORTANTE: Devuelve el resultado separado en DOS bloques de código distintos: primero el bloque **HTML** y debajo el bloque **CSS** (sin etiquetas <style>).`;
  };

  // Filtrado reactivo de plantillas por nombre o descripción
  const filteredPlantillas = useMemo(() => {
    const term = busqueda.trim().toLowerCase();
    if (!term) return plantillas;
    return plantillas.filter(p =>
      (p.nombre && p.nombre.toLowerCase().includes(term)) ||
      (p.descripcion && p.descripcion.toLowerCase().includes(term))
    );
  }, [plantillas, busqueda]);

  useEffect(() => {
    if (saving) {
      showSaving();
    } else {
      hideSaving();
    }
  }, [saving, showSaving, hideSaving]);

  const [mensaje, setMensaje] = useState({ tipo: '', texto: '' });

  // Modal / Form state
  const [showModal, setShowModal] = useState(false);
  useUnsavedChangesWarning(showModal);
  const [editingId, setEditingId] = useState(null);
  const [formData, setFormData] = useState({
    nombre: '',
    descripcion: '',
    html_code: '',
    css_code: '',
    js_code: ''
  });

  // Estado del editor de código secundario superpuesto (tipo VS Code)
  const [editorModal, setEditorModal] = useState({
    isOpen: false,
    type: 'html', // 'html' | 'css' | 'js'
    code: ''
  });
  const textareaRef = useRef(null);
  const gutterRef = useRef(null);

  // Datos de prueba para la vista previa
  const sampleData = {
    valor: '30.0',
    unidad: '°C',
    sensor: 'Davis Vantage Pro2',
    subtopic: 'WeatherLink API',
    variable: 'Temperatura Exterior',
    fecha: '11/11/2026, 14:30:00',
    nodo_nombre: 'Estación ULEAM #1',
    latitud: '-0.95067',
    longitud: '-80.74526',
    lat: '-0.95067',
    lon: '-80.74526',
    icono: 'thermometer',
    estado: 'Óptimo',
    multiValues: {
      temperatura: { valor: '30.0', unidad: '°C' },
      temp: { valor: '30', unidad: '°C' },
      temp_outside: { valor: '30', unidad: '°C' },
      outside_temp: { valor: '30', unidad: '°C' },
      wind_chill: { valor: '30', unidad: '°C' },
      heat_index: { valor: '36', unidad: '°C' },
      dew_point: { valor: '24', unidad: '°C' },
      wet_bulb: { valor: '26', unidad: '°C' },
      rainfall_month_mm: { valor: '112.5', unidad: 'mm' },
      rainfall_year_mm: { valor: '126.7', unidad: 'mm' },
      rainfall_day_mm: { valor: '3.3', unidad: 'mm' },
      rain_storm_current_mm: { valor: '46.5', unidad: 'mm' },
      rain_rate_hi_mm: { valor: '0.0', unidad: 'mm/h' },
      temp_in: { valor: '30', unidad: '°C' },
      hum_in: { valor: '66', unidad: '%' },
      humedad: { valor: '68.2', unidad: '%' },
      sensor: { valor: 'Davis Vantage Pro2', unidad: '' },
      subtopic: { valor: 'WeatherLink API', unidad: '' }
    }
  };

  // Estado y métrica simulada con fórmulas reales para probar el cambio interactivo de unidades en la Vista Previa del editor
  const [previewUnitMap, setPreviewUnitMap] = useState({});
  const previewMetricItem = useMemo(() => ({
    id: 'preview_temp',
    data_type: 'temp',
    tipo: 'Temperatura',
    unidad: '°C',
    base_unit: '°C',
    min_expected: 0,
    max_expected: 40,
    available_units: [
      { id: 'c', name: 'Celsius', unit: '°C', is_base: true, input_formula: 'val', output_formula: 'val' },
      { id: 'f', name: 'Fahrenheit', unit: '°F', input_formula: '(val - 32) * 5 / 9', output_formula: '(val * 9 / 5) + 32' },
      { id: 'k', name: 'Kelvin', unit: '°k', input_formula: 'val - 273.15', output_formula: 'val + 273.15' }
    ]
  }), []);

  const livePreviewData = useMemo(() => {
    const convMain = resolveConvertedValueAndUnit(30, previewMetricItem, previewUnitMap, []);
    const convTemp = (v) => {
      const r = resolveConvertedValueAndUnit(v, previewMetricItem, previewUnitMap, []);
      return { valor: r.valStr, unidad: r.unitStr, metricItem: previewMetricItem };
    };
    return {
      ...sampleData,
      valor: convMain.valStr,
      unidad: convMain.unitStr,
      raw_valor: 30,
      multiValues: {
        ...sampleData.multiValues,
        temperatura: convTemp(30),
        temp: convTemp(30),
        temp_outside: convTemp(30),
        outside_temp: convTemp(30),
        wind_chill: convTemp(30),
        heat_index: convTemp(36),
        dew_point: convTemp(24),
        wet_bulb: convTemp(26),
        temp_in: convTemp(30)
      }
    };
  }, [previewMetricItem, previewUnitMap]);

  // Cargar plantillas desde la API
  const fetchPlantillas = async () => {
    setLoading(true);
    try {
      const response = await fetchWithAuth(`${API_BASE_URL}/plantillas`);
      if (response.ok) {
        const data = await response.json();
        setPlantillas(data);
      }
    } catch (err) {
      console.error('Error al cargar plantillas:', err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchPlantillas();
  }, []);

  const handleOpenCreate = () => {
    if (!checkWritePermission()) return;
    setEditingId(null);
    setFormData({
      nombre: '',
      descripcion: '',
      html_code: '',
      css_code: '',
      js_code: ''
    });
    setShowModal(true);
  };

  const handleOpenEdit = (plantilla) => {
    if (!checkWritePermission()) return;
    setEditingId(plantilla.id);
    setFormData({
      nombre: plantilla.nombre || '',
      descripcion: plantilla.descripcion || '',
      html_code: plantilla.html_code || '',
      css_code: plantilla.css_code || '',
      js_code: plantilla.js_code || ''
    });
    setShowModal(true);
  };

  const handleInsertTag = (tag) => {
    setFormData(prev => ({
      ...prev,
      html_code: (prev.html_code || '') + tag
    }));
  };

  // Funciones para el editor de código estilo VS Code
  const openCodeEditor = (type) => {
    let codeVal = '';
    if (type === 'html') codeVal = formData.html_code || '';
    else if (type === 'css') codeVal = formData.css_code || '';
    else if (type === 'js') codeVal = formData.js_code || '';

    setEditorModal({
      isOpen: true,
      type: type,
      code: codeVal
    });
  };

  const handleSaveEditorCode = () => {
    if (editorModal.type === 'html') {
      setFormData(prev => ({ ...prev, html_code: editorModal.code }));
    } else if (editorModal.type === 'css') {
      setFormData(prev => ({ ...prev, css_code: editorModal.code }));
    } else if (editorModal.type === 'js') {
      setFormData(prev => ({ ...prev, js_code: editorModal.code }));
    }
    setEditorModal({ isOpen: false, type: 'html', code: '' });
  };

  const handleCloseEditorCode = () => {
    setEditorModal({ isOpen: false, type: 'html', code: '' });
  };

  const handleEditorScroll = (e) => {
    if (gutterRef.current) {
      gutterRef.current.scrollTop = e.target.scrollTop;
    }
  };

  const handleEditorKeyDown = (e) => {
    if (e.key === 'Tab') {
      e.preventDefault();
      const start = e.target.selectionStart;
      const end = e.target.selectionEnd;
      const val = editorModal.code;
      const updated = val.substring(0, start) + '  ' + val.substring(end);
      setEditorModal(prev => ({ ...prev, code: updated }));
      setTimeout(() => {
        if (textareaRef.current) {
          textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + 2;
        }
      }, 0);
    }
  };

  const handleInsertTagInEditor = (tag) => {
    const ta = textareaRef.current;
    if (!ta) {
      setEditorModal(prev => ({ ...prev, code: prev.code + tag }));
      return;
    }
    const start = ta.selectionStart ?? editorModal.code.length;
    const end = ta.selectionEnd ?? editorModal.code.length;
    const updated = editorModal.code.substring(0, start) + tag + editorModal.code.substring(end);
    setEditorModal(prev => ({ ...prev, code: updated }));
    setTimeout(() => {
      if (textareaRef.current) {
        textareaRef.current.focus();
        textareaRef.current.selectionStart = textareaRef.current.selectionEnd = start + tag.length;
      }
    }, 0);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!formData.nombre.trim() || !formData.html_code.trim()) {
      setMensaje({ tipo: 'error', texto: isEn ? 'Nombre y código HTML son obligatorios' : 'El nombre y el código HTML son obligatorios' });
      return;
    }

    setSaving(true);
    setMensaje({ tipo: '', texto: '' });

    try {
      const url = editingId
        ? `${API_BASE_URL}/plantillas/${editingId}`
        : `${API_BASE_URL}/plantillas`;
      const method = editingId ? 'PUT' : 'POST';

      const response = await fetchWithAuth(url, {
        method,
        headers: {
          'Content-Type': 'application/json'
        },
        body: JSON.stringify(formData)
      });

      if (response.ok) {
        setMensaje({
          tipo: 'exito',
          texto: editingId
            ? (isEn ? 'Plantilla actualizada exitosamente' : 'Plantilla actualizada con éxito')
            : (isEn ? 'Plantilla creada exitosamente' : 'Plantilla creada con éxito')
        });
        setShowModal(false);
        fetchPlantillas();
      } else {
        const errorData = await response.json();
        setMensaje({ tipo: 'error', texto: errorData.message || 'Error al guardar la plantilla' });
      }
    } catch (err) {
      console.error('Error al guardar plantilla:', err);
      setMensaje({ tipo: 'error', texto: 'Error de conexión con el servidor' });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = (id) => {
    if (!checkWritePermission()) return;

    Swal.fire({
      title: isEn ? 'Are you sure?' : '¿Eliminar plantilla?',
      text: isEn ? 'This action cannot be undone.' : 'Esta acción no se puede deshacer.',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#64748b',
      confirmButtonText: isEn ? 'Yes, delete' : 'Sí, eliminar',
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar',
      background: '#0b0f19',
      color: '#ffffff'
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          const response = await fetchWithAuth(`${API_BASE_URL}/plantillas/${id}`, {
            method: 'DELETE'
          });

          if (response.ok) {
            Swal.fire({
              toast: true,
              position: 'top-end',
              showConfirmButton: false,
              timer: 2500,
              timerProgressBar: true,
              icon: 'success',
              title: isEn ? 'Template deleted' : 'Plantilla eliminada correctamente'
            });
            fetchPlantillas();
          } else {
            const data = await response.json();
            Swal.fire({
              icon: 'error',
              title: 'Error',
              text: data.message || (isEn ? 'Could not delete template' : 'No se pudo eliminar la plantilla'),
              background: '#0b0f19',
              color: '#ffffff',
              confirmButtonColor: '#ef4444'
            });
          }
        } catch (err) {
          console.error('Error al eliminar plantilla:', err);
          Swal.fire({
            icon: 'error',
            title: 'Error',
            text: isEn ? 'Connection error' : 'Error de conexión con el servidor',
            background: '#0b0f19',
            color: '#ffffff',
            confirmButtonColor: '#ef4444'
          });
        }
      }
    });
  };

  const handleCopyPrompt = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(SUGGESTED_KPI_PROMPT);
      } else {
        const ta = document.createElement('textarea');
        ta.value = SUGGESTED_KPI_PROMPT;
        ta.style.position = 'fixed';
        ta.style.opacity = '0';
        document.body.appendChild(ta);
        ta.select();
        document.execCommand('copy');
        document.body.removeChild(ta);
      }
      setCopiedPrompt(true);
      Swal.fire({
        toast: true,
        position: 'top-end',
        showConfirmButton: false,
        timer: 2200,
        timerProgressBar: true,
        icon: 'success',
        title: isEn ? 'Suggested prompt copied!' : '¡Prompt sugerido copiado al portapapeles!'
      });
      setTimeout(() => setCopiedPrompt(false), 2500);
    } catch (err) {
      console.error('Error al copiar prompt:', err);
    }
  };

  return (
    <div className="admin-container" style={{ padding: '0 2rem 2rem 2rem' }}>
      {/* Cabecera Sticky — una sola fila: buscador + Prompt + Crear */}
      <div
        className="plantillas-sticky-header"
        style={{
          position: 'sticky',
          top: '70px',
          zIndex: 100,
          background: '#ffffff',
          paddingTop: '0.75rem',
          paddingBottom: '0.75rem',
          marginBottom: '1.5rem',
          borderBottom: '1.5px solid #e2e8f0',
          boxShadow: '0 4px 12px -2px rgba(15, 23, 42, 0.06)'
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '12px', width: '100%' }}>
          {/* Buscador expandible */}
          <div className="search-box-wrapper" style={{ flex: '1 1 auto', maxWidth: 'none', minWidth: 0, position: 'relative', display: 'flex', alignItems: 'center' }}>
            <svg
              viewBox="0 0 24 24"
              fill="none"
              stroke="#94a3b8"
              strokeWidth="2.5"
              width="16"
              height="16"
              style={{ position: 'absolute', left: '14px', pointerEvents: 'none' }}
            >
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              placeholder={isEn ? 'Search template by name or description...' : 'Buscar plantilla por nombre o descripción...'}
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              className="filter-input search-box-input"
              style={{
                width: '100%',
                height: '42px',
                paddingLeft: '2.5rem',
                paddingRight: busqueda ? '2.5rem' : '1rem',
                borderRadius: '10px',
                border: '1.5px solid #cbd5e1',
                fontSize: '0.88rem',
                backgroundColor: '#ffffff',
                boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
                outline: 'none',
                boxSizing: 'border-box'
              }}
            />
            {busqueda && (
              <button
                type="button"
                onClick={() => setBusqueda('')}
                style={{
                  position: 'absolute',
                  right: '10px',
                  background: 'none',
                  border: 'none',
                  color: '#94a3b8',
                  cursor: 'pointer',
                  padding: '4px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                title={isEn ? 'Clear search' : 'Limpiar búsqueda'}
              >
                <svg viewBox="0 0 24 24" width="14" height="14" stroke="currentColor" strokeWidth="2.5" fill="none">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>

          {/* Botón Prompt sugerido */}
          <button
            type="button"
            onClick={() => {
              setPromptStep(1);
              setShowPromptWizard(true);
            }}
            className="prompt-sugerido-btn"
            style={{
              flexShrink: 0,
              height: '42px',
              padding: '0 16px',
              borderRadius: '12px',
              background: copiedPrompt ? '#ecfdf5' : '#ffffff',
              border: copiedPrompt ? '1.5px solid #10b981' : '1.5px solid #cbd5e1',
              color: copiedPrompt ? '#059669' : '#0f172a',
              fontWeight: 700,
              fontSize: '0.88rem',
              display: 'inline-flex',
              alignItems: 'center',
              gap: '8px',
              cursor: 'pointer',
              boxShadow: '0 1px 3px rgba(0, 0, 0, 0.05)',
              transition: 'all 0.2s ease',
              whiteSpace: 'nowrap'
            }}
            title={isEn ? 'Copy suggested prompt for AI to clipboard' : 'Copiar prompt sugerido para IA al portapapeles'}
          >
            {copiedPrompt ? (
              <svg viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" width="16" height="16">
                <polyline points="20 6 9 17 4 12" />
              </svg>
            ) : (
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2" />
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1" />
              </svg>
            )}
            <span>{copiedPrompt ? (isEn ? 'Copied!' : '¡Copiado!') : (isEn ? 'Prompt sugerido' : 'Prompt sugerido')}</span>
          </button>

          {/* Botón Crear Nueva Plantilla */}
          <button
            onClick={handleOpenCreate}
            className="orange-btn-primary"
            style={{ flexShrink: 0, height: '42px', borderRadius: '12px', whiteSpace: 'nowrap' }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            {isEn ? 'Create New Template' : 'Crear Nueva Plantilla'}
          </button>
        </div>
      </div>

      {/* Mensajes de feedback */}
      {mensaje.texto && (
        <div
          style={{
            padding: '10px 16px',
            borderRadius: '8px',
            marginBottom: '1rem',
            fontSize: '0.88rem',
            fontWeight: 600,
            backgroundColor: mensaje.tipo === 'error' ? '#fef2f2' : '#f0fdf4',
            color: mensaje.tipo === 'error' ? '#dc2626' : '#16a34a',
            border: `1px solid ${mensaje.tipo === 'error' ? '#fecaca' : '#bbf7d0'}`
          }}
        >
          {mensaje.texto}
        </div>
      )}

      {/* Lista de plantillas */}
      {loading ? (
        <div style={{ textAlign: 'center', padding: '3rem', color: '#64748b' }}>
          {isEn ? 'Loading templates...' : 'Cargando plantillas...'}
        </div>
      ) : plantillas.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '3.5rem 1.5rem',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1.5px dashed #cbd5e1',
          color: '#64748b'
        }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1e293b', margin: '0 0 6px 0' }}>
            {isEn ? 'No custom templates yet' : 'Aún no hay plantillas personalizadas'}
          </h3>
          <p style={{ fontSize: '0.88rem', color: '#64748b', maxWidth: '420px', margin: '0 auto 1.5rem auto' }}>
            {isEn
              ? 'Click the button below to design your first custom KPI card template.'
              : 'Haz clic en el botón para diseñar tu primera plantilla personalizada de tarjetas KPI.'}
          </p>
          <button
            onClick={handleOpenCreate}
            className="orange-btn-primary"
            style={{ height: '42px', borderRadius: '12px', margin: '0 auto' }}
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
              <line x1="12" y1="5" x2="12" y2="19" />
              <line x1="5" y1="12" x2="19" y2="12" />
            </svg>
            {isEn ? 'Create New Template' : 'Crear Nueva Plantilla'}
          </button>
        </div>
      ) : filteredPlantillas.length === 0 ? (
        <div style={{
          textAlign: 'center',
          padding: '3rem 1.5rem',
          backgroundColor: '#ffffff',
          borderRadius: '16px',
          border: '1.5px dashed #cbd5e1',
          color: '#64748b'
        }}>
          <h3 style={{ fontSize: '1.1rem', fontWeight: 800, color: '#1e293b', margin: '0 0 6px 0' }}>
            {isEn ? 'No matching templates' : 'No se encontraron plantillas'}
          </h3>
          <p style={{ fontSize: '0.88rem', color: '#64748b', maxWidth: '420px', margin: '0 auto 1.25rem auto' }}>
            {isEn
              ? `No templates match "${busqueda}". Try another search term.`
              : `No hay plantillas que coincidan con "${busqueda}". Intenta con otro término.`}
          </p>
          <button
            type="button"
            onClick={() => setBusqueda('')}
            className="orange-btn-primary"
            style={{ height: '38px', borderRadius: '10px', margin: '0 auto', fontSize: '0.85rem' }}
          >
            {isEn ? 'Clear Search' : 'Limpiar Búsqueda'}
          </button>
        </div>
      ) : (
        <div className="plantillas-kpi-grid">
          {filteredPlantillas.map((p) => (
            <div
              key={p.id}
              className="plantilla-card"
            >
              {/* Cabecera uniforme: Título y Descripción */}
              <div className="plantilla-card-header">
                <h3 className="plantilla-card-title" title={p.nombre}>
                  {p.nombre}
                </h3>
                <p className="plantilla-card-desc" title={p.descripcion || ''}>
                  {p.descripcion ? (
                    p.descripcion
                  ) : (
                    <span className="plantilla-no-desc">
                      {isEn ? 'No description' : 'Sin descripción'}
                    </span>
                  )}
                </p>
              </div>

              {/* Vista previa con tamaño específico uniforme */}
              <div className="plantilla-card-preview-area">
                <div className="plantilla-preview-scale-wrapper">
                  <KPICardRenderer plantilla={p} data={sampleData} isPreview={true} />
                </div>
              </div>

              {/* Botones de Acción idénticos a RegistrarNodo */}
              <div className="node-card-actions plantilla-card-actions">
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleOpenEdit(p);
                  }}
                  className="btn-action-edit"
                  title={isEn ? 'Edit' : 'Editar'}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12" style={{ marginRight: '4px', display: 'inline-block' }}>
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                    <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                  </svg>
                  {isEn ? 'Edit' : 'Editar'}
                </button>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    handleDelete(p.id);
                  }}
                  className="btn-action-delete"
                  title={isEn ? 'Delete' : 'Eliminar'}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12" style={{ marginRight: '4px', display: 'inline-block' }}>
                    <polyline points="3 6 5 6 21 6"></polyline>
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path>
                  </svg>
                  {isEn ? 'Delete' : 'Eliminar'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Modal de Crear / Editar Plantilla */}
      {showModal && (
        <div
          style={{
            position: 'fixed',
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            backgroundColor: 'rgba(15, 23, 42, 0.65)',
            backdropFilter: 'blur(4px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            zIndex: 9999,
            padding: '1.5rem'
          }}
        >
          <div
            style={{
              backgroundColor: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: '960px',
              maxHeight: '90vh',
              overflowY: 'auto',
              boxShadow: '0 20px 25px -5px rgba(0,0,0,0.2)',
              display: 'flex',
              flexDirection: 'column'
            }}
          >
            {/* Cabecera del modal */}
            <div style={{ padding: '1.25rem 1.5rem', borderBottom: '1px solid #e2e8f0', display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <h2 style={{ fontSize: '1.2rem', fontWeight: 800, color: '#0f172a', margin: 0 }}>
                {editingId
                  ? (isEn ? 'Edit KPI Template' : 'Editar Plantilla KPI')
                  : (isEn ? 'Create New KPI Template' : 'Crear Nueva Plantilla KPI')}
              </h2>
              <button
                onClick={() => setShowModal(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#64748b' }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            </div>

            {/* Cuerpo del modal (Formulario + Vista previa dividida) */}
            <div style={{ padding: '1.5rem', display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '1.5rem' }}>
              {/* Columna Izquierda: Formulario y Código */}
              <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: '1rem' }}>
                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    {isEn ? 'Template Name *' : 'Nombre de la Plantilla *'}
                  </label>
                  <input
                    type="text"
                    value={formData.nombre}
                    onChange={(e) => setFormData({ ...formData, nombre: e.target.value })}
                    placeholder={isEn ? 'e.g., Blue Minimalist Card' : 'Ej: Tarjeta Azul Minimalista'}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.88rem' }}
                    required
                  />
                </div>

                <div>
                  <label style={{ display: 'block', fontSize: '0.82rem', fontWeight: 700, color: '#334155', marginBottom: '4px' }}>
                    {isEn ? 'Description' : 'Descripción'}
                  </label>
                  <input
                    type="text"
                    value={formData.descripcion}
                    onChange={(e) => setFormData({ ...formData, descripcion: e.target.value })}
                    placeholder={isEn ? 'Brief description...' : 'Breve descripción...'}
                    style={{ width: '100%', padding: '8px 12px', border: '1px solid #cbd5e1', borderRadius: '6px', fontSize: '0.88rem' }}
                  />
                </div>

                {/* Campo Código HTML con Visto y Botón Lápiz */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label style={{ fontSize: '0.84rem', fontWeight: 800, color: '#1e293b', margin: 0 }}>
                      {isEn ? 'HTML Template Code *' : 'Código HTML de la Plantilla *'}
                    </label>
                    {formData.html_code?.trim() ? (
                      <span className="code-status-badge success">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="12" height="12">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        {isEn ? `Configured (${formData.html_code.split('\n').length} lines)` : `Configurado (${formData.html_code.split('\n').length} líneas)`}
                      </span>
                    ) : (
                      <span className="code-status-badge empty">
                        {isEn ? 'Empty (Required)' : 'Vacío (Requerido)'}
                      </span>
                    )}
                  </div>

                  <div className="code-field-card">
                    <div className="code-field-info">
                      <div className="code-field-icon html">
                        &lt;/&gt;
                      </div>
                      <div>
                        <div className="code-field-title">template.html</div>
                        <div className="code-field-desc">
                          {formData.html_code?.trim() 
                            ? `${formData.html_code.slice(0, 42).replace(/\s+/g, ' ')}...` 
                            : (isEn ? 'No HTML code defined yet' : 'Aún no se ha definido código HTML')}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCodeEditor('html')}
                      className="btn-edit-code"
                      title={isEn ? 'Open HTML Code Editor' : 'Abrir Editor de Código HTML'}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                      </svg>
                      {isEn ? 'Edit HTML' : 'Editar HTML'}
                    </button>
                  </div>
                </div>

                {/* Campo Código CSS con Visto y Botón Lápiz */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label style={{ fontSize: '0.84rem', fontWeight: 800, color: '#1e293b', margin: 0 }}>
                      {isEn ? 'CSS Stylesheet (Optional)' : 'Estilos CSS (Opcional)'}
                    </label>
                    {formData.css_code?.trim() ? (
                      <span className="code-status-badge success">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="12" height="12">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        {isEn ? `Configured (${formData.css_code.split('\n').length} lines)` : `Configurado (${formData.css_code.split('\n').length} líneas)`}
                      </span>
                    ) : (
                      <span className="code-status-badge empty">
                        {isEn ? 'Empty (Optional)' : 'Sin estilos (Opcional)'}
                      </span>
                    )}
                  </div>

                  <div className="code-field-card">
                    <div className="code-field-info">
                      <div className="code-field-icon css">
                        #
                      </div>
                      <div>
                        <div className="code-field-title">styles.css</div>
                        <div className="code-field-desc">
                          {formData.css_code?.trim() 
                            ? `${formData.css_code.slice(0, 42).replace(/\s+/g, ' ')}...` 
                            : (isEn ? 'No custom CSS styles' : 'Sin estilos CSS adicionales')}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCodeEditor('css')}
                      className="btn-edit-code"
                      title={isEn ? 'Open CSS Code Editor' : 'Abrir Editor de Código CSS'}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                      </svg>
                      {isEn ? 'Edit CSS' : 'Editar CSS'}
                    </button>
                  </div>
                </div>

                {/* Campo Código JavaScript con Visto y Botón Lápiz */}
                <div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
                    <label style={{ fontSize: '0.84rem', fontWeight: 800, color: '#1e293b', margin: 0 }}>
                      {isEn ? 'JavaScript Code (Optional)' : 'Código JavaScript / Interactividad (Opcional)'}
                    </label>
                    {formData.js_code?.trim() ? (
                      <span className="code-status-badge success">
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="12" height="12">
                          <polyline points="20 6 9 17 4 12" />
                        </svg>
                        {isEn ? `Configured (${formData.js_code.split('\n').length} lines)` : `Configurado (${formData.js_code.split('\n').length} líneas)`}
                      </span>
                    ) : (
                      <span className="code-status-badge empty">
                        {isEn ? 'Empty (Optional)' : 'Sin JavaScript (Opcional)'}
                      </span>
                    )}
                  </div>

                  <div className="code-field-card">
                    <div className="code-field-info">
                      <div className="code-field-icon js">
                        JS
                      </div>
                      <div>
                        <div className="code-field-title">script.js</div>
                        <div className="code-field-desc">
                          {formData.js_code?.trim() 
                            ? `${formData.js_code.slice(0, 42).replace(/\s+/g, ' ')}...` 
                            : (isEn ? 'No custom JavaScript code' : 'Sin interactividad JavaScript')}
                        </div>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => openCodeEditor('js')}
                      className="btn-edit-code"
                      title={isEn ? 'Open JavaScript Code Editor' : 'Abrir Editor de Código JavaScript'}
                    >
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"></path>
                        <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4 9.5-9.5z"></path>
                      </svg>
                      {isEn ? 'Edit JS' : 'Editar JS'}
                    </button>
                  </div>
                </div>

                <div style={{ display: 'flex', justifyContent: 'flex-end', gap: '8px', marginTop: '1rem' }}>
                  <button
                    type="button"
                    onClick={() => setShowModal(false)}
                    style={{ padding: '8px 16px', borderRadius: '6px', border: '1px solid #cbd5e1', background: '#ffffff', color: '#475569', fontWeight: 600, cursor: 'pointer' }}
                  >
                    {isEn ? 'Cancel' : 'Cancelar'}
                  </button>
                  <button
                    type="submit"
                    disabled={saving}
                    style={{ padding: '8px 20px', borderRadius: '6px', border: 'none', background: '#2563eb', color: '#ffffff', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {saving ? (isEn ? 'Saving...' : 'Guardando...') : (isEn ? 'Save Template' : 'Guardar Plantilla')}
                  </button>
                </div>
              </form>

              {/* Columna Derecha: Live Preview */}
              <div style={{ backgroundColor: '#f8fafc', border: '1px solid #e2e8f0', borderRadius: '10px', padding: '1.25rem', display: 'flex', flexDirection: 'column' }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '1rem', gap: '8px', flexWrap: 'wrap' }}>
                  <h3 style={{ fontSize: '0.92rem', fontWeight: 800, color: '#334155', margin: 0, textTransform: 'uppercase', letterSpacing: '0.05em' }}>
                    {isEn ? 'Live Preview' : 'Vista Previa en Vivo'}
                  </h3>
                  <div style={{ display: 'inline-flex', alignItems: 'center', gap: '4px', background: '#ffffff', border: '1px solid #cbd5e1', borderRadius: '8px', padding: '2px' }} title={isEn ? 'Test unit conversion' : 'Probar conversión de unidades'}>
                    {previewMetricItem.available_units.map((u) => {
                      const activeUnit = previewUnitMap['nsm_preview_temp']?.unit || '°C';
                      const isActive = activeUnit === u.unit;
                      return (
                        <button
                          key={u.id}
                          type="button"
                          onClick={() => setPreviewUnitMap({ nsm_preview_temp: u })}
                          style={{
                            border: 'none',
                            borderRadius: '6px',
                            padding: '3px 8px',
                            fontSize: '0.75rem',
                            fontWeight: 700,
                            cursor: 'pointer',
                            background: isActive ? '#2563eb' : 'transparent',
                            color: isActive ? '#ffffff' : '#475569',
                            transition: 'all 0.15s ease'
                          }}
                        >
                          {u.unit}
                        </button>
                      );
                    })}
                  </div>
                </div>
                <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: '1rem', backgroundColor: '#ffffff', borderRadius: '8px', border: '1px solid #e2e8f0' }}>
      {loading && <AdminLoader />}
                  <KPICardRenderer
                    plantilla={formData}
                    data={livePreviewData}
                    metricItem={previewMetricItem}
                    selectedUnitMap={previewUnitMap}
                    setSelectedUnitMap={setPreviewUnitMap}
                    isPreview={true}
                    isEn={isEn}
                  />
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Editor de Código Secundario estilo Visual Studio Code */}
      {editorModal.isOpen && (
        <div className="vscode-overlay" onClick={handleCloseEditorCode}>
          <div className="vscode-window" onClick={(e) => e.stopPropagation()}>
            {/* Top Bar / Tab Bar */}
            <div className="vscode-titlebar">
              <div className="vscode-titlebar-left">
                <div className="vscode-dots">
                  <div className="vscode-dot red" />
                  <div className="vscode-dot yellow" />
                  <div className="vscode-dot green" />
                </div>
                <div className="vscode-tab">
                  {editorModal.type === 'html' ? (
                    <>
                      <span style={{ color: '#f43f5e', fontWeight: 800 }}>&lt;/&gt;</span>
                      template.html
                    </>
                  ) : editorModal.type === 'css' ? (
                    <>
                      <span style={{ color: '#3b82f6', fontWeight: 800 }}>#</span>
                      styles.css
                    </>
                  ) : (
                    <>
                      <span style={{ color: '#eab308', fontWeight: 800 }}>JS</span>
                      script.js
                    </>
                  )}
                </div>
              </div>

              <div className="vscode-actions">
                <button
                  type="button"
                  onClick={handleSaveEditorCode}
                  className="vscode-btn-save"
                  title={isEn ? 'Save and apply code' : 'Guardar y aplicar código a la plantilla'}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="15" height="15">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                  {isEn ? 'Apply Code' : 'Guardar y Aplicar'}
                </button>
                <button
                  type="button"
                  onClick={handleCloseEditorCode}
                  className="vscode-btn-close"
                  title={isEn ? 'Close without saving' : 'Cerrar sin guardar'}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
                    <line x1="18" y1="6" x2="6" y2="18" />
                    <line x1="6" y1="6" x2="18" y2="18" />
                  </svg>
                </button>
              </div>
            </div>

            {/* Quick Variable Insertion Bar (Para HTML o JS) */}
            {editorModal.type === 'html' && (
              <div className="vscode-variables-bar" style={{ flexWrap: 'wrap' }}>
                <span className="vscode-var-label">
                  {isEn ? 'Variables (Click to insert):' : 'Insertar Variable:'}
                </span>
                {[
                  '{{VALOR}}',
                  '{{UNIDAD}}',
                  '{{VALOR_MIN}}',
                  '{{VALOR_MID}}',
                  '{{VALOR_MAX}}',
                  '{{CONV:0}}',
                  '{{CONV:50}}',
                  '{{CONV_INT:50}}',
                  '{{PORCENTAJE}}',
                  '{{SENSOR}}',
                  '{{VARIABLE}}',
                  '{{FECHA}}',
                  '{{NODO}}',
                  '{{LAT}}',
                  '{{LON}}'
                ].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleInsertTagInEditor(tag)}
                    className="vscode-var-chip"
                    title={
                      tag.startsWith('{{CONV')
                        ? (isEn ? 'Converts a fixed scale value automatically to the active unit' : 'Convierte automáticamente un valor fijo de escala a la unidad activa')
                        : tag
                    }
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}

            {editorModal.type === 'js' && (
              <div className="vscode-variables-bar" style={{ flexWrap: 'wrap' }}>
                <span className="vscode-var-label">
                  {isEn ? 'Helper Objects:' : 'Objetos Disponibles:'}
                </span>
                {[
                  'container',
                  'data',
                  'data.convertScale(50)',
                  'data.unidad',
                  'data.minRange',
                  'data.maxRange',
                  'data.latitud',
                  'data.longitud',
                  'multiValues',
                  'document.querySelectorAll'
                ].map((tag) => (
                  <button
                    key={tag}
                    type="button"
                    onClick={() => handleInsertTagInEditor(tag)}
                    className="vscode-var-chip"
                  >
                    {tag}
                  </button>
                ))}
              </div>
            )}

            {/* Editor Body with Gutter (Line numbers) and Textarea */}
            <div className="vscode-editor-body">
              <div ref={gutterRef} className="vscode-gutter">
                {(editorModal.code || '').split('\n').map((_, idx) => (
                  <div key={idx} className="vscode-line-number">
                    {idx + 1}
                  </div>
                ))}
              </div>
              <textarea
                ref={textareaRef}
                value={editorModal.code}
                onChange={(e) => setEditorModal(prev => ({ ...prev, code: e.target.value }))}
                onScroll={handleEditorScroll}
                onKeyDown={handleEditorKeyDown}
                className="vscode-textarea"
                placeholder={
                  editorModal.type === 'html'
                    ? (isEn ? '<!-- Write your custom HTML template here... -->' : '<!-- Escribe el código HTML de tu plantilla aquí... -->')
                    : (isEn ? '/* Write custom CSS styles here... */' : '/* Escribe tus reglas CSS personalizadas aquí... */')
                }
                autoFocus
                spellCheck={false}
              />
            </div>

            {/* Status Bar estilo VS Code */}
            <div className="vscode-statusbar">
              <div className="vscode-statusbar-group">
                <span>UTF-8</span>
                <span>
                  Ln {(editorModal.code || '').split('\n').length}, Col {(editorModal.code || '').length}
                </span>
                <span>Spaces: 2</span>
              </div>
              <div className="vscode-statusbar-group">
                <span>{editorModal.type === 'html' ? 'HTML (Template)' : 'CSS'}</span>
                <span>● Visual Studio Code Mode</span>
              </div>
            </div>
          </div>
        </div>
      )}
      {/* Modal Asistente Interactivo de Prompt */}
      {showPromptWizard && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            zIndex: 9999,
            background: 'rgba(15, 23, 42, 0.55)',
            backdropFilter: 'blur(3px)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '16px'
          }}
        >
          <div
            style={{
              background: '#ffffff',
              borderRadius: '16px',
              width: '100%',
              maxWidth: promptStep === 4 ? '720px' : '560px',
              padding: '24px',
              boxShadow: '0 20px 50px rgba(0,0,0,0.25)',
              display: 'flex',
              flexDirection: 'column',
              gap: '16px'
            }}
          >
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', borderBottom: '1px solid #e2e8f0', paddingBottom: '12px' }}>
              <h3 style={{ margin: 0, fontSize: '1.05rem', fontWeight: 800, color: '#0f172a' }}>
                {isEn ? 'Interactive AI Prompt Builder' : 'Asistente de Prompt para IA'} ({promptStep}/4)
              </h3>
              <button
                type="button"
                onClick={closePromptWizard}
                style={{ border: 'none', background: 'none', fontSize: '1.3rem', cursor: 'pointer', color: '#64748b' }}
              >
                ×
              </button>
            </div>

            {promptStep === 1 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <p style={{ margin: 0, fontSize: '0.92rem', color: '#334155', fontWeight: 600 }}>
                  {isEn ? 'Is this template for a single variable or multiple metrics?' : '¿Esta plantilla es para una sola variable o para múltiples métricas?'}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => { setPromptMode('single'); setPromptStepError(''); setPromptStep(3); }}
                    style={{ padding: '14px', borderRadius: '10px', border: '1.5px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', fontWeight: 700, color: '#0f172a' }}
                  >
                    {isEn ? 'Single variable' : 'Una sola variable'}
                  </button>
                  <button
                    type="button"
                    onClick={() => { setPromptMode('multi'); setPromptStep(2); }}
                    style={{ padding: '14px', borderRadius: '10px', border: '1.5px solid #cbd5e1', background: '#f8fafc', cursor: 'pointer', fontWeight: 700, color: '#0f172a' }}
                  >
                    {isEn ? 'Multiple metrics' : 'Múltiples métricas'}
                  </button>
                </div>
              </div>
            )}

            {promptStep === 2 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                {promptMode === 'single' ? (
                  <>
                    <div style={{ background: '#eff6ff', border: '1px solid #bfdbfe', borderRadius: '10px', padding: '12px', fontSize: '0.84rem', color: '#1e3a8a' }}>
                      <strong>Placeholders disponibles:</strong> {'{{valor}}'}, {'{{unidad}}'}, {'{{nombre}}'}, {'{{min}}'}, {'{{max}}'}.
                    </div>
                    <label style={{ fontSize: '0.85rem', fontWeight: 700, color: '#334155' }}>
                      {isEn ? 'Variable details (optional):' : 'Detalles de la variable y rango (opcional):'}
                    </label>
                    <input
                      type="text"
                      value={promptDetails}
                      onChange={(e) => setPromptDetails(e.target.value)}
                      placeholder="Ej. Temperatura de 0 a 50 °C"
                      style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem' }}
                    />
                  </>
                ) : (
                  <>
                    <div style={{ background: '#fef3c7', border: '1px solid #fde68a', borderRadius: '10px', padding: '10px 12px', fontSize: '0.83rem', color: '#92400e' }}>
                      <strong>Recuerda:</strong> cada dato depende de su <strong>clave JSON</strong> exacta que llega del sensor (ej. <code>tempf</code>, <code>humidity</code>).
                    </div>
                    <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 32px', gap: '8px', fontSize: '0.78rem', fontWeight: 700, color: '#475569', paddingRight: '4px' }}>
                      <span>Nombre visible (cómo se verá)</span>
                      <span>Clave JSON (cómo llega)</span>
                      <span></span>
                    </div>
                    <div style={{ maxHeight: '230px', overflowY: 'auto', display: 'flex', flexDirection: 'column', gap: '8px', paddingRight: '4px' }}>
                      {promptMultipleFields.map((field, idx) => (
                        <div key={idx} style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 32px', gap: '8px', alignItems: 'center' }}>
                          <input
                            type="text"
                            value={field.label}
                            onChange={(e) => {
                              const next = [...promptMultipleFields];
                              next[idx] = { ...next[idx], label: e.target.value };
                              setPromptMultipleFields(next);
                            }}
                            placeholder="Ej. Temperatura"
                            style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem', width: '100%', boxSizing: 'border-box' }}
                          />
                          <input
                            type="text"
                            value={field.jsonKey}
                            onChange={(e) => {
                              const next = [...promptMultipleFields];
                              next[idx] = { ...next[idx], jsonKey: e.target.value };
                              setPromptMultipleFields(next);
                            }}
                            placeholder="Ej. tempf"
                            style={{ padding: '8px 10px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.86rem', width: '100%', boxSizing: 'border-box' }}
                          />
                          {promptMultipleFields.length > 1 ? (
                            <button
                              type="button"
                              onClick={() => setPromptMultipleFields(promptMultipleFields.filter((_, i) => i !== idx))}
                              title="Quitar"
                              style={{ width: '30px', height: '30px', borderRadius: '6px', border: '1px solid #fecaca', background: '#fef2f2', color: '#dc2626', fontWeight: 700, cursor: 'pointer' }}
                            >
                              ×
                            </button>
                          ) : <span />}
                        </div>
                      ))}
                    </div>
                    <button
                      type="button"
                      onClick={() => setPromptMultipleFields([...promptMultipleFields, { label: '', jsonKey: '' }])}
                      style={{ alignSelf: 'flex-start', padding: '6px 12px', borderRadius: '8px', border: '1px dashed #2563eb', background: '#eff6ff', color: '#1d4ed8', fontSize: '0.82rem', fontWeight: 700, cursor: 'pointer' }}
                    >
                      + Agregar otra métrica
                    </button>
                    <p style={{ margin: 0, fontSize: '0.78rem', color: '#64748b', lineHeight: 1.4 }}>
                      <strong>Nota:</strong> El <em>Nombre visible</em> es la etiqueta que verá el usuario en la tarjeta KPI, y la <em>Clave JSON</em> es el nombre exacto del campo que envía el sensor (se insertará como <code>{'{{VALOR:clave_json}}'}</code> en el prompt). Mínimo 2 variables con nombres y claves JSON diferentes.
                    </p>
                    {promptStepError && (
                      <div style={{ background: '#fef2f2', border: '1px solid #fecaca', color: '#dc2626', borderRadius: '8px', padding: '8px 12px', fontSize: '0.82rem', fontWeight: 600 }}>
                        {promptStepError}
                      </div>
                    )}
                  </>
                )}
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
                  <button type="button" onClick={() => { setPromptStepError(''); setPromptStep(1); }} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>
                    {isEn ? 'Back' : 'Atrás'}
                  </button>
                  {(() => {
                    const allFilled = promptMultipleFields.length >= 2 && promptMultipleFields.every((f) => f.label.trim() && f.jsonKey.trim());
                    const labels = promptMultipleFields.map((f) => f.label.trim().toLowerCase());
                    const keys = promptMultipleFields.map((f) => f.jsonKey.trim().toLowerCase());
                    const noDupes = new Set(labels).size === labels.length && new Set(keys).size === keys.length;
                    const isMultipleValid = promptMode !== 'multi' || (allFilled && noDupes);
                    return (
                      <button
                        type="button"
                        disabled={!isMultipleValid}
                        title={!isMultipleValid ? 'No deben haber datos repetidos ni vacíos' : ''}
                        onClick={() => {
                          if (!isMultipleValid) return;
                          setPromptStepError('');
                          setPromptStep(3);
                        }}
                        style={{
                          padding: '8px 16px',
                          borderRadius: '8px',
                          border: 'none',
                          background: isMultipleValid ? '#2563eb' : '#94a3b8',
                          color: '#fff',
                          fontWeight: 700,
                          cursor: isMultipleValid ? 'pointer' : 'not-allowed',
                          opacity: isMultipleValid ? 1 : 0.45
                        }}
                      >
                        {isEn ? 'Next' : 'Siguiente'}
                      </button>
                    );
                  })()}
                </div>
              </div>
            )}

            {promptStep === 3 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <p style={{ margin: 0, fontSize: '0.92rem', color: '#334155', fontWeight: 600 }}>
                  {isEn ? 'Do you have a specific design? Reference image or text description:' : '¿Tienes un diseño específico? Elige si adjuntarás imagen o lo describirás en texto:'}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: '10px' }}>
                  <button
                    type="button"
                    onClick={() => setPromptDesignType('image')}
                    style={{ padding: '10px', borderRadius: '8px', border: promptDesignType === 'image' ? '2px solid #2563eb' : '1px solid #cbd5e1', background: promptDesignType === 'image' ? '#eff6ff' : '#fff', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {isEn ? 'Reference image' : 'Adjuntaré imagen en la IA'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromptDesignType('text')}
                    style={{ padding: '10px', borderRadius: '8px', border: promptDesignType === 'text' ? '2px solid #2563eb' : '1px solid #cbd5e1', background: promptDesignType === 'text' ? '#eff6ff' : '#fff', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {isEn ? 'Text description' : 'Describir en texto'}
                  </button>
                </div>
                <textarea
                  rows={3}
                  value={promptDesignText}
                  onChange={(e) => setPromptDesignText(e.target.value)}
                  placeholder={promptDesignType === 'image' ? 'Notas opcionales sobre la imagen que adjuntarás...' : 'Ej. Un velocímetro semicircular con aguja y colores verde, amarillo y rojo...'}
                  style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.9rem', resize: 'vertical' }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
                  <button type="button" onClick={() => setPromptStep(promptMode === 'single' ? 1 : 2)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>
                    {isEn ? 'Back' : 'Atrás'}
                  </button>
                  <button type="button" onClick={() => setPromptStep(4)} style={{ padding: '8px 16px', borderRadius: '8px', border: 'none', background: '#2563eb', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>
                    {isEn ? 'Generate Prompt' : 'Generar Prompt'}
                  </button>
                </div>
              </div>
            )}

            {promptStep === 4 && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: '12px' }}>
                <p style={{ margin: 0, fontSize: '0.88rem', color: '#334155', fontWeight: 600 }}>
                  {isEn ? 'Copy this prompt and paste it into ChatGPT, Gemini or Claude:' : 'Copia este prompt y pégalo en ChatGPT, Gemini o Claude:'}
                </p>
                <textarea
                  readOnly
                  rows={13}
                  value={buildInteractivePrompt()}
                  style={{ padding: '10px 12px', borderRadius: '8px', border: '1px solid #cbd5e1', fontSize: '0.82rem', background: '#f8fafc', fontFamily: 'monospace', resize: 'vertical' }}
                />
                <div style={{ display: 'flex', justifyContent: 'space-between', marginTop: '6px' }}>
                  <button type="button" onClick={() => setPromptStep(3)} style={{ padding: '8px 14px', borderRadius: '8px', border: '1px solid #cbd5e1', background: '#fff', cursor: 'pointer' }}>
                    {isEn ? 'Back' : 'Atrás'}
                  </button>
                  <button
                    type="button"
                    onClick={async () => {
                      await navigator.clipboard.writeText(buildInteractivePrompt());
                      setCopiedPrompt(true);
                      Swal.fire({ toast: true, position: 'top-end', showConfirmButton: false, timer: 2000, icon: 'success', title: isEn ? 'Prompt copied!' : '¡Prompt copiado!' });
                      setTimeout(() => setCopiedPrompt(false), 2000);
                      setShowPromptWizard(false);
                    }}
                    style={{ padding: '8px 18px', borderRadius: '8px', border: 'none', background: '#16a34a', color: '#fff', fontWeight: 700, cursor: 'pointer' }}
                  >
                    {isEn ? 'Copy Prompt' : 'Copiar Prompt'}
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
