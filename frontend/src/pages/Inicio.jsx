import SEO from "../components/SEO";
import Swal from "sweetalert2";
import { API_BASE_URL, fetchDeduplicated, fetchWithAuth } from "../config/api";
import { useState, useEffect, useRef } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext";
import { usePageTitle } from "../hooks/usePageTitle";
import "../styles/Inicio.css";
import "../styles/ArticulosPublicos.css";
import EditableText from "../components/EditableText";
import EditableImage from "../components/EditableImage";
import HideableSection from "../components/HideableSection";
import DynamicTextSection from "../sections/DynamicTextSection";
import PhotoCarouselSection from "../sections/PhotoCarouselSection";
import { useInterfaceText } from "../context/InterfaceTextContext";
import { useInterfaceImage } from "../context/InterfaceImageContext";
import IotJpg from "../assets/IOT.jpg";
import iotGraficoLogo from "../assets/IOT-GRAFICO.png";
import { formatExternalUrl } from "../utils/urlUtils";

const formatAcademicYear = (dateStr) => {
  if (!dateStr) return 'Manta, 2026';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return 'Manta, 2026';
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

const formatFecha = (dateStr, lang = 'es') => {
  if (!dateStr) return '';
  try {
    const date = new Date(dateStr);
    if (isNaN(date.getTime())) return String(dateStr);
    const monthNamesEs = ['Enero', 'Febrero', 'Marzo', 'Abril', 'Mayo', 'Junio', 'Julio', 'Agosto', 'Septiembre', 'Octubre', 'Noviembre', 'Diciembre'];
    const monthNamesEn = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
    const month = lang === 'en' ? monthNamesEn[date.getMonth()] : monthNamesEs[date.getMonth()];
    const day = date.getDate();
    const year = date.getFullYear();
    return `${month.toUpperCase()} ${day}, ${year}`;
  } catch (e) {
    return String(dateStr);
  }
};

const ShieldCheckIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="22" height="22" strokeLinecap="round" strokeLinejoin="round">
    <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
  </svg>
);
const ZapIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="22" height="22" strokeLinecap="round" strokeLinejoin="round">
    <polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2" />
  </svg>
);
const ActivityIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="22" height="22" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="22 12 18 12 15 21 9 3 6 12 2 12" />
  </svg>
);
const CpuIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20" strokeLinecap="round" strokeLinejoin="round">
    <rect x="4" y="4" width="16" height="16" rx="2" ry="2" />
    <rect x="9" y="9" width="6" height="6" />
    <line x1="9" y1="1" x2="9" y2="4" />
    <line x1="15" y1="1" x2="15" y2="4" />
    <line x1="9" y1="20" x2="9" y2="23" />
    <line x1="15" y1="20" x2="15" y2="23" />
    <line x1="20" y1="9" x2="23" y2="9" />
    <line x1="20" y1="15" x2="23" y2="15" />
    <line x1="1" y1="9" x2="4" y2="9" />
    <line x1="1" y1="15" x2="4" y2="15" />
  </svg>
);
const DatabaseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20" strokeLinecap="round" strokeLinejoin="round">
    <ellipse cx="12" cy="5" rx="9" ry="3" />
    <path d="M3 5v14c0 1.66 4 3 9 3s9-1.34 9-3V5" />
    <path d="M3 12c0 1.66 4 3 9 3s9-1.34 9-3" />
  </svg>
);
const WifiIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20" strokeLinecap="round" strokeLinejoin="round">
    <path d="M5 12.55a11 11 0 0 1 14.08 0" />
    <path d="M1.42 9a16 16 0 0 1 21.16 0" />
    <path d="M8.53 16.11a6 6 0 0 1 6.95 0" />
    <line x1="12" y1="20" x2="12.01" y2="20" />
  </svg>
);
const GlobeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="20" height="20" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="12" cy="12" r="10" />
    <line x1="2" y1="12" x2="22" y2="12" />
    <path d="M12 2a15.3 15.3 0 0 1 4 10 15.3 15.3 0 0 1-4 10 15.3 15.3 0 0 1-4-10 15.3 15.3 0 0 1 4-10z" />
  </svg>
);
const CalendarIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16">
    <rect x="3" y="4" width="18" height="18" rx="2" ry="2" />
    <line x1="16" y1="2" x2="16" y2="6" />
    <line x1="8" y1="2" x2="8" y2="6" />
    <line x1="3" y1="10" x2="21" y2="10" />
  </svg>
);
const BookOpenIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="22" height="22">
    <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z" />
    <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z" />
  </svg>
);

const NewspaperIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" width="36" height="36">
    <path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2" />
    <path d="M18 14h-8" />
    <path d="M15 18h-5" />
    <rect x="10" y="6" width="8" height="4" rx="1" fill="currentColor" opacity="0.3" />
  </svg>
);

const TrophyIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20" strokeLinecap="round" strokeLinejoin="round">
    <path d="M6 9H4.5a2.5 2.5 0 0 1 0-5H6" />
    <path d="M18 9h1.5a2.5 2.5 0 0 0 0-5H18" />
    <path d="M4 22h16" />
    <path d="M10 14.66V17c0 .55-.47.98-.97 1.21C7.85 18.75 7 20.24 7 22" />
    <path d="M14 14.66V17c0 .55.47.98.97 1.21C16.15 18.75 17 20.24 17 22" />
    <path d="M18 2H6v7a6 6 0 0 0 12 0V2z" />
  </svg>
);

const ExternalLinkIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="16" height="16" strokeLinecap="round" strokeLinejoin="round">
    <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6" />
    <polyline points="15 3 21 3 21 9" />
    <line x1="10" y1="14" x2="21" y2="3" />
  </svg>
);

