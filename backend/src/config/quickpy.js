export const UMBRALES_POR_DEFECTO = {
  recordatorio1Horas: 2,
  recordatorio2Horas: 72,
  recordatorio3Horas: 120,
};

export const MAX_INTENTOS = 3;
export const PENDIENTE_MINUTOS = 30;
export const VENTANA_RECORDATORIOS_HORAS = 24;
export const LIMITE_DIARIO_CORREOS = 200;
export const DIAS_RETENCION_CARRITO = 14;
export const MAX_DIAS_RETENCION_CARRITO = 365;
export const RUTA_BAJA_RECORDATORIOS = '/recordatorios/baja';
export const PROPOSITO_TOKEN_BAJA = 'baja_recordatorios';
export const MOTIVO_UMBRAL_SUPERADO = 'umbral superado';
export const MOTIVO_RECHAZO_PERMANENTE = 'rechazo permanente';
export const MOTIVO_CARRITO_MODIFICADO = 'carrito modificado';
export const MOTIVO_PEDIDO_POSTERIOR = 'pedido posterior';
export const MOTIVO_CLIENTE_NO_ELEGIBLE = 'cliente no elegible';
export const MOTIVO_CORREO_INVALIDO = 'correo inválido';
export const MOTIVO_SIN_PRODUCTOS = 'sin productos activos';
export const MOTIVO_LIMITE_24_HORAS = 'límite de 24 horas';
export const MOTIVO_ENVIO_EN_PROCESO = 'envío en proceso';
export const MOTIVO_YA_ENVIADO = 'recordatorio ya enviado';
export const MOTIVO_YA_OMITIDO = 'recordatorio ya omitido';
export const MOTIVO_LIMITE_DIARIO = 'límite diario alcanzado';
export const MOTIVO_ERROR_TEMPORAL = 'error temporal de envío';
export const MOTIVO_UMBRAL_NO_ALCANZADO = 'umbral no alcanzado';

export default {
  UMBRALES_POR_DEFECTO,
  MAX_INTENTOS,
  PENDIENTE_MINUTOS,
  VENTANA_RECORDATORIOS_HORAS,
  LIMITE_DIARIO_CORREOS,
  DIAS_RETENCION_CARRITO,
  MAX_DIAS_RETENCION_CARRITO,
  RUTA_BAJA_RECORDATORIOS,
  PROPOSITO_TOKEN_BAJA,
  MOTIVO_UMBRAL_SUPERADO,
  MOTIVO_RECHAZO_PERMANENTE,
  MOTIVO_CARRITO_MODIFICADO,
  MOTIVO_PEDIDO_POSTERIOR,
  MOTIVO_CLIENTE_NO_ELEGIBLE,
  MOTIVO_CORREO_INVALIDO,
  MOTIVO_SIN_PRODUCTOS,
  MOTIVO_LIMITE_24_HORAS,
  MOTIVO_ENVIO_EN_PROCESO,
  MOTIVO_YA_ENVIADO,
  MOTIVO_YA_OMITIDO,
  MOTIVO_LIMITE_DIARIO,
  MOTIVO_ERROR_TEMPORAL,
  MOTIVO_UMBRAL_NO_ALCANZADO,
};
