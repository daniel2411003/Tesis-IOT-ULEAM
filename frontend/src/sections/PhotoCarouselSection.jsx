import { useState, useEffect, useRef } from "react";
import EditableImage from "../components/EditableImage";
import EditableText from "../components/EditableText";
import IotJpg from "../assets/IOT.jpg";
import { formatExternalUrl } from "../utils/urlUtils";

export default function PhotoCarouselSection({ sectionId, editMode, texts = {}, imgList, onAddImage, onRemoveImage, onMoveImage }) {
  const [activeIdx, setActiveIdx] = useState(0);
  const [isHovered, setIsHovered] = useState(false);
  const touchStartX = useRef(null);
  const wheelLockRef = useRef(false);

  const safeIdx = activeIdx >= imgList.length ? 0 : activeIdx;

  useEffect(() => {
    if (isHovered || editMode || imgList.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIdx((prev) => (prev + 1) % imgList.length);
    }, 4000);
    return () => clearInterval(timer);
  }, [isHovered, editMode, imgList.length]);

  const handlePrev = () => {
    setActiveIdx((prev) => (prev - 1 + imgList.length) % imgList.length);
  };

  const handleNext = () => {
    setActiveIdx((prev) => (prev + 1) % imgList.length);
  };

  useEffect(() => {
    if (!isHovered || imgList.length <= 1) return;
    const onKeyDown = (e) => {
      if (e.key === "ArrowLeft") {
        e.preventDefault();
        handlePrev();
      } else if (e.key === "ArrowRight") {
        e.preventDefault();
        handleNext();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [isHovered, imgList.length]);

  const handleWheel = (e) => {
    if (imgList.length <= 1) return;
    if (Math.abs(e.deltaX) > Math.abs(e.deltaY) && Math.abs(e.deltaX) > 15) {
      e.preventDefault();
      if (wheelLockRef.current) return;
      wheelLockRef.current = true;
      if (e.deltaX > 0) handleNext();
      else handlePrev();
      setTimeout(() => { wheelLockRef.current = false; }, 450);
    }
  };

  const handleTouchStart = (e) => {
    touchStartX.current = e.touches[0].clientX;
  };

  const handleTouchEnd = (e) => {
    if (touchStartX.current === null || imgList.length <= 1) return;
    const diff = touchStartX.current - e.changedTouches[0].clientX;
    touchStartX.current = null;
    if (Math.abs(diff) > 40) {
      if (diff > 0) handleNext();
      else handlePrev();
    }
  };

  return (
    <section
      style={{ position: "relative", width: "100%", background: "#ffffff", padding: "0 0 20px 0" }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
    >
      <div style={{ width: "100%", position: "relative" }}>
        <div
          style={{ position: "relative", width: "100%" }}
          onWheel={handleWheel}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
        >
          {(() => {
            const currentKey = imgList[safeIdx];
            const imgUrl = (texts[`${currentKey}_url`] || "").trim();
            const hasUrl = imgUrl.length > 0 && imgUrl !== "https://";
            const imgEl = (
              <EditableImage
                imageKey={currentKey}
                defaultSrc={IotJpg}
                alt={`Foto ${safeIdx + 1}`}
                skipCrop={true}
                style={{ width: "100%", aspectRatio: "1536 / 651", objectFit: "fill", display: "block" }}
              />
            );
            if (!editMode && hasUrl) {
              return (
                <a href={formatExternalUrl(imgUrl)} target="_blank" rel="noopener noreferrer" style={{ display: "block", width: "100%" }}>
                  {imgEl}
                </a>
              );
            }
            return imgEl;
          })()}
        </div>

        {editMode && (
          <div style={{ display: "flex", flexDirection: "column", alignItems: "center", gap: "10px", marginTop: "12px" }}>
            <div style={{ display: "flex", alignItems: "center", gap: "8px", fontSize: "0.8rem", color: "#475569" }}>
              <span style={{ fontWeight: 600 }}>URL opcional:</span>
              <EditableText textKey={`${imgList[safeIdx]}_url`} defaultText="https://" maxLength={300} />
            </div>
            {imgList.length > 1 && (
              <div style={{ display: "flex", gap: "8px", flexWrap: "wrap", justifyContent: "center" }}>
                <button
                  type="button"
                  disabled={safeIdx === 0}
                  onClick={() => { onMoveImage(safeIdx, -1); setActiveIdx(Math.max(0, safeIdx - 1)); }}
                  style={{ fontSize: "0.75rem", padding: "4px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff", cursor: safeIdx === 0 ? "not-allowed" : "pointer", opacity: safeIdx === 0 ? 0.5 : 1 }}
                >
                  ← Mover antes
                </button>
                <button
                  type="button"
                  disabled={safeIdx === imgList.length - 1}
                  onClick={() => { onMoveImage(safeIdx, 1); setActiveIdx(Math.min(imgList.length - 1, safeIdx + 1)); }}
                  style={{ fontSize: "0.75rem", padding: "4px 10px", borderRadius: "6px", border: "1px solid #cbd5e1", background: "#fff", cursor: safeIdx === imgList.length - 1 ? "not-allowed" : "pointer", opacity: safeIdx === imgList.length - 1 ? 0.5 : 1 }}
                >
                  Mover después →
                </button>
              </div>
            )}
            <div style={{ display: "flex", justifyContent: "center", gap: "10px" }}>
              <button
                type="button"
                onClick={onAddImage}
                style={{
                  padding: "6px 12px",
                  fontSize: "0.8rem",
                  fontWeight: 600,
                  borderRadius: "8px",
                  border: "1px dashed #3b82f6",
                  background: "#eff6ff",
                  color: "#1d4ed8",
                  cursor: "pointer",
                }}
              >
                + Añadir foto
              </button>
              {imgList.length > 1 && (
                <button
                  type="button"
                  onClick={() => onRemoveImage(imgList[safeIdx])}
                  style={{
                    padding: "6px 12px",
                    fontSize: "0.8rem",
                    fontWeight: 600,
                    borderRadius: "8px",
                    border: "1px solid #fecaca",
                    background: "#fef2f2",
                    color: "#dc2626",
                    cursor: "pointer",
                  }}
                >
                  ✕ Quitar foto actual
                </button>
              )}
            </div>
          </div>
        )}
      </div>
    </section>
  );
}
