import { useState, useRef, useEffect, useCallback } from "react";
import { API_BASE_URL } from "../config/api";
import { createPortal } from "react-dom";
import { useInterfaceText } from "../context/InterfaceTextContext";
import { useInterfaceImage } from "../context/InterfaceImageContext";
import { useLanguage } from "../context/LanguageContext";
import { useSaving } from "../context/SavingContext";
import { checkEditPermission } from "../utils/checkEditPermission";
import Swal from "sweetalert2";
import "./EditableImage.css";

// ── ICONS ──
const PencilIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5"
    width="14" height="14" strokeLinecap="round" strokeLinejoin="round">
    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
    <path d="M18.5 2.5a2.121 2.121 0 1 1 3 3L12 15l-4 1 1-4z" />
  </svg>
);

const ZoomIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" width="16" height="16" strokeLinecap="round" strokeLinejoin="round">
    <circle cx="11" cy="11" r="8" />
    <line x1="21" y1="21" x2="16.65" y2="16.65" />
    <line x1="11" y1="8" x2="11" y2="14" />
    <line x1="8" y1="11" x2="14" y2="11" />
  </svg>
);

const CloseIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" width="18" height="18" strokeLinecap="round" strokeLinejoin="round">
    <line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" />
  </svg>
);

const UploadIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="20" height="20" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="16 16 12 12 8 16" />
    <line x1="12" y1="12" x2="12" y2="21" />
    <path d="M20.39 18.39A5 5 0 0 0 18 9h-1.26A8 8 0 1 0 3 16.3" />
  </svg>
);

const TrashIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="18" height="18" strokeLinecap="round" strokeLinejoin="round">
    <polyline points="3 6 5 6 21 6" />
    <path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6" />
    <path d="M10 11v6" /><path d="M14 11v6" />
    <path d="M9 6V4a1 1 0 0 1 1-1h4a1 1 0 0 1 1 1v2" />
  </svg>
);

// ─────────────────────────────────────────────
// Lightbox Fullscreen Preview Component
// ─────────────────────────────────────────────
function ImageLightbox({ imageSrc, alt, onClose }) {
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  if (!imageSrc) return null;

  return createPortal(
    <div className="eimg-lightbox-backdrop" onClick={onClose}>
      <div className="eimg-lightbox-content" onClick={(e) => e.stopPropagation()}>
        <button className="eimg-lightbox-close" onClick={onClose} aria-label="Cerrar">
          <CloseIcon />
        </button>
        <img src={imageSrc} alt={alt || "Imagen"} className="eimg-lightbox-img" />
      </div>
    </div>,
    document.body
  );
}

