import { useState, useEffect } from "react";
import Swal from "sweetalert2";
import EditableText from "../components/EditableText";
import EditableImage from "../components/EditableImage";
import { useInterfaceImage } from "../context/InterfaceImageContext";
import IotJpg from "../assets/IOT.jpg";
import { formatExternalUrl } from "../utils/urlUtils";

function SideImagesBlock({ imgList, imgMode, imgPos, editMode, onAddImage, onRemoveImage, onMoveImage, onToggleMode, onTogglePos, onHideAll }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const safeIdx = activeIdx >= imgList.length ? 0 : activeIdx;

  useEffect(() => {
    if (imgMode !== "carousel" || isHovered || editMode || imgList.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % imgList.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [imgMode, isHovered, editMode, imgList.length]);

  return (
    <div
      className="contest-media-right"
      style={{ display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", alignSelf: "center", gap: "12px", width: "100%" }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      {imgMode === "carousel" ? (
        <div style={{ width: "100%", display: "flex", flexDirection: "column", alignItems: "center", gap: "10px" }}>
          <EditableImage
            imageKey={imgList[safeIdx]}
            defaultSrc={IotJpg}
            alt={`Imagen ${safeIdx + 1}`}
            skipCrop={true}
            className="contest-image-uleam"
            style={{ width: "100%", height: "auto", borderRadius: "12px" }}
          />
          {editMode && imgList.length > 1 && (
            <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
              <button type="button" onClick={() => setActiveIdx((prev) => (prev - 1 + imgList.length) % imgList.length)} style={{ fontSize: "0.75rem", padding: "2px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer" }}>
                Anterior
              </button>
              <span style={{ fontSize: "0.8rem", fontWeight: 600, color: "#64748b" }}>
                {safeIdx + 1} / {imgList.length}
              </span>
              <button type="button" onClick={() => setActiveIdx((prev) => (prev + 1) % imgList.length)} style={{ fontSize: "0.75rem", padding: "2px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff", cursor: "pointer" }}>
                Siguiente
              </button>
            </div>
          )}
          {editMode && imgList.length > 1 && (
            <div style={{ display: "flex", gap: "6px", flexWrap: "wrap", justifyContent: "center" }}>
              <button type="button" disabled={safeIdx === 0} onClick={() => { onMoveImage(safeIdx, -1); setActiveIdx(Math.max(0, safeIdx - 1)); }} style={{ fontSize: "0.72rem", padding: "3px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff", cursor: safeIdx === 0 ? "not-allowed" : "pointer" }}>
                ← Mover antes
              </button>
              <button type="button" disabled={safeIdx === imgList.length - 1} onClick={() => { onMoveImage(safeIdx, 1); setActiveIdx(Math.min(imgList.length - 1, safeIdx + 1)); }} style={{ fontSize: "0.72rem", padding: "3px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff", cursor: safeIdx === imgList.length - 1 ? "not-allowed" : "pointer" }}>
                Mover después →
              </button>
              <button type="button" onClick={() => onRemoveImage(imgList[safeIdx])} style={{ fontSize: "0.72rem", padding: "3px 8px", borderRadius: "6px", border: "1px solid #fecaca", background: "#fef2f2", color: "#dc2626", cursor: "pointer" }}>
                ✕ Quitar esta foto
              </button>
            </div>
          )}
        </div>
      ) : (
        <div style={{ width: "100%", display: "flex", flexDirection: "column", gap: "14px" }}>
          {imgList.map((imgKey, idx) => (
            <div key={imgKey} style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "6px" }}>
              <EditableImage
                imageKey={imgKey}
                defaultSrc={IotJpg}
                alt={`Imagen ${idx + 1}`}
                skipCrop={true}
                className="contest-image-uleam"
                style={{ width: "100%", height: "auto", borderRadius: "12px" }}
              />
              {editMode && imgList.length > 1 && (
                <div style={{ display: "flex", gap: "6px" }}>
                  <button type="button" disabled={idx === 0} onClick={() => onMoveImage(idx, -1)} style={{ fontSize: "0.72rem", padding: "2px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff", cursor: idx === 0 ? "not-allowed" : "pointer" }}>
                    ↑ Subir
                  </button>
                  <button type="button" disabled={idx === imgList.length - 1} onClick={() => onMoveImage(idx, 1)} style={{ fontSize: "0.72rem", padding: "2px 8px", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff", cursor: idx === imgList.length - 1 ? "not-allowed" : "pointer" }}>
                    ↓ Bajar
                  </button>
                  <button type="button" onClick={() => onRemoveImage(imgKey)} style={{ fontSize: "0.72rem", padding: "2px 8px", borderRadius: "6px", border: "1px solid #fecaca", background: "#fef2f2", color: "#dc2626", cursor: "pointer" }}>
                    ✕ Quitar
                  </button>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {editMode && (
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center", marginTop: "4px" }}>
          <button type="button" onClick={onAddImage} style={{ fontSize: "0.75rem", color: "#1d4ed8", background: "#eff6ff", border: "1px dashed #3b82f6", borderRadius: "6px", padding: "4px 10px", cursor: "pointer", fontWeight: 600 }}>
            + Añadir imagen
          </button>
          {imgList.length > 1 && (
            <button type="button" onClick={onToggleMode} style={{ fontSize: "0.75rem", color: "#6d28d9", background: "#f5f3ff", border: "1px solid #ddd6fe", borderRadius: "6px", padding: "4px 10px", cursor: "pointer", fontWeight: 600 }}>
              {imgMode === "carousel" ? "↕ Separar (una debajo de otra)" : "⇄ Agrupar en carrusel"}
            </button>
          )}
          <button type="button" onClick={onTogglePos} style={{ fontSize: "0.75rem", color: "#0369a1", background: "#f0f9ff", border: "1px solid #bae6fd", borderRadius: "6px", padding: "4px 10px", cursor: "pointer", fontWeight: 600 }}>
            ⇄ Mover a la {imgPos === "right" ? "izquierda" : "derecha"}
          </button>
          <button type="button" onClick={onHideAll} style={{ fontSize: "0.75rem", color: "#dc2626", background: "#fef2f2", border: "1px solid #fecaca", borderRadius: "6px", padding: "4px 10px", cursor: "pointer" }}>
            ✕ Quitar sección de imagen
          </button>
        </div>
      )}
    </div>
  );
}

export default function DynamicTextSection({
  section,
  texts,
  editMode,
  updateText,
  getSectionItems,
  addSectionItem,
  removeSectionItem,
  renderSocialsBlock,
  ExternalLinkIcon,
}) {
  const [addingAfterIdx, setAddingAfterIdx] = useState(null);

  const { deleteImage } = useInterfaceImage();
  const pListKey = `${section.id}_paragraphs`;
  const paragraphs = getSectionItems(pListKey, [`${section.id}_desc1`]);
  const mainPKey = paragraphs[0];
  const savedHtml = texts[`${mainPKey}_html`] ?? texts[mainPKey] ?? "";
  const [draftHtml, setDraftHtml] = useState(savedHtml);
  const [isSavingSection, setIsSavingSection] = useState(false);
  const [sectionSaved, setSectionSaved] = useState(false);

  useEffect(() => {
    setDraftHtml(savedHtml);
  }, [savedHtml]);

  const handleSaveSection = async () => {
    setIsSavingSection(true);
    try {
      await updateText(`${mainPKey}_html`, draftHtml);
      setSectionSaved(true);
      setTimeout(() => setSectionSaved(false), 2000);
    } finally {
      setIsSavingSection(false);
    }
  };
  const showImg = texts[`${section.id}_show_image`] === "true";
  const imgPos = texts[`${section.id}_img_pos`] === "left" ? "left" : "right";

  const sideImgListKey = `${section.id}_side_images`;
  const sideImgList = getSectionItems(sideImgListKey, [`${section.id}_side_img`]);
  const sideImgMode = texts[`${section.id}_img_mode`] === "stacked" ? "stacked" : "carousel";

  const notifyAction = (title) => {
    Swal.fire({
      toast: true,
      position: "top-end",
      icon: "success",
      title,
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

  const moveSideImage = async (fromIdx, dir) => {
    const toIdx = fromIdx + dir;
    if (toIdx < 0 || toIdx >= sideImgList.length) return;
    const next = [...sideImgList];
    [next[fromIdx], next[toIdx]] = [next[toIdx], next[fromIdx]];
    await updateText(sideImgListKey, JSON.stringify(next));
    notifyAction("Orden de imágenes actualizado");
  };

  const insertRichBlock = async (insertAt, html) => {
    const newKey = `${section.id}_rich_${Date.now()}`;
    const next = [...paragraphs];
    next.splice(insertAt, 0, newKey);
    await updateText(`${newKey}_html`, html);
    await updateText(pListKey, JSON.stringify(next));
    setAddingAfterIdx(null);
  };

  const moveBlock = async (pIdx, dir) => {
    const target = pIdx + dir;
    if (target < 0 || target >= paragraphs.length) return;
    const next = [...paragraphs];
    [next[pIdx], next[target]] = [next[target], next[pIdx]];
    await updateText(pListKey, JSON.stringify(next));
  };

  const getBlockType = (k) => {
    if (texts[`${k}_type`]) return texts[`${k}_type`];
    if (k.includes("_h_")) return "heading";
    if (k.includes("_b_")) return "bullet";
    if (k.includes("_n_")) return "numbered";
    if (k.includes("_rich_") || texts[`${k}_html`]) return "rich";
    return "paragraph";
  };

  const textColumn = (
    <div className="about-text-content">
      <div className="contest-badge-uleam">
        <span>
          <EditableText textKey={`${section.id}_badge`} defaultText="Información" maxLength={50} />
        </span>
      </div>
      <h2 className="contest-title-uleam">
        <EditableText textKey={`${section.id}_title`} defaultText="Título de la Sección" />
      </h2>

      {paragraphs.map((pKey, pIdx) => (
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
            <div style={{ display: "flex", justifyContent: "flex-end", gap: "4px", marginBottom: "6px" }}>
              <button type="button" disabled={pIdx === 0} onClick={() => moveBlock(pIdx, -1)} style={{ fontSize: "0.72rem", padding: "2px 6px", borderRadius: "4px", border: "1px solid #cbd5e1", background: "#fff", cursor: pIdx === 0 ? "not-allowed" : "pointer" }}>
                ↑
              </button>
              <button type="button" disabled={pIdx === paragraphs.length - 1} onClick={() => moveBlock(pIdx, 1)} style={{ fontSize: "0.72rem", padding: "2px 6px", borderRadius: "4px", border: "1px solid #cbd5e1", background: "#fff", cursor: pIdx === paragraphs.length - 1 ? "not-allowed" : "pointer" }}>
                ↓
              </button>
              {paragraphs.length > 1 && (
                <button
                  type="button"
                  onClick={() => removeSectionItem(pListKey, pKey, paragraphs)}
                  style={{ fontSize: "0.72rem", padding: "2px 6px", borderRadius: "4px", border: "1px solid #fecaca", background: "#fef2f2", color: "#dc2626", cursor: "pointer", fontWeight: 700 }}
                >
                  ✕
                </button>
              )}
            </div>
          )}
          <p className="body-text" style={{ margin: 0, width: "100%", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
            <EditableText textKey={pKey} defaultText="" isTextArea={true} maxLength={400} />
          </p>
        </div>
      ))}

      {renderSocialsBlock(section.id, editMode)}

      {getSectionItems(`${section.id}_buttons`, []).map((bKey) => {
        const btnUrl = texts[`${bKey}_url`] || "https://iot.uleam.edu.ec";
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
                <button type="button" onClick={() => removeSectionItem(`${section.id}_buttons`, bKey, getSectionItems(`${section.id}_buttons`, []))} style={{ fontSize: "0.72rem", color: "#dc2626", background: "transparent", border: "none", cursor: "pointer" }}>
                  ✕ Quitar botón
                </button>
              </div>
            )}
          </div>
        );
      })}

      {editMode && (
        <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", marginTop: "10px" }}>
          <button
            type="button"
            onClick={() => addSectionItem(pListKey, `${section.id}_p`, paragraphs)}
            style={{ fontSize: "0.78rem", padding: "4px 10px", borderRadius: "6px", border: "1px dashed #3b82f6", background: "#eff6ff", color: "#1d4ed8", cursor: "pointer", fontWeight: 600 }}
          >
            + Añadir párrafo
          </button>
          {getSectionItems(`${section.id}_buttons`, []).length === 0 && (
            <button type="button" onClick={() => addSectionItem(`${section.id}_buttons`, `${section.id}_btn`, getSectionItems(`${section.id}_buttons`, []))} style={{ padding: "4px 10px", fontSize: "0.78rem", fontWeight: 600, borderRadius: "6px", border: "1px dashed #b91c1c", background: "#fef2f2", color: "#b91c1c", cursor: "pointer" }}>
              + Añadir botón
            </button>
          )}
          {texts[`${section.id}_show_socials`] !== "true" && (
            <button type="button" onClick={() => updateText(`${section.id}_show_socials`, "true")} style={{ padding: "4px 10px", fontSize: "0.78rem", fontWeight: 600, borderRadius: "6px", border: "1px dashed #7c3aed", background: "#f5f3ff", color: "#6d28d9", cursor: "pointer", width: "fit-content" }}>
              + Añadir redes
            </button>
          )}
          {!showImg && (
            <button type="button" onClick={() => updateText(`${section.id}_show_image`, "true")} style={{ padding: "4px 10px", fontSize: "0.78rem", fontWeight: 600, borderRadius: "6px", border: "1px dashed #0284c7", background: "#f0f9ff", color: "#0369a1", cursor: "pointer", width: "fit-content" }}>
              + Añadir imagen
            </button>
          )}
        </div>
      )}
    </div>
  );

  const imageColumn = showImg ? (
    <SideImagesBlock
      imgList={sideImgList}
      imgMode={sideImgMode}
      imgPos={imgPos}
      editMode={editMode}
      onAddImage={async () => { await addSectionItem(sideImgListKey, `${section.id}_side_img`, sideImgList); notifyAction("Imagen añadida"); }}
      onRemoveImage={async (key) => {
        await removeSectionItem(sideImgListKey, key, sideImgList);
        try { await deleteImage(key); } catch {}
        notifyAction("Imagen eliminada");
      }}
      onMoveImage={moveSideImage}
      onToggleMode={async () => { await updateText(`${section.id}_img_mode`, sideImgMode === "carousel" ? "stacked" : "carousel"); notifyAction("Modo de agrupación actualizado"); }}
      onTogglePos={async () => { await updateText(`${section.id}_img_pos`, imgPos === "right" ? "left" : "right"); notifyAction("Posición de imagen actualizada"); }}
      onHideAll={async () => {
        await updateText(`${section.id}_show_image`, "false");
        for (const k of sideImgList) {
          try { await deleteImage(k); } catch {}
        }
        await updateText(sideImgListKey, JSON.stringify([`${section.id}_side_img`]));
        notifyAction("Sección de imagen quitada");
      }}
    />
  ) : null;

  return (
    <section className="about-project-section" style={{ position: "relative" }}>
      <style>{`
        .dynamic-rich-html ul { list-style-type: disc; padding-left: 1.5rem; margin: 0.5rem 0; }
        .dynamic-rich-html ol { list-style-type: decimal; padding-left: 1.5rem; margin: 0.5rem 0; }
        .dynamic-rich-html li { margin-bottom: 0.25rem; }
      `}</style>
      <div
        className="about-container"
        style={{
          gridTemplateColumns: showImg
            ? (imgPos === "left" ? "0.85fr 1.15fr" : "1.15fr 0.85fr")
            : "1fr",
        }}
      >
        {showImg && imgPos === "left" ? (
          <>
            {imageColumn}
            {textColumn}
          </>
        ) : (
          <>
            {textColumn}
            {imageColumn}
          </>
        )}
      </div>
    </section>
  );
}
