import { API_BASE_URL, fetchDeduplicated } from '../config/api';
import SEO from "../components/SEO";
import React, { useState, useEffect, useRef } from 'react';
import { useSearchParams, useNavigate, useParams } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { usePageTitle } from '../hooks/usePageTitle';
import { useInterfaceText } from '../context/InterfaceTextContext';
import EditableText from '../components/EditableText';
import iotGraficoLogo from '../assets/IOT-GRAFICO.png';
import { formatExternalUrl } from '../utils/urlUtils';
import '../styles/ArticulosPublicos.css';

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

const formatImageUrl = (urlStr) => {
  if (!urlStr) return '';
  if (urlStr.startsWith('data:') || urlStr.startsWith('http://') || urlStr.startsWith('https://')) {
    return urlStr;
  }
  const backendHost = API_BASE_URL.replace(/\/api\/?$/, '');
  return `${backendHost}${urlStr.startsWith('/') ? '' : '/'}${urlStr}`;
};

export default function ArticulosPublicos() {
  const { language, t } = useLanguage();
  const { texts } = useInterfaceText();
  usePageTitle(language === 'en' ? 'Articles' : 'Artículos');
  const navigate = useNavigate();
  const { pageNum } = useParams();
  const [searchParams, setSearchParams] = useSearchParams();
  const [articulos, setArticulos] = useState([]);
  const [articuloSeleccionado, setArticuloSeleccionado] = useState(null);
  const [loading, setLoading] = useState(true);
  const [totalPaginas, setTotalPaginas] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  const [busqueda, setBusqueda] = useState('');
  const [debouncedBusqueda, setDebouncedBusqueda] = useState('');
  const [filtroTipo, setFiltroTipo] = useState(null);
  const [filtroAnio, setFiltroAnio] = useState(null);
  const [ordenarPor, setOrdenarPor] = useState(null);

  const articleSlug = language === 'en' ? 'articles' : 'articulos';
  const routePage = pageNum ? parseInt(pageNum, 10) : null;
  const queryPage = searchParams.get('pag') || searchParams.get('page');
  const initialPagina = routePage && !isNaN(routePage) ? Math.max(1, routePage) : (queryPage ? Math.max(1, parseInt(queryPage, 10) || 1) : 1);
  const [paginaActual, setPaginaActual] = useState(initialPagina);
  const [aniosDisponibles, setAniosDisponibles] = useState([]);
  const [modalImagenFull, setModalImagenFull] = useState(null);
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [showFilterPanel, setShowFilterPanel] = useState(false);
  
  const searchInputRef = useRef(null);
  const artCarouselRef = useRef(null);

  // Sync state with route params and searchParams when user navigates
  useEffect(() => {
    let target = 1;
    if (pageNum) {
      const p = parseInt(pageNum, 10);
      if (!isNaN(p) && p > 0) target = p;
    } else if (searchParams.get('pag') || searchParams.get('page')) {
      const p = parseInt(searchParams.get('pag') || searchParams.get('page'), 10);
      if (!isNaN(p) && p > 0) target = p;
    }
    if (target !== paginaActual) {
      setPaginaActual(target);
    }
  }, [pageNum, searchParams]);

  const cambiarPagina = (nuevaPagina) => {
    setPaginaActual(nuevaPagina);
    const basePath = `/${language}/${articleSlug}`;
    const currentParamsStr = searchParams.toString();
    const searchString = currentParamsStr ? `?${currentParamsStr}` : '';
    if (nuevaPagina > 1) {
      navigate(`${basePath}/page/${nuevaPagina}${searchString}`);
    } else {
      navigate(`${basePath}${searchString}`);
    }
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // Debounce para evitar llamadas repetidas a la API al escribir
  useEffect(() => {
    const handler = setTimeout(() => {
      setDebouncedBusqueda(busqueda);
    }, 350);
    return () => clearTimeout(handler);
  }, [busqueda]);

  // Cargar años únicos desde la base de datos
  useEffect(() => {
    fetchDeduplicated(`${API_BASE_URL}/articulos/anios`)
      .then(res => res.json())
      .then(data => {
        if (Array.isArray(data) && data.length > 0) {
          setAniosDisponibles(data);
        } else {
          setAniosDisponibles([new Date().getFullYear()]);
        }
      })
      .catch(() => {
        setAniosDisponibles([new Date().getFullYear()]);
      });
  }, []);

  useEffect(() => {
    if (searchExpanded && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [searchExpanded]);

  const prevFilterStateRef = useRef({
    busqueda: debouncedBusqueda,
    filtroTipo,
    filtroAnio,
    ordenarPor
  });

  useEffect(() => {
    const prev = prevFilterStateRef.current;
    const filterChanged =
      prev.busqueda !== debouncedBusqueda ||
      prev.filtroTipo !== filtroTipo ||
      prev.filtroAnio !== filtroAnio ||
      prev.ordenarPor !== ordenarPor;

    prevFilterStateRef.current = {
      busqueda: debouncedBusqueda,
      filtroTipo,
      filtroAnio,
      ordenarPor
    };

    if (filterChanged && paginaActual !== 1) {
      cambiarPagina(1);
    }
  }, [debouncedBusqueda, filtroTipo, filtroAnio, ordenarPor]);

  const articuloIdParam = searchParams.get('id');
  const prevArticuloIdRef = useRef(articuloIdParam);

  useEffect(() => {
    if (prevArticuloIdRef.current !== articuloIdParam) {
      prevArticuloIdRef.current = articuloIdParam;
      setLoading(true);
      const timer = setTimeout(() => setLoading(false), 220);
      return () => clearTimeout(timer);
    }
  }, [articuloIdParam]);

  // Cargar artículos científicos desde el backend con paginación y búsqueda
  useEffect(() => {
    setLoading(true);
    let sortParam = 'recientes';
    if (ordenarPor === 'Antiguo') {
      sortParam = 'antiguos';
    } else if (ordenarPor === 'Titulo_ASC') {
      sortParam = 'alfa_asc';
    } else if (ordenarPor === 'Titulo_DESC') {
      sortParam = 'alfa_desc';
    }

    let url = `${API_BASE_URL}/articulos?lang=${language}&estado=Publicado&page=${paginaActual}&per_page=9&sort=${sortParam}`;
    if (debouncedBusqueda.trim()) {
      url += `&search=${encodeURIComponent(debouncedBusqueda.trim())}`;
    }
    if (filtroAnio !== null && filtroAnio !== 'todos') {
      url += `&year=${encodeURIComponent(filtroAnio)}`;
    }
    if (filtroTipo !== null && filtroTipo !== 'todos') {
      url += `&tipo=${encodeURIComponent(filtroTipo)}`;
    }

    fetchDeduplicated(url)
      .then(res => res.json())
      .then(data => {
        let rawList = [];
        if (data && data.data && Array.isArray(data.data)) {
          rawList = data.data;
          setTotalPaginas(data.last_page || 1);
          setTotalItems(data.total || 0);
        } else if (Array.isArray(data)) {
          rawList = data;
          setTotalPaginas(Math.ceil(data.length / 9) || 1);
          setTotalItems(data.length);
        }
        setArticulos(rawList);
      })
      .catch(err => {
        console.error("Error loading public articles:", err);
      })
      .finally(() => {
        setLoading(false);
      });
  }, [language, paginaActual, debouncedBusqueda, filtroAnio, filtroTipo, ordenarPor]);

  useEffect(() => {
    const handleOutsideClick = (e) => {
      if (e.target && typeof e.target.closest === 'function') {
        if (!e.target.closest('.pub-news-filter-group')) {
          setShowFilterPanel(false);
        }
        if (!e.target.closest('.pub-news-search-box')) {
          const searchInput = document.querySelector('.pub-news-search-input');
          if (!searchInput || !searchInput.value) {
            setSearchExpanded(false);
          }
        }
      }
    };
    document.addEventListener('click', handleOutsideClick);
    return () => document.removeEventListener('click', handleOutsideClick);
  }, []);

  const handleCardClick = (art) => {
    if (art && art.url_pdf) {
      window.open(formatExternalUrl(art.url_pdf), '_blank', 'noopener,noreferrer');
    }
  };

  const scrollCarousel = (direction) => {
    if (!artCarouselRef.current) return;
    const scrollAmount = artCarouselRef.current.clientWidth * 0.85;
    artCarouselRef.current.scrollBy({
      left: direction === 'left' ? -scrollAmount : scrollAmount,
      behavior: 'smooth'
    });
  };

  const formatReferences = (refsText) => {
    if (!refsText) return [];
    return refsText.split('\n').filter(line => line.trim() !== '');
  };

  const formatFecha = (dateStr) => {
    if (!dateStr) return 'N/A';
    const date = new Date(dateStr);
    return date.toLocaleDateString(language === 'en' ? 'en-US' : 'es-ES', { 
      year: 'numeric', 
      month: 'long', 
      day: 'numeric'
    });
  };

  const obtenerTextoFiltro = () => {
    const filtrosActivos = [];
    if (filtroAnio !== null && filtroAnio !== 'todos') {
      filtrosActivos.push(filtroAnio);
    }
    if (filtroTipo === 'PDF') {
      filtrosActivos.push(language === 'en' ? 'External link' : 'Enlace externo');
    } else if (filtroTipo === 'Completo') {
      filtrosActivos.push(language === 'en' ? 'Full article' : 'Artículo completo');
    }
    if (ordenarPor === 'Antiguo') {
      filtrosActivos.push(language === 'en' ? 'Oldest first' : 'Más antiguos');
    } else if (ordenarPor === 'Reciente') {
      filtrosActivos.push(language === 'en' ? 'Newest first' : 'Más recientes');
    } else if (ordenarPor === 'Titulo_ASC') {
      filtrosActivos.push(language === 'en' ? 'By A-Z' : 'Por A-Z');
    } else if (ordenarPor === 'Titulo_DESC') {
      filtrosActivos.push(language === 'en' ? 'By Z-A' : 'Por Z-A');
    }

    if (filtrosActivos.length === 0) {
      return null;
    }
    return filtrosActivos.join(' • ');
  };



  return (
    <div className="pub-art-container">
      <SEO 
        title={language === 'en' ? "Scientific Articles - IoT ULEAM" : "Artículos Científicos - IoT ULEAM"}
        description={language === 'en' ? "Read our latest scientific articles related to IoT telemetry and research." : "Lee nuestros últimos artículos científicos relacionados a la telemetría IoT e investigación."}
      />
      <div className="pub-news-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '1.25rem', marginBottom: '2.5rem', textAlign: 'left' }}>
        <div className="pub-news-title-group" style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
          <span style={{ color: '#d0182b', display: 'inline-flex', alignItems: 'center' }}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="32" height="32">
              <path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20" />
              <path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z" />
              <line x1="8" y1="7" x2="16" y2="7" />
              <line x1="8" y1="11" x2="14" y2="11" />
            </svg>
          </span>
          <h1 className="pub-news-main-title" style={{ margin: 0, textAlign: 'left' }}>
            <EditableText textKey="articles_main_title" defaultText={t("articles.title", "Artículos Científicos")} />
          </h1>
        </div>

        <div className="pub-news-toolbar">
          <div className="pub-news-filter-group" style={{ position: 'relative' }}>
            <button
              type="button"
              className={`pub-news-unified-filter-btn ${showFilterPanel ? 'open' : ''}`}
              onClick={(e) => {
                e.stopPropagation();
                setShowFilterPanel(!showFilterPanel);
              }}
            >
              {(() => {
                const text = obtenerTextoFiltro();
                if (!text) {
                  return (
                    <>
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16" style={{ marginRight: '8px' }}>
                        <polygon points="22 3 2 3 10 12.46 10 19 14 21 14 12.46 22 3"></polygon>
                      </svg>
                      <span>{t("common.filter", "Filtrar")}</span>
                    </>
                  );
                }
                return <span>{text}</span>;
              })()}
            </button>

            {showFilterPanel && (
              <div className="pub-news-unified-filter-panel" style={{ minWidth: '460px' }}>
                <div style={{ display: 'flex', gap: '1.5rem', flexWrap: 'wrap' }}>
                  <div className="filter-panel-section" style={{ flex: 1, minWidth: '70px' }}>
                    <span className="filter-panel-section-title">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="14" height="14" style={{ marginRight: '6px', verticalAlign: 'middle' }}>
                        <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
                        <line x1="16" y1="2" x2="16" y2="6" />
                        <line x1="8" y1="2" x2="8" y2="6" />
                        <line x1="3" y1="10" x2="21" y2="10" />
                      </svg>
                      <EditableText textKey="news_filter_year" defaultText={t("common.date", "Año")} />
                    </span>
                    <div className="filter-panel-options-list">
                      {aniosDisponibles.map(yr => (
                        <button
                          key={yr}
                          type="button"
                          className={`filter-panel-option-item ${String(filtroAnio) === String(yr) ? 'active' : ''}`}
                          onClick={() => setFiltroAnio(filtroAnio === String(yr) ? null : String(yr))}
                        >
                          {yr}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="filter-panel-section" style={{ flex: 1.2, minWidth: '130px' }}>
                    <span className="filter-panel-section-title">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="14" height="14" style={{ marginRight: '6px', verticalAlign: 'middle' }}>
                        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
                        <polyline points="14 2 14 8 20 8" />
                      </svg>
                      <EditableText textKey="art_filter_type" defaultText={t("common.type", "Tipo")} />
                    </span>
                    <div className="filter-panel-options-list">
                      <button
                        type="button"
                        className={`filter-panel-option-item ${filtroTipo === 'PDF' ? 'active' : ''}`}
                        onClick={() => setFiltroTipo(filtroTipo === 'PDF' ? null : 'PDF')}
                      >
                        <EditableText textKey="art_type_pdf" defaultText={language === 'en' ? 'External link' : 'Enlace externo'} />
                      </button>
                      <button
                        type="button"
                        className={`filter-panel-option-item ${filtroTipo === 'Completo' ? 'active' : ''}`}
                        onClick={() => setFiltroTipo(filtroTipo === 'Completo' ? null : 'Completo')}
                      >
                        <EditableText textKey="art_type_full" defaultText={language === 'en' ? 'Full article' : 'Artículo completo'} />
                      </button>
                    </div>
                  </div>

                  <div className="filter-panel-section" style={{ flex: 1.4, minWidth: '140px' }}>
                    <span className="filter-panel-section-title">
                      <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="14" height="14" style={{ marginRight: '6px', verticalAlign: 'middle' }}>
                        <line x1="12" y1="5" x2="12" y2="19"></line>
                        <polyline points="19 12 12 19 5 12"></polyline>
                      </svg>
                      <EditableText textKey="news_filter_sort" defaultText={t("common.sort", "Ordenar por")} />
                    </span>
                    <div className="filter-panel-options-list">
                      <button
                        type="button"
                        className={`filter-panel-option-item ${ordenarPor === 'Reciente' ? 'active' : ''}`}
                        onClick={() => setOrdenarPor(ordenarPor === 'Reciente' ? null : 'Reciente')}
                      >
                        <EditableText textKey="news_sort_newest" defaultText={t("common.newest", "Más recientes primero")} />
                      </button>
                      <button
                        type="button"
                        className={`filter-panel-option-item ${ordenarPor === 'Antiguo' ? 'active' : ''}`}
                        onClick={() => setOrdenarPor(ordenarPor === 'Antiguo' ? null : 'Antiguo')}
                      >
                        <EditableText textKey="news_sort_oldest" defaultText={t("common.oldest", "Más antiguos primero")} />
                      </button>
                      <button
                        type="button"
                        className={`filter-panel-option-item ${ordenarPor === 'Titulo_ASC' ? 'active' : ''}`}
                        onClick={() => setOrdenarPor(ordenarPor === 'Titulo_ASC' ? null : 'Titulo_ASC')}
                      >
                        <EditableText textKey="news_sort_az" defaultText={t("common.az", "Por A-Z")} />
                      </button>
                      <button
                        type="button"
                        className={`filter-panel-option-item ${ordenarPor === 'Titulo_DESC' ? 'active' : ''}`}
                        onClick={() => setOrdenarPor(ordenarPor === 'Titulo_DESC' ? null : 'Titulo_DESC')}
                      >
                        <EditableText textKey="news_sort_za" defaultText={t("common.za", "Por Z-A")} />
                      </button>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className={`pub-news-search-box ${searchExpanded ? 'expanded' : ''}`}>
            <button 
              type="button"
              className="pub-news-search-toggle-btn" 
              onClick={(e) => {
                e.stopPropagation();
                setSearchExpanded(!searchExpanded);
              }}
              title={t("common.search", "Buscar")}
            >
              <svg className="pub-news-search-icon-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18">
                <circle cx="11" cy="11" r="8"></circle>
                <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
              </svg>
            </button>
            <input
              ref={searchInputRef}
              type="text"
              value={busqueda}
              onChange={(e) => setBusqueda(e.target.value)}
              onBlur={() => { if(!busqueda.trim()) setSearchExpanded(false); }}
              placeholder={texts['articles_search_placeholder'] || t("common.search", "Buscar artículo...")}
              className="pub-news-search-input"
            />
            {busqueda.trim() && (
              <button
                type="button"
                className="pub-news-search-clear-btn"
                onClick={() => { setBusqueda(''); setSearchExpanded(false); }}
                title={language === 'en' ? 'Clear' : 'Limpiar'}
                aria-label="Limpiar búsqueda"
              >
                <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
                  <line x1="18" y1="6" x2="6" y2="18" />
                  <line x1="6" y1="6" x2="18" y2="18" />
                </svg>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Banner de "Búsqueda relacionada con" */}
      {debouncedBusqueda.trim() !== '' && (
        <div className="pub-news-search-related-banner">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
            <circle cx="11" cy="11" r="8"></circle>
            <line x1="21" y1="21" x2="16.65" y2="16.65"></line>
          </svg>
          <span>
            {language === 'en' ? 'Search related to:' : 'Búsqueda relacionada con:'} <strong>"{debouncedBusqueda.trim()}"</strong>
          </span>
          <button
            type="button"
            className="pub-news-search-related-clear"
            onClick={() => { setBusqueda(''); setSearchExpanded(false); }}
            title={language === 'en' ? 'Clear search' : 'Limpiar búsqueda'}
            aria-label="Limpiar búsqueda"
          >
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="12" height="12">
              <line x1="18" y1="6" x2="6" y2="18" />
              <line x1="6" y1="6" x2="18" y2="18" />
            </svg>
          </button>
        </div>
      )}

      {loading ? (
        <div style={{
          position: 'fixed',
          top: 0, left: 0, right: 0, bottom: 0,
          zIndex: 40,
          backgroundColor: '#f9fafb',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          paddingTop: '85px'
        }}>
          <style dangerouslySetInnerHTML={{
            __html: `
            @keyframes articulos-red-spin {
              0% { transform: rotate(0deg); }
              100% { transform: rotate(360deg); }
            }
          `}} />
          <svg
            viewBox="0 0 64 64"
            width="64"
            height="64"
            fill="none"
            style={{ animation: 'articulos-red-spin 1s linear infinite', marginBottom: '16px', display: 'block' }}
          >
            <path d="M 10.8 10.8 A 30 30 0 0 1 53.2 10.8" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
            <path d="M 53.2 53.2 A 30 30 0 0 1 10.8 53.2" stroke="#dc2626" strokeWidth="4" strokeLinecap="round" />
          </svg>
          <p style={{
            color: '#334155',
            fontWeight: 'bold',
            fontFamily: 'sans-serif',
            letterSpacing: '0.1em',
            fontSize: '1.125rem',
            margin: 0
          }}>
            {language === 'en' ? 'LOADING...' : 'CARGANDO...'}
          </p>
        </div>
      ) : (
        <>
          {/* Controles de flecha para carrusel en teléfono (SOLO si hay más de 1 artículo) */}
          {articulos.length > 1 && (
            <div className="pub-news-mobile-arrows-row">
              <button
                type="button"
                className="pub-news-mobile-arrow-btn"
                onClick={() => scrollCarousel('left')}
                aria-label="Anterior"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
              </button>
              <button
                type="button"
                className="pub-news-mobile-arrow-btn"
                onClick={() => scrollCarousel('right')}
                aria-label="Siguiente"
              >
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          )}

          {articulos.length === 0 ? (
            <div className="pub-art-empty">
              <h3><EditableText textKey="art_empty_title" defaultText={t("articles.no_articles", "No se encontraron publicaciones")} /></h3>
            </div>
          ) : (
            <div className="pub-art-grid" ref={artCarouselRef}>
              {articulos.map((art) => {
                const isExternal = art.tipo_registro === 'Enlace' || (art.url_pdf && art.url_pdf.startsWith('http') && !art.url_pdf.includes('/uploads/pdf/'));
                const activeUrl = art.url_pdf ? formatExternalUrl(art.url_pdf) : null;
                const hasCustomCover = Boolean(art.imagen_portada);
                const coverUrl = hasCustomCover ? formatExternalUrl(art.imagen_portada) : null;

                if (hasCustomCover && coverUrl) {
                  if (activeUrl) {
                    return (
                      <a
                        key={art.id}
                        id={`article-card-${art.id}`}
                        href={activeUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className={`pub-art-card card-only-image ${isExternal ? 'card-link' : 'card-pdf'}`}
                        style={{ cursor: 'pointer', textDecoration: 'none', color: 'inherit' }}
                      >
                        <img
                          src={coverUrl}
                          alt={art.titulo || 'Portada'}
                          className="art-card-full-image"
                        />
                      </a>
                    );
                  }
                  return (
                    <div
                      key={art.id}
                      id={`article-card-${art.id}`}
                      className={`pub-art-card card-only-image ${isExternal ? 'card-link' : 'card-pdf'}`}
                      style={{ cursor: 'default' }}
                    >
                      <img
                        src={coverUrl}
                        alt={art.titulo || 'Portada'}
                        className="art-card-full-image"
                      />
                    </div>
                  );
                }

                // Plantilla por defecto estilo portada académica: Fondo blanco con filo gris
                const CardWrapper = activeUrl ? 'a' : 'div';
                const cardLinkProps = activeUrl
                  ? {
                      href: activeUrl,
                      target: '_blank',
                      rel: 'noopener noreferrer',
                      style: { cursor: 'pointer', textDecoration: 'none', color: 'inherit' }
                    }
                  : {
                      style: { cursor: 'default' }
                    };

                return (
                  <CardWrapper
                    key={art.id}
                    id={`article-card-${art.id}`}
                    className={`pub-art-card academic-template ${isExternal ? 'card-link' : 'card-pdf'}`}
                    {...cardLinkProps}
                  >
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
                        {formatAcademicAuthors(art.autores, language === 'en')}
                      </div>
                      <div className="art-academic-date">
                        {art.lugar || art.anio
                          ? `${art.lugar || 'Manta'}, ${art.anio || (art.created_at ? new Date(art.created_at).getFullYear() : new Date().getFullYear())}`
                          : formatAcademicYear(art.fecha_publicacion || art.created_at || art.updated_at)}
                      </div>
                    </div>
                  </CardWrapper>
                );
              })}
            </div>
          )}

          {/* BARRA DE PAGINACIÓN */}
          {totalPaginas > 1 && (
            <div className="pub-art-pagination">
              <button
                className="pub-art-pagination-btn"
                onClick={() => cambiarPagina(Math.max(paginaActual - 1, 1))}
                disabled={paginaActual === 1}
                title={language === 'en' ? 'Previous page' : 'Página anterior'}
              >
                <svg className="pub-art-pagination-arrow-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                  <polyline points="15 18 9 12 15 6" />
                </svg>
                <span className="pub-art-pagination-btn-text">{language === 'en' ? '← Previous' : '← Anterior'}</span>
              </button>
              
              <div className="pub-art-pagination-numbers">
                {Array.from({ length: totalPaginas }, (_, i) => i + 1).map(num => (
                  <button
                    key={num}
                    className={`pub-art-pagination-number ${num === paginaActual ? 'active' : ''}`}
                    onClick={() => cambiarPagina(num)}
                  >
                    {num}
                  </button>
                ))}
              </div>

              <button
                className="pub-art-pagination-btn"
                onClick={() => cambiarPagina(Math.min(paginaActual + 1, totalPaginas))}
                disabled={paginaActual === totalPaginas}
                title={language === 'en' ? 'Next page' : 'Página siguiente'}
              >
                <span className="pub-art-pagination-btn-text">{language === 'en' ? 'Next →' : 'Siguiente →'}</span>
                <svg className="pub-art-pagination-arrow-svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="14" height="14">
                  <polyline points="9 18 15 12 9 6" />
                </svg>
              </button>
            </div>
          )}
        </>
      )}

      {/* MODAL LIGHTBOX DE IMAGEN A PANTALLA COMPLETA */}
      {modalImagenFull && (
        <div
          onClick={() => setModalImagenFull(null)}
          style={{
            position: 'fixed',
            top: 0, left: 0, right: 0, bottom: 0,
            zIndex: 999999,
            backgroundColor: 'rgba(0, 0, 0, 0.92)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: '1.5rem',
            backdropFilter: 'blur(8px)',
            animation: 'fadeIn 0.2s ease'
          }}
        >
          <button
            type="button"
            onClick={() => setModalImagenFull(null)}
            style={{
              position: 'absolute',
              top: '20px',
              right: '20px',
              background: 'rgba(255, 255, 255, 0.2)',
              color: '#ffffff',
              border: '1.5px solid rgba(255, 255, 255, 0.4)',
              borderRadius: '50%',
              width: '44px',
              height: '44px',
              fontSize: '1.2rem',
              fontWeight: 'bold',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              transition: 'all 0.2s ease'
            }}
            title={language === 'en' ? 'Close' : 'Cerrar'}
          >
            ✕
          </button>
          <img
            src={modalImagenFull}
            alt="Full screen preview"
            onClick={(e) => e.stopPropagation()}
            style={{
              maxWidth: '92vw',
              maxHeight: '90vh',
              objectFit: 'contain',
              borderRadius: '12px',
              boxShadow: '0 20px 50px rgba(0,0,0,0.5)'
            }}
          />
        </div>
      )}
    </div>
  );
}
