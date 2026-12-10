// src/services/emailService.js
// Envío de correos transaccionales con Brevo (SMTP o API HTTP). El envío nunca
// debe bloquear la operación principal: los services llaman estas funciones
// sin esperarlas y aquí se capturan los errores para no romper la petición.
import nodemailer from 'nodemailer';
import env from '../config/env.js';

const BREVO_API_URL = 'https://api.brevo.com/v3/smtp/email';
const BREVO_TIMEOUT_MS = 10_000;
const LOGO_RUTA = '/img/Logo/chocoberry_blanco.png';

let transporter = null;

function escaparHtml(valor) {
  return String(valor ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

function formatearMoneda(valor) {
  const numero = Number(valor ?? 0);
  if (!Number.isFinite(numero)) return '$0';
  return new Intl.NumberFormat('es-CO', {
    style: 'currency',
    currency: 'COP',
    maximumFractionDigits: 0,
  }).format(numero);
}

function urlFrontend(ruta) {
  return `${String(env.frontendUrl).replace(/\/+$/, '')}${ruta}`;
}

export function enlaceRecuperacion(token) {
  return urlFrontend(`/restablecer-contrasena?token=${encodeURIComponent(token)}`);
}

export function enlaceActivacion(token) {
  return urlFrontend(`/establecer-contrasena?token=${encodeURIComponent(token)}`);
}

function obtenerTransporte() {
  if (transporter) return transporter;
  if (!env.mail.host || !env.mail.user || !env.mail.pass) return null;

  transporter = nodemailer.createTransport({
    host: env.mail.host,
    port: env.mail.port,
    secure: env.mail.port === 465,
    auth: {
      user: env.mail.user,
      pass: env.mail.pass,
    },
  });
  return transporter;
}

/** Acepta "Nombre <correo@dominio.com>" o "correo@dominio.com". */
function parsearRemitente(valor) {
  const texto = String(valor ?? '').trim();
  if (!texto) return { email: '', name: '' };

  const coincidencia = texto.match(/^(.*)<([^>]+)>$/);
  if (!coincidencia) return { email: texto, name: '' };

  return {
    email: coincidencia[2].trim(),
    name: coincidencia[1].trim().replace(/^["']|["']$/g, ''),
  };
}

function plantilla({
  titulo,
  saludo,
  mensaje,
  boton,
  enlace,
  despedida,
  nota,
  pie = 'Este correo se envió automáticamente. Si no reconoces esta actividad, ignóralo o contacta a ChocoBerry.',
}) {
  const logoUrl = urlFrontend(LOGO_RUTA);
  const contenidoBoton = boton
    ? `<table role="presentation" cellspacing="0" cellpadding="0" style="margin:30px 0 8px;">
         <tr>
           <td align="center" bgcolor="#7b2d26" style="border-radius:999px;background-color:#7b2d26;background-image:linear-gradient(135deg,#7b2d26,#a3394a);box-shadow:0 6px 16px rgba(123,45,38,.28);">
             <a href="${escaparHtml(enlace)}"
                style="display:inline-block;padding:15px 34px;border-radius:999px;color:#ffffff;text-decoration:none;font-size:15px;font-weight:700;letter-spacing:.3px;font-family:'Segoe UI',Arial,Helvetica,sans-serif;">
               ${escaparHtml(boton)}
             </a>
           </td>
         </tr>
       </table>
       <p style="margin:18px 0 0;font-size:12.5px;line-height:1.6;color:#8a7772;word-break:break-all;">
         Si el botón no funciona, copia este enlace en tu navegador:<br />
         <a href="${escaparHtml(enlace)}" style="color:#7b2d26;text-decoration:underline;">${escaparHtml(enlace)}</a>
       </p>`
    : '';

  return `<!doctype html>
<html lang="es">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>${escaparHtml(titulo)}</title>
  </head>
  <body style="margin:0;padding:0;background:#f6ece8;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#3d2b28;-webkit-text-size-adjust:100%;">
    <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background:#f6ece8;padding:32px 12px;">
      <tr>
        <td align="center">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background:#ffffff;border-radius:22px;overflow:hidden;border:1px solid #ecd8d1;box-shadow:0 10px 30px rgba(123,45,38,.10);">
            <tr>
              <td align="center" bgcolor="#fff8f5" style="background-color:#fff8f5;padding:28px 32px 22px;text-align:center;">
                <img src="${escaparHtml(logoUrl)}" alt="ChocoBerry" width="180"
                     style="display:block;margin:0 auto;width:180px;max-width:60%;height:auto;border:0;outline:none;text-decoration:none;" />
              </td>
            </tr>
            <tr>
              <td style="height:5px;line-height:5px;font-size:0;background:#e8b4a8;background-image:linear-gradient(90deg,#7b2d26,#d9788a,#7b2d26);">&nbsp;</td>
            </tr>
            <tr>
              <td style="padding:36px 34px 16px;">
                <h1 style="margin:0 0 18px;font-size:24px;line-height:1.3;font-weight:800;color:#5a1d18;">${escaparHtml(titulo)}</h1>
                <p style="margin:0 0 14px;font-size:16px;line-height:1.6;color:#3d2b28;font-weight:600;">${escaparHtml(saludo)}</p>
                <div style="font-size:15px;line-height:1.7;color:#4a3733;">${mensaje}</div>
                ${contenidoBoton}
                ${despedida || ''}
                ${nota ? `<div style="margin:26px 0 0;padding:14px 16px;background:#fbf3f0;border-radius:12px;font-size:13px;line-height:1.6;color:#6b5a57;">${nota}</div>` : ''}
              </td>
            </tr>
            <tr>
              <td style="padding:22px 34px 28px;font-size:12px;line-height:1.6;color:#8a7772;text-align:center;border-top:1px solid #f0e3df;background:#fffaf8;">
                ${pie}
              </td>
            </tr>
          </table>
        </td>
      </tr>
    </table>
  </body>
</html>`;
}

function textoPlano(partes) {
  return partes.filter(Boolean).join('\n\n');
}

const PATRONES_RECHAZO_DESTINATARIO = [
  'invalid recipient',
  'recipient address',
  'recipient rejected',
  'recipient blocked',
  'recipient does not exist',
  'recipient not found',
  'mailbox unavailable',
  'mailbox not found',
  'user unknown',
  'unknown user',
  'no such user',
  'contact blocked',
  'blocked recipient',
  'unsubscribed',
  'hard bounce',
  'invalid destination',
  'destination address rejected',
  'to is not valid',
];

const PATRONES_ERROR_TEMPORAL = [
  'timeout',
  'timed out',
  'temporarily',
  'try again',
  'rate limit',
  'too many',
  'quota',
  'mailbox full',
  'insufficient system storage',
  'authentication',
  'unauthorized',
  'forbidden',
  'api key',
  'econn',
  'enotfound',
  'network',
  'socket',
  'connection',
];

function normalizarCorreo(valor) {
  return String(valor ?? '').trim().toLowerCase();
}

function recolectarRechazados(error) {
  const rechazados = [];

  if (Array.isArray(error?.rejected)) {
    rechazados.push(...error.rejected);
  }

  if (Array.isArray(error?.rejectedErrors)) {
    for (const detalle of error.rejectedErrors) {
      if (detalle?.recipient) rechazados.push(detalle.recipient);
    }
  }

  return rechazados;
}

/**
 * Decide si un fallo del proveedor es un rechazo permanente del destinatario.
 * Los errores de configuración, red, límite de velocidad y servidor son
 * temporales. No se devuelve ni se registra el cuerpo del proveedor.
 */
export function clasificarErrorProveedor({
  origen = '',
  status,
  codigo = '',
  mensaje = '',
  respuesta = '',
  destinatariosRechazados = [],
  destinatario = '',
} = {}) {
  const texto = `${codigo} ${mensaje} ${respuesta}`.toLowerCase();
  const estado = Number(status);

  if (PATRONES_ERROR_TEMPORAL.some((patron) => texto.includes(patron))) {
    return { permanente: false };
  }

  const patronDestinatario = PATRONES_RECHAZO_DESTINATARIO.some((patron) =>
    texto.includes(patron)
  );

  if (origen === 'smtp') {
    const to = normalizarCorreo(destinatario);
    const rechazados = destinatariosRechazados
      .map(normalizarCorreo)
      .filter(Boolean);
    const coincideDestinatario =
      !to || rechazados.length === 0 || rechazados.includes(to);
    const codigoPermanente = [550, 551, 553].includes(estado);

    if (
      coincideDestinatario &&
      (patronDestinatario || (codigoPermanente && rechazados.includes(to)))
    ) {
      return { permanente: true };
    }

    return { permanente: false };
  }

  if (origen === 'brevo') {
    if (estado === 400 && patronDestinatario) {
      return { permanente: true };
    }
  }

  return { permanente: false };
}

async function enviarPorSmtp({ to, subject, html, text }) {
  const transporte = obtenerTransporte();
  if (!transporte) {
    // eslint-disable-next-line no-console
    console.warn('[email] MAIL_* no está configurado; no se envió el correo.');
    return { omitido: true };
  }

  try {
    const info = await transporte.sendMail({
      from: env.mail.from,
      to,
      subject,
      html,
      text,
    });

    return {
      ok: true,
      status: Number(info?.responseCode) || 250,
    };
  } catch (error) {
    // Nunca se registra el token, la contraseña ni el cuerpo del correo.
    // eslint-disable-next-line no-console
    console.error(`[email] No se pudo enviar "${subject}": ${error.message}`);

    const detalle = error?.rejectedErrors?.[0] ?? {};
    const clasificacion = clasificarErrorProveedor({
      origen: 'smtp',
      status: error?.responseCode ?? detalle.responseCode,
      codigo: error?.code ?? detalle.code,
      mensaje: [error?.message, detalle.message].filter(Boolean).join(' '),
      respuesta: error?.response ?? detalle.response,
      destinatariosRechazados: recolectarRechazados(error),
      destinatario: to,
    });

    return { error: true, permanente: clasificacion.permanente };
  }
}

async function enviarPorBrevoApi({ to, subject, html, text }) {
  const remitente = parsearRemitente(env.mail.from);

  if (!env.mail.brevoApiKey || !remitente.email) {
    // eslint-disable-next-line no-console
    console.warn(
      '[email] BREVO_API_KEY o MAIL_FROM no están configurados; no se envió el correo.'
    );
    return { omitido: true };
  }

  const cuerpo = {
    sender: {
      email: remitente.email,
      ...(remitente.name ? { name: remitente.name } : {}),
    },
    to: [{ email: to }],
    subject,
    htmlContent: html,
    textContent: text,
  };

  try {
    const respuesta = await fetch(BREVO_API_URL, {
      method: 'POST',
      headers: {
        'api-key': env.mail.brevoApiKey,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(cuerpo),
      signal: AbortSignal.timeout(BREVO_TIMEOUT_MS),
    });

    if (!respuesta.ok) {
      let codigo = '';
      let mensaje = '';

      try {
        const datos = await respuesta.json();
        codigo = String(datos?.code ?? '');
        mensaje = String(datos?.message ?? '');
      } catch {
        // La respuesta no era JSON; se clasifica como error temporal.
      }

      const clasificacion = clasificarErrorProveedor({
        origen: 'brevo',
        status: respuesta.status,
        codigo,
        mensaje,
        destinatario: to,
      });

      // No se registra el cuerpo de la respuesta por si contiene datos del
      // remitente o del destinatario.
      // eslint-disable-next-line no-console
      console.error(
        `[email] Brevo respondió ${respuesta.status}; no se envió "${subject}".`
      );
      return {
        error: true,
        status: respuesta.status,
        permanente: clasificacion.permanente,
      };
    }

    return { ok: true, status: respuesta.status };
  } catch (error) {
    // Nunca se registra el token, la contraseña, la API key ni el cuerpo.
    // eslint-disable-next-line no-console
    console.error(`[email] No se pudo enviar "${subject}" con Brevo: ${error.message}`);

    const clasificacion = clasificarErrorProveedor({
      origen: 'brevo',
      codigo: error?.name,
      mensaje: error?.message,
      destinatario: to,
    });

    return { error: true, permanente: clasificacion.permanente };
  }
}

async function enviar({ to, subject, html, text }) {
  if (!to) return { omitido: true };

  if (env.nodeEnv === 'test') {
    return { omitido: true };
  }

  if (env.mail.provider === 'brevo-api') {
    return enviarPorBrevoApi({ to, subject, html, text });
  }

  if (env.mail.provider !== 'smtp') {
    // eslint-disable-next-line no-console
    console.warn(
      `[email] MAIL_PROVIDER "${env.mail.provider}" no es válido; no se envió el correo.`
    );
    return { omitido: true };
  }

  return enviarPorSmtp({ to, subject, html, text });
}

export async function enviarCorreo({ to, subject, html, text }) {
  return enviar({ to, subject, html, text });
}

function nombreCliente(pedido) {
  return (
    pedido?.cliente?.nombreCompleto ||
    [pedido?.cliente?.nombres, pedido?.cliente?.apellidos].filter(Boolean).join(' ') ||
    'cliente'
  );
}

function correoCliente(pedido) {
  return pedido?.cliente?.correo || '';
}

function datosPedido(pedido) {
  return {
    id: pedido?.id,
    total: formatearMoneda(pedido?.total),
    fechaEntrega: pedido?.fechaEntrega || 'por confirmar',
  };
}

/** `YYYY-MM-DD` -> `DD/MM/YYYY` para mostrar en el correo. */
function formatearFechaEntrega(valor) {
  const texto = String(valor ?? '').trim();
  if (!texto) return 'por confirmar';

  const [anio, mes, dia] = texto.slice(0, 10).split('-');
  return anio && mes && dia ? `${dia}/${mes}/${anio}` : texto;
}

const VARIANTES_RECORDATORIO = {
  1: {
    asunto: '¡Tu carrito te está esperando en ChocoBerry! 💜',
    titulo: 'Tu carrito te está esperando',
    saludo: (nombre) => `¡Hola, ${nombre}! 💜`,
    parrafos: [
      '¡Parece que dejaste algo delicioso pendiente!',
      'Notamos que agregaste algunos de nuestros productos a tu carrito, pero todavía no has terminado tu compra.',
      'Estos son los productos que te están esperando:',
    ],
    cierreAntesBoton: '¡No dejes tus antojos para después! 😋',
    despedida: 'Gracias por elegir ChocoBerry. ¡Esperamos endulzar tu día!',
    firma: 'Con cariño,\nEl equipo ChocoBerry 🍓🍫',
    boton: 'Volver a mi carrito',
    nota: (enlace) =>
      `¿Ya no deseas recibir estos recordatorios? Puedes <a href="${escaparHtml(enlace)}" style="color:#7b2d26;text-decoration:underline;">dejar de recibirlos aquí</a>.`,
    notaTexto: (enlace) =>
      `¿Ya no deseas recibir estos recordatorios? Puedes dejar de recibirlos aquí: ${enlace}`,
  },
  2: {
    asunto: '¡ChocoBerry te invita a completar tu compra! 💌',
    titulo: 'Completa tu compra en ChocoBerry',
    saludo: (nombre) => `Hola, ${nombre}:`,
    parrafos: [
      'En ChocoBerry queremos agradecerte por elegir nuestros productos.',
      'Notamos que tu compra quedó sin finalizar y queremos recordarte que puedes regresar a tu carrito para completar el pedido que habías preparado.',
      'Tu selección de productos:',
    ],
    cierreAntesBoton: 'Nos encantará formar parte de tu próxima experiencia de compra.',
    despedida: '¡Gracias por confiar en ChocoBerry!',
    firma: 'Con cariño,\nEquipo ChocoBerry 🍓🍫',
    boton: 'Volver a mi carrito',
    nota: (enlace) =>
      `<a href="${escaparHtml(enlace)}" style="color:#7b2d26;text-decoration:underline;">Dejar de recibir recordatorios</a>`,
    notaTexto: (enlace) =>
      `Dejar de recibir recordatorios: ${enlace}`,
  },
  3: {
    asunto: '¡Tenemos algo pendiente contigo!',
    titulo: 'Tenemos algo pendiente contigo',
    saludo: (nombre) => `Hola, ${nombre}:`,
    parrafos: [
      'Han pasado varios días desde que visitaste nuestra tienda y queremos hacerte una última invitación para completar tu compra.',
      'Vimos que habías seleccionado algunos productos y nos gustaría que tu experiencia con ChocoBerry pudiera continuar.',
      'Esta fue tu selección:',
    ],
    cierreAntesBoton:
      'Si todavía deseas adquirirlos, puedes regresar a tu carrito desde el siguiente botón:',
    despedida:
      'Gracias por habernos elegido y permitirnos ser parte de tus compras.\n\n¡Esperamos verte pronto!',
    firma: 'Equipo ChocoBerry 💜',
    boton: 'Completar mi compra',
    nota: (enlace) =>
      `Este es el último recordatorio de este carrito. <a href="${escaparHtml(enlace)}" style="color:#7b2d26;text-decoration:underline;">Dejar de recibir futuros recordatorios</a>.`,
    notaTexto: (enlace) =>
      `Este es el último recordatorio de este carrito. Dejar de recibir futuros recordatorios: ${enlace}`,
  },
};

function parrafoHtml(texto) {
  return `<p style="margin:0 0 14px;font-size:15px;line-height:1.7;color:#4a3733;">${escaparHtml(texto).replaceAll('\n', '<br />')}</p>`;
}

function bloqueProductoRecordatorio(producto) {
  const nombre = producto?.producto || 'Producto';
  const presentacion =
    producto?.cantidad_fresas != null
      ? `${producto.cantidad_fresas} fresas`
      : 'No especificada';
  const cantidad = Number(producto?.cantidad_productos) || 0;
  const subtotal = formatearMoneda(producto?.subtotal);

  return `<div style="padding:14px 0;border-bottom:1px solid #f0e3df;">
    <div style="font-size:15px;font-weight:700;color:#5a1d18;">${escaparHtml(nombre)}</div>
    <div style="margin-top:6px;font-size:14px;line-height:1.6;color:#4a3733;">Presentación: ${escaparHtml(presentacion)}</div>
    <div style="font-size:14px;line-height:1.6;color:#4a3733;">Cantidad: ${escaparHtml(cantidad)}</div>
    <div style="font-size:14px;line-height:1.6;color:#4a3733;">Subtotal: ${escaparHtml(subtotal)}</div>
  </div>`;
}

export function construirCorreoRecordatorioCarrito({
  datosEnvio,
  enlaceBaja,
}) {
  if (!datosEnvio?.cliente || !Array.isArray(datosEnvio.productos)) {
    return null;
  }

  if (datosEnvio.productos.length === 0 || !enlaceBaja) {
    return null;
  }

  const numero = Math.min(
    3,
    Math.max(1, Number(datosEnvio.numero) || 1)
  );
  const variante = VARIANTES_RECORDATORIO[numero];
  const nombre = nombreCliente(datosEnvio);
  const productos = datosEnvio.productos;
  const total = productos.reduce(
    (suma, producto) => suma + (Number(producto?.subtotal) || 0),
    0
  );
  const totalFormateado = formatearMoneda(total);
  const enlaceCarrito = urlFrontend('/carrito/recordatorio');

  const productosHtml = productos
    .map(bloqueProductoRecordatorio)
    .join('');

  const mensaje = `${variante.parrafos.map(parrafoHtml).join('')}
    <div style="margin:18px 0 0;">${productosHtml}</div>
    <p style="margin:18px 0 0;font-size:16px;line-height:1.6;font-weight:700;color:#5a1d18;">Total estimado: ${escaparHtml(totalFormateado)}</p>
    <p style="margin:6px 0 0;font-size:12.5px;line-height:1.6;color:#8a7772;">El total no incluye el domicilio. La disponibilidad y la fecha de entrega se confirman al hacer el pedido.</p>
    ${parrafoHtml(variante.cierreAntesBoton)}`;

  const despedida = `<div style="margin:22px 0 0;">
    ${parrafoHtml(variante.despedida)}
    <p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">${escaparHtml(variante.firma).replaceAll('\n', '<br />')}</p>
  </div>`;

  const textoProductos = productos.flatMap((producto) => [
    producto?.producto || 'Producto',
    `Presentación: ${
      producto?.cantidad_fresas != null
        ? `${producto.cantidad_fresas} fresas`
        : 'No especificada'
    }`,
    `Cantidad: ${Number(producto?.cantidad_productos) || 0}`,
    `Subtotal: ${formatearMoneda(producto?.subtotal)}`,
  ]);

  return {
    subject: variante.asunto,
    html: plantilla({
      titulo: variante.titulo,
      saludo: variante.saludo(nombre),
      mensaje,
      boton: variante.boton,
      enlace: enlaceCarrito,
      despedida,
      nota: variante.nota(enlaceBaja),
      pie: 'Recibes este correo porque autorizaste recibir recordatorios de tu carrito en ChocoBerry. Este correo se envió automáticamente.',
    }),
    text: textoPlano([
      variante.titulo,
      variante.saludo(nombre),
      ...variante.parrafos,
      ...textoProductos,
      `Total estimado: ${totalFormateado}`,
      'El total no incluye el domicilio. La disponibilidad y la fecha de entrega se confirman al hacer el pedido.',
      variante.cierreAntesBoton,
      `${variante.boton}: ${enlaceCarrito}`,
      variante.despedida,
      variante.firma,
      variante.notaTexto(enlaceBaja),
    ]),
  };
}

export async function enviarRecuperacionContrasena({ correo, nombre, token }) {
  const enlace = enlaceRecuperacion(token);
  const titulo = 'Recupera tu contraseña';
  const mensaje = `<p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">Recibimos una solicitud para restablecer la contraseña de tu cuenta. El enlace estará disponible durante <strong style="color:#7b2d26;">1 hora</strong>.</p>`;

  return enviar({
    to: correo,
    subject: 'Recupera tu contraseña de ChocoBerry',
    html: plantilla({
      titulo,
      saludo: `Hola, ${nombre || 'gracias por escribirnos'}.`,
      mensaje,
      boton: 'Restablecer contraseña',
      enlace,
      nota: 'Si no solicitaste este cambio, puedes ignorar este correo. Tu contraseña actual seguirá funcionando.',
    }),
    text: textoPlano([
      titulo,
      `Hola, ${nombre || 'gracias por escribirnos'}.`,
      'Recibimos una solicitud para restablecer tu contraseña. El enlace estará disponible durante 1 hora.',
      enlace,
      'Si no solicitaste este cambio, ignora este correo.',
    ]),
  });
}

export async function enviarActivacionCuenta({ correo, nombre, token }) {
  const enlace = enlaceActivacion(token);
  const titulo = 'Establece tu contraseña';
  const mensaje = `<p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">Tu cuenta de ChocoBerry ya fue creada. Para empezar a usarla, establece tu contraseña desde el siguiente enlace. El enlace estará disponible durante <strong style="color:#7b2d26;">48 horas</strong>.</p>`;

  return enviar({
    to: correo,
    subject: 'Establece la contraseña de tu cuenta ChocoBerry',
    html: plantilla({
      titulo,
      saludo: `Hola, ${nombre || 'bienvenido a ChocoBerry'}.`,
      mensaje,
      boton: 'Establecer contraseña',
      enlace,
      nota: 'Por seguridad, nadie de ChocoBerry te pedirá tu contraseña por correo o teléfono.',
    }),
    text: textoPlano([
      titulo,
      `Hola, ${nombre || 'bienvenido a ChocoBerry'}.`,
      'Tu cuenta ya fue creada. Establece tu contraseña desde este enlace (disponible 48 horas):',
      enlace,
    ]),
  });
}

export async function enviarPedidoRecibido({ pedido }) {
  if (!pedido) return { omitido: true };
  const datos = datosPedido(pedido);
  const titulo = 'Pedido recibido';
  const mensaje = `<p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">Hemos recibido tu pedido <strong style="color:#7b2d26;">#${escaparHtml(datos.id)}</strong> correctamente. Revisaremos tu comprobante de pago para continuar con el proceso.</p>`;

  return enviar({
    to: correoCliente(pedido),
    subject: `Recibimos tu pedido - Pedido #${datos.id}`,
    html: plantilla({
      titulo,
      saludo: `Hola, ${nombreCliente(pedido)}.`,
      mensaje,
      boton: 'Ver mi pedido',
      enlace: urlFrontend('/users/orders'),
      nota: 'Te avisaremos por correo cuando verifiquemos tu comprobante. También puedes consultar el estado en “Mis pedidos”.',
    }),
    text: textoPlano([
      titulo,
      `Hola, ${nombreCliente(pedido)}.`,
      `Hemos recibido tu pedido #${datos.id} correctamente. Revisaremos tu comprobante de pago para continuar con el proceso.`,
      urlFrontend('/users/orders'),
    ]),
  });
}

export async function enviarComprobanteAprobado({ pedido, monto, saldo }) {
  if (!pedido) return { omitido: true };
  const datos = datosPedido(pedido);
  const saldoPendiente = Number(saldo ?? 0);

  if (!(saldoPendiente > 0)) {
    const titulo = 'Tu pago está completo';
    const mensaje = '<p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">Tu pago está completo. Pronto empezaremos con la preparación de tu pedido.</p>';

    return enviar({
      to: correoCliente(pedido),
      subject: `Pago completo - Pedido #${datos.id}`,
      html: plantilla({
        titulo,
        saludo: `Hola, ${nombreCliente(pedido)}.`,
        mensaje,
        boton: 'Ver mi pedido',
        enlace: urlFrontend('/users/orders'),
        nota: 'Te avisaremos por correo cuando tu pedido esté en camino.',
      }),
      text: textoPlano([
        titulo,
        `Hola, ${nombreCliente(pedido)}.`,
        'Tu pago está completo. Pronto empezaremos con la preparación de tu pedido.',
        urlFrontend('/users/orders'),
      ]),
    });
  }

  const titulo = 'Recibimos tu pago';
  const montoPagado = formatearMoneda(monto);
  const saldoFormateado = formatearMoneda(saldoPendiente);
  const mensaje = `<p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">Recibimos tu pago de <strong style="color:#7b2d26;">${escaparHtml(montoPagado)}</strong> para tu pedido <strong style="color:#7b2d26;">#${escaparHtml(datos.id)}</strong>. Falta <strong style="color:#7b2d26;">${escaparHtml(saldoFormateado)}</strong> para completar tu pedido.</p>
    <p style="margin:16px 0 0;font-size:15px;line-height:1.7;color:#4a3733;">Sube el comprobante del saldo restante lo antes posible, antes de la fecha de entrega.</p>`;

  return enviar({
    to: correoCliente(pedido),
    subject: `Recibimos tu pago - Pedido #${datos.id}`,
    html: plantilla({
      titulo,
      saludo: `Hola, ${nombreCliente(pedido)}.`,
      mensaje,
      boton: 'Subir comprobante del saldo',
      enlace: urlFrontend('/users/orders'),
      nota: 'Puedes subir el comprobante del saldo restante desde “Mis pedidos”.',
    }),
    text: textoPlano([
      titulo,
      `Hola, ${nombreCliente(pedido)}.`,
      `Recibimos tu pago de ${montoPagado} para tu pedido #${datos.id}. Falta ${saldoFormateado} para completar tu pedido.`,
      'Sube el comprobante del saldo restante lo antes posible, antes de la fecha de entrega.',
      urlFrontend('/users/orders'),
    ]),
  });
}

export async function enviarComprobanteDevuelto({ pedido, motivo }) {
  if (!pedido) return { omitido: true };
  const datos = datosPedido(pedido);
  const titulo = 'No pudimos verificar tu comprobante';
  const motivoSeguro = motivo || 'No especificado';
  const mensaje = `<p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">No pudimos verificar tu comprobante del pedido <strong style="color:#7b2d26;">#${escaparHtml(datos.id)}</strong>.</p>
    <div style="margin:18px 0 0;padding:14px 16px;background:#fbf1ee;border-left:4px solid #7b2d26;border-radius:8px;font-size:14px;line-height:1.6;color:#4a3733;"><strong style="color:#7b2d26;">Motivo:</strong> ${escaparHtml(motivoSeguro)}</div>`;

  return enviar({
    to: correoCliente(pedido),
    subject: `Comprobante devuelto - Pedido #${datos.id}`,
    html: plantilla({
      titulo,
      saludo: `Hola, ${nombreCliente(pedido)}.`,
      mensaje,
      boton: 'Subir un nuevo comprobante',
      enlace: urlFrontend('/users/orders'),
      nota: 'Puedes adjuntar un nuevo comprobante desde “Mis pedidos”. Si tienes dudas, responde a este correo.',
    }),
    text: textoPlano([
      titulo,
      `Hola, ${nombreCliente(pedido)}.`,
      `No pudimos verificar tu comprobante del pedido #${datos.id}.`,
      `Motivo: ${motivoSeguro}`,
      'Puedes adjuntar un nuevo comprobante desde Mis pedidos.',
      urlFrontend('/users/orders'),
    ]),
  });
}

export async function enviarPedidoEnPreparacion({ pedido }) {
  if (!pedido) return { omitido: true };
  const datos = datosPedido(pedido);
  const titulo = 'Tu pedido está en preparación';
  const mensaje = `<p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">Tu pedido <strong style="color:#7b2d26;">#${escaparHtml(datos.id)}</strong> por <strong style="color:#7b2d26;">${escaparHtml(datos.total)}</strong> ya está en preparación.</p>
    <div style="margin:18px 0 0;padding:14px 16px;background:#fbf1ee;border-left:4px solid #7b2d26;border-radius:8px;font-size:14px;line-height:1.6;color:#4a3733;">Fecha de entrega estimada: <strong style="color:#7b2d26;">${escaparHtml(datos.fechaEntrega)}</strong>.</div>`;

  return enviar({
    to: correoCliente(pedido),
    subject: `Pedido en preparación - #${datos.id}`,
    html: plantilla({
      titulo,
      saludo: `Hola, ${nombreCliente(pedido)}.`,
      mensaje,
      nota: 'Te avisaremos cuando el pedido sea despachado.',
    }),
    text: textoPlano([
      titulo,
      `Hola, ${nombreCliente(pedido)}.`,
      `Tu pedido #${datos.id} ya está en preparación.`,
      `Fecha de entrega estimada: ${datos.fechaEntrega}.`,
    ]),
  });
}

export async function enviarPedidoDespachado({ pedido }) {
  if (!pedido) return { omitido: true };
  const datos = datosPedido(pedido);
  const titulo = 'Tu pedido va en camino';
  const mensaje = `<p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">Tu pedido <strong style="color:#7b2d26;">#${escaparHtml(datos.id)}</strong> por <strong style="color:#7b2d26;">${escaparHtml(datos.total)}</strong> ya fue despachado y el repartidor lo llevará a tu dirección.</p>
    <div style="margin:18px 0 0;padding:14px 16px;background:#fbf1ee;border-left:4px solid #7b2d26;border-radius:8px;font-size:14px;line-height:1.6;color:#4a3733;">Fecha de entrega: <strong style="color:#7b2d26;">${escaparHtml(datos.fechaEntrega)}</strong>.</div>`;

  return enviar({
    to: correoCliente(pedido),
    subject: `Pedido despachado - #${datos.id}`,
    html: plantilla({
      titulo,
      saludo: `Hola, ${nombreCliente(pedido)}.`,
      mensaje,
      boton: 'Ver mi pedido',
      enlace: urlFrontend('/users/orders'),
      nota: 'Por favor, ten a alguien disponible para recibir tu pedido. Si tienes dudas, contacta a ChocoBerry.',
    }),
    text: textoPlano([
      titulo,
      `Hola, ${nombreCliente(pedido)}.`,
      `Tu pedido #${datos.id} ya fue despachado y va en camino.`,
      `Fecha de entrega: ${datos.fechaEntrega}.`,
      urlFrontend('/users/orders'),
    ]),
  });
}

export async function enviarPedidoRechazado({ pedido, motivo }) {
  if (!pedido) return { omitido: true };
  const datos = datosPedido(pedido);
  const titulo = 'Tu pedido fue rechazado';
  const motivoSeguro = motivo || 'No especificado';
  const mensaje = `<p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">Tu pedido <strong style="color:#7b2d26;">#${escaparHtml(datos.id)}</strong> fue rechazado.</p>
    <div style="margin:18px 0 0;padding:14px 16px;background:#fbf1ee;border-left:4px solid #7b2d26;border-radius:8px;font-size:14px;line-height:1.6;color:#4a3733;"><strong style="color:#7b2d26;">Motivo:</strong> ${escaparHtml(motivoSeguro)}</div>`;

  return enviar({
    to: correoCliente(pedido),
    subject: `Pedido rechazado - #${datos.id}`,
    html: plantilla({
      titulo,
      saludo: `Hola, ${nombreCliente(pedido)}.`,
      mensaje,
      nota: 'Si crees que se trata de un error, contacta a ChocoBerry.',
    }),
    text: textoPlano([
      titulo,
      `Hola, ${nombreCliente(pedido)}.`,
      `Tu pedido #${datos.id} fue rechazado.`,
      `Motivo: ${motivoSeguro}`,
    ]),
  });
}

export async function enviarPedidoCancelado({ pedido, motivo }) {
  if (!pedido) return { omitido: true };
  const datos = datosPedido(pedido);
  const titulo = 'Tu pedido fue cancelado';
  const motivoSeguro = motivo || 'Sin motivo registrado';
  const mensaje = `<p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">Tu pedido <strong style="color:#7b2d26;">#${escaparHtml(datos.id)}</strong> fue cancelado.</p>
    <div style="margin:18px 0 0;padding:14px 16px;background:#fbf1ee;border-left:4px solid #7b2d26;border-radius:8px;font-size:14px;line-height:1.6;color:#4a3733;"><strong style="color:#7b2d26;">Motivo:</strong> ${escaparHtml(motivoSeguro)}</div>`;

  return enviar({
    to: correoCliente(pedido),
    subject: `Pedido cancelado - #${datos.id}`,
    html: plantilla({
      titulo,
      saludo: `Hola, ${nombreCliente(pedido)}.`,
      mensaje,
      nota: 'Si tienes dudas, contacta a ChocoBerry.',
    }),
    text: textoPlano([
      titulo,
      `Hola, ${nombreCliente(pedido)}.`,
      `Tu pedido #${datos.id} fue cancelado.`,
      `Motivo: ${motivoSeguro}`,
    ]),
  });
}

export function construirCorreoEntregaReprogramada({ pedido, fechaAnterior }) {
  if (!pedido) return null;
  const datos = datosPedido(pedido);
  const nuevaFecha = formatearFechaEntrega(datos.fechaEntrega);
  const fechaPrevia = formatearFechaEntrega(fechaAnterior);
  const titulo = 'Tu entrega fue reprogramada';
  const mensaje = `<p style="margin:0;font-size:15px;line-height:1.7;color:#4a3733;">La entrega de tu pedido <strong style="color:#7b2d26;">#${escaparHtml(datos.id)}</strong> fue reprogramada.</p>
    <div style="margin:18px 0 0;padding:14px 16px;background:#fbf1ee;border-left:4px solid #7b2d26;border-radius:8px;font-size:14px;line-height:1.6;color:#4a3733;">
      <div>Fecha anterior: <strong style="color:#7b2d26;">${escaparHtml(fechaPrevia)}</strong></div>
      <div style="margin-top:6px;">Nueva fecha de entrega: <strong style="color:#7b2d26;">${escaparHtml(nuevaFecha)}</strong></div>
    </div>`;

  return {
    subject: `Entrega reprogramada - Pedido #${datos.id}`,
    html: plantilla({
      titulo,
      saludo: `Hola, ${nombreCliente(pedido)}.`,
      mensaje,
      boton: 'Ver mi pedido',
      enlace: urlFrontend('/users/orders'),
      nota: 'Tu pedido vuelve a estar en camino. Si tienes dudas, contacta a ChocoBerry.',
    }),
    text: textoPlano([
      titulo,
      `Hola, ${nombreCliente(pedido)}.`,
      `La entrega de tu pedido #${datos.id} fue reprogramada.`,
      `Fecha anterior: ${fechaPrevia}.`,
      `Nueva fecha de entrega: ${nuevaFecha}.`,
      'Tu pedido vuelve a estar en camino.',
      urlFrontend('/users/orders'),
    ]),
  };
}

export async function enviarEntregaReprogramada({ pedido, fechaAnterior }) {
  const correo = construirCorreoEntregaReprogramada({ pedido, fechaAnterior });
  if (!correo) return { omitido: true };
  return enviar({ to: correoCliente(pedido), ...correo });
}