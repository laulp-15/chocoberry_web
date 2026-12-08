import { jest } from '@jest/globals';
import request from 'supertest';

const estaDisponibleMock = jest.fn(() => true);
const enviarMock = jest.fn(async () => ({ ok: true }));

jest.unstable_mockModule('../src/services/quickpyEmail.service.js', () => ({
  estaDisponible: estaDisponibleMock,
  enviarRecordatorioCarrito: enviarMock,
  default: {
    estaDisponible: estaDisponibleMock,
    enviarRecordatorioCarrito: enviarMock,
  },
}));

const { default: app } = await import('../src/app.js');
const { query } = await import('../src/config/db.js');
const { default: env } = await import('../src/config/env.js');
const {
  MOTIVO_CARRITO_MODIFICADO,
  MOTIVO_CLIENTE_NO_ELEGIBLE,
  MOTIVO_CORREO_INVALIDO,
  MOTIVO_ENVIO_EN_PROCESO,
  MOTIVO_ERROR_TEMPORAL,
  MOTIVO_LIMITE_24_HORAS,
  MOTIVO_LIMITE_DIARIO,
  MOTIVO_PEDIDO_POSTERIOR,
  MOTIVO_RECHAZO_PERMANENTE,
  MOTIVO_SIN_PRODUCTOS,
  MOTIVO_UMBRAL_SUPERADO,
  MOTIVO_YA_ENVIADO,
} = await import('../src/config/quickpy.js');

jest.setTimeout(30000);

const CLAVE = env.quickpyServiceKey;
const s = Date.now().toString().slice(-7);

const idsUsuarios = [];
const idsCarritos = [];
const idsPedidos = [];

let productoActivo;
let presentacionActiva;
let idEstadoPendiente;
let idMunicipio;

const fechaSql = (ms) =>
  new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const haceHoras = (horas) => fechaSql(Date.now() - horas * 60 * 60 * 1000);
const haceMinutos = (minutos) => fechaSql(Date.now() - minutos * 60 * 1000);
const fechaIso = (fecha) => `${fecha.replace(' ', 'T')}Z`;

async function crearCliente({
  sufijo,
  acepta = true,
  estado = true,
  idRol = 3,
  correo = null,
}) {
  const correoFinal =
    correo === null
      ? `quickpy.${s}.${sufijo}@chocoberry.com`
      : correo;

  const resultado = await query(
    `INSERT INTO usuario
       (nombres, apellidos, tipo_documento, numero_documento, correo,
        contrasena, estado, id_rol, acepta_recordatorios)
     VALUES (?, ?, 'CC', ?, ?, 'test', ?, ?, ?)`,
    [
      'Quickpy',
      `Prueba ${sufijo}`,
      `9${s}${sufijo}`,
      correoFinal,
      estado ? 1 : 0,
      idRol,
      acepta ? 1 : 0,
    ]
  );

  idsUsuarios.push(resultado.insertId);
  return { id: resultado.insertId, correo: correoFinal };
}

async function crearCarrito(idUsuario, fecha) {
  const resultado = await query(
    `INSERT INTO carrito (id_usuario, fecha_ultima_modificacion)
     VALUES (?, ?)`,
    [idUsuario, fecha]
  );

  idsCarritos.push(resultado.insertId);
  return { id: resultado.insertId, fecha };
}

async function agregarLinea(idCarrito) {
  await query(
    `INSERT INTO productoCarrito
       (id_carrito, id_producto, id_presentacion, cantidad_productos)
     VALUES (?, ?, ?, 1)`,
    [idCarrito, productoActivo, presentacionActiva]
  );
}

async function crearCarritoConProducto({
  sufijo,
  horas = 3,
  acepta = true,
  estado = true,
  idRol = 3,
  correo = null,
  conProducto = true,
}) {
  const cliente = await crearCliente({
    sufijo,
    acepta,
    estado,
    idRol,
    correo,
  });
  const carrito = await crearCarrito(cliente.id, haceHoras(horas));
  if (conProducto) await agregarLinea(carrito.id);

  return { cliente, carritoId: carrito.id, fecha: carrito.fecha };
}

