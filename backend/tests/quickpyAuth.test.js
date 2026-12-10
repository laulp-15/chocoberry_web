import express from 'express';
import request from 'supertest';
import env from '../src/config/env.js';
import errorHandler from '../src/middlewares/errorHandler.js';
import verifyQuickpyKey, { QUICKPY_KEY_HEADER } from '../src/middlewares/serviceKey.js';

const CLAVE_VALIDA = env.quickpyServiceKey;

const construirApp = () => {
  const app = express();
  app.get('/quickpy/protegido', verifyQuickpyKey, (req, res) =>
    res.status(200).json({ success: true, data: { ok: true } })
  );
  app.use(errorHandler);
  return app;
};

describe('Middleware - clave de servicio QuickPy', () => {
  const app = construirApp();

  it('rechaza una solicitud sin clave y no devuelve datos', async () => {
    const res = await request(app).get('/quickpy/protegido');

    expect(res.status).toBe(401);
    expect(res.body).toEqual({
      success: false,
      message: 'No autorizado.',
      data: null,
      code: 'UNAUTHORIZED',
    });
  });

  it('rechaza una clave incorrecta y no devuelve datos', async () => {
    const res = await request(app)
      .get('/quickpy/protegido')
      .set(QUICKPY_KEY_HEADER, 'clave-incorrecta');

    expect(res.status).toBe(401);
    expect(res.body.success).toBe(false);
    expect(res.body.data).toBeNull();
    expect(res.body.message).toBe('No autorizado.');
  });

  it('permite una solicitud con la clave correcta', async () => {
    const res = await request(app)
      .get('/quickpy/protegido')
      .set(QUICKPY_KEY_HEADER, CLAVE_VALIDA);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ success: true, data: { ok: true } });
  });
});
