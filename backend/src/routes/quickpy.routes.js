import { Router } from 'express';
import * as quickpyController from '../controllers/quickpy.controller.js';
import { verifyQuickpyKey } from '../middlewares/serviceKey.js';
import { validar } from '../middlewares/validate.js';
import {
  carritosElegiblesQuerySchema,
  limpiezaCarritosSchema,
  solicitudRecordatorioSchema,
} from '../validators/quickpy.validator.js';

const router = Router();

router.use(verifyQuickpyKey);

router.get(
  '/carritos-elegibles',
  validar(carritosElegiblesQuerySchema, 'query'),
  quickpyController.listarCarritosElegibles
);

router.post(
  '/recordatorios',
  validar(solicitudRecordatorioSchema),
  quickpyController.solicitarRecordatorio
);

router.post(
  '/carritos/limpiar',
  validar(limpiezaCarritosSchema),
  quickpyController.limpiarCarritos
);

export default router;
