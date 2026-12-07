import { query } from '../src/config/db.js';
import { contarCorreosDelDia } from '../src/models/recordatorioCarrito.model.js';

const correoPrueba = `modelo.quickpy.${Date.now()}@example.com`;
const fechaModificacion = '2099-01-01 00:00:00';

async function insertarRecordatorio({ estado, fechaEnvio, motivo = null }) {
  await query(
    `INSERT INTO recordatorioCarrito
       (id_carrito, id_usuario, numero_recordatorio, intentos,
        fecha_modificacion_carrito, estado, motivo, fecha_envio,
        correo_destinatario)
     VALUES (NULL, NULL, 1, 1, ?, ?, ?, ?, ?)`,
    [fechaModificacion, estado, motivo, fechaEnvio, correoPrueba]
  );
}

beforeAll(async () => {
  await query(
    "DELETE FROM recordatorioCarrito WHERE correo_destinatario LIKE 'modelo.quickpy.%@example.com'"
  );

  await insertarRecordatorio({
    estado: 'enviado',
    fechaEnvio: '2099-01-01 05:00:00',
  });
  await insertarRecordatorio({
    estado: 'enviado',
    fechaEnvio: '2099-01-01 10:00:00',
  });
  await insertarRecordatorio({
    estado: 'pendiente',
    fechaEnvio: '2099-01-01 11:50:00',
  });
  await insertarRecordatorio({
    estado: 'pendiente',
    fechaEnvio: '2099-01-01 10:30:00',
  });
  await insertarRecordatorio({
    estado: 'fallido',
    fechaEnvio: '2099-01-01 10:15:00',
  });
  await insertarRecordatorio({
    estado: 'omitido',
    fechaEnvio: '2099-01-01 10:20:00',
  });
  await insertarRecordatorio({
    estado: 'enviado',
    fechaEnvio: '2099-01-02 05:00:00',
  });
});

afterEach(async () => {
  await query(
    'DELETE FROM recordatorioCarrito WHERE correo_destinatario = ?',
    [correoPrueba]
  );
});

describe('Conteo diario en recordatorioCarrito', () => {
  it('cuenta enviados y pendientes recientes dentro del día de Bogotá', async () => {
    const total = await contarCorreosDelDia({
      desde: '2099-01-01 05:00:00',
      hasta: '2099-01-02 05:00:00',
      cortePendiente: '2099-01-01 11:30:00',
    });

    // Enviados: 05:00 y 10:00. Pendiente reciente: 11:50.
    // No cuentan el pendiente viejo, fallido, omitido ni el envío del día siguiente.
    expect(total).toBe(3);
  });
});
