import {
  DIAS_RETENCION_CARRITO,
  MAX_INTENTOS,
  MOTIVO_CARRITO_MODIFICADO,
  MOTIVO_CLIENTE_NO_ELEGIBLE,
  MOTIVO_CORREO_INVALIDO,
  MOTIVO_ENVIO_EN_PROCESO,
  MOTIVO_ERROR_TEMPORAL,
  MOTIVO_LIMITE_24_HORAS,
  MOTIVO_LIMITE_DIARIO,
  MOTIVO_PEDIDO_POSTERIOR,
  MOTIVO_RECHAZO_PERMANENTE,
  MOTIVO_SIN_PRODUCTOS,
  MOTIVO_UMBRAL_NO_ALCANZADO,
  MOTIVO_UMBRAL_SUPERADO,
  MOTIVO_YA_ENVIADO,
  MOTIVO_YA_OMITIDO,
  PENDIENTE_MINUTOS,
  UMBRALES_POR_DEFECTO,
  VENTANA_RECORDATORIOS_HORAS,
} from '../config/quickpy.js';
import { withTransaction } from '../config/db.js';
import AppError from '../errors/AppError.js';
import * as carritoModel from '../models/carrito.model.js';
import * as recordatorioCarritoModel from '../models/recordatorioCarrito.model.js';
import { correoField } from '../validators/common.validator.js';
import * as quickpyEmailService from './quickpyEmail.service.js';

const MINUTO_MS = 60 * 1000;
const HORA_MS = 60 * MINUTO_MS;

function fechaSql(ms) {
  return new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
}

function normalizarFechaSql(valor) {
  return new Date(valor).toISOString().slice(0, 19).replace('T', ' ');
}

function normalizarFechaIso(valor) {
  return `${new Date(valor).toISOString().slice(0, 19)}Z`;
}

function fechaDbMs(valor) {
  if (!valor) return 0;

  if (valor instanceof Date) {
    return Date.UTC(
      valor.getFullYear(),
      valor.getMonth(),
      valor.getDate(),
      valor.getHours(),
      valor.getMinutes(),
      valor.getSeconds(),
      valor.getMilliseconds()
    );
  }

  const normalizado = String(valor).slice(0, 19).replace(' ', 'T');
  return Date.parse(`${normalizado}Z`);
}

function calcularNumeroRecordatorio(fechaModificacion, umbrales) {
  const transcurridasHoras =
    (Date.now() - Date.parse(fechaModificacion)) / HORA_MS;

  if (!Number.isFinite(transcurridasHoras)) return 0;
  if (transcurridasHoras >= umbrales.recordatorio3Horas) return 3;
  if (transcurridasHoras >= umbrales.recordatorio2Horas) return 2;
  if (transcurridasHoras >= umbrales.recordatorio1Horas) return 1;
  return 0;
}

async function transaccionConReintento(callback) {
  const maxIntentos = 3;

  for (let intento = 1; ; intento += 1) {
    try {
      return await withTransaction(callback);
    } catch (error) {
      const reintentable =
        error?.code === 'ER_LOCK_DEADLOCK' ||
        error?.code === 'ER_LOCK_WAIT_TIMEOUT';

      if (!reintentable || intento >= maxIntentos) throw error;
      await new Promise((resolver) => setTimeout(resolver, 10 * intento));
    }
  }
}

function resultado({
  idCarrito,
  numero,
  estado,
  motivo = null,
  limiteAlcanzado = false,
}) {
  return {
    id_carrito: Number(idCarrito),
    numero_recordatorio: Number(numero),
    estado,
    motivo,
    limite_alcanzado: Boolean(limiteAlcanzado),
  };
}

function omitido(idCarrito, numero, motivo) {
  return {
    tipo: 'omitido',
    resultado: resultado({
      idCarrito,
      numero,
      estado: 'omitido',
      motivo,
    }),
  };
}

function fallido(idCarrito, numero, motivo) {
  return {
    tipo: 'fallido',
    resultado: resultado({
      idCarrito,
      numero,
      estado: 'fallido',
      motivo,
    }),
  };
}

