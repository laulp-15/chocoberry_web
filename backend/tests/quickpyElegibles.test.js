import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import env from '../src/config/env.js';
import { query } from '../src/config/db.js';

jest.setTimeout(30000);

const CLAVE = env.quickpyServiceKey;
const s = Date.now().toString().slice(-7);

const idsUsuarios = [];
const idsCarritos = [];
const idsPedidos = [];
const idsProductos = [];
const idsPresentaciones = [];
const idsCategorias = [];

let productoActivo;
let presentacionActiva;
let idEstadoPendiente;
let idMunicipio;

const fechaSql = (ms) =>
  new Date(ms).toISOString().slice(0, 19).replace('T', ' ');
const haceHoras = (horas) => fechaSql(Date.now() - horas * 60 * 60 * 1000);
const haceMinutos = (minutos) => fechaSql(Date.now() - minutos * 60 * 1000);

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
      `8${s}${sufijo}`,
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

async function agregarLinea(
  idCarrito,
  idProducto = productoActivo,
  idPresentacion = presentacionActiva
) {
  await query(
    `INSERT INTO productoCarrito
       (id_carrito, id_producto, id_presentacion, cantidad_productos)
     VALUES (?, ?, ?, 1)`,
    [idCarrito, idProducto, idPresentacion]
  );
}

async function crearCarritoConProducto({
  sufijo,
  horas = 3,
  acepta = true,
  estado = true,
  idRol = 3,
  correo = null,
  idProducto = productoActivo,
  idPresentacion = presentacionActiva,
}) {
  const cliente = await crearCliente({
    sufijo,
    acepta,
    estado,
    idRol,
    correo,
  });
  const carrito = await crearCarrito(cliente.id, haceHoras(horas));
  await agregarLinea(carrito.id, idProducto, idPresentacion);

  return { cliente, carritoId: carrito.id, fecha: carrito.fecha };
}

