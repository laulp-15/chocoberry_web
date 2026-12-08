import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';

jest.setTimeout(30000);

const ADMIN = { correo: 'admin@chocoberry.com', contrasena: 'Admin123!' };
const CLAVE = 'Segura123!';
const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Preferencia de recordatorios', () => {
  let tokenAdmin;
  let tokenCliente;
  let clienteId;
  let correoCliente;
  let fechaInicial;

  const clientes = [];
  const s = `${Date.now()}${Math.floor(Math.random() * 1000)}`.slice(-10);

  const correo = (n) => `recordatorios.${s}.${n}@chocoberry.com`;
  const documento = (n) => `9${s}${n}`;

  const payload = (n, extra = {}) => ({
    nombres: 'Cliente',
    apellidos: 'Recordatorios',
    tipoDocumento: 'CC',
    numeroDocumento: documento(n),
    correo: correo(n),
    contrasena: CLAVE,
    telefono: '300 123 4567',
    direccion: 'Calle 10 #43-12',
    ...extra,
  });

  const auth = (peticion, token = tokenAdmin) =>
    peticion.set('Authorization', `Bearer ${token}`);

  const registrar = async (n, extra = {}) => {
    const res = await request(app).post('/api/auth/register').send(payload(n, extra));
    if (res.status === 201) clientes.push(res.body.data.id);
    return res;
  };

  const iniciarSesion = async (n) => {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ correo: correo(n), contrasena: CLAVE });
    expect(res.status).toBe(200);
    return res.body.data.token;
  };

  beforeAll(async () => {
    const res = await request(app).post('/api/auth/login').send(ADMIN);
    tokenAdmin = res.body?.data?.token;
  });

  afterAll(async () => {
    for (const id of [...clientes].reverse()) {
      if (id) await auth(request(app).delete(`/api/usuarios/${id}`));
    }
  });

  it('PATCH /api/auth/me/recordatorios sin token devuelve 401', async () => {
    const res = await request(app)
      .patch('/api/auth/me/recordatorios')
      .send({ aceptaRecordatorios: true });

    expect(res.status).toBe(401);
  });

  it('registra un cliente con la preferencia marcada y guarda la fecha', async () => {
    const res = await registrar(1, { aceptaRecordatorios: true });

    expect(res.status).toBe(201);
    expect(res.body.data.aceptaRecordatorios).toBe(true);
    expect(res.body.data.fechaCambioRecordatorios).toBeTruthy();

    clienteId = res.body.data.id;
    correoCliente = res.body.data.correo;
    fechaInicial = res.body.data.fechaCambioRecordatorios;
    tokenCliente = await iniciarSesion(1);

    const me = await auth(request(app).get('/api/auth/me'), tokenCliente);
    expect(me.status).toBe(200);
    expect(me.body.data.aceptaRecordatorios).toBe(true);
    expect(me.body.data.fechaCambioRecordatorios).toBe(fechaInicial);
  });

  it('actualiza la preferencia y la fecha cuando el valor cambia', async () => {
    await esperar(1100);

    const res = await auth(
      request(app).patch('/api/auth/me/recordatorios').send({ aceptaRecordatorios: false }),
      tokenCliente
    );

    expect(res.status).toBe(200);
    expect(res.body.data.aceptaRecordatorios).toBe(false);
    expect(new Date(res.body.data.fechaCambioRecordatorios).getTime()).toBeGreaterThan(
      new Date(fechaInicial).getTime()
    );
  });

  it('no cambia la fecha si la preferencia recibe el mismo valor', async () => {
    const antes = await auth(
      request(app).patch('/api/auth/me/recordatorios').send({ aceptaRecordatorios: false }),
      tokenCliente
    );

    await esperar(1100);

    const despues = await auth(
      request(app).patch('/api/auth/me/recordatorios').send({ aceptaRecordatorios: false }),
      tokenCliente
    );

    expect(despues.status).toBe(200);
    expect(despues.body.data.aceptaRecordatorios).toBe(false);
    expect(despues.body.data.fechaCambioRecordatorios).toBe(
      antes.body.data.fechaCambioRecordatorios
    );
  });

  it('el administrador no puede cambiar la preferencia desde usuarios', async () => {
    const res = await auth(
      request(app).put(`/api/usuarios/${clienteId}`).send({ aceptaRecordatorios: true })
    );

    expect(res.status).toBe(200);
    expect(res.body.data.aceptaRecordatorios).toBe(false);

    const me = await auth(request(app).get('/api/auth/me'), tokenCliente);
    expect(me.body.data.aceptaRecordatorios).toBe(false);
  });

  it('rechaza una preferencia que no sea booleana', async () => {
    const res = await auth(
      request(app).patch('/api/auth/me/recordatorios').send({ aceptaRecordatorios: 'si' }),
      tokenCliente
    );

    expect(res.status).toBe(422);
  });

  it('registra false cuando se envía desmarcada y false por defecto', async () => {
    const desmarcada = await registrar(2, { aceptaRecordatorios: false });
    const omitida = await registrar(3);

    expect(desmarcada.status).toBe(201);
    expect(desmarcada.body.data.aceptaRecordatorios).toBe(false);
    expect(desmarcada.body.data.fechaCambioRecordatorios).toBeTruthy();

    expect(omitida.status).toBe(201);
    expect(omitida.body.data.aceptaRecordatorios).toBe(false);
    expect(omitida.body.data.fechaCambioRecordatorios).toBeTruthy();
    expect(correoCliente).toBe(correo(1));
  });
});