export async function obtenerCarritosElegibles({
  recordatorio1Horas = UMBRALES_POR_DEFECTO.recordatorio1Horas,
  recordatorio2Horas = UMBRALES_POR_DEFECTO.recordatorio2Horas,
  recordatorio3Horas = UMBRALES_POR_DEFECTO.recordatorio3Horas,
}) {
  const ahora = Date.now();

  const filas = await recordatorioCarritoModel.listarElegibles({
    corteRecordatorio3: fechaSql(ahora - recordatorio3Horas * HORA_MS),
    corteRecordatorio2: fechaSql(ahora - recordatorio2Horas * HORA_MS),
    corteRecordatorio1: fechaSql(ahora - recordatorio1Horas * HORA_MS),
    corte24Horas: fechaSql(
      ahora - VENTANA_RECORDATORIOS_HORAS * HORA_MS
    ),
    cortePendiente: fechaSql(ahora - PENDIENTE_MINUTOS * MINUTO_MS),
    motivoRechazoPermanente: MOTIVO_RECHAZO_PERMANENTE,
    maxIntentos: MAX_INTENTOS,
  });

  return filas
    .filter((fila) => correoField.safeParse(fila.correo).success)
    .map((fila) => ({
      id_carrito: Number(fila.id_carrito),
      numero_recordatorio: Number(fila.numero_recordatorio),
      fecha_modificacion_carrito: fila.fecha_modificacion_carrito,
    }));
}