async function crearRecordatorio({
  carritoId,
  idUsuario,
  correo,
  numero,
  estado,
  intentos = 0,
  fechaModificacion,
  motivo = null,
  fechaEnvio = null,
}) {
  const resultado = await query(
    `INSERT INTO recordatorioCarrito
       (id_carrito, id_usuario, numero_recordatorio, intentos,
        fecha_modificacion_carrito, estado, motivo, fecha_envio,
        correo_destinatario)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`,
    [
      carritoId,
      idUsuario,
      numero,
      intentos,
      fechaModificacion,
      estado,
      motivo,
      fechaEnvio,
      correo,
    ]
  );

  return resultado.insertId;
}

async function crearPedido(idUsuario, fecha) {
  const resultado = await query(
    `INSERT INTO pedido
       (fecha, direccion, precio_domicilio, nombre_receptor, telefono_receptor,
        id_usuario, id_estado, id_municipio)
     VALUES (?, 'Calle 1 # 2-3', 0, 'Receptor Quickpy', '3001234567', ?, ?, ?)`,
    [fecha, idUsuario, idEstadoPendiente, idMunicipio]
  );

  idsPedidos.push(resultado.insertId);
  return resultado.insertId;
}

function solicitar(body) {
  return request(app)
    .post('/api/quickpy/recordatorios')
    .set('x-quickpy-key', CLAVE)
    .send(body);
}

async function obtenerRegistro(carritoId, numero, fechaModificacion) {
  const filas = await query(
    `SELECT * FROM recordatorioCarrito
      WHERE id_carrito = ? AND numero_recordatorio = ?
        AND fecha_modificacion_carrito = ?`,
    [carritoId, numero, fechaModificacion]
  );
  return filas[0] ?? null;
}

async function contarRegistros(carritoId) {
  const filas = await query(
    'SELECT COUNT(*) AS total FROM recordatorioCarrito WHERE id_carrito = ?',
    [carritoId]
  );
  return Number(filas[0].total);
}

beforeAll(async () => {
  const productos = await query(
    `SELECT p.id
       FROM producto p
       JOIN categoria c ON c.id = p.id_categoria
      WHERE p.estado = 1 AND c.estado = 1
      ORDER BY p.id ASC
      LIMIT 1`
  );
  const presentaciones = await query(
    'SELECT id FROM presentacion WHERE estado = 1 ORDER BY id ASC LIMIT 1'
  );
  const estados = await query(
    "SELECT id FROM estadosPedido WHERE nombre = 'Pendiente' LIMIT 1"
  );
  const municipios = await query(
    'SELECT id FROM municipio WHERE estado = 1 ORDER BY id ASC LIMIT 1'
  );

  productoActivo = productos[0]?.id;
  presentacionActiva = presentaciones[0]?.id;
  idEstadoPendiente = estados[0]?.id;
  idMunicipio = municipios[0]?.id;

  expect(productoActivo).toBeGreaterThan(0);
  expect(presentacionActiva).toBeGreaterThan(0);
  expect(idEstadoPendiente).toBeGreaterThan(0);
  expect(idMunicipio).toBeGreaterThan(0);
});

beforeEach(() => {
  estaDisponibleMock.mockReset();
  estaDisponibleMock.mockReturnValue(true);
  enviarMock.mockReset();
  enviarMock.mockResolvedValue({ ok: true });
});

async function limpiarDatos() {
  for (const id of idsPedidos) {
    await query('DELETE FROM pedido WHERE id = ?', [id]);
  }
  for (const id of idsCarritos) {
    await query('DELETE FROM recordatorioCarrito WHERE id_carrito = ?', [id]);
  }
  for (const id of idsUsuarios) {
    await query('DELETE FROM recordatorioCarrito WHERE id_usuario = ?', [id]);
    await query('DELETE FROM usuario WHERE id = ?', [id]);
  }

  idsPedidos.length = 0;
  idsCarritos.length = 0;
  idsUsuarios.length = 0;
}

