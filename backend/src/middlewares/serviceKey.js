import { createHash, timingSafeEqual } from 'node:crypto';
import env from '../config/env.js';
import { UnauthorizedError } from '../errors/index.js';

export const QUICKPY_KEY_HEADER = 'x-quickpy-key';

const hash = (value) => createHash('sha256').update(String(value)).digest();

export const verifyQuickpyKey = (req, res, next) => {
  const esperada = env.quickpyServiceKey;
  const recibida = req.get(QUICKPY_KEY_HEADER);

  if (!esperada || !recibida) {
    return next(new UnauthorizedError('No autorizado.'));
  }

  if (!timingSafeEqual(hash(esperada), hash(recibida))) {
    return next(new UnauthorizedError('No autorizado.'));
  }

  return next();
};

export default verifyQuickpyKey;
