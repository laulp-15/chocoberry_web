// src/routes/carrito.routes.js
// Carrito persistente del usuario autenticado. Cada usuario solo accede a su
// propio carrito. La elegibilidad de QuickPy Cart filtra por rol en T07.
import { Router } from 'express';
import * as carritoController from '../controllers/carrito.controller.js';
import { verifyToken } from '../middlewares/auth.js';
import { validar } from '../middlewares/validate.js';
import { guardarCarritoSchema } from '../validators/carrito.validator.js';

const router = Router();

router.use(verifyToken);

router.get('/', carritoController.obtener);

router.put('/', validar(guardarCarritoSchema), carritoController.guardar);

export default router;
