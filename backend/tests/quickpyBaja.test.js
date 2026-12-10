import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import { query } from '../src/config/db.js';
import { crearTokenBaja } from '../src/services/quickpyBajaToken.service.js';

jest.setTimeout(30000);

const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
const idsUsuarios = [];
const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`.slice(-10);

const fechaMs = (valor) => new Date(valor).getTime();

async function crearCliente(sufijo, acepta = 1) {
  const correo = `baja.${s}.${sufijo}@chocoberry.com`;
  const resultado = await query(
    `INSERT INTO usuario
       (nombres, apellidos, tipo_documento, numero_documento, correo,
        contrasena, estado, id_rol, acepta_recordatorios,
        fecha_cambio_recordatorios)
     VALUES (?, ?, 'CC', ?, ?, 'test', 1, 3, ?, UTC_TIMESTAMP())`,
    ['Baja', 'Prueba', `8${s}${sufijo}`, correo, acepta]
  );

  const id = resultado.insertId;
  idsUsuarios.push(id);
  return { id, correo, nombres: 'Baja' };
}

async function obtenerPreferencia(id) {
  const filas = await query(
    `SELECT acepta_recordatorios, fecha_cambio_recordatorios
       FROM usuario
      WHERE id = ?`,
    [id]
  );
  return filas[0] ?? null;
}

function alterarToken(token) {
  const [version, payload, firma] = token.split('.');
  // Cambia el primer carácter: el último puede compartir bits de relleno
  // y decodificar a los mismos bytes, haciendo la prueba intermitente.
  const firmaAlterada =
    (firma[0] === 'A' ? 'B' : 'A') + firma.slice(1);
  return `${version}.${payload}.${firmaAlterada}`;
}

afterEach(async () => {
  for (const id of idsUsuarios.splice(0)) {
    await query('DELETE FROM usuario WHERE id = ?', [id]);
  }
});

describe('Baja de recordatorios con token firmado', () => {
  it('exige token en GET y POST', async () => {
    const get = await request(app).get('/api/recordatorios/baja');
    const post = await request(app).post('/api/recordatorios/baja').send({});

    expect(get.status).toBe(422);
    expect(post.status).toBe(422);
  });

  it('GET valida el token sin cambiar la preferencia', async () => {
    const cliente = await crearCliente('1', 1);
    const token = crearTokenBaja({ idUsuario: cliente.id });

    const res = await request(app)
      .get('/api/recordatorios/baja')
      .query({ token });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ valido: true });

    const preferencia = await obtenerPreferencia(cliente.id);
    expect(Boolean(preferencia.acepta_recordatorios)).toBe(true);
  });

  it('rechaza un token alterado sin cambiar la preferencia', async () => {
    const cliente = await crearCliente('2', 1);
    const token = alterarToken(crearTokenBaja({ idUsuario: cliente.id }));

    const get = await request(app)
      .get('/api/recordatorios/baja')
      .query({ token });
    const post = await request(app)
      .post('/api/recordatorios/baja')
      .send({ token });

    expect(get.status).toBe(400);
    expect(post.status).toBe(400);

    const preferencia = await obtenerPreferencia(cliente.id);
    expect(Boolean(preferencia.acepta_recordatorios)).toBe(true);
  });

  it('POST confirma la baja y no devuelve datos personales', async () => {
    const cliente = await crearCliente('3', 1);
    const token = crearTokenBaja({ idUsuario: cliente.id });

    const res = await request(app)
      .post('/api/recordatorios/baja')
      .send({ token });

    expect(res.status).toBe(200);
    expect(res.body.data).toEqual({ bajaConfirmada: true });
    expect(JSON.stringify(res.body)).not.toContain(cliente.correo);
    expect(JSON.stringify(res.body)).not.toContain(cliente.nombres);

    const preferencia = await obtenerPreferencia(cliente.id);
    expect(Boolean(preferencia.acepta_recordatorios)).toBe(false);
    expect(preferencia.fecha_cambio_recordatorios).toBeTruthy();
  });

  it('no cambia la fecha si el cliente ya estaba dado de baja', async () => {
    const cliente = await crearCliente('4', 1);
    const token = crearTokenBaja({ idUsuario: cliente.id });

    await request(app).post('/api/recordatorios/baja').send({ token });
    const antes = await obtenerPreferencia(cliente.id);

    await esperar(1100);
    const res = await request(app)
      .post('/api/recordatorios/baja')
      .send({ token });
    const despues = await obtenerPreferencia(cliente.id);

    expect(res.status).toBe(200);
    expect(fechaMs(despues.fecha_cambio_recordatorios)).toBe(
      fechaMs(antes.fecha_cambio_recordatorios)
    );
  });

  it('solo cambia la preferencia del cliente dueño del token', async () => {
    const cliente = await crearCliente('5', 1);
    const otroCliente = await crearCliente('6', 1);
    const token = crearTokenBaja({ idUsuario: cliente.id });

    const res = await request(app)
      .post('/api/recordatorios/baja')
      .send({ token });

    expect(res.status).toBe(200);

    const preferencia = await obtenerPreferencia(cliente.id);
    const preferenciaOtro = await obtenerPreferencia(otroCliente.id);
    expect(Boolean(preferencia.acepta_recordatorios)).toBe(false);
    expect(Boolean(preferenciaOtro.acepta_recordatorios)).toBe(true);
  });

  it('rechaza el token si el cliente ya no existe', async () => {
    const cliente = await crearCliente('7', 1);
    const token = crearTokenBaja({ idUsuario: cliente.id });
    await query('DELETE FROM usuario WHERE id = ?', [cliente.id]);

    const get = await request(app)
      .get('/api/recordatorios/baja')
      .query({ token });
    const post = await request(app)
      .post('/api/recordatorios/baja')
      .send({ token });

    expect(get.status).toBe(400);
    expect(post.status).toBe(400);
  });
});