export default function Inicio() {
  const navigate = useNavigate();
  const { language, t } = useLanguage();
  usePageTitle(language === 'en' ? 'Home' : 'Inicio');
  const { images, deleteImage } = useInterfaceImage();

  const [noticias, setNoticias] = useState([]);
  const [articulos, setArticulos] = useState([]);
  const [openNoticias, setOpenNoticias] = useState(true);
  const [openArticulos, setOpenArticulos] = useState(false);

  const noticiasCarouselRef = useRef(null);
  const articulosCarouselRef = useRef(null);

  const [nodosCount, setNodosCount] = useState(0);
  const [categoriasCount, setCategoriasCount] = useState(0);

  const [canScrollLeftNoticias, setCanScrollLeftNoticias] = useState(false);
  const [canScrollRightNoticias, setCanScrollRightNoticias] = useState(true);
  const [canScrollLeftArticulos, setCanScrollLeftArticulos] = useState(false);
  const [canScrollRightArticulos, setCanScrollRightArticulos] = useState(true);

  const checkNoticiasScrollPosition = () => {
    if (noticiasCarouselRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = noticiasCarouselRef.current;
      setCanScrollLeftNoticias(scrollLeft > 0);
      setCanScrollRightNoticias(Math.ceil(scrollLeft + clientWidth) < scrollWidth);
    }
  };

  const checkArticulosScrollPosition = () => {
    if (articulosCarouselRef.current) {
      const { scrollLeft, scrollWidth, clientWidth } = articulosCarouselRef.current;
      setCanScrollLeftArticulos(scrollLeft > 0);
      setCanScrollRightArticulos(Math.ceil(scrollLeft + clientWidth) < scrollWidth);
    }
  };

  useEffect(() => {
    checkNoticiasScrollPosition();
    checkArticulosScrollPosition();
    window.addEventListener('resize', checkNoticiasScrollPosition);
    window.addEventListener('resize', checkArticulosScrollPosition);
    return () => {
      window.removeEventListener('resize', checkNoticiasScrollPosition);
      window.removeEventListener('resize', checkArticulosScrollPosition);
    };
  }, [noticias, articulos, openNoticias, openArticulos]);

  const [noticiasTimerKey, setNoticiasTimerKey] = useState(0);
  const [articulosTimerKey, setArticulosTimerKey] = useState(0);
  const [noticiasAnimDir, setNoticiasAnimDir] = useState('right');
  const [articulosAnimDir, setArticulosAnimDir] = useState('right');

  const scrollNoticias = (direction) => {
    if (!noticiasCarouselRef.current) return;
    const container = noticiasCarouselRef.current;
    const firstCard = container.querySelector('.portal-news-card');
    const cardWidth = firstCard ? firstCard.offsetWidth : 360;
    const scrollStep = cardWidth + 35;

    if (direction === 'left') {
      if (container.scrollLeft <= 10) {
        container.scrollTo({ left: container.scrollWidth, behavior: 'smooth' });
      } else {
        container.scrollBy({ left: -scrollStep, behavior: 'smooth' });
      }
    } else {
      if (Math.ceil(container.scrollLeft + container.clientWidth) >= container.scrollWidth - 10) {
        container.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        container.scrollBy({ left: scrollStep, behavior: 'smooth' });
      }
    }
    setNoticiasTimerKey(k => k + 1);
  };

  const scrollArticulos = (direction) => {
    if (!articulosCarouselRef.current) return;
    const container = articulosCarouselRef.current;
    const firstCard = container.querySelector('.pub-art-card');
    const cardWidth = firstCard ? firstCard.offsetWidth : 360;
    const scrollStep = cardWidth + 35;

    if (direction === 'left') {
      if (container.scrollLeft <= 10) {
        container.scrollTo({ left: container.scrollWidth, behavior: 'smooth' });
      } else {
        container.scrollBy({ left: -scrollStep, behavior: 'smooth' });
      }
    } else {
      if (Math.ceil(container.scrollLeft + container.clientWidth) >= container.scrollWidth - 10) {
        container.scrollTo({ left: 0, behavior: 'smooth' });
      } else {
        container.scrollBy({ left: scrollStep, behavior: 'smooth' });
      }
    }
    setArticulosTimerKey(k => k + 1);
  };

  const [isNoticiasHovered, setIsNoticiasHovered] = useState(false);
  const [isArticulosHovered, setIsArticulosHovered] = useState(false);

  // Auto-scroll de noticias cada 3s si no hay interacción (reinicia temporizador al hacer clic)
  useEffect(() => {
    if (isNoticiasHovered || !openNoticias || noticias.length <= 1) return;
    const timer = setInterval(() => {
      scrollNoticias('right');
    }, 3000);
    return () => clearInterval(timer);
  }, [isNoticiasHovered, openNoticias, noticias.length, noticiasTimerKey]);

  // Auto-scroll de artículos cada 3s si no hay interacción (reinicia temporizador al hacer clic)
  useEffect(() => {
    if (isArticulosHovered || !openArticulos || articulos.length <= 1) return;
    const timer = setInterval(() => {
      scrollArticulos('right');
    }, 3000);
    return () => clearInterval(timer);
  }, [isArticulosHovered, openArticulos, articulos.length, articulosTimerKey]);

  const { texts, updateText, editMode } = useInterfaceText();
  const dbHeroEntry = images["home_hero_bg"];
  const heroBgUrl = dbHeroEntry?.image_data
    ? (dbHeroEntry.image_data.startsWith("http")
      ? dbHeroEntry.image_data
      : dbHeroEntry.image_data.startsWith("/")
        ? `${API_BASE_URL.replace(/\/api\/?$/, "")}${dbHeroEntry.image_data}`
        : `data:${dbHeroEntry.mime_type};base64,${dbHeroEntry.image_data.replace(/^data:[^;]+;base64,/, "")}`)
    : IotJpg;

  const mapSlug = language === "en" ? "categories" : "categorias";
  const articlesSlug = language === "en" ? "articles" : "articulos";
  const newsSlug = language === "en" ? "news" : "noticias";

  const DEFAULT_MIDDLE_SECTIONS = [
    { id: "home_about", type: "builtin_about" },
    { id: "home_contest", type: "builtin_contest" },
    { id: "home_infra", type: "builtin_infra" },
  ];

  let middleSections = DEFAULT_MIDDLE_SECTIONS;
  try {
    if (texts["home_sections_layout"]) {
      const parsed = JSON.parse(texts["home_sections_layout"]);
      if (Array.isArray(parsed) && parsed.length > 0) {
        middleSections = parsed;
      }
    }
  } catch (e) {
    console.error("Error parsing home_sections_layout:", e);
  }

  const saveMiddleSections = async (nextSections) => {
    await updateText("home_sections_layout", JSON.stringify(nextSections));
  };

  const moveSection = async (index, direction) => {
    const targetIndex = index + direction;
    if (targetIndex < 0 || targetIndex >= middleSections.length) return;
    const next = [...middleSections];
    [next[index], next[targetIndex]] = [next[targetIndex], next[index]];
    await saveMiddleSections(next);
    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Sección movida",
      showConfirmButton: false,
      timer: 1600,
      didOpen: () => {
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";
        document.body.style.pointerEvents = "none";
        window.__blockCtx = (e) => e.preventDefault();
        window.addEventListener("contextmenu", window.__blockCtx, true);
      },
      willClose: () => {
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
        document.body.style.pointerEvents = "";
        if (window.__blockCtx) window.removeEventListener("contextmenu", window.__blockCtx, true);
      },
    });
  };

  const [openAddMenuIdx, setOpenAddMenuIdx] = useState(null);
  const [previewSections, setPreviewSections] = useState({});

  useEffect(() => {
    if (!editMode) {
      setPreviewSections({});
      setOpenAddMenuIdx(null);
    }
  }, [editMode]);

  const toggleSectionPreview = (sectionId) => {
    setPreviewSections((prev) => ({ ...prev, [sectionId]: !prev[sectionId] }));
  };

  const addCustomSection = async (templateType, insertAtIndex = null) => {
    const newId = `custom_${Date.now()}`;
    const next = [...middleSections];
    if (insertAtIndex !== null && insertAtIndex >= 0 && insertAtIndex <= next.length) {
      next.splice(insertAtIndex, 0, { id: newId, type: templateType });
    } else {
      next.push({ id: newId, type: templateType });
    }
    setOpenAddMenuIdx(null);
    await saveMiddleSections(next);
    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Sección añadida",
      showConfirmButton: false,
      timer: 1600,
      didOpen: () => {
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";
        document.body.style.pointerEvents = "none";
        window.__blockCtx = (e) => e.preventDefault();
        window.addEventListener("contextmenu", window.__blockCtx, true);
      },
      willClose: () => {
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
        document.body.style.pointerEvents = "";
        if (window.__blockCtx) window.removeEventListener("contextmenu", window.__blockCtx, true);
      },
    });
  };

  const deleteCustomSection = async (id) => {
    const next = middleSections.filter((s) => s.id !== id);
    await saveMiddleSections(next);
    const carouselImgs = getSectionItems(`${id}_carousel_images`, [`${id}_slide1`]);
    const sideImgs = getSectionItems(`${id}_side_images`, [`${id}_side_img`]);
    for (const imgKey of [...carouselImgs, ...sideImgs]) {
      if (images[imgKey]) {
        try { await deleteImage(imgKey); } catch {}
      }
    }
    try {
      await fetchWithAuth(`${API_BASE_URL}/interface-texts/prefix/${encodeURIComponent(id)}`, { method: "DELETE" });
    } catch {}
    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: "Sección eliminada",
      showConfirmButton: false,
      timer: 1600,
      didOpen: () => {
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";
        document.body.style.pointerEvents = "none";
        window.__blockCtx = (e) => e.preventDefault();
        window.addEventListener("contextmenu", window.__blockCtx, true);
      },
      willClose: () => {
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
        document.body.style.pointerEvents = "";
        if (window.__blockCtx) window.removeEventListener("contextmenu", window.__blockCtx, true);
      },
    });
  };

  let aboutExtraParagraphs = [];
  try {
    if (texts["home_about_extra_paragraphs"]) {
      const parsed = JSON.parse(texts["home_about_extra_paragraphs"]);
      if (Array.isArray(parsed)) aboutExtraParagraphs = parsed;
    }
  } catch {
    aboutExtraParagraphs = [];
  }

  const addAboutParagraph = async () => {
    const key = `home_about_extra_p_${Date.now()}`;
    const next = [...aboutExtraParagraphs, key];
    await updateText("home_about_extra_paragraphs", JSON.stringify(next));
  };

  const removeAboutParagraph = async (key) => {
    const next = aboutExtraParagraphs.filter((k) => k !== key);
    await updateText("home_about_extra_paragraphs", JSON.stringify(next));
  };

  const getSectionItems = (listKey, defaultItems = []) => {
    try {
      if (texts[listKey]) {
        const parsed = JSON.parse(texts[listKey]);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      return defaultItems;
    }
    return defaultItems;
  };

  const addSectionItem = async (listKey, prefix, defaultItems = []) => {
    const current = getSectionItems(listKey, defaultItems);
    const next = [...current, `${prefix}_${Date.now()}`];
    await updateText(listKey, JSON.stringify(next));
    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title: listKey.includes("cards") ? "Cuadro añadido" : "Elemento añadido",
      showConfirmButton: false,
      timer: 1800,
      didOpen: () => {
        document.documentElement.style.overflow = "hidden";
        document.body.style.overflow = "hidden";
        document.body.style.pointerEvents = "none";
        window.__blockCtx = (e) => e.preventDefault();
        window.addEventListener("contextmenu", window.__blockCtx, true);
      },
      willClose: () => {
        document.documentElement.style.overflow = "";
        document.body.style.overflow = "";
        document.body.style.pointerEvents = "";
        if (window.__blockCtx) window.removeEventListener("contextmenu", window.__blockCtx, true);
      },
    });
  };

  const removeSectionItem = async (listKey, itemKey, defaultItems = []) => {
    const current = getSectionItems(listKey, defaultItems);
    const next = current.filter((k) => k !== itemKey);
    await updateText(listKey, JSON.stringify(next));
    if (listKey.includes("paragraph") || listKey.includes("cards")) {
      Swal.fire({
        toast: true,
        position: "top-end",
        icon: "success",
        title: listKey.includes("cards") ? "Cuadro eliminado" : "Párrafo eliminado",
        showConfirmButton: false,
        timer: 2000,
        didOpen: () => {
          document.documentElement.style.overflow = "hidden";
          document.body.style.overflow = "hidden";
          document.body.style.pointerEvents = "none";
          window.__blockCtx = (e) => e.preventDefault();
          window.addEventListener("contextmenu", window.__blockCtx, true);
        },
        willClose: () => {
          document.documentElement.style.overflow = "";
          document.body.style.overflow = "";
          document.body.style.pointerEvents = "";
          if (window.__blockCtx) window.removeEventListener("contextmenu", window.__blockCtx, true);
        },
      });
    }
  };

  const renderAddSectionBar = (insertAtIndex) => {
    if (!editMode) return null;
    const isOpen = openAddMenuIdx === insertAtIndex;
    return (
      <div
        style={{
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          gap: "10px",
          padding: "12px 16px",
          background: "#f8fafc",
          borderTop: "1px dashed #cbd5e1",
          borderBottom: "1px dashed #cbd5e1",
        }}
      >
        <button
          type="button"
          onClick={() => setOpenAddMenuIdx(isOpen ? null : insertAtIndex)}
          style={{
            padding: "6px 14px",
            fontSize: "0.82rem",
            fontWeight: 600,
            borderRadius: "8px",
            border: "1px dashed #3b82f6",
            background: isOpen ? "#eff6ff" : "#ffffff",
            color: "#1d4ed8",
            cursor: "pointer",
          }}
        >
          {isOpen ? '✕ Cerrar opciones' : '+ Añadir sección aquí'}
        </button>
        {isOpen && (
          <div style={{ display: "flex", justifyContent: "center", alignItems: "center", gap: "10px", flexWrap: "wrap" }}>
            <button
              type="button"
              onClick={() => addCustomSection("custom_photo_carousel", insertAtIndex)}
              style={{ padding: "8px 14px", fontSize: "0.85rem", fontWeight: 600, borderRadius: "8px", border: "1px solid #ef4444", background: "#ef4444", color: "#ffffff", cursor: "pointer" }}
            >
              + Carrusel de Fotos
            </button>
            <button
              type="button"
              onClick={() => addCustomSection("custom_text_only", insertAtIndex)}
              style={{ padding: "8px 14px", fontSize: "0.85rem", fontWeight: 600, borderRadius: "8px", border: "1px solid #2563eb", background: "#2563eb", color: "#ffffff", cursor: "pointer" }}
            >
              + Texto + Imagen
            </button>
          </div>
        )}
      </div>
    );
  };

  const SOCIAL_NETWORKS = [
    { key: "facebook", label: "Facebook", color: "#1877F2", svg: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z" /></svg> },
    { key: "instagram", label: "Instagram", color: "#E4405F", svg: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M7.8 2h8.4C19.4 2 22 4.6 22 7.8v8.4a5.8 5.8 0 0 1-5.8 5.8H7.8C4.6 22 2 19.4 2 16.2V7.8A5.8 5.8 0 0 1 7.8 2m-.2 2A3.6 3.6 0 0 0 4 7.6v8.8C4 18.39 5.61 20 7.6 20h8.8a3.6 3.6 0 0 0 3.6-3.6V7.6C20 5.61 18.39 4 16.4 4H7.6m9.65 1.5a1.25 1.25 0 0 1 1.25 1.25A1.25 1.25 0 0 1 17.25 8 1.25 1.25 0 0 1 16 6.75a1.25 1.25 0 0 1 1.25-1.25M12 7a5 5 0 0 1 5 5 5 5 0 0 1-5 5 5 5 0 0 1-5-5 5 5 0 0 1 5-5m0 2a3 3 0 0 0-3 3 3 3 0 0 0 3 3 3 3 0 0 0 3-3 3 3 0 0 0-3-3z" /></svg> },
    { key: "x", label: "X", color: "#0f172a", svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" /></svg> },
    { key: "tiktok", label: "TikTok", color: "#000000", svg: <svg width="18" height="18" viewBox="0 0 24 24" fill="currentColor"><path d="M19.59 6.69a4.83 4.83 0 0 1-3.77-4.25V2h-3.45v13.67a2.89 2.89 0 0 1-5.2 1.74 2.89 2.89 0 0 1 2.31-4.64 2.93 2.93 0 0 1 .88.13V9.4a6.84 6.84 0 0 0-1-.05A6.33 6.33 0 0 0 5 20.1a6.34 6.34 0 0 0 10.86-4.43v-7a8.16 8.16 0 0 0 4.77 1.52v-3.4a4.85 4.85 0 0 1-1-.1z" /></svg> },
    { key: "youtube", label: "YouTube", color: "#FF0000", svg: <svg width="20" height="20" viewBox="0 0 24 24" fill="currentColor"><path d="M23.498 6.186a3.016 3.016 0 0 0-2.122-2.136C19.505 3.545 12 3.545 12 3.545s-7.505 0-9.377.505A3.017 3.017 0 0 0 .502 6.186C0 8.07 0 12 0 12s0 3.93.502 5.814a3.016 3.016 0 0 0 2.122 2.136c1.871.505 9.376.505 9.376.505s7.505 0 9.377-.505a3.015 3.015 0 0 0 2.122-2.136C24 15.93 24 12 24 12s0-3.93-.502-5.814zM9.545 15.568V8.432L15.818 12l-6.273 3.568z" /></svg> },
  ];

  const renderSocialsBlock = (sectionId, allowEdit = true) => {
    const showSocials = texts[`${sectionId}_show_socials`] === "true";
    const activeSocials = SOCIAL_NETWORKS.filter((net) => {
      const val = (texts[`${sectionId}_social_${net.key}`] || "").trim();
      return val.length > 0 && val !== "https://";
    });

    if (!showSocials && (!editMode || !allowEdit)) return null;

    return (
      <div style={{ marginTop: "16px" }}>
        {showSocials && activeSocials.length > 0 && (
          <div style={{ display: "flex", alignItems: "center", gap: "12px", flexWrap: "wrap", marginBottom: editMode ? "12px" : "0" }}>
            {activeSocials.map((net) => (
              <a
                key={net.key}
                href={formatExternalUrl(texts[`${sectionId}_social_${net.key}`])}
                target="_blank"
                rel="noopener noreferrer"
                title={net.label}
                style={{
                  width: "40px",
                  height: "40px",
                  borderRadius: "50%",
                  background: net.color,
                  color: "#ffffff",
                  display: "inline-flex",
                  alignItems: "center",
                  justifyContent: "center",
                  boxShadow: "0 4px 10px rgba(0,0,0,0.12)",
                  transition: "transform 0.2s",
                }}
              >
                {net.svg}
              </a>
            ))}
          </div>
        )}
        {editMode && allowEdit && showSocials && (
          <div style={{ padding: "12px", background: "#f8fafc", border: "1px dashed #cbd5e1", borderRadius: "10px", display: "flex", flexDirection: "column", gap: "8px" }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <span style={{ fontSize: "0.8rem", fontWeight: 700, color: "#334155" }}>Redes Sociales (deja vacío para ocultar):</span>
              <button
                type="button"
                onClick={async () => {
                  await updateText(`${sectionId}_show_socials`, "false");
                  for (const net of SOCIAL_NETWORKS) {
                    if (texts[`${sectionId}_social_${net.key}`]) {
                      await updateText(`${sectionId}_social_${net.key}`, "");
                    }
                  }
                }}
                style={{ fontSize: "0.72rem", color: "#dc2626", background: "transparent", border: "none", cursor: "pointer" }}
              >
                S" Quitar redes
              </button>
            </div>
            {SOCIAL_NETWORKS.map((net) => (
              <div key={net.key} style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.8rem" }}>
                <span style={{ width: "80px", fontWeight: 600, color: net.color }}>{net.label}:</span>
                <EditableText textKey={`${sectionId}_social_${net.key}`} defaultText="https://" maxLength={300} />
              </div>
            ))}
          </div>
        )}
      </div>
    );
  };

  const renderSectionOrderControls = (index, total, sectionId, isCustom) => {
    if (!editMode) return null;
    const isPreview = !!previewSections[sectionId];
    return (
      <div
        style={{
          display: "flex",
          justifyContent: "flex-end",
          alignItems: "center",
          gap: "8px",
          padding: "8px 16px",
          background: "rgba(15, 23, 42, 0.04)",
          borderBottom: "1px dashed rgba(148, 163, 184, 0.4)",
        }}
      >
        <button
          type="button"
          onClick={() => toggleSectionPreview(sectionId)}
          title={isPreview ? "Volver a editar esta sección" : "Vista previa sin iconos de edición"}
          style={{
            padding: "5px 8px",
            borderRadius: "6px",
            border: "1px solid #cbd5e1",
            background: isPreview ? "#0f172a" : "#ffffff",
            color: isPreview ? "#ffffff" : "#334155",
            cursor: "pointer",
            display: "inline-flex",
            alignItems: "center",
            justifyContent: "center",
          }}
        >
          {isPreview ? (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" /><line x1="1" y1="1" x2="23" y2="23" /></svg>
          ) : (
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z" /><circle cx="12" cy="12" r="3" /></svg>
          )}
        </button>
        <button
          type="button"
          disabled={index === 0}
          onClick={() => moveSection(index, -1)}
          style={{
            padding: "4px 10px",
            fontSize: "0.78rem",
            fontWeight: 600,
            borderRadius: "6px",
            border: "1px solid #cbd5e1",
            background: index === 0 ? "#f1f5f9" : "#ffffff",
            color: index === 0 ? "#94a3b8" : "#1e293b",
            cursor: index === 0 ? "not-allowed" : "pointer",
          }}
        >
           <span style={{display:"inline-flex",alignItems:"center",gap:"4px"}}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg> Subir</span></button>
        <button
          type="button"
          disabled={index === total - 1}
          onClick={() => moveSection(index, 1)}
          style={{
            padding: "4px 10px",
            fontSize: "0.78rem",
            fontWeight: 600,
            borderRadius: "6px",
            border: "1px solid #cbd5e1",
            background: index === total - 1 ? "#f1f5f9" : "#ffffff",
            color: index === total - 1 ? "#94a3b8" : "#1e293b",
            cursor: index === total - 1 ? "not-allowed" : "pointer",
          }}
        >
           <span style={{display:"inline-flex",alignItems:"center",gap:"4px"}}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg> Bajar</span></button>
        {isCustom && (
          <button
            type="button"
            onClick={() => deleteCustomSection(sectionId)}
            style={{
              padding: "4px 10px",
              fontSize: "0.78rem",
              fontWeight: 600,
              borderRadius: "6px",
              border: "1px solid #fecaca",
              background: "#fef2f2",
              color: "#dc2626",
              cursor: "pointer",
            }}
          >
            <span style={{display:"inline-flex",alignItems:"center",gap:"4px"}}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg> Eliminar</span></button>
        )}
      </div>
    );
  };

  const handleItemClick = (n) => {
    if (n.tipo === 'articulo') {
      if (n.tipo_registro === 'PDF' && n.url_pdf) {
        window.open(formatExternalUrl(n.url_pdf), '_blank');
      } else {
        navigate(`/${language}/${articlesSlug}?id=${n.id}`);
      }
    } else {
      navigate(`/${language}/${newsSlug}?id=${n.id}`);
    }
  };

  useEffect(() => {
    const fetchNoticias = fetchDeduplicated(`${API_BASE_URL}/noticias?estado=Publicado&limit=15&lang=${language}`).then(res => res.json()).catch(() => []);
    const fetchArticulos = fetchDeduplicated(`${API_BASE_URL}/articulos?estado=Publicado&limit=15&lang=${language}`).then(res => res.json()).catch(() => []);
    const fetchNodosCount = fetchDeduplicated(`${API_BASE_URL}/nodos/count`).then(res => res.json()).catch(() => ({ count: 0 }));
    const fetchCategoriasCount = fetchDeduplicated(`${API_BASE_URL}/categorias/count`).then(res => res.json()).catch(() => ({ count: 0 }));

    Promise.all([fetchNoticias, fetchArticulos, fetchNodosCount, fetchCategoriasCount])
      .then(([dataNoticias, dataArticulos, resNodos, resCategorias]) => {
        setNodosCount(resNodos?.count ?? 0);
        setCategoriasCount(resCategorias?.count ?? 0);

        const listNoticias = (dataNoticias && Array.isArray(dataNoticias.data))
          ? dataNoticias.data
          : (Array.isArray(dataNoticias) ? dataNoticias : []);

        const listArticulos = (dataArticulos && Array.isArray(dataArticulos.data))
          ? dataArticulos.data
          : (Array.isArray(dataArticulos) ? dataArticulos : []);

        const noticiasList = listNoticias
          .filter(item => item.estado === 'Publicado')
          .sort((a, b) => {
            const dateA = new Date(a.updated_at || a.updatedAt || a.created_at || a.createdAt || 0);
            const dateB = new Date(b.updated_at || b.updatedAt || b.created_at || b.createdAt || 0);
            return dateB - dateA;
          })
          .map(item => {
            const dateToUse = item.created_at || item.createdAt || item.updated_at || item.updatedAt;
            return {
              id: item.id,
              tipo: 'noticia',
              titulo: item.titulo,
              autor: item.autor,
              contenido: item.contenido,
              imagenUrl: (() => {
                const rawImg = item.imagen_portada || item.imagen_url || item.imagenUrl || '';
                return rawImg.startsWith('/') ? `${API_BASE_URL.replace(/\/api\/?$/, '')}${rawImg}` : rawImg;
              })(),
              createdAt: dateToUse ? new Date(dateToUse) : new Date(0),
              fechaStr: formatFecha(dateToUse, language)
            };
          });

        const articulosList = listArticulos
          .filter(item => item.estado === 'Publicado')
          .sort((a, b) => {
            const dateA = new Date(a.fecha_publicacion || a.updated_at || a.updatedAt || a.created_at || a.createdAt || 0);
            const dateB = new Date(b.fecha_publicacion || b.updated_at || b.updatedAt || b.created_at || b.createdAt || 0);
            return dateB - dateA;
          })
          .map(item => {
            const dateToUse = item.fecha_publicacion || item.updated_at || item.updatedAt || item.created_at || item.createdAt;
            return {
              ...item,
              id: item.id,
              tipo: 'articulo',
              tipo_registro: item.tipo_registro,
              revista: item.revista,
              titulo: item.titulo,
              autores: item.autores,
              url_pdf: item.url_pdf,
              imagen_portada: item.imagen_portada || null,
              fecha_publicacion: item.fecha_publicacion || null,
              createdAt: dateToUse ? new Date(dateToUse) : new Date(0),
              created_at: dateToUse
            };
          });

        setNoticias(noticiasList);
        setArticulos(articulosList);
      })
      .catch(err => {
        console.error("Error loading updates for home portal:", err);
      });
  }, [language]);

  const obtenerResumen = (contenidoRaw) => {
    let text = '';
    try {
      if (contenidoRaw && typeof contenidoRaw === 'string' && (contenidoRaw.startsWith('[') || contenidoRaw.startsWith('{'))) {
        const blocks = JSON.parse(contenidoRaw);
        if (Array.isArray(blocks)) {
          const textBlocks = blocks.filter(b => (b.type === 'text' || b.type === 'texto') && b.value);
          if (textBlocks.length > 0) {
            text = textBlocks[0].value;
          }
        }
      } else if (Array.isArray(contenidoRaw)) {
        const textBlocks = contenidoRaw.filter(b => (b.type === 'text' || b.type === 'texto') && b.value);
        if (textBlocks.length > 0) {
          text = textBlocks[0].value;
        }
      }
    } catch (e) { }
    if (!text) {
      text = contenidoRaw && typeof contenidoRaw === 'string' ? contenidoRaw : '';
    }

    // Limpiar completamente cualquier etiqueta HTML, estilos, &nbsp;, &emsp;, etc.
    const cleanText = text
      .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, '')
      .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, '')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&emsp;/gi, ' ')
      .replace(/\s+/g, ' ')
      .trim();

    if (cleanText.length > 360) {
      const truncated = cleanText.substring(0, 360);
      const lastSpace = truncated.lastIndexOf(' ');
      const clean = lastSpace > 0 ? truncated.substring(0, lastSpace) : truncated;
      return `${clean} [...]`;
    }
    return cleanText;
  };

  const ARCHITECTURE_STEPS = [
    { step: "01", title: t("home.arch_step_1_title", "Sensores Físicos"), desc: t("home.arch_step_1_desc", "Puntos terminales calibrados de medición desplegados en campo."), icon: <CpuIcon /> },
    { step: "02", title: t("home.arch_step_2_title", "Red Inalámbrica"), desc: t("home.arch_step_2_desc", "Transmisión de paquetes a través de gateways LoRaWAN dedicados y Wi-Fi."), icon: <WifiIcon /> },
    { step: "03", title: t("home.arch_step_3_title", "Broker & DB"), desc: t("home.arch_step_3_desc", "Recepción centralizada mediante broker MQTT y persistencia segura en base de datos."), icon: <DatabaseIcon /> },
    { step: "04", title: t("home.arch_step_4_title", "Portal de Gestión"), desc: t("home.arch_step_4_desc", "Interfaces web responsivas y paneles de control analíticos para toma de decisiones."), icon: <GlobeIcon /> }
  ];

  return (
    <main className="public-portal-main">
      <SEO
        title={language === 'en' ? "Home - IoT ULEAM" : "Inicio - IoT ULEAM"}
        description={language === 'en' ? "IoT telemetry monitoring platform for ULEAM. Discover real-time data, historical analysis, and more." : "Plataforma de monitoreo de telemetría IoT para la ULEAM. Descubre datos en tiempo real, análisis histórico y más."}
      />
      <HideableSection sectionKey="home_hero">
        <section
          className="portal-hero"
          style={{ backgroundImage: `linear-gradient(rgba(11, 15, 25, 0.76), rgba(11, 15, 25, 0.90)), url(${heroBgUrl})` }}
        >
          <EditableImage
            imageKey="home_hero_bg"
            defaultSrc={IotJpg}
            alt="Fondo Héroe IoT ULEAM"
            recommendedWidth={1920}
            recommendedHeight={1080}
            compress={false}
            hint="Imagen de fondo principal de la sección héroe de la página de Inicio (Recomendado 1920  1080 px)."
            style={{ display: "none" }}
            wrapperStyle={{ position: "absolute", top: "24px", right: "24px", zIndex: 30, width: "36px", height: "36px" }}
          />
          <div className="hero-bg-overlay" />
          <div className="hero-grid-pattern" />

          <div className="hero-container">
            <div className="hero-badge">
              <span className="badge-text"><EditableText textKey="home_hero_badge" defaultText="UNIVERSIDAD LAICA ELOY ALFARO DE MANABÍ" maxLength={50} /></span>
            </div>
            <h1 className="hero-title-main">
              <EditableText textKey="home_hero_title" defaultText={t("home.hero_title", "Ecosistema de Internet de las Cosas IoT")} maxLength={50} />
            </h1>
            <p className="hero-desc">
              <EditableText textKey="home_hero_desc" defaultText={t("home.hero_subtitle", "Una plataforma diseñada para la automatización, monitorización de recursos y la investigación académica.")} isTextArea={true} maxLength={200} />
            </p>
            <div className="hero-actions">
              <Link to={`/${language}/${mapSlug}`} className="btn-portal-primary">
                <EditableText textKey="home_hero_btn_live" defaultText={t("home.explore_map", "Monitoreo en Vivo")} maxLength={25} />
              </Link>
            </div>
          </div>
        </section>
      </HideableSection>

      {middleSections.map((section, idx) => {
        const total = middleSections.length;
        const isSecPreview = !!previewSections[section.id];
        if (section.type === "builtin_about") {
          return (
            <div key={section.id} className={isSecPreview ? "section-preview-mode" : ""}>
              <style>{`
                .section-preview-mode button[title^="Editar"],
                .section-preview-mode .eimg-edit-btn,
                .section-preview-mode .eimg-edit-overlay,
                .section-preview-mode .eimg-trigger-btn,
                .section-preview-mode button[style*="dashed"] {
                  display: none !important;
                }
                .section-preview-mode div[style*="dashed"],
                .section-preview-mode p[style*="dashed"] {
                  border: none !important;
                  background: transparent !important;
                  padding: 0 !important;
                }
                .section-preview-mode div[style*="dashed"] > div:first-child:has(button),
                .section-preview-mode .contest-action-btn-wrapper > div,
                .section-preview-mode .arch-card > button,
                .section-preview-mode .architecture-grid > button {
                  display: none !important;
                }
              `}</style>
              <HideableSection sectionKey="home_about">
                {renderSectionOrderControls(idx, total, section.id, false)}
                <section id="proyecto" className="about-project-section">
                  <div className="about-container">
                    <div className="about-text-content">
                      <span className="section-label"><EditableText textKey="home_about_badge" defaultText={t("home.about_badge", "Smart Campus")} maxLength={50} /></span>
                      <h2 className="contest-title-uleam"><EditableText textKey="home_about_title" defaultText={t("home.about_title", "Sobre la Red IoT ULEAM")} /></h2>
                      <p
                        className="body-text"
                        style={editMode ? { border: "1px dashed #cbd5e1", borderRadius: "8px", padding: "10px 12px", marginBottom: "10px", background: "#f8fafc" } : undefined}
                      >
                        <EditableText textKey="home_about_desc1" defaultText={t("home.about_desc1", "La plataforma de monitoreo IoT es un proyecto interdisciplinario liderado por la Facultad de Ciencias Informáticas (FACCI) y la Dirección de Innovación Tecnológica & Telecomunicaciones (DIT).")} isTextArea={true} maxLength={300} />
                      </p>
                      <p
                        className="body-text"
                        style={editMode ? { border: "1px dashed #cbd5e1", borderRadius: "8px", padding: "10px 12px", marginBottom: "10px", background: "#f8fafc" } : undefined}
                      >
                        <EditableText textKey="home_about_desc2" defaultText={t("home.about_desc2", "El objetivo principal es proveer infraestructura tecnológica para la digitalización y el monitoreo ambiental del campus universitario.")} isTextArea={true} maxLength={300} />
                      </p>
                      {aboutExtraParagraphs.map((pKey, pIdx, arr) => (
                        <div
                          key={pKey}
                          style={
                            editMode
                              ? { border: "1px dashed #cbd5e1", borderRadius: "8px", padding: "10px 12px", marginBottom: "10px", background: "#f8fafc" }
                              : { marginBottom: "8px" }
                          }
                        >
                          {editMode && (
                            <div style={{ display: "flex", justifyContent: "flex-end", gap: "4px", marginBottom: "4px" }}>
                              <button type="button" disabled={pIdx === 0} onClick={async () => { if (pIdx === 0) return; const next = [...arr]; [next[pIdx], next[pIdx - 1]] = [next[pIdx - 1], next[pIdx]]; await updateText("home_about_extra_paragraphs", JSON.stringify(next)); }} style={{ fontSize: "0.72rem", padding: "2px 6px", borderRadius: "4px", border: "1px solid #cbd5e1", background: "#fff", cursor: pIdx === 0 ? "not-allowed" : "pointer" }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg></button>
                              <button type="button" disabled={pIdx === arr.length - 1} onClick={async () => { if (pIdx === arr.length - 1) return; const next = [...arr]; [next[pIdx], next[pIdx + 1]] = [next[pIdx + 1], next[pIdx]]; await updateText("home_about_extra_paragraphs", JSON.stringify(next)); }} style={{ fontSize: "0.72rem", padding: "2px 6px", borderRadius: "4px", border: "1px solid #cbd5e1", background: "#fff", cursor: pIdx === arr.length - 1 ? "not-allowed" : "pointer" }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg></button>
                              <button type="button" onClick={() => removeAboutParagraph(pKey)} style={{ fontSize: "0.72rem", padding: "2px 6px", borderRadius: "4px", border: "1px solid #fecaca", background: "#fef2f2", color: "#dc2626", cursor: "pointer", fontWeight: 700 }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                            </div>
                          )}
                          <p className="body-text" style={{ margin: 0, width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <EditableText textKey={pKey} defaultText="" isTextArea={true} maxLength={300} />
                          </p>
                        </div>
                      ))}
                      {editMode && (
                        <button
                          type="button"
                          onClick={addAboutParagraph}
                          style={{
                            padding: "4px 10px",
                            fontSize: "0.78rem",
                            fontWeight: 600,
                            borderRadius: "6px",
                            border: "1px dashed #3b82f6",
                            background: "#eff6ff",
                            color: "#1d4ed8",
                            cursor: "pointer",
                            marginBottom: "12px",
                          }}
                        >
                          + Añadir párrafo
                        </button>
                      )}
                      <div className="about-bullets">
                        <div className="bullet-item">
                          <span className="bullet-check"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg></span>
                          <span><EditableText textKey="home_bullet1" defaultText={t("home.bullet1", "Optimización del uso de energía y recursos hídricos.")} maxLength={100} /></span>
                        </div>
                        <div className="bullet-item">
                          <span className="bullet-check"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg></span>
                          <span><EditableText textKey="home_bullet2" defaultText={t("home.bullet2", "Almacenamiento de datos históricos para análisis científico.")} maxLength={100} /></span>
                        </div>
                        <div className="bullet-item">
                          <span className="bullet-check"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg></span>
                          <span><EditableText textKey="home_bullet3" defaultText={t("home.bullet3", "Despliegue de sensores de hardware y software abierto.")} maxLength={100} /></span>
                        </div>
                        {getSectionItems("home_about_extra_bullets", []).map((bKey) => (
                          <div key={bKey} className="bullet-item">
                            <span className="bullet-check"><svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3"><polyline points="20 6 9 17 4 12"/></svg></span>
                            <span><EditableText textKey={bKey} defaultText="" maxLength={150} /></span>
                            {editMode && (
                              <button type="button" onClick={() => removeSectionItem("home_about_extra_bullets", bKey, getSectionItems("home_about_extra_bullets", []))} style={{ fontSize: "0.72rem", color: "#dc2626", background: "transparent", border: "none", cursor: "pointer", marginLeft: "8px" }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                            )}
                          </div>
                        ))}
                        {editMode && (
                          <button type="button" onClick={() => addSectionItem("home_about_extra_bullets", "home_about_b", getSectionItems("home_about_extra_bullets", []))} style={{ padding: "4px 10px", fontSize: "0.78rem", fontWeight: 600, borderRadius: "6px", border: "1px dashed #16a34a", background: "#f0fdf4", color: "#15803d", cursor: "pointer", marginTop: "6px", width: "fit-content" }}>
                            + Añadir viñeta
                          </button>
                        )}
                      </div>
                    </div>

                    <div className="about-stats-grid">
                      <div className="about-stat-card">
                        <div className="stat-icon-wrapper"><ShieldCheckIcon /></div>
                        <span className="card-stat-num">{nodosCount}</span>
                        <span className="card-stat-title"><EditableText textKey="home_stat_title_1" defaultText={t("home.active_nodes", "Sensores Desplegados")} maxLength={25} /></span>
                        <p className="card-stat-desc"><EditableText textKey="home_stat_desc_1" defaultText={t("home.stat_desc_1", "Puntos de control registrando variables físicas continuamente.")} isTextArea={true} maxLength={125} /></p>
                      </div>
                      <div className="about-stat-card">
                        <div className="stat-icon-wrapper"><ActivityIcon /></div>
                        <span className="card-stat-num">{categoriasCount}</span>
                        <span className="card-stat-title"><EditableText textKey="home_stat_title_2" defaultText={t("home.stat_title_2", "Áreas Clave")} maxLength={25} /></span>
                        <p className="card-stat-desc"><EditableText textKey="home_stat_desc_2" defaultText={t("home.stat_desc_2", "Sectores estratégicos bajo supervisión automatizada.")} isTextArea={true} maxLength={125} /></p>
                      </div>
                      <div className="about-stat-card">
                        <div className="stat-icon-wrapper"><ZapIcon /></div>
                        <span className="card-stat-num"><EditableText textKey="home_stat_num_3" defaultText="24/7" maxLength={10} /></span>
                        <span className="card-stat-title"><EditableText textKey="home_stat_title_3" defaultText={t("home.system_health", "Operatividad")} maxLength={25} /></span>
                        <p className="card-stat-desc"><EditableText textKey="home_stat_desc_3" defaultText={t("home.stat_desc_3", "Servidor centralizado recopilando tramas de telemetría constantemente.")} isTextArea={true} maxLength={125} /></p>
                      </div>
                      <div className="about-stat-card">
                        <div className="stat-icon-wrapper"><BookOpenIcon /></div>
                        <span className="card-stat-num"><EditableText textKey="home_stat_num_4" defaultText="FACCI" maxLength={10} /></span>
                        <span className="card-stat-title"><EditableText textKey="home_stat_title_4" defaultText={t("home.stat_title_4", "Semillero Académico")} maxLength={25} /></span>
                        <p className="card-stat-desc"><EditableText textKey="home_stat_desc_4" defaultText={t("home.stat_desc_4", "Integrado en proyectos integradores y de tesis estudiantiles.")} isTextArea={true} maxLength={125} /></p>
                      </div>
                    </div>
                  </div>
                </section>
              </HideableSection>
              {renderAddSectionBar(idx + 1)}
            </div>
          );
        }

        if (section.type === "builtin_contest") {
          return (
            <div key={section.id} className={isSecPreview ? "section-preview-mode" : ""}>
              <HideableSection sectionKey="home_contest">
                {renderSectionOrderControls(idx, total, section.id, false)}
                <section className="contest-section-uleam">
                  <div className="contest-container-uleam">
                    <div className="contest-content-left">
                      <div className="contest-badge-uleam">
                        <TrophyIcon />
                        <span>
                          <EditableText
                            textKey="home_contest_badge"
                            defaultText={t("home.contest_badge", "CONCURSO IOT IEEE ULEAM")}
                            maxLength={50}
                          />
                        </span>
                      </div>
                      <h2 className="contest-title-uleam">
                        <EditableText
                          textKey="home_contest_title"
                          defaultText={t("home.contest_title", "Inscripciones Abiertas - Concurso IoT")}
                          maxLength={60}
                        />
                      </h2>
                      <p
                        className="contest-desc-uleam"
                        style={editMode ? { border: "1px dashed #cbd5e1", borderRadius: "8px", padding: "10px 12px", marginBottom: "10px", background: "#f8fafc" } : undefined}
                      >
                        <EditableText
                          textKey="home_contest_desc"
                          defaultText={t("home.contest_desc", "Participa en el Concurso de Internet de las Cosas (IoT) organizado por IEEE y ULEAM. Registra tu equipo, presenta proyectos de innovación tecnológica y compite con soluciones inteligentes.")}
                          isTextArea={true}
                          maxLength={1000}
                          style={{ whiteSpace: 'pre-line' }}
                        />
                      </p>
                      <p
                        className="contest-desc-uleam"
                        style={editMode ? { border: "1px dashed #cbd5e1", borderRadius: "8px", padding: "10px 12px", marginBottom: "10px", background: "#f8fafc" } : undefined}
                      >
                        <EditableText
                          textKey="home_contest_desc2"
                          defaultText={t("home.contest_desc2", "Obtén reconocimiento académico, mentores especializados y la oportunidad de implementar tus prototipos en el campus universitario.")}
                          isTextArea={true}
                          maxLength={1000}
                          style={{ whiteSpace: 'pre-line' }}
                        />
                      </p>
                      {getSectionItems("home_contest_extra_paragraphs", []).map((pKey, pIdx, arr) => (
                        <div
                          key={pKey}
                          style={
                            editMode
                              ? {
                                border: "1px dashed #cbd5e1",
                                borderRadius: "8px",
                                padding: "10px 12px",
                                marginBottom: "10px",
                                background: "#f8fafc",
                              }
                              : { marginBottom: "8px" }
                          }
                        >
                          {editMode && (
                            <div style={{ display: "flex", justifyContent: "flex-end", gap: "4px", marginBottom: "4px" }}>
                              <button
                                type="button"
                                disabled={pIdx === 0}
                                onClick={async () => {
                                  if (pIdx === 0) return;
                                  const next = [...arr];
                                  [next[pIdx], next[pIdx - 1]] = [next[pIdx - 1], next[pIdx]];
                                  await updateText("home_contest_extra_paragraphs", JSON.stringify(next));
                                }}
                                style={{ fontSize: "0.72rem", padding: "2px 6px", borderRadius: "4px", border: "1px solid #cbd5e1", background: "#fff", cursor: pIdx === 0 ? "not-allowed" : "pointer" }}
                              >
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="19" x2="12" y2="5"/><polyline points="5 12 12 5 19 12"/></svg>
                              </button>
                              <button
                                type="button"
                                disabled={pIdx === arr.length - 1}
                                onClick={async () => {
                                  if (pIdx === arr.length - 1) return;
                                  const next = [...arr];
                                  [next[pIdx], next[pIdx + 1]] = [next[pIdx + 1], next[pIdx]];
                                  await updateText("home_contest_extra_paragraphs", JSON.stringify(next));
                                }}
                                style={{ fontSize: "0.72rem", padding: "2px 6px", borderRadius: "4px", border: "1px solid #cbd5e1", background: "#fff", cursor: pIdx === arr.length - 1 ? "not-allowed" : "pointer" }}
                              >
                                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="12" y1="5" x2="12" y2="19"/><polyline points="19 12 12 19 5 12"/></svg>
                              </button>
                              <button
                                type="button"
                                onClick={() => removeSectionItem("home_contest_extra_paragraphs", pKey, arr)}
                                style={{ fontSize: "0.72rem", padding: "2px 6px", borderRadius: "4px", border: "1px solid #fecaca", background: "#fef2f2", color: "#dc2626", cursor: "pointer", fontWeight: 700 }}
                              ><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                            </div>
                          )}
                          <p className="contest-desc-uleam" style={{ margin: 0, width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                            <EditableText textKey={pKey} defaultText="" isTextArea={true} maxLength={500} />
                          </p>
                        </div>
                      ))}
                      {editMode && (
                        <button type="button" onClick={() => addSectionItem("home_contest_extra_paragraphs", "home_contest_p", getSectionItems("home_contest_extra_paragraphs", []))} style={{ padding: "4px 10px", fontSize: "0.78rem", fontWeight: 600, borderRadius: "6px", border: "1px dashed #3b82f6", background: "#eff6ff", color: "#1d4ed8", cursor: "pointer", marginBottom: "14px" }}>
                          + Añadir párrafo
                        </button>
                      )}
                      <div className="contest-action-btn-wrapper">
                        <a
                          href={editMode ? undefined : formatExternalUrl(texts["home_contest_btn_url"] || "https://iot.uleam.edu.ec/concurso/")}
                          onClick={editMode ? (e) => e.preventDefault() : undefined}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="btn-contest-primary"
                        >
                          <span>
                            <EditableText
                              textKey="home_contest_btn"
                              defaultText={t("home.contest_btn", "Ir a Inscripciones del Concurso")}
                              maxLength={35}
                            />
                          </span>
                          <ExternalLinkIcon />
                        </a>
                        {editMode && (
                          <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "6px", fontSize: "0.78rem", color: "#475569" }}>
                            <span>URL:</span>
                            <EditableText textKey="home_contest_btn_url" defaultText="https://iot.uleam.edu.ec/concurso/" maxLength={300} />
                          </div>
                        )}
                      </div>
                    </div>

                    <div className="contest-content-right">
                      <EditableImage
                        imageKey="home_contest_img"
                        defaultSrc={IotJpg}
                        alt="Concurso IoT IEEE ULEAM"
                        recommendedWidth={800}
                        recommendedHeight={600}
                        hint="Imagen promocional de la sección Concurso IoT (Recomendado 800  600 px)."
                        className="contest-image-uleam"
                        enablePreview={true}
                      />
                    </div>
                  </div>
                </section>
              </HideableSection>
              {renderAddSectionBar(idx + 1)}
            </div>
          );
        }

        if (section.type === "builtin_infra") {
          return (
            <div key={section.id} className={isSecPreview ? "section-preview-mode" : ""}>
              <HideableSection sectionKey="home_infra">
                {renderSectionOrderControls(idx, total, section.id, false)}
                <section className="architecture-section">
                  <div className="section-header text-center">
                    <span className="section-label text-red"><EditableText textKey="home_infra_badge" defaultText={t("home.infra_badge", "Infraestructura")} maxLength={30} /></span>
                    <h2 className="section-title text-white"><EditableText textKey="home_infra_title" defaultText={t("home.infra_title", "¿Cómo Funciona la Red IoT?")} /></h2>
                    <p className="section-subtitle-text text-gray">
                      <EditableText textKey="home_infra_desc" defaultText={t("home.infra_desc", "La arquitectura de adquisición de datos del campus se divide en cuatro capas tecnológicas integradas.")} isTextArea={true} maxLength={300} />
                    </p>
                  </div>

                  <div
                    className="architecture-grid"
                    style={{
                      gridTemplateColumns:
                        (ARCHITECTURE_STEPS.length + getSectionItems("home_infra_extra_cards", []).length) === 4 ||
                          (ARCHITECTURE_STEPS.length + getSectionItems("home_infra_extra_cards", []).length) === 8
                          ? "repeat(4, 1fr)"
                          : "repeat(3, 1fr)",
                    }}
                  >
                    {ARCHITECTURE_STEPS.map((step, i) => (
                      <div key={i} className="arch-card glassmorphic">
                        <div className="arch-step-header">
                          <span className="arch-step-num">{step.step}</span>
                          <div className="arch-step-icon">{step.icon}</div>
                        </div>
                        <h3><EditableText textKey={`home_arch_title_${i}`} defaultText={step.title} maxLength={40} /></h3>
                        <p><EditableText textKey={`home_arch_desc_${i}`} defaultText={step.desc} isTextArea={true} maxLength={150} /></p>
                      </div>
                    ))}
                    {getSectionItems("home_infra_extra_cards", []).map((cKey, idx) => (
                      <div key={cKey} className="arch-card glassmorphic" style={{ position: "relative" }}>
                        {editMode && (
                          <button
                            type="button"
                            onClick={() => removeSectionItem("home_infra_extra_cards", cKey, getSectionItems("home_infra_extra_cards", []))}
                            title="Quitar cuadro"
                            style={{ position: "absolute", top: "10px", right: "10px", padding: "4px 6px", borderRadius: "6px", border: "1px solid rgba(248,113,113,0.4)", background: "rgba(239,68,68,0.15)", color: "#f87171", cursor: "pointer", display: "inline-flex", alignItems: "center", justifyContent: "center" }}
                          >
                            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>
                          </button>
                        )}
                        <div className="arch-step-header">
                          <span className="arch-step-num">{String(ARCHITECTURE_STEPS.length + idx + 1).padStart(2, "0")}</span>
                          <div className="arch-step-icon"><ActivityIcon /></div>
                        </div>
                        <h3><EditableText textKey={`${cKey}_title`} defaultText="Nueva Capa" maxLength={40} /></h3>
                        <p><EditableText textKey={`${cKey}_desc`} defaultText="Descripción de la nueva capa o componente." isTextArea={true} maxLength={150} /></p>
                      </div>
                    ))}
                    {editMode && (
                      <button
                        type="button"
                        onClick={() => addSectionItem("home_infra_extra_cards", "home_infra_c", getSectionItems("home_infra_extra_cards", []))}
                        className="arch-card glassmorphic"
                        style={{ display: "flex", alignItems: "center", justifyContent: "center", border: "1px dashed #60a5fa", color: "#93c5fd", cursor: "pointer", fontWeight: 600, fontSize: "0.9rem", minHeight: "140px" }}
                      >
                        + Añadir cuadro
                      </button>
                    )}
                  </div>
                </section>
              </HideableSection>
              {renderAddSectionBar(idx + 1)}
            </div>
          );
        }

        if (section.type === "custom_text_cards") {
          return (
            <div key={section.id} className={isSecPreview ? "section-preview-mode" : ""}>
              <HideableSection sectionKey={section.id}>
                {renderSectionOrderControls(idx, total, section.id, true)}
                <DynamicTextSection
                  section={section}
                  texts={texts}
                  editMode={editMode && !isSecPreview}
                  updateText={updateText}
                  getSectionItems={getSectionItems}
                  addSectionItem={addSectionItem}
                  removeSectionItem={removeSectionItem}
                  renderSocialsBlock={renderSocialsBlock}
                  ExternalLinkIcon={ExternalLinkIcon}
                  ActivityIcon={ActivityIcon}
                />
              </HideableSection>
              {renderAddSectionBar(idx + 1)}
            </div>
          );
        }

        if (section.type === "custom_text_only") {
          return (
            <div key={section.id} className={isSecPreview ? "section-preview-mode" : ""}>
              <HideableSection sectionKey={section.id}>
                {renderSectionOrderControls(idx, total, section.id, true)}
                <DynamicTextSection
                  section={section}
                  texts={texts}
                  editMode={editMode && !previewSections[section.id]}
                  updateText={updateText}
                  getSectionItems={getSectionItems}
                  addSectionItem={addSectionItem}
                  removeSectionItem={removeSectionItem}
                  renderSocialsBlock={renderSocialsBlock}
                  ExternalLinkIcon={ExternalLinkIcon}
                />
              </HideableSection>
              {renderAddSectionBar(idx + 1)}
            </div>
          );
        }

        if (section.type === "custom_contest_image") {
          const pListKey = `${section.id}_paragraphs`;
          const iListKey = `${section.id}_images`;
          const paragraphs = getSectionItems(pListKey, [`${section.id}_desc1`, `${section.id}_desc2`]);
          const imgList = getSectionItems(iListKey, [`${section.id}_img1`]);
          return (
            <HideableSection key={section.id} sectionKey={section.id}>
              {renderSectionOrderControls(idx, total, section.id, true)}
              <section className="contest-section-uleam">
                <div className="contest-container-uleam">
                  <div className="contest-content-left">
                    <div className="contest-badge-uleam">
                      <TrophyIcon />
                      <span>
                        <EditableText textKey={`${section.id}_badge`} defaultText="SECCIN DESTACADA" maxLength={50} />
                      </span>
                    </div>
                    <h2 className="contest-title-uleam">
                      <EditableText textKey={`${section.id}_title`} defaultText="Título de la Sección" maxLength={100} />
                    </h2>
                    {paragraphs.map((pKey) => (
                      <div key={pKey}>
                        <p
                          className="contest-desc-uleam"
                          style={editMode ? { border: "1px dashed #cbd5e1", borderRadius: "8px", padding: "10px 12px", marginBottom: "10px", background: "#f8fafc" } : undefined}
                        >
                          <EditableText textKey={pKey} defaultText="Escribe aquí el párrafo descriptivo..." isTextArea={true} maxLength={300} />
                        </p>
                        {editMode && paragraphs.length > 1 && (
                          <button type="button" onClick={() => removeSectionItem(pListKey, pKey, paragraphs)} style={{ fontSize: "0.72rem", color: "#dc2626", background: "transparent", border: "none", cursor: "pointer", marginBottom: "8px" }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                        )}
                      </div>
                    ))}
                    {renderSocialsBlock(section.id)}
                    {getSectionItems(`${section.id}_buttons`, []).map((bKey) => {
                      const btnUrl = texts[`${bKey}_url`] || "https://iot.uleam.edu.ec";
                      const moveBlock = async (dir) => {
                        const target = pIdx + dir;
                        if (target < 0 || target >= paragraphs.length) return;
                        const next = [...paragraphs];
                        [next[pIdx], next[target]] = [next[target], next[pIdx]];
                        await updateText(pListKey, JSON.stringify(next));
                      };

                      return (
                        <div key={bKey} className="contest-action-btn-wrapper" style={{ marginBottom: "10px" }}>
                          <a
                            href={editMode ? undefined : formatExternalUrl(btnUrl)}
                            onClick={editMode ? (e) => e.preventDefault() : undefined}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="btn-contest-primary"
                          >
                            <span>
                              <EditableText textKey={`${bKey}_text`} defaultText="Ir al Enlace" maxLength={40} />
                            </span>
                            <ExternalLinkIcon />
                          </a>
                          {editMode && (
                            <div style={{ display: "flex", alignItems: "center", gap: "8px", marginTop: "6px", fontSize: "0.78rem", color: "#475569" }}>
                              <span>URL:</span>
                              <EditableText textKey={`${bKey}_url`} defaultText="https://iot.uleam.edu.ec" maxLength={300} />
                              <button type="button" onClick={() => removeSectionItem(`${section.id}_buttons`, bKey, getSectionItems(`${section.id}_buttons`, []))} style={{ fontSize: "0.72rem", color: "#dc2626", background: "transparent", border: "none", cursor: "pointer" }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                            </div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                  <div className="contest-media-right" style={{ display: "flex", flexDirection: "column", gap: "16px" }}>
                    {imgList.map((imgKey) => (
                      <div key={imgKey} style={{ display: "flex", flexDirection: "column", alignItems: "flex-end", gap: "6px" }}>
                        <EditableImage
                          imageKey={imgKey}
                          defaultSrc={IotJpg}
                          alt="Imagen de sección"
                          className="contest-image-uleam"
                        />
                        {editMode && imgList.length > 1 && (
                          <button type="button" onClick={() => removeSectionItem(iListKey, imgKey, imgList)} style={{ fontSize: "0.75rem", color: "#dc2626", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "6px", padding: "3px 8px", cursor: "pointer" }}><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg></button>
                        )}
                      </div>
                    ))}
                    {editMode && (
                      <button type="button" onClick={() => addSectionItem(iListKey, `${section.id}_img`, imgList)} style={{ padding: "6px 12px", fontSize: "0.8rem", fontWeight: 600, borderRadius: "8px", border: "1px dashed #3b82f6", background: "#eff6ff", color: "#1d4ed8", cursor: "pointer", alignSelf: "center" }}>
                        + Añadir imagen
                      </button>
                    )}
                  </div>
                </div>
              </section>
            </HideableSection>
          );
        }

        if (section.type === "custom_photo_carousel") {
          const iListKey = `${section.id}_carousel_images`;
          const imgList = getSectionItems(iListKey, [`${section.id}_slide1`]);
          return (
            <div key={section.id} className={isSecPreview ? "section-preview-mode" : ""}>
              <HideableSection sectionKey={section.id}>
                {renderSectionOrderControls(idx, total, section.id, true)}
                <PhotoCarouselSection
                  sectionId={section.id}
                  editMode={editMode && !isSecPreview}
                  texts={texts}
                  imgList={imgList}
                  onAddImage={() => addSectionItem(iListKey, `${section.id}_slide`, imgList)}
                  onRemoveImage={async (key) => {
                    Swal.fire({
                      toast: true,
                      position: "top-end",
                      icon: "success",
                      title: "Foto eliminada",
                      showConfirmButton: false,
                      timer: 1600,
                      didOpen: () => {
                        document.documentElement.style.overflow = "hidden";
                        document.body.style.overflow = "hidden";
                        document.body.style.pointerEvents = "none";
                        window.__blockCtx = (e) => e.preventDefault();
                        window.addEventListener("contextmenu", window.__blockCtx, true);
                      },
                      willClose: () => {
                        document.documentElement.style.overflow = "";
                        document.body.style.overflow = "";
                        document.body.style.pointerEvents = "";
                        if (window.__blockCtx) window.removeEventListener("contextmenu", window.__blockCtx, true);
                      },
                    });
                    await removeSectionItem(iListKey, key, imgList);
                  }}
                  onMoveImage={async (fromIdx, dir) => {
                    const toIdx = fromIdx + dir;
                    if (toIdx < 0 || toIdx >= imgList.length) return;
                    const next = [...imgList];
                    [next[fromIdx], next[toIdx]] = [next[toIdx], next[fromIdx]];
                    Swal.fire({
                      toast: true,
                      position: "top-end",
                      icon: "success",
                      title: "Orden de imágenes actualizado",
                      showConfirmButton: false,
                      timer: 1600,
                      didOpen: () => {
                        document.documentElement.style.overflow = "hidden";
                        document.body.style.overflow = "hidden";
                        document.body.style.pointerEvents = "none";
                        window.__blockCtx = (e) => e.preventDefault();
                        window.addEventListener("contextmenu", window.__blockCtx, true);
                      },
                      willClose: () => {
                        document.documentElement.style.overflow = "";
                        document.body.style.overflow = "";
                        document.body.style.pointerEvents = "";
                        if (window.__blockCtx) window.removeEventListener("contextmenu", window.__blockCtx, true);
                      },
                    });
                    await updateText(iListKey, JSON.stringify(next));
                  }}
                />
              </HideableSection>
              {renderAddSectionBar(idx + 1)}
            </div>
          );
        }

        return null;
      })}

      <HideableSection sectionKey="home_news">
        <section className="portal-news-section">
          {/* Header con Icono Circular y Hitos e Investigación en la MISMA LÍNEA */}
          <div className="uleam-accordion-header-main text-center">
            <div className="uleam-header-title-row">
              <div className="uleam-circle-icon-badge">
                <NewspaperIcon />
              </div>
              <h2 className="uleam-accordion-main-title">
                <EditableText textKey="home_news_title" defaultText={t("home.featured_news", "Hitos e Investigación IoT")} maxLength={50} />
              </h2>
            </div>
          </div>

          <div className="uleam-accordions-container">
            {/* Apartado 1: Noticias ULEAM (Estilo Imagen 1) */}
            <div className="uleam-accordion-item">
              <button
                type="button"
                className="uleam-accordion-btn"
                onClick={() => setOpenNoticias(!openNoticias)}
              >
                <span>{t("nav.news", "Noticias")}</span>
                <svg
                  className={`uleam-accordion-chevron ${openNoticias ? 'open' : ''}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  width="18"
                  height="18"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {openNoticias && (
                <div className="uleam-accordion-content">
                  <div className="carousel-with-side-arrows-wrapper">
                    {noticias.length > 0 && (
                      <button
                        type="button"
                        className="carousel-side-arrow prev-arrow"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          scrollNoticias('left');
                        }}
                        aria-label="Anterior"
                      >
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
                      </button>
                    )}

                    <div
                      className="news-cards-grid"
                      ref={noticiasCarouselRef}
                      onScroll={checkNoticiasScrollPosition}
                      onMouseEnter={() => setIsNoticiasHovered(true)}
                      onMouseLeave={() => setIsNoticiasHovered(false)}
                      onTouchStart={() => setIsNoticiasHovered(true)}
                      onTouchEnd={() => setIsNoticiasHovered(false)}
                      style={{ justifyContent: noticias.length === 0 ? 'center' : 'flex-start', width: '100%' }}
                    >
                      {noticias.length === 0 ? (
                        <div className="no-news-banner" style={{ width: '100%', maxWidth: '520px', margin: '1rem auto', textAlign: 'center', padding: '3.5rem 1.5rem', color: '#64748b', fontStyle: 'italic', border: '2px dashed #cbd5e1', borderRadius: '16px', background: '#ffffff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" width="48" height="48" style={{ color: '#cbd5e1' }}>
                            <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z" />
                            <path d="M16 8h2M16 12h2M8 8h4v8H8z" />
                          </svg>
                          <span>{t("common.no_news", "No hay noticias disponibles.")}</span>
                        </div>
                      ) : (
                        noticias.map((n) => (
                          <div key={`noticia-${n.id}`} className="portal-news-card news-card-uleam-style">
                            <img
                              src={n.imagenUrl || IotJpg}
                              alt={n.titulo}
                              className="portal-news-image"
                              style={{ height: '200px', width: '100%', objectFit: 'cover' }}
                              onError={(e) => {
                                e.target.onerror = null;
                                e.target.src = IotJpg;
                              }}
                            />
                            <div className="news-card-content news-card-body-uleam">
                              <h3 className="news-card-title-red">{n.titulo}</h3>

                              <div className="news-card-date-centered">
                                {n.fechaStr ? n.fechaStr.toUpperCase() : ''}
                              </div>

                              <p className="news-card-summary-centered">
                                {obtenerResumen(n.contenido)}
                              </p>

                              <div className="news-card-footer-btn-wrapper">
                                <Link
                                  to={`/${language}/${newsSlug}?id=${n.id}`}
                                  className="btn-read-more-solid"
                                >
                                  {t("home.read_more", "LEER MÁS")}
                                </Link>
                              </div>
                            </div>
                          </div>
                        ))
                      )}
                    </div>

                    {noticias.length > 0 && (
                      <button
                        type="button"
                        className="carousel-side-arrow next-arrow"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          scrollNoticias('right');
                        }}
                        aria-label="Siguiente"
                      >
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                      </button>
                    )}
                  </div>

                  <div className="uleam-accordion-more-btn-wrapper">
                    <Link
                      to={`/${language}/${newsSlug}`}
                      className="btn-mas-noticias"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '8px' }}>
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                        <polyline points="15 3 21 3 21 9"></polyline>
                        <line x1="10" y1="14" x2="21" y2="3"></line>
                      </svg>
                      {t("home.more_news", "MÁS NOTICIAS")}
                    </Link>
                  </div>
                </div>
              )}
            </div>

            {/* Apartado 2: Artículos Científicos */}
            <div className="uleam-accordion-item">
              <button
                type="button"
                className="uleam-accordion-btn"
                onClick={() => setOpenArticulos(!openArticulos)}
              >
                <span>{t("nav.articles", "Artículos")}</span>
                <svg
                  className={`uleam-accordion-chevron ${openArticulos ? 'open' : ''}`}
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2.5"
                  width="18"
                  height="18"
                >
                  <polyline points="6 9 12 15 18 9" />
                </svg>
              </button>

              {openArticulos && (
                <div className="uleam-accordion-content">
                  <div className="carousel-with-side-arrows-wrapper">
                    {articulos.length > 0 && (
                      <button
                        type="button"
                        className="carousel-side-arrow prev-arrow"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          scrollArticulos('left');
                        }}
                        aria-label="Anterior"
                      >
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>
                      </button>
                    )}

                    <div
                      className="news-cards-grid"
                      ref={articulosCarouselRef}
                      onScroll={checkArticulosScrollPosition}
                      onMouseEnter={() => setIsArticulosHovered(true)}
                      onMouseLeave={() => setIsArticulosHovered(false)}
                      onTouchStart={() => setIsArticulosHovered(true)}
                      onTouchEnd={() => setIsArticulosHovered(false)}
                      style={{ justifyContent: articulos.length === 0 ? 'center' : 'flex-start', width: '100%' }}
                    >
                      {articulos.length === 0 ? (
                        <div className="no-news-banner" style={{ width: '100%', maxWidth: '520px', margin: '1rem auto', textAlign: 'center', padding: '3.5rem 1.5rem', color: '#64748b', fontStyle: 'italic', border: '2px dashed #cbd5e1', borderRadius: '16px', background: '#ffffff', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: '10px' }}>
                          <BookOpenIcon />
                          <span>{t("common.no_articles", "No hay artículos científicos disponibles.")}</span>
                        </div>
                      ) : (
                        articulos.map((n) => {
                          const isExternal = n.tipo_registro === 'Enlace' || (n.url_pdf && n.url_pdf.startsWith('http') && !n.url_pdf.includes('/uploads/pdf/'));
                          const activeUrl = n.url_pdf ? formatExternalUrl(n.url_pdf) : null;
                          const hasCustomCover = Boolean(n.imagen_portada);
                          const coverUrl = hasCustomCover ? formatExternalUrl(n.imagen_portada) : null;
                          const targetTo = activeUrl || `/${language}/${articlesSlug}?id=${n.id}`;
                          const isExternalTarget = Boolean(activeUrl);

                          if (hasCustomCover && coverUrl) {
                            const moveBlock = async (dir) => {
                              const target = pIdx + dir;
                              if (target < 0 || target >= paragraphs.length) return;
                              const next = [...paragraphs];
                              [next[pIdx], next[target]] = [next[target], next[pIdx]];
                              await updateText(pListKey, JSON.stringify(next));
                            };

                            return (
                              <Link
                                key={`articulo-${n.id}`}
                                to={targetTo}
                                target={isExternalTarget ? "_blank" : "_self"}
                                rel="noopener noreferrer"
                                className={`pub-art-card card-only-image ${isExternal ? 'card-link' : 'card-pdf'}`}
                                style={{ textDecoration: 'none', color: 'inherit' }}
                                title={activeUrl ? (language === 'en' ? 'Click to open document' : 'Haz clic para abrir el documento') : undefined}
                              >
                                <img
                                  src={coverUrl}
                                  alt={n.titulo || 'Portada'}
                                  className="art-card-full-image"
                                />
                              </Link>
                            );
                          }

                          const moveBlock = async (dir) => {
                            const target = pIdx + dir;
                            if (target < 0 || target >= paragraphs.length) return;
                            const next = [...paragraphs];
                            [next[pIdx], next[target]] = [next[target], next[pIdx]];
                            await updateText(pListKey, JSON.stringify(next));
                          };

                          return (
                            <Link
                              key={`articulo-${n.id}`}
                              to={targetTo}
                              target={isExternalTarget ? "_blank" : "_self"}
                              rel="noopener noreferrer"
                              className={`pub-art-card academic-template ${isExternal ? 'card-link' : 'card-pdf'}`}
                              style={{ textDecoration: 'none', color: 'inherit' }}
                              title={activeUrl ? (language === 'en' ? 'Click to open document' : 'Haz clic para abrir el documento') : undefined}
                            >
                              {/* PARTE SUPERIOR: Institución y Logo IOT */}
                              <div className="art-academic-top">
                                <div className="art-academic-institution">
                                  {(n.revista || 'UNIVERSIDAD LAICA ELOY ALFARO DE MANABÍ').toUpperCase()}
                                </div>
                                <div className="art-academic-logo-wrapper">
                                  <img src={iotGraficoLogo} alt="IoT ULEAM" className="art-academic-logo" />
                                </div>
                              </div>

                              {/* CENTRO: Título del Artículo */}
                              <div className="art-academic-center">
                                <h3 className="art-academic-title">{n.titulo}</h3>
                              </div>

                              {/* PARTE INFERIOR: Autores y Fecha */}
                              <div className="art-academic-bottom">
                                <div className="art-academic-authors">
                                  {formatAcademicAuthors(n.autores, language === 'en')}
                                </div>
                                <div className="art-academic-date">
                                  {formatAcademicYear(n.fecha_publicacion || n.created_at)}
                                </div>
                              </div>
                            </Link>
                          );
                        })
                      )}
                    </div>

                    {articulos.length > 0 && (
                      <button
                        type="button"
                        className="carousel-side-arrow next-arrow"
                        onClick={(e) => {
                          e.preventDefault();
                          e.stopPropagation();
                          scrollArticulos('right');
                        }}
                        aria-label="Siguiente"
                      >
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" strokeLinejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>
                      </button>
                    )}
                  </div>

                  <div className="uleam-accordion-more-btn-wrapper">
                    <Link
                      to={`/${language}/${articlesSlug}`}
                      className="btn-mas-noticias"
                    >
                      <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '8px' }}>
                        <path d="M18 13v6a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h6"></path>
                        <polyline points="15 3 21 3 21 9"></polyline>
                        <line x1="10" y1="14" x2="21" y2="3"></line>
                      </svg>
                      {t("home.more_articles", "MÁS ARTÍCULOS")}
                    </Link>
                  </div>
                </div>
              )}
            </div>
          </div>
        </section>
      </HideableSection>
    </main>
  );
}
