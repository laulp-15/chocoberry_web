// src/models/productoCarrito.model.js
// Acceso a las líneas del carrito. Guarda la misma personalización que
// productoPedido, pero sin precios: se calculan con la presentación vigente.
import { query } from '../config/db.js';

/** Ejecuta con la conexión de una transacción cuando se recibe. */
async function ejecutar(sql, params = [], conexion = null) {
  if (conexion) {
    const [filas] = await conexion.execute(sql, params);
    return filas;
  }
  return query(sql, params);
}

const SELECT_BASE = `SELECT pc.id, pc.id_carrito, pc.id_producto, pc.id_presentacion,
                            pc.cantidad_productos, pc.letras_fresas, pc.mensaje_tarjeta,
                            pc.id_color_glaseado,
                            pr.nombre AS producto,
                            pr.estado AS producto_estado,
                            (SELECT ip.url
                               FROM imagenProducto ip
                              WHERE ip.id_producto = pr.id
                              ORDER BY ip.orden ASC
                              LIMIT 1) AS producto_imagen,
                            pres.cantidad_fresas,
                            pres.precio AS presentacion_precio,
                            pres.estado AS presentacion_estado,
                            cg.nombre AS color_nombre,
                            cg.codigo_hex AS color_hex,
                            cg.estado AS color_estado
                       FROM productoCarrito pc
                       JOIN producto pr ON pr.id = pc.id_producto
                       JOIN presentacion pres ON pres.id = pc.id_presentacion
                       LEFT JOIN colorGlaseado cg ON cg.id = pc.id_color_glaseado`;

export async function listarPorCarrito(idCarrito, conexion = null) {
  return ejecutar(
    `${SELECT_BASE} WHERE pc.id_carrito = ? ORDER BY pc.id ASC`,
    [idCarrito],
    conexion
  );
}

/** Reemplaza todas las líneas del carrito dentro de una transacción. */
export async function reemplazar(conexion, idCarrito, items) {
  await conexion.execute('DELETE FROM productoCarrito WHERE id_carrito = ?', [
    idCarrito,
  ]);

  for (const item of items) {
    await conexion.execute(
      `INSERT INTO productoCarrito
         (id_carrito, id_producto, id_presentacion, cantidad_productos,
          letras_fresas, mensaje_tarjeta, id_color_glaseado)
       VALUES (?, ?, ?, ?, ?, ?, ?)`,
      [
        idCarrito,
        item.id_producto,
        item.id_presentacion,
        item.cantidad_productos,
        item.letras_fresas ?? null,
        item.mensaje_tarjeta ?? null,
        item.id_color_glaseado,
      ]
    );
  }
}
