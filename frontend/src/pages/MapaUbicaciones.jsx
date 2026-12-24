import React, { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate } from 'react-router-dom';
import { API_BASE_URL, fetchDeduplicated } from '../config/api';
import { useLanguage } from '../context/LanguageContext';
import { usePageTitle } from '../hooks/usePageTitle';
import EditableText from '../components/EditableText';
import LogoImg from '../assets/LOGO.png';
import { resolveConvertedValueAndUnit, formatDecimalValue } from '../utils/unitConverter';
import '../styles/MapaUbicaciones.css';

// Caché en memoria a nivel de módulo para Mapa de Ubicaciones, Lecturas de Nodos y Búsqueda
const mapUbicacionesCache = {
  data: null, // { ubicaciones, nodos, metricasPresets, lang, timestamp }
  readings: new Map(), // keyId -> { readingsData, timestamp }
  geocode: new Map() // query -> { results, timestamp }
};

export default function MapaUbicaciones() {
  const { language, t } = useLanguage();
  const isEn = language === 'en';
  const navigate = useNavigate();

  usePageTitle(isEn ? 'Available Locations Map' : 'Mapa de Ubicaciones Disponibles');

  const [ubicaciones, setUbicaciones] = useState(() => mapUbicacionesCache.data?.ubicaciones || []);
  const [nodos, setNodos] = useState(() => mapUbicacionesCache.data?.nodos || []);
  const [metricasPresets, setMetricasPresets] = useState(() => mapUbicacionesCache.data?.metricasPresets || []);
  const [loading, setLoading] = useState(() => !mapUbicacionesCache.data);
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [showSearchDropdown, setShowSearchDropdown] = useState(false);
  const [isSearchingGeocode, setIsSearchingGeocode] = useState(false);
  const [selectedLocation, setSelectedLocation] = useState(null);
  const [mapTileStyle, setMapTileStyle] = useState('streets'); // 'streets' | 'satellite'
  const [hideNavbar, setHideNavbar] = useState(false);
  const [nodeReadingsMap, setNodeReadingsMap] = useState({});

  const mapInstanceRef = useRef(null);
  const tileLayerRef = useRef(null);
  const markersRef = useRef([]);
  const cyanMarkerRef = useRef(null);
  const searchTimeoutRef = useRef(null);
  const searchBoxRef = useRef(null);
  const hasFittedInitialBoundsRef = useRef(false);

  // Escuchar eventos de purga o actualización para invalidar la caché
  useEffect(() => {
    const handleStorageChange = (e) => {
      if (e.key === 'iot_purge_event' || e.key === 'iot_lecturas_updated') {
        mapUbicacionesCache.data = null;
        mapUbicacionesCache.readings.clear();
        mapUbicacionesCache.geocode.clear();
        setNodeReadingsMap({});
      }
    };
    window.addEventListener('storage', handleStorageChange);
    return () => window.removeEventListener('storage', handleStorageChange);
  }, []);

  // Close search dropdown on click outside
  useEffect(() => {
    const handleClickOutside = (e) => {
      if (searchBoxRef.current && !searchBoxRef.current.contains(e.target)) {
        setShowSearchDropdown(false);
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
    };
  }, []);

  // Cargar lecturas de la base de datos para los nodos de la ubicación seleccionada con soporte de caché
  useEffect(() => {
    if (!selectedLocation || !selectedLocation.nodos || selectedLocation.nodos.length === 0) {
      return;
    }

    let isMounted = true;

    // 1. Mostrar de inmediato lecturas que ya existan en la caché para evitar parpadeos o retrasos
    const cachedReadings = {};
    selectedLocation.nodos.forEach(node => {
      const keyId = node.id || node.serial_number || node.serial || node.serialNumber;
      const c = mapUbicacionesCache.readings.get(keyId);
      if (c && c.data) {
        cachedReadings[keyId] = c.data;
      }
    });

    if (Object.keys(cachedReadings).length > 0) {
      setNodeReadingsMap(prev => ({
        ...prev,
        ...cachedReadings
      }));
    }

    // 2. Consultar o revalidar datos
    selectedLocation.nodos.forEach(node => {
      const nodeId = node.id;
      const serial = node.serial_number || node.serial || node.serialNumber;
      const keyId = nodeId || serial;
      const cached = mapUbicacionesCache.readings.get(keyId);
      const isFresh = cached && (Date.now() - cached.timestamp < 30000); // 30 segundos fresco

      if (isFresh) {
        return;
      }

      const promises = [];
      if (serial) {
        promises.push(
          fetchDeduplicated(`${API_BASE_URL}/lecturas/recientes?serial_number=${encodeURIComponent(serial)}&limit=15`)
            .then(r => r.ok ? r.json() : [])
            .then(data => ({ type: 'recientes', data }))
            .catch(() => ({ type: 'recientes', data: [] }))
        );
      }
      if (nodeId) {
        promises.push(
          fetchDeduplicated(`${API_BASE_URL}/lecturas/ultimas?node_id=${nodeId}`)
            .then(r => r.ok ? r.json() : [])
            .then(data => ({ type: 'ultimas', data }))
            .catch(() => ({ type: 'ultimas', data: [] }))
        );
      }

      Promise.all(promises).then(results => {
        if (!isMounted) return;
        const readingsData = {
          recientes: [],
          ultimas: []
        };
        results.forEach(res => {
          if (res.type === 'recientes' && Array.isArray(res.data)) {
            readingsData.recientes = res.data;
          } else if (res.type === 'ultimas' && Array.isArray(res.data)) {
            readingsData.ultimas = res.data;
          }
        });

        mapUbicacionesCache.readings.set(keyId, {
          data: readingsData,
          timestamp: Date.now()
        });

        setNodeReadingsMap(prev => ({
          ...prev,
          [keyId]: readingsData
        }));
      });
    });

    return () => {
      isMounted = false;
    };
  }, [selectedLocation]);

  // Fetch todas las ubicaciones, nodos y presets de métricas disponibles con caché
  useEffect(() => {
    let isMounted = true;
    const cached = mapUbicacionesCache.data;
    const isLangMatch = cached && cached.lang === language;
    const isFresh = isLangMatch && (Date.now() - cached.timestamp < 180000); // 3 minutos

    // Si ya existe en caché y coincide el idioma, servirlo de inmediato (0 ms)
    if (isLangMatch) {
      setUbicaciones(cached.ubicaciones);
      setNodos(cached.nodos);
      setMetricasPresets(cached.metricasPresets);
      setLoading(false);

      if (isFresh) {
        return;
      }
    } else {
      setLoading(true);
    }

    Promise.all([
      fetchDeduplicated(`${API_BASE_URL}/ubicaciones?lang=${language}`).then(res => res.json()).catch(() => []),
      fetchDeduplicated(`${API_BASE_URL}/nodos?lang=${language}`).then(res => res.json()).catch(() => []),
      fetchDeduplicated(`${API_BASE_URL}/metricas?lang=${language}`).then(res => res.json()).catch(() => [])
    ]).then(([locData, nodeData, metricData]) => {
      if (!isMounted) return;
      const validLocations = Array.isArray(locData) ? locData : [];
      const validNodes = Array.isArray(nodeData) ? nodeData : [];
      const validMetrics = Array.isArray(metricData) ? metricData : [];

      mapUbicacionesCache.data = {
        ubicaciones: validLocations,
        nodos: validNodes,
        metricasPresets: validMetrics,
        lang: language,
        timestamp: Date.now()
      };

      setUbicaciones(validLocations);
      setNodos(validNodes);
      setMetricasPresets(validMetrics);
      setLoading(false);
    }).catch(err => {
      console.error("Error cargando ubicaciones para el mapa general:", err);
      if (isMounted) setLoading(false);
    });

    return () => {
      isMounted = false;
    };
  }, [language]);

  // Geocodificación global de alta precisión mediante Nominatim API (Búsqueda mundial + Nodos locales)
  useEffect(() => {
    if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);

    if (!searchQuery || searchQuery.trim().length < 2) {
      setSearchResults([]);
      setShowSearchDropdown(false);
      return;
    }

    searchTimeoutRef.current = setTimeout(async () => {
      setIsSearchingGeocode(true);

      const q = searchQuery.toLowerCase().trim();
      const localMatches = ubicaciones.filter(u =>
        nodos.some(n => String(n.ubicacion_id) === String(u.id)) && (
          (u.nombre || '').toLowerCase().includes(q) ||
          (u.direccion || '').toLowerCase().includes(q) ||
          (u.descripcion || '').toLowerCase().includes(q)
        )
      ).map(u => ({
        id: `local-${u.id}`,
        isLocal: true,
        nombre: u.nombre,
        direccion: u.direccion || u.descripcion || (isEn ? 'Registered Node Location • ULEAM' : 'Ubicación de Nodo Registrado • ULEAM'),
        lat: u.latitud,
        lon: u.longitud,
        raw: u
      }));

      // Comprobar si ya tenemos en caché esta búsqueda
      const cachedGeo = mapUbicacionesCache.geocode.get(q);
      if (cachedGeo && (Date.now() - cachedGeo.timestamp < 300000)) { // 5 minutos
        setSearchResults([...localMatches, ...cachedGeo.data]);
        setShowSearchDropdown(true);
        setIsSearchingGeocode(false);
        return;
      }

      try {
        const res = await fetch(`https://nominatim.openstreetmap.org/search?format=json&q=${encodeURIComponent(searchQuery)}&addressdetails=1&extratags=1&namedetails=1&limit=10`);
        const data = await res.json();
        
        const globalMatches = Array.isArray(data) ? data.map(item => {
          const parts = item.display_name ? item.display_name.split(',').map(s => s.trim()) : [];
          const primaryName = item.name || (item.namedetails && item.namedetails.name) || parts[0] || item.display_name;
          
          let secondaryParts = [];
          if (parts.length > 1) {
            if (parts[0].toLowerCase() === primaryName.toLowerCase()) {
              secondaryParts = parts.slice(1);
            } else {
              secondaryParts = parts.filter(p => p.toLowerCase() !== primaryName.toLowerCase());
            }
          }
          const secondaryText = secondaryParts.join(', ');

          return {
            id: `global-${item.place_id}`,
            isLocal: false,
            nombre: primaryName,
            direccion: secondaryText || item.display_name,
            fullDisplayName: item.display_name,
            lat: item.lat,
            lon: item.lon,
            raw: item
          };
        }) : [];

        mapUbicacionesCache.geocode.set(q, {
          data: globalMatches,
          timestamp: Date.now()
        });

        setSearchResults([...localMatches, ...globalMatches]);
        setShowSearchDropdown(true);
      } catch (err) {
        console.error("Error geocodificando ubicación mundial:", err);
        setSearchResults(localMatches);
        setShowSearchDropdown(localMatches.length > 0);
      } finally {
        setIsSearchingGeocode(false);
      }
    }, 350);

    return () => {
      if (searchTimeoutRef.current) clearTimeout(searchTimeoutRef.current);
    };
  }, [searchQuery, ubicaciones, isEn]);

  // Selección de resultado de búsqueda (Colocar Punto Celeste para mundiales)
  const handleSelectSearchResult = (item) => {
    const lat = parseFloat(item.lat);
    const lon = parseFloat(item.lon);
    if (isNaN(lat) || isNaN(lon) || !mapInstanceRef.current || !window.L) return;

    if (item.isLocal) {
      handleSelectLocationChip(item.raw);
    } else {
      if (cyanMarkerRef.current) {
        cyanMarkerRef.current.remove();
        cyanMarkerRef.current = null;
      }

      // Crear Marcador con INSIGNIA CIRCULAR CELESTE TIPO GOOGLE POI 🔵
      const cyanIcon = window.L.divIcon({
        className: 'custom-leaflet-marker-wrapper',
        html: `
          <div class="custom-location-pin cyan-pin" title="${item.nombre}">
            <svg viewBox="0 0 36 36" width="34" height="34" style="filter: drop-shadow(0 3px 8px rgba(0,0,0,0.4));">
              <circle cx="18" cy="18" r="15" fill="#0284c7" stroke="#ffffff" stroke-width="2.5"/>
              <circle cx="18" cy="18" r="5.5" fill="#ffffff"/>
            </svg>
          </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 17]
      });

      const marker = window.L.marker([lat, lon], { icon: cyanIcon }).addTo(mapInstanceRef.current);
      marker.bindPopup(`
        <div style="font-family:'Montserrat',sans-serif; padding:4px; max-width:240px;">
          <div style="font-size:0.7rem; font-weight:800; color:#0284c7; text-transform:uppercase; margin-bottom:3px; display:flex; align-items:center; gap:4px;">
            <span>🔵 Ubicación Mundial Buscada</span>
          </div>
          <h4 style="margin:0 0 4px 0; color:#0f2c59; font-weight:800; font-size:0.92rem;">${item.nombre}</h4>
          <p style="margin:0; font-size:0.78rem; color:#475569; line-height:1.4;">${item.direccion}</p>
        </div>
      `).openPopup();

      cyanMarkerRef.current = marker;
      setSelectedLocation(null);
      setSearchQuery(item.nombre);
      mapInstanceRef.current.flyTo([lat, lon], 16, { duration: 1.2 });
    }

    setShowSearchDropdown(false);
  };

  const handleKeyDownSearch = (e) => {
    if (e.key === 'Enter' && searchResults.length > 0) {
      handleSelectSearchResult(searchResults[0]);
    }
  };

  // Alternar visibilidad de la barra superior principal (Navbar)
  useEffect(() => {
    if (hideNavbar) {
      document.body.classList.add('hide-public-navbar');
    } else {
      document.body.classList.remove('hide-public-navbar');
    }

    const timer = setTimeout(() => {
      if (mapInstanceRef.current) {
        mapInstanceRef.current.invalidateSize();
      }
    }, 320);

    const observer = new MutationObserver(() => {
      if (mapInstanceRef.current) {
        setTimeout(() => {
          if (mapInstanceRef.current) {
            mapInstanceRef.current.invalidateSize();
          }
        }, 320);
      }
    });

    observer.observe(document.body, { attributes: true, attributeFilter: ['class'] });

    return () => {
      clearTimeout(timer);
      observer.disconnect();
      document.body.classList.remove('hide-public-navbar');
    };
  }, [hideNavbar]);

  // Cargar CSS de Leaflet si no existe en el DOM
  useEffect(() => {
    if (!document.getElementById('leaflet-css')) {
      const link = document.createElement('link');
      link.id = 'leaflet-css';
      link.rel = 'stylesheet';
      link.href = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.css';
      document.head.appendChild(link);
    }
  }, []);

  // Cargar Script de Leaflet e inicializar el Mapa de Ubicaciones Disponibles
  useEffect(() => {
    let isSubscribed = true;

    const initMap = () => {
      if (!window.L || !isSubscribed) return;

      const container = document.getElementById('leaflet-all-locations-map');
      if (!container) return;

      // Destruir mapa previo si existe
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch (e) { }
        mapInstanceRef.current = null;
      }
      if (container._leaflet_id) {
        container._leaflet_id = null;
      }

      // Coordenadas por defecto centradas en Ecuador
      const defaultLat = -1.45;
      const defaultLng = -78.8;
      const defaultZoom = 7;

      const map = window.L.map('leaflet-all-locations-map', { zoomControl: false }).setView([defaultLat, defaultLng], defaultZoom);
      mapInstanceRef.current = map;

      // Selector de mosaico (Callejero vs Satelital Híbrido Google)
      const streetTileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
      const satelliteTileUrl = 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}';

      const initialUrl = mapTileStyle === 'satellite' ? satelliteTileUrl : streetTileUrl;
      const initialAttr = mapTileStyle === 'satellite'
        ? '&copy; Google Maps'
        : '&copy; OpenStreetMap contributors';

      const tileLayer = window.L.tileLayer(initialUrl, {
        maxZoom: 20,
        attribution: initialAttr
      }).addTo(map);

      tileLayerRef.current = tileLayer;

      // Controles de zoom abajo a la derecha
      window.L.control.zoom({ position: 'bottomright' }).addTo(map);
    };

    if (!window.L) {
      const script = document.createElement('script');
      script.src = 'https://unpkg.com/leaflet@1.9.4/dist/leaflet.js';
      script.onload = () => {
        if (isSubscribed) initMap();
      };
      document.body.appendChild(script);
    } else {
      initMap();
    }

    return () => {
      isSubscribed = false;
      if (mapInstanceRef.current) {
        try {
          mapInstanceRef.current.remove();
        } catch (e) { }
        mapInstanceRef.current = null;
      }
    };
  }, []);

  // Cambiar capa de mapa (Street vs Satélite Híbrido Google)
  useEffect(() => {
    if (!mapInstanceRef.current || !tileLayerRef.current || !window.L) return;

    const streetTileUrl = 'https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png';
    const satelliteTileUrl = 'https://mt1.google.com/vt/lyrs=y&x={x}&y={y}&z={z}';

    const nextUrl = mapTileStyle === 'satellite' ? satelliteTileUrl : streetTileUrl;
    const nextAttr = mapTileStyle === 'satellite'
      ? '&copy; Google Maps'
      : '&copy; OpenStreetMap contributors';

    tileLayerRef.current.setUrl(nextUrl);
    tileLayerRef.current.options.attribution = nextAttr;
  }, [mapTileStyle]);

  // Ubicaciones que tienen al menos 1 nodo registrado (SIEMPRE visibles en el mapa)
  const ubicacionesConNodos = useMemo(() => {
    return ubicaciones.filter(u => {
      return nodos.some(n => String(n.ubicacion_id) === String(u.id));
    });
  }, [ubicaciones, nodos]);

  // Dibujar marcadores en el mapa para todas las ubicaciones de nodos
  useEffect(() => {
    if (!mapInstanceRef.current || !window.L) return;

    const map = mapInstanceRef.current;

    // Limpiar marcadores antiguos
    markersRef.current.forEach(m => m.remove());
    markersRef.current = [];

    const bounds = [];

    ubicacionesConNodos.forEach((u) => {
      const lat = parseFloat(u.latitud);
      const lng = parseFloat(u.longitud);

      if (isNaN(lat) || isNaN(lng)) return;

      bounds.push([lat, lng]);

      // Nodos asociados a esta ubicación
      const nodosEnUbicacion = nodos.filter(n => String(n.ubicacion_id) === String(u.id));

      // Icono de insignia circular roja ULEAM estilo Google Maps POI (idéntico a la foto)
      const customIcon = window.L.divIcon({
        className: 'custom-leaflet-marker-wrapper',
        html: `
          <div class="custom-location-pin" title="${u.nombre}">
            <svg viewBox="0 0 36 36" width="34" height="34" style="filter: drop-shadow(0 3px 8px rgba(0,0,0,0.4));">
              <circle cx="18" cy="18" r="15" fill="#b91c1c" stroke="#ffffff" stroke-width="2.5"/>
              <circle cx="18" cy="18" r="5.5" fill="#ffffff"/>
            </svg>
          </div>
        `,
        iconSize: [34, 34],
        iconAnchor: [17, 17]
      });

      const marker = window.L.marker([lat, lng], { icon: customIcon }).addTo(map);

      // Evento de clic en marcador
      marker.on('click', () => {
        setSelectedLocation({
          ...u,
          nodosCount: nodosEnUbicacion.length,
          nodos: nodosEnUbicacion
        });
        map.flyTo([lat, lng], 17, { duration: 1.2 });
      });

      markersRef.current.push(marker);
    });

    // Marcadores renderizados correctamente manteniendo la vista general en Ecuador
  }, [ubicacionesConNodos, nodos]);

  // Centrar mapa en Ecuador
  const handleResetBounds = () => {
    if (!mapInstanceRef.current || !window.L) return;
    mapInstanceRef.current.flyTo([-1.45, -78.8], 7, { duration: 1.2 });
    setSelectedLocation(null);
  };

  // Clic en un chip de ubicación de la barra inferior
  const handleSelectLocationChip = (loc) => {
    const lat = parseFloat(loc.latitud);
    const lng = parseFloat(loc.longitud);

    const nodosEnUbi = nodos.filter(n => String(n.ubicacion_id) === String(loc.id));

    setSelectedLocation({
      ...loc,
      nodosCount: nodosEnUbi.length,
      nodos: nodosEnUbi
    });

    if (mapInstanceRef.current && !isNaN(lat) && !isNaN(lng)) {
      mapInstanceRef.current.flyTo([lat, lng], 17, { duration: 1 });
    }
  };

  // Alternar / navegar sucesivamente entre ubicaciones con nodos registrados
  const handleNextLocation = () => {
    if (!ubicacionesConNodos || ubicacionesConNodos.length === 0) return;

    let nextIndex = 0;
    if (selectedLocation) {
      const currentIndex = ubicacionesConNodos.findIndex(u => String(u.id) === String(selectedLocation.id));
      if (currentIndex !== -1) {
        nextIndex = (currentIndex + 1) % ubicacionesConNodos.length;
      }
    }

    const nextLoc = ubicacionesConNodos[nextIndex];
    if (nextLoc) {
      handleSelectLocationChip(nextLoc);
    }
  };

  return (
    <div className="mapa-ubicaciones-wrapper">
      {/* Canvas del Mapa Leaflet */}
      <div id="leaflet-all-locations-map" className="mapa-ubicaciones-map-canvas"></div>

      {/* BARRA SUPERIOR FLOTANTE CON PORTAL IOT ULEAM Y LUPA PEGADA */}
      <div className="mapa-ubicaciones-top-bar">
        <div className="mapa-ubicaciones-top-bar-left-group">
          {/* LADO IZQUIERDO: BOTÓN REGRESO + PORTAL IOT ULEAM */}
          <div className="mapa-ubicaciones-left-controls">
            <button
              type="button"
              className="btn-volver-categorias"
              onClick={() => navigate(`/${language}/${language === 'en' ? 'categories' : 'categorias'}`)}
              title={isEn ? 'Back to categories view' : 'Volver a la vista de categorías'}
            >
              ‹
            </button>
            <div className="mapa-top-logo-block">
              <span className="mapa-top-portal-title">
                <EditableText textKey="map_portal_iot_uleam" defaultText={t("map.portal_iot_uleam", "Portal IoT ULEAM")} />
              </span>
            </div>
          </div>

          {/* LUPA DE BÚSQUEDA PEGADA A LA BARRA DE LA IZQUIERDA */}
          <div className="mapa-ubicaciones-search-box-attached" ref={searchBoxRef}>
            <svg viewBox="0 0 24 24" fill="none" stroke="#0284c7" strokeWidth="2.5" width="16" height="16" style={{ flexShrink: 0 }}>
              <circle cx="11" cy="11" r="8" />
              <line x1="21" y1="21" x2="16.65" y2="16.65" />
            </svg>
            <input
              type="text"
              className="mapa-search-input"
              placeholder={isEn ? 'Search any location in the world...' : 'Buscar ubicación del mundo...'}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              onKeyDown={handleKeyDownSearch}
              onFocus={() => { if (searchResults.length > 0) setShowSearchDropdown(true); }}
            />
            {isSearchingGeocode && (
              <span className="search-loading-dots">...</span>
            )}
            {searchQuery && (
              <button
                type="button"
                className="search-clear-btn"
                onClick={() => {
                  setSearchQuery('');
                  setSearchResults([]);
                  setShowSearchDropdown(false);
                  if (cyanMarkerRef.current) {
                    cyanMarkerRef.current.remove();
                    cyanMarkerRef.current = null;
                  }
                }}
                title={isEn ? 'Clear search' : 'Limpiar búsqueda'}
              >
                ✕
              </button>
            )}

            {/* DROPDOWN DE RESULTADOS DE BÚSQUEDA TIPO GOOGLE MAPS / AMBIENT WEATHER */}
            {showSearchDropdown && (searchResults.length > 0 || isSearchingGeocode) && (
              <div className="mapa-search-results-dropdown">
                {searchResults.length > 0 ? (
                  <>
                    <div className="dropdown-scroll-list">
                      {searchResults.map((item) => (
                        <div
                          key={item.id}
                          className={`mapa-search-dropdown-item ${item.isLocal ? 'is-local' : 'is-global'}`}
                          onClick={() => handleSelectSearchResult(item)}
                        >
                          <div className="dropdown-item-pin-icon">
                            {item.isLocal ? (
                              <svg viewBox="0 0 24 24" fill="#b91c1c" width="18" height="18">
                                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                              </svg>
                            ) : (
                              <svg viewBox="0 0 24 24" fill="#0284c7" width="18" height="18">
                                <path d="M12 2C8.13 2 5 5.13 5 9c0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7zm0 9.5c-1.38 0-2.5-1.12-2.5-2.5s1.12-2.5 2.5-2.5 2.5 1.12 2.5 2.5-1.12 2.5-2.5 2.5z"/>
                              </svg>
                            )}
                          </div>
                          <div className="dropdown-item-text">
                            <div className="item-title-row">
                              <span className="item-title">{item.nombre}</span>
                              {item.isLocal && (
                                <span className="badge-nodo-uleam">ULEAM IoT</span>
                              )}
                            </div>
                            <span className="item-subtitle">{item.direccion}</span>
                          </div>
                        </div>
                      ))}
                    </div>
                    <div className="dropdown-footer-powered">
                      <span>powered by <strong>OpenStreetMap</strong></span>
                    </div>
                  </>
                ) : (
                  <div className="mapa-search-no-results">
                    {isEn ? 'Searching locations...' : 'Buscando ubicaciones...'}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </div>

      {/* PANEL VERTICAL IZQUIERDO: CENTRAR, SATÉLITE, NAVBAR/FULLSCREEN Y ZOOM + / - */}
      <div className="mapa-left-vertical-actions">
        {/* 1. Centrar Mapa en Ecuador */}
        <button
          type="button"
          className="mapa-v-action-btn"
          onClick={handleResetBounds}
          title={isEn ? 'Center map on Ecuador' : 'Centrar mapa en Ecuador'}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
            <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />
            <polyline points="9 22 9 12 15 12 15 22" />
          </svg>
        </button>

        {/* 2. Satélite / Calle */}
        <button
          type="button"
          className={`mapa-v-action-btn ${mapTileStyle === 'satellite' ? 'active' : ''}`}
          onClick={() => setMapTileStyle(prev => prev === 'streets' ? 'satellite' : 'streets')}
          title={mapTileStyle === 'satellite' ? (isEn ? 'Switch to street view' : 'Cambiar a vista de calle') : (isEn ? 'Switch to satellite view' : 'Cambiar a vista satelital')}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20">
            <circle cx="12" cy="12" r="10" />
            <line x1="2" y1="12" x2="22" y2="12" />
            <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1 4-10z" />
          </svg>
        </button>

        {/* 3. Fullscreen / Ocultar Navbar */}
        <button
          type="button"
          className={`mapa-v-action-btn ${hideNavbar ? 'active' : ''}`}
          onClick={() => setHideNavbar(prev => !prev)}
          title={hideNavbar ? (isEn ? 'Show main navbar' : 'Mostrar barra de navegación (Navbar)') : (isEn ? 'Hide navbar / Fullscreen' : 'Ocultar navbar / Pantalla Completa')}
        >
          {hideNavbar ? (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="20" height="20">
              <path d="M19 15l-7-7-7 7" />
              <line x1="12" y1="8" x2="12" y2="21" />
            </svg>
          ) : (
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="20" height="20">
              <polyline points="15 3 21 3 21 9" />
              <polyline points="9 21 3 21 3 15" />
              <line x1="21" y1="3" x2="14" y2="10" />
              <line x1="3" y1="21" x2="10" y2="14" />
            </svg>
          )}
        </button>

        {/* 4. Zoom In (+) */}
        <button
          type="button"
          className="mapa-v-action-btn"
          onClick={() => {
            if (mapInstanceRef.current) mapInstanceRef.current.zoomIn();
          }}
          title={isEn ? 'Zoom in' : 'Acercar mapa (+)'}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20">
            <line x1="12" y1="5" x2="12" y2="19" />
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>

        {/* 5. Zoom Out (-) */}
        <button
          type="button"
          className="mapa-v-action-btn"
          onClick={() => {
            if (mapInstanceRef.current) mapInstanceRef.current.zoomOut();
          }}
          title={isEn ? 'Zoom out' : 'Alejar mapa (-)'}
        >
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20">
            <line x1="5" y1="12" x2="19" y2="12" />
          </svg>
        </button>

        {/* 6. Navegar / Alternar entre Ubicaciones (Visible al seleccionar una ubicación específica) */}
        {selectedLocation && ubicacionesConNodos.length > 0 && (
          <button
            type="button"
            className="mapa-v-action-btn"
            onClick={handleNextLocation}
            title={isEn ? 'Switch between locations' : 'Moverse entre ubicaciones'}
            style={{
              animation: 'fadeInScale 0.25s ease'
            }}
          >
            <svg viewBox="0 0 24 24" fill="currentColor" width="22" height="22">
              <path d="M6.5 7L2 12l4.5 5v-3h11v3l4.5-5-4.5-5v3h-11V7z" />
            </svg>
          </button>
        )}
      </div>

      {/* PANEL LATERAL DERECHO DE ALTURA COMPLETA CON SCROLL VERTICAL */}
      {selectedLocation && (
        <div className="mapa-right-drawer-panel">
          {/* Encabezado del Panel Derecho */}
          <div className="drawer-panel-header">
            <div className="drawer-header-info">
              <h3 className="drawer-location-title">{selectedLocation.nombre}</h3>
              <p className="drawer-location-subtitle">
                {selectedLocation.direccion || selectedLocation.descripcion || (isEn ? 'ULEAM Campus Location • Manabí' : 'Ubicación Campus ULEAM • Manabí')}
              </p>
            </div>
            <button
              type="button"
              className="drawer-close-btn"
              onClick={() => setSelectedLocation(null)}
              title={isEn ? 'Close panel' : 'Cerrar panel'}
            >
              ✕
            </button>
          </div>

          {/* Cuerpo con Scroll Vertical Completo */}
          <div className="drawer-panel-body">
            {/* Barra de Estadísticas de la Ubicación */}
            <div className="drawer-stats-bar">
              <div className="drawer-stat-pill">
                <span className="pill-label">{isEn ? 'Active Nodes' : 'Nodos Activos'}</span>
                <span className="pill-val">{selectedLocation.nodosCount ?? (selectedLocation.nodos ? selectedLocation.nodos.length : 0)}</span>
              </div>
              {selectedLocation.latitud && selectedLocation.longitud && (
                <div className="drawer-stat-pill">
                  <span className="pill-label">{isEn ? 'Coordinates' : 'Coordenadas'}</span>
                  <span className="pill-val" style={{ fontSize: '0.75rem' }}>
                    {parseFloat(selectedLocation.latitud).toFixed(3)}, {parseFloat(selectedLocation.longitud).toFixed(3)}
                  </span>
                </div>
              )}
            </div>

            {/* Título de la Sección de Tarjetas */}
            <div className="drawer-section-title">
              <span>{isEn ? 'Location Stations & Nodes' : 'Estaciones y Nodos de esta Ubicación'}</span>
            </div>

            {/* LISTA VERTICAL DE TARJETAS DE NODOS (SCROLL VERTICAL HACIA ABAJO) */}
            <div className="drawer-nodes-vertical-stack">
              {(selectedLocation.nodos && selectedLocation.nodos.length > 0) ? (
                selectedLocation.nodos.map((node, idx) => {
                  const isNodeActive = (n) => {
                    if (!n) return false;
                    if (n.is_online !== undefined && n.is_online !== null) {
                      if (typeof n.is_online === 'boolean') return n.is_online;
                      if (typeof n.is_online === 'number') return n.is_online === 1;
                      if (typeof n.is_online === 'string') return n.is_online === '1' || n.is_online.toLowerCase() === 'true';
                    }
                    if (n.estado !== undefined && n.estado !== null) {
                      if (typeof n.estado === 'boolean') return n.estado;
                      if (typeof n.estado === 'number') return n.estado === 1;
                      if (typeof n.estado === 'string') {
                        const s = n.estado.toLowerCase().trim();
                        if (s === 'inactivo' || s === 'inactive' || s === '0' || s === 'false' || s === 'deshabilitado' || s === 'disabled') {
                          return false;
                        }
                        if (s === 'activo' || s === 'active' || s === '1' || s === 'true' || s === 'habilitado' || s === 'enabled') {
                          return true;
                        }
                      }
                    }
                    if (n.is_active !== undefined && n.is_active !== null) return Boolean(n.is_active);
                    if (n.activo !== undefined && n.activo !== null) return Boolean(n.activo);
                    if (n.is_live !== undefined && n.is_live !== null) return Boolean(n.is_live);
                    return false;
                  };

                  const active = isNodeActive(node);

                  // Helper para obtener las variables/métricas registradas de un nodo fusionando datos de la BD
                  const getNodeVariables = (n) => {
                    if (!n) return [];
                    const readingsData = nodeReadingsMap[n.id || n.serial_number || n.serial] || {};
                    const recientes = Array.isArray(readingsData.recientes) ? readingsData.recientes : (Array.isArray(readingsData) ? readingsData : []);
                    const ultimas = Array.isArray(readingsData.ultimas) ? readingsData.ultimas : [];

                    const lastRecent = recientes.length > 0 ? recientes[recientes.length - 1] : null;
                    const varsMap = new Map();

                    if (Array.isArray(n.lecturas)) {
                      n.lecturas.forEach(l => {
                        const key = (l.data_type || l.clave_mqtt || l.clave || l.nombre || l.tipo || '').toLowerCase().trim();
                        if (!key) return;
                        varsMap.set(key, {
                          ...l,
                          key: key,
                          data_type: l.data_type || key,
                          nombre: l.tipo || l.nombre || l.nombre_variable || l.data_type || 'Métrica',
                          unidad: l.unidad || l.unit || '',
                          valor_actual: l.valor_actual ?? l.valor ?? l.value,
                          ultimo_valor: l.ultimo_valor ?? l.valor_bd ?? l.ultima_lectura
                        });
                      });
                    }

                    if (Array.isArray(n.sensores)) {
                      n.sensores.forEach(s => {
                        const sensorName = s.nombre || s.name || s.modelo || 'Sensor';
                        const list = s.lecturas || s.metrics || s.variables || [s];
                        if (Array.isArray(list)) {
                          list.forEach(l => {
                            const key = (l.data_type || l.clave_mqtt || l.clave || l.nombre || l.tipo || sensorName).toLowerCase().trim();
                            if (!key) return;
                            if (!varsMap.has(key)) {
                              varsMap.set(key, {
                                ...l,
                                key: key,
                                data_type: l.data_type || key,
                                nombre: l.tipo || l.nombre || l.data_type || sensorName,
                                unidad: l.unidad || l.unit || s.unidad || '',
                                valor_actual: l.valor_actual ?? l.valor ?? l.value,
                                ultimo_valor: l.ultimo_valor ?? l.valor_bd ?? l.ultima_lectura
                              });
                            }
                          });
                        }
                      });
                    }

                    ultimas.forEach(dbItem => {
                      if (!dbItem) return;
                      const rawKey = dbItem.clave_mqtt || dbItem.data_type || dbItem.json_key || dbItem.tipo || dbItem.nombre || '';
                      const key = String(rawKey).toLowerCase().trim();
                      if (!key) return;
                      if (!varsMap.has(key)) {
                        varsMap.set(key, {
                          ...dbItem,
                          key: key,
                          data_type: key,
                          nombre: (dbItem.nombre || dbItem.tipo || rawKey).replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase()),
                          unidad: dbItem.unidad || dbItem.unit || '',
                          valor_actual: dbItem.valor,
                          ultimo_valor: dbItem.valor
                        });
                      }
                    });

                    if (varsMap.size === 0) {
                      const defaults = [
                        { key: 'temperatura', data_type: 'temperatura', nombre: isEn ? 'Temperature' : 'Temperatura', unidad: '°C', val: n.temperatura ?? n.ultima_temperatura },
                        { key: 'humedad', data_type: 'humedad', nombre: isEn ? 'Humidity' : 'Humedad', unidad: '%', val: n.humedad ?? n.ultima_humedad },
                        { key: 'presion', data_type: 'presion', nombre: isEn ? 'Pressure' : 'Presión', unidad: 'hPa', val: n.presion ?? n.ultima_presion }
                      ];

                      defaults.forEach(d => {
                        varsMap.set(d.key, {
                          key: d.key,
                          data_type: d.data_type,
                          nombre: d.nombre,
                          unidad: d.unidad,
                          valor_actual: d.val,
                          ultimo_valor: d.val
                        });
                      });
                    }

                    // Extraer valor crudo más reciente con todos sus decimales
                    varsMap.forEach((item, key) => {
                      let rawVal = null;

                      // 1. Coincidencia en historial reciente (recientes de BD, idéntico a VisualizarMapa)
                      if (lastRecent) {
                        if (lastRecent[key] !== undefined && lastRecent[key] !== null) {
                          rawVal = lastRecent[key];
                        } else {
                          const norm = key.replace(/[^a-z0-9]/g, '');
                          const foundK = Object.keys(lastRecent).find(k => k.toLowerCase().replace(/[^a-z0-9]/g, '') === norm);
                          if (foundK && lastRecent[foundK] !== undefined && lastRecent[foundK] !== null) {
                            rawVal = lastRecent[foundK];
                          }
                        }
                      }

                      // 2. Coincidencia en lecturas ultimas
                      if (rawVal === null || rawVal === undefined) {
                        const matchingUltima = ultimas.find(u => {
                          const uKey = String(u.clave_mqtt || u.data_type || u.nombre || '').toLowerCase().trim();
                          return uKey === key || uKey.replace(/[^a-z0-9]/g, '') === key.replace(/[^a-z0-9]/g, '');
                        });
                        if (matchingUltima && matchingUltima.valor !== undefined && matchingUltima.valor !== null) {
                          rawVal = matchingUltima.valor;
                        }
                      }

                      // 3. Fallback a valores del nodo
                      if (rawVal === null || rawVal === undefined) {
                        rawVal = item.valor_actual ?? item.ultimo_valor ?? item.valor_bd ?? item.valor;
                      }

                      item._rawVal = rawVal;
                    });

                    return Array.from(varsMap.values());
                  };

                  // Resolver valor a mostrar aplicando fórmula como en VisualizarMapa, calculando con todos los decimales y redondeando a dos decimales máximo en pantalla
                  const resolveVariableValue = (v, isLive) => {
                    const rawVal = v._rawVal;
                    if (rawVal === undefined || rawVal === null || rawVal === '' || rawVal === '--' || isNaN(rawVal)) {
                      return '--';
                    }

                    const { valStr, unitStr } = resolveConvertedValueAndUnit(rawVal, v, null, metricasPresets);
                    if (valStr === '--') return '--';

                    const effectiveUnit = unitStr || v.unidad || '';
                    return `${valStr}${effectiveUnit ? ` ${effectiveUnit}` : ''}`;
                  };

                  const nodeVars = getNodeVariables(node);

                  return (
                    <div key={node.id || idx} className="ambient-node-card-vertical">
                      {/* Encabezado de la Tarjeta */}
                      <div className="ambient-card-top">
                        <div className="ambient-avatar-icon">
                          <svg viewBox="0 0 24 24" fill="#b91c1c" width="22" height="22">
                            <circle cx="12" cy="8" r="4" fill="#b91c1c"/>
                            <path d="M12 14c-4.42 0-8 2.69-8 6v1h16v-1c0-3.31-3.58-6-8-6z" fill="#b91c1c"/>
                          </svg>
                        </div>
                        <div className="ambient-node-meta">
                          <span className="ambient-node-name" title={node.nombre || node.nombre_nodo || node.name}>{node.nombre || node.nombre_nodo || node.name || (isEn ? `IoT Node #${node.id}` : `Nodo IoT #${node.id}`)}</span>
                          <span className="ambient-node-sub">{selectedLocation.nombre || node.ubicacion_nombre || node.ubicacion}</span>
                        </div>
                        <span className={`ambient-time-badge ${active ? 'active' : 'inactive'}`}>
                          {active ? (isEn ? 'Active' : 'Activo') : (isEn ? 'Inactive' : 'Inactivo')}
                        </span>
                      </div>

                      {/* CONTENEDOR DE VARIABLES DE DICHO NODO CON SCROLL HORIZONTAL */}
                      {nodeVars.length > 0 && (
                        <div className="node-variables-h-scroll">
                          {nodeVars.map((v, vIdx) => {
                            const displayVal = resolveVariableValue(v, active);
                            const isDash = displayVal === '--';
                            return (
                              <div key={v.key || vIdx} className="node-var-chip">
                                <span className="node-var-chip-label">{v.nombre}</span>
                                <span className={`node-var-chip-val ${isDash ? 'fallback-dash' : ''}`}>{displayVal}</span>
                              </div>
                            );
                          })}
                        </div>
                      )}

                      {/* Descripción o Detalle del Nodo */}
                      {node.descripcion && (
                        <p className="ambient-node-desc">{node.descripcion}</p>
                      )}

                      {/* Botón de Acción Rojo: Redirige a la URL del Nodo en VisualizarMapa (Categorías) */}
                      <div className="ambient-card-action">
                        <button
                          type="button"
                          className="ambient-view-dashboard-btn"
                          onClick={() => {
                            const catPath = isEn ? 'categories' : 'categorias';
                            let query = '';
                            if (node.categoria) {
                              query = `?categoria=${encodeURIComponent(node.categoria)}&nodo=${node.id || ''}`;
                            } else if (node.id) {
                              query = `?nodo=${node.id}`;
                            }
                            navigate(`/${language}/${catPath}${query}`);
                          }}
                        >
                          <span>{isEn ? 'View Node' : 'Ver Nodo'}</span>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16">
                            <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
                            <polyline points="15 3 21 3 21 9" />
                            <line x1="10" y1="14" x2="21" y2="3" />
                          </svg>
                        </button>
                      </div>
                    </div>
                  );
                })
              ) : (
                <div className="drawer-no-nodes-card">
                  <svg viewBox="0 0 24 24" fill="none" stroke="#94a3b8" strokeWidth="1.8" width="32" height="32">
                    <circle cx="12" cy="12" r="10" />
                    <line x1="12" y1="8" x2="12" y2="12" />
                    <line x1="12" y1="16" x2="12.01" y2="16" />
                  </svg>
                  <p className="no-nodes-text">
                    {isEn ? 'No nodes registered at this location.' : 'No hay nodos registrados en esta ubicación.'}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      )}


    </div>
  );
}
