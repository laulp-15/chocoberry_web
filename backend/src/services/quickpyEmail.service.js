// src/services/quickpyEmail.service.js
// Adaptador de correo de QuickPy Cart. Arma el recordatorio, respeta el límite
// diario y traduce el resultado de Brevo al contrato que espera T08.
import env from '../config/env.js';
import {
  LIMITE_DIARIO_CORREOS,
  MOTIVO_ERROR_TEMPORAL,
  MOTIVO_LIMITE_DIARIO,
  MOTIVO_RECHAZO_PERMANENTE,
  PENDIENTE_MINUTOS,
} from '../config/quickpy.js';
import * as recordatorioCarritoModel from '../models/recordatorioCarrito.model.js';
import {
  construirCorreoRecordatorioCarrito,
  enviarCorreo,
} from './emailService.js';
import {
  crearTokenBaja,
  enlaceBajaRecordatorios,
} from './quickpyBajaToken.service.js';

const MINUTO_MS = 60 * 1000;
const HORA_MS = 60 * MINUTO_MS;
const OFFSET_BOGOTA_MS = 5 * HORA_MS;

function fechaSql(ms) {
  return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

/**
 * El día de Bogotá va de las 05:00 UTC a las 05:00 UTC del día siguiente.
 * Colombia no tiene horario de verano.
 */
export function rangoDiaBogota(ahora = Date.now()) {
  const desplazado = new Date(ahora - OFFSET_BOGOTA_MS);
  const inicioMs = Date.UTC(
    desplazado.getUTCFullYear(),
    desplazado.getUTCMonth(),
    desplazado.getUTCDate(),
    5,
    0,
    0,
    0
  );

  return {
    desde: fechaSql(inicioMs),
    hasta: fechaSql(inicioMs + 24 * HORA_MS),
  };
}

function remitenteConfigurado() {
  return Boolean(String(env.mail.from ?? '').trim());
}

export function estaDisponible() {
  if (!env.quickpyUnsubscribeSecret || !remitenteConfigurado()) {
    return false;
  }

  if (env.mail.provider === 'brevo-api') {
    return Boolean(env.mail.brevoApiKey);
  }

  if (env.mail.provider === 'smtp') {
    return Boolean(env.mail.host && env.mail.user && env.mail.pass);
  }

  return false;
}

function resultadoTemporal() {
  return {
    ok: false,
    permanente: false,
    limite_alcanzado: false,
    motivo: MOTIVO_ERROR_TEMPORAL,
  };
}

export async function enviarRecordatorioCarrito(datosEnvio) {
  const rango = rangoDiaBogota();
  const cortePendiente = fechaSql(
    Date.now() - PENDIENTE_MINUTOS * MINUTO_MS
  );
  const correosDelDia = await recordatorioCarritoModel.contarCorreosDelDia({
    ...rango,
    cortePendiente,
  });

  // eslint-disable-next-line no-console
  console.info(
    `[quickpy] Correos del día: ${correosDelDia}/${LIMITE_DIARIO_CORREOS}`
  );

  // El pendiente actual ya está contado. Si el total supera 200, el envío 201
  // se detiene; el envío 200 sí se permite.
  if (correosDelDia > LIMITE_DIARIO_CORREOS) {
    return {
      ok: false,
      permanente: false,
      limite_alcanzado: true,
      motivo: MOTIVO_LIMITE_DIARIO,
    };
  }

  const tokenBaja = crearTokenBaja({
    idUsuario: datosEnvio?.idUsuario,
  });
  const correo = construirCorreoRecordatorioCarrito({
    datosEnvio,
    enlaceBaja: enlaceBajaRecordatorios(tokenBaja),
  });

  if (!correo) {
    return resultadoTemporal();
  }

  const respuesta = await enviarCorreo({
    to: datosEnvio.correo || datosEnvio.cliente?.correo,
    subject: correo.subject,
    html: correo.html,
    text: correo.text,
  });

  if (respuesta?.ok) {
    return {
      ok: true,
      permanente: false,
      limite_alcanzado: false,
      motivo: null,
    };
  }

  return {
    ok: false,
    permanente: Boolean(respuesta?.permanente),
    limite_alcanzado: false,
    motivo: respuesta?.permanente
      ? MOTIVO_RECHAZO_PERMANENTE
      : MOTIVO_ERROR_TEMPORAL,
  };
}

export default {
  estaDisponible,
  enviarRecordatorioCarrito,
  rangoDiaBogota,
};
