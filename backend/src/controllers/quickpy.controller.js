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

export default {
  listarCarritosElegibles,
};
