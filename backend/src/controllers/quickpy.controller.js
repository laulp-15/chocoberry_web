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

export const limpiarCarritos = asyncHandler(async (req, res) => {
  const resultado = await quickpyService.limpiarCarritosInactivos(
    req.validado.body
  );

  return sendSuccess(
    res,
    resultado,
    'Carritos inactivos eliminados exitosamente.'
  );
});

export default {
  listarCarritosElegibles,
  solicitarRecordatorio,
  limpiarCarritos,
};
