// src/services/quickpyBajaToken.service.js
// Firma y verifica los enlaces de baja de QuickPy Cart. El token no lleva
// datos personales: solo el identificador del cliente y el propósito.
import crypto from 'node:crypto';
import env from '../config/env.js';
import {
  PROPOSITO_TOKEN_BAJA,
  RUTA_BAJA_RECORDATORIOS,
} from '../config/quickpy.js';

const VERSION_TOKEN = 1;
const CONTEXTO_FIRMA = 'quickpy-baja';

function secreto() {
  if (!env.quickpyUnsubscribeSecret) {
    throw new Error(
      'QUICKPY_UNSUBSCRIBE_SECRET no está configurado; no se puede firmar el enlace de baja.'
    );
  }
  return env.quickpyUnsubscribeSecret;
}

function firmar(payloadBase64) {
  return crypto
    .createHmac('sha256', secreto())
    .update(`${CONTEXTO_FIRMA}:${VERSION_TOKEN}.${payloadBase64}`)
    .digest('base64url');
}

export function crearTokenBaja({ idUsuario }) {
  const id = Number(idUsuario);

  if (!Number.isInteger(id) || id <= 0) {
    throw new Error('El id del usuario no es válido para el enlace de baja.');
  }

  const payload = {
    v: VERSION_TOKEN,
    idUsuario: id,
    proposito: PROPOSITO_TOKEN_BAJA,
    iat: Date.now(),
  };
  const payloadBase64 = Buffer.from(JSON.stringify(payload), 'utf8').toString(
    'base64url'
  );

  return `${VERSION_TOKEN}.${payloadBase64}.${firmar(payloadBase64)}`;
}

/**
 * Devuelve el cliente del token si la firma y el propósito son válidos.
 * La T17 usará este resultado para aplicar la baja.
 */
export function verificarTokenBaja(token) {
  try {
    const partes = String(token ?? '').split('.');
    if (partes.length !== 3) return null;

    const [versionTexto, payloadBase64, firmaRecibida] = partes;
    if (Number(versionTexto) !== VERSION_TOKEN) return null;

    const firmaEsperada = firmar(payloadBase64);
    const recibida = Buffer.from(firmaRecibida, 'base64url');
    const esperada = Buffer.from(firmaEsperada, 'base64url');

    if (
      recibida.length !== esperada.length ||
      !crypto.timingSafeEqual(recibida, esperada)
    ) {
      return null;
    }

    const payload = JSON.parse(
      Buffer.from(payloadBase64, 'base64url').toString('utf8')
    );
    const idUsuario = Number(payload?.idUsuario);

    if (
      payload?.v !== VERSION_TOKEN ||
      payload?.proposito !== PROPOSITO_TOKEN_BAJA ||
      !Number.isInteger(idUsuario) ||
      idUsuario <= 0
    ) {
      return null;
    }

    return {
      idUsuario,
      proposito: payload.proposito,
    };
  } catch {
    return null;
  }
}

export function enlaceBajaRecordatorios(token) {
  const base = String(env.frontendUrl ?? '').replace(/\/+$/, '');
  return `${base}${RUTA_BAJA_RECORDATORIOS}?token=${encodeURIComponent(token)}`;
}

export default {
  crearTokenBaja,
  verificarTokenBaja,
  enlaceBajaRecordatorios,
};