// ─────────────────────────────────────────────
// Image Cropper Component (Touch & Mouse Ready)
// ─────────────────────────────────────────────
function ImageCropper({ imageSrc, aspectRatio, recommendedW, recommendedH, onCrop, onCancel }) {
  const { language } = useLanguage();
  const isEn = language === 'en';
  const stageRef = useRef(null);
  const imgRef = useRef(null);
  const dragging = useRef(null);

  const [cropBox, setCropBox] = useState(null);
  const [imgRect, setImgRect] = useState(null);

  const measureImg = useCallback(() => {
    if (!imgRef.current || !stageRef.current) return;
    const stageRect = stageRef.current.getBoundingClientRect();
    const imgDomRect = imgRef.current.getBoundingClientRect();

    const rel = {
      x: imgDomRect.left - stageRect.left,
      y: imgDomRect.top - stageRect.top,
      w: imgDomRect.width,
      h: imgDomRect.height,
    };
    setImgRect(rel);

    let bw = rel.w * 0.8;
    let bh = bw / aspectRatio;
    if (bh > rel.h * 0.9) { bh = rel.h * 0.9; bw = bh * aspectRatio; }

    setCropBox({
      x: rel.x + (rel.w - bw) / 2,
      y: rel.y + (rel.h - bh) / 2,
      w: bw,
      h: bh,
    });
  }, [aspectRatio]);

  const handleImgLoad = () => measureImg();

  useEffect(() => {
    window.addEventListener("resize", measureImg);
    return () => window.removeEventListener("resize", measureImg);
  }, [measureImg]);

  const cropBoxRef = useRef(cropBox);
  useEffect(() => { cropBoxRef.current = cropBox; }, [cropBox]);
  const imgRectRef = useRef(imgRect);
  useEffect(() => { imgRectRef.current = imgRect; }, [imgRect]);

  const getCoords = (e) => {
    if (e.touches && e.touches.length > 0) {
      return { x: e.touches[0].clientX, y: e.touches[0].clientY };
    }
    if (e.changedTouches && e.changedTouches.length > 0) {
      return { x: e.changedTouches[0].clientX, y: e.changedTouches[0].clientY };
    }
    return { x: e.clientX, y: e.clientY };
  };

  const handleDragStart = useCallback((e, type) => {
    if (e.cancelable) e.preventDefault();
    e.stopPropagation();
    const box = cropBoxRef.current;
    if (!box) return;

    const coords = getCoords(e);
    dragging.current = {
      type,
      startX: coords.x,
      startY: coords.y,
      startBox: { ...box },
    };

    const onMove = (ev) => {
      if (ev.cancelable) ev.preventDefault();
      if (!dragging.current) return;
      const { type: t, startX, startY, startBox: sb } = dragging.current;
      const ir = imgRectRef.current;
      if (!ir) return;

      const currCoords = getCoords(ev);
      const dx = currCoords.x - startX;
      const dy = currCoords.y - startY;

      const clamp = (val, min, max) => Math.max(min, Math.min(max, val));
      const minSize = 30;

      if (t === "move") {
        const nx = clamp(sb.x + dx, ir.x, ir.x + ir.w - sb.w);
        const ny = clamp(sb.y + dy, ir.y, ir.y + ir.h - sb.h);
        setCropBox({ ...sb, x: nx, y: ny });

      } else if (t === "resize-se") {
        let nw = Math.max(minSize, sb.w + dx);
        let nh = nw / aspectRatio;
        if (sb.x + nw > ir.x + ir.w) { nw = ir.x + ir.w - sb.x; nh = nw / aspectRatio; }
        if (sb.y + nh > ir.y + ir.h) { nh = ir.y + ir.h - sb.y; nw = nh * aspectRatio; }
        setCropBox({ ...sb, w: Math.max(minSize, nw), h: Math.max(minSize, nw / aspectRatio) });

      } else if (t === "resize-nw") {
        let nw = Math.max(minSize, sb.w - dx);
        let nh = nw / aspectRatio;
        let nx = sb.x + sb.w - nw;
        let ny = sb.y + sb.h - nh;
        if (nx < ir.x) { nx = ir.x; nw = sb.x + sb.w - ir.x; nh = nw / aspectRatio; ny = sb.y + sb.h - nh; }
        if (ny < ir.y) { ny = ir.y; nh = sb.y + sb.h - ir.y; nw = nh * aspectRatio; nx = sb.x + sb.w - nw; }
        if (nw < minSize) { nw = minSize; nh = nw / aspectRatio; nx = sb.x + sb.w - nw; ny = sb.y + sb.h - nh; }
        setCropBox({ x: nx, y: ny, w: nw, h: nh });

      } else if (t === "resize-ne") {
        let nw = Math.max(minSize, sb.w + dx);
        let nh = nw / aspectRatio;
        let ny = sb.y + sb.h - nh;
        if (sb.x + nw > ir.x + ir.w) { nw = ir.x + ir.w - sb.x; nh = nw / aspectRatio; ny = sb.y + sb.h - nh; }
        if (ny < ir.y) { ny = ir.y; nh = sb.y + sb.h - ir.y; nw = nh * aspectRatio; }
        if (nw < minSize) { nw = minSize; nh = nw / aspectRatio; ny = sb.y + sb.h - nh; }
        setCropBox({ ...sb, y: ny, w: nw, h: nh });

      } else if (t === "resize-sw") {
        let nw = Math.max(minSize, sb.w - dx);
        let nh = nw / aspectRatio;
        let nx = sb.x + sb.w - nw;
        if (nx < ir.x) { nx = ir.x; nw = sb.x + sb.w - ir.x; nh = nw / aspectRatio; }
        if (sb.y + nh > ir.y + ir.h) { nh = ir.y + ir.h - sb.y; nw = nh * aspectRatio; nx = sb.x + sb.w - nw; }
        if (nw < minSize) { nw = minSize; nh = nw / aspectRatio; nx = sb.x + sb.w - nw; }
        setCropBox({ ...sb, x: nx, w: nw, h: nh });
      }
    };

    const onEnd = () => {
      dragging.current = null;
      window.removeEventListener("mousemove", onMove);
      window.removeEventListener("mouseup", onEnd);
      window.removeEventListener("touchmove", onMove);
      window.removeEventListener("touchend", onEnd);
      window.removeEventListener("touchcancel", onEnd);
    };

    window.addEventListener("mousemove", onMove);
    window.addEventListener("mouseup", onEnd);
    window.addEventListener("touchmove", onMove, { passive: false });
    window.addEventListener("touchend", onEnd);
    window.addEventListener("touchcancel", onEnd);
  }, [aspectRatio]);

  const applyCrop = () => {
    if (!cropBox || !imgRef.current || !imgRect) return;
    const img = imgRef.current;
    const relX = cropBox.x - imgRect.x;
    const relY = cropBox.y - imgRect.y;
    const scaleX = img.naturalWidth / imgRect.w;
    const scaleY = img.naturalHeight / imgRect.h;
    const sx = relX * scaleX;
    const sy = relY * scaleY;
    const sw = cropBox.w * scaleX;
    const sh = cropBox.h * scaleY;
    const canvas = document.createElement("canvas");
    canvas.width = recommendedW;
    canvas.height = recommendedH;
    const ctx = canvas.getContext("2d");
    const isPng = imageSrc && (imageSrc.includes("data:image/png") || imageSrc.includes(".png"));
    const mimeType = isPng ? "image/png" : "image/jpeg";
    if (isPng) {
      ctx.clearRect(0, 0, recommendedW, recommendedH);
    } else {
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, recommendedW, recommendedH);
    }
    ctx.drawImage(img, sx, sy, sw, sh, 0, 0, recommendedW, recommendedH);
    const quality = recommendedW <= 300 ? 0.75 : 0.88;
    const croppedDataUrl = isPng ? canvas.toDataURL("image/png") : canvas.toDataURL("image/jpeg", quality);
    onCrop(croppedDataUrl, mimeType);
  };

  if (!imageSrc) return null;

  return (
    <div className="eimg-cropper-overlay" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
      <div className="eimg-cropper-box" onClick={(e) => e.stopPropagation()} onMouseDown={(e) => e.stopPropagation()}>
        <div className="eimg-cropper-header">
          <span>{isEn ? "✂️ Crop image" : "✂️ Recortar imagen"}</span>
          <span className="eimg-cropper-hint">
            {isEn ? `Recommended: ${recommendedW} × ${recommendedH} px • Drag corners or box to adjust` : `Recomendado: ${recommendedW} × ${recommendedH} px • Arrastra el recuadro o sus esquinas táctiles para recortar`}
          </span>
        </div>

        <div className="eimg-cropper-stage" ref={stageRef} style={{ userSelect: "none", touchAction: "none", position: "relative" }}>
          <img
            ref={imgRef}
            src={imageSrc}
            alt="crop source"
            className="eimg-cropper-img"
            onLoad={handleImgLoad}
            draggable={false}
            style={{ display: "block", maxWidth: "100%", maxHeight: "60vh", objectFit: "contain" }}
          />

          {cropBox && imgRect && (
            <>
              <div className="eimg-crop-shade" style={{ top: 0, left: 0, right: 0, height: Math.max(0, cropBox.y) }} />
              <div className="eimg-crop-shade" style={{ top: cropBox.y + cropBox.h, left: 0, right: 0, bottom: 0 }} />
              <div className="eimg-crop-shade" style={{ top: cropBox.y, left: 0, width: Math.max(0, cropBox.x), height: cropBox.h }} />
              <div className="eimg-crop-shade" style={{ top: cropBox.y, left: cropBox.x + cropBox.w, right: 0, height: cropBox.h }} />

              <div
                className="eimg-crop-rect"
                style={{ left: cropBox.x, top: cropBox.y, width: cropBox.w, height: cropBox.h, position: "absolute" }}
                onMouseDown={(e) => handleDragStart(e, "move")}
                onTouchStart={(e) => handleDragStart(e, "move")}
              >
                <div className="eimg-crop-grid">
                  <div className="eimg-crop-grid-h" style={{ top: "33.3%" }} />
                  <div className="eimg-crop-grid-h" style={{ top: "66.6%" }} />
                  <div className="eimg-crop-grid-v" style={{ left: "33.3%" }} />
                  <div className="eimg-crop-grid-v" style={{ left: "66.6%" }} />
                </div>

                <div className="eimg-crop-handle nw" onMouseDown={(e) => { e.stopPropagation(); handleDragStart(e, "resize-nw"); }} onTouchStart={(e) => { e.stopPropagation(); handleDragStart(e, "resize-nw"); }} />
                <div className="eimg-crop-handle ne" onMouseDown={(e) => { e.stopPropagation(); handleDragStart(e, "resize-ne"); }} onTouchStart={(e) => { e.stopPropagation(); handleDragStart(e, "resize-ne"); }} />
                <div className="eimg-crop-handle sw" onMouseDown={(e) => { e.stopPropagation(); handleDragStart(e, "resize-sw"); }} onTouchStart={(e) => { e.stopPropagation(); handleDragStart(e, "resize-sw"); }} />
                <div className="eimg-crop-handle se" onMouseDown={(e) => { e.stopPropagation(); handleDragStart(e, "resize-se"); }} onTouchStart={(e) => { e.stopPropagation(); handleDragStart(e, "resize-se"); }} />
              </div>
            </>
          )}
        </div>

        <div className="eimg-cropper-actions">
          <button className="eimg-btn eimg-btn-ghost" onClick={onCancel}>{isEn ? "Cancel" : "Cancelar"}</button>
          <button className="eimg-btn eimg-btn-primary" onClick={applyCrop}>{isEn ? "✅ Apply Crop" : "✅ Aplicar recorte"}</button>
        </div>
      </div>
    </div>
  );
}

