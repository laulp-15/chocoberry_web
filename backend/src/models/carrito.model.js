// src/models/carrito.model.js
// Acceso a la cabecera del carrito persistente (uno por usuario).
import { query } from '../config/db.js';

/** Ejecuta con la conexión de una transacción cuando se recibe. */
async function ejecutar(sql, params = [], conexion = null) {
  if (conexion) {
    const [filas] = await conexion.execute(sql, params);
    return filas;
  }
  return query(sql, params);
}

const SELECT_BASE = `SELECT id, id_usuario,
                            DATE_FORMAT(fecha_ultima_modificacion, '%Y-%m-%dT%H:%i:%sZ')
                              AS fecha_ultima_modificacion
                       FROM carrito`;

export async function buscarPorUsuario(idUsuario, conexion = null) {
  const filas = await ejecutar(
    `${SELECT_BASE} WHERE id_usuario = ? LIMIT 1`,
    [idUsuario],
    conexion
  );
  return filas[0] ?? null;
}

/**
 * Garantiza el carrito del usuario y actualiza su fecha en UTC.
 * Devuelve el id del carrito existente o recién creado.
 */
export async function asegurarParaUsuario(idUsuario, conexion) {
  const [resultado] = await conexion.execute(
    `INSERT INTO carrito (id_usuario, fecha_ultima_modificacion)
     VALUES (?, UTC_TIMESTAMP())
     ON DUPLICATE KEY UPDATE id = LAST_INSERT_ID(id),
                             fecha_ultima_modificacion = UTC_TIMESTAMP()`,
    [idUsuario]
  );
  return resultado.insertId;
}

export async function eliminarInactivos(conexion, corte) {
  const [resultado] = await conexion.execute(
    'DELETE FROM carrito WHERE fecha_ultima_modificacion < ?',
    [corte]
  );
  return Number(resultado.affectedRows);
}

/**
 * Vacía los productos del carrito y actualiza su fecha. Conserva la cabecera
 * para no perder el vínculo con los recordatorios ya registrados.
 * Devuelve false si el usuario no tiene carrito.
 */
export async function vaciarPorUsuario(idUsuario, conexion) {
  const filas = await ejecutar(
    'SELECT id FROM carrito WHERE id_usuario = ? FOR UPDATE',
    [idUsuario],
    conexion
  );
  const carrito = filas[0];
  if (!carrito) return false;

  await ejecutar(
    'DELETE FROM productoCarrito WHERE id_carrito = ?',
    [carrito.id],
    conexion
  );
  await ejecutar(
    'UPDATE carrito SET fecha_ultima_modificacion = UTC_TIMESTAMP() WHERE id = ?',
    [carrito.id],
    conexion
  );
  return true;
}
