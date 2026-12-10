import env from '../src/config/env.js';
import {
  PROPOSITO_TOKEN_BAJA,
  RUTA_BAJA_RECORDATORIOS,
} from '../src/config/quickpy.js';
import {
  crearTokenBaja,
  enlaceBajaRecordatorios,
  verificarTokenBaja,
} from '../src/services/quickpyBajaToken.service.js';

describe('Token de baja de QuickPy', () => {
  const secretoAnterior = env.quickpyUnsubscribeSecret;

  beforeAll(() => {
    env.quickpyUnsubscribeSecret = 'secreto-de-prueba-para-baja';
  });

  afterAll(() => {
    env.quickpyUnsubscribeSecret = secretoAnterior;
  });

  it('firma un token con el cliente y el propósito, sin datos personales', () => {
    const token = crearTokenBaja({ idUsuario: 7 });
    const [, payloadBase64] = token.split('.');
    const payload = JSON.parse(
      Buffer.from(payloadBase64, 'base64url').toString('utf8')
    );

    expect(token.split('.')).toHaveLength(3);
    expect(payload).toMatchObject({
      v: 1,
      idUsuario: 7,
      proposito: PROPOSITO_TOKEN_BAJA,
    });
    expect(payload).not.toHaveProperty('correo');
    expect(payload).not.toHaveProperty('nombres');
  });

  it('verifica un token válido', () => {
    const token = crearTokenBaja({ idUsuario: 7 });

    expect(verificarTokenBaja(token)).toEqual({
      idUsuario: 7,
      proposito: PROPOSITO_TOKEN_BAJA,
    });
  });

  it('rechaza un token alterado o con firma inválida', () => {
    const token = crearTokenBaja({ idUsuario: 7 });
    const [version, payload, firma] = token.split('.');
    // Cambia el primer carácter: el último puede compartir bits de relleno
    // y decodificar a los mismos bytes, haciendo la prueba intermitente.
    const firmaAlterada =
      (firma[0] === 'A' ? 'B' : 'A') + firma.slice(1);
    const otroPayload = Buffer.from(
      JSON.stringify({
        v: 1,
        idUsuario: 99,
        proposito: PROPOSITO_TOKEN_BAJA,
        iat: Date.now(),
      }),
      'utf8'
    ).toString('base64url');

    expect(verificarTokenBaja(`${version}.${payload}.${firmaAlterada}`)).toBeNull();
    expect(verificarTokenBaja(`${version}.${otroPayload}.${firma}`)).toBeNull();
    expect(verificarTokenBaja('token-invalido')).toBeNull();
    expect(verificarTokenBaja('')).toBeNull();
  });

  it('genera el enlace del frontend con la ruta acordada', () => {
    const token = crearTokenBaja({ idUsuario: 7 });
    const enlace = enlaceBajaRecordatorios(token);

    expect(enlace).toContain(
      `${String(env.frontendUrl).replace(/\/+$/, '')}${RUTA_BAJA_RECORDATORIOS}?token=`
    );
    expect(enlace).toContain(encodeURIComponent(token));
  });

  it('rechaza un id de usuario inválido', () => {
    expect(() => crearTokenBaja({ idUsuario: 0 })).toThrow();
    expect(() => crearTokenBaja({ idUsuario: 'abc' })).toThrow();
  });
});
