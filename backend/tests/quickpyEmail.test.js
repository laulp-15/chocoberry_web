import { jest } from '@jest/globals';

const enviarCorreoMock = jest.fn();
const construirCorreoMock = jest.fn();
const contarCorreosDelDiaMock = jest.fn();

jest.unstable_mockModule('../src/services/emailService.js', () => ({
  enviarCorreo: enviarCorreoMock,
  construirCorreoRecordatorioCarrito: construirCorreoMock,
}));

jest.unstable_mockModule('../src/models/recordatorioCarrito.model.js', () => ({
  contarCorreosDelDia: contarCorreosDelDiaMock,
  default: {
    contarCorreosDelDia: contarCorreosDelDiaMock,
  },
}));

const {
  estaDisponible,
  enviarRecordatorioCarrito,
  rangoDiaBogota,
} = await import('../src/services/quickpyEmail.service.js');
const { default: env } = await import('../src/config/env.js');
const {
  MOTIVO_ERROR_TEMPORAL,
  MOTIVO_LIMITE_DIARIO,
  MOTIVO_RECHAZO_PERMANENTE,
} = await import('../src/config/quickpy.js');

const envOriginal = {
  quickpyUnsubscribeSecret: env.quickpyUnsubscribeSecret,
  mail: { ...env.mail },
};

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
  ],
};

beforeEach(() => {
  jest.clearAllMocks();

  env.quickpyUnsubscribeSecret = 'secreto-de-prueba-para-baja';
  env.mail.provider = 'brevo-api';
  env.mail.brevoApiKey = 'api-key-de-prueba';
  env.mail.from = 'ChocoBerry <correo@example.com>';
  env.mail.host = '';
  env.mail.user = '';
  env.mail.pass = '';

  contarCorreosDelDiaMock.mockResolvedValue(1);
  construirCorreoMock.mockReturnValue({
    subject: 'Recordatorio',
    html: '<p>html</p>',
    text: 'texto',
  });
  enviarCorreoMock.mockResolvedValue({ ok: true, status: 201 });
});

afterAll(() => {
  env.quickpyUnsubscribeSecret = envOriginal.quickpyUnsubscribeSecret;
  Object.assign(env.mail, envOriginal.mail);
});

describe('Disponibilidad del adaptador de correo', () => {
  it('está disponible con brevo-api y el secreto de baja', () => {
    expect(estaDisponible()).toBe(true);
  });

  it('no está disponible sin clave de Brevo ni sin secreto de baja', () => {
    env.mail.brevoApiKey = '';
    expect(estaDisponible()).toBe(false);

    env.mail.brevoApiKey = 'api-key-de-prueba';
    env.quickpyUnsubscribeSecret = '';
    expect(estaDisponible()).toBe(false);
  });

  it('está disponible con smtp configurado', () => {
    env.mail.provider = 'smtp';
    env.mail.host = 'smtp.example.com';
    env.mail.user = 'usuario';
    env.mail.pass = 'clave';

    expect(estaDisponible()).toBe(true);

    env.mail.pass = '';
    expect(estaDisponible()).toBe(false);
  });
});

describe('Límite diario de QuickPy', () => {
  it('detiene el envío cuando ya se superaron los 200 correos', async () => {
    contarCorreosDelDiaMock.mockResolvedValue(201);

    const resultado = await enviarRecordatorioCarrito(datosEnvio);

    expect(resultado).toEqual({
      ok: false,
      permanente: false,
      limite_alcanzado: true,
      motivo: MOTIVO_LIMITE_DIARIO,
    });
    expect(construirCorreoMock).not.toHaveBeenCalled();
    expect(enviarCorreoMock).not.toHaveBeenCalled();
  });

  it('permite el envío número 200', async () => {
    contarCorreosDelDiaMock.mockResolvedValue(200);

    const resultado = await enviarRecordatorioCarrito(datosEnvio);

    expect(resultado.ok).toBe(true);
    expect(enviarCorreoMock).toHaveBeenCalledTimes(1);
  });

  it('consulta el día de Bogotá y el corte de pendientes de 30 minutos', async () => {
    await enviarRecordatorioCarrito(datosEnvio);

    const consulta = contarCorreosDelDiaMock.mock.calls[0][0];

    expect(consulta.desde).toMatch(/^\d{4}-\d{2}-\d{2} 05:00:00$/);
    expect(consulta.hasta).toMatch(/^\d{4}-\d{2}-\d{2} 05:00:00$/);
    expect(consulta.cortePendiente).toMatch(
      /^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}$/
    );
  });
});

describe('Envío del recordatorio', () => {
  it('envía el correo y devuelve el contrato de éxito', async () => {
    const resultado = await enviarRecordatorioCarrito(datosEnvio);

    expect(resultado).toEqual({
      ok: true,
      permanente: false,
      limite_alcanzado: false,
      motivo: null,
    });
    expect(construirCorreoMock).toHaveBeenCalledWith(
      expect.objectContaining({
        datosEnvio,
        enlaceBaja: expect.stringContaining('/recordatorios/baja?token='),
      })
    );
    expect(enviarCorreoMock).toHaveBeenCalledWith({
      to: datosEnvio.correo,
      subject: 'Recordatorio',
      html: '<p>html</p>',
      text: 'texto',
    });
  });

  it('informa un rechazo permanente del destinatario', async () => {
    enviarCorreoMock.mockResolvedValue({
      error: true,
      permanente: true,
    });

    const resultado = await enviarRecordatorioCarrito(datosEnvio);

    expect(resultado).toEqual({
      ok: false,
      permanente: true,
      limite_alcanzado: false,
      motivo: MOTIVO_RECHAZO_PERMANENTE,
    });
  });

  it('informa un error temporal', async () => {
    enviarCorreoMock.mockResolvedValue({
      error: true,
      permanente: false,
    });

    const resultado = await enviarRecordatorioCarrito(datosEnvio);

    expect(resultado).toEqual({
      ok: false,
      permanente: false,
      limite_alcanzado: false,
      motivo: MOTIVO_ERROR_TEMPORAL,
    });
  });

  it('no envía si no se pudo construir el correo', async () => {
    construirCorreoMock.mockReturnValue(null);

    const resultado = await enviarRecordatorioCarrito(datosEnvio);

    expect(resultado).toEqual({
      ok: false,
      permanente: false,
      limite_alcanzado: false,
      motivo: MOTIVO_ERROR_TEMPORAL,
    });
    expect(enviarCorreoMock).not.toHaveBeenCalled();
  });
});

describe('Rango del día de Bogotá', () => {
  it('cambia a las 05:00 UTC, no a la medianoche UTC', () => {
    expect(rangoDiaBogota(Date.parse('2026-12-07T04:59:59Z'))).toEqual({
      desde: '2026-12-06 05:00:00',
      hasta: '2026-12-07 05:00:00',
    });

    expect(rangoDiaBogota(Date.parse('2026-12-07T05:00:00Z'))).toEqual({
      desde: '2026-12-07 05:00:00',
      hasta: '2026-12-08 05:00:00',
    });
  });
});
