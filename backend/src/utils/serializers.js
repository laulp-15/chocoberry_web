// src/utils/serializers.js
// Transforman las filas crudas de MySQL (snake_case) a la forma que devuelve
// la API (camelCase). Así la BD queda desacoplada del contrato de la API.
import { resolverUrlImagen } from './cloudinaryStorage.js';
import { redondear2 } from './number.js';
import { slugify } from './text.js';

/** Convierte una fila de `usuario` (con nombre_rol) al objeto público. */
export function serializarUsuario(row) {
  if (!row) return null;
  return {
    id: row.id,
    nombres: row.nombres,
    apellidos: row.apellidos,
    nombreCompleto: `${row.nombres ?? ''} ${row.apellidos ?? ''}`.trim(),
    tipoDocumento: row.tipo_documento,
    numeroDocumento: row.numero_documento,
    correo: row.correo,
    telefono: row.telefono,
    direccion: row.direccion,
    aceptaRecordatorios: Boolean(row.acepta_recordatorios),
    fechaCambioRecordatorios: row.fecha_cambio_recordatorios ?? null,
    fechaRegistro: row.fecha,
    estado: Boolean(row.estado),
    rol: row.nombre_rol
      ? { id: row.id_rol, nombre: row.nombre_rol, slug: slugify(row.nombre_rol) }
      : { id: row.id_rol },
  };
}

/** Convierte una fila de `rol` (con conteos) al objeto público. */
export function serializarRol(row) {
  if (!row) return null;
  return {
    id: row.id,
    nombre: row.nombre_rol,
    permisos: Number(row.total_permisos ?? 0),
    usuarios: Number(row.total_usuarios ?? 0),
  };
}

export function serializarModulo(row) {
  if (!row) return null;
  return { id: row.id, nombre: row.nombre };
}

export function serializarAccion(row) {
  if (!row) return null;
  return { id: row.id, nombre: row.nombre };
}

/** Convierte una fila de `permiso` (con módulo y acción) al objeto público. */
export function serializarPermiso(row) {
  if (!row) return null;
  return {
    id: row.id,
    nombre: row.nombre,
    modulo: row.modulo ? { id: row.id_modulo, nombre: row.modulo } : { id: row.id_modulo },
    accion: row.accion ? { id: row.id_accion, nombre: row.accion } : { id: row.id_accion },
  };
}

/** Convierte una fila de `categoria` al objeto público. */
export function serializarCategoria(row) {
  if (!row) return null;
  return {
    id: row.id,
    nombre: row.nombre,
    estado: Boolean(row.estado),
  };
}

/**
 * Convierte una fila de `producto` (con nombre de categoría) y sus imágenes al
 * objeto público. `imagen` se conserva como la portada (orden 1) para no
 * romper a los consumidores que ya esperaban una sola ruta.
 */
export function serializarProducto(row, imagenes = []) {
  if (!row) return null;

  const lista = Array.isArray(imagenes) ? imagenes : [];

  return {
    id: row.id,
    nombre: row.nombre,
    descripcion: row.descripcion,
    imagen: lista[0]
      ? resolverUrlImagen(lista[0].url, lista[0].public_id, 'producto')
      : null,
    imagenes: lista.map((imagen) => ({
      id: imagen.id,
      url: resolverUrlImagen(imagen.url, imagen.public_id, 'producto'),
      orden: imagen.orden,
      idColorGlaseado: imagen.id_color_glaseado ?? null,
    })),
    estado: Boolean(row.estado),
    categoria: row.categoria
      ? { id: row.id_categoria, nombre: row.categoria }
      : { id: row.id_categoria },
  };
}

/** Convierte una fila de `presentacion` al objeto público. */
export function serializarPresentacion(row) {
  if (!row) return null;
  return {
    id: row.id,
    cantidadFresas: row.cantidad_fresas,
    // DECIMAL llega como texto desde MySQL; se normaliza a número.
    precio: Number(row.precio),
    estado: Boolean(row.estado),
  };
}

