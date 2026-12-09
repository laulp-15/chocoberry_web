// tests/ventas.test.js
// Pruebas de integración del módulo de Ventas con el modelo de ventas por
// aprobación: se registra una venta cuando el pedido queda totalmente pagado,
// sin importar su estado, con el monto incremental aprobado y la fecha/hora de
// la aprobación. Cubre permisos, listado, detalle, filtros, paginación, PDF y
// que los pagos parciales o los pedidos rechazados no generen ventas.
import request from 'supertest';
import app from '../src/app.js';
import { fijarTope, restablecerFechas } from './helpers/capacidad.js';

const ADMIN = { correo: 'admin@chocoberry.com', contrasena: 'Admin123!' };
const CLAVE_PRUEBA = 'Prueba123!';
const COMPROBANTE = Buffer.from('89504e470d0a1a0a', 'hex');

/** Fecha ISO local de hoy + N días. */
function fechaISO(dias) {
  const fecha = new Date();
  fecha.setHours(0, 0, 0, 0);
  fecha.setDate(fecha.getDate() + dias);

  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, '0');
  const dia = String(fecha.getDate()).padStart(2, '0');
  return `${anio}-${mes}-${dia}`;
}

const FECHA_ENTREGA = fechaISO(7);

const parserBinario = (res, callback) => {
  const chunks = [];
  res.on('data', (chunk) => chunks.push(chunk));
  res.on('end', () => callback(null, Buffer.concat(chunks)));
};

