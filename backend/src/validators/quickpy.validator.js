import { z } from 'zod';
import {
  DIAS_RETENCION_CARRITO,
  MAX_DIAS_RETENCION_CARRITO,
  UMBRALES_POR_DEFECTO,
} from '../config/quickpy.js';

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

const umbralesSchema = z.object({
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
});

const umbralesCrecientes = (datos) =>
  datos.recordatorio1Horas < datos.recordatorio2Horas &&
  datos.recordatorio2Horas < datos.recordatorio3Horas;

const opcionesUmbralesCrecientes = {
  message:
    'Los umbrales deben ser crecientes: recordatorio1Horas < recordatorio2Horas < recordatorio3Horas.',
  path: ['recordatorio2Horas'],
};

export const carritosElegiblesQuerySchema = umbralesSchema.refine(
  umbralesCrecientes,
  opcionesUmbralesCrecientes
);

const fechaModificacionField = z
  .string({
    required_error: 'fecha_modificacion_carrito es obligatoria.',
    invalid_type_error: 'fecha_modificacion_carrito debe ser una fecha válida.',
  })
  .trim()
  .min(1, 'fecha_modificacion_carrito es obligatoria.')
  .refine(
    (valor) =>
      /(Z|[+-]\d{2}:\d{2})$/.test(valor) &&
      !Number.isNaN(Date.parse(valor)),
    'fecha_modificacion_carrito debe ser una fecha ISO 8601 con zona horaria.'
  )
  .transform((valor) => new Date(valor).toISOString());

export const solicitudRecordatorioSchema = z
  .object({
    id_carrito: z.coerce
      .number({
        required_error: 'id_carrito es obligatorio.',
        invalid_type_error: 'id_carrito debe ser un entero positivo.',
      })
      .int('id_carrito debe ser un entero positivo.')
      .positive('id_carrito debe ser mayor que cero.'),
    numero_recordatorio: z.coerce
      .number({
        required_error: 'numero_recordatorio es obligatorio.',
        invalid_type_error:
          'numero_recordatorio debe ser un entero entre 1 y 3.',
      })
      .int('numero_recordatorio debe ser un entero entre 1 y 3.')
      .min(1, 'numero_recordatorio debe estar entre 1 y 3.')
      .max(3, 'numero_recordatorio debe estar entre 1 y 3.'),
    fecha_modificacion_carrito: fechaModificacionField,
    ...umbralesSchema.shape,
  })
  .refine(umbralesCrecientes, opcionesUmbralesCrecientes);

const cuerpoOpcional = (valor) =>
  valor === undefined || valor === null ? {} : valor;

const diasRetencionField = z.preprocess(
  vacioAUndefined,
  z.coerce
    .number({
      invalid_type_error:
        'dias_retencion debe ser un entero entre 1 y 365.',
    })
    .int('dias_retencion debe ser un entero entre 1 y 365.')
    .min(1, 'dias_retencion debe ser un entero entre 1 y 365.')
    .max(
      MAX_DIAS_RETENCION_CARRITO,
      'dias_retencion debe ser un entero entre 1 y 365.'
    )
    .default(DIAS_RETENCION_CARRITO)
);

export const limpiezaCarritosSchema = z.preprocess(
  cuerpoOpcional,
  z.object({
    dias_retencion: diasRetencionField,
  })
);

export default {
  carritosElegiblesQuerySchema,
  solicitudRecordatorioSchema,
  limpiezaCarritosSchema,
};
