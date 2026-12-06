import { z } from 'zod';
import { UMBRALES_POR_DEFECTO } from '../config/quickpy.js';

const vacioAUndefined = (valor) =>
  valor === '' || valor === null ? undefined : valor;

const horasField = (nombre, defecto) =>
  z.preprocess(
    vacioAUndefined,
    z.coerce
      .number({
        required_error: `${nombre} es obligatorio.`,
        invalid_type_error: `${nombre} debe ser un número entero positivo.`,
      })
      .int(`${nombre} debe ser un número entero positivo.`)
      .positive(`${nombre} debe ser mayor que cero.`)
      .default(defecto)
  );

export const carritosElegiblesQuerySchema = z
  .object({
    recordatorio1Horas: horasField(
      'recordatorio1Horas',
      UMBRALES_POR_DEFECTO.recordatorio1Horas
    ),
    recordatorio2Horas: horasField(
      'recordatorio2Horas',
      UMBRALES_POR_DEFECTO.recordatorio2Horas
    ),
    recordatorio3Horas: horasField(
      'recordatorio3Horas',
      UMBRALES_POR_DEFECTO.recordatorio3Horas
    ),
  })
  .refine(
    (datos) =>
      datos.recordatorio1Horas < datos.recordatorio2Horas &&
      datos.recordatorio2Horas < datos.recordatorio3Horas,
    {
      message:
        'Los umbrales deben ser crecientes: recordatorio1Horas < recordatorio2Horas < recordatorio3Horas.',
      path: ['recordatorio2Horas'],
    }
  );

export default carritosElegiblesQuerySchema;
