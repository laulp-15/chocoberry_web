// src/models/venta.model.js
// Acceso a la tabla `venta`: una fila por cada cierre de pago de un pedido.
// No duplica líneas ni totales del pedido; solo el monto aprobado incremental
// y la fecha/hora de la aprobación que completó el total.
import { query } from '../config/db.js';
import { fechaHora, formatearFecha, parseFecha, sumarDias } from '../utils/dates.js';

async function ejecutar(sql, params = [], conexion = null) {
  if (conexion) {
    const [filas] = await conexion.execute(sql, params);
    return filas;
  }
  return query(sql, params);
}

const FROM_BASE = `FROM venta v
                   JOIN pedido p ON p.id = v.id_pedido
                   JOIN estadosPedido e ON e.id = p.id_estado
                   JOIN municipio m ON m.id = p.id_municipio
                   JOIN usuario u ON u.id = p.id_usuario`;

const SELECT_BASE = `SELECT v.id AS id_venta, v.monto AS monto_venta,
                            v.fecha AS fecha_venta, v.id_comprobante,
                            p.*, e.nombre AS estado, m.nombre AS municipio,
                            u.nombres, u.apellidos, u.correo, u.telefono,
                            u.tipo_documento, u.numero_documento
                       ${FROM_BASE}`;

/** WHERE compartido por listado y conteo. */
function construirFiltros({
  estado,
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
      condiciones.push('v.id = ?');
      params.push(Number(idTexto), Number(idTexto));
    }

    where.push(`(${condiciones.join(' OR ')})`);
  }

  if (fechaDesde) {
    where.push('v.fecha >= ?');
    params.push(`${fechaDesde} 00:00:00`);
  }

  if (fechaHasta) {
    where.push('v.fecha <= ?');
    params.push(`${fechaHasta} 23:59:59`);
  }

  return {
    whereSql: where.length ? ` WHERE ${where.join(' AND ')}` : '',
    params,
  };
}

/**
 * Lista ventas con filtros opcionales. Una fila por venta, ordenada por fecha
 * de aprobación descendente. Agrega LIMIT/OFFSET solo cuando hay paginación.
 */
export async function listar(filtros = {}) {
  const { page, limit, ...resto } = filtros;
  const { whereSql, params } = construirFiltros(resto);
  const paginado = Number.isInteger(page) && Number.isInteger(limit);

  let sql = `${SELECT_BASE}${whereSql} ORDER BY v.fecha DESC, v.id DESC`;
  const paramsSql = [...params];

  if (paginado) {
    sql += ' LIMIT ? OFFSET ?';
    paramsSql.push(limit, (page - 1) * limit);
  }

  return query(sql, paramsSql);
}

/** Cuenta ventas usando exactamente los mismos filtros del listado. */
export async function contar(filtros = {}) {
  const { page, limit, ...resto } = filtros;
  const { whereSql, params } = construirFiltros(resto);
  const filas = await query(
    `SELECT COUNT(*) AS total ${FROM_BASE}${whereSql}`,
    params
  );
  return Number(filas[0]?.total ?? 0);
}

/** Devuelve una venta (con su pedido) o null si no existe. */
export async function obtenerPorId(id) {
  const filas = await query(`${SELECT_BASE} WHERE v.id = ? LIMIT 1`, [id]);
  return filas[0] ?? null;
}

/** Ventas de un pedido, para el detalle/comprobante híbrido. */
export async function listarPorPedido(idPedido) {
  return query(
    `SELECT id, id_pedido, id_comprobante, monto, fecha
       FROM venta
      WHERE id_pedido = ?
      ORDER BY fecha ASC, id ASC`,
    [idPedido]
  );
}

/** Ventas de varios pedidos en una sola consulta (para los listados). */
export async function listarPorPedidos(ids) {
  if (!ids || ids.length === 0) return [];
  const marcadores = ids.map(() => '?').join(', ');
  return query(
    `SELECT id, id_pedido, id_comprobante, monto, fecha
       FROM venta
      WHERE id_pedido IN (${marcadores})
      ORDER BY fecha ASC, id ASC`,
    ids
  );
}

/**
 * Una fila por venta dentro del rango, con la fecha de calendario y el monto.
 * El rango se interpreta como fechas de Colombia: 00:00:00 del primer día a
 * 23:59:59 del último.
 */
export async function listarParaReporte({ desde, hasta }) {
  const hastaExclusiva = formatearFecha(sumarDias(parseFecha(hasta), 1));
  const sql = `
    SELECT v.id,
           DATE_FORMAT(v.fecha, '%Y-%m-%d') AS fecha,
           e.nombre AS estado,
           v.monto AS total
      FROM venta v
      JOIN pedido p ON p.id = v.id_pedido
      JOIN estadosPedido e ON e.id = p.id_estado
     WHERE v.fecha >= ?
       AND v.fecha < ?
     ORDER BY v.fecha ASC, v.id ASC`;

  return query(sql, [fechaHora(parseFecha(desde)), fechaHora(parseFecha(hastaExclusiva))]);
}

/** Inserta una venta. Si `fecha` es null usa la hora actual del servidor. */
export async function crear(
  conexion,
  { idPedido, idComprobante = null, monto, fecha = null }
) {
  const resultado = await ejecutar(
    `INSERT INTO venta (id_pedido, id_comprobante, monto, fecha)
     VALUES (?, ?, ?, COALESCE(?, CURRENT_TIMESTAMP))`,
    [idPedido, idComprobante, monto, fecha],
    conexion
  );
  return resultado.insertId;
}

/** Suma de lo ya registrado como venta para un pedido. */
export async function totalVendidoPorPedido(idPedido, conexion = null) {
  const filas = await ejecutar(
    'SELECT COALESCE(SUM(monto), 0) AS total FROM venta WHERE id_pedido = ?',
    [idPedido],
    conexion
  );
  return Number(filas[0]?.total ?? 0);
}
