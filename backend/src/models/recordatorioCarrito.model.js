import { query } from '../config/db.js';

const SELECT_ELEGIBLES = `
  SELECT e.id_carrito, e.numero_recordatorio, e.correo
    FROM (
      SELECT c.id AS id_carrito,
             c.fecha_ultima_modificacion AS fecha_modificacion,
             u.correo,
             CASE
               WHEN c.fecha_ultima_modificacion <= ? THEN 3
               WHEN c.fecha_ultima_modificacion <= ? THEN 2
               WHEN c.fecha_ultima_modificacion <= ? THEN 1
               ELSE NULL
             END AS numero_recordatorio
        FROM carrito c
        JOIN usuario u ON u.id = c.id_usuario
        JOIN rol ro ON ro.id = u.id_rol
       WHERE u.estado = 1
         AND LOWER(ro.nombre_rol) = 'cliente'
         AND u.acepta_recordatorios = 1
         AND u.correo IS NOT NULL
         AND u.correo <> ''
         AND EXISTS (
               SELECT 1
                 FROM productoCarrito pc
                 JOIN producto p ON p.id = pc.id_producto
                 JOIN presentacion pr ON pr.id = pc.id_presentacion
                 JOIN categoria cat ON cat.id = p.id_categoria
                WHERE pc.id_carrito = c.id
                  AND p.estado = 1
                  AND pr.estado = 1
                  AND cat.estado = 1
             )
         AND NOT EXISTS (
               SELECT 1
                 FROM pedido pe
                WHERE pe.id_usuario = c.id_usuario
                  AND pe.fecha > DATE_ADD(
                        c.fecha_ultima_modificacion,
                        INTERVAL TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), NOW()) SECOND
                      )
             )
         AND NOT EXISTS (
               SELECT 1
                 FROM recordatorioCarrito r24
                WHERE r24.id_carrito = c.id
                  AND r24.estado = 'enviado'
                  AND r24.fecha_envio >= ?
             )
         AND NOT EXISTS (
               SELECT 1
                 FROM recordatorioCarrito rp
                WHERE rp.id_carrito = c.id
                  AND rp.estado = 'fallido'
                  AND rp.motivo = ?
             )
    ) e
    LEFT JOIN recordatorioCarrito r
      ON r.id_carrito = e.id_carrito
     AND r.fecha_modificacion_carrito = e.fecha_modificacion
     AND r.numero_recordatorio = e.numero_recordatorio
   WHERE e.numero_recordatorio IS NOT NULL
     AND (
       r.id IS NULL
       OR (r.estado = 'fallido' AND r.intentos < ?)
       OR (
         r.estado = 'pendiente'
         AND r.fecha_envio IS NOT NULL
         AND r.fecha_envio <= ?
       )
     )
   ORDER BY e.id_carrito ASC`;

export async function listarElegibles({
  corteRecordatorio3,
  corteRecordatorio2,
  corteRecordatorio1,
  corte24Horas,
  cortePendiente,
  motivoRechazoPermanente,
  maxIntentos,
}) {
  return query(SELECT_ELEGIBLES, [
    corteRecordatorio3,
    corteRecordatorio2,
    corteRecordatorio1,
    corte24Horas,
    motivoRechazoPermanente,
    maxIntentos,
    cortePendiente,
  ]);
}

export default {
  listarElegibles,
};
