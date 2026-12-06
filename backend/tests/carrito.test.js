// tests/carrito.test.js
// Pruebas de integración del carrito persistente: guardar, recuperar, reemplazar,
// vaciar, validar y aislamiento por usuario. Cubre CP-22 (parte backend).
import { jest } from '@jest/globals';
import request from 'supertest';
import app from '../src/app.js';
import { fijarTope, restablecerFechas } from './helpers/capacidad.js';

jest.setTimeout(30000);

const ADMIN = { correo: 'admin@chocoberry.com', contrasena: 'Admin123!' };
const CLAVE_PRUEBA = 'Prueba123!';
const COMPROBANTE = Buffer.from('89504e470d0a1a0a', 'hex');

const redondear = (valor) => Math.round((valor + Number.EPSILON) * 100) / 100;
const esperar = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

describe('Carrito persistente', () => {
  let tokenAdmin;
  let tokenCliente;
  let tokenOtroCliente;

  let clienteId;
  let otroClienteId;

  let producto;
  let presentacion;
  let color;
  let municipio;

  let carritoGuardado;
  const pedidosCreados = [];

  const s = Date.now().toString().slice(-7);
  const correoCliente = `carrito.01.${s}@chocoberry.com`;
  const correoOtroCliente = `carrito.02.${s}@chocoberry.com`;

  const auth = (peticion, token = tokenAdmin) =>
    peticion.set('Authorization', `Bearer ${token}`);

  const itemBase = (extra = {}) => ({
    idProducto: producto.id,
    idPresentacion: presentacion.id,
    cantidadProductos: 2,
    idColorGlaseado: color.id,
    letrasFresas: 'TQM',
    mensajeTarjeta: '¡Feliz cumpleaños!',
    ...extra,
  });

  /** Fecha ISO local de hoy + N días, para no depender de fechas fijas. */
  const fechaISO = (dias) => {
    const fecha = new Date();
    fecha.setHours(0, 0, 0, 0);
    fecha.setDate(fecha.getDate() + dias);

    const anio = fecha.getFullYear();
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${anio}-${mes}-${dia}`;
  };

  async function crearUsuario({ rol, sufijo, nombres, apellidos }) {
    const res = await auth(request(app).post('/api/usuarios')).send({
      nombres,
      apellidos,
      tipoDocumento: 'CC',
      numeroDocumento: `9${s}${sufijo}`,
      correo: `carrito.${sufijo}.${s}@chocoberry.com`,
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

  function solicitudPedido({ token = tokenCliente, lineas = [itemBase()] } = {}) {
    const campos = {
      fechaEntrega: fechaISO(5),
      direccion: 'Calle 10 # 20-30',
      idMunicipio: municipio.id,
      nombreReceptor: 'Receptor Prueba',
      telefonoReceptor: '3001234567',
      instruccionesEntrega: 'Dejar en portería',
    };

    let peticion = request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${token}`);

    for (const [campo, valor] of Object.entries(campos)) {
      peticion = peticion.field(campo, String(valor));
    }
    peticion = peticion.field('lineas', JSON.stringify(lineas));
    peticion = peticion.attach('comprobante', COMPROBANTE, {
      filename: 'comprobante.png',
      contentType: 'image/png',
    });

    return peticion;
  }

  beforeAll(async () => {
    const login = await request(app).post('/api/auth/login').send(ADMIN);
    tokenAdmin = login.body?.data?.token;
    expect(tokenAdmin).toBeTruthy();

    clienteId = await crearUsuario({
      rol: 3,
      sufijo: '01',
      nombres: 'Cliente',
      apellidos: 'Carrito',
    });
    otroClienteId = await crearUsuario({
      rol: 3,
      sufijo: '02',
      nombres: 'Otro',
      apellidos: 'Carrito',
    });

    tokenCliente = await iniciarSesion(correoCliente);
    tokenOtroCliente = await iniciarSesion(correoOtroCliente);

    const productos = await request(app).get('/api/catalogo/productos');
    const presentaciones = await request(app).get('/api/catalogo/presentaciones');
    const colores = await request(app).get('/api/catalogo/glaseados');
    const municipios = await request(app).get('/api/catalogo/municipios');

    producto = productos.body.data[0];
    presentacion = presentaciones.body.data[0];
    color = colores.body.data[0];
    municipio = municipios.body.data.find((m) => m.nombre === 'Medellín') ?? municipios.body.data[0];

    expect(producto?.id).toBeGreaterThan(0);
    expect(presentacion?.id).toBeGreaterThan(0);
    expect(color?.id).toBeGreaterThan(0);
    expect(municipio?.id).toBeGreaterThan(0);

    await fijarTope(fechaISO(5));
  });

  afterAll(async () => {
    for (const id of [...pedidosCreados].reverse()) {
      await auth(request(app).delete(`/api/pedidos/${id}`));
    }

    await restablecerFechas([fechaISO(5)]);

    for (const id of [otroClienteId, clienteId]) {
      if (id) await auth(request(app).delete(`/api/usuarios/${id}`));
    }
  });

  it('GET /api/carrito sin token devuelve 401', async () => {
    const res = await request(app).get('/api/carrito');
    expect(res.status).toBe(401);
  });

  it('devuelve un carrito vacío para un cliente nuevo', async () => {
    const res = await auth(request(app).get('/api/carrito'), tokenCliente);

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data).toEqual({
      id: null,
      fechaUltimaModificacion: null,
      items: [],
    });
  });

  it('guarda el carrito con fecha UTC y precios calculados en el servidor', async () => {
    const res = await auth(
      request(app).put('/api/carrito').send({ items: [itemBase()] }),
      tokenCliente
    );

    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);

    const carrito = res.body.data;
    expect(carrito.id).toBeGreaterThan(0);
    expect(carrito.fechaUltimaModificacion).toMatch(/Z$/);

    const fecha = new Date(carrito.fechaUltimaModificacion);
    expect(Number.isNaN(fecha.getTime())).toBe(false);
    expect(Math.abs(fecha.getTime() - Date.now())).toBeLessThan(10000);

    expect(carrito.items).toHaveLength(1);
    const linea = carrito.items[0];
    expect(linea.producto.id).toBe(producto.id);
    expect(linea.producto.nombre).toBe(producto.nombre);
    expect(linea.producto.imagen).toBe(producto.imagen);
    expect(linea.producto.estado).toBe(true);
    expect(linea.presentacion.id).toBe(presentacion.id);
    expect(linea.presentacion.cantidadFresas).toBe(presentacion.cantidadFresas);
    expect(linea.presentacion.precio).toBe(presentacion.precio);
    expect(linea.presentacion.estado).toBe(true);
    expect(linea.cantidadProductos).toBe(2);
    expect(linea.precioUnitario).toBe(presentacion.precio);
    expect(linea.subtotal).toBe(redondear(presentacion.precio * 2));
    expect(linea.letrasFresas).toBe('TQM');
    expect(linea.mensajeTarjeta).toBe('¡Feliz cumpleaños!');
    expect(linea.colorGlaseado.id).toBe(color.id);
    expect(linea.colorGlaseado.nombre).toBe(color.nombre);
    expect(linea.colorGlaseado.codigoHex).toBe(color.codigoHex);
    expect(linea.colorGlaseado.estado).toBe(true);

    carritoGuardado = carrito;
  });

  it('recupera el mismo carrito al volver a iniciar sesión', async () => {
    expect(carritoGuardado).toBeTruthy();

    const res = await auth(request(app).get('/api/carrito'), tokenCliente);
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual(carritoGuardado);

    const tokenNuevo = await iniciarSesion(correoCliente);
    const desdeOtroDispositivo = await auth(
      request(app).get('/api/carrito'),
      tokenNuevo
    );
    expect(desdeOtroDispositivo.status).toBe(200);
    expect(desdeOtroDispositivo.body.data).toEqual(carritoGuardado);
  });

  it('reemplaza el carrito completo y cambia la fecha de modificación', async () => {
    const fechaAnterior = carritoGuardado.fechaUltimaModificacion;
    await esperar(1100);

    const conDosLineas = await auth(
      request(app)
        .put('/api/carrito')
        .send({
          items: [
            itemBase({ mensajeTarjeta: 'Primera línea' }),
            itemBase({ mensajeTarjeta: 'Segunda línea' }),
          ],
        }),
      tokenCliente
    );

    expect(conDosLineas.status).toBe(200);
    expect(conDosLineas.body.data.items).toHaveLength(2);
    expect(conDosLineas.body.data.fechaUltimaModificacion).not.toBe(fechaAnterior);

    const res = await auth(
      request(app)
        .put('/api/carrito')
        .send({
          items: [
            itemBase({
              cantidadProductos: 3,
              letrasFresas: 'ABC',
              mensajeTarjeta: 'Carrito reemplazado',
            }),
          ],
        }),
      tokenCliente
    );

    expect(res.status).toBe(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].cantidadProductos).toBe(3);
    expect(res.body.data.items[0].letrasFresas).toBe('ABC');
    expect(res.body.data.items[0].mensajeTarjeta).toBe('Carrito reemplazado');
    expect(res.body.data.items[0].subtotal).toBe(
      redondear(presentacion.precio * 3)
    );

    carritoGuardado = res.body.data;
  });

  it('vacía el carrito con items vacío y conserva la cabecera', async () => {
    const anterior = carritoGuardado;
    await esperar(1100);

    const res = await auth(
      request(app).put('/api/carrito').send({ items: [] }),
      tokenCliente
    );

    expect(res.status).toBe(200);
    expect(res.body.data.id).toBe(anterior.id);
    expect(res.body.data.items).toEqual([]);
    expect(res.body.data.fechaUltimaModificacion).not.toBe(
      anterior.fechaUltimaModificacion
    );

    carritoGuardado = res.body.data;
  });

  it('rechaza cantidades no positivas', async () => {
    const res = await auth(
      request(app)
        .put('/api/carrito')
        .send({ items: [itemBase({ cantidadProductos: 0 })] }),
      tokenCliente
    );

    expect(res.status).toBe(422);
    expect(res.body.errors.map((error) => error.campo)).toContain(
      'items.0.cantidadProductos'
    );
  });

  it('rechaza un producto inexistente', async () => {
    const res = await auth(
      request(app)
        .put('/api/carrito')
        .send({ items: [itemBase({ idProducto: 999999 })] }),
      tokenCliente
    );

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/producto/i);
  });

  it('rechaza una presentación inexistente', async () => {
    const res = await auth(
      request(app)
        .put('/api/carrito')
        .send({ items: [itemBase({ idPresentacion: 999999 })] }),
      tokenCliente
    );

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/presentación/i);
  });

  it('rechaza un color de glaseado inexistente', async () => {
    const res = await auth(
      request(app)
        .put('/api/carrito')
        .send({ items: [itemBase({ idColorGlaseado: 999999 })] }),
      tokenCliente
    );

    expect(res.status).toBe(400);
    expect(res.body.message).toMatch(/color de glaseado/i);
  });

  it('rechaza una solicitud sin items', async () => {
    const res = await auth(
      request(app).put('/api/carrito').send({}),
      tokenCliente
    );

    expect(res.status).toBe(422);
    expect(res.body.errors.map((error) => error.campo)).toContain('items');
  });

  it('aísla el carrito entre usuarios', async () => {
    const guardadoA = await auth(
      request(app)
        .put('/api/carrito')
        .send({ items: [itemBase({ mensajeTarjeta: 'Cliente A' })] }),
      tokenCliente
    );
    expect(guardadoA.status).toBe(200);

    const vacioB = await auth(
      request(app).get('/api/carrito'),
      tokenOtroCliente
    );
    expect(vacioB.status).toBe(200);
    expect(vacioB.body.data.items).toEqual([]);

    const guardadoB = await auth(
      request(app)
        .put('/api/carrito')
        .send({
          items: [
            itemBase({ cantidadProductos: 1, mensajeTarjeta: 'Cliente B' }),
          ],
        }),
      tokenOtroCliente
    );
    expect(guardadoB.status).toBe(200);

    const consultaA = await auth(request(app).get('/api/carrito'), tokenCliente);
    expect(consultaA.body.data.items).toHaveLength(1);
    expect(consultaA.body.data.items[0].mensajeTarjeta).toBe('Cliente A');

    const consultaB = await auth(
      request(app).get('/api/carrito'),
      tokenOtroCliente
    );
    expect(consultaB.body.data.items).toHaveLength(1);
    expect(consultaB.body.data.items[0].mensajeTarjeta).toBe('Cliente B');

    carritoGuardado = consultaA.body.data;
  });

  it('vacía el carrito del cliente al confirmar el pedido', async () => {
    const guardado = await auth(
      request(app)
        .put('/api/carrito')
        .send({ items: [itemBase({ mensajeTarjeta: 'Pedido confirmado' })] }),
      tokenCliente
    );
    expect(guardado.status).toBe(200);
    expect(guardado.body.data.items).toHaveLength(1);

    const pedido = await solicitudPedido({
      token: tokenCliente,
      lineas: [itemBase({ mensajeTarjeta: 'Pedido confirmado' })],
    });

    expect(pedido.status).toBe(201);
    pedidosCreados.push(pedido.body.data.id);

    const carrito = await auth(request(app).get('/api/carrito'), tokenCliente);
    expect(carrito.status).toBe(200);
    expect(carrito.body.data.id).toBeGreaterThan(0);
    expect(carrito.body.data.items).toEqual([]);
  });
});
