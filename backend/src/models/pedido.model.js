// src/models/pedido.model.js
// Acceso a la tabla `pedido` (cabecera) y creación transaccional con sus
// líneas (productoPedido). Los nombres de columnas siguen EXACTAMENTE la
// capitalización del script SQL.
import { query, withTransaction } from '../config/db.js';
import * as comprobantePagoModel from './comprobantePago.model.js';
import * as productoPedidoModel from './productoPedido.model.js';

/** Ejecuta con la conexión de una transacción cuando se recibe. */
async function ejecutar(sql, params = [], conexion = null) {
  if (conexion) {
    const [filas] = await conexion.execute(sql, params);
    return filas;
  }
  return query(sql, params);
}

// Columnas de cabecera que se pueden actualizar (lista blanca).
const CAMPOS_ACTUALIZABLES = [
  'fecha_entrega',
  'direccion',
  'precio_domicilio',
  'nombre_receptor',
  'telefono_receptor',
  'instrucciones_entrega',
  'id_municipio',
];

// Columnas que gestiona el repartidor (evidencia de entrega).
const CAMPOS_ENTREGA = [
  'observaciones_entrega',
  'evidencia_entrega',
  'evidencia_public_id',
];

const FROM_BASE = `FROM pedido p
                       JOIN estadosPedido e ON e.id = p.id_estado
                       JOIN municipio m ON m.id = p.id_municipio
                       JOIN usuario u ON u.id = p.id_usuario`;

const SELECT_BASE = `SELECT p.*, e.nombre AS estado, m.nombre AS municipio,
                            u.nombres, u.apellidos, u.correo, u.telefono,
                            u.tipo_documento, u.numero_documento
                       ${FROM_BASE}`;

const ORDENES = {
  creacion: 'p.fecha DESC, p.id DESC',
  entrega: 'p.fecha_entrega IS NULL, p.fecha_entrega DESC, p.fecha DESC, p.id DESC',
  cancelacion:
    'p.fecha_cancelacion IS NULL, p.fecha_cancelacion DESC, p.fecha DESC, p.id DESC',
  entrega_activa: `p.fecha_entrega IS NULL,
                   (p.fecha_entrega < CURDATE()) DESC,
                   CASE WHEN p.fecha_entrega < CURDATE() THEN p.fecha_entrega END DESC,
                   CASE WHEN p.fecha_entrega >= CURDATE() THEN p.fecha_entrega END ASC,
                   p.fecha DESC, p.id DESC`,
};

