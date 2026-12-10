import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import env from '../src/config/env.js';
import { MOTIVO_RECHAZO_PERMANENTE } from '../src/config/quickpy.js';
import { query, withTransaction } from '../src/config/db.js';
import * as recordatorioCarritoModel from '../src/models/recordatorioCarrito.model.js';

jest.setTimeout(30000);

const CLAVE = env.quickpyServiceKey;
const s = Date.now().toString().slice(-7);
const MINUTO_MS = 60 * 1000;
const HORA_MS = 60 * MINUTO_MS;
const DIA_MS = 24 * HORA_MS;

const idsUsuarios = [];
const idsCarritos = [];
const idsPedidos = [];

let productoActivo;
let presentacionActiva;
let idEstadoPendiente;
let idMunicipio;

const fechaSql = (ms) =>
  new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const haceDias = (dias) => fechaSql(Date.now() - dias * DIA_MS);

async function crearCliente({ sufijo, correo = null }) {
  const correoFinal =
    correo === null
      ? `quickpy.limpieza.${s}.${sufijo}@chocoberry.com`
      : correo;

  const resultado = await query(
    `INSERT INTO usuario
       (nombres, apellidos, tipo_documento, numero_documento, correo,
        contrasena, estado, id_rol, acepta_recordatorios)
     VALUES (?, ?, 'CC', ?, ?, 'test', 1, 3, 1)`,
    [
      'Quickpy',
      `Limpieza ${sufijo}`,
      `7${s}${sufijo}`,
      correoFinal,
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

async function crearRecordatorio({
  carritoId,
  idUsuario,
  correo,
  numero,
  estado,
  motivo = null,
  fechaModificacion,
}) {
  const resultado = await query(
    `INSERT INTO recordatorioCarrito
       (id_carrito, id_usuario, numero_recordatorio, intentos,
        fecha_modificacion_carrito, estado, motivo, fecha_envio,
        correo_destinatario)
     VALUES (?, ?, ?, 0, ?, ?, ?, NULL, ?)`,
    [carritoId, idUsuario, numero, fechaModificacion, estado, motivo, correo]
  );

  return resultado.insertId;
}

async function crearPedido(idUsuario) {
  const resultado = await query(
    `INSERT INTO pedido
       (fecha, direccion, precio_domicilio, nombre_receptor, telefono_receptor,
        id_usuario, id_estado, id_municipio)
     VALUES (?, 'Calle 1 # 2-3', 0, 'Receptor Quickpy', '3001234567', ?, ?, ?)`,
    [fechaSql(Date.now()), idUsuario, idEstadoPendiente, idMunicipio]
  );

  idsPedidos.push(resultado.insertId);
  return resultado.insertId;
}

function limpiar(body) {
  const peticion = request(app)
    .post('/api/quickpy/carritos/limpiar')
    .set('x-quickpy-key', CLAVE);

  return body === undefined ? peticion : peticion.send(body);
}

async function existeCarrito(id) {
  const filas = await query('SELECT 1 AS existe FROM carrito WHERE id = ?', [
    id,
  ]);
  return filas.length > 0;
}

async function contarLineas(idCarrito) {
  const filas = await query(
    'SELECT COUNT(*) AS total FROM productoCarrito WHERE id_carrito = ?',
    [idCarrito]
  );
  return Number(filas[0].total);
}

async function contarCarritos() {
  const filas = await query('SELECT COUNT(*) AS total FROM carrito');
  return Number(filas[0].total);
}

async function obtenerRecordatorio(id) {
  const filas = await query(
    'SELECT * FROM recordatorioCarrito WHERE id = ?',
    [id]
  );
  return filas[0] ?? null;
}

async function contarPedidos(id) {
  const filas = await query('SELECT COUNT(*) AS total FROM pedido WHERE id = ?', [
    id,
  ]);
  return Number(filas[0].total);
}

async function limpiarDatos() {
  for (const id of idsPedidos) {
    await query('DELETE FROM pedido WHERE id = ?', [id]);
  }
  for (const id of idsUsuarios) {
    await query('DELETE FROM recordatorioCarrito WHERE id_usuario = ?', [id]);
  }
  for (const id of idsCarritos) {
    await query('DELETE FROM carrito WHERE id = ?', [id]);
  }
  for (const id of idsUsuarios) {
    await query('DELETE FROM usuario WHERE id = ?', [id]);
  }

  idsPedidos.length = 0;
  idsCarritos.length = 0;
  idsUsuarios.length = 0;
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

afterEach(limpiarDatos);

describe('QuickPy - limpieza de carritos inactivos', () => {
  it('rechaza solicitudes sin clave o con clave inválida', async () => {
    const sinClave = await request(app)
      .post('/api/quickpy/carritos/limpiar')
      .send({});

    const claveInvalida = await request(app)
      .post('/api/quickpy/carritos/limpiar')
      .set('x-quickpy-key', 'incorrecta')
      .send({});

    expect(sinClave.status).toBe(401);
    expect(claveInvalida.status).toBe(401);
  });

  it('rechaza dias_retencion fuera del rango permitido', async () => {
    for (const valor of [0, -1, 1.5, 366, 'abc']) {
      const respuesta = await limpiar({ dias_retencion: valor });

      expect(respuesta.status).toBe(422);
      expect(respuesta.body.success).toBe(false);
    }

    const enElMaximo = await limpiar({ dias_retencion: 365 });
    expect(enElMaximo.status).toBe(200);
  });

  it('usa 14 días por defecto con body vacío y devuelve solo el conteo', async () => {
    const clienteAntiguo = await crearCliente({ sufijo: 'd1' });
    const antiguo = await crearCarrito(clienteAntiguo.id, haceDias(15));
    await agregarLinea(antiguo.id);

    const clienteReciente = await crearCliente({ sufijo: 'd2' });
    const reciente = await crearCarrito(clienteReciente.id, haceDias(13));

    const antes = await contarCarritos();
    const respuesta = await limpiar();
    const despues = await contarCarritos();

    expect(respuesta.status).toBe(200);
    expect(respuesta.body.data).toEqual({
      carritos_eliminados: antes - despues,
    });
    expect(await existeCarrito(antiguo.id)).toBe(false);
    expect(await contarLineas(antiguo.id)).toBe(0);
    expect(await existeCarrito(reciente.id)).toBe(true);
  });

  it('aplica el borde estricto de más de 14 días', async () => {
    const clienteViejo = await crearCliente({ sufijo: 'b1' });
    const viejo = await crearCarrito(
      clienteViejo.id,
      fechaSql(Date.now() - 14 * DIA_MS - HORA_MS)
    );

    const clienteJusto = await crearCliente({ sufijo: 'b2' });
    const justo = await crearCarrito(
      clienteJusto.id,
      fechaSql(Date.now() - 14 * DIA_MS + HORA_MS)
    );

    const respuesta = await limpiar({});

    expect(respuesta.status).toBe(200);
    expect(await existeCarrito(viejo.id)).toBe(false);
    expect(await existeCarrito(justo.id)).toBe(true);
  });

  it('acepta un plazo de conservación personalizado', async () => {
    const cliente = await crearCliente({ sufijo: 'p1' });
    const carrito = await crearCarrito(cliente.id, haceDias(20));

    const respuesta = await limpiar({ dias_retencion: 30 });

    expect(respuesta.status).toBe(200);
    expect(await existeCarrito(carrito.id)).toBe(true);
  });

  it('no afecta los pedidos existentes', async () => {
    const cliente = await crearCliente({ sufijo: 'o1' });
    const carrito = await crearCarrito(cliente.id, haceDias(15));
    const idPedido = await crearPedido(cliente.id);

    const respuesta = await limpiar();

    expect(respuesta.status).toBe(200);
    expect(await existeCarrito(carrito.id)).toBe(false);
    expect(await contarPedidos(idPedido)).toBe(1);
  });

  it('conserva el rechazo permanente al eliminar el carrito', async () => {
    const cliente = await crearCliente({ sufijo: 'r1' });
    const carrito = await crearCarrito(cliente.id, haceDias(15));
    await agregarLinea(carrito.id);

    const idRecordatorio = await crearRecordatorio({
      carritoId: carrito.id,
      idUsuario: cliente.id,
      correo: cliente.correo,
      numero: 1,
      estado: 'fallido',
      motivo: MOTIVO_RECHAZO_PERMANENTE,
      fechaModificacion: haceDias(15),
    });

    const respuesta = await limpiar();

    expect(respuesta.status).toBe(200);
    expect(await existeCarrito(carrito.id)).toBe(false);
    expect(await contarLineas(carrito.id)).toBe(0);

    const registro = await obtenerRecordatorio(idRecordatorio);
    expect(registro).not.toBeNull();
    expect(registro.id_carrito).toBeNull();
    expect(registro.id_usuario).toBe(cliente.id);
    expect(registro.correo_destinatario).toBe(cliente.correo);
    expect(registro.estado).toBe('fallido');
    expect(registro.motivo).toBe(MOTIVO_RECHAZO_PERMANENTE);

    const sigueVigente = await withTransaction((conexion) =>
      recordatorioCarritoModel.existeRechazoPermanente(
        conexion,
        cliente.id,
        cliente.correo,
        MOTIVO_RECHAZO_PERMANENTE
      )
    );

    expect(sigueVigente).toBe(true);
  });
});
