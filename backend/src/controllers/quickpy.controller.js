import * as quickpyService from '../services/quickpy.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const listarCarritosElegibles = asyncHandler(async (req, res) => {
  const carritos = await quickpyService.obtenerCarritosElegibles(
    req.validado.query
  );

  return sendSuccess(
    res,
    carritos,
    'Carritos elegibles obtenidos exitosamente.'
  );
});

export const solicitarRecordatorio = asyncHandler(async (req, res) => {
  const resultado = await quickpyService.solicitarRecordatorio(
    req.validado.body
  );

  return sendSuccess(
    res,
    resultado,
    'Solicitud de recordatorio procesada exitosamente.'
  );
});

export default {
  listarCarritosElegibles,
  solicitarRecordatorio,
};
