
import { api } from '../../../shared/api/client';

/**
 * Convierte una línea del carrito del backend
 * al formato utilizado por el frontend.
 */
function mapItemCarrito(item) {
  return {
    cartItemId: `server-${item.id}`,
    productId: item.producto.id,
    name: item.producto.nombre,
    image: item.producto.imagen,
    quantity: item.presentacion.cantidadFresas,
    presentationId: item.presentacion.id,
    unitPrice: item.precioUnitario,
    colorId: item.colorGlaseado?.id ?? null,
    color: item.colorGlaseado?.nombre ?? '',
    colorHex: item.colorGlaseado?.codigoHex ?? '',
    units: item.cantidadProductos,
    letrasFresas: item.letrasFresas ?? '',
    mensajeTarjeta: item.mensajeTarjeta ?? '',
  };
}

/**
 * Convierte la respuesta completa del backend.
 */
function mapCarrito(carrito) {
  if (!carrito || !Array.isArray(carrito.items)) {
    return [];
  }

  return carrito.items.map(mapItemCarrito);
}

/**
 * GET /carrito
 * Consulta el carrito del usuario autenticado.
 */
export async function obtenerCarrito() {
  const carrito = await api.get('/carrito');

  return mapCarrito(carrito);
}

/**
 * PUT /carrito
 * Guarda o reemplaza los productos del carrito.
 */
export async function guardarCarrito(items) {
  if (!Array.isArray(items)) {
    throw new Error('El carrito debe ser una lista de productos.');
  }

  const datos = {
    items: items.map((item) => {
      const idProducto = Number(item.productId);
      const idPresentacion = Number(item.presentationId);
      const cantidadProductos = Number(item.units);
      const idColorGlaseado =
        item.colorId == null || item.colorId === ''
          ? null
          : Number(item.colorId);

      if (
        !Number.isInteger(idProducto) ||
        idProducto <= 0 ||
        !Number.isInteger(idPresentacion) ||
        idPresentacion <= 0 ||
        !Number.isInteger(cantidadProductos) ||
        cantidadProductos <= 0
      ) {
        throw new Error(
          'Hay un producto con identificadores o cantidades inválidos.'
        );
      }

      if (
        idColorGlaseado !== null &&
        (!Number.isInteger(idColorGlaseado) || idColorGlaseado <= 0)
      ) {
        throw new Error('El color seleccionado no es válido.');
      }

      return {
        idProducto,
        idPresentacion,
        cantidadProductos,
        letrasFresas: item.letrasFresas || '',
        mensajeTarjeta: item.mensajeTarjeta || '',
        idColorGlaseado,
      };
    }),
  };

  const carrito = await api.put('/carrito', datos);

  return mapCarrito(carrito);
}