/** Construye el WHERE compartido por listados y conteos. */
function construirFiltros({
  estado,
  estados,
  idEstado,
  idMunicipio,
  idUsuario,
  cliente,
  fechaDesde,
  fechaHasta,
} = {}) {
  const where = [];
  const params = [];

  if (estado) {
    where.push('LOWER(e.nombre) = LOWER(?)');
    params.push(estado);
  }

  // Permite consultar un subconjunto de estados (ej. la vista de Ventas).
  if (Array.isArray(estados) && estados.length > 0) {
    const marcadores = estados.map(() => '?').join(', ');
    where.push(`e.nombre IN (${marcadores})`);
    params.push(...estados);
  }

  if (idEstado) {
    where.push('p.id_estado = ?');
    params.push(idEstado);
  }

  if (idMunicipio) {
    where.push('p.id_municipio = ?');
    params.push(idMunicipio);
  }

  if (idUsuario) {
    where.push('p.id_usuario = ?');
    params.push(idUsuario);
  }

  if (cliente) {
    const like = `%${cliente}%`;
    const condiciones = [
      'u.nombres LIKE ?',
      'u.apellidos LIKE ?',
      "CONCAT(u.nombres, ' ', u.apellidos) LIKE ?",
      'u.numero_documento LIKE ?',
      'u.correo LIKE ?',
    ];
    params.push(like, like, like, like, like);

    const idTexto = String(cliente).trim().replace(/^#/, '');
    if (/^\d+$/.test(idTexto) && Number.isSafeInteger(Number(idTexto))) {
      condiciones.push('p.id = ?');
      params.push(Number(idTexto));
    }

    where.push(`(${condiciones.join(' OR ')})`);
  }

  if (fechaDesde) {
    where.push('p.fecha >= ?');
    params.push(`${fechaDesde} 00:00:00`);
  }

  if (fechaHasta) {
    where.push('p.fecha <= ?');
    params.push(`${fechaHasta} 23:59:59`);
  }

  return {
    whereSql: where.length ? ` WHERE ${where.join(' AND ')}` : '',
    params,
  };
}

/**
 * Lista pedidos con filtros opcionales. Agrega LIMIT/OFFSET solo cuando se
 * reciben `page` y `limit`.
 */
export async function listar(filtros = {}) {
  const { page, limit, orden, ...resto } = filtros;
  const { whereSql, params } = construirFiltros(resto);
  const ordenSql = ORDENES[orden] ?? ORDENES.creacion;
  const paginado = Number.isInteger(page) && Number.isInteger(limit);

  let sql = `${SELECT_BASE}${whereSql} ORDER BY ${ordenSql}`;
  const paramsSql = [...params];

  if (paginado) {
    sql += ' LIMIT ? OFFSET ?';
    paramsSql.push(limit, (page - 1) * limit);
  }

  return query(sql, paramsSql);
}

/** Cuenta pedidos usando exactamente los mismos filtros del listado. */
export async function contar(filtros = {}) {
  const { page, limit, orden, ...resto } = filtros;
  const { whereSql, params } = construirFiltros(resto);
  const filas = await query(
    `SELECT COUNT(*) AS total ${FROM_BASE}${whereSql}`,
    params
  );
  return Number(filas[0]?.total ?? 0);
}

/** Cuenta pedidos por estado con los filtros recibidos. */
export async function contarPorEstado(filtros = {}) {
  const { page, limit, orden, ...resto } = filtros;
  const { whereSql, params } = construirFiltros(resto);
  const filas = await query(
    `SELECT e.nombre AS estado, COUNT(*) AS total
       ${FROM_BASE}${whereSql}
      GROUP BY e.id, e.nombre`,
    params
  );

  return filas.reduce((conteos, fila) => {
    conteos[fila.estado] = Number(fila.total);
    return conteos;
  }, {});
}

export async function buscarPorId(id, conexion = null) {
  const rows = await ejecutar(`${SELECT_BASE} WHERE p.id = ? LIMIT 1`, [id], conexion);
  return rows[0] ?? null;
}

/**
 * Inserta la cabecera, sus líneas y, si existe, el comprobante inicial en una
 * sola transacción. Devuelve el id del pedido creado.
 */
async function insertarConLineas(conexion, { pedido, lineas, comprobante }) {
  const [resultado] = await conexion.execute(
    `INSERT INTO pedido
       (fecha_entrega, direccion, precio_domicilio,
        nombre_receptor, telefono_receptor, instrucciones_entrega,
        id_usuario, id_estado, id_municipio)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      pedido.fecha_entrega,
      pedido.direccion,
      pedido.precio_domicilio,
      pedido.nombre_receptor,
      pedido.telefono_receptor,
      pedido.instrucciones_entrega ?? null,
      pedido.id_usuario,
      pedido.id_estado,
      pedido.id_municipio,
    ]
  );

  const idPedido = resultado.insertId;
  await productoPedidoModel.insertarLineas(conexion, idPedido, lineas);

  let idComprobante = null;
  if (comprobante) {
    idComprobante = await comprobantePagoModel.crear(conexion, {
      url: comprobante.url,
      publicId: comprobante.public_id ?? null,
      idPedido,
      idEstado: comprobante.id_estado,
      monto: comprobante.monto ?? null,
      aprobado: comprobante.aprobado ?? false,
    });
  }

  return { id: idPedido, idComprobante };
}

export async function crearConLineas({ pedido, lineas, comprobante }, conexion = null) {
  if (conexion) {
    return insertarConLineas(conexion, { pedido, lineas, comprobante });
  }
  return withTransaction((conn) =>
    insertarConLineas(conn, { pedido, lineas, comprobante })
  );
}

/** Construye el SET dinámico de la cabecera con la lista blanca de columnas. */
function construirAsignaciones(campos) {
  const asignaciones = [];
  const valores = [];

  for (const columna of CAMPOS_ACTUALIZABLES) {
    if (campos[columna] !== undefined) {
      asignaciones.push(`${columna} = ?`);
      valores.push(campos[columna]);
    }
  }

  return { asignaciones, valores };
}

/** Actualiza solo las columnas de cabecera presentes en `campos`. */
export async function actualizar(id, campos, conexion = null) {
  const { asignaciones, valores } = construirAsignaciones(campos);

  if (asignaciones.length === 0) return buscarPorId(id, conexion);

  valores.push(id);
  await ejecutar(
    `UPDATE pedido SET ${asignaciones.join(', ')} WHERE id = ?`,
    valores,
    conexion
  );
  return buscarPorId(id, conexion);
}

/**
 * Actualiza la cabecera y reemplaza todas las líneas en una sola transacción.
 * Las líneas recibidas ya vienen validadas y con sus precios resueltos.
 */
async function reemplazarLineas(conexion, id, campos, lineas) {
  const { asignaciones, valores } = construirAsignaciones(campos);

  if (asignaciones.length > 0) {
    valores.push(id);
    await conexion.execute(
      `UPDATE pedido SET ${asignaciones.join(', ')} WHERE id = ?`,
      valores
    );
  }

  await productoPedidoModel.eliminarPorPedido(conexion, id);
  await productoPedidoModel.insertarLineas(conexion, id, lineas);

  return id;
}

export async function actualizarConLineas(id, campos, lineas, conexion = null) {
  if (conexion) return reemplazarLineas(conexion, id, campos, lineas);
  return withTransaction((conn) => reemplazarLineas(conn, id, campos, lineas));
}

/** Actualiza la evidencia/observaciones de entrega. */
export async function actualizarEntrega(id, campos) {
  const asignaciones = [];
  const valores = [];

  for (const columna of CAMPOS_ENTREGA) {
    if (campos[columna] !== undefined) {
      asignaciones.push(`${columna} = ?`);
      valores.push(campos[columna]);
    }
  }

  if (asignaciones.length === 0) return buscarPorId(id);

  valores.push(id);
  await query(`UPDATE pedido SET ${asignaciones.join(', ')} WHERE id = ?`, valores);
  return buscarPorId(id);
}

/** Cambia el estado sin tocar el motivo de rechazo. */
export async function cambiarEstado(
  id,
  idEstado,
  { marcarCancelacion = false, observacionesEntrega = null } = {}
) {
  if (marcarCancelacion) {
    await query(
      'UPDATE pedido SET id_estado = ?, fecha_cancelacion = NOW(), observaciones_entrega = ? WHERE id = ?',
      [idEstado, observacionesEntrega, id]
    );
  } else {
    await query('UPDATE pedido SET id_estado = ? WHERE id = ?', [idEstado, id]);
  }
  return buscarPorId(id);
}

/** Actualiza la fecha de entrega y devuelve el pedido a Despachado. */
export async function reprogramarEntrega(id, fechaEntrega, idEstado, conexion = null) {
  await ejecutar(
    'UPDATE pedido SET fecha_entrega = ?, id_estado = ?, observaciones_entrega = NULL WHERE id = ?',
    [fechaEntrega, idEstado, id],
    conexion
  );
  return buscarPorId(id, conexion);
}

/** Pasa el pedido a Rechazado y guarda el motivo. */
export async function rechazar(id, idEstado, motivo) {
  await query('UPDATE pedido SET id_estado = ?, motivo_rechazo = ? WHERE id = ?', [
    idEstado,
    motivo,
    id,
  ]);
  return buscarPorId(id);
}

/** Elimina la cabecera; las líneas se borran en cascada (FK). */
export async function eliminar(id) {
  await query('DELETE FROM pedido WHERE id = ?', [id]);
}
