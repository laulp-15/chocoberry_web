import { BadRequestError } from '../errors/index.js';
import * as usuarioModel from '../models/usuario.model.js';
import { verificarTokenBaja } from './quickpyBajaToken.service.js';

const MENSAJE_ENLACE_INVALIDO = 'El enlace de baja no es válido.';

async function obtenerUsuarioDelToken(token) {
  const datos = verificarTokenBaja(token);
  if (!datos) throw new BadRequestError(MENSAJE_ENLACE_INVALIDO);

  const usuario = await usuarioModel.buscarPorId(datos.idUsuario);
  if (!usuario) throw new BadRequestError(MENSAJE_ENLACE_INVALIDO);

  return usuario;
}

export async function validarEnlaceBaja(token) {
  await obtenerUsuarioDelToken(token);
  return { valido: true };
}

export async function confirmarBajaRecordatorios(token) {
  const usuario = await obtenerUsuarioDelToken(token);

  if (usuario.acepta_recordatorios) {
    await usuarioModel.actualizarPreferenciaRecordatorios(usuario.id, false);
  }

  return { bajaConfirmada: true };
}

export default {
  validarEnlaceBaja,
  confirmarBajaRecordatorios,
};