/** Convierte una fila de `municipio` al objeto público. */
export function serializarMunicipio(row) {
  if (!row) return null;
  return {
    id: row.id,
    nombre: row.nombre,
    precioDomicilio: Number(row.precio_domicilio),
    estado: Boolean(row.estado),
  };
}

/** Convierte una fila de `colorGlaseado` al objeto público. */
export function serializarColorGlaseado(row) {
  if (!row) return null;
  return {
    id: row.id,
    nombre: row.nombre,
    codigoHex: row.codigo_hex,
    estado: Boolean(row.estado),
  };
}

/** Convierte una fila de `resena` (con datos del usuario) al objeto público. */
export function serializarResena(row) {
  if (!row) return null;

  const cliente = `${row.nombres ?? ''} ${row.apellidos ?? ''}`.trim();

  return {
    id: row.id,
    calificacion: Number(row.calificacion),
    comentario: row.comentario ?? '',
    fecha: formatearFecha(row.fecha),
    estado: Boolean(row.estado),
    usuarioId: row.id_usuario,
    cliente: cliente || 'Cliente ChocoBerry',
  };
}

/** Fecha (Date de MySQL o texto) en formato YYYY-MM-DD. */
function formatearFecha(valor) {
  if (!valor) return null;
  if (typeof valor === 'string') return valor.slice(0, 10);

  const anio = valor.getFullYear();
  const mes = String(valor.getMonth() + 1).padStart(2, '0');
  const dia = String(valor.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

/** Convierte una línea de `productoPedido` al objeto público. */
export function serializarLineaPedido(row) {
  if (!row) return null;
  return {
    id: row.id,
    producto: {
      id: row.id_producto,
      nombre: row.producto,
      imagen: row.producto_imagen,
    },
    presentacion: {
      id: row.id_presentacion,
      cantidadFresas: row.cantidad_fresas,
      precio: Number(row.presentacion_precio),
    },
    cantidadProductos: row.cantidad_productos,
    // DECIMAL llega como texto desde MySQL; se normaliza a número.
    precioUnitario: Number(row.precio_unitario),
    subtotal: Number(row.subtotal),
    letrasFresas: row.letras_fresas,
    mensajeTarjeta: row.mensaje_tarjeta,
    colorGlaseado: row.id_color_glaseado
      ? { id: row.id_color_glaseado, nombre: row.color_nombre, codigoHex: row.color_hex }
      : null,
  };
}

/** Convierte una línea de `productoCarrito` al objeto público. */
export function serializarLineaCarrito(row) {
  if (!row) return null;

  const precioUnitario = Number(row.presentacion_precio);
  const cantidadProductos = Number(row.cantidad_productos);

  return {
    id: row.id,
    producto: {
      id: row.id_producto,
      nombre: row.producto,
      imagen: row.producto_imagen ?? null,
      estado: Boolean(row.producto_estado),
    },
    presentacion: {
      id: row.id_presentacion,
      cantidadFresas: row.cantidad_fresas,
      precio: precioUnitario,
      estado: Boolean(row.presentacion_estado),
    },
    cantidadProductos,
    // No se guardan precios: se calculan con la presentación vigente.
    precioUnitario,
    subtotal: redondear2(precioUnitario * cantidadProductos),
    letrasFresas: row.letras_fresas,
    mensajeTarjeta: row.mensaje_tarjeta,
    colorGlaseado: row.id_color_glaseado
      ? {
          id: row.id_color_glaseado,
          nombre: row.color_nombre,
          codigoHex: row.color_hex,
          estado: Boolean(row.color_estado),
        }
      : null,
  };
}

/** Convierte la cabecera del carrito y sus líneas al objeto público. */
export function serializarCarrito(row, items = []) {
  return {
    id: row?.id ?? null,
    fechaUltimaModificacion: row?.fecha_ultima_modificacion ?? null,
    items: items.map(serializarLineaCarrito),
  };
}

/** Convierte una fila de `comprobantePago` al objeto público. */
export function serializarComprobante(row) {
  if (!row) return null;
  return {
    id: row.id,
    url: resolverUrlImagen(row.url, row.public_id, 'comprobante'),
    monto:
      row.monto === null || row.monto === undefined ? null : Number(row.monto),
    fecha: row.fecha,
    fechaAprobacion: row.fecha_aprobacion ?? null,
    motivoDevolucion: row.motivo_devolucion ?? null,
    estado: { id: row.id_estado, nombre: row.estado_comprobante },
  };
}

/**
 * Convierte una fila de `pedido` (con cliente, estado y municipio) más sus
 * líneas y comprobantes al objeto público. El total y el saldo se derivan: no
 * existen columnas en la BD para ellos.
 */
export function serializarPedido(row, lineas = [], comprobantes = []) {
  if (!row) return null;

  const lineasSerializadas = lineas.map(serializarLineaPedido);
  const comprobantesSerializados = comprobantes.map(serializarComprobante);
  const subtotal = redondear2(
    lineasSerializadas.reduce((acumulado, linea) => acumulado + linea.subtotal, 0)
  );
  const precioDomicilio = Number(row.precio_domicilio);
  const total = redondear2(subtotal + precioDomicilio);

  const totalPagado = redondear2(
    comprobantesSerializados
      .filter((comprobante) => comprobante.estado.nombre === 'Aprobado')
      .reduce((acumulado, comprobante) => acumulado + Number(comprobante.monto ?? 0), 0)
  );
  const saldo = Math.max(0, redondear2(total - totalPagado));
  const comprobantesPendientes = comprobantesSerializados.filter(
    (comprobante) => comprobante.estado.nombre === 'Pendiente'
  ).length;

  return {
    id: row.id,
    fecha: row.fecha,
    fechaEntrega: formatearFecha(row.fecha_entrega),
    estado: { id: row.id_estado, nombre: row.estado },
    cliente: {
      id: row.id_usuario,
      nombres: row.nombres,
      apellidos: row.apellidos,
      nombreCompleto: `${row.nombres ?? ''} ${row.apellidos ?? ''}`.trim(),
      tipoDocumento: row.tipo_documento,
      numeroDocumento: row.numero_documento,
      correo: row.correo,
      telefono: row.telefono,
    },
    municipio: { id: row.id_municipio, nombre: row.municipio },
    direccion: row.direccion,
    precioDomicilio,
    nombreReceptor: row.nombre_receptor,
    telefonoReceptor: row.telefono_receptor,
    motivoRechazo: row.motivo_rechazo,
    fechaCancelacion: row.fecha_cancelacion,
    instruccionesEntrega: row.instrucciones_entrega,
    observacionesEntrega: row.observaciones_entrega,
    evidenciaEntrega: resolverUrlImagen(
      row.evidencia_entrega,
      row.evidencia_public_id,
      'evidencia'
    ),
    lineas: lineasSerializadas,
    comprobantes: comprobantesSerializados,
    subtotal,
    total,
    totalPagado,
    saldo,
    puedeSubirComprobante:
      row.estado === 'Pendiente' && saldo > 0 && comprobantesPendientes < 3,
  };
}

/**
 * Convierte una fila de `venta` (con el pedido, cliente, estado y municipio)
 * más las líneas y comprobantes del pedido al objeto público. La venta conserva
 * el contexto del pedido pero su `id` y `fecha` son los del evento de venta.
 */
export function serializarVenta(row, lineas = [], comprobantes = [], ventasPedido = []) {
  const pedido = serializarPedido(row, lineas, comprobantes);
  if (!pedido) return null;

  const montoVenta = Number(row.monto_venta ?? 0);

  return {
    ...pedido,
    id: row.id_venta,
    idPedido: row.id,
    montoVenta,
    totalVenta: montoVenta,
    fecha: row.fecha_venta,
    fechaPedido: row.fecha,
    ventasPedido: ventasPedido.map((venta) => ({
      id: venta.id,
      monto: Number(venta.monto ?? 0),
      fecha: venta.fecha,
    })),
  };
}
