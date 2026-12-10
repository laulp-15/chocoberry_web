// src/features/catalog/components/ProductGallery.jsx
import { useState } from "react";
import "./ProductGallery.css";

/**
 * Galería de imágenes del producto: imagen principal + una miniatura por color
 * de glaseado. Al elegir una miniatura se selecciona ese color y se muestra su
 * imagen. Si el color no tiene imagen, se usa la portada/primera imagen.
 *
 * @param {object} props
 * @param {{url: string, colorId: number|null, orden: number}[]} [props.images]
 * @param {{id: number, nombre: string, hex: string}[]} [props.colors]
 * @param {number|string} [props.selectedColorId]
 * @param {(colorId: number) => void} [props.onSelectColor]
 * @param {string} [props.alt]
 */
export default function ProductGallery({
  images = [],
  colors = [],
  selectedColorId,
  onSelectColor,
  alt = "",
}) {
  const [legacyIndex, setLegacyIndex] = useState(0);

  const hasImages = images.length > 0;
  const cover = images[0]?.url ?? null;

  // Imagen por color: colorId -> url.
  const byColor = new Map();
  for (const imagen of images) {
    if (imagen?.colorId !== null && imagen?.colorId !== undefined) {
      byColor.set(String(imagen.colorId), imagen.url);
    }
  }

  const selectedKey =
    selectedColorId !== undefined && selectedColorId !== null
      ? String(selectedColorId)
      : null;

  // Una miniatura por color que tenga imagen.
  const thumbs = colors
    .map((color) => ({ color, url: byColor.get(String(color.id)) }))
    .filter((item) => Boolean(item.url));

  const usaColores = thumbs.length > 0;
  const activeImage = usaColores
    ? ((selectedKey ? byColor.get(selectedKey) : null) ?? cover)
    : (images[legacyIndex]?.url ?? cover);

  const legacyThumbs = !usaColores && images.length > 1 ? images : [];

  const canNavigate = usaColores ? thumbs.length > 1 : images.length > 1;

  const goPrev = () => {
    if (!canNavigate) return;
    if (usaColores) {
      const current = thumbs.findIndex(
        ({ color }) => String(color.id) === selectedKey
      );
      const prev =
        current === -1
          ? thumbs.length - 1
          : (current - 1 + thumbs.length) % thumbs.length;
      onSelectColor?.(thumbs[prev].color.id);
      return;
    }
    setLegacyIndex((prev) => (prev - 1 + images.length) % images.length);
  };

  const goNext = () => {
    if (!canNavigate) return;
    if (usaColores) {
      const current = thumbs.findIndex(
        ({ color }) => String(color.id) === selectedKey
      );
      const next = current === -1 ? 0 : (current + 1) % thumbs.length;
      onSelectColor?.(thumbs[next].color.id);
      return;
    }
    setLegacyIndex((prev) => (prev + 1) % images.length);
  };

  return (
    <div className="product-gallery">
      <div className="gallery-main">
        {hasImages ? (
          <>
            <img src={activeImage} alt={alt} />
            <span className="gallery-reference-tag">
              <i className="fa-solid fa-image" aria-hidden="true" />
              Imagen de referencia
            </span>
            {canNavigate && (
              <>
                <button
                  type="button"
                  className="gallery-nav gallery-nav--prev"
                  onClick={goPrev}
                  aria-label="Imagen anterior"
                >
                  <i className="fa-solid fa-chevron-left" aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="gallery-nav gallery-nav--next"
                  onClick={goNext}
                  aria-label="Imagen siguiente"
                >
                  <i className="fa-solid fa-chevron-right" aria-hidden="true" />
                </button>
              </>
            )}
          </>
        ) : (
          <i className="fa-solid fa-image" />
        )}
      </div>

      {usaColores && (
        <div className="gallery-thumbs">
          {thumbs.map(({ color, url }) => {
            const isActive = String(color.id) === selectedKey;
            return (
              <button
                key={`color-${color.id}`}
                type="button"
                className={`gallery-thumb ${isActive ? "active" : ""}`}
                onClick={() => onSelectColor?.(color.id)}
                title={color.nombre}
                aria-pressed={isActive}
              >
                <img src={url} alt={`${alt} · ${color.nombre}`} />
                <span
                  className="gallery-thumb-color"
                  style={{ backgroundColor: color.hex }}
                />
              </button>
            );
          })}
        </div>
      )}

      {legacyThumbs.length > 0 && (
        <div className="gallery-thumbs">
          {legacyThumbs.map((imagen, i) => (
            <button
              key={`${imagen.url}-${i}`}
              type="button"
              className={`gallery-thumb ${legacyIndex === i ? "active" : ""}`}
              onClick={() => setLegacyIndex(i)}
              aria-pressed={legacyIndex === i}
            >
              <img src={imagen.url} alt={`${alt} ${i + 1}`} />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
