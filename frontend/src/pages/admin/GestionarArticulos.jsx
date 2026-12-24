import { API_BASE_URL, fetchWithAuth } from '../../config/api';
import React, { useState, useEffect, useRef } from 'react';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';
import Swal from 'sweetalert2';
import { useLanguage } from '../../context/LanguageContext';
import { useSaving } from '../../context/SavingContext';
import { usePageTitle } from '../../hooks/usePageTitle';
import { formatExternalUrl } from '../../utils/urlUtils';
import { useUnsavedChangesWarning } from '../../hooks/useUnsavedChangesWarning';
import { checkWritePermission, checkSuperadminPermission } from '../../utils/rbac';
import iotGraficoLogo from '../../assets/IOT-GRAFICO.png';
import '../../styles/components/admin/GestionarArticulos.css';

const formatAcademicYear = (dateStr) => {
  if (!dateStr) return 'Manta, 2024';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'Manta, 2024';
  return `Manta, ${d.getFullYear()}`;
};

const formatAcademicAuthors = (autoresStr, isEn) => {
  if (!autoresStr || !autoresStr.trim()) return isEn ? 'Author: IoT Researcher' : 'Autor: Investigador IoT';
  const clean = autoresStr.trim();
  if (/^autores?:/i.test(clean)) return clean;
  const isMultiple = clean.includes(',') || clean.includes(';') || clean.toLowerCase().includes(' y ') || clean.toLowerCase().includes(' and ');
  const prefix = isMultiple ? (isEn ? 'Authors: ' : 'Autores: ') : (isEn ? 'Author: ' : 'Autor: ');
  return `${prefix}${clean}`;
};

