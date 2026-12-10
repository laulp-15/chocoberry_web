// src/features/admin/products/components/ProductFormModal.jsx
import { useEffect, useRef, useState } from 'react';
import Modal from '../../../../shared/components/Modal';
import FormTextField from '../../../../shared/components/FormTextField';
import FormSelect from '../../../../shared/components/FormSelect';
import ImageLightbox from '../../../../shared/components/ImageLightbox';
import useFormValidation from '../../../../shared/hooks/useFormValidation';
import { IMAGE_ACCEPT, validateFile } from '../../../../shared/utils/fileValidation';
import { imageUrl } from '../../../../shared/utils/imageUrl';
import './ProductFormModal.css';

// Una imagen por color de glaseado activo.
const MAX_IMAGENES = 7;
const MAX_DESCRIPCION = 1000;

/**
 * Imágenes iniciales del formulario a partir de los datos del producto.
 * Se calculan una sola vez al montar el contenido (el modal usa `key` para
 * reiniciarse al abrir otro producto).
 */
function imagenesIniciales(initialData) {
  if (!initialData) return [];

  const existentes =
    Array.isArray(initialData.imagenes) && initialData.imagenes.length > 0
      ? initialData.imagenes
      : initialData.imagen
        ? [{ id: 'portada', url: initialData.imagen, orden: 1, colorId: null }]
        : [];

  return existentes.map((imagen, index) => ({
    key: `existente-${imagen.id ?? imagen.url ?? index}`,
    tipo: 'existente',
    colorId: imagen.colorId ?? imagen.idColorGlaseado ?? null,
    url: imagen.url,
    preview: imageUrl(imagen.url),
  }));
}

/**
 * Contenido del modal. Se monta solo mientras el modal está abierto y se
 * reinicia con `key`, así los valores iniciales se toman en el `useState`
 * (sin `setState` dentro de un efecto).
 */
