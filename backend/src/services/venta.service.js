// src/services/venta.service.js
// Ventas = cierres de pago registrados en la tabla `venta`. Cada fila nace
// cuando un pedido queda totalmente pagado tras aprobar un comprobante, sin
// importar el estado del pedido. Un pedido puede tener varias ventas.
import { NotFoundError } from '../errors/index.js';
import * as comprobantePagoModel from '../models/comprobantePago.model.js';
import * as productoPedidoModel from '../models/productoPedido.model.js';
import * as ventaModel from '../models/venta.model.js';
import { redondear2 } from '../utils/number.js';
import { construirMeta, leerPaginacion } from '../utils/paginacion.js';
import { construirFilasPeriodo, determinarAgrupacion } from '../utils/reportes/ventasReporte.js';
import { serializarVenta } from '../utils/serializers.js';

function agruparPorPedido(filas) {
  const mapa = new Map();
  for (const fila of filas) {
    if (!mapa.has(fila.id_pedido)) mapa.set(fila.id_pedido, []);
    mapa.get(fila.id_pedido).push(fila);
  }
  return mapa;
}

function calcularSaldo(resumen) {
  return Math.max(
    0,
    redondear2(Number(resumen?.total ?? 0) - Number(resumen?.pagado ?? 0))
  );
}

/**
 * Registra una venta cuando el pedido quedó totalmente pagado. El monto es lo
 * aprobado que aún no se había registrado como venta (incremental) y la fecha
 * la pone la BD (aprobación que completó el total). Si sigue con saldo no crea
 * nada. Debe ejecutarse dentro de la transacción que aprobó el comprobante.
 */
export async function registrarVentaSiCompleto(conexion, idPedido, idComprobante) {
  const resumen = await comprobantePagoModel.resumenPago(idPedido, conexion);
  if (calcularSaldo(resumen) > 0) return null;

  const totalPagado = redondear2(Number(resumen?.pagado ?? 0));
  const totalVendido = redondear2(
    await ventaModel.totalVendidoPorPedido(idPedido, conexion)
  );
  const monto = redondear2(totalPagado - totalVendido);

  if (monto <= 0) return null;

  return ventaModel.crear(conexion, { idPedido, idComprobante, monto });
}

/**
 * Lista ventas con filtros opcionales. No se limita por estado del pedido:
 * una venta existe desde que el pago se completa, aunque el pedido siga
 * Pendiente. `estado`, si llega, filtra por el estado actual del pedido.
 */
export async function listar(filtros = {}) {
  const paginacion = leerPaginacion(filtros);
  const filtrosBase = {
    estado: filtros.estado,
    idMunicipio: filtros.idMunicipio,
    idUsuario: filtros.idUsuario,
    cliente: filtros.cliente,
    fechaDesde: filtros.fechaDesde,
    fechaHasta: filtros.fechaHasta,
  };

  let filas;
  let total = null;

  if (paginacion.paginado) {
    [filas, total] = await Promise.all([
      ventaModel.listar({
        ...filtrosBase,
        page: paginacion.page,
        limit: paginacion.limit,
      }),
      ventaModel.contar(filtrosBase),
    ]);
  } else {
    filas = await ventaModel.listar(filtrosBase);
  }

  let data = [];

  if (filas.length > 0) {
    const ids = [...new Set(filas.map((fila) => fila.id))];
    const [lineas, comprobantes, ventas] = await Promise.all([
      productoPedidoModel.listarPorPedidos(ids),
      comprobantePagoModel.listarPorPedidos(ids),
      ventaModel.listarPorPedidos(ids),
    ]);
    const mapaLineas = agruparPorPedido(lineas);
    const mapaComprobantes = agruparPorPedido(comprobantes);
    const mapaVentas = agruparPorPedido(ventas);
    data = filas.map((fila) =>
      serializarVenta(
        fila,
        mapaLineas.get(fila.id) ?? [],
        mapaComprobantes.get(fila.id) ?? [],
        mapaVentas.get(fila.id) ?? []
      )
    );
  }

  if (!paginacion.paginado) return data;

  return {
    data,
    meta: construirMeta({
      total,
      page: paginacion.page,
      limit: paginacion.limit,
    }),
  };
}

/** Detalle de una venta por su propio id. */
export async function obtener(id) {
  const fila = await ventaModel.obtenerPorId(id);
  if (!fila) throw new NotFoundError('Venta no encontrada.');

  const [lineas, comprobantes, ventas] = await Promise.all([
    productoPedidoModel.listarPorPedido(fila.id),
    comprobantePagoModel.listarPorPedido(fila.id),
    ventaModel.listarPorPedido(fila.id),
  ]);

  return serializarVenta(fila, lineas, comprobantes, ventas);
}

/**
 * Datos del reporte de ventas para un rango de fechas de Colombia. El total
 * suma los montos de las ventas registradas; las canceladas se informan por
 * separado pero se mantienen (el dinero se recibió y aprobó).
 */
export async function obtenerReporte({ desde, hasta }) {
  const filas = await ventaModel.listarParaReporte({ desde, hasta });

  const totalesPorDia = new Map();
  let canceladas = 0;
  let total = 0;

  for (const fila of filas) {
    const totalVenta = redondear2(Number(fila.total));
    total += totalVenta;

    if (fila.estado === 'Cancelado') canceladas += 1;

    const acumulado = totalesPorDia.get(fila.fecha) ?? { ventas: 0, total: 0 };
    acumulado.ventas += 1;
    acumulado.total = redondear2(acumulado.total + totalVenta);
    totalesPorDia.set(fila.fecha, acumulado);
  }

  const agrupacion = determinarAgrupacion(desde, hasta);
  const periodos = construirFilasPeriodo({
    desde,
    hasta,
    agrupacion,
    totalesPorDia,
  });

  return {
    desde,
    hasta,
    agrupacion,
    resumen: {
      ventas: filas.length,
      total: redondear2(total),
      canceladas,
    },
    periodos,
  };
}
