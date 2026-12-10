import { jest } from '@jest/globals';

const sendMailMock = jest.fn();

jest.unstable_mockModule('nodemailer', () => ({
  default: {
    createTransport: jest.fn(() => ({
      sendMail: sendMailMock,
    })),
  },
}));

const { enviarCorreo } = await import('../src/services/emailService.js');
const { default: env } = await import('../src/config/env.js');

const envOriginal = {
  nodeEnv: env.nodeEnv,
  mail: { ...env.mail },
};

beforeEach(() => {
  jest.clearAllMocks();

  env.nodeEnv = 'development';
  env.mail.provider = 'smtp';
  env.mail.host = 'smtp.example.com';
  env.mail.port = 587;
  env.mail.user = 'usuario';
  env.mail.pass = 'clave';
  env.mail.from = 'ChocoBerry <correo@example.com>';

  sendMailMock.mockResolvedValue({
    messageId: '<mensaje@example.com>',
    response: '250 OK',
    responseCode: 250,
  });
});

afterAll(() => {
  env.nodeEnv = envOriginal.nodeEnv;
  Object.assign(env.mail, envOriginal.mail);
});

describe('Envío SMTP', () => {
  it('normaliza el éxito de Nodemailer al contrato del adaptador', async () => {
    const resultado = await enviarCorreo({
      to: 'laura@example.com',
      subject: 'Prueba',
      html: '<p>Prueba</p>',
      text: 'Prueba',
    });

    expect(resultado).toEqual({ ok: true, status: 250 });
    expect(sendMailMock).toHaveBeenCalledWith({
      from: env.mail.from,
      to: 'laura@example.com',
      subject: 'Prueba',
      html: '<p>Prueba</p>',
      text: 'Prueba',
    });
  });
});
