import AppError from '../errors/AppError.js';

export function estaDisponible() {
  return false;
}

export async function enviarRecordatorioCarrito() {
  throw new AppError(
    'El envío de recordatorios no está configurado.',
    503,
    'QUICKPY_EMAIL_NOT_CONFIGURED'
  );
}

export default {
  estaDisponible,
  enviarRecordatorioCarrito,
};
