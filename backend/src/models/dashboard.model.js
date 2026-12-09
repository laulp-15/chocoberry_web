// src/models/dashboard.model.js
// Consultas agregadas para el Dashboard. Los ingresos y las series de ventas
// salen de la tabla `venta` (cierres de pago); el resto de métricas
// (productos, estados y municipios) siguen calculándose sobre pedidos.
import { query } from '../config/db.js';

function filtroCategoria(idCategoria) {
  if (!idCategoria) return { sql: '', params: [] };
  return {
    sql: ` AND EXISTS (
             SELECT 1
               FROM productoPedido pp
               JOIN producto pr ON pr.id = pp.id_producto
              WHERE pp.id_pedido = p.id
                AND pr.id_categoria = ?
           )`,
    params: [idCategoria],
  };
}

/**
 * Totales de ingresos por día o por mes. Una fila de `venta` es un cierre de
 * pago, así que se suman sus montos directamente.
 */
async function ingresosAgrupados({ desde, hastaExclusiva, formato, idCategoria }) {
  const categoria = filtroCategoria(idCategoria);
  const sql = `
    SELECT DATE_FORMAT(v.fecha, '${formato}') AS periodo,
           SUM(v.monto) AS total,
           COUNT(*) AS pedidos
      FROM venta v
      JOIN pedido p ON p.id = v.id_pedido
     WHERE v.fecha >= ?
       AND v.fecha < ?${categoria.sql}
     GROUP BY DATE_FORMAT(v.fecha, '${formato}')
     ORDER BY periodo ASC`;

  return query(sql, [desde, hastaExclusiva, ...categoria.params]);
}

export async function ingresosPorDia({ desde, hastaExclusiva, idCategoria }) {
  return ingresosAgrupados({ desde, hastaExclusiva, formato: '%Y-%m-%d', idCategoria });
}

export async function ingresosPorMes({ desde, hastaExclusiva, idCategoria }) {
  return ingresosAgrupados({ desde, hastaExclusiva, formato: '%Y-%m', idCategoria });
}

/** Total y cantidad de ventas en un rango. */
export async function ingresosTotales({ desde, hastaExclusiva, idCategoria }) {
  const categoria = filtroCategoria(idCategoria);
  const sql = `
    SELECT COALESCE(SUM(v.monto), 0) AS total,
           COUNT(*) AS pedidos
      FROM venta v
      JOIN pedido p ON p.id = v.id_pedido
     WHERE v.fecha >= ?
       AND v.fecha < ?${categoria.sql}`;

  const filas = await query(sql, [desde, hastaExclusiva, ...categoria.params]);
  return filas[0] ?? { total: 0, pedidos: 0 };
}

/**
 * Ranking de productos por unidades vendidas. Sin rango es histórico; con
 * `desde`/`hastaExclusiva` queda limitado a los pedidos que tuvieron al menos
 * una venta en el periodo. Cada pedido aporta sus unidades una sola vez.
 */
export async function topProductos({
  limite = 5,
  soloActivos = false,
  idCategoria,
  desde,
  hastaExclusiva,
}) {
  const limiteSeguro = Math.min(Math.max(Number(limite) || 5, 1), 50);
  const filtroActivo = soloActivos ? ' AND pr.estado = 1' : '';
  const filtroCategoria = idCategoria ? ' AND pr.id_categoria = ?' : '';
  const filtroVenta =
    desde && hastaExclusiva
      ? ` AND p.id IN (
            SELECT v.id_pedido
              FROM venta v
             WHERE v.fecha >= ? AND v.fecha < ?
          )`
      : ` AND p.id IN (SELECT v.id_pedido FROM venta v)`;
  const sql = `
    SELECT pr.id, pr.nombre,
           SUM(pp.cantidad_productos) AS unidades,
           SUM(pp.subtotal) AS ingresos
      FROM productoPedido pp
      JOIN pedido p ON p.id = pp.id_pedido
      JOIN producto pr ON pr.id = pp.id_producto
     WHERE 1 = 1${filtroActivo}${filtroCategoria}${filtroVenta}
     GROUP BY pr.id, pr.nombre
     ORDER BY unidades DESC, ingresos DESC, pr.nombre ASC
     LIMIT ${limiteSeguro}`;

  const params = [];
  if (idCategoria) params.push(idCategoria);
  if (desde && hastaExclusiva) params.push(desde, hastaExclusiva);
  return query(sql, params);
}

/** Pedidos actuales agrupados por estado, incluyendo estados sin pedidos. */
export async function contarPedidosPorEstado() {
  const sql = `
    SELECT e.id, e.nombre AS estado, COUNT(p.id) AS pedidos
      FROM estadosPedido e
      LEFT JOIN pedido p ON p.id_estado = e.id
     GROUP BY e.id, e.nombre
     ORDER BY e.id ASC`;

  return query(sql);
}

/** Pedidos agrupados por municipio. */
export async function contarPedidosPorMunicipio() {
  const sql = `
    SELECT m.id, m.nombre AS municipio, COUNT(p.id) AS pedidos
      FROM municipio m
      JOIN pedido p ON p.id_municipio = m.id
     GROUP BY m.id, m.nombre
     ORDER BY pedidos DESC, m.nombre ASC`;

  return query(sql);
}

/** Distribución y promedio de todas las reseñas, activas e inactivas. */
export async function resumenResenas() {
  const sql = `
    SELECT COUNT(*) AS total,
           COALESCE(AVG(calificacion), 0) AS promedio,
           COALESCE(SUM(calificacion = 1), 0) AS estrellas_1,
           COALESCE(SUM(calificacion = 2), 0) AS estrellas_2,
           COALESCE(SUM(calificacion = 3), 0) AS estrellas_3,
           COALESCE(SUM(calificacion = 4), 0) AS estrellas_4,
           COALESCE(SUM(calificacion = 5), 0) AS estrellas_5
      FROM resena`;

  const filas = await query(sql);
  return filas[0];
}

/** Primer y última venta registrada, para deshabilitar períodos sin datos. */
export async function obtenerRangoPedidos() {
  const sql = `
    SELECT DATE_FORMAT(MIN(fecha), '%Y-%m-%d') AS primer_pedido,
           DATE_FORMAT(MAX(fecha), '%Y-%m-%d') AS ultimo_pedido
      FROM venta`;

  const filas = await query(sql);
  return filas[0] ?? { primer_pedido: null, ultimo_pedido: null };
}

/** Años con ventas, para limitar el selector y las flechas del Dashboard. */
export async function aniosConPedidos() {
  const sql = `
    SELECT DISTINCT YEAR(fecha) AS anio
      FROM venta
     ORDER BY anio ASC`;

  return query(sql);
}
