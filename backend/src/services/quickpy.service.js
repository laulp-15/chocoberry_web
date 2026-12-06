import {
  MAX_INTENTOS,
  MOTIVO_RECHAZO_PERMANENTE,
  PENDIENTE_MINUTOS,
  VENTANA_RECORDATORIOS_HORAS,
} from '../config/quickpy.js';
import * as recordatorioCarritoModel from '../models/recordatorioCarrito.model.js';
import { correoField } from '../validators/common.validator.js';

const MINUTO_MS = 60 * 1000;
const HORA_MS = 60 * MINUTO_MS;

function fechaSql(ms) {
  return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

export async function obtenerCarritosElegibles({
  recordatorio1Horas,
  recordatorio2Horas,
  recordatorio3Horas,
}) {
  const ahora = Date.now();

  const filas = await recordatorioCarritoModel.listarElegibles({
    corteRecordatorio3: fechaSql(ahora - recordatorio3Horas * HORA_MS),
    corteRecordatorio2: fechaSql(ahora - recordatorio2Horas * HORA_MS),
    corteRecordatorio1: fechaSql(ahora - recordatorio1Horas * HORA_MS),
    corte24Horas: fechaSql(
      ahora - VENTANA_RECORDATORIOS_HORAS * HORA_MS
    ),
    cortePendiente: fechaSql(ahora - PENDIENTE_MINUTOS * MINUTO_MS),
    motivoRechazoPermanente: MOTIVO_RECHAZO_PERMANENTE,
    maxIntentos: MAX_INTENTOS,
  });

  return filas
    .filter((fila) => correoField.safeParse(fila.correo).success)
    .map((fila) => ({
      id_carrito: Number(fila.id_carrito),
      numero_recordatorio: Number(fila.numero_recordatorio),
    }));
}

export default {
  obtenerCarritosElegibles,
};
