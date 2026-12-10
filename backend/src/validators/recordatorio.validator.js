import { z } from 'zod';

const tokenBajaField = z
  .string({
    required_error: 'El token de baja es obligatorio.',
    invalid_type_error: 'El token de baja no es válido.',
  })
  .trim()
  .min(1, 'El token de baja es obligatorio.')
  .max(512, 'El token de baja no es válido.');

export const tokenBajaQuerySchema = z.object({
  token: tokenBajaField,
});

export const tokenBajaBodySchema = z.object({
  token: tokenBajaField,
});

export default {
  tokenBajaQuerySchema,
  tokenBajaBodySchema,
};