describe('Módulo de ventas', () => {
  let tokenAdmin;
  let tokenCliente;
  let tokenRepartidor;

  let clienteId;
  let repartidorId;

  let producto;
  let presentacion;
  let municipio;
  let color;

  let sinPagoId;
  let pagadoPendienteId;
  let preparacionId;
  let entregadoId;
  let canceladoId;
  let rechazadoId;
  let parcialId;

  const pedidosCreados = [];
  const s = Date.now().toString().slice(-7);

  const auth = (peticion, token = tokenAdmin) =>
    peticion.set('Authorization', `Bearer ${token}`);

  async function crearUsuario({ rol, sufijo, nombres, apellidos }) {
    const res = await auth(request(app).post('/api/usuarios')).send({
      nombres,
      apellidos,
      tipoDocumento: 'CC',
      numeroDocumento: `9${s}${sufijo}`,
      correo: `ventas.${sufijo}.${s}@chocoberry.com`,
      contrasena: CLAVE_PRUEBA,
      id_rol: rol,
    });
    expect(res.status).toBe(201);
    return res.body.data.id;
  }

  async function iniciarSesion(correo) {
    const res = await request(app)
      .post('/api/auth/login')
      .send({ correo, contrasena: CLAVE_PRUEBA });
    expect(res.status).toBe(200);
    return res.body.data.token;
  }

  function lineasPayload(extra = []) {
    return JSON.stringify([
      {
        idProducto: producto.id,
        idPresentacion: presentacion.id,
        cantidadProductos: 1,
        idColorGlaseado: color.id,
        letrasFresas: 'OK',
        mensajeTarjeta: 'Venta de prueba',
      },
      ...extra,
    ]);
  }

  async function crearPedido({
    token = tokenAdmin,
    conComprobante = true,
    conCliente = true,
  } = {}) {
    let peticion = auth(request(app).post('/api/pedidos'), token)
      .field('fechaEntrega', FECHA_ENTREGA)
      .field('direccion', 'Calle 10 # 20-30')
      .field('idMunicipio', String(municipio.id))
      .field('nombreReceptor', 'Receptor Ventas')
      .field('telefonoReceptor', '3001234567')
      .field('lineas', lineasPayload());

    if (conCliente) peticion = peticion.field('idUsuario', String(clienteId));
    if (conComprobante) {
      peticion = peticion.attach('comprobante', COMPROBANTE, {
        filename: 'comprobante-venta.png',
        contentType: 'image/png',
      });
    }

    const res = await peticion;
    expect(res.status).toBe(201);
    pedidosCreados.push(res.body.data.id);
    return res.body.data;
  }

  async function detalle(id) {
    return auth(request(app).get(`/api/pedidos/${id}`));
  }

  async function aprobar(comprobanteId, monto) {
    return auth(
      request(app)
        .patch(`/api/comprobantes/${comprobanteId}/aprobar`)
        .send({ monto })
    );
  }

  async function cambiarEstado(id, estado) {
    const payload = { estado };
    if (estado === 'cancelado') {
      payload.observacionesEntrega = 'Cancelación de prueba en ventas.';
    }
    const res = await auth(
      request(app).patch(`/api/pedidos/${id}/estado`)
    ).send(payload);
    expect(res.status).toBe(200);
    return res.body.data;
  }

  async function listarVentas(query = {}) {
    return auth(request(app).get('/api/ventas').query(query));
  }

  function ventaDePedido(data, idPedido) {
    return data.find((venta) => venta.idPedido === idPedido);
  }

  beforeAll(async () => {
    const login = await request(app).post('/api/auth/login').send(ADMIN);
    tokenAdmin = login.body?.data?.token;
    expect(tokenAdmin).toBeTruthy();

    clienteId = await crearUsuario({
      rol: 3,
      sufijo: '01',
      nombres: 'Cliente',
      apellidos: 'Ventas',
    });
    repartidorId = await crearUsuario({
      rol: 2,
      sufijo: '02',
      nombres: 'Repartidor',
      apellidos: 'Ventas',
    });

    tokenCliente = await iniciarSesion(`ventas.01.${s}@chocoberry.com`);
    tokenRepartidor = await iniciarSesion(`ventas.02.${s}@chocoberry.com`);

    const productos = await request(app).get('/api/catalogo/productos');
    const presentaciones = await request(app).get('/api/catalogo/presentaciones');
    const municipios = await request(app).get('/api/catalogo/municipios');
    const colores = await request(app).get('/api/catalogo/glaseados');

    producto = productos.body.data[0];
    presentacion = presentaciones.body.data[0];
    municipio =
      municipios.body.data.find((m) => m.nombre === 'Medellín') ??
      municipios.body.data[0];
    color = colores.body.data[0];

    expect(producto?.id).toBeGreaterThan(0);
    expect(presentacion?.id).toBeGreaterThan(0);
    expect(municipio?.id).toBeGreaterThan(0);
    expect(color?.id).toBeGreaterThan(0);

    await fijarTope(FECHA_ENTREGA);

    // Pendiente sin pago: no debe aparecer.
    const sinPago = await crearPedido({ conComprobante: false });
    sinPagoId = sinPago.id;

    // Pendiente pero ya pagado: el pago completo crea la venta aunque el
    // pedido todavía no haya pasado a preparación.
    const pagadoPendiente = await crearPedido();
    pagadoPendienteId = pagadoPendiente.id;

    const preparacion = await crearPedido();
    preparacionId = preparacion.id;
    await cambiarEstado(preparacionId, 'en_preparacion');

    const entregado = await crearPedido();
    entregadoId = entregado.id;
    await cambiarEstado(entregadoId, 'en_preparacion');
    await cambiarEstado(entregadoId, 'despachado');
    await cambiarEstado(entregadoId, 'entregado');

    const cancelado = await crearPedido();
    canceladoId = cancelado.id;
    await cambiarEstado(canceladoId, 'en_preparacion');
    await cambiarEstado(canceladoId, 'despachado');
    await cambiarEstado(canceladoId, 'cancelado');

    // Rechazado: el cliente sube un comprobante Pendiente (no aprobado), por lo
    // que el pedido nunca queda pagado y no genera venta.
    const rechazado = await crearPedido({ token: tokenCliente });
    rechazadoId = rechazado.id;
    const rechazo = await auth(
      request(app).patch(`/api/pedidos/${rechazadoId}/rechazar`)
    ).send({ motivo: 'Pago no confirmado.' });
    expect(rechazo.status).toBe(200);

    // Pago parcial: tampoco genera venta hasta completar el total.
    const parcial = await crearPedido({ conComprobante: false });
    parcialId = parcial.id;
    const subida = await auth(
      request(app).post(`/api/pedidos/${parcialId}/comprobantes`),
      tokenCliente
    ).attach('comprobante', COMPROBANTE, {
      filename: 'comprobante-parcial.png',
      contentType: 'image/png',
    });
    expect(subida.status).toBe(201);
  });

  afterAll(async () => {
    for (const id of [...pedidosCreados].reverse()) {
      await auth(request(app).delete(`/api/pedidos/${id}`));
    }

    await restablecerFechas([FECHA_ENTREGA]);

    for (const id of [repartidorId, clienteId]) {
      if (id) await auth(request(app).delete(`/api/usuarios/${id}`));
    }
  });

  it('GET /api/ventas sin token devuelve 401', async () => {
    const res = await request(app).get('/api/ventas');
    expect(res.status).toBe(401);
  });

  it('un cliente no puede consultar ventas (403)', async () => {
    const res = await auth(request(app).get('/api/ventas'), tokenCliente);
    expect(res.status).toBe(403);
  });

  it('un repartidor no puede consultar ventas (403)', async () => {
    const res = await auth(request(app).get('/api/ventas'), tokenRepartidor);
    expect(res.status).toBe(403);
  });

  it('lista las ventas pagadas sin importar el estado e incluye Cancelado', async () => {
    const res = await listarVentas();

    expect(res.status).toBe(200);
    expect(Array.isArray(res.body.data)).toBe(true);

    expect(ventaDePedido(res.body.data, pagadoPendienteId)).toBeTruthy();
    expect(ventaDePedido(res.body.data, preparacionId)).toBeTruthy();
    expect(ventaDePedido(res.body.data, entregadoId)).toBeTruthy();
    expect(ventaDePedido(res.body.data, canceladoId)).toBeTruthy();

    expect(ventaDePedido(res.body.data, sinPagoId)).toBeUndefined();
    expect(ventaDePedido(res.body.data, rechazadoId)).toBeUndefined();
    expect(ventaDePedido(res.body.data, parcialId)).toBeUndefined();
  });

  it('expone el monto de la venta y la fecha/hora de aprobación', async () => {
    const res = await listarVentas();
    const venta = ventaDePedido(res.body.data, entregadoId);

    expect(venta.id).toEqual(expect.any(Number));
    expect(venta.montoVenta).toBeGreaterThan(0);
    expect(venta.total).toBeGreaterThan(0);
    expect(venta.montoVenta).toBeCloseTo(venta.total, 2);
    expect(venta.fecha).toBeTruthy();
    expect(String(venta.fecha).length).toBeGreaterThan(10);

    const pedido = await detalle(entregadoId);
    const comprobante = pedido.body.data.comprobantes[0];
    expect(comprobante.fechaAprobacion).toBeTruthy();
  });

  it('ordena las ventas por fecha descendente', async () => {
    const res = await listarVentas();
    const fechas = res.body.data.map((venta) => new Date(venta.fecha).getTime());

    for (let i = 1; i < fechas.length; i += 1) {
      expect(fechas[i - 1]).toBeGreaterThanOrEqual(fechas[i]);
    }
  });

  it('GET /api/ventas/:id devuelve el detalle por id de venta', async () => {
    const lista = await listarVentas();
    const venta = ventaDePedido(lista.body.data, entregadoId);
    expect(venta).toBeTruthy();

    const res = await auth(request(app).get(`/api/ventas/${venta.id}`));

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(venta.id);
    expect(res.body.data.idPedido).toBe(entregadoId);
    expect(res.body.data.estado.nombre).toBe('Entregado');
    expect(res.body.data.cliente.numeroDocumento).toMatch(/^\d+$/);
    expect(res.body.data.lineas).toHaveLength(1);
    expect(res.body.data.comprobantes).toHaveLength(1);
    expect(res.body.data.ventasPedido).toHaveLength(1);
    expect(res.body.data.ventasPedido[0].id).toBe(venta.id);
  });

  it('un pago parcial no genera venta hasta completar el total', async () => {
    const antes = await listarVentas();
    expect(ventaDePedido(antes.body.data, parcialId)).toBeUndefined();

    const pedido = await detalle(parcialId);
    const comprobante = pedido.body.data.comprobantes.find(
      (c) => c.estado.nombre === 'Pendiente'
    );
    expect(comprobante).toBeTruthy();

    const mitad = Math.floor(pedido.body.data.saldo / 2);
    const parcial = await aprobar(comprobante.id, mitad);
    expect(parcial.status).toBe(200);

    const trasParcial = await listarVentas();
    expect(ventaDePedido(trasParcial.body.data, parcialId)).toBeUndefined();

    // El comprobante parcial ya quedó Aprobado; para saldar el resto se sube
    // uno nuevo y se aprueba por el saldo restante.
    const saldoRestante = parcial.body.data.pedido.saldo;
    const nuevaSubida = await auth(
      request(app).post(`/api/pedidos/${parcialId}/comprobantes`),
      tokenCliente
    ).attach('comprobante', COMPROBANTE, {
      filename: 'comprobante-resto.png',
      contentType: 'image/png',
    });
    expect(nuevaSubida.status).toBe(201);

    const comprobanteResto = nuevaSubida.body.data.comprobantes.find(
      (c) => c.estado.nombre === 'Pendiente'
    );
    expect(comprobanteResto).toBeTruthy();

    const completo = await aprobar(comprobanteResto.id, saldoRestante);
    expect(completo.status).toBe(200);
    expect(completo.body.data.pedido.saldo).toBe(0);

    const trasCompletar = await listarVentas();
    const venta = ventaDePedido(trasCompletar.body.data, parcialId);
    expect(venta).toBeTruthy();
    expect(venta.montoVenta).toBeCloseTo(completo.body.data.pedido.total, 2);
  });

  it('registra una segunda venta cuando un pedido pagado se edita y se completa', async () => {
    const pedido = await crearPedido();
    const totalOriginal = pedido.total;
    const lineaOriginal = pedido.lineas[0];

    const edicion = await auth(
      request(app).put(`/api/pedidos/${pedido.id}`)
    ).send({
      lineas: [
        {
          id: lineaOriginal.id,
          idProducto: producto.id,
          idPresentacion: presentacion.id,
          cantidadProductos: 1,
          idColorGlaseado: color.id,
          letrasFresas: 'OK',
        },
        {
          idProducto: producto.id,
          idPresentacion: presentacion.id,
          cantidadProductos: 1,
          idColorGlaseado: color.id,
        },
      ],
    });

    expect(edicion.status).toBe(200);
    expect(edicion.body.data.total).toBeGreaterThan(totalOriginal);
    expect(edicion.body.data.totalPagado).toBeCloseTo(totalOriginal, 2);
    expect(edicion.body.data.saldo).toBeGreaterThan(0);

    const subida = await auth(
      request(app).post(`/api/pedidos/${pedido.id}/comprobantes`)
    ).attach('comprobante', COMPROBANTE, {
      filename: 'comprobante-saldo.png',
      contentType: 'image/png',
    });
    expect(subida.status).toBe(201);
    expect(subida.body.data.saldo).toBe(0);

    const res = await listarVentas();
    const ventas = res.body.data.filter((venta) => venta.idPedido === pedido.id);
    expect(ventas).toHaveLength(2);

    const suma = ventas.reduce((total, venta) => total + venta.montoVenta, 0);
    expect(suma).toBeCloseTo(edicion.body.data.total, 2);
    expect(
      ventas.some((venta) => Math.abs(venta.montoVenta - totalOriginal) < 0.01)
    ).toBe(true);
  });

  it('filtra por estado actual del pedido, incluido Pendiente', async () => {
    const res = await listarVentas({ estado: 'pendiente' });

    expect(res.status).toBe(200);
    expect(ventaDePedido(res.body.data, pagadoPendienteId)).toBeTruthy();
    expect(
      res.body.data.every((venta) => venta.estado.nombre === 'Pendiente')
    ).toBe(true);
  });

  it('filtra por estado Cancelado y mantiene la venta', async () => {
    const res = await listarVentas({ estado: 'cancelado' });

    expect(res.status).toBe(200);
    expect(ventaDePedido(res.body.data, canceladoId)).toBeTruthy();
    expect(
      res.body.data.every((venta) => venta.estado.nombre === 'Cancelado')
    ).toBe(true);
  });

  it('busca ventas por identificación del cliente', async () => {
    const res = await listarVentas({ cliente: `9${s}01` });

    expect(res.status).toBe(200);
    expect(ventaDePedido(res.body.data, entregadoId)).toBeTruthy();
  });

  it('pagina el listado de ventas y devuelve meta', async () => {
    const completo = await listarVentas();
    const res = await listarVentas({ page: 1, limit: 2 });

    expect(res.status).toBe(200);
    const { data, meta } = res.body.data;
    expect(Array.isArray(data)).toBe(true);
    expect(data).toHaveLength(Math.min(2, meta.total));
    expect(meta).toMatchObject({ page: 1, limit: 2 });
    expect(meta.total).toBe(completo.body.data.length);
    expect(meta.totalPages).toBe(Math.max(1, Math.ceil(meta.total / 2)));
  });

  it('exporta el comprobante PDF de una venta con permisos y cabeceras', async () => {
    const lista = await listarVentas();
    const venta = ventaDePedido(lista.body.data, entregadoId);

    const sinToken = await request(app).get(
      `/api/ventas/${venta.id}/exportar/pdf`
    );
    expect(sinToken.status).toBe(401);

    const cliente = await auth(
      request(app).get(`/api/ventas/${venta.id}/exportar/pdf`),
      tokenCliente
    );
    expect(cliente.status).toBe(403);

    const repartidor = await auth(
      request(app).get(`/api/ventas/${venta.id}/exportar/pdf`),
      tokenRepartidor
    );
    expect(repartidor.status).toBe(403);

    const res = await auth(
      request(app).get(`/api/ventas/${venta.id}/exportar/pdf`)
    )
      .buffer(true)
      .parse(parserBinario);

    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toMatch(/^application\/pdf/);
    expect(res.headers['content-disposition']).toMatch(
      new RegExp(
        `^attachment; filename="venta-${venta.id}-\\d{4}-\\d{2}-\\d{2}\\.pdf"$`
      )
    );
    expect(Buffer.isBuffer(res.body)).toBe(true);
    expect(res.body.subarray(0, 5).toString()).toBe('%PDF-');
    expect(res.body.length).toBeGreaterThan(1000);
  });

  it('devuelve 404 al pedir una venta inexistente', async () => {
    const res = await auth(request(app).get('/api/ventas/99999999'));
    expect(res.status).toBe(404);
  });
});
