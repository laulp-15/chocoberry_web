import * as recordatorioBajaService from '../services/recordatorioBaja.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const validarBaja = asyncHandler(async (req, res) => {
  const data = await recordatorioBajaService.validarEnlaceBaja(
    req.validado.query.token
  );
  return sendSuccess(res, data, 'Enlace de baja válido.');
});

export const confirmarBaja = asyncHandler(async (req, res) => {
  const data = await recordatorioBajaService.confirmarBajaRecordatorios(
    req.validado.body.token
  );
  return sendSuccess(res, data, 'Ya no recibirás recordatorios de tu carrito.');
});

export default {
  validarBaja,
  confirmarBaja,
};