const CustomItemsPerPageSelect = ({ value, onChange, options = [10, 20, 50], language = 'es' }) => {
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);

  useEffect(() => {
    const handleClickOutside = (e) => {
      if (containerRef.current && !containerRef.current.contains(e.target)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => document.removeEventListener('mousedown', handleClickOutside);
  }, []);

  const suffix = language === 'en' ? 'page' : 'pág';

  return (
    <div ref={containerRef} style={{ position: 'relative', display: 'inline-block' }}>
      <button
        type="button"
        onClick={() => setOpen(!open)}
        style={{
          display: 'inline-flex',
          alignItems: 'center',
          gap: '6px',
          padding: '6px 12px',
          borderRadius: '8px',
          border: '1px solid #cbd5e1',
          background: '#ffffff',
          color: '#1e293b',
          fontSize: '0.82rem',
          fontWeight: '700',
          cursor: 'pointer',
          boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
          transition: 'all 0.2s ease',
          outline: 'none'
        }}
      >
        <span>{value} / {suffix}</span>
        <svg
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2.5"
          width="12"
          height="12"
          style={{ transform: open ? 'rotate(180deg)' : 'rotate(0deg)', transition: 'transform 0.2s ease' }}
        >
          <polyline points="6 9 12 15 18 9" />
        </svg>
      </button>

      {open && (
        <div
          style={{
            position: 'absolute',
            bottom: '100%',
            right: 0,
            marginBottom: '6px',
            background: '#ffffff',
            border: '1px solid #e2e8f0',
            borderRadius: '10px',
            boxShadow: '0 10px 25px rgba(15, 23, 42, 0.15)',
            padding: '4px',
            minWidth: '110px',
            zIndex: 1000
          }}
        >
          {options.map((opt) => {
            const isSelected = Number(opt) === Number(value);
            return (
              <div
                key={opt}
                onClick={() => {
                  onChange(Number(opt));
                  setOpen(false);
                }}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'space-between',
                  width: '100%',
                  padding: '7px 10px',
                  borderRadius: '6px',
                  background: isSelected ? 'rgba(37, 99, 235, 0.08)' : 'transparent',
                  color: isSelected ? '#1e40af' : '#334155',
                  fontWeight: isSelected ? '800' : '600',
                  fontSize: '0.82rem',
                  cursor: 'pointer',
                  textAlign: 'left',
                  transition: 'background 0.15s ease',
                  boxSizing: 'border-box'
                }}
                onMouseEnter={(e) => {
                  if (!isSelected) e.currentTarget.style.background = '#f8fafc';
                }}
                onMouseLeave={(e) => {
                  if (!isSelected) e.currentTarget.style.background = 'transparent';
                }}
              >
                <span>{opt} / {suffix}</span>
                {isSelected && (
                  <svg viewBox="0 0 24 24" fill="none" stroke="#1e40af" strokeWidth="3" width="12" height="12">
                    <polyline points="20 6 9 17 4 12" />
                  </svg>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default function GestionarArticulos() {
  const { t, language, triggerContentLoading } = useLanguage();
  const { showSaving, hideSaving } = useSaving();
  usePageTitle({ es: 'Gestionar Artículos', en: 'Manage Articles' }, 'Admin · IoT ULEAM');
  const [articulos, setArticulos] = useState([]);
  const [mostrarFormulario, setMostrarFormulario] = useState(false);

  const isFirstFormMount = useRef(true);
  useEffect(() => {
    if (isFirstFormMount.current) {
      isFirstFormMount.current = false;
      return;
    }
    triggerContentLoading();
  }, [mostrarFormulario]);
  const [busqueda, setBusqueda] = useState('');
  const [guardando, setGuardando] = useState(false);

  useEffect(() => {
    if (guardando) {
      showSaving();
    } else {
      hideSaving();
    }
  }, [guardando, showSaving, hideSaving]);

  // Seleccion masiva
  const [selectedIds, setSelectedIds] = useState([]);

  // Filtros lista
  const [filtroEstado, setFiltroEstado] = useState(null);
  const [filtroTipo, setFiltroTipo] = useState(null);
  const [orden, setOrden] = useState(null);
  const [showEstadoPanel, setShowEstadoPanel] = useState(false);
  const [showTipoPanel, setShowTipoPanel] = useState(false);
  const [showOrdenPanel, setShowOrdenPanel] = useState(false);

  // Form Fields State
  const [editandoId, setEditandoId] = useState(null);
  const [tipoRegistro, setTipoRegistro] = useState('PDF'); // 'PDF' (archivo) o 'Enlace'
  const [titulo, setTitulo] = useState('');
  const [autores, setAutores] = useState('');
  const [revista, setRevista] = useState('Universidad Laica Eloy Alfaro de Manabí (ULEAM)');
  const [lugar, setLugar] = useState('Manta');
  const [anio, setAnio] = useState(String(new Date().getFullYear()));
  const [urlPdf, setUrlPdf] = useState('');
  const [estado, setEstado] = useState('Publicado');

  // Estado de la Portada Opcional del Artículo
  const [archivoPortada, setArchivoPortada] = useState(null);
  const [portadaBase64, setPortadaBase64] = useState('');
  const [portadaBlobUrl, setPortadaBlobUrl] = useState('');
  const [imagenPortadaActual, setImagenPortadaActual] = useState('');
  const [eliminarPortada, setEliminarPortada] = useState(false);
  const portadaInputRef = useRef(null);

  // Estado del archivo PDF
  const [archivoPdf, setArchivoPdf] = useState(null);
  const [archivoPdfNombre, setArchivoPdfNombre] = useState('');
  const [archivoPdfSize, setArchivoPdfSize] = useState('');
  const [pdfBlobUrl, setPdfBlobUrl] = useState('');
  const [isDragging, setIsDragging] = useState(false);
  const fileInputRef = useRef(null);

  // Estados de Paginación
  const [currentPage, setCurrentPage] = useState(1);
  const [itemsPerPage, setItemsPerPage] = useState(10);

  const { pageNum } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const navigate = useNavigate();

  useEffect(() => {
    if (pageNum) {
      const parsed = parseInt(pageNum, 10);
      if (!isNaN(parsed) && parsed > 0) {
        setCurrentPage(parsed);
      }
    } else {
      setCurrentPage(1);
    }
  }, [pageNum]);

  // Sincronizar formulario de artículos con parámetros de búsqueda de la URL (?accion=crear o ?editar=id)
  useEffect(() => {
    const accion = searchParams.get('accion');
    const editarIdParam = searchParams.get('editar');

    if (accion === 'crear') {
      if (!checkWritePermission()) {
        setSearchParams({});
        return;
      }
      limpiarFormulario();
      setMostrarFormulario(true);
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } else if (editarIdParam && articulos.length > 0) {
      if (!checkWritePermission()) {
        setSearchParams({});
        return;
      }
      const target = articulos.find(a => String(a.id) === String(editarIdParam));
      if (target) {
        setEditandoId(target.id);
        const isExtLink = target.tipo_registro === 'Enlace' || (target.url_pdf && target.url_pdf.startsWith('http') && !target.url_pdf.includes('/uploads/pdf/'));
        setTipoRegistro(isExtLink ? 'Enlace' : 'PDF');
        setTitulo(target.titulo || '');
        setAutores(target.autores || '');
        setRevista(target.revista || 'Universidad Laica Eloy Alfaro de Manabí (ULEAM)');
        setLugar(target.lugar || 'Manta');
        setAnio(target.anio || (target.created_at ? String(new Date(target.created_at).getFullYear()) : String(new Date().getFullYear())));
        setUrlPdf(target.url_pdf || '');
        setEstado(target.estado || 'Publicado');
        setImagenPortadaActual(target.imagen_portada || '');
        setArchivoPortada(null);
        setPortadaBase64('');
        setPortadaBlobUrl('');
        setEliminarPortada(false);
        setArchivoPdf(null);
        setArchivoPdfNombre('');
        setArchivoPdfSize('');
        setPdfBlobUrl('');
        setMostrarFormulario(true);
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }
    } else if (!accion && !editarIdParam) {
      setMostrarFormulario(false);
      limpiarFormulario();
    }
  }, [searchParams, articulos]);

  const cambiarPagina = (p) => {
    setCurrentPage(p);
    const langPrefix = language === 'en' ? '/en' : '/es';
    const articlesPath = language === 'en' ? 'articles' : 'articulos';
    if (p === 1) {
      navigate(`${langPrefix}/admin/${articlesPath}`);
    } else {
      navigate(`${langPrefix}/admin/${articlesPath}/page/${p}`);
    }
  };

  // Load articles on mount
  const cargarArticulos = () => {
    fetchWithAuth(`${API_BASE_URL}/articulos`)
      .then(res => {
        if (!res.ok) throw new Error("Network response error");
        return res.json();
      })
      .then(data => {
        if (Array.isArray(data)) {
          setArticulos(data);
        }
      })
      .catch(err => {
        console.error("Error fetching articles:", err);
      });
  };

  useEffect(() => {
    cargarArticulos();
  }, []);

  // Alerta de cambios pendientes al intentar recargar, retroceder o navegar
  useUnsavedChangesWarning(mostrarFormulario);

  // Cerrar popovers al hacer clic fuera
  useEffect(() => {
    const handleOutside = (e) => {
      if (!e.target.closest('.art-filter-group-estado')) setShowEstadoPanel(false);
      if (!e.target.closest('.art-filter-group-tipo')) setShowTipoPanel(false);
      if (!e.target.closest('.art-filter-group-orden')) setShowOrdenPanel(false);
    };
    document.addEventListener('click', handleOutside);
    return () => document.removeEventListener('click', handleOutside);
  }, []);

  const textoEstado = () => {
    if (filtroEstado === 'Publicado') return t("manage_articles.status_published", "Publicado");
    if (filtroEstado === 'Borrador') return t("manage_articles.status_draft", "Borrador");
    return t("manage_news.col_status", "Estado");
  };

  const textoTipo = () => {
    if (filtroTipo === 'PDF') return language === 'en' ? 'PDF File' : 'Archivo PDF';
    if (filtroTipo === 'Enlace') return language === 'en' ? 'External Link' : 'Enlace externo';
    return language === 'en' ? 'Type' : 'Tipo';
  };

  const textoOrden = () => {
    if (orden === 'asc') return language === 'en' ? 'Oldest first' : 'Más antiguos';
    if (orden === 'desc') return language === 'en' ? 'Newest first' : 'Más recientes';
    if (orden === 'name_asc') return language === 'en' ? 'Title (A-Z)' : 'Título (A-Z)';
    if (orden === 'name_desc') return language === 'en' ? 'Title (Z-A)' : 'Título (Z-A)';
    return language === 'en' ? 'Sort' : 'Ordenar';
  };

  // Resetear página actual y selección al cambiar filtros o búsqueda
  useEffect(() => {
    setCurrentPage(1);
    setSelectedIds([]);
  }, [busqueda, filtroEstado, filtroTipo, orden]);

  const articulosFiltrados = articulos
    .filter(art => {
      const query = busqueda.toLowerCase().trim();
      const matchQuery = !query || (
        (art.titulo && art.titulo.toLowerCase().includes(query)) ||
        (art.autores && art.autores.toLowerCase().includes(query)) ||
        (art.revista && art.revista.toLowerCase().includes(query))
      );
      const matchEstado = !filtroEstado || art.estado === filtroEstado;
      const matchTipo = !filtroTipo || (
        filtroTipo === 'Enlace' 
          ? (art.tipo_registro === 'Enlace' || (art.url_pdf && art.url_pdf.startsWith('http') && !art.url_pdf.includes('/uploads/pdf/')))
          : (art.tipo_registro === 'PDF' || (art.url_pdf && art.url_pdf.includes('/uploads/pdf/')) || art.tipo_registro === 'Completo' || art.tipo_registro === 'articulo')
      );
      return matchQuery && matchEstado && matchTipo;
    })
    .sort((a, b) => {
      if (orden === 'name_asc') return (a.titulo || '').localeCompare(b.titulo || '');
      if (orden === 'name_desc') return (b.titulo || '').localeCompare(a.titulo || '');
      if (orden === 'asc') return Number(a.id) - Number(b.id);
      return Number(b.id) - Number(a.id);
    });

  const totalPages = Math.ceil(articulosFiltrados.length / itemsPerPage) || 1;
  const startIndex = (currentPage - 1) * itemsPerPage;
  const articulosPaginados = articulosFiltrados.slice(startIndex, startIndex + itemsPerPage);

  const formatFileSize = (bytes) => {
    if (!bytes) return '0 B';
    const k = 1024;
    const sizes = ['B', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  };

  const procesarArchivoPdf = (file) => {
    if (!file) return;

    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      Swal.fire({
        icon: 'error',
        title: language === 'en' ? 'Invalid File' : 'Archivo no válido',
        text: language === 'en' ? 'Please upload a valid PDF document (.pdf).' : 'Por favor selecciona un documento en formato PDF (.pdf).',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    if (file.size > 50 * 1024 * 1024) {
      Swal.fire({
        icon: 'error',
        title: language === 'en' ? 'File Too Large' : 'Archivo demasiado pesado',
        text: language === 'en' ? 'The PDF file size must be less than 50MB.' : 'El documento PDF no debe superar los 50MB.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    setArchivoPdf(file);
    setArchivoPdfNombre(file.name);
    setArchivoPdfSize(formatFileSize(file.size));
    const blob = URL.createObjectURL(file);
    setPdfBlobUrl(blob);
  };

  const handleFileChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      procesarArchivoPdf(file);
    }
  };

  const handleDragOver = (e) => {
    e.preventDefault();
    setIsDragging(true);
  };

  const handleDragLeave = (e) => {
    e.preventDefault();
    setIsDragging(false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files[0];
    if (file) {
      procesarArchivoPdf(file);
    }
  };

  const quitarArchivoPdf = () => {
    setArchivoPdf(null);
    setArchivoPdfNombre('');
    setArchivoPdfSize('');
    if (pdfBlobUrl) {
      URL.revokeObjectURL(pdfBlobUrl);
      setPdfBlobUrl('');
    }
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const procesarArchivoPortada = (file) => {
    if (!file) return;

    const isImg = file.type.startsWith('image/') || /\.(jpe?g|png|webp|jfif|avif|bmp|gif|svg)$/i.test(file.name);
    if (!isImg) {
      Swal.fire({
        icon: 'error',
        title: language === 'en' ? 'Invalid Image' : 'Imagen no válida',
        text: language === 'en' ? 'Please select a valid image file.' : 'Por favor selecciona un archivo de imagen válido.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    if (file.size > 20 * 1024 * 1024) {
      Swal.fire({
        icon: 'error',
        title: language === 'en' ? 'Image Too Large' : 'Imagen demasiado pesada',
        text: language === 'en' ? 'The image size must be less than 20MB.' : 'La imagen no debe superar los 20MB.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    if (portadaBlobUrl) {
      URL.revokeObjectURL(portadaBlobUrl);
    }

    const reader = new FileReader();
    reader.onload = (e) => {
      const rawDataUrl = e.target.result;
      // Para SVG o GIF, mantenerlo sin alterar
      if (file.type === 'image/svg+xml' || file.type === 'image/gif' || /\.svg$/i.test(file.name)) {
        setPortadaBase64(rawDataUrl);
        setPortadaBlobUrl(rawDataUrl);
        setArchivoPortada(file);
        setEliminarPortada(false);
        return;
      }

      // Para el resto de imágenes, optimizar mediante Canvas para evitar cualquier límite de tamaño del servidor
      const img = new Image();
      img.onload = () => {
        const MAX_DIM = 2000;
        let width = img.width;
        let height = img.height;

        if (width > MAX_DIM || height > MAX_DIM) {
          if (width > height) {
            height = Math.round((height * MAX_DIM) / width);
            width = MAX_DIM;
          } else {
            width = Math.round((width * MAX_DIM) / height);
            height = MAX_DIM;
          }
        }

        const canvas = document.createElement('canvas');
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, 0, 0, width, height);

        let optimizedDataUrl = canvas.toDataURL('image/webp', 0.92);
        if (!optimizedDataUrl.startsWith('data:image/webp')) {
          optimizedDataUrl = canvas.toDataURL('image/jpeg', 0.92);
        }

        setPortadaBase64(optimizedDataUrl);
        setPortadaBlobUrl(optimizedDataUrl);
        setArchivoPortada(file);
        setEliminarPortada(false);
      };
      img.onerror = () => {
        setPortadaBase64(rawDataUrl);
        setPortadaBlobUrl(rawDataUrl);
        setArchivoPortada(file);
        setEliminarPortada(false);
      };
      img.src = rawDataUrl;
    };
    reader.readAsDataURL(file);
  };

  const handlePortadaChange = (e) => {
    const file = e.target.files[0];
    if (file) {
      procesarArchivoPortada(file);
    }
  };

  const quitarPortada = () => {
    setArchivoPortada(null);
    setPortadaBase64('');
    if (portadaBlobUrl) {
      URL.revokeObjectURL(portadaBlobUrl);
      setPortadaBlobUrl('');
    }
    setImagenPortadaActual('');
    setEliminarPortada(true);
    if (portadaInputRef.current) {
      portadaInputRef.current.value = '';
    }
  };

  const handleSubmit = (e) => {
    e.preventDefault();

    if (!titulo.trim() || !autores.trim()) {
      Swal.fire({
        icon: 'warning',
        title: language === 'en' ? 'Required Fields' : 'Campos Obligatorios',
        text: language === 'en' ? 'Please complete the title and authors.' : 'Por favor, completa el título y los autores del artículo.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    if (tipoRegistro === 'PDF' && !archivoPdf && !urlPdf) {
      Swal.fire({
        icon: 'warning',
        title: language === 'en' ? 'PDF Required' : 'Archivo PDF Requerido',
        text: language === 'en' ? 'Please upload a PDF document for this article.' : 'Por favor, sube el archivo PDF del artículo.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    if (tipoRegistro === 'Enlace' && !urlPdf.trim()) {
      Swal.fire({
        icon: 'warning',
        title: language === 'en' ? 'Link Required' : 'Enlace Requerido',
        text: language === 'en' ? 'Please enter the external repository or website URL.' : 'Por favor, ingresa el enlace web del repositorio o artículo.',
        confirmButtonColor: '#2563eb'
      });
      return;
    }

    setGuardando(true);

    const formData = new FormData();
    formData.append('tipo_registro', tipoRegistro);
    formData.append('titulo', titulo.trim());
    formData.append('autores', autores.trim());
    formData.append('revista', revista.trim());
    formData.append('lugar', lugar.trim() || 'Manta');
    formData.append('anio', anio.trim() || String(new Date().getFullYear()));
    formData.append('estado', estado);

    // Portada opcional: enviar portada_base64 optimizada o archivo
    if (portadaBase64) {
      formData.append('portada_base64', portadaBase64);
    } else if (archivoPortada) {
      formData.append('archivo_portada', archivoPortada);
    } else if (eliminarPortada) {
      formData.append('eliminar_portada', '1');
    }

    if (tipoRegistro === 'PDF') {
      if (archivoPdf) {
        formData.append('archivo_pdf', archivoPdf);
      } else if (urlPdf) {
        formData.append('url_pdf', urlPdf);
      }
    } else {
      formData.append('url_pdf', urlPdf.trim());
    }

    const endpoint = editandoId
      ? `${API_BASE_URL}/articulos/${editandoId}`
      : `${API_BASE_URL}/articulos`;

    fetchWithAuth(endpoint, {
      method: 'POST',
      body: formData
    })
      .then(async res => {
        if (!res.ok) {
          const errData = await res.json().catch(() => null);
          console.error("Server error response:", errData);
          let errorMsg = errData?.message || "Server error";
          if (errData?.errors) {
            const details = Object.values(errData.errors).flat().join(' ');
            if (details) errorMsg = details;
          }
          throw new Error(errorMsg);
        }
        return res.json();
      })
      .then(() => {
        Swal.fire({
          icon: 'success',
          title: editandoId 
            ? (language === 'en' ? 'Article Updated!' : '¡Artículo Actualizado!') 
            : (language === 'en' ? 'Article Registered!' : '¡Artículo Registrado!'),
          text: editandoId
            ? (language === 'en' ? 'Changes and files have been saved successfully.' : 'Los cambios y archivos se han guardado con éxito.')
            : (language === 'en' ? 'The scientific article has been added to the repository.' : 'El artículo científico ha sido añadido al repositorio.'),
          confirmButtonColor: '#2563eb',
          timer: 2200
        });
        limpiarFormulario();
        cargarArticulos();
        setSearchParams({});
      })
      .catch(err => {
        console.error("Error saving article:", err);
        Swal.fire({
          icon: 'error',
          title: language === 'en' ? 'Error' : 'Error al guardar',
          text: err.message || (language === 'en' ? 'Could not save the article. Please verify the file and try again.' : 'No se pudo guardar el artículo. Por favor verifica el archivo y vuelve a intentarlo.'),
          confirmButtonColor: '#2563eb'
        });
      })
      .finally(() => {
        setGuardando(false);
      });
  };

  const cargarEdicion = (art) => {
    if (!checkWritePermission()) return;
    setSearchParams({ editar: String(art.id) });
  };

  const toggleSelectAll = () => {
    if (articulosFiltrados.length === 0) return;
    const allSelected = articulosFiltrados.every(a => selectedIds.includes(a.id));
    if (allSelected) {
      setSelectedIds([]);
    } else {
      setSelectedIds(articulosFiltrados.map(a => a.id));
    }
  };

  const toggleSelectOne = (id) => {
    if (selectedIds.includes(id)) {
      setSelectedIds(selectedIds.filter(i => i !== id));
    } else {
      setSelectedIds([...selectedIds, id]);
    }
  };

  const ejecutarTruncateGlobalArticulos = async () => {
    if (!checkSuperadminPermission()) return;
    const resConfirm = await Swal.fire({
      title: isEn ? 'TRUNCATE ALL DATA?' : '¿VACIAR (TRUNCATE) TODOS LOS DATOS?',
      html: isEn
        ? '<b>SECURITY WARNING!</b><br/>This action will execute a <b>TRUNCATE</b> permanently deleting all data from the database.<br/><br/>Do you wish to continue?'
        : '<b>¡ADVERTENCIA DE SEGURIDAD!</b><br/>Esta acción ejecutará una orden <b>TRUNCATE</b> eliminando de forma permanente todos los datos de la base de datos.<br/><br/>¿Deseas continuar?',
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#b91c1c',
      cancelButtonColor: '#374151',
      confirmButtonText: isEn ? 'Yes, TRUNCATE ALL' : 'Sí, VACIAR TODO EL SISTEMA',
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
    });

    if (!resConfirm.isConfirmed) return;

    try {
      const res = await fetchWithAuth(`${API_BASE_URL}/articulos/truncate`, {
        method: 'DELETE',
        headers: { 'Content-Type': 'application/json' }
      });
      const data = await res.json();

      if (res.ok && data.success) {
        setArticulos([]);
        setSelectedIds([]);
        Swal.fire({
          icon: 'success',
          title: isEn ? 'Articles Truncated!' : '¡Artículos Vaciados (TRUNCATE)!',
          text: isEn ? 'All data has been permanently deleted from the database.' : 'Todos los datos han sido eliminados de forma permanente de la base de datos.',
          confirmButtonColor: '#ff9f1c'
        });
        cargarArticulos();
      } else {
        throw new Error(data.error || data.message || 'Error');
      }
    } catch (err) {
      console.error("Error truncating articles:", err);
      Swal.fire({
        icon: 'error',
        title: isEn ? 'Error' : 'Error al vaciar',
        text: err.message || (isEn ? 'Could not truncate articles table.' : 'No se pudo vaciar la tabla de artículos.'),
        confirmButtonColor: '#ff9f1c'
      });
    }
  };

  const handleDeleteSelected = () => {
    if (!checkWritePermission()) return;
    if (selectedIds.length === 0) return;
    const count = selectedIds.length;
    Swal.fire({
      title: isEn ? `Delete ${count} Selected Articles?` : `¿Eliminar ${count} Artículos Seleccionados?`,
      text: isEn
        ? `Are you sure you want to delete the ${count} selected articles and their files? This will execute a DELETE for each selected record.`
        : `¿Estás seguro de que deseas eliminar los ${count} artículos seleccionados y sus archivos del servidor? Esta acción ejecutará la eliminación (DELETE) de los registros seleccionados.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#4b5563',
      confirmButtonText: isEn ? `Yes, delete (${count})` : `Sí, eliminar (${count})`,
      cancelButtonText: isEn ? 'Cancel' : 'Cancelar'
    }).then(async (result) => {
      if (result.isConfirmed) {
        try {
          const res = await fetchWithAuth(`${API_BASE_URL}/articulos/bulk-delete`, {
            method: 'DELETE',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ids: selectedIds })
          });
          const data = await res.json().catch(() => ({}));
          if (res.ok && data.success !== false && !data.error) {
            Swal.fire({
              icon: 'success',
              title: isEn ? 'Articles Deleted' : 'Artículos Eliminados',
              text: data.message || (isEn ? 'Selected articles and their files have been removed.' : 'Los artículos seleccionados y sus archivos han sido eliminados correctamente.'),
              timer: 2000,
              showConfirmButton: false,
              toast: true,
              position: 'top-end'
            });
            setSelectedIds([]);
            cargarArticulos();
          } else {
            Swal.fire({
              icon: 'error',
              title: isEn ? 'Cannot Delete' : 'No se puede eliminar',
              text: data.error || data.message || (isEn ? 'Could not delete selected articles.' : 'No se pudieron eliminar los artículos seleccionados.'),
              confirmButtonColor: '#2563eb'
            });
          }
        } catch (err) {
          Swal.fire({
            icon: 'error',
            title: isEn ? 'Network Error' : 'Error de Red',
            text: err.message || (isEn ? 'Could not delete selected articles.' : 'No se pudieron eliminar los artículos seleccionados.'),
            confirmButtonColor: '#2563eb'
          });
        }
      }
    });
  };

  const eliminarArticulo = (id) => {
    if (!checkWritePermission()) return;
    const art = articulos.find(a => a.id === id);
    Swal.fire({
      title: '¿Estás seguro?',
      text: `Esta acción eliminará de forma permanente el artículo "${art?.titulo}" y su documento PDF asociado del servidor.`,
      icon: 'warning',
      showCancelButton: true,
      confirmButtonColor: '#ef4444',
      cancelButtonColor: '#4b5563',
      confirmButtonText: 'Sí, eliminar artículo',
      cancelButtonText: 'Cancelar'
    }).then((result) => {
      if (result.isConfirmed) {
        fetchWithAuth(`${API_BASE_URL}/articulos/${id}`, {
          method: 'DELETE'
        })
          .then(async res => {
            const data = await res.json().catch(() => ({}));
            if (!res.ok || data.success === false || data.error) {
              Swal.fire({
                icon: 'error',
                title: isEn ? 'Cannot Delete' : 'No se puede eliminar',
                text: data.error || data.message || (isEn ? 'Could not delete article.' : 'No se pudo eliminar el artículo.'),
                confirmButtonColor: '#2563eb'
              });
              return;
            }
            return data;
          })
          .then((data) => {
            if (!data) return;
            Swal.fire({
              icon: 'success',
              title: 'Artículo Eliminado',
              text: 'El artículo ha sido eliminado del servidor correctamente.',
              timer: 2000,
              showConfirmButton: false,
              toast: true,
              position: 'top-end'
            });
            setSelectedIds(prev => prev.filter(i => i !== id));
            cargarArticulos();
            if (editandoId === id) {
              setSearchParams({});
            }
          })
          .catch(err => {
            console.error("Error deleting article:", err);
            Swal.fire({
              icon: 'error',
              title: 'Error al Eliminar',
              text: err.message || 'No se pudo eliminar el artículo. Inténtalo de nuevo.',
              confirmButtonColor: '#2563eb'
            });
          });
      }
    });
  };

  const limpiarFormulario = () => {
    setEditandoId(null);
    setTipoRegistro('PDF');
    setTitulo('');
    setAutores('');
    setRevista('Universidad Laica Eloy Alfaro de Manabí (ULEAM)');
    setLugar('Manta');
    setAnio(String(new Date().getFullYear()));
    setUrlPdf('');
    setEstado('Publicado');
    quitarArchivoPdf();
    setArchivoPortada(null);
    setPortadaBase64('');
    if (portadaBlobUrl) {
      URL.revokeObjectURL(portadaBlobUrl);
      setPortadaBlobUrl('');
    }
    setImagenPortadaActual('');
    setEliminarPortada(false);
    if (portadaInputRef.current) {
      portadaInputRef.current.value = '';
    }
  };

  const abrirFormulario = () => {
    if (!checkWritePermission()) return;
    setSearchParams({ accion: 'crear' });
  };

  const isEn = language === 'en';

  const cerrarFormulario = () => {
    const tieneCambios = titulo.trim() !== '' || autores.trim() !== '' || archivoPdf !== null || urlPdf.trim() !== '';
    
    if (tieneCambios || editandoId !== null) {
      Swal.fire({
        title: t("common.discard_title", isEn ? "Discard changes?" : "¿Descartar cambios?"),
        text: t("common.discard_text", isEn ? "There are unsaved form data. If you leave, unsaved changes will be lost." : "Hay datos en el formulario. Si sales, se perderán los cambios no guardados."),
        icon: 'warning',
        showCancelButton: true,
        confirmButtonColor: '#ef4444',
        cancelButtonColor: '#4b5563',
        confirmButtonText: t("common.yes_exit", isEn ? "Yes, leave" : "Sí, salir"),
        cancelButtonText: t("common.keep_editing", isEn ? "Keep editing" : "Seguir editando")
      }).then((result) => {
        if (result.isConfirmed) {
          limpiarFormulario();
          setSearchParams({});
        }
      });
    } else {
      setSearchParams({});
    }
  };

  // URL para previsualizar el PDF en el panel derecho o abrir
  const activePdfUrl = pdfBlobUrl || (urlPdf ? formatExternalUrl(urlPdf) : '');

  return (
    <div className="articles-container">
      {/* CABECERA — solo visible en modo formulario */}
      {mostrarFormulario && (
        <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '2rem', flexWrap: 'wrap', gap: '1rem' }}>
          <div>
            <h2 className="articles-title">
              {editandoId ? (isEn ? 'Edit Scientific Article' : 'Editar Artículo Científico') : (isEn ? 'Register Scientific Article' : 'Registrar Artículo Científico')}
            </h2>
            <p className="articles-subtitle">
              {isEn ? 'Upload the PDF document and set essential research metadata.' : 'Sube el documento PDF del artículo y define los datos principales de la investigación.'}
            </p>
          </div>

          <button onClick={cerrarFormulario} className="art-btn-back">
            {isEn ? '← Back to Repository' : '← Volver al Repositorio'}
          </button>
        </div>
      )}

      {mostrarFormulario ? (
        /* DUAL PANE LAYOUT: FORM + REAL-TIME CARD PREVIEW */
        <div className="articles-split-layout">
          {/* LEFT COLUMN: EDITING FORM */}
          <div className="articles-section-box">
            <form onSubmit={handleSubmit} className="article-form">

              {/* Selector de Modalidad */}
              <div className="form-field" style={{ backgroundColor: '#f8fafc', padding: '1rem', borderRadius: '12px', border: '1px solid #e2e8f0', marginBottom: '0.25rem' }}>
                <label className="articles-label" style={{ color: '#0f2c59', fontSize: '0.8rem' }}>{isEn ? 'REGISTRATION MODE' : 'MODALIDAD DE REGISTRO'}</label>
                <div style={{ display: 'flex', gap: '2rem', marginTop: '0.5rem', flexWrap: 'wrap' }}>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', fontWeight: '700', color: '#334155' }}>
                    <input
                      type="radio"
                      name="tipoRegistro"
                      value="PDF"
                      checked={tipoRegistro === 'PDF'}
                      onChange={() => setTipoRegistro('PDF')}
                      style={{ transform: 'scale(1.15)', cursor: 'pointer' }}
                    />
                    <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.5" width="16" height="16">
                      <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                      <polyline points="14 2 14 8 20 8" />
                      <line x1="12" y1="18" x2="12" y2="12" />
                      <line x1="9" y1="15" x2="15" y2="15" />
                    </svg>
                    {isEn ? 'Upload PDF Document' : 'Subir Archivo PDF'}
                  </label>
                  <label style={{ display: 'flex', alignItems: 'center', gap: '8px', cursor: 'pointer', fontSize: '0.88rem', fontWeight: '700', color: '#334155' }}>
                    <input
                      type="radio"
                      name="tipoRegistro"
                      value="Enlace"
                      checked={tipoRegistro === 'Enlace'}
                      onChange={() => setTipoRegistro('Enlace')}
                      style={{ transform: 'scale(1.15)', cursor: 'pointer' }}
                    />
                    <svg viewBox="0 0 24 24" fill="none" stroke="#059669" strokeWidth="2.5" width="16" height="16">
                      <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                      <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                    </svg>
                    {isEn ? 'External Repository Link (URL)' : 'Enlace Externo / Repositorio'}
                  </label>
                </div>
              </div>

              {/* CARGA DE ARCHIVO PDF */}
              {tipoRegistro === 'PDF' && (
                <div className="form-field" style={{ marginBottom: '0.5rem' }}>
                  <label className="articles-label">
                    {isEn ? 'PDF Document * (Stored in server uploads/pdf)' : 'Documento PDF * (Guardado en uploads/pdf del servidor)'}
                  </label>
                  
                  <input
                    type="file"
                    ref={fileInputRef}
                    accept=".pdf,application/pdf"
                    onChange={handleFileChange}
                    style={{ display: 'none' }}
                  />

                  {/* ZONA DE ARRASTRE Y SOLTADO */}
                  <div
                    onDragOver={handleDragOver}
                    onDragLeave={handleDragLeave}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current && fileInputRef.current.click()}
                    style={{
                      border: isDragging ? '2px dashed #2563eb' : '2px dashed #cbd5e1',
                      backgroundColor: isDragging ? '#eff6ff' : '#f8fafc',
                      borderRadius: '12px',
                      padding: '1.75rem 1.5rem',
                      textAlign: 'center',
                      cursor: 'pointer',
                      transition: 'all 0.2s ease',
                      display: 'flex',
                      flexDirection: 'column',
                      alignItems: 'center',
                      gap: '0.75rem'
                    }}
                  >
                    <div style={{
                      width: '48px',
                      height: '48px',
                      borderRadius: '50%',
                      backgroundColor: '#fee2e2',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center'
                    }}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="#dc2626" strokeWidth="2.2" width="26" height="26">
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                        <path d="M9 13h6" />
                        <path d="M9 17h4" />
                      </svg>
                    </div>

                    <div>
                      <div style={{ fontWeight: '800', fontSize: '0.95rem', color: '#1e293b' }}>
                        {archivoPdfNombre 
                          ? (isEn ? 'Replace selected PDF' : 'Reemplazar archivo PDF') 
                          : (isEn ? 'Drag and drop your PDF here or click to browse' : 'Arrastra y suelta tu archivo PDF aquí o haz clic')}
                      </div>
                      <div style={{ fontSize: '0.8rem', color: '#64748b', marginTop: '4px' }}>
                        {isEn ? 'Accepted formats: .PDF (Max 50MB)' : 'Formatos aceptados: .PDF (Máximo 50MB)'}
                      </div>
                    </div>
                  </div>

                  {/* TARJETA DEL ARCHIVO SELECCIONADO LOCALMENTE */}
                  {archivoPdf && (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.75rem 1rem',
                      backgroundColor: '#eff6ff',
                      border: '1px solid #bfdbfe',
                      borderRadius: '10px',
                      marginTop: '0.5rem'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.5" width="20" height="20" style={{ flexShrink: 0 }}>
                          <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                        <div style={{ overflow: 'hidden' }}>
                          <div style={{ fontWeight: '700', fontSize: '0.85rem', color: '#1e3a8a', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {archivoPdfNombre}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#3b82f6' }}>
                            {archivoPdfSize} • {isEn ? 'Ready to upload' : 'Listo para subir al guardar'}
                          </div>
                        </div>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        {pdfBlobUrl && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                              window.open(pdfBlobUrl, '_blank', 'noopener,noreferrer');
                            }}
                            style={{
                              background: 'none',
                              border: 'none',
                              color: '#2563eb',
                              fontWeight: '700',
                              fontSize: '0.8rem',
                              textDecoration: 'underline',
                              cursor: 'pointer'
                            }}
                          >
                            {isEn ? 'Preview ↗' : 'Ver PDF ↗'}
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={quitarArchivoPdf}
                          style={{
                            background: 'none',
                            border: 'none',
                            color: '#dc2626',
                            cursor: 'pointer',
                            fontWeight: '800',
                            fontSize: '1.2rem',
                            padding: '4px 8px',
                            lineHeight: 1
                          }}
                          title={isEn ? 'Remove file' : 'Quitar archivo'}
                        >
                          ×
                        </button>
                      </div>
                    </div>
                  )}

                  {/* INDICADOR DE ARCHIVO YA ALMACENADO EN EL SERVIDOR (MODO EDICIÓN) */}
                  {!archivoPdf && editandoId && urlPdf && (
                    <div style={{
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      padding: '0.75rem 1rem',
                      backgroundColor: '#f0fdf4',
                      border: '1px solid #bbf7d0',
                      borderRadius: '10px',
                      marginTop: '0.5rem'
                    }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', overflow: 'hidden' }}>
                        <svg viewBox="0 0 24 24" fill="none" stroke="#16a34a" strokeWidth="2.5" width="20" height="20" style={{ flexShrink: 0 }}>
                          <path d="M22 11.08V12a10 10 0 1 1-5.93-9.14" />
                          <polyline points="22 4 12 14.01 9 11.01" />
                        </svg>
                        <div style={{ overflow: 'hidden' }}>
                          <div style={{ fontWeight: '700', fontSize: '0.85rem', color: '#14532d', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                            {urlPdf.split('/').pop() || (isEn ? 'Current PDF file' : 'Documento PDF actual')}
                          </div>
                          <div style={{ fontSize: '0.75rem', color: '#15803d' }}>
                            {isEn ? 'Stored in server. Select a new file above to replace it.' : 'Almacenado en el servidor. Selecciona un archivo arriba si deseas reemplazarlo.'}
                          </div>
                        </div>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          window.open(formatExternalUrl(urlPdf), '_blank', 'noopener,noreferrer');
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: '#15803d',
                          fontWeight: '700',
                          fontSize: '0.8rem',
                          textDecoration: 'underline',
                          flexShrink: 0,
                          marginLeft: '10px',
                          cursor: 'pointer'
                        }}
                      >
                        {isEn ? 'View PDF ↗' : 'Ver PDF ↗'}
                      </button>
                    </div>
                  )}
                </div>
              )}

              {/* ENLACE EXTERNO */}
              {tipoRegistro === 'Enlace' && (
                <div className="form-field" style={{ marginBottom: '0.5rem' }}>
                  <label className="articles-label">
                    {isEn ? 'Repository / Web Link *' : 'Enlace del Repositorio / Web *'}
                  </label>
                  <input
                    type="text"
                    value={urlPdf}
                    onChange={(e) => setUrlPdf(e.target.value)}
                    placeholder={isEn ? 'e.g. https://ieeexplore.ieee.org/document/...' : 'Ej. https://repositorio.uleam.edu.ec/... o https://ieeexplore.ieee.org/...'}
                    className="articles-input"
                  />
                  <span style={{ fontSize: '0.75rem', color: '#64748b' }}>
                    {isEn ? 'Direct URL link to external repository or publisher.' : 'Enlace directo al documento indexado en un repositorio externo o revista.'}
                  </span>
                </div>
              )}

              {/* METADATOS PRINCIPALES */}
              <div className="form-field">
                <label className="articles-label">{isEn ? 'Article Title *' : 'Título del Artículo *'}</label>
                <input
                  type="text"
                  value={titulo}
                  onChange={(e) => setTitulo(e.target.value)}
                  placeholder={isEn ? 'Enter article title' : 'Ingresa el título del artículo científico'}
                  className="articles-input"
                />
              </div>

              <div className="form-field">
                <label className="articles-label">{isEn ? 'Authors (Comma separated) *' : 'Autores (Separados por coma) *'}</label>
                <input
                  type="text"
                  value={autores}
                  onChange={(e) => setAutores(e.target.value)}
                  placeholder={isEn ? 'Enter authors (e.g. Dr. Willian Zamora, Ing. Juan Mero)' : 'Ingresa los autores de la investigación'}
                  className="articles-input"
                />
              </div>

              <div className="form-group-row">
                <div className="form-field">
                  <label className="articles-label">{isEn ? 'Institution / Academic Journal' : 'Institución / Revista Académica'}</label>
                  <input
                    type="text"
                    value={revista}
                    onChange={(e) => setRevista(e.target.value)}
                    placeholder={isEn ? 'Enter institution or journal name' : 'Universidad Laica Eloy Alfaro de Manabí (ULEAM)'}
                    className="articles-input"
                  />
                </div>

                <div className="form-field">
                  <label className="articles-label">{isEn ? 'Publication Status' : 'Estado de Publicación'}</label>
                  <select value={estado} onChange={(e) => setEstado(e.target.value)} className="articles-select">
                    <option value="Publicado">{isEn ? 'Published (Visible)' : 'Publicado (Visible)'}</option>
                    <option value="Borrador">{isEn ? 'Draft (Hidden)' : 'Borrador (Oculto)'}</option>
                  </select>
                </div>
              </div>

              <div className="form-group-row">
                <div className="form-field">
                  <label className="articles-label">{isEn ? 'Location / City *' : 'Lugar / Ciudad *'}</label>
                  <input
                    type="text"
                    required
                    value={lugar}
                    onChange={(e) => setLugar(e.target.value)}
                    placeholder="Ej. Manta"
                    className="articles-input"
                  />
                </div>
                <div className="form-field">
                  <label className="articles-label">{isEn ? 'Year *' : 'Año *'}</label>
                  <input
                    type="text"
                    required
                    inputMode="numeric"
                    maxLength={4}
                    pattern="\d{4}"
                    value={anio}
                    onChange={(e) => setAnio(e.target.value.replace(/\D/g, '').slice(0, 4))}
                    placeholder="Ej. 2026"
                    className="articles-input"
                  />
                </div>
              </div>

              {/* PORTADA OPCIONAL DEL ARTÍCULO */}
              <div className="form-field" style={{ marginTop: '0.25rem' }}>
                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '6px' }}>
                  <label className="articles-label" style={{ marginBottom: 0 }}>
                    {isEn ? 'Cover Image (Optional)' : 'Foto de Portada (Opcional)'}
                  </label>
                  <span style={{ fontSize: '0.72rem', color: '#64748b' }}>
                    JPG, PNG, WebP (Máx. 10MB)
                  </span>
                </div>

                <input
                  type="file"
                  ref={portadaInputRef}
                  onChange={handlePortadaChange}
                  accept="image/*"
                  style={{ display: 'none' }}
                />

                {(portadaBlobUrl || (imagenPortadaActual && !eliminarPortada)) ? (
                  <div className="portada-preview-box">
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px', minWidth: 0 }}>
                      <img
                        src={portadaBlobUrl || formatExternalUrl(imagenPortadaActual)}
                        alt="Vista previa portada"
                        className="portada-preview-thumb"
                      />
                      <div style={{ minWidth: 0 }}>
                        <div style={{ fontSize: '0.85rem', fontWeight: '700', color: '#0f2c59', textOverflow: 'ellipsis', overflow: 'hidden', whiteSpace: 'nowrap' }}>
                          {archivoPortada ? archivoPortada.name : (isEn ? 'Current Cover Image' : 'Portada Actual Guardada')}
                        </div>
                        <div style={{ fontSize: '0.75rem', color: '#64748b' }}>
                          {archivoPortada ? `${(archivoPortada.size / 1024).toFixed(1)} KB` : (isEn ? 'Stored in server' : 'Guardada en servidor')}
                        </div>
                      </div>
                    </div>

                    <div style={{ display: 'flex', gap: '8px', flexShrink: 0 }}>
                      <button
                        type="button"
                        onClick={() => portadaInputRef.current?.click()}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          border: '1px solid #cbd5e1',
                          background: '#ffffff',
                          fontSize: '0.78rem',
                          fontWeight: '600',
                          color: '#0f2c59',
                          cursor: 'pointer'
                        }}
                      >
                        {isEn ? 'Change' : 'Cambiar'}
                      </button>
                      <button
                        type="button"
                        onClick={quitarPortada}
                        style={{
                          padding: '6px 12px',
                          borderRadius: '8px',
                          border: '1px solid #fee2e2',
                          background: '#fef2f2',
                          fontSize: '0.78rem',
                          fontWeight: '600',
                          color: '#dc2626',
                          cursor: 'pointer'
                        }}
                      >
                        {isEn ? 'Remove' : 'Quitar'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div
                    className="portada-upload-zone"
                    onClick={() => portadaInputRef.current?.click()}
                  >
                    <div style={{
                      width: '42px',
                      height: '42px',
                      borderRadius: '10px',
                      backgroundColor: '#e2e8f0',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      color: '#475569',
                      flexShrink: 0
                    }}>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
                        <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
                        <circle cx="8.5" cy="8.5" r="1.5" />
                        <polyline points="21 15 16 10 5 21" />
                      </svg>
                    </div>
                    <div>
                      <div style={{ fontSize: '0.84rem', fontWeight: '600', color: '#1e293b' }}>
                        {isEn ? 'Upload cover photo (Optional)' : 'Subir foto de portada (Opcional)'}
                      </div>
                      <div style={{ fontSize: '0.74rem', color: '#64748b' }}>
                        {isEn ? 'If uploaded, the card will be only this image. If not, the normal card is shown.' : 'Si la subes, la tarjeta será únicamente esta foto. Si no, se muestra la tarjeta normal.'}
                      </div>
                    </div>
                  </div>
                )}
              </div>

              {/* Botones del Formulario */}
              <div style={{ display: 'flex', gap: '1rem', justifyContent: 'flex-end', marginTop: '1.5rem' }}>
                <button type="button" onClick={cerrarFormulario} className="art-btn-cancel" disabled={guardando}>
                  {isEn ? 'Cancel' : 'Cancelar'}
                </button>
                <button type="submit" className="art-btn-save" disabled={guardando} style={{ opacity: guardando ? 0.7 : 1 }}>
                  {guardando 
                    ? (isEn ? 'Saving...' : 'Guardando...') 
                    : editandoId 
                      ? (isEn ? 'Update Article' : 'Actualizar Artículo') 
                      : (isEn ? 'Publish in Repository' : 'Publicar en Repositorio')}
                </button>
              </div>

            </form>
          </div>

          {/* RIGHT COLUMN: CARD LIVE PREVIEW */}
          <div style={{ position: 'sticky', top: '1.5rem' }}>
            <div style={{
              backgroundColor: '#ffffff',
              border: '1px solid #e2e8f0',
              borderRadius: '16px',
              padding: '1.5rem',
              boxShadow: '0 4px 6px -1px rgba(0, 0, 0, 0.05)'
            }}>
              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: '1.25rem', borderBottom: '1px solid #f1f5f9', paddingBottom: '0.75rem' }}>
                <span style={{
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: '6px',
                  fontSize: '0.78rem',
                  fontWeight: '800',
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                  color: '#0f2c59'
                }}>
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="15" height="15">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" />
                    <circle cx="12" cy="12" r="3" />
                  </svg>
                  {isEn ? 'Repository Card Preview' : 'Previsualización de la Tarjeta'}
                </span>
                <span style={{ fontSize: '0.72rem', color: '#64748b', fontWeight: '600' }}>
                  {isEn ? 'Real-time' : 'En tiempo real'}
                </span>
              </div>

              {/* RENDER THE EXACT CARD AS IT WILL LOOK IN THE CATALOG */}
              {(() => {
                const isCustomCover = Boolean(portadaBlobUrl || (imagenPortadaActual && !eliminarPortada));
                const coverPreviewUrl = isCustomCover 
                  ? (portadaBlobUrl || formatExternalUrl(imagenPortadaActual)) 
                  : null;

                if (isCustomCover && coverPreviewUrl) {
                  return (
                    <div
                      className={`pub-art-card card-only-image ${tipoRegistro === 'Enlace' ? 'card-link' : 'card-pdf'}`}
                      style={{ margin: 0, width: '100%', height: '400px', minHeight: '400px', maxHeight: '400px' }}
                      onClick={() => {
                        if (activePdfUrl) {
                          window.open(activePdfUrl, '_blank', 'noopener,noreferrer');
                        }
                      }}
                      title={activePdfUrl ? (isEn ? 'Click to open document' : 'Haz clic para abrir el documento') : undefined}
                    >
                      <img
                        src={coverPreviewUrl}
                        alt="Portada del artículo"
                        className="art-card-full-image"
                      />

                      {/* Hover Overlay with Action Button */}
                      <div className="art-card-image-hover-overlay">
                        <div style={{ display: 'flex', justifyContent: 'flex-end', alignItems: 'center' }}>
                          <span className={`art-card-status-pill ${estado === 'Publicado' ? 'published' : 'draft'}`}>
                            <span className="art-card-status-dot" />
                            {estado === 'Publicado' ? (isEn ? 'Published' : 'Publicado') : (isEn ? 'Draft' : 'Borrador')}
                          </span>
                        </div>

                        <div>
                          {titulo && <div className="art-card-image-hover-title">{titulo}</div>}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-end' }}>
                            <span style={{ fontSize: '0.72rem', color: '#e2e8f0', fontWeight: '700' }}>
                              {isEn ? 'Card Preview' : 'Vista Previa'}
                            </span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                }

                // Plantilla por defecto estilo portada académica: Fondo blanco con filo gris
                return (
                  <div
                    className={`pub-art-card academic-template ${tipoRegistro === 'Enlace' ? 'card-link' : 'card-pdf'}`}
                    style={{
                      margin: 0,
                      width: '100%',
                      pointerEvents: 'auto'
                    }}
                  >
                    {/* PARTE SUPERIOR: Institución y Logo IOT */}
                    <div className="art-academic-top">
                      <div className="art-academic-institution">
                        {(revista || 'UNIVERSIDAD LAICA ELOY ALFARO DE MANABÍ').toUpperCase()}
                      </div>
                      <div className="art-academic-logo-wrapper">
                        <img src={iotGraficoLogo} alt="IoT ULEAM" className="art-academic-logo" />
                      </div>
                    </div>

                    {/* CENTRO: Título del Artículo */}
                    <div className="art-academic-center">
                      <h3 className="art-academic-title">
                        {titulo || (isEn ? 'Scientific article title will appear here...' : 'El título del artículo científico aparecerá aquí...')}
                      </h3>
                    </div>

                    {/* PARTE INFERIOR: Autores y Fecha */}
                    <div className="art-academic-bottom">
                      <div className="art-academic-authors">
                        {formatAcademicAuthors(autores, isEn)}
                      </div>
                      <div className="art-academic-date">
                        {`${lugar || 'Manta'}, ${anio || new Date().getFullYear()}`}
                      </div>
                    </div>
                  </div>
                );
              })()}

              <div style={{ marginTop: '1.25rem', padding: '0.85rem 1rem', backgroundColor: '#f8fafc', borderRadius: '10px', border: '1px solid #e2e8f0', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <svg viewBox="0 0 24 24" fill="none" stroke="#2563eb" strokeWidth="2.2" width="16" height="16" style={{ flexShrink: 0 }}>
                  <circle cx="12" cy="12" r="10" />
                  <line x1="12" y1="16" x2="12" y2="12" />
                  <line x1="12" y1="8" x2="12.01" y2="8" />
                </svg>
                <span style={{ fontSize: '0.78rem', color: '#475569' }}>
                  {activePdfUrl 
                    ? (isEn ? 'Click "PDF ↗" on the card to open the document in a new tab.' : 'Haz clic en "PDF ↗" en la tarjeta para abrir el documento en una nueva pestaña.')
                    : (isEn ? 'Attach a PDF or paste an external link to enable opening the document in a new tab.' : 'Adjunta un PDF o escribe un enlace para habilitar la apertura del documento en una nueva pestaña.')}
                </span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* LIST / GRID VIEW */
        <>
          {/* TOOLBAR */}
          <div className="articles-toolbar" style={{ position: 'sticky', top: '64px', zIndex: 30, background: '#ffffff', padding: '0.75rem 0' }}>

            {/* Buscador */}
            <div className="search-box-wrapper" style={{ flex: '1 1 220px', maxWidth: 'none' }}>
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16" className="search-box-icon">
                <circle cx="11" cy="11" r="8" />
                <line x1="21" y1="21" x2="16.65" y2="16.65" />
              </svg>
              <input
                type="text"
                value={busqueda}
                onChange={(e) => setBusqueda(e.target.value)}
                placeholder={isEn ? "Search by title, authors, or institution..." : "Buscar por título, autores o revista..."}
                style={{ width: '100%', height: '44px', borderRadius: 0, border: '1.5px solid #cbd5e1', background: '#ffffff', backgroundColor: '#ffffff', paddingLeft: '2.75rem', fontSize: '0.875rem', fontWeight: 600, color: '#262626', outline: 'none' }}
              />
            </div>

            {/* Filtro Estado */}
            <div className="art-filter-group-estado" style={{ position: 'relative' }}>
              <button
                type="button"
                className={`pub-news-unified-filter-btn ${showEstadoPanel ? 'open' : ''} ${filtroEstado ? 'active-filter' : ''}`}
                onClick={(e) => { e.stopPropagation(); setShowEstadoPanel(!showEstadoPanel); setShowTipoPanel(false); setShowOrdenPanel(false); }}
                style={{ height: '42px', borderRadius: '12px' }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                  <circle cx="12" cy="12" r="10" /><polyline points="12 6 12 12 16 14" />
                </svg>
                <span>{textoEstado()}</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              {showEstadoPanel && (
                <div className="pub-news-unified-filter-panel art-order-dropdown-panel">
                  <div className="filter-panel-section" style={{ width: '100%' }}>
                    <span className="filter-panel-section-title">Filtrar por estado</span>
                    <div className="filter-panel-options-list">
                      {['Publicado', 'Borrador'].map(opt => (
                        <button key={opt} type="button"
                          className={`filter-panel-option-item ${filtroEstado === opt ? 'active' : ''}`}
                          onClick={() => { setFiltroEstado(filtroEstado === opt ? null : opt); setShowEstadoPanel(false); }}
                        >{opt}</button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Filtro Tipo */}
            <div className="art-filter-group-tipo" style={{ position: 'relative' }}>
              <button
                type="button"
                className={`pub-news-unified-filter-btn ${showTipoPanel ? 'open' : ''} ${filtroTipo ? 'active-filter' : ''}`}
                onClick={(e) => { e.stopPropagation(); setShowTipoPanel(!showTipoPanel); setShowEstadoPanel(false); setShowOrdenPanel(false); }}
                style={{ height: '42px', borderRadius: '12px' }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" /><polyline points="14 2 14 8 20 8" />
                </svg>
                <span>{textoTipo()}</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              {showTipoPanel && (
                <div className="pub-news-unified-filter-panel art-order-dropdown-panel">
                  <div className="filter-panel-section" style={{ width: '100%' }}>
                    <span className="filter-panel-section-title">Filtrar por tipo</span>
                    <div className="filter-panel-options-list">
                      <button type="button"
                        className={`filter-panel-option-item ${filtroTipo === 'PDF' ? 'active' : ''}`}
                        onClick={() => { setFiltroTipo(filtroTipo === 'PDF' ? null : 'PDF'); setShowTipoPanel(false); }}
                      >{isEn ? 'PDF File' : 'Archivo PDF'}</button>
                      <button type="button"
                        className={`filter-panel-option-item ${filtroTipo === 'Enlace' ? 'active' : ''}`}
                        onClick={() => { setFiltroTipo(filtroTipo === 'Enlace' ? null : 'Enlace'); setShowTipoPanel(false); }}
                      >{isEn ? 'External Link' : 'Enlace externo'}</button>
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Filtro Ordenar */}
            <div className="art-filter-group-orden" style={{ position: 'relative' }}>
              <button
                type="button"
                className={`pub-news-unified-filter-btn ${showOrdenPanel ? 'open' : ''} ${orden ? 'active-filter' : ''}`}
                onClick={(e) => { e.stopPropagation(); setShowOrdenPanel(!showOrdenPanel); setShowEstadoPanel(false); setShowTipoPanel(false); }}
                style={{ height: '42px', borderRadius: '12px' }}
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                  <path d="M3 12h18M3 6h18M3 18h18" />
                </svg>
                <span>{textoOrden()}</span>
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>
              {showOrdenPanel && (
                <div className="pub-news-unified-filter-panel art-order-dropdown-panel">
                  <div className="filter-panel-section" style={{ width: '100%' }}>
                    <span className="filter-panel-section-title">Ordenar por</span>
                    <div className="filter-panel-options-list">
                      {[
                        { key: 'desc', label: 'Más recientes primero' },
                        { key: 'asc', label: 'Más antiguos primero' },
                        { key: 'name_asc', label: 'Título (A-Z)' },
                        { key: 'name_desc', label: 'Título (Z-A)' },
                      ].map(opt => (
                        <button key={opt.key} type="button"
                          className={`filter-panel-option-item ${orden === opt.key ? 'active' : ''}`}
                          onClick={() => { setOrden(orden === opt.key ? null : opt.key); setShowOrdenPanel(false); }}
                        >{opt.label}</button>
                      ))}
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginLeft: 'auto', flexShrink: 0 }}>
              {/* Botón Global de Purga / TRUNCATE de Artículos */}
              <div className="global-truncate-btn-wrapper" style={{ position: 'relative', flexShrink: 0 }}>
                <button
                  type="button"
                  onClick={ejecutarTruncateGlobalArticulos}
                  className="btn-global-truncate-trash"
                  style={{
                    height: '42px',
                    width: '42px',
                    borderRadius: '12px',
                    background: '#fef2f2',
                    border: '1.5px solid #fca5a5',
                    color: '#dc2626',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    cursor: 'pointer',
                    transition: 'all 0.2s ease',
                    boxShadow: '0 2px 8px rgba(220, 38, 38, 0.12)'
                  }}
                  title={isEn ? "TRUNCATE ALL articles and files (Superuser only)" : "VACIAR (TRUNCATE) todos los artículos y archivos (Solo Superusuario)"}
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  </svg>
                </button>
              </div>

              <button onClick={abrirFormulario} className="art-btn-add">
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" width="14" height="14">
                  <line x1="12" y1="5" x2="12" y2="19" />
                  <line x1="5" y1="12" x2="19" y2="12" />
                </svg>
                {t("manage_articles.add_article", "Registrar Artículo")}
              </button>
            </div>
          </div>

          {/* BARRA SEPARADA DE ACCIONES EN LOTE */}
          {articulosFiltrados.length > 0 && (
            <div className="art-bulk-toolbar-bar">
              <label className="art-select-all-label">
                <input
                  type="checkbox"
                  checked={articulosFiltrados.length > 0 && articulosFiltrados.every(a => selectedIds.includes(a.id))}
                  onChange={toggleSelectAll}
                  style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#ef4444' }}
                />
                <span>{isEn ? 'Select all' : 'Seleccionar todos'}</span>
                {selectedIds.length > 0 && (
                  <span className="art-selected-count-pill">
                    ({selectedIds.length} {isEn ? 'selected' : 'seleccionados'})
                  </span>
                )}
              </label>

              {selectedIds.length > 0 && (
                <button
                  type="button"
                  onClick={handleDeleteSelected}
                  className="art-btn-delete-bulk"
                >
                  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="15" height="15">
                    <polyline points="3 6 5 6 21 6" />
                    <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                    <line x1="10" y1="11" x2="10" y2="17" />
                    <line x1="14" y1="11" x2="14" y2="17" />
                  </svg>
                  {isEn ? `Delete selected (${selectedIds.length})` : `Eliminar seleccionados (${selectedIds.length})`}
                </button>
              )}
            </div>
          )}

          {/* GRID OF CARDS */}
          {articulosFiltrados.length === 0 ? (
            <div className="articles-empty-state">
              <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="64" height="64" className="articles-empty-icon">
                <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                <polyline points="14 2 14 8 20 8" />
                <line x1="16" y1="13" x2="8" y2="13" />
                <line x1="16" y1="17" x2="8" y2="17" />
                <polyline points="10 9 9 9 8 9" />
              </svg>
              <h3>{t("manage_articles.empty", "No se encontraron artículos registrados.")}</h3>
            </div>
          ) : (
            <>
              <div className="pub-art-grid">
                {articulosPaginados.map((art) => {
                  const isExternal = art.tipo_registro === 'Enlace' || (art.url_pdf && art.url_pdf.startsWith('http') && !art.url_pdf.includes('/uploads/pdf/'));
                  const isSelected = selectedIds.includes(art.id);
                  const activeUrl = art.url_pdf ? formatExternalUrl(art.url_pdf) : null;
                  const hasCustomCover = Boolean(art.imagen_portada);
                  const coverUrl = hasCustomCover ? formatExternalUrl(art.imagen_portada) : null;

                  return (
                    <div
                      key={art.id}
                      className={`pub-art-card admin-manage-card ${isExternal ? 'card-link' : 'card-pdf'} ${isSelected ? 'card-selected' : ''}`}
                    >
                      {/* BARRA SUPERIOR FIJA: Checkbox y Estado (sin solapamiento) */}
                      <div className="admin-art-card-top-bar">
                        <label className="pub-art-card-checkbox-label">
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelectOne(art.id)}
                            style={{ width: '16px', height: '16px', cursor: 'pointer', accentColor: '#ef4444' }}
                          />
                          <span className="admin-art-card-select-text">
                            {isSelected ? (isEn ? 'Selected' : 'Seleccionado') : (isEn ? 'Select' : 'Seleccionar')}
                          </span>
                        </label>

                        <span className={`art-card-status-pill ${art.estado === 'Publicado' ? 'published' : 'draft'}`}>
                          <span className="art-card-status-dot" />
                          {art.estado === 'Publicado' ? (isEn ? 'Published' : t("manage_articles.status_published", "Publicado")) : (isEn ? 'Draft' : t("manage_articles.status_draft", "Borrador"))}
                        </span>
                      </div>

                      {/* CUERPO CENTRAL: Portada personalizada o Plantilla Académica */}
                      {hasCustomCover && coverUrl ? (
                        <div className="admin-art-card-image-wrap">
                          <img
                            src={coverUrl}
                            alt={art.titulo || 'Portada'}
                            className="art-card-full-image"
                          />
                        </div>
                      ) : (
                        <div className="admin-art-card-academic-body">
                          {/* PARTE SUPERIOR: Institución y Logo IOT */}
                          <div className="art-academic-top" style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
                            <div className="art-academic-institution">
                              {(art.revista || 'UNIVERSIDAD LAICA ELOY ALFARO DE MANABÍ').toUpperCase()}
                            </div>
                            <div className="art-academic-logo-wrapper" style={{ flex: 1, minHeight: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', width: '100%', padding: '6px 0' }}>
                              <img src={iotGraficoLogo} alt="IoT ULEAM" className="art-academic-logo" style={{ height: '100%', maxHeight: '100%', width: 'auto', maxWidth: '100%', objectFit: 'contain' }} />
                            </div>
                          </div>

                          {/* CENTRO: Título del Artículo */}
                          <div className="art-academic-center">
                            <h3 className="art-academic-title">{art.titulo}</h3>
                          </div>

                          {/* PARTE INFERIOR: Autores y Fecha */}
                          <div className="art-academic-bottom">
                            <div className="art-academic-authors">
                              {formatAcademicAuthors(art.autores, isEn)}
                            </div>
                            <div className="art-academic-date">
                              {art.lugar || art.anio
                                ? `${art.lugar || 'Manta'}, ${art.anio || (art.created_at ? new Date(art.created_at).getFullYear() : new Date().getFullYear())}`
                                : formatAcademicYear(art.fecha_publicacion || art.created_at)}
                            </div>
                          </div>
                        </div>
                      )}

                      {/* BARRA INFERIOR FIJA: Los 3 botones fijos siempre visibles */}
                      <div className="admin-art-card-footer">
                        {/* Botón 1: LINK o PDF (redirige únicamente aquí) */}
                        {activeUrl ? (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              window.open(activeUrl, '_blank', 'noopener,noreferrer');
                            }}
                            className={`art-btn-doc-link ${isExternal ? 'btn-type-link' : 'btn-type-pdf'}`}
                            title={isExternal ? (isEn ? 'Open link in new tab' : 'Abrir enlace en nueva pestaña') : (isEn ? 'Open PDF in new tab' : 'Abrir PDF en nueva pestaña')}
                          >
                            {isExternal ? (
                              <>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                  <path d="M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71" />
                                  <path d="M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71" />
                                </svg>
                                <span>{isEn ? 'LINK ↗' : 'ENLACE ↗'}</span>
                              </>
                            ) : (
                              <>
                                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                                  <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                                  <polyline points="14 2 14 8 20 8" />
                                  <line x1="16" y1="13" x2="8" y2="13" />
                                  <line x1="16" y1="17" x2="8" y2="17" />
                                  <polyline points="10 9 9 9 8 9" />
                                </svg>
                                <span>PDF ↗</span>
                              </>
                            )}
                          </button>
                        ) : (
                          <span className="art-btn-doc-link btn-type-disabled" title={isEn ? 'No document available' : 'Sin enlace ni PDF'}>
                            {isEn ? 'No URL' : 'Sin doc'}
                          </span>
                        )}

                        {/* Botones 2 y 3: Editar y Eliminar */}
                        <div className="admin-art-card-actions-right">
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              cargarEdicion(art);
                            }}
                            className="art-btn-edit"
                            title={isEn ? 'Edit article' : 'Editar artículo'}
                          >
                            <svg className="art-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                              <path d="M11 4H4a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7" />
                              <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z" />
                            </svg>
                            <span className="art-btn-text">{t("admin.edit", "Editar")}</span>
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              eliminarArticulo(art.id);
                            }}
                            className="art-btn-delete"
                            title={isEn ? 'Delete article' : 'Eliminar artículo'}
                          >
                            <svg className="art-btn-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="13" height="13">
                              <polyline points="3 6 5 6 21 6" />
                              <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                              <line x1="10" y1="11" x2="10" y2="17" />
                              <line x1="14" y1="11" x2="14" y2="17" />
                            </svg>
                            <span className="art-btn-text">{t("admin.delete", "Borrar")}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* CONTROLES DE PAGINACIÓN */}
              {articulosFiltrados.length > 0 && (
                <div className="articles-pagination-bar">
                  <div className="articles-pagination-info">
                    {language === 'en' 
                      ? `Showing ${Math.min(startIndex + 1, articulosFiltrados.length)} to ${Math.min(startIndex + itemsPerPage, articulosFiltrados.length)} of ${articulosFiltrados.length} articles`
                      : `Mostrando ${Math.min(startIndex + 1, articulosFiltrados.length)} a ${Math.min(startIndex + itemsPerPage, articulosFiltrados.length)} de ${articulosFiltrados.length} artículos`}
                  </div>

                  <div className="articles-pagination-controls">
                    <CustomItemsPerPageSelect
                      value={itemsPerPage}
                      onChange={(val) => { setItemsPerPage(val); cambiarPagina(1); }}
                      options={[10, 20, 50]}
                      language={language}
                    />

                    <button
                      type="button"
                      onClick={() => cambiarPagina(Math.max(1, currentPage - 1))}
                      disabled={currentPage === 1}
                      className="articles-pagination-btn prev-btn"
                      title={language === 'en' ? 'Previous page' : 'Página anterior'}
                    >
                      <svg className="articles-pagination-arrow-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <polyline points="15 18 9 12 15 6" />
                      </svg>
                      <span className="articles-pagination-btn-text">{language === 'en' ? '← Prev' : '← Anterior'}</span>
                    </button>

                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                      <button
                        key={p}
                        type="button"
                        onClick={() => cambiarPagina(p)}
                        className={`articles-pagination-page-btn ${p === currentPage ? 'active' : ''}`}
                      >
                        {p}
                      </button>
                    ))}

                    <button
                      type="button"
                      onClick={() => cambiarPagina(Math.min(totalPages, currentPage + 1))}
                      disabled={currentPage === totalPages}
                      className="articles-pagination-btn next-btn"
                      title={language === 'en' ? 'Next page' : 'Página siguiente'}
                    >
                      <span className="articles-pagination-btn-text">{language === 'en' ? 'Next →' : 'Siguiente →'}</span>
                      <svg className="articles-pagination-arrow-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                        <polyline points="9 18 15 12 9 6" />
                      </svg>
                    </button>
                  </div>
                </div>
              )}
            </>
          )}
        </>
      )}
    </div>
  );
}
