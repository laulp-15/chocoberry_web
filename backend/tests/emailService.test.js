// tests/emailService.test.js
// Verifica el contenido de los correos sin enviarlos: en NODE_ENV=test el envío
// real está deshabilitado.
import env from '../src/config/env.js';
import {
  clasificarErrorProveedor,
  construirCorreoEntregaReprogramada,
  construirCorreoRecordatorioCarrito,
  enviarCorreo,
} from '../src/services/emailService.js';

describe('Correo de entrega reprogramada', () => {
  const pedido = {
    id: 123,
    total: 85000,
    fechaEntrega: '2026-12-02',
    cliente: {
      nombres: 'Laura',
      apellidos: 'Gómez',
      nombreCompleto: 'Laura Gómez',
      correo: 'laura@example.com',
    },
  };

  it('incluye el pedido, el cliente y ambas fechas', () => {
    const correo = construirCorreoEntregaReprogramada({
      pedido,
      fechaAnterior: '2026-11-30',
    });

    expect(correo.subject).toContain('123');
    expect(correo.html).toContain('Laura Gómez');
    expect(correo.html).toContain('30/11/2026');
    expect(correo.html).toContain('02/12/2026');
    expect(correo.text).toContain('30/11/2026');
    expect(correo.text).toContain('02/12/2026');
  });

  it('devuelve null si no hay pedido', () => {
    expect(
      construirCorreoEntregaReprogramada({ pedido: null, fechaAnterior: '2026-11-30' })
    ).toBeNull();
  });
});

describe('Correo de recordatorio de QuickPy', () => {
  const enlaceBaja =
    'https://chocoberry.test/recordatorios/baja?token=token-de-prueba';

  const datosEnvio = {
    idCarrito: 10,
    idUsuario: 7,
    numero: 1,
    correo: 'laura@example.com',
    cliente: {
      nombres: 'Laura',
      apellidos: 'Gómez',
      correo: 'laura@example.com',
    },
    productos: [
      {
        producto: 'Caja de fresas con chocolate',
        cantidad_productos: 2,
        cantidad_fresas: 12,
        subtotal: 36000,
      },
      {
        producto: 'Fresas con crema',
        cantidad_productos: 1,
        cantidad_fresas: 6,
        subtotal: 18000,
      },
    ],
  };

  it('incluye nombre, productos, cantidades, total, enlaces y la nota de CA-22', () => {
    const correo = construirCorreoRecordatorioCarrito({
      datosEnvio,
      enlaceBaja,
    });

    expect(correo.subject).toContain('Tu carrito');
    expect(correo.html).toContain('Laura Gómez');
    expect(correo.html).toContain('Caja de fresas con chocolate');
    expect(correo.html).toContain('Presentación: 12 fresas');
    expect(correo.html).toContain('Cantidad: 2');
    expect(correo.html).toContain('Subtotal');
    expect(correo.html).toContain('54.000');
    expect(correo.html).toContain(
      'El total no incluye el domicilio. La disponibilidad y la fecha de entrega se confirman al hacer el pedido.'
    );
    expect(correo.html).toContain(
      `${String(env.frontendUrl).replace(/\/+$/, '')}/carrito/recordatorio`
    );
    expect(correo.html).toContain(enlaceBaja);
    expect(correo.text).toContain('Laura Gómez');
    expect(correo.text).toContain('Presentación: 12 fresas');
    expect(correo.text).toContain('54.000');
    expect(correo.text).toContain(enlaceBaja);
    expect(correo.html.match(/<img /g)).toHaveLength(1);
  });

  it('varía el asunto y el texto en el segundo recordatorio', () => {
    const correo = construirCorreoRecordatorioCarrito({
      datosEnvio: { ...datosEnvio, numero: 2 },
      enlaceBaja,
    });

    expect(correo.subject).toContain('completar tu compra');
    expect(correo.html).toContain('Tu selección de productos');
    expect(correo.html).toContain('Dejar de recibir recordatorios');
  });

  it('marca el tercer recordatorio como último aviso', () => {
    const correo = construirCorreoRecordatorioCarrito({
      datosEnvio: { ...datosEnvio, numero: 3 },
      enlaceBaja,
    });

    expect(correo.subject).toContain('Tenemos algo pendiente');
    expect(correo.html).toContain('Han pasado varios días');
    expect(correo.html).toContain('último recordatorio');
    expect(correo.html).toContain('Completar mi compra');
  });

  it('escapa el contenido dinámico', () => {
    const correo = construirCorreoRecordatorioCarrito({
      datosEnvio: {
        ...datosEnvio,
        productos: [
          {
            ...datosEnvio.productos[0],
            producto: '<script>alert(1)</script>',
          },
        ],
      },
      enlaceBaja,
    });

    expect(correo.html).toContain('&lt;script&gt;alert(1)&lt;/script&gt;');
    expect(correo.html).not.toContain('<script>alert(1)</script>');
  });

  it('devuelve null sin datos, sin productos o sin enlace de baja', () => {
    expect(
      construirCorreoRecordatorioCarrito({ datosEnvio: null, enlaceBaja })
    ).toBeNull();
    expect(
      construirCorreoRecordatorioCarrito({
        datosEnvio: { ...datosEnvio, productos: [] },
        enlaceBaja,
      })
    ).toBeNull();
    expect(
      construirCorreoRecordatorioCarrito({ datosEnvio, enlaceBaja: '' })
    ).toBeNull();
  });
});

describe('Clasificación de errores del proveedor', () => {
  it('marca como permanente un rechazo del destinatario por SMTP', () => {
    expect(
      clasificarErrorProveedor({
        origen: 'smtp',
        status: 550,
        mensaje: 'Recipient address rejected: User unknown',
        destinatariosRechazados: ['laura@example.com'],
        destinatario: 'laura@example.com',
      })
    ).toEqual({ permanente: true });
  });

  it('no marca como permanente un rechazo del remitente', () => {
    expect(
      clasificarErrorProveedor({
        origen: 'smtp',
        status: 550,
        mensaje: 'Sender address rejected',
        destinatariosRechazados: [],
        destinatario: 'laura@example.com',
      })
    ).toEqual({ permanente: false });
  });

  it('trata autenticación, límites y errores de servidor como temporales', () => {
    expect(
      clasificarErrorProveedor({
        origen: 'smtp',
        status: 535,
        mensaje: 'Authentication failed',
      })
    ).toEqual({ permanente: false });
    expect(
      clasificarErrorProveedor({
        origen: 'brevo',
        status: 429,
        mensaje: 'Too many requests',
      })
    ).toEqual({ permanente: false });
    expect(
      clasificarErrorProveedor({
        origen: 'brevo',
        status: 500,
        mensaje: 'Internal server error',
      })
    ).toEqual({ permanente: false });
  });

  it('marca como permanente un rechazo de destinatario de Brevo', () => {
    expect(
      clasificarErrorProveedor({
        origen: 'brevo',
        status: 400,
        mensaje: 'Recipient blocked',
      })
    ).toEqual({ permanente: true });
  });
});

describe('Envío en modo de pruebas', () => {
  it('no envía correos reales', async () => {
    await expect(
      enviarCorreo({
        to: 'laura@example.com',
        subject: 'Prueba',
        html: '<p>Prueba</p>',
        text: 'Prueba',
      })
    ).resolves.toEqual({ omitido: true });
  });
});