afterEach(limpiarDatos);

describe('QuickPy - solicitar recordatorio', () => {
  it('exige la clave de servicio y valida el cuerpo', async () => {
    const sinClave = await request(app)
      .post('/api/quickpy/recordatorios')
      .send({});
    expect(sinClave.status).toBe(401);

    const cuerpoInvalido = await solicitar({
      id_carrito: 0,
      numero_recordatorio: 4,
      fecha_modificacion_carrito: 'ayer',
    });
    expect(cuerpoInvalido.status).toBe(422);

    const umbralesInvalidos = await solicitar({
      id_carrito: 1,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: new Date().toISOString(),
      recordatorio1Horas: 5,
      recordatorio2Horas: 2,
      recordatorio3Horas: 3,
    });
    expect(umbralesInvalidos.status).toBe(422);
  });

  it('responde 503 si el adaptador de correo no está configurado y no registra nada', async () => {
    estaDisponibleMock.mockReturnValue(false);
    const { carritoId, fecha } = await crearCarritoConProducto({
      sufijo: '01',
    });

    const respuesta = await solicitar({
      id_carrito: carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(fecha),
    });

    expect(respuesta.status).toBe(503);
    expect(respuesta.body.code).toBe('QUICKPY_EMAIL_NOT_CONFIGURED');
    expect(enviarMock).not.toHaveBeenCalled();
    expect(await contarRegistros(carritoId)).toBe(0);
  });

  it('envía el recordatorio 1 y guarda el resultado (CP-27)', async () => {
    const { cliente, carritoId, fecha } = await crearCarritoConProducto({
      sufijo: '02',
      horas: 3,
    });

    const respuesta = await solicitar({
      id_carrito: carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(fecha),
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data).toEqual({
      id_carrito: carritoId,
      numero_recordatorio: 1,
      estado: 'enviado',
      motivo: null,
      limite_alcanzado: false,
    });
    expect(enviarMock).toHaveBeenCalledTimes(1);
    expect(enviarMock.mock.calls[0][0]).toMatchObject({
      idCarrito: carritoId,
      idUsuario: cliente.id,
      numero: 1,
      correo: cliente.correo,
      cliente: { correo: cliente.correo },
    });
    expect(enviarMock.mock.calls[0][0].productos).toHaveLength(1);

    const registro = await obtenerRegistro(carritoId, 1, fecha);
    expect(registro.estado).toBe('enviado');
    expect(registro.intentos).toBe(1);
    expect(registro.id_usuario).toBe(cliente.id);
    expect(registro.correo_destinatario).toBe(cliente.correo);
  });

  it('procesa una sola solicitud cuando llegan dos simultáneas para el mismo carrito', async () => {
    const { carritoId, fecha } = await crearCarritoConProducto({
      sufijo: '02b',
      horas: 3,
    });
    const cuerpo = {
      id_carrito: carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(fecha),
    };

    const respuestas = await Promise.all([solicitar(cuerpo), solicitar(cuerpo)]);

    expect(enviarMock).toHaveBeenCalledTimes(1);
    expect(
      respuestas.filter((r) => r.body.data.estado === 'enviado')
    ).toHaveLength(1);
    expect(
      respuestas.filter((r) => r.body.data.estado === 'omitido')
    ).toHaveLength(1);
    expect(await contarRegistros(carritoId)).toBe(1);
  });

  it('omite si el carrito cambió después de la consulta (CP-05)', async () => {
    const { cliente, carritoId, fecha } = await crearCarritoConProducto({
      sufijo: '03',
    });
    const fechaVieja = haceHoras(4);

    const respuesta = await solicitar({
      id_carrito: carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(fechaVieja),
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data).toMatchObject({
      id_carrito: carritoId,
      numero_recordatorio: 1,
      estado: 'omitido',
      motivo: MOTIVO_CARRITO_MODIFICADO,
    });
    expect(enviarMock).not.toHaveBeenCalled();

    const registro = await obtenerRegistro(carritoId, 1, fechaVieja);
    expect(registro.estado).toBe('omitido');
    expect(registro.motivo).toBe(MOTIVO_CARRITO_MODIFICADO);
    expect(registro.id_usuario).toBe(cliente.id);
    expect(await obtenerRegistro(carritoId, 1, fecha)).toBeNull();
  });

  it('omite si existe un pedido posterior al carrito (CP-06, RN-06)', async () => {
    const { cliente, carritoId, fecha } = await crearCarritoConProducto({
      sufijo: '04',
      horas: 3,
    });
    await crearPedido(cliente.id, haceHoras(1));

    const respuesta = await solicitar({
      id_carrito: carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(fecha),
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data.estado).toBe('omitido');
    expect(respuesta.body.data.motivo).toBe(MOTIVO_PEDIDO_POSTERIOR);
    expect(enviarMock).not.toHaveBeenCalled();

    const registro = await obtenerRegistro(carritoId, 1, fecha);
    expect(registro.estado).toBe('omitido');
    expect(registro.motivo).toBe(MOTIVO_PEDIDO_POSTERIOR);
  });

  it('omite si el cliente dejó de ser elegible o no tiene productos activos (CP-19, CP-20)', async () => {
    const noAutoriza = await crearCarritoConProducto({
      sufijo: '05',
      acepta: false,
    });
    const sinProductos = await crearCarritoConProducto({
      sufijo: '06',
      conProducto: false,
    });
    const correoInvalido = await crearCarritoConProducto({
      sufijo: '07',
      correo: 'correo-invalido',
    });

    const respuestaNoAutoriza = await solicitar({
      id_carrito: noAutoriza.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(noAutoriza.fecha),
    });
    expect(respuestaNoAutoriza.body.data.motivo).toBe(
      MOTIVO_CLIENTE_NO_ELEGIBLE
    );

    const respuestaSinProductos = await solicitar({
      id_carrito: sinProductos.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(sinProductos.fecha),
    });
    expect(respuestaSinProductos.body.data.motivo).toBe(
      MOTIVO_SIN_PRODUCTOS
    );

    const respuestaCorreo = await solicitar({
      id_carrito: correoInvalido.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(correoInvalido.fecha),
    });
    expect(respuestaCorreo.body.data.motivo).toBe(MOTIVO_CORREO_INVALIDO);

    expect(enviarMock).not.toHaveBeenCalled();
  });

  it('omite un correo con rechazo permanente aunque el carrito sea nuevo (RN-13)', async () => {
    const anterior = await crearCarritoConProducto({ sufijo: '08' });
    await crearRecordatorio({
      carritoId: anterior.carritoId,
      idUsuario: anterior.cliente.id,
      correo: anterior.cliente.correo,
      numero: 1,
      estado: 'fallido',
      intentos: 3,
      fechaModificacion: haceHoras(200),
      motivo: MOTIVO_RECHAZO_PERMANENTE,
      fechaEnvio: haceHoras(199),
    });

    await query('DELETE FROM carrito WHERE id = ?', [anterior.carritoId]);
    const nuevo = await crearCarrito(anterior.cliente.id, haceHoras(3));
    await agregarLinea(nuevo.id);

    const respuesta = await solicitar({
      id_carrito: nuevo.id,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(nuevo.fecha),
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data.estado).toBe('omitido');
    expect(respuesta.body.data.motivo).toBe(MOTIVO_RECHAZO_PERMANENTE);
    expect(enviarMock).not.toHaveBeenCalled();
  });

  it('solo los envíos con estado enviado bloquean la ventana de 24 horas (RN-09)', async () => {
    const conEnvio = await crearCarritoConProducto({
      sufijo: '09',
      horas: 73,
    });
    await crearRecordatorio({
      carritoId: conEnvio.carritoId,
      idUsuario: conEnvio.cliente.id,
      correo: conEnvio.cliente.correo,
      numero: 1,
      estado: 'enviado',
      intentos: 1,
      fechaModificacion: conEnvio.fecha,
      fechaEnvio: haceHoras(1),
    });

    const bloqueado = await solicitar({
      id_carrito: conEnvio.carritoId,
      numero_recordatorio: 2,
      fecha_modificacion_carrito: fechaIso(conEnvio.fecha),
    });
    expect(bloqueado.body.data.motivo).toBe(MOTIVO_LIMITE_24_HORAS);
    expect(enviarMock).not.toHaveBeenCalled();

    const conFallo = await crearCarritoConProducto({
      sufijo: '10',
      horas: 73,
    });
    await crearRecordatorio({
      carritoId: conFallo.carritoId,
      idUsuario: conFallo.cliente.id,
      correo: conFallo.cliente.correo,
      numero: 2,
      estado: 'fallido',
      intentos: 1,
      fechaModificacion: conFallo.fecha,
      motivo: MOTIVO_ERROR_TEMPORAL,
      fechaEnvio: haceHoras(1),
    });

    const permitido = await solicitar({
      id_carrito: conFallo.carritoId,
      numero_recordatorio: 2,
      fecha_modificacion_carrito: fechaIso(conFallo.fecha),
    });
    expect(permitido.body.data.estado).toBe('enviado');
    expect(enviarMock).toHaveBeenCalledTimes(1);

    const registro = await obtenerRegistro(conFallo.carritoId, 2, conFallo.fecha);
    expect(registro.intentos).toBe(2);
  });

  it('procesa solo el umbral actual y rechaza umbrales no alcanzados (CP-34, CP-35)', async () => {
    const enUmbral2 = await crearCarritoConProducto({
      sufijo: '11',
      horas: 73,
    });

    const menor = await solicitar({
      id_carrito: enUmbral2.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(enUmbral2.fecha),
    });
    expect(menor.status).toBe(200);
    expect(menor.body.data).toMatchObject({
      estado: 'omitido',
      motivo: MOTIVO_UMBRAL_SUPERADO,
    });
    expect(await contarRegistros(enUmbral2.carritoId)).toBe(0);

    const mayor = await solicitar({
      id_carrito: enUmbral2.carritoId,
      numero_recordatorio: 3,
      fecha_modificacion_carrito: fechaIso(enUmbral2.fecha),
    });
    expect(mayor.status).toBe(409);
    expect(mayor.body.code).toBe('UMBRAL_NO_ALCANZADO');
    expect(await contarRegistros(enUmbral2.carritoId)).toBe(0);

    const exacto = await solicitar({
      id_carrito: enUmbral2.carritoId,
      numero_recordatorio: 2,
      fecha_modificacion_carrito: fechaIso(enUmbral2.fecha),
    });
    expect(exacto.body.data.estado).toBe('enviado');
    expect(exacto.body.data.numero_recordatorio).toBe(2);
    expect(enviarMock).toHaveBeenCalledTimes(1);

    const registro1 = await obtenerRegistro(
      enUmbral2.carritoId,
      1,
      enUmbral2.fecha
    );
    expect(registro1.estado).toBe('omitido');
    expect(registro1.motivo).toBe(MOTIVO_UMBRAL_SUPERADO);
  });

  it('envía el umbral 3 a los 5 días (CP-35)', async () => {
    const { carritoId, fecha } = await crearCarritoConProducto({
      sufijo: '12',
      horas: 121,
    });

    const respuesta = await solicitar({
      id_carrito: carritoId,
      numero_recordatorio: 3,
      fecha_modificacion_carrito: fechaIso(fecha),
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data.estado).toBe('enviado');
    expect(respuesta.body.data.numero_recordatorio).toBe(3);
  });

  it('respeta pendientes recientes y reintenta pendientes vencidos', async () => {
    const reciente = await crearCarritoConProducto({ sufijo: '13' });
    await crearRecordatorio({
      carritoId: reciente.carritoId,
      idUsuario: reciente.cliente.id,
      correo: reciente.cliente.correo,
      numero: 1,
      estado: 'pendiente',
      intentos: 1,
      fechaModificacion: reciente.fecha,
      fechaEnvio: haceMinutos(10),
    });

    const enProceso = await solicitar({
      id_carrito: reciente.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(reciente.fecha),
    });
    expect(enProceso.body.data.motivo).toBe(MOTIVO_ENVIO_EN_PROCESO);
    expect(enviarMock).not.toHaveBeenCalled();

    const vencido = await crearCarritoConProducto({ sufijo: '14' });
    await crearRecordatorio({
      carritoId: vencido.carritoId,
      idUsuario: vencido.cliente.id,
      correo: vencido.cliente.correo,
      numero: 1,
      estado: 'pendiente',
      intentos: 1,
      fechaModificacion: vencido.fecha,
      fechaEnvio: haceMinutos(31),
    });

    const reintento = await solicitar({
      id_carrito: vencido.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(vencido.fecha),
    });
    expect(reintento.body.data.estado).toBe('enviado');
    expect(enviarMock).toHaveBeenCalledTimes(1);

    const registroVencido = await obtenerRegistro(
      vencido.carritoId,
      1,
      vencido.fecha
    );
    expect(registroVencido.intentos).toBe(2);
  });

  it('marca como fallido un pendiente vencido que agotó los intentos', async () => {
    const { cliente, carritoId, fecha } = await crearCarritoConProducto({
      sufijo: '15',
    });
    await crearRecordatorio({
      carritoId,
      idUsuario: cliente.id,
      correo: cliente.correo,
      numero: 1,
      estado: 'pendiente',
      intentos: 3,
      fechaModificacion: fecha,
      fechaEnvio: haceMinutos(31),
    });

    const respuesta = await solicitar({
      id_carrito: carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(fecha),
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data).toMatchObject({
      estado: 'fallido',
      motivo: MOTIVO_ERROR_TEMPORAL,
    });
    expect(enviarMock).not.toHaveBeenCalled();

    const registro = await obtenerRegistro(carritoId, 1, fecha);
    expect(registro.estado).toBe('fallido');
    expect(registro.motivo).toBe(MOTIVO_ERROR_TEMPORAL);
  });

  it('no reenvía registros terminales del mismo ciclo', async () => {
    const enviado = await crearCarritoConProducto({ sufijo: '16' });
    await crearRecordatorio({
      carritoId: enviado.carritoId,
      idUsuario: enviado.cliente.id,
      correo: enviado.cliente.correo,
      numero: 1,
      estado: 'enviado',
      intentos: 1,
      fechaModificacion: enviado.fecha,
      fechaEnvio: haceHoras(1),
    });

    const respuestaEnviado = await solicitar({
      id_carrito: enviado.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(enviado.fecha),
    });
    expect(respuestaEnviado.body.data.motivo).toBe(MOTIVO_YA_ENVIADO);

    const omitido = await crearCarritoConProducto({ sufijo: '17' });
    await crearRecordatorio({
      carritoId: omitido.carritoId,
      idUsuario: omitido.cliente.id,
      correo: omitido.cliente.correo,
      numero: 1,
      estado: 'omitido',
      intentos: 0,
      fechaModificacion: omitido.fecha,
      motivo: MOTIVO_SIN_PRODUCTOS,
      fechaEnvio: haceMinutos(5),
    });

    const respuestaOmitido = await solicitar({
      id_carrito: omitido.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(omitido.fecha),
    });
    expect(respuestaOmitido.body.data.motivo).toBe(MOTIVO_SIN_PRODUCTOS);

    const agotado = await crearCarritoConProducto({ sufijo: '18' });
    await crearRecordatorio({
      carritoId: agotado.carritoId,
      idUsuario: agotado.cliente.id,
      correo: agotado.cliente.correo,
      numero: 1,
      estado: 'fallido',
      intentos: 3,
      fechaModificacion: agotado.fecha,
      motivo: MOTIVO_ERROR_TEMPORAL,
      fechaEnvio: haceHoras(1),
    });

    const respuestaAgotado = await solicitar({
      id_carrito: agotado.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(agotado.fecha),
    });
    expect(respuestaAgotado.body.data).toMatchObject({
      estado: 'fallido',
      motivo: MOTIVO_ERROR_TEMPORAL,
    });

    expect(enviarMock).not.toHaveBeenCalled();
  });

  it('revierte el registro nuevo cuando el proveedor alcanzó el límite diario', async () => {
    enviarMock.mockResolvedValue({ ok: false, limite_alcanzado: true });
    const { carritoId, fecha } = await crearCarritoConProducto({
      sufijo: '19',
    });

    const respuesta = await solicitar({
      id_carrito: carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(fecha),
    });

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data).toMatchObject({
      estado: 'omitido',
      motivo: MOTIVO_LIMITE_DIARIO,
      limite_alcanzado: true,
    });
    expect(await contarRegistros(carritoId)).toBe(0);
  });

  it('restaura el registro previo cuando el proveedor alcanzó el límite diario', async () => {
    const { cliente, carritoId, fecha } = await crearCarritoConProducto({
      sufijo: '20',
    });
    const fechaEnvio = haceHoras(1);
    await crearRecordatorio({
      carritoId,
      idUsuario: cliente.id,
      correo: cliente.correo,
      numero: 1,
      estado: 'fallido',
      intentos: 2,
      fechaModificacion: fecha,
      motivo: MOTIVO_ERROR_TEMPORAL,
      fechaEnvio,
    });

    const antes = await obtenerRegistro(carritoId, 1, fecha);

    enviarMock.mockResolvedValue({ ok: false, limite_alcanzado: true });
    const respuesta = await solicitar({
      id_carrito: carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(fecha),
    });

    expect(respuesta.body.data.motivo).toBe(MOTIVO_LIMITE_DIARIO);

    const registro = await obtenerRegistro(carritoId, 1, fecha);
    expect(registro.estado).toBe('fallido');
    expect(registro.intentos).toBe(2);
    expect(registro.motivo).toBe(MOTIVO_ERROR_TEMPORAL);
    expect(new Date(registro.fecha_envio).getTime()).toBe(
      new Date(antes.fecha_envio).getTime()
    );
  });

  it('registra un fallo temporal o permanente según la respuesta del proveedor (RN-13)', async () => {
    const temporal = await crearCarritoConProducto({ sufijo: '21' });
    enviarMock.mockRejectedValueOnce(new Error('proveedor caído'));

    const respuestaTemporal = await solicitar({
      id_carrito: temporal.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(temporal.fecha),
    });
    expect(respuestaTemporal.body.data).toMatchObject({
      estado: 'fallido',
      motivo: MOTIVO_ERROR_TEMPORAL,
    });

    const permanente = await crearCarritoConProducto({ sufijo: '22' });
    enviarMock.mockResolvedValueOnce({ ok: false, permanente: true });

    const respuestaPermanente = await solicitar({
      id_carrito: permanente.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(permanente.fecha),
    });
    expect(respuestaPermanente.body.data).toMatchObject({
      estado: 'fallido',
      motivo: MOTIVO_RECHAZO_PERMANENTE,
    });

    const registro = await obtenerRegistro(
      permanente.carritoId,
      1,
      permanente.fecha
    );
    expect(registro.estado).toBe('fallido');
    expect(registro.motivo).toBe(MOTIVO_RECHAZO_PERMANENTE);

    const segundoIntento = await solicitar({
      id_carrito: permanente.carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: fechaIso(permanente.fecha),
    });
    expect(segundoIntento.body.data.estado).toBe('omitido');
    expect(segundoIntento.body.data.motivo).toBe(MOTIVO_RECHAZO_PERMANENTE);
    expect(enviarMock).toHaveBeenCalledTimes(2);
  });
});
