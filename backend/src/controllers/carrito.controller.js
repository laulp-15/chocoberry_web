// src/controllers/carrito.controller.js
// Manejo de request/response del carrito del usuario autenticado.
import * as carritoService from '../services/carrito.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { sendSuccess } from '../utils/response.js';

export const obtener = asyncHandler(async (req, res) => {
  const carrito = await carritoService.obtener(req.usuario.id);
  return sendSuccess(res, carrito, 'Carrito obtenido exitosamente.');
});

export const guardar = asyncHandler(async (req, res) => {
  const carrito = await carritoService.guardar(
    req.usuario.id,
    req.validado.body.items
  );
  return sendSuccess(res, carrito, 'Carrito guardado exitosamente.');
});
