import { Router } from 'express';
import * as recordatorioController from '../controllers/recordatorio.controller.js';
import { validar } from '../middlewares/validate.js';
import {
  tokenBajaBodySchema,
  tokenBajaQuerySchema,
} from '../validators/recordatorio.validator.js';

const router = Router();

router.get(
  '/baja',
  validar(tokenBajaQuerySchema, 'query'),
  recordatorioController.validarBaja
);

router.post(
  '/baja',
  validar(tokenBajaBodySchema),
  recordatorioController.confirmarBaja
);

export default router;
