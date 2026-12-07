import { query } from '../config/db.js';

async function ejecutar(sql, params = [], conexion = null) {
  if (conexion) {
    const [filas] = await conexion.execute(sql, params);
    return filas;
  }
  return query(sql, params);
}

const SELECT_ELEGIBLES = `
  SELECT e.id_carrito, e.numero_recordatorio, e.correo,
         e.fecha_modificacion_carrito
    FROM (
      SELECT c.id AS id_carrito,
             c.fecha_ultima_modificacion AS fecha_modificacion,
             DATE_FORMAT(c.fecha_ultima_modificacion, '%Y-%m-%dT%H:%i:%sZ')
               AS fecha_modificacion_carrito,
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
                WHERE rp.id_usuario = c.id_usuario
                  AND rp.correo_destinatario = u.correo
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

export async function contarCorreosDelDia({
  desde,
  hasta,
  cortePendiente,
}) {
  const filas = await query(
    `SELECT COUNT(*) AS total
       FROM recordatorioCarrito
      WHERE fecha_envio >= ?
        AND fecha_envio < ?
        AND (
          estado = 'enviado'
          OR (estado = 'pendiente' AND fecha_envio >= ?)
        )`,
    [desde, hasta, cortePendiente]
  );

  return Number(filas[0]?.total ?? 0);
}

export async function obtenerContexto(conexion, idCarrito) {
  const filas = await ejecutar(
    `SELECT c.id AS id_carrito,
            c.id_usuario,
            DATE_FORMAT(c.fecha_ultima_modificacion, '%Y-%m-%dT%H:%i:%sZ')
              AS fecha_modificacion_carrito,
            u.nombres,
            u.apellidos,
            u.correo,
            u.estado AS usuario_estado,
            u.acepta_recordatorios,
            LOWER(r.nombre_rol) AS rol
       FROM carrito c
       JOIN usuario u ON u.id = c.id_usuario
       JOIN rol r ON r.id = u.id_rol
      WHERE c.id = ?
      FOR UPDATE`,
    [idCarrito],
    conexion
  );

  return filas[0] ?? null;
}

export async function listarProductosActivos(conexion, idCarrito) {
  return ejecutar(
    `SELECT pc.id,
            pc.id_producto,
            pc.id_presentacion,
            pc.cantidad_productos,
            pc.letras_fresas,
            pc.mensaje_tarjeta,
            p.nombre AS producto,
            pres.cantidad_fresas,
            pres.precio AS presentacion_precio,
            (pres.precio * pc.cantidad_productos) AS subtotal,
            cg.nombre AS color_nombre,
            cg.codigo_hex AS color_hex
       FROM productoCarrito pc
       JOIN producto p ON p.id = pc.id_producto
       JOIN presentacion pres ON pres.id = pc.id_presentacion
       JOIN categoria cat ON cat.id = p.id_categoria
       LEFT JOIN colorGlaseado cg ON cg.id = pc.id_color_glaseado
      WHERE pc.id_carrito = ?
        AND p.estado = 1
        AND pres.estado = 1
        AND cat.estado = 1
      ORDER BY pc.id ASC`,
    [idCarrito],
    conexion
  );
}

export async function existePedidoPosterior(
  conexion,
  idUsuario,
  fechaModificacion
) {
  const filas = await ejecutar(
    `SELECT 1 AS existe
       FROM pedido pe
      WHERE pe.id_usuario = ?
        AND pe.fecha > DATE_ADD(
              ?,
              INTERVAL TIMESTAMPDIFF(SECOND, UTC_TIMESTAMP(), NOW()) SECOND
            )
      LIMIT 1`,
    [idUsuario, fechaModificacion],
    conexion
  );

  return filas.length > 0;
}

export async function existeEnvioReciente(conexion, idCarrito, corte) {
  const filas = await ejecutar(
    `SELECT 1 AS existe
       FROM recordatorioCarrito
      WHERE id_carrito = ?
        AND estado = 'enviado'
        AND fecha_envio >= ?
      LIMIT 1`,
    [idCarrito, corte],
    conexion
  );

  return filas.length > 0;
}

export async function existeRechazoPermanente(
  conexion,
  idUsuario,
  correo,
  motivo
) {
  const filas = await ejecutar(
    `SELECT 1 AS existe
       FROM recordatorioCarrito
      WHERE id_usuario = ?
        AND correo_destinatario = ?
        AND estado = 'fallido'
        AND motivo = ?
      LIMIT 1`,
    [idUsuario, correo, motivo],
    conexion
  );

  return filas.length > 0;
}

export async function buscarRecordatorio(
  conexion,
  idCarrito,
  numero,
  fechaModificacion
) {
  const filas = await ejecutar(
    `SELECT id, id_carrito, id_usuario, numero_recordatorio, intentos,
            fecha_modificacion_carrito, estado, motivo, fecha_envio,
            correo_destinatario
       FROM recordatorioCarrito
      WHERE id_carrito = ?
        AND numero_recordatorio = ?
        AND fecha_modificacion_carrito = ?
      FOR UPDATE`,
    [idCarrito, numero, fechaModificacion],
    conexion
  );

  return filas[0] ?? null;
}

export async function omitirUmbralesAnteriores(
  conexion,
  {
    idCarrito,
    idUsuario,
    numeroActual,
    fechaModificacion,
    correo,
    motivo,
  }
) {
  await ejecutar(
    `UPDATE recordatorioCarrito
        SET estado = 'omitido',
            motivo = ?,
            fecha_envio = UTC_TIMESTAMP()
      WHERE id_carrito = ?
        AND fecha_modificacion_carrito = ?
        AND numero_recordatorio < ?
        AND estado IN ('pendiente', 'fallido')`,
    [motivo, idCarrito, fechaModificacion, numeroActual],
    conexion
  );

  for (let numero = 1; numero < numeroActual; numero += 1) {
    await ejecutar(
      `INSERT INTO recordatorioCarrito
         (id_carrito, id_usuario, numero_recordatorio, intentos,
          fecha_modificacion_carrito, estado, motivo, fecha_envio,
          correo_destinatario)
       VALUES (?, ?, ?, 0, ?, 'omitido', ?, UTC_TIMESTAMP(), ?)
       ON DUPLICATE KEY UPDATE id = id`,
      [
        idCarrito,
        idUsuario,
        numero,
        fechaModificacion,
        motivo,
        correo,
      ],
      conexion
    );
  }
}

export async function registrarOmitido(
  conexion,
  {
    idCarrito,
    idUsuario,
    numero,
    fechaModificacion,
    motivo,
    correo,
  }
) {
  await ejecutar(
    `UPDATE recordatorioCarrito
        SET estado = 'omitido',
            motivo = ?,
            fecha_envio = UTC_TIMESTAMP()
      WHERE id_carrito = ?
        AND numero_recordatorio = ?
        AND fecha_modificacion_carrito = ?
        AND estado IN ('pendiente', 'fallido')`,
    [motivo, idCarrito, numero, fechaModificacion],
    conexion
  );

  await ejecutar(
    `INSERT INTO recordatorioCarrito
       (id_carrito, id_usuario, numero_recordatorio, intentos,
        fecha_modificacion_carrito, estado, motivo, fecha_envio,
        correo_destinatario)
     VALUES (?, ?, ?, 0, ?, 'omitido', ?, UTC_TIMESTAMP(), ?)
     ON DUPLICATE KEY UPDATE id = id`,
    [
      idCarrito,
      idUsuario,
      numero,
      fechaModificacion,
      motivo,
      correo,
    ],
    conexion
  );
}

export async function crearPendiente(
  conexion,
  { idCarrito, idUsuario, numero, fechaModificacion, correo }
) {
  const resultado = await ejecutar(
    `INSERT INTO recordatorioCarrito
       (id_carrito, id_usuario, numero_recordatorio, intentos,
        fecha_modificacion_carrito, estado, motivo, fecha_envio,
        correo_destinatario)
     VALUES (?, ?, ?, 1, ?, 'pendiente', NULL, UTC_TIMESTAMP(), ?)`,
    [idCarrito, idUsuario, numero, fechaModificacion, correo],
    conexion
  );

  return resultado.insertId;
}

export async function actualizarParaReintento(
  conexion,
  { id, intentos, idUsuario, correo }
) {
  await ejecutar(
    `UPDATE recordatorioCarrito
        SET estado = 'pendiente',
            motivo = NULL,
            intentos = ?,
            fecha_envio = UTC_TIMESTAMP(),
            id_usuario = ?,
            correo_destinatario = ?
      WHERE id = ?`,
    [intentos, idUsuario, correo, id],
    conexion
  );
}

export async function marcarFinal(conexion, id, { estado, motivo = null }) {
  await ejecutar(
    `UPDATE recordatorioCarrito
        SET estado = ?,
            motivo = ?,
            fecha_envio = UTC_TIMESTAMP()
      WHERE id = ?`,
    [estado, motivo, id],
    conexion
  );
}

export async function restaurarRegistro(
  conexion,
  id,
  { estado, intentos, motivo, fechaEnvio }
) {
  await ejecutar(
    `UPDATE recordatorioCarrito
        SET estado = ?,
            intentos = ?,
            motivo = ?,
            fecha_envio = ?
      WHERE id = ?`,
    [estado, intentos, motivo, fechaEnvio, id],
    conexion
  );
}

export async function eliminarPorId(conexion, id) {
  await ejecutar('DELETE FROM recordatorioCarrito WHERE id = ?', [id], conexion);
}

export default {
  listarElegibles,
  contarCorreosDelDia,
  obtenerContexto,
  listarProductosActivos,
  existePedidoPosterior,
  existeEnvioReciente,
  existeRechazoPermanente,
  buscarRecordatorio,
  omitirUmbralesAnteriores,
  registrarOmitido,
  crearPendiente,
  actualizarParaReintento,
  marcarFinal,
  restaurarRegistro,
  eliminarPorId,
};
