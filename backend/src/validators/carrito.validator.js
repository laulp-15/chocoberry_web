// src/validators/carrito.validator.js
// Esquemas de validación del carrito. Los precios NUNCA llegan del cliente:
// se calculan con la presentación vigente al consultar el carrito.
import { z } from 'zod';

const vacioAUndefined = (valor) => (valor === '' || valor === null ? undefined : valor);

const enteroPositivo = (mensaje) =>
  z.coerce
    .number({ required_error: mensaje, invalid_type_error: mensaje })
    .int(mensaje)
    .positive(mensaje);

const mensajeField = (maximo, etiqueta) =>
  z.preprocess(
    vacioAUndefined,
    z
      .string()
      .trim()
      .max(maximo, `${etiqueta} no puede superar los ${maximo} caracteres.`)
      .optional()
  );

/** Cuenta caracteres visibles ignorando los espacios en blanco. */
const contarCaracteresSinEspacios = (texto) =>
  Array.from(String(texto ?? '').replace(/\s/g, '')).length;

const mensajeTarjetaField = z.preprocess(
  vacioAUndefined,
  z
    .string()
    .trim()
    .refine(
      (valor) => contarCaracteresSinEspacios(valor) <= 255,
      'El mensaje de la tarjeta no puede superar los 255 caracteres sin contar espacios.'
    )
    .optional()
);

const itemCarritoSchema = z.object({
  idProducto: enteroPositivo('El producto es obligatorio.'),
  idPresentacion: enteroPositivo('La presentación es obligatoria.'),
  cantidadProductos: z.coerce
    .number({
      required_error: 'La cantidad de productos es obligatoria.',
      invalid_type_error: 'La cantidad de productos debe ser un número.',
    })
    .int('La cantidad de productos debe ser un número entero.')
    .positive('La cantidad de productos debe ser mayor que cero.')
    .max(100, 'La cantidad de productos es demasiado alta.'),
  letrasFresas: mensajeField(255, 'Las letras para las fresas'),
  mensajeTarjeta: mensajeTarjetaField,
  idColorGlaseado: enteroPositivo('El color del glaseado es obligatorio.'),
});

export const guardarCarritoSchema = z.object({
  items: z
    .array(itemCarritoSchema, {
      required_error: 'El carrito debe enviar una lista de productos.',
      invalid_type_error: 'El formato de los productos del carrito no es válido.',
    })
    .max(50, 'El carrito no puede tener más de 50 líneas.'),
});