async function crearRecordatorio({
  carritoId,
  idUsuario = null,
  correo = null,
  numero,
  estado,
  intentos = 0,
  fechaModificacion,
  motivo = null,
  fechaEnvio = null,
}) {
  await query(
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

async function consultarElegibles(params = {}) {
  return request(app)
    .get('/api/quickpy/carritos-elegibles')
    .set('x-quickpy-key', CLAVE)
    .query(params);
}

function idsElegibles(respuesta) {
  return respuesta.body.data.map((item) => item.id_carrito);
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
    `SELECT id FROM presentacion WHERE estado = 1 ORDER BY id ASC LIMIT 1`
  );
  const estados = await query(
    `SELECT id FROM estadosPedido WHERE nombre = 'Pendiente' LIMIT 1`
  );
  const municipios = await query(
    `SELECT id FROM municipio WHERE estado = 1 ORDER BY id ASC LIMIT 1`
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
  for (const id of idsProductos) {
    await query('DELETE FROM producto WHERE id = ?', [id]);
  }
  for (const id of idsPresentaciones) {
    await query('DELETE FROM presentacion WHERE id = ?', [id]);
  }
  for (const id of idsCategorias) {
    await query('DELETE FROM categoria WHERE id = ?', [id]);
  }

  idsPedidos.length = 0;
  idsCarritos.length = 0;
  idsUsuarios.length = 0;
  idsProductos.length = 0;
  idsPresentaciones.length = 0;
  idsCategorias.length = 0;
}

afterEach(limpiarDatos);

describe('QuickPy - carritos elegibles', () => {
  it('rechaza solicitudes sin clave o con clave inválida', async () => {
    const sinClave = await request(app).get(
      '/api/quickpy/carritos-elegibles'
    );
    expect(sinClave.status).toBe(401);

    const claveInvalida = await request(app)
      .get('/api/quickpy/carritos-elegibles')
      .set('x-quickpy-key', 'incorrecta');
    expect(claveInvalida.status).toBe(401);
  });

  it('aplica los límites de 2 horas (CP-24 y CP-25)', async () => {
    const { carritoId } = await crearCarritoConProducto({ sufijo: '11' });

    await query(
      'UPDATE carrito SET fecha_ultima_modificacion = ? WHERE id = ?',
      [haceMinutos(119), carritoId]
    );

    const antes = await consultarElegibles();
    expect(antes.status).toBe(200);
    expect(idsElegibles(antes)).not.toContain(carritoId);

    await query(
      'UPDATE carrito SET fecha_ultima_modificacion = ? WHERE id = ?',
      [haceMinutos(121), carritoId]
    );

    const despues = await consultarElegibles();
    expect(despues.status).toBe(200);
    expect(despues.body.success).toBe(true);

    const item = despues.body.data.find(
      (carrito) => carrito.id_carrito === carritoId
    );
    expect(item).toEqual({
      id_carrito: carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
      ),
    });
    expect(Object.keys(item).sort()).toEqual([
      'fecha_modificacion_carrito',
      'id_carrito',
      'numero_recordatorio',
    ]);
  });

  it('acepta umbrales personalizados y valida que sean crecientes', async () => {
    const { carritoId } = await crearCarritoConProducto({
      sufijo: '12',
      horas: 4,
    });

    const personalizados = await consultarElegibles({
      recordatorio1Horas: 1,
      recordatorio2Horas: 2,
      recordatorio3Horas: 3,
    });
    expect(personalizados.status).toBe(200);
    expect(idsElegibles(personalizados)).toContain(carritoId);
    expect(
      personalizados.body.data.find(
        (carrito) => carrito.id_carrito === carritoId
      ).numero_recordatorio
    ).toBe(3);

    const noCrecientes = await consultarElegibles({
      recordatorio1Horas: 5,
      recordatorio2Horas: 2,
      recordatorio3Horas: 3,
    });
    expect(noCrecientes.status).toBe(422);

    const noPositivos = await consultarElegibles({
      recordatorio1Horas: 0,
    });
    expect(noPositivos.status).toBe(422);
  });

  it('devuelve el tercer umbral a los 5 días (120 horas)', async () => {
    const { carritoId } = await crearCarritoConProducto({
      sufijo: '13',
      horas: 121,
    });

    const respuesta = await consultarElegibles();
    expect(respuesta.status).toBe(200);
    expect(
      respuesta.body.data.find(
        (carrito) => carrito.id_carrito === carritoId
      )?.numero_recordatorio
    ).toBe(3);
  });

  it('filtra clientes inactivos, sin autorización, con correo inválido o con otro rol', async () => {
    const inactivo = await crearCarritoConProducto({
      sufijo: '21',
      estado: false,
    });
    const sinAutorizacion = await crearCarritoConProducto({
      sufijo: '22',
      acepta: false,
    });
    const correoInvalido = await crearCarritoConProducto({
      sufijo: '23',
      correo: `quickpy.${s}.invalido.23`,
    });
    const administrador = await crearCarritoConProducto({
      sufijo: '24',
      idRol: 1,
    });
    const valido = await crearCarritoConProducto({ sufijo: '25' });

    const respuesta = await consultarElegibles();
    expect(respuesta.status).toBe(200);
    const ids = idsElegibles(respuesta);

    expect(ids).toContain(valido.carritoId);
    expect(ids).not.toContain(inactivo.carritoId);
    expect(ids).not.toContain(sinAutorizacion.carritoId);
    expect(ids).not.toContain(correoInvalido.carritoId);
    expect(ids).not.toContain(administrador.carritoId);
  });

  it('exige productos, presentaciones y categorías activas', async () => {
    const categoria = await query(
      'INSERT INTO categoria (nombre, estado) VALUES (?, 1)',
      [`Quickpy ${s}`]
    );
    idsCategorias.push(categoria.insertId);

    const producto = await query(
      `INSERT INTO producto (nombre, descripcion, estado, id_categoria)
       VALUES (?, NULL, 1, ?)`,
      [`Producto Quickpy ${s}`, categoria.insertId]
    );
    idsProductos.push(producto.insertId);

    const presentacion = await query(
      `INSERT INTO presentacion (cantidad_fresas, precio, estado)
       VALUES (10, 1000, 1)`
    );
    idsPresentaciones.push(presentacion.insertId);

    const { carritoId } = await crearCarritoConProducto({
      sufijo: '31',
      idProducto: producto.insertId,
      idPresentacion: presentacion.insertId,
    });

    try {
      const activo = await consultarElegibles();
      expect(idsElegibles(activo)).toContain(carritoId);

      await query('UPDATE producto SET estado = 0 WHERE id = ?', [
        producto.insertId,
      ]);
      const productoInactivo = await consultarElegibles();
      expect(idsElegibles(productoInactivo)).not.toContain(carritoId);
      await query('UPDATE producto SET estado = 1 WHERE id = ?', [
        producto.insertId,
      ]);

      await query('UPDATE presentacion SET estado = 0 WHERE id = ?', [
        presentacion.insertId,
      ]);
      const presentacionInactiva = await consultarElegibles();
      expect(idsElegibles(presentacionInactiva)).not.toContain(carritoId);
      await query('UPDATE presentacion SET estado = 1 WHERE id = ?', [
        presentacion.insertId,
      ]);

      await query('UPDATE categoria SET estado = 0 WHERE id = ?', [
        categoria.insertId,
      ]);
      const categoriaInactiva = await consultarElegibles();
      expect(idsElegibles(categoriaInactiva)).not.toContain(carritoId);
    } finally {
      await query('UPDATE categoria SET estado = 1 WHERE id = ?', [
        categoria.insertId,
      ]);
      await query('UPDATE presentacion SET estado = 1 WHERE id = ?', [
        presentacion.insertId,
      ]);
      await query('UPDATE producto SET estado = 1 WHERE id = ?', [
        producto.insertId,
      ]);
    }
  });

  it('excluye pedidos posteriores al carrito y permite pedidos anteriores (RN-06)', async () => {
    const conPedidoPosterior = await crearCarritoConProducto({ sufijo: '41' });
    await crearPedido(conPedidoPosterior.cliente.id, fechaSql(Date.now()));

    const conPedidoAnterior = await crearCarritoConProducto({ sufijo: '42' });
    await crearPedido(conPedidoAnterior.cliente.id, haceHoras(48));

    const respuesta = await consultarElegibles();
    const ids = idsElegibles(respuesta);

    expect(ids).not.toContain(conPedidoPosterior.carritoId);
    expect(ids).toContain(conPedidoAnterior.carritoId);
  });

  it('respeta un máximo de un recordatorio enviado por 24 horas (RN-09)', async () => {
    const reciente = await crearCarritoConProducto({
      sufijo: '51',
      horas: 80,
    });
    await crearRecordatorio({
      carritoId: reciente.carritoId,
      numero: 1,
      estado: 'enviado',
      fechaModificacion: reciente.fecha,
      fechaEnvio: haceHoras(23),
    });

    const antiguo = await crearCarritoConProducto({
      sufijo: '52',
      horas: 80,
    });
    await crearRecordatorio({
      carritoId: antiguo.carritoId,
      numero: 1,
      estado: 'enviado',
      fechaModificacion: antiguo.fecha,
      fechaEnvio: haceHoras(25),
    });

    const respuesta = await consultarElegibles();
    const ids = idsElegibles(respuesta);

    expect(ids).not.toContain(reciente.carritoId);
    expect(ids).toContain(antiguo.carritoId);
    expect(
      respuesta.body.data.find(
        (carrito) => carrito.id_carrito === antiguo.carritoId
      ).numero_recordatorio
    ).toBe(2);
  });

  it('devuelve el umbral más alto e incluye fallidos reintentables (RN-11)', async () => {
    const fallidoAnterior = await crearCarritoConProducto({
      sufijo: '61',
      horas: 80,
    });
    await crearRecordatorio({
      carritoId: fallidoAnterior.carritoId,
      numero: 1,
      estado: 'fallido',
      intentos: 2,
      fechaModificacion: fallidoAnterior.fecha,
      fechaEnvio: haceHoras(1),
    });

    const fallidoActual = await crearCarritoConProducto({
      sufijo: '62',
      horas: 80,
    });
    await crearRecordatorio({
      carritoId: fallidoActual.carritoId,
      numero: 2,
      estado: 'fallido',
      intentos: 2,
      fechaModificacion: fallidoActual.fecha,
      fechaEnvio: haceHoras(1),
    });

    const fallidoDefinitivo = await crearCarritoConProducto({
      sufijo: '63',
      horas: 80,
    });
    await crearRecordatorio({
      carritoId: fallidoDefinitivo.carritoId,
      numero: 2,
      estado: 'fallido',
      intentos: 3,
      fechaModificacion: fallidoDefinitivo.fecha,
      fechaEnvio: haceHoras(1),
    });

    const respuesta = await consultarElegibles();
    const ids = idsElegibles(respuesta);

    expect(ids).toContain(fallidoAnterior.carritoId);
    expect(
      respuesta.body.data.find(
        (carrito) => carrito.id_carrito === fallidoAnterior.carritoId
      ).numero_recordatorio
    ).toBe(2);
    expect(ids).toContain(fallidoActual.carritoId);
    expect(ids).not.toContain(fallidoDefinitivo.carritoId);

    const registros = await query(
      'SELECT estado FROM recordatorioCarrito WHERE id_carrito = ?',
      [fallidoAnterior.carritoId]
    );
    expect(registros).toHaveLength(1);
    expect(registros.some((registro) => registro.estado === 'omitido')).toBe(
      false
    );
  });

  it('incluye pendientes de más de 30 minutos y excluye los recientes', async () => {
    const pendienteViejo = await crearCarritoConProducto({
      sufijo: '71',
      horas: 80,
    });
    await crearRecordatorio({
      carritoId: pendienteViejo.carritoId,
      numero: 2,
      estado: 'pendiente',
      fechaModificacion: pendienteViejo.fecha,
      fechaEnvio: haceMinutos(31),
    });

    const pendienteReciente = await crearCarritoConProducto({
      sufijo: '72',
      horas: 80,
    });
    await crearRecordatorio({
      carritoId: pendienteReciente.carritoId,
      numero: 2,
      estado: 'pendiente',
      fechaModificacion: pendienteReciente.fecha,
      fechaEnvio: haceMinutos(10),
    });

    const respuesta = await consultarElegibles();
    const ids = idsElegibles(respuesta);

    expect(ids).toContain(pendienteViejo.carritoId);
    expect(
      respuesta.body.data.find(
        (carrito) => carrito.id_carrito === pendienteViejo.carritoId
      ).numero_recordatorio
    ).toBe(2);
    expect(ids).not.toContain(pendienteReciente.carritoId);
  });

  it('excluye un correo rechazado de forma permanente aunque el carrito cambie o se elimine (RN-13)', async () => {
    const { cliente, carritoId } = await crearCarritoConProducto({
      sufijo: '81',
      horas: 3,
    });
    await crearRecordatorio({
      carritoId,
      idUsuario: cliente.id,
      correo: cliente.correo,
      numero: 1,
      estado: 'fallido',
      intentos: 3,
      fechaModificacion: haceHoras(200),
      motivo: 'rechazo permanente',
      fechaEnvio: haceHoras(199),
    });

    const respuesta = await consultarElegibles();
    expect(idsElegibles(respuesta)).not.toContain(carritoId);

    await query('DELETE FROM carrito WHERE id = ?', [carritoId]);
    const carritoNuevo = await crearCarrito(cliente.id, haceHoras(3));
    await agregarLinea(carritoNuevo.id);

    const despuesDeLimpiar = await consultarElegibles();
    expect(idsElegibles(despuesDeLimpiar)).not.toContain(carritoNuevo.id);
  });

  it('ignora recordatorios de un ciclo anterior al modificar el carrito', async () => {
    const { carritoId } = await crearCarritoConProducto({
      sufijo: '91',
      horas: 3,
    });
    await crearRecordatorio({
      carritoId,
      numero: 1,
      estado: 'enviado',
      intentos: 1,
      fechaModificacion: haceHoras(30),
      fechaEnvio: haceHoras(29),
    });

    const respuesta = await consultarElegibles();
    const item = respuesta.body.data.find(
      (carrito) => carrito.id_carrito === carritoId
    );

    expect(item).toEqual({
      id_carrito: carritoId,
      numero_recordatorio: 1,
      fecha_modificacion_carrito: expect.stringMatching(
        /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/
      ),
    });
  });

  it('permite el correo nuevo tras un rechazo permanente del correo anterior (RN-13)', async () => {
    const { cliente, carritoId } = await crearCarritoConProducto({
      sufijo: '82',
      horas: 3,
    });
    await crearRecordatorio({
      carritoId,
      idUsuario: cliente.id,
      correo: cliente.correo,
      numero: 1,
      estado: 'fallido',
      intentos: 3,
      fechaModificacion: haceHoras(200),
      motivo: 'rechazo permanente',
      fechaEnvio: haceHoras(199),
    });

    const antes = await consultarElegibles();
    expect(idsElegibles(antes)).not.toContain(carritoId);

    const correoNuevo = `quickpy.${s}.82.nuevo@chocoberry.com`;
    await query('UPDATE usuario SET correo = ? WHERE id = ?', [
      correoNuevo,
      cliente.id,
    ]);

    const despues = await consultarElegibles();
    const item = despues.body.data.find(
      (carrito) => carrito.id_carrito === carritoId
    );

    expect(item).toBeDefined();
    expect(item.numero_recordatorio).toBe(1);
  });

  it('no vuelve a ser elegible después de tres recordatorios enviados (CP-14)', async () => {
    const { carritoId, fecha } = await crearCarritoConProducto({
      sufijo: '92',
      horas: 24 * 11,
    });

    for (const numero of [1, 2, 3]) {
      await crearRecordatorio({
        carritoId,
        numero,
        estado: 'enviado',
        intentos: 1,
        fechaModificacion: fecha,
        fechaEnvio: haceHoras(24 * 10 - numero),
      });
    }

    const respuesta = await consultarElegibles();
    expect(idsElegibles(respuesta)).not.toContain(carritoId);
  });
});
