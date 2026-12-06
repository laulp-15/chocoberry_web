// src/services/carrito.service.js
// Reglas del carrito persistente: valida productos activos, guarda la
// personalización sin precios y calcula el precio vigente al consultar.
import { withTransaction } from '../config/db.js';
import { BadRequestError } from '../errors/index.js';
import * as carritoModel from '../models/carrito.model.js';
import * as colorGlaseadoModel from '../models/colorGlaseado.model.js';
import * as presentacionModel from '../models/presentacion.model.js';
import * as productoCarritoModel from '../models/productoCarrito.model.js';
import * as productoModel from '../models/producto.model.js';
import { serializarCarrito } from '../utils/serializers.js';

function limpiarTexto(valor) {
  if (valor === undefined || valor === null) return null;
  const texto = String(valor).trim();
  return texto === '' ? null : texto;
}

/** Valida cada línea y la adapta a las columnas de `productoCarrito`. */
async function prepararItems(items) {
  const preparados = [];

  for (const [indice, item] of items.entries()) {
    const numero = indice + 1;

    const producto = await productoModel.buscarPorId(item.idProducto);
    if (!producto || !producto.estado) {
      throw new BadRequestError(
        `Línea ${numero}: el producto no existe o está inactivo.`
      );
    }

    const presentacion = await presentacionModel.buscarPorId(item.idPresentacion);
    if (!presentacion || !presentacion.estado) {
      throw new BadRequestError(
        `Línea ${numero}: la presentación no existe o está inactiva.`
      );
    }

    const color = await colorGlaseadoModel.buscarPorId(item.idColorGlaseado);
    if (!color || !color.estado) {
      throw new BadRequestError(
        `Línea ${numero}: el color de glaseado no existe o está inactivo.`
      );
    }

    preparados.push({
      id_producto: producto.id,
      id_presentacion: presentacion.id,
      cantidad_productos: item.cantidadProductos,
      letras_fresas: limpiarTexto(item.letrasFresas),
      mensaje_tarjeta: limpiarTexto(item.mensajeTarjeta),
      id_color_glaseado: color.id,
    });
  }

  return preparados;
}

export async function obtener(idUsuario) {
  const carrito = await carritoModel.buscarPorUsuario(idUsuario);
  if (!carrito) return serializarCarrito(null, []);

  const items = await productoCarritoModel.listarPorCarrito(carrito.id);
  return serializarCarrito(carrito, items);
}

export async function guardar(idUsuario, items) {
  const preparados = await prepararItems(items);

  await withTransaction(async (conexion) => {
    const idCarrito = await carritoModel.asegurarParaUsuario(idUsuario, conexion);
    await productoCarritoModel.reemplazar(conexion, idCarrito, preparados);
  });

  return obtener(idUsuario);
}

/** Vacía el carrito del cliente al confirmar su pedido. */
export async function vaciar(idUsuario) {
  await withTransaction(async (conexion) => {
    await carritoModel.vaciarPorUsuario(idUsuario, conexion);
  });
}