// ─────────────────────────────────────────────
// Main EditableImage Component
// ─────────────────────────────────────────────
export default function EditableImage({
  imageKey,
  defaultSrc = null,
  defaultSvg = null,
  alt = "",
  className = "",
  style = {},
  wrapperClassName = "",
  wrapperStyle = {},
  recommendedWidth = 400,
  recommendedHeight = 400,
  skipCrop = false,
  hint = "",
  circular = false,
  enablePreview = false,
  disablePreview = false,
}) {
  const { editMode, loading: textLoading } = useInterfaceText();
  const { images, imagesLoading, updateImage, deleteImage } = useInterfaceImage();
  const { language } = useLanguage();
  const { showSaving, hideSaving } = useSaving();
  const isEn = language === 'en';

  const [hasPermission, setHasPermission] = useState(false);
  const [imgLoaded, setImgLoaded] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [showLightbox, setShowLightbox] = useState(false);
  const [cropperSrc, setCropperSrc] = useState(null);
  const [previewSrc, setPreviewSrc] = useState(null);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (saving) {
      showSaving();
    } else {
      hideSaving();
    }
  }, [saving, showSaving, hideSaving]);

  const fileInputRef = useRef(null);

  const aspectRatio = recommendedWidth / recommendedHeight;
  const dbEntry = images[imageKey];
  const hasCustomImage = Boolean(dbEntry?.image_data && dbEntry.image_data.trim() !== '');

  // ── Derive effective src ──
  const backendOrigin = API_BASE_URL.replace(/\/api\/?$/, "");
  const effectiveSrc = hasCustomImage
    ? (dbEntry.image_data.startsWith("http")
        ? dbEntry.image_data
        : dbEntry.image_data.startsWith("/")
          ? `${backendOrigin}${dbEntry.image_data}`
          : `data:${dbEntry.mime_type};base64,${dbEntry.image_data.replace(/^data:[^;]+;base64,/, "")}`)
    : defaultSrc;

  const isPlaceholder = Boolean(
    !hasCustomImage && (
      !effectiveSrc ||
      (typeof effectiveSrc === 'string' && (effectiveSrc.startsWith('data:image/svg') || effectiveSrc.includes('%3Csvg'))) ||
      defaultSvg
    )
  );
  const isPreviewAllowed = enablePreview && !disablePreview && !isPlaceholder;

  // ── Skeleton state: active while global text/image data is loading ──
  const isShowingSkeleton = imagesLoading || textLoading;

  // Check permissions
  useEffect(() => {
    const checkRole = () => {
      checkEditPermission().then(res => setHasPermission(res));
    };
    checkRole();
    window.addEventListener("userProfileUpdated", checkRole);
    window.addEventListener("appInterfacesUpdated", checkRole);
    return () => {
      window.removeEventListener("userProfileUpdated", checkRole);
      window.removeEventListener("appInterfacesUpdated", checkRole);
    };
  }, []);

  // Handle ESC and Enter key shortcuts inside modal & lock body scroll
  useEffect(() => {
    if (!showModal) return;
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        e.preventDefault();
        setShowModal(false);
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [showModal]);

  const handlePickFile = () => fileInputRef.current?.click();

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (!file.type.startsWith("image/")) {
      Swal.fire({
        toast: true,
        position: "top-end",
        showConfirmButton: false,
        timer: 3000,
        icon: "error",
        title: isEn ? "Please select a valid image file" : "Por favor selecciona un archivo de imagen válido",
      });
      e.target.value = "";
      return;
    }

    const reader = new FileReader();
    reader.onload = (ev) => {
      const dataUrl = ev.target.result;
      const fileType = file.type;

      // Preguntar si desea usar la imagen original directa o abrir la herramienta de recorte
      if (!skipCrop) {
        Swal.fire({
          title: isEn ? "Image Format Detected" : "Formato de Imagen Detectado",
          text: isEn 
            ? `You selected a ${fileType.split("/")[1].toUpperCase()} file. Do you want to use the original file directly (uncompressed/uncropped) or open the crop tool?` 
            : `Has seleccionado un archivo ${fileType.split("/")[1].toUpperCase()}. ¿Deseas usar el archivo original directo (sin comprimir/recortar) o abrir la herramienta de recorte?`,
          icon: "question",
          showCancelButton: true,
          showDenyButton: true,
          confirmButtonText: isEn ? "Use Original (Uncompressed)" : "Usar Original (Sin comprimir)",
          denyButtonText: isEn ? "✂️ Crop image" : "✂️ Recortar imagen",
          cancelButtonText: isEn ? "Cancel" : "Cancelar",
          confirmButtonColor: "#2563eb",
          denyButtonColor: "#475569",
        }).then((res) => {
          if (res.isConfirmed) {
            setPreviewSrc(dataUrl);
          } else if (res.isDenied) {
            setCropperSrc(dataUrl);
          }
        });
      } else if (skipCrop) {
        setPreviewSrc(dataUrl);
      } else {
        setCropperSrc(dataUrl);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = "";
  };

  const handleCropDone = (base64) => {
    setPreviewSrc(base64);
    setCropperSrc(null);
  };

  const handleSave = async () => {
    if (!previewSrc) return;
    setSaving(true);
    try {
      const pure = previewSrc.split(",")[1];
      const mime = previewSrc.match(/^data:([^;]+)/)?.[1] ?? "image/jpeg";
      await updateImage(imageKey, pure, mime);
      setPreviewSrc(null);
      setShowModal(false);
      Swal.fire({
        toast: true,
        position: "top-end",
        showConfirmButton: false,
        timer: 2500,
        timerProgressBar: true,
        icon: "success",
        title: isEn ? "Interface image updated" : "Imagen de interfaz actualizada",
      });
    } catch (err) {
      Swal.fire({
        toast: true,
        position: "top-end",
        showConfirmButton: false,
        timer: 3000,
        icon: "error",
        title: isEn ? "Error saving image" : "Error al guardar la imagen",
      });
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    const res = await Swal.fire({
      title: isEn ? "Delete custom image?" : "¿Eliminar imagen personalizada?",
      text: isEn ? "The uploaded photo will be deleted and the default image will be restored." : "Se eliminará la foto cargada y se restaurará la imagen predeterminada.",
      icon: "warning",
      showCancelButton: true,
      confirmButtonText: isEn ? "Yes, delete" : "Sí, eliminar",
      cancelButtonText: isEn ? "Cancel" : "Cancelar",
      confirmButtonColor: "#ef4444",
      cancelButtonColor: "#64748b",
    });
    if (!res.isConfirmed) return;

    setSaving(true);
    try {
      await deleteImage(imageKey);
      setShowModal(false);
      Swal.fire({
        toast: true,
        position: "top-end",
        showConfirmButton: false,
        timer: 2000,
        icon: "info",
        title: isEn ? "Image deleted" : "Imagen eliminada",
      });
    } catch (err) {
      Swal.fire({
        toast: true,
        position: "top-end",
        showConfirmButton: false,
        timer: 3000,
        icon: "error",
        title: isEn ? "Error deleting image" : "Error al eliminar la imagen",
      });
    } finally {
      setSaving(false);
    }
  };

  // For circular images: wrapper has overflow: visible so pencil btn isn't clipped.
  // The image itself is clipped via border-radius on the img element.
  const wrapperOverflow = circular ? "visible" : "hidden";

  return (
    <>
      {/* ── Wrapper ── */}
      <div
        className={`eimg-wrapper ${isShowingSkeleton ? "image-skeleton-loader" : ""} ${wrapperClassName}`}
        style={{
          position: "relative",
          overflow: wrapperOverflow,
          cursor: (effectiveSrc && isPreviewAllowed) ? "pointer" : "default",
          ...wrapperStyle
        }}
        onClick={() => {
          if (effectiveSrc && !editMode && isPreviewAllowed) {
            setShowLightbox(true);
          }
        }}
      >
        {/* Show DB image or default img if src is available */}
        {effectiveSrc ? (
          <img
            src={effectiveSrc}
            alt={alt}
            className={className}
            style={{ ...style, opacity: isShowingSkeleton ? 0 : 1, transition: "opacity 0.35s ease" }}
            onLoad={() => setImgLoaded(true)}
            onError={(e) => {
              if (defaultSrc && e.currentTarget.src !== defaultSrc) {
                e.currentTarget.src = defaultSrc;
              }
              setImgLoaded(true);
            }}
            onClick={(e) => {
              if (effectiveSrc && isPreviewAllowed) {
                e.stopPropagation();
                setShowLightbox(true);
              }
            }}
          />
        ) : (
          /* Render SVG fallback (for tech card icons) */
          <div
            className={className}
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              opacity: isShowingSkeleton ? 0 : 1,
              transition: "opacity 0.35s ease",
              ...style
            }}
          >
            {defaultSvg}
          </div>
        )}

        {/* ── View Full Image (Zoom) button on corner (shows on desktop hover, tap on mobile) ── */}
        {!isShowingSkeleton && effectiveSrc && isPreviewAllowed && (
          <button
            className="eimg-preview-btn"
            title={isEn ? "View full image" : "Ver imagen completa"}
            onClick={(e) => {
              e.preventDefault();
              e.stopPropagation();
              setShowLightbox(true);
            }}
            type="button"
          >
            <ZoomIcon />
          </button>
        )}

        {/* ── Pencil button — uses absolute positioning, z-index above clip ── */}
        {!isShowingSkeleton && hasPermission && editMode && (
          <button
            className={`eimg-pencil-btn ${circular ? "eimg-pencil-btn--circular" : ""}`}
            title={isEn ? `Edit image: ${imageKey}` : `Editar imagen: ${imageKey}`}
            onClick={(e) => { e.preventDefault(); e.stopPropagation(); setPreviewSrc(null); setShowModal(true); }}
            type="button"
          >
            <PencilIcon />
          </button>
        )}
      </div>

      {/* ── Lightbox Fullscreen Preview ── */}
      {showLightbox && (
        <ImageLightbox
          imageSrc={effectiveSrc}
          alt={alt}
          onClose={() => setShowLightbox(false)}
        />
      )}

      {/* ── Cropper (rendered via Portal to avoid CSS transform containing block issues) ── */}
      {cropperSrc && createPortal(
        <ImageCropper
          imageSrc={cropperSrc}
          aspectRatio={aspectRatio}
          recommendedW={recommendedWidth}
          recommendedH={recommendedHeight}
          onCrop={handleCropDone}
          onCancel={() => setCropperSrc(null)}
        />,
        document.body
      )}

      {/* ── Management Modal (rendered via Portal to ensure center viewport placement) ── */}
      {showModal && createPortal(
        <div className="eimg-modal-backdrop" onClick={() => setShowModal(false)}>
          <div className="eimg-modal" onClick={(e) => e.stopPropagation()}>
            {/* Header */}
            <div className="eimg-modal-header">
              <div>
                <h3 className="eimg-modal-title">{isEn ? "Edit Interface Image" : "Editar imagen de interfaz"}</h3>
                <code className="eimg-modal-key">{imageKey}</code>
              </div>
              <button className="eimg-modal-close" onClick={() => setShowModal(false)}>
                <CloseIcon />
              </button>
            </div>

            {hint && <p className="eimg-modal-hint-text">{hint}</p>}
            <div className="eimg-modal-recommended">
              📐 {isEn ? "Recommended size:" : "Tamaño recomendado:"} <strong>{recommendedWidth} × {recommendedHeight} px</strong>
              {recommendedWidth <= 300 && (
                <span className="eimg-modal-compression-badge">{isEn ? " · Automatic compression applied" : " · Compresión automática aplicada"}</span>
              )}
            </div>

            <div className="eimg-modal-preview-wrap">
              <div className="eimg-modal-preview-label">
                {previewSrc 
                  ? (isEn ? "Crop preview:" : "Vista previa del recorte:") 
                  : hasCustomImage 
                  ? (isEn ? "Current image:" : "Imagen actual:") 
                  : effectiveSrc 
                  ? (isEn ? "Default image:" : "Imagen predeterminada:") 
                  : (isEn ? "No image (SVG icon will be used)" : "Sin imagen (se usará el ícono SVG)")}
              </div>
              <div className="eimg-modal-preview-img-wrap">
                {previewSrc || effectiveSrc ? (
                  <img
                    src={previewSrc || effectiveSrc}
                    alt="preview"
                    style={{ maxWidth: "100%", maxHeight: "280px", objectFit: "contain", borderRadius: "8px" }}
                  />
                ) : (
                  <div style={{ color: "#94a3b8", fontSize: "0.85rem" }}>{isEn ? "No default image — upload a new one" : "Sin imagen predeterminada — sube una nueva"}</div>
                )}
              </div>
            </div>

            <div className="eimg-modal-actions">
              {previewSrc ? (
                <>
                  <button className="eimg-btn eimg-btn-ghost" onClick={() => setPreviewSrc(null)}>{isEn ? "← Back to crop" : "← Volver a recortar"}</button>
                  <button className="eimg-btn eimg-btn-primary" onClick={handleSave} disabled={saving}>
                    {saving ? (
                      (isEn ? "Saving…" : "Guardando…")
                    ) : (
                      <>
                        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" width="16" height="16" strokeLinecap="round" strokeLinejoin="round" style={{ marginRight: '6px' }}>
                          <path d="M19 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h11l5 5v11a2 2 0 0 1-2 2z"></path>
                          <polyline points="17 21 17 13 7 13 7 21"></polyline>
                          <polyline points="7 3 7 8 15 8"></polyline>
                        </svg>
                        {isEn ? "Save image" : "Guardar imagen"}
                      </>
                    )}
                  </button>
                </>
              ) : (
                <>
                  {hasCustomImage && (
                    <button className="eimg-btn eimg-btn-danger" onClick={handleDelete} disabled={saving}>
                      <TrashIcon /> {saving ? (isEn ? "Deleting…" : "Eliminando…") : (isEn ? "Delete image" : "Eliminar imagen")}
                    </button>
                  )}
                  <button className="eimg-btn eimg-btn-secondary" onClick={handlePickFile}>
                    <UploadIcon />
                    {hasCustomImage ? (isEn ? "Update image" : "Actualizar imagen") : (isEn ? "Upload image" : "Subir imagen")}
                  </button>
                </>
              )}
            </div>

            <input ref={fileInputRef} type="file" accept="image/*" style={{ display: "none" }} onChange={handleFileChange} />
          </div>
        </div>,
        document.body
      )}
    </>
  );
}
