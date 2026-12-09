// src/features/admin/sales/services/saleMappers.js
//
// Ventas reutiliza el contrato de pedidos: el backend devuelve el mismo shape
// que /api/pedidos. Aquí se adapta a la forma que espera SaleReceipt, sin
// duplicar la traducción de estados, fechas ni precios.
import { mapPedidoAdmin } from "../../orders/services/orderMappers";

function mapProducto(linea) {
  return {
    lineId: linea.id,
    productId: linea.productoId,
    productName: linea.productoNombre,
    productImage: linea.productoImagen,
    quantity: linea.cantidadFresas,
    color: linea.colorNombre,
    colorHex: linea.colorHex,
    letrasFresas: linea.letrasFresas,
    mensajeTarjeta: linea.mensajeTarjeta,
    units: linea.unidades,
    unitPrice: linea.precioUnitario,
    subtotal: linea.subtotal,
  };
}

export function mapVentaAdmin(venta) {
  const pedido = mapPedidoAdmin(venta);
  if (!pedido) return null;

  return {
    ...pedido,
    id: venta.id,
    idPedido: venta.idPedido ?? pedido.id,
    montoVenta: Number(venta.montoVenta ?? 0),
    fechaVenta: venta.fecha ?? "",
    fechaPedido: venta.fechaPedido ?? pedido.fecha,
    municipioNombre: pedido.municipio,
    ventasPedido: Array.isArray(venta.ventasPedido)
      ? venta.ventasPedido.map((registro) => ({
          id: registro.id,
          monto: Number(registro.monto ?? 0),
          fecha: registro.fecha,
        }))
      : [],
    products: pedido.lineas.map(mapProducto),
  };
}

export function mapVentasAdmin(ventas) {
  return Array.isArray(ventas) ? ventas.map(mapVentaAdmin) : [];
}