function ProductoFormulario({
  initialData,
  isReadOnly,
  categorias,
  glaseados = [],
  onSubmit,
  onClose,
}) {
  // Imagen ampliada (funciona en el detalle y en crear/editar).
  const [lightboxSrc, setLightboxSrc] = useState('');
  const [imagenes, setImagenes] = useState(() => imagenesIniciales(initialData));
  const nuevaKeyRef = useRef(1);
  // `key` de la imagen que se usa como portada (se envía primero).
  const [portadaKey, setPortadaKey] = useState(
    () => imagenesIniciales(initialData)[0]?.key ?? null
  );
  const [imagenError, setImagenError] = useState('');
  const [detailIndex, setDetailIndex] = useState(0);
  const [formError, setFormError] = useState('');
  // URLs temporales (blob:) de las fotos nuevas, para poder liberarlas.
  const objectUrlsRef = useRef([]);

  const { values, errors, setField, handleBlur, setFieldError, validateAll } =
    useFormValidation({
      initialValues: {
        nombre: initialData?.nombre || '',
        descripcion: initialData?.descripcion || '',
        categoria: initialData?.categoriaId ? String(initialData.categoriaId) : '',
      },
      validators: {
        nombre: (v) => (v.nombre.trim() ? '' : 'El nombre es obligatorio.'),
        descripcion: (v) => {
          const descripcion = v.descripcion.trim();
          if (!descripcion) return 'La descripción es obligatoria.';
          if (descripcion.length > MAX_DESCRIPCION) {
            return `La descripción no puede superar los ${MAX_DESCRIPCION} caracteres.`;
          }
          return '';
        },
        categoria: (v) => (v.categoria ? '' : 'Selecciona una categoría.'),
      },
      immediate: ['categoria'],
    });

  // Libera las vistas previas temporales al cerrar el modal (desmontaje).
  useEffect(
    () => () => {
      objectUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
      objectUrlsRef.current = [];
    },
    []
  );

  const colorPorId = new Map(glaseados.map((color) => [String(color.id), color]));
  const idsConImagen = new Set(
    imagenes
      .filter((imagen) => imagen.colorId != null)
      .map((imagen) => String(imagen.colorId))
  );

  // Un slot por color activo; también se muestran los colores inactivos que ya
  // tengan una imagen para no perderla al guardar.
  const coloresSlots = glaseados.filter(
    (color) => color.estado === 'Activo' || idsConImagen.has(String(color.id))
  );

  // Imágenes antiguas sin color asignado (anteriores a esta funcionalidad).
  const imagenesSinColor = imagenes.filter((imagen) => imagen.colorId == null);

  const imagenDeColor = (colorId) =>
    imagenes.find((imagen) => String(imagen.colorId) === String(colorId));

  // Cuántos colores ya tienen su imagen (para el contador del encabezado).
  const coloresConImagen = coloresSlots.filter((color) =>
    imagenDeColor(color.id)
  ).length;

  const portadaActual = imagenes.some((imagen) => imagen.key === portadaKey)
    ? portadaKey
    : (imagenes[0]?.key ?? null);

  const coloresLibresPara = (key) => {
    const usados = new Set(
      imagenes
        .filter((imagen) => imagen.key !== key && imagen.colorId != null)
        .map((imagen) => String(imagen.colorId))
    );
    return glaseados.filter((color) => !usados.has(String(color.id)));
  };

  const handleAddImageForColor = (colorId, event) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const validationError = validateFile(file, { allowPdf: false });
    if (validationError) {
      setImagenError(validationError);
      return;
    }

    const existente = imagenDeColor(colorId);
    if (existente?.tipo === 'nueva') {
      URL.revokeObjectURL(existente.preview);
      objectUrlsRef.current = objectUrlsRef.current.filter(
        (url) => url !== existente.preview
      );
    }

    const preview = URL.createObjectURL(file);
    objectUrlsRef.current.push(preview);

    const nueva = {
      key: `nueva-${nuevaKeyRef.current++}`,
      tipo: 'nueva',
      colorId: Number(colorId),
      file,
      preview,
    };

    const siguiente = [
      ...imagenes.filter((imagen) => String(imagen.colorId) !== String(colorId)),
      nueva,
    ];
    setImagenes(siguiente);
    if (!siguiente.some((imagen) => imagen.key === portadaActual)) {
      setPortadaKey(nueva.key);
    }
    setImagenError('');
  };

  const handleRemoveImage = (key) => {
    const imagen = imagenes.find((item) => item.key === key);
    if (imagen?.tipo === 'nueva') {
      URL.revokeObjectURL(imagen.preview);
      objectUrlsRef.current = objectUrlsRef.current.filter(
        (url) => url !== imagen.preview
      );
    }

    const siguiente = imagenes.filter((item) => item.key !== key);
    setImagenes(siguiente);
    if (portadaActual === key) setPortadaKey(siguiente[0]?.key ?? null);
    setImagenError('');
  };

  const handleAssignLegacyColor = (key, value) => {
    const colorId = value ? Number(value) : null;
    setImagenes((prev) =>
      prev.map((imagen) => (imagen.key === key ? { ...imagen, colorId } : imagen))
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setFormError('');
    setImagenError('');
    if (!validateAll()) return;

    if (imagenes.length === 0) {
      setImagenError('Debes subir al menos una imagen.');
      return;
    }

    if (imagenes.length > MAX_IMAGENES) {
      setImagenError(`Puedes subir hasta ${MAX_IMAGENES} imágenes por producto.`);
      return;
    }

    // La portada se envía primero para que quede como `orden = 1`.
    const ordenadas = [...imagenes];
    const indicePortada = ordenadas.findIndex((imagen) => imagen.key === portadaActual);
    if (indicePortada > 0) {
      const [portada] = ordenadas.splice(indicePortada, 1);
      ordenadas.unshift(portada);
    }

    try {
      // El backend recibe las fotos como archivos (multipart), el orden final y
      // el color de cada imagen.
      await onSubmit({
        nombre: values.nombre.trim(),
        descripcion: values.descripcion.trim(),
        categoriaId: Number(values.categoria),
        imagenes: ordenadas.map(({ tipo, url, file, colorId }) => ({
          tipo,
          url,
          file,
          colorId,
        })),
      });
      onClose();
    } catch (err) {
      // Errores de validación por campo: se muestran bajo el campo correcto.
      const fieldErrors = new Map();
      const imageErrors = [];
      const generalErrors = [];
      const campoAlias = {
        idCategoria: 'categoria',
        id_categoria: 'categoria',
      };

      for (const item of err?.errors ?? []) {
        const campo = String(item?.campo ?? '').split('.')[0];
        const mappedCampo = campoAlias[campo] ?? campo;

        if (mappedCampo === 'nombre' || mappedCampo === 'descripcion' || mappedCampo === 'categoria') {
          if (!fieldErrors.has(mappedCampo)) {
            fieldErrors.set(mappedCampo, item.mensaje);
          }
        } else if (
          mappedCampo === 'imagen' ||
          mappedCampo === 'imagenesUrl' ||
          mappedCampo === 'ordenImagenes' ||
          mappedCampo === 'coloresImagenes'
        ) {
          imageErrors.push(item.mensaje);
        } else if (item?.mensaje) {
          generalErrors.push(item.mensaje);
        }
      }

      if (fieldErrors.size > 0) {
        fieldErrors.forEach((message, campo) => setFieldError(campo, message));
        setFormError(generalErrors[0] ?? '');
      } else if (imageErrors.length > 0) {
        setImagenError(imageErrors[0]);
      } else if (err?.code === 'NAME_TAKEN') {
        // Nombre repetido: el backend responde 409 y se marca bajo el campo.
        setFieldError('nombre', err.message);
      } else {
        setFormError(generalErrors[0] || err?.message || 'No fue posible guardar el producto.');
      }
    }
  };

  const categoriaOptions = categorias.map((categoria) => ({
    value: String(categoria.id),
    label: categoria.nombre,
  }));

  const imagenesDetalle = imagenes.map((imagen) => ({
    ...imagen,
    colorNombre:
      imagen.colorId != null
        ? colorPorId.get(String(imagen.colorId))?.nombre ?? ''
        : '',
  }));
  const imagenPrincipal = imagenesDetalle[detailIndex] ?? imagenesDetalle[0];

  return (
    <div className="product-form-modal">
      {isReadOnly ? (
        <>
          <div className="product-detail-image-wrapper">
            {imagenPrincipal ? (
              <div className="product-detail-gallery">
                <button
                  type="button"
                  className="product-detail-image-thumb"
                  onClick={() => setLightboxSrc(imagenPrincipal.preview)}
                  title="Ver imagen ampliada"
                >
                  <img
                    src={imagenPrincipal.preview}
                    alt={initialData?.nombre}
                    className="product-detail-image-img"
                    onError={(e) => {
                      e.target.style.display = 'none';
                    }}
                  />
                  <span className="product-detail-image-zoom">
                    <i className="fa-solid fa-magnifying-glass-plus" />
                  </span>
                </button>

                {imagenesDetalle.length > 1 && (
                  <div className="product-detail-thumbs">
                    {imagenesDetalle.map((imagen, index) => (
                      <button
                        key={`${imagen.url}-${index}`}
                        type="button"
                        className={`product-detail-thumb ${
                          index === detailIndex ? 'active' : ''
                        }`}
                        onClick={() => setDetailIndex(index)}
                        title={imagen.colorNombre || `Imagen ${index + 1}`}
                      >
                        <img
                          src={imagen.preview}
                          alt={`${initialData?.nombre} ${index + 1}`}
                        />
                      </button>
                    ))}
                  </div>
                )}
              </div>
            ) : (
              <div className="product-detail-image-placeholder">
                <i
                  className="fa-solid fa-image"
                  style={{ fontSize: '2rem', marginBottom: '0.4rem' }}
                />
                <span style={{ fontSize: '0.8rem' }}>Sin imagen registrada</span>
              </div>
            )}
          </div>

          <div className="product-detail-card">
            <div className="product-detail-header">
              <h2 className="product-detail-name">{initialData?.nombre}</h2>
              <span
                className={`product-detail-status ${
                  initialData?.estado === 'Activo' ? 'active' : 'inactive'
                }`}
              >
                {initialData?.estado}
              </span>
            </div>
            <div className="product-detail-meta">
              <span className="product-detail-category">
                <i className="fa-solid fa-tag" /> {initialData?.categoriaNombre}
              </span>
            </div>
          </div>

          <div className="product-detail-card product-detail-description-card">
            <h3 className="product-detail-section-title">Descripción</h3>
            <p className="product-detail-value">
              {initialData?.descripcion || 'Sin descripción disponible'}
            </p>
          </div>
        </>
      ) : (
        <form id="product-form" onSubmit={handleSubmit}>
          {formError && (
            <div className="form-error form-error-block" role="alert">
              {formError}
            </div>
          )}

          {/* 1. Información general: nombre y categoría en una misma fila */}
          <div className="product-form-row">
            <FormTextField
              label="Nombre del Producto"
              value={values.nombre}
              onChange={(v) => setField('nombre', v)}
              onBlur={() => handleBlur('nombre')}
              placeholder="Ej: Caja Corazón Rosas"
              required
              error={errors.nombre}
            />

            <FormSelect
              label="Categoría"
              value={values.categoria}
              onChange={(v) => setField('categoria', v)}
              onBlur={() => handleBlur('categoria')}
              options={categoriaOptions}
              required
              error={errors.categoria}
            />
          </div>

          {/* 2. Descripción */}
          <FormTextField
            label="Descripción"
            value={values.descripcion}
            onChange={(v) => setField('descripcion', v)}
            onBlur={() => handleBlur('descripcion')}
            placeholder="Describe el producto, ingredientes, tamaño y detalles..."
            multiline
            minRows={3}
            required
            error={errors.descripcion}
          />

          {/* 3. Fotografías: una por color de glaseado */}
          <div className="form-field product-images-section">
            <div className="product-images-header">
              <label className="form-label">Fotografías por color de glaseado *</label>
              {coloresSlots.length > 0 && (
                <span className="product-images-counter">
                  {coloresConImagen} / {coloresSlots.length}
                </span>
              )}
            </div>
            <p className="form-hint product-images-hint">
              Sube una imagen por cada color. Usa la estrella para elegir la portada.
            </p>

            {coloresSlots.length === 0 ? (
              <p className="form-hint">
                No hay colores de glaseado disponibles. Crea o activa un color para
                poder agregar imágenes.
              </p>
            ) : (
              <div className="product-images-grid">
                {coloresSlots.map((color) => {
                  const imagen = imagenDeColor(color.id);

                  return (
                    <div key={color.id} className="product-image-slot">
                      <div
                        className={`product-image-box ${imagen ? '' : 'is-empty'}`}
                      >
                        {imagen ? (
                          <>
                            <button
                              type="button"
                              className="product-image-preview"
                              onClick={() => setLightboxSrc(imagen.preview)}
                              title="Ver imagen ampliada"
                            >
                              <img
                                src={imagen.preview}
                                alt={`Glaseado ${color.nombre}`}
                              />
                              {portadaActual === imagen.key && (
                                <span className="product-image-cover">
                                  <i className="fa-solid fa-star" /> Portada
                                </span>
                              )}
                            </button>

                            <div className="product-image-actions">
                              <button
                                type="button"
                                disabled={portadaActual === imagen.key}
                                onClick={() => setPortadaKey(imagen.key)}
                                title="Usar como portada"
                              >
                                <i className="fa-solid fa-star" />
                              </button>
                              <button
                                type="button"
                                className="is-danger"
                                onClick={() => handleRemoveImage(imagen.key)}
                                title="Quitar imagen"
                              >
                                <i className="fa-solid fa-trash-can" />
                              </button>
                            </div>
                          </>
                        ) : (
                          <label className="image-upload-zone product-image-add">
                            <div className="image-upload-icon">
                              <i className="fa-solid fa-cloud-arrow-up" />
                            </div>
                            <span className="image-upload-text">Agregar</span>
                            <span className="image-upload-hint">PNG, JPG, WEBP · 5 MB</span>
                            <input
                              type="file"
                              accept={IMAGE_ACCEPT}
                              onChange={(event) =>
                                handleAddImageForColor(color.id, event)
                              }
                              style={{ display: 'none' }}
                            />
                          </label>
                        )}
                      </div>

                      <span className="product-image-color-label" title={color.nombre}>
                        <span
                          className="product-image-color-swatch"
                          style={{ backgroundColor: color.hex }}
                        />
                        <span className="product-image-color-name">{color.nombre}</span>
                      </span>
                    </div>
                  );
                })}
              </div>
            )}

            {imagenError && <div className="form-error">{imagenError}</div>}
          </div>

          {/* 4. Imágenes antiguas sin color */}
          {imagenesSinColor.length > 0 && (
            <div className="form-field product-legacy-images">
              <label className="form-label">
                <i className="fa-solid fa-triangle-exclamation" /> Imágenes sin color
                asignado
              </label>
              <p className="form-hint">
                Asigna un color a las imágenes anteriores o quítalas para usar las
                nuevas.
              </p>

              <div className="product-legacy-grid">
                {imagenesSinColor.map((imagen) => (
                  <div key={imagen.key} className="product-legacy-item">
                    <button
                      type="button"
                      className="product-legacy-preview"
                      onClick={() => setLightboxSrc(imagen.preview)}
                      title="Ver imagen ampliada"
                    >
                      <img src={imagen.preview} alt="Imagen sin color" />
                    </button>

                    <select
                      className="product-legacy-select"
                      value={imagen.colorId ?? ''}
                      onChange={(event) =>
                        handleAssignLegacyColor(imagen.key, event.target.value)
                      }
                    >
                      <option value="">Sin color</option>
                      {coloresLibresPara(imagen.key).map((color) => (
                        <option key={color.id} value={color.id}>
                          {color.nombre}
                        </option>
                      ))}
                    </select>

                    <button
                      type="button"
                      className="product-legacy-remove"
                      onClick={() => handleRemoveImage(imagen.key)}
                    >
                      <i className="fa-solid fa-trash-can" /> Quitar
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </form>
      )}

      {lightboxSrc && (
        <ImageLightbox
          open
          onClose={() => setLightboxSrc('')}
          src={lightboxSrc}
          alt={initialData?.nombre || 'Vista previa'}
        />
      )}
    </div>
  );
}

export default function ProductFormModal({
  isOpen,
  onClose,
  onSubmit,
  initialData,
  isReadOnly = false,
  categorias = [],
  glaseados = [],
  submitting = false,
}) {
  const title = isReadOnly
    ? 'Detalle del Producto'
    : initialData
      ? 'Editar Producto'
      : 'Crear Producto';

  return (
    <Modal
      open={isOpen}
      onClose={onClose}
      title={title}
      maxWidth="sm"
      footer={
        !isReadOnly ? (
          <>
            <button type="button" className="btn-cancel" onClick={onClose}>
              Cancelar
            </button>
            <button
              type="submit"
              form="product-form"
              className="btn-save"
              disabled={submitting}
            >
              {submitting ? 'Guardando...' : 'Guardar'}
            </button>
          </>
        ) : (
          <button type="button" className="product-detail-close" onClick={onClose}>
            Cerrar
          </button>
        )
      }
    >
      {isOpen && (
        <ProductoFormulario
          key={`${initialData?.id ?? 'nuevo'}-${isReadOnly ? 'detalle' : 'edicion'}`}
          initialData={initialData}
          isReadOnly={isReadOnly}
          categorias={categorias}
          glaseados={glaseados}
          onSubmit={onSubmit}
          onClose={onClose}
        />
      )}
    </Modal>
  );
}