export async function solicitarRecordatorio({
  id_carrito: idCarrito,
  numero_recordatorio: numeroSolicitado,
  fecha_modificacion_carrito: fechaModificacionIso,
  recordatorio1Horas = UMBRALES_POR_DEFECTO.recordatorio1Horas,
  recordatorio2Horas = UMBRALES_POR_DEFECTO.recordatorio2Horas,
  recordatorio3Horas = UMBRALES_POR_DEFECTO.recordatorio3Horas,
}) {
  if (!quickpyEmailService.estaDisponible()) {
    throw new AppError(
      'El envío de recordatorios no está configurado.',
      503,
      'QUICKPY_EMAIL_NOT_CONFIGURED'
    );
  }

  const umbrales = {
    recordatorio1Horas,
    recordatorio2Horas,
    recordatorio3Horas,
  };
  const ahora = Date.now();
  const fechaModificacionSql = normalizarFechaSql(fechaModificacionIso);
  const fechaModificacionNormalizada = normalizarFechaIso(
    fechaModificacionIso
  );
  const corte24Horas = fechaSql(
    ahora - VENTANA_RECORDATORIOS_HORAS * HORA_MS
  );

  const preparacion = await transaccionConReintento(async (conexion) => {
    const contexto = await recordatorioCarritoModel.obtenerContexto(
      conexion,
      idCarrito
    );

    if (!contexto) {
      return omitido(idCarrito, numeroSolicitado, MOTIVO_CLIENTE_NO_ELEGIBLE);
    }

    const correo = contexto.correo;

    if (contexto.fecha_modificacion_carrito !== fechaModificacionNormalizada) {
      await recordatorioCarritoModel.registrarOmitido(conexion, {
        idCarrito,
        idUsuario: contexto.id_usuario,
        numero: numeroSolicitado,
        fechaModificacion: fechaModificacionSql,
        motivo: MOTIVO_CARRITO_MODIFICADO,
        correo,
      });
      return omitido(idCarrito, numeroSolicitado, MOTIVO_CARRITO_MODIFICADO);
    }

    if (!contexto.usuario_estado || contexto.rol !== 'cliente') {
      await recordatorioCarritoModel.registrarOmitido(conexion, {
        idCarrito,
        idUsuario: contexto.id_usuario,
        numero: numeroSolicitado,
        fechaModificacion: fechaModificacionSql,
        motivo: MOTIVO_CLIENTE_NO_ELEGIBLE,
        correo,
      });
      return omitido(
        idCarrito,
        numeroSolicitado,
        MOTIVO_CLIENTE_NO_ELEGIBLE
      );
    }

    if (!contexto.acepta_recordatorios) {
      await recordatorioCarritoModel.registrarOmitido(conexion, {
        idCarrito,
        idUsuario: contexto.id_usuario,
        numero: numeroSolicitado,
        fechaModificacion: fechaModificacionSql,
        motivo: MOTIVO_CLIENTE_NO_ELEGIBLE,
        correo,
      });
      return omitido(
        idCarrito,
        numeroSolicitado,
        MOTIVO_CLIENTE_NO_ELEGIBLE
      );
    }

    if (!correoField.safeParse(correo).success) {
      await recordatorioCarritoModel.registrarOmitido(conexion, {
        idCarrito,
        idUsuario: contexto.id_usuario,
        numero: numeroSolicitado,
        fechaModificacion: fechaModificacionSql,
        motivo: MOTIVO_CORREO_INVALIDO,
        correo,
      });
      return omitido(idCarrito, numeroSolicitado, MOTIVO_CORREO_INVALIDO);
    }

    const productos = await recordatorioCarritoModel.listarProductosActivos(
      conexion,
      idCarrito
    );

    if (productos.length === 0) {
      await recordatorioCarritoModel.registrarOmitido(conexion, {
        idCarrito,
        idUsuario: contexto.id_usuario,
        numero: numeroSolicitado,
        fechaModificacion: fechaModificacionSql,
        motivo: MOTIVO_SIN_PRODUCTOS,
        correo,
      });
      return omitido(idCarrito, numeroSolicitado, MOTIVO_SIN_PRODUCTOS);
    }

    const pedidoPosterior =
      await recordatorioCarritoModel.existePedidoPosterior(
        conexion,
        contexto.id_usuario,
        fechaModificacionSql
      );

    if (pedidoPosterior) {
      await recordatorioCarritoModel.registrarOmitido(conexion, {
        idCarrito,
        idUsuario: contexto.id_usuario,
        numero: numeroSolicitado,
        fechaModificacion: fechaModificacionSql,
        motivo: MOTIVO_PEDIDO_POSTERIOR,
        correo,
      });
      return omitido(idCarrito, numeroSolicitado, MOTIVO_PEDIDO_POSTERIOR);
    }

    const rechazoPermanente =
      await recordatorioCarritoModel.existeRechazoPermanente(
        conexion,
        contexto.id_usuario,
        correo,
        MOTIVO_RECHAZO_PERMANENTE
      );

    if (rechazoPermanente) {
      return omitido(
        idCarrito,
        numeroSolicitado,
        MOTIVO_RECHAZO_PERMANENTE
      );
    }

    const numeroActual = calcularNumeroRecordatorio(
      contexto.fecha_modificacion_carrito,
      umbrales
    );

    if (numeroActual === 0 || numeroSolicitado > numeroActual) {
      throw new AppError(
        'El umbral solicitado aún no se ha alcanzado.',
        409,
        'UMBRAL_NO_ALCANZADO'
      );
    }

    if (numeroSolicitado < numeroActual) {
      return omitido(idCarrito, numeroSolicitado, MOTIVO_UMBRAL_SUPERADO);
    }

    const registro = await recordatorioCarritoModel.buscarRecordatorio(
      conexion,
      idCarrito,
      numeroActual,
      fechaModificacionSql
    );

    const snapshot = registro
      ? {
          estado: registro.estado,
          intentos: registro.intentos,
          motivo: registro.motivo,
          fechaEnvio: registro.fecha_envio,
        }
      : null;

    if (registro) {
      if (registro.estado === 'enviado') {
        return omitido(idCarrito, numeroActual, MOTIVO_YA_ENVIADO);
      }

      if (registro.estado === 'omitido') {
        return omitido(
          idCarrito,
          numeroActual,
          registro.motivo || MOTIVO_YA_OMITIDO
        );
      }

      if (registro.motivo === MOTIVO_RECHAZO_PERMANENTE) {
        return omitido(
          idCarrito,
          numeroActual,
          MOTIVO_RECHAZO_PERMANENTE
        );
      }

      if (registro.estado === 'pendiente') {
        const fechaEnvioMs = fechaDbMs(registro.fecha_envio);
        const pendienteVencido =
          !fechaEnvioMs ||
          ahora - fechaEnvioMs > PENDIENTE_MINUTOS * MINUTO_MS;

        if (!pendienteVencido) {
          return omitido(
            idCarrito,
            numeroActual,
            MOTIVO_ENVIO_EN_PROCESO
          );
        }

        if (registro.intentos >= MAX_INTENTOS) {
          await recordatorioCarritoModel.marcarFinal(conexion, registro.id, {
            estado: 'fallido',
            motivo: MOTIVO_ERROR_TEMPORAL,
          });
          return fallido(
            idCarrito,
            numeroActual,
            MOTIVO_ERROR_TEMPORAL
          );
        }
      }

      if (
        registro.estado === 'fallido' &&
        registro.intentos >= MAX_INTENTOS
      ) {
        return fallido(
          idCarrito,
          numeroActual,
          registro.motivo || MOTIVO_ERROR_TEMPORAL
        );
      }
    }

    const envioReciente = await recordatorioCarritoModel.existeEnvioReciente(
      conexion,
      idCarrito,
      corte24Horas
    );

    if (envioReciente) {
      return omitido(idCarrito, numeroActual, MOTIVO_LIMITE_24_HORAS);
    }

    await recordatorioCarritoModel.omitirUmbralesAnteriores(conexion, {
      idCarrito,
      idUsuario: contexto.id_usuario,
      numeroActual,
      fechaModificacion: fechaModificacionSql,
      correo,
      motivo: MOTIVO_UMBRAL_SUPERADO,
    });

    const datosEnvio = {
      idCarrito,
      idUsuario: contexto.id_usuario,
      numero: numeroActual,
      fechaModificacion: fechaModificacionSql,
      correo,
      cliente: {
        nombres: contexto.nombres,
        apellidos: contexto.apellidos,
        correo,
      },
      productos,
    };

    if (!registro) {
      const idRegistro = await recordatorioCarritoModel.crearPendiente(
        conexion,
        datosEnvio
      );

      return {
        tipo: 'enviar',
        idRegistro,
        snapshot: null,
        datosEnvio,
        resultadoBase: { idCarrito, numero: numeroActual },
      };
    }

    const intentos = registro.intentos + 1;
    await recordatorioCarritoModel.actualizarParaReintento(conexion, {
      id: registro.id,
      intentos,
      idUsuario: contexto.id_usuario,
      correo,
    });

    return {
      tipo: 'enviar',
      idRegistro: registro.id,
      snapshot,
      datosEnvio,
      resultadoBase: { idCarrito, numero: numeroActual },
    };
  });

  if (preparacion.tipo !== 'enviar') {
    return preparacion.resultado;
  }

  let respuesta;
  try {
    respuesta = await quickpyEmailService.enviarRecordatorioCarrito(
      preparacion.datosEnvio
    );
  } catch {
    respuesta = { ok: false, temporal: true };
  }

  if (respuesta?.limite_alcanzado) {
    await transaccionConReintento(async (conexion) => {
      if (preparacion.snapshot) {
        await recordatorioCarritoModel.restaurarRegistro(
          conexion,
          preparacion.idRegistro,
          preparacion.snapshot
        );
      } else {
        await recordatorioCarritoModel.eliminarPorId(
          conexion,
          preparacion.idRegistro
        );
      }
    });

    return resultado({
      ...preparacion.resultadoBase,
      estado: 'omitido',
      motivo: MOTIVO_LIMITE_DIARIO,
      limiteAlcanzado: true,
    });
  }

  if (respuesta?.ok) {
    await transaccionConReintento(async (conexion) => {
      await recordatorioCarritoModel.marcarFinal(
        conexion,
        preparacion.idRegistro,
        { estado: 'enviado' }
      );
    });

    return resultado({
      ...preparacion.resultadoBase,
      estado: 'enviado',
    });
  }

  const motivo = respuesta?.permanente
    ? MOTIVO_RECHAZO_PERMANENTE
    : MOTIVO_ERROR_TEMPORAL;

  await transaccionConReintento(async (conexion) => {
    await recordatorioCarritoModel.marcarFinal(
      conexion,
      preparacion.idRegistro,
      { estado: 'fallido', motivo }
    );
  });

  return resultado({
    ...preparacion.resultadoBase,
    estado: 'fallido',
    motivo,
  });
}

export async function limpiarCarritosInactivos({
  dias_retencion: diasRetencion = DIAS_RETENCION_CARRITO,
} = {}) {
  const corte = fechaSql(Date.now() - diasRetencion * 24 * HORA_MS);

  const eliminados = await transaccionConReintento((conexion) =>
    carritoModel.eliminarInactivos(conexion, corte)
  );

  // eslint-disable-next-line no-console
  console.info(`[quickpy] Carritos inactivos eliminados: ${eliminados}`);

  return { carritos_eliminados: eliminados };
}

export default {
  obtenerCarritosElegibles,
  solicitarRecordatorio,
  limpiarCarritosInactivos,
};
