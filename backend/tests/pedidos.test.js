// tests/pedidos.test.js
// Pruebas de integración del módulo de pedidos: creación con comprobante,
// cálculo de precios en el servidor, regla del mensaje personalizado,
// transiciones de estado, alcance por rol y datos maestros públicos.
//
// Las pruebas crean usuarios y pedidos temporales y los eliminan al final.
import request from 'supertest';
import app from '../src/app.js';
import { query } from '../src/config/db.js';
import { fijarTope, restablecerFechas } from './helpers/capacidad.js';

const ADMIN = { correo: 'admin@chocoberry.com', contrasena: 'Admin123!' };
const CLAVE_PRUEBA = 'Prueba123!';
const COMPROBANTE = Buffer.from('89504e470d0a1a0a', 'hex');
const EVIDENCIA = Buffer.from('89504e470d0a1a0a', 'hex');

const redondear = (valor) => Math.round((valor + Number.EPSILON) * 100) / 100;

describe('Módulo de pedidos', () => {
  let tokenAdmin;
  let tokenCliente;
  let tokenOtroCliente;
  let tokenRepartidor;

  let clienteId;
  let otroClienteId;
  let repartidorId;

  let producto;
  let presentacion;
  let municipio;
  let municipios = [];
  let color;

  const pedidosCreados = [];
  const s = Date.now().toString().slice(-7);
  const DIAS_CON_CAPACIDAD_AMPLIA = [1, 2, 5, 10, 15, 20];

  const auth = (peticion, token = tokenAdmin) =>
    peticion.set('Authorization', `Bearer ${token}`);

  const lineaBase = () => ({
    idProducto: producto.id,
    idPresentacion: presentacion.id,
    cantidadProductos: 2,
    idColorGlaseado: color.id,
    letrasFresas: 'TQM',
    mensajeTarjeta: '¡Feliz cumpleaños!',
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

  const lineaCon = (cantidad, extra = {}) => ({
    ...lineaBase(),
    cantidadProductos: cantidad,
    ...extra,
  });

  /** Construye el POST multipart de un pedido. */
  function solicitudPedido({
    token = tokenCliente,
    datos = {},
    lineas = [lineaBase()],
    conComprobante = true,
  } = {}) {
    const campos = {
      fechaEntrega: fechaISO(5),
      direccion: 'Calle 10 # 20-30',
      idMunicipio: municipio.id,
      nombreReceptor: 'Receptor Prueba',
      telefonoReceptor: '3001234567',
      instruccionesEntrega: 'Dejar en portería',
      ...datos,
    };

    let peticion = request(app)
      .post('/api/pedidos')
      .set('Authorization', `Bearer ${token}`);

    for (const [campo, valor] of Object.entries(campos)) {
      peticion = peticion.field(campo, String(valor));
    }
    peticion = peticion.field('lineas', JSON.stringify(lineas));

    if (conComprobante) {
      peticion = peticion.attach('comprobante', COMPROBANTE, {
        filename: 'comprobante.png',
        contentType: 'image/png',
      });
    }

    return peticion;
  }

  async function crearPedido(opciones) {
    const res = await solicitudPedido(opciones);
    expect(res.status).toBe(201);
    pedidosCreados.push(res.body.data.id);
    return res.body.data;
  }

  async function aprobarPagoCompleto(id) {
    const detalle = await auth(request(app).get(`/api/pedidos/${id}`));
    expect(detalle.status).toBe(200);
    const pedido = detalle.body.data;
    if (pedido.estado.nombre !== 'Pendiente' || pedido.saldo <= 0) return pedido;

    const pendiente = (pedido.comprobantes ?? []).find(
      (comprobante) => comprobante.estado.nombre === 'Pendiente'
    );
    if (!pendiente) return pedido;

    const res = await auth(
      request(app)
        .patch(`/api/comprobantes/${pendiente.id}/aprobar`)
        .send({ monto: pedido.saldo })
    );
    expect(res.status).toBe(200);
    return res.body.data.pedido;
  }

  async function cambiarEstado(id, estado, token = tokenAdmin) {
    if (estado === 'en_preparacion') {
      await aprobarPagoCompleto(id);
    }
    const payload = { estado };
    if (estado === 'cancelado') {
      payload.observacionesEntrega = 'El cliente canceló la entrega de prueba.';
    }
    return auth(
      request(app).patch(`/api/pedidos/${id}/estado`).send(payload),
      token
    );
  }

  async function reprogramar(id, fechaEntrega, token = tokenAdmin) {
    return auth(
      request(app).patch(`/api/pedidos/${id}/reprogramar`).send({ fechaEntrega }),
      token
    );
  }

  async function crearPedidoCancelado() {
    const pedido = await crearPedido();
    await cambiarEstado(pedido.id, 'en_preparacion');
    await cambiarEstado(pedido.id, 'Despachado');
    const cancelado = await cambiarEstado(pedido.id, 'cancelado');
    expect(cancelado.status).toBe(200);
    return cancelado.body.data;
  }

  /** Crea un pedido cancelado cuya entrega original quedó en hoy + N días. */
  async function crearCanceladoConEntrega(diasEntrega) {
    const pedido = await crearPedido();
    await query('UPDATE pedido SET fecha_entrega = ? WHERE id = ?', [
      `${fechaISO(diasEntrega)} 00:00:00`,
      pedido.id,
    ]);
    await cambiarEstado(pedido.id, 'en_preparacion');
    await cambiarEstado(pedido.id, 'Despachado');
    const cancelado = await cambiarEstado(pedido.id, 'cancelado');
    expect(cancelado.status).toBe(200);
    return cancelado.body.data;
  }

  async function crearUsuario({ rol, sufijo, nombres = 'Prueba', apellidos = 'Pedidos' }) {
    const res = await auth(request(app).post('/api/usuarios')).send({
      nombres,
      apellidos,
      tipoDocumento: 'CC',
      numeroDocumento: `9${s}${sufijo}`,
      correo: `pedidos.${sufijo}.${s}@chocoberry.com`,
      contrasena: CLAVE_PRUEBA,
      id_rol: rol,
    });
    expect(res.status).toBe(201);
    return res.body.data.id;
  }

  async function iniciarSesion(correo) {
    const res = await request(app).post('/api/auth/login').send({ correo, contrasena: CLAVE_PRUEBA });
    expect(res.status).toBe(200);
    return res.body.data.token;
  }

  beforeAll(async () => {
    const login = await request(app).post('/api/auth/login').send(ADMIN);
    tokenAdmin = login.body?.data?.token;
    expect(tokenAdmin).toBeTruthy();

    clienteId = await crearUsuario({ rol: 3, sufijo: '01', nombres: 'Cliente', apellidos: 'Principal' });
    otroClienteId = await crearUsuario({ rol: 3, sufijo: '02', nombres: 'Otro', apellidos: 'Cliente' });
    repartidorId = await crearUsuario({ rol: 2, sufijo: '03', nombres: 'Repartidor', apellidos: 'Prueba' });

    tokenCliente = await iniciarSesion(`pedidos.01.${s}@chocoberry.com`);
    tokenOtroCliente = await iniciarSesion(`pedidos.02.${s}@chocoberry.com`);
    tokenRepartidor = await iniciarSesion(`pedidos.03.${s}@chocoberry.com`);

    // Datos reales del catálogo y de los maestros (rutas públicas).
    const productos = await request(app).get('/api/catalogo/productos');
    const presentaciones = await request(app).get('/api/catalogo/presentaciones');
    const respuestaMunicipios = await request(app).get('/api/catalogo/municipios');
    const colores = await request(app).get('/api/catalogo/glaseados');

    producto = productos.body.data[0];
    // La lista viene ordenada por cantidad de fresas ASC: la más pequeña.
    presentacion = presentaciones.body.data[0];
    municipios = respuestaMunicipios.body.data;
    municipio = municipios.find((m) => m.nombre === 'Medellín') ?? municipios[0];
    color = colores.body.data[0];

    expect(producto?.id).toBeGreaterThan(0);
    expect(presentacion?.id).toBeGreaterThan(0);
    expect(municipio?.id).toBeGreaterThan(0);
    expect(color?.id).toBeGreaterThan(0);

    await Promise.all(
      DIAS_CON_CAPACIDAD_AMPLIA.map((dias) => fijarTope(fechaISO(dias)))
    );
  });

  afterAll(async () => {
    // Pedidos primero (los usuarios no se pueden eliminar si tienen pedidos).
    for (const id of [...pedidosCreados].reverse()) {
      await auth(request(app).delete(`/api/pedidos/${id}`));
    }

    await restablecerFechas(DIAS_CON_CAPACIDAD_AMPLIA.map(fechaISO));

    for (const id of [repartidorId, otroClienteId, clienteId]) {
      if (id) await auth(request(app).delete(`/api/usuarios/${id}`));
    }
  });

  describe('Datos maestros públicos', () => {
    it('GET /api/catalogo/municipios y /api/catalogo/glaseados responden sin sesión y solo con activos', async () => {
      const resMunicipios = await request(app).get('/api/catalogo/municipios');
      expect(resMunicipios.status).toBe(200);
      expect(Array.isArray(resMunicipios.body.data)).toBe(true);
      expect(resMunicipios.body.data.length).toBeGreaterThan(0);
      expect(resMunicipios.body.data.every((m) => m.estado === true)).toBe(true);
      expect(typeof resMunicipios.body.data[0].precioDomicilio).toBe('number');

      const resColores = await request(app).get('/api/catalogo/glaseados');
      expect(resColores.status).toBe(200);
      expect(Array.isArray(resColores.body.data)).toBe(true);
      expect(resColores.body.data.every((c) => c.estado === true)).toBe(true);
      expect(resColores.body.data[0].codigoHex).toMatch(/^#/);
    });
  });

  describe('Creación de pedidos', () => {
    it('POST /api/pedidos sin token devuelve 401', async () => {
      const res = await request(app).post('/api/pedidos').field('lineas', '[]');
      expect(res.status).toBe(401);
    });

    it('POST /api/pedidos sin comprobante devuelve 422 para clientes', async () => {
      const res = await solicitudPedido({ conComprobante: false });
      expect(res.status).toBe(422);
    });

    it('el admin puede crear un pedido sin comprobante', async () => {
      const pedido = await crearPedido({
        token: tokenAdmin,
        datos: { idUsuario: clienteId },
        conComprobante: false,
      });

      expect(pedido.estado.nombre).toBe('Pendiente');
      expect(pedido.comprobantes).toHaveLength(0);
      expect(pedido.totalPagado).toBe(0);
      expect(pedido.saldo).toBe(pedido.total);
      expect(pedido.puedeSubirComprobante).toBe(true);
    });

    it('el comprobante creado por el admin queda aprobado por el total', async () => {
      const pedido = await crearPedido({
        token: tokenAdmin,
        datos: { idUsuario: clienteId },
      });

      expect(pedido.comprobantes).toHaveLength(1);
      expect(pedido.comprobantes[0].estado.nombre).toBe('Aprobado');
      expect(pedido.comprobantes[0].monto).toBe(pedido.total);
      expect(pedido.totalPagado).toBe(pedido.total);
      expect(pedido.saldo).toBe(0);
    });

    it('crea el pedido, calcula precios en el servidor y lo deja Pendiente', async () => {
      const pedido = await crearPedido();
      const subtotalEsperado = redondear(presentacion.precio * 2);

      expect(pedido.estado.nombre).toBe('Pendiente');
      expect(pedido.cliente.id).toBe(clienteId);
      expect(pedido.municipio.id).toBe(municipio.id);
      expect(pedido.fechaEntrega).toBe(fechaISO(5));
      expect(pedido.comprobantes).toHaveLength(1);
      expect(pedido.comprobantes[0].url).toMatch(/^https:\/\/res\.cloudinary\.com\/test\//);
      expect(pedido.comprobantes[0].estado.nombre).toBe('Pendiente');
      expect(pedido.comprobantes[0].monto).toBeNull();
      expect(pedido.totalPagado).toBe(0);
      expect(pedido.saldo).toBe(pedido.total);
      expect(pedido.puedeSubirComprobante).toBe(true);
      expect(pedido.lineas).toHaveLength(1);

      const linea = pedido.lineas[0];
      expect(linea.producto.id).toBe(producto.id);
      expect(linea.presentacion.id).toBe(presentacion.id);
      expect(linea.colorGlaseado.id).toBe(color.id);
      expect(linea.cantidadProductos).toBe(2);
      expect(linea.precioUnitario).toBe(presentacion.precio);
      expect(linea.subtotal).toBe(subtotalEsperado);

      expect(pedido.precioDomicilio).toBe(municipio.precioDomicilio);
      expect(pedido.subtotal).toBe(subtotalEsperado);
      expect(pedido.total).toBe(redondear(subtotalEsperado + municipio.precioDomicilio));
    });

    it('ignora los precios enviados por el cliente', async () => {
      const pedido = await crearPedido({
        lineas: [{ ...lineaBase(), precioUnitario: 1, subtotal: 1 }],
      });

      expect(pedido.lineas[0].precioUnitario).toBe(presentacion.precio);
      expect(pedido.total).toBe(
        redondear(presentacion.precio * 2 + municipio.precioDomicilio)
      );
    });

    it('rechaza letras para las fresas más largas que las fresas de la presentación', async () => {
      const res = await solicitudPedido({
        lineas: [
          {
            ...lineaBase(),
            letrasFresas: 'A'.repeat(presentacion.cantidadFresas + 1),
          },
        ],
      });

      expect(res.status).toBe(422);
      expect(res.body.errors?.[0]?.campo).toBe('lineas.0.letrasFresas');
    });

    it('acepta letras del tamaño exacto de la presentación', async () => {
      const mensaje = 'A'.repeat(presentacion.cantidadFresas);
      const pedido = await crearPedido({
        lineas: [{ ...lineaBase(), letrasFresas: mensaje }],
      });

      expect(pedido.lineas[0].letrasFresas).toBe(mensaje);
    });

    it('ignora los espacios al contar las letras para las fresas', async () => {
      const mensaje = 'A '.repeat(presentacion.cantidadFresas).trim();
      const pedido = await crearPedido({
        lineas: [{ ...lineaBase(), letrasFresas: mensaje }],
      });

      expect(pedido.lineas[0].letrasFresas).toBe(mensaje);
    });

    it('guarda el mensaje de tarjeta por línea sin limitarlo a las fresas', async () => {
      const mensajeTarjeta = 'A '.repeat(120).trim() + ' de regalo';
      const pedido = await crearPedido({
        lineas: [{ ...lineaBase(), mensajeTarjeta }],
      });

      expect(pedido.lineas[0].mensajeTarjeta).toBe(mensajeTarjeta);
    });

    it('POST con municipio inexistente devuelve 400', async () => {
      const res = await solicitudPedido({ datos: { idMunicipio: 999999 } });
      expect(res.status).toBe(400);
    });

    it('POST con producto inexistente devuelve 400', async () => {
      const res = await solicitudPedido({
        lineas: [{ ...lineaBase(), idProducto: 999999 }],
      });
      expect(res.status).toBe(400);
    });

    it('POST con glaseado inexistente devuelve 400', async () => {
      const res = await solicitudPedido({
        lineas: [{ ...lineaBase(), idColorGlaseado: 999999 }],
      });
      expect(res.status).toBe(400);
    });

    it('POST sin líneas devuelve 422', async () => {
      const res = await solicitudPedido({ lineas: [] });
      expect(res.status).toBe(422);
    });

    it('no permite eliminar el municipio ni el glaseado usados por un pedido', async () => {
      const resMunicipio = await auth(request(app).delete(`/api/municipios/${municipio.id}`));
      expect(resMunicipio.status).toBe(409);

      const resGlaseado = await auth(request(app).delete(`/api/glaseados/${color.id}`));
      expect(resGlaseado.status).toBe(409);
    });
  });

  describe('Reglas de volumen, anticipación y ventana', () => {
    it('la tienda en línea exige cotización por encima de 200 fresas', async () => {
      const res = await solicitudPedido({
        datos: { fechaEntrega: fechaISO(20) },
        lineas: [lineaCon(34)],
      });

      expect(res.status).toBe(422);
      expect(res.body.message).toContain('317 217 5887');
      expect(res.body.errors?.[0]?.campo).toBe('lineas');
    });

    it('acepta hasta 200 fresas en línea con la anticipación de su tramo', async () => {
      const pedido = await crearPedido({
        datos: { fechaEntrega: fechaISO(15) },
        lineas: [lineaCon(33)],
      });

      expect(pedido.lineas[0].cantidadProductos).toBe(33);
    });

    it('rechaza mañana para pedidos de hasta 40 fresas', async () => {
      const res = await solicitudPedido({
        datos: { fechaEntrega: fechaISO(1) },
        lineas: [lineaCon(2)],
      });

      expect(res.status).toBe(422);
      expect(res.body.errors?.[0]?.campo).toBe('fechaEntrega');
    });

    it('acepta pasado mañana para pedidos de hasta 40 fresas', async () => {
      const pedido = await crearPedido({
        datos: { fechaEntrega: fechaISO(2) },
        lineas: [lineaCon(2)],
      });

      expect(pedido.fechaEntrega).toBe(fechaISO(2));
    });

    it('exige 10 días para pedidos de 41 a 150 fresas', async () => {
      const rechazado = await solicitudPedido({
        datos: { fechaEntrega: fechaISO(9) },
        lineas: [lineaCon(7)],
      });

      expect(rechazado.status).toBe(422);
      expect(rechazado.body.errors?.[0]?.campo).toBe('fechaEntrega');

      const pedido = await crearPedido({
        datos: { fechaEntrega: fechaISO(10) },
        lineas: [lineaCon(7)],
      });
      expect(pedido.fechaEntrega).toBe(fechaISO(10));
    });

    it('exige 15 días para pedidos de más de 150 fresas', async () => {
      const rechazado = await solicitudPedido({
        datos: { fechaEntrega: fechaISO(14) },
        lineas: [lineaCon(26)],
      });

      expect(rechazado.status).toBe(422);
      expect(rechazado.body.errors?.[0]?.campo).toBe('fechaEntrega');

      const pedido = await crearPedido({
        datos: { fechaEntrega: fechaISO(15) },
        lineas: [lineaCon(26)],
      });
      expect(pedido.fechaEntrega).toBe(fechaISO(15));
    });

    it('el administrador puede superar las 200 fresas', async () => {
      const pedido = await crearPedido({
        token: tokenAdmin,
        datos: { idUsuario: clienteId, fechaEntrega: fechaISO(15) },
        lineas: [lineaCon(34)],
      });

      expect(pedido.lineas[0].cantidadProductos).toBe(34);
    });

    it('el administrador también respeta la anticipación', async () => {
      const res = await solicitudPedido({
        token: tokenAdmin,
        datos: { idUsuario: clienteId, fechaEntrega: fechaISO(14) },
        lineas: [lineaCon(26)],
      });

      expect(res.status).toBe(422);
      expect(res.body.errors?.[0]?.campo).toBe('fechaEntrega');
    });

    it('no permite entregar más allá de la ventana máxima de 20 días', async () => {
      const res = await solicitudPedido({
        datos: { fechaEntrega: fechaISO(21) },
        lineas: [lineaCon(1)],
      });

      expect(res.status).toBe(422);
      expect(res.body.errors?.[0]?.campo).toBe('fechaEntrega');
    });
  });

  describe('Consulta y alcance por rol', () => {
    let pedidoPrincipalId;

    beforeAll(async () => {
      const pedido = await crearPedido();
      pedidoPrincipalId = pedido.id;
    });

    it('GET /api/pedidos/mios devuelve solo los pedidos del cliente', async () => {
      const res = await auth(request(app).get('/api/pedidos/mios'), tokenCliente);

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data.every((p) => p.cliente.id === clienteId)).toBe(true);
      expect(res.body.data.map((p) => p.id)).toContain(pedidoPrincipalId);
    });

    it('GET /api/pedidos (cliente) también queda limitado a los propios', async () => {
      const res = await auth(request(app).get('/api/pedidos'), tokenCliente);

      expect(res.status).toBe(200);
      expect(res.body.data.every((p) => p.cliente.id === clienteId)).toBe(true);
    });

    it('un cliente no puede ver el pedido de otro (404)', async () => {
      const res = await auth(
        request(app).get(`/api/pedidos/${pedidoPrincipalId}`),
        tokenOtroCliente
      );
      expect(res.status).toBe(404);
    });

    it('el administrador ve todos los pedidos', async () => {
      const res = await auth(request(app).get('/api/pedidos'));

      expect(res.status).toBe(200);
      expect(res.body.data.map((p) => p.id)).toContain(pedidoPrincipalId);
    });

    it('ordena por fecha de creación y no por fecha de entrega', async () => {
      // El primero se crea antes pero tiene una entrega más lejana.
      const entregaLejana = await crearPedido({
        datos: { fechaEntrega: fechaISO(10) },
      });
      const entregaCercana = await crearPedido({
        datos: { fechaEntrega: fechaISO(2) },
      });

      const res = await auth(request(app).get('/api/pedidos'));
      const ids = res.body.data.map((p) => p.id);

      expect(entregaCercana.fechaEntrega).toBe(fechaISO(2));
      expect(ids.indexOf(entregaCercana.id)).toBeGreaterThanOrEqual(0);
      expect(ids.indexOf(entregaCercana.id)).toBeLessThan(
        ids.indexOf(entregaLejana.id)
      );
    });

    it('filtra por estado usando el slug del front', async () => {
      const res = await auth(request(app).get('/api/pedidos').query({ estado: 'pendiente' }));

      expect(res.status).toBe(200);
      expect(res.body.data.length).toBeGreaterThan(0);
      expect(res.body.data.every((p) => p.estado.nombre === 'Pendiente')).toBe(true);
      expect(res.body.data.map((p) => p.id)).toContain(pedidoPrincipalId);
    });

    it('busca un pedido por su ID exacto', async () => {
      const res = await auth(
        request(app).get('/api/pedidos').query({ cliente: String(pedidoPrincipalId) })
      );

      expect(res.status).toBe(200);
      expect(res.body.data.map((p) => p.id)).toContain(pedidoPrincipalId);
    });

    it('acepta el ID con el prefijo #', async () => {
      const res = await auth(
        request(app).get('/api/pedidos').query({ cliente: `#${pedidoPrincipalId}` })
      );

      expect(res.status).toBe(200);
      expect(res.body.data.map((p) => p.id)).toContain(pedidoPrincipalId);
    });

    it('sigue buscando por el documento numérico del cliente', async () => {
      const detalle = await auth(request(app).get(`/api/pedidos/${pedidoPrincipalId}`));
      const documento = detalle.body.data.cliente.numeroDocumento;

      const res = await auth(
        request(app).get('/api/pedidos').query({ cliente: documento })
      );

      expect(res.status).toBe(200);
      expect(res.body.data.map((p) => p.id)).toContain(pedidoPrincipalId);
    });

    it('pagina el listado y devuelve meta con total y conteos globales', async () => {
      const pendientes = await auth(
        request(app).get('/api/pedidos').query({ estado: 'pendiente' })
      );
      const res = await auth(
        request(app).get('/api/pedidos').query({ page: 1, limit: 2 })
      );

      expect(res.status).toBe(200);
      const { data, meta } = res.body.data;
      expect(Array.isArray(data)).toBe(true);
      expect(data).toHaveLength(Math.min(2, meta.total));
      expect(meta).toMatchObject({ page: 1, limit: 2 });
      expect(meta.total).toBeGreaterThanOrEqual(pendientes.body.data.length);
      expect(meta.totalPages).toBe(Math.max(1, Math.ceil(meta.total / 2)));
      expect(meta.estados.pendiente).toBe(pendientes.body.data.length);
    });

    it('respeta el orden de creación al paginar', async () => {
      const completo = await auth(request(app).get('/api/pedidos'));
      const res = await auth(
        request(app).get('/api/pedidos').query({ page: 1, limit: 3, orden: 'creacion' })
      );

      expect(res.status).toBe(200);
      expect(res.body.data.data.map((p) => p.id)).toEqual(
        completo.body.data.slice(0, 3).map((p) => p.id)
      );
    });

    it('devuelve una página vacía con metadata si se supera el total', async () => {
      const res = await auth(
        request(app).get('/api/pedidos').query({ page: 999, limit: 2 })
      );

      expect(res.status).toBe(200);
      expect(res.body.data.data).toEqual([]);
      expect(res.body.data.meta.page).toBe(999);
      expect(res.body.data.meta.total).toBeGreaterThan(0);
    });

    it('rechaza un límite mayor a 50', async () => {
      const res = await auth(
        request(app).get('/api/pedidos').query({ page: 1, limit: 51 })
      );

      expect(res.status).toBe(422);
      expect(res.body.errors?.[0]?.campo).toBe('limit');
    });

    it('GET /api/pedidos/mios no pagina aunque reciba page y limit', async () => {
      const res = await auth(
        request(app).get('/api/pedidos/mios').query({ page: 1, limit: 1 }),
        tokenCliente
      );

      expect(res.status).toBe(200);
      expect(Array.isArray(res.body.data)).toBe(true);
      expect(res.body.data.length).toBeGreaterThan(1);
    });

    it('PATCH /estado con una transición inválida devuelve 409', async () => {
      const res = await cambiarEstado(pedidoPrincipalId, 'entregado');
      expect(res.status).toBe(409);
    });

    it('bloquea el paso a En preparación si el pedido tiene saldo pendiente', async () => {
      const pedido = await crearPedido();
      const res = await auth(
        request(app)
          .patch(`/api/pedidos/${pedido.id}/estado`)
          .send({ estado: 'en_preparacion' })
      );

      expect(res.status).toBe(409);
    });

    it('Pendiente → En preparación → Despachado', async () => {
      const primero = await cambiarEstado(pedidoPrincipalId, 'en_preparacion');
      expect(primero.status).toBe(200);
      expect(primero.body.data.estado.nombre).toBe('En preparación');

      const segundo = await cambiarEstado(pedidoPrincipalId, 'Despachado');
      expect(segundo.status).toBe(200);
      expect(segundo.body.data.estado.nombre).toBe('Despachado');
    });

    it('el repartidor registra la evidencia sin cambiar el estado', async () => {
      const res = await auth(
        request(app)
          .patch(`/api/pedidos/${pedidoPrincipalId}/entrega`)
          .field('observacionesEntrega', 'Entregado al portero')
          .attach('evidencia', EVIDENCIA, {
            filename: 'evidencia.png',
            contentType: 'image/png',
          }),
        tokenRepartidor
      );

      expect(res.status).toBe(200);
      expect(res.body.data.estado.nombre).toBe('Despachado');
      expect(res.body.data.evidenciaEntrega).toMatch(/^https:\/\/res\.cloudinary\.com\/test\//);
      expect(res.body.data.observacionesEntrega).toBe('Entregado al portero');
    });

    it('el repartidor no puede cambiar el estado (403)', async () => {
      const res = await cambiarEstado(pedidoPrincipalId, 'entregado', tokenRepartidor);
      expect(res.status).toBe(403);
    });

    it('el repartidor no puede editar el pedido (403)', async () => {
      const res = await auth(
        request(app)
          .put(`/api/pedidos/${pedidoPrincipalId}`)
          .send({ direccion: 'Otra dirección 123' }),
        tokenRepartidor
      );
      expect(res.status).toBe(403);
    });

    it('el repartidor puede consultar el listado', async () => {
      const res = await auth(request(app).get('/api/pedidos'), tokenRepartidor);
      expect(res.status).toBe(200);
    });
  });

  describe('Estados finales y evidencia', () => {
    let cancelableId;

    it('el administrador no puede registrar evidencia (403)', async () => {
      const pedido = await crearPedido();
      await cambiarEstado(pedido.id, 'en_preparacion');
      await cambiarEstado(pedido.id, 'Despachado');

      const res = await auth(
        request(app)
          .patch(`/api/pedidos/${pedido.id}/entrega`)
          .attach('evidencia', EVIDENCIA, {
            filename: 'evidencia.png',
            contentType: 'image/png',
          })
      );
      expect(res.status).toBe(403);
    });

    it('PATCH /entrega sin foto y sin evidencia previa devuelve 422', async () => {
      const pedido = await crearPedido();
      await cambiarEstado(pedido.id, 'en_preparacion');
      await cambiarEstado(pedido.id, 'Despachado');

      const res = await auth(
        request(app)
          .patch(`/api/pedidos/${pedido.id}/entrega`)
          .send({ observacionesEntrega: 'Sin foto' }),
        tokenRepartidor
      );
      expect(res.status).toBe(422);

      // Se reutiliza para la prueba de cancelación.
      cancelableId = pedido.id;
    });

    it('exige un motivo de al menos 5 caracteres para cancelar', async () => {
      const pedido = await crearPedido();
      await cambiarEstado(pedido.id, 'en_preparacion');
      await cambiarEstado(pedido.id, 'Despachado');

      const sinMotivo = await auth(
        request(app)
          .patch(`/api/pedidos/${pedido.id}/estado`)
          .send({ estado: 'cancelado' })
      );
      expect(sinMotivo.status).toBe(422);
      expect(sinMotivo.body.errors?.[0]?.campo).toBe('observacionesEntrega');

      const motivoCorto = await auth(
        request(app)
          .patch(`/api/pedidos/${pedido.id}/estado`)
          .send({ estado: 'cancelado', observacionesEntrega: 'abc' })
      );
      expect(motivoCorto.status).toBe(422);
      expect(motivoCorto.body.errors?.[0]?.campo).toBe('observacionesEntrega');
    });

    it('Despachado → Cancelado guarda el motivo y después ya no admite cambios', async () => {
      const res = await cambiarEstado(cancelableId, 'cancelado');
      expect(res.status).toBe(200);
      expect(res.body.data.estado.nombre).toBe('Cancelado');
      expect(res.body.data.observacionesEntrega).toBe(
        'El cliente canceló la entrega de prueba.'
      );

      const otra = await cambiarEstado(cancelableId, 'entregado');
      expect(otra.status).toBe(409);
    });

    it('Despachado → Entregado', async () => {
      const pedidos = await auth(request(app).get('/api/pedidos').query({ estado: 'despachado' }));
      const despachado = pedidos.body.data[0];
      expect(despachado).toBeTruthy();

      const res = await cambiarEstado(despachado.id, 'entregado');
      expect(res.status).toBe(200);
      expect(res.body.data.estado.nombre).toBe('Entregado');
    });

    it('un estado final no permite más transiciones', async () => {
      const pedidos = await auth(request(app).get('/api/pedidos').query({ estado: 'entregado' }));
      const entregado = pedidos.body.data[0];
      expect(entregado).toBeTruthy();

      const res = await cambiarEstado(entregado.id, 'cancelado');
      expect(res.status).toBe(409);
    });
  });

  describe('Reprogramación de entrega', () => {
    it('reprograma para los dos días siguientes a la entrega original', async () => {
      const cancelado = await crearCanceladoConEntrega(0);
      expect(cancelado.fechaCancelacion).toBeTruthy();
      expect(cancelado.observacionesEntrega).toBe(
        'El cliente canceló la entrega de prueba.'
      );

      const res = await reprogramar(cancelado.id, fechaISO(1));
      expect(res.status).toBe(200);
      expect(res.body.data.estado.nombre).toBe('Despachado');
      expect(res.body.data.fechaEntrega).toBe(fechaISO(1));
      expect(res.body.data.observacionesEntrega).toBeNull();

      const despachados = await auth(
        request(app).get('/api/pedidos').query({ estado: 'despachado' })
      );
      expect(despachados.body.data.map((p) => p.id)).toContain(cancelado.id);

      const paraPasado = await crearCanceladoConEntrega(0);
      const resPasado = await reprogramar(paraPasado.id, fechaISO(2));
      expect(resPasado.status).toBe(200);
      expect(resPasado.body.data.fechaEntrega).toBe(fechaISO(2));
    });

    it('si la entrega original fue ayer, solo permite mañana', async () => {
      const cancelado = await crearCanceladoConEntrega(-1);

      const manana = await reprogramar(cancelado.id, fechaISO(1));
      expect(manana.status).toBe(200);
      expect(manana.body.data.fechaEntrega).toBe(fechaISO(1));

      const otro = await crearCanceladoConEntrega(-1);
      const pasado = await reprogramar(otro.id, fechaISO(2));
      expect(pasado.status).toBe(422);
      expect(pasado.body.errors?.[0]?.campo).toBe('fechaEntrega');
    });

    it('rechaza fechas fuera de la ventana de la entrega original', async () => {
      const cancelado = await crearCanceladoConEntrega(0);

      for (const dias of [0, 3]) {
        const res = await reprogramar(cancelado.id, fechaISO(dias));
        expect(res.status).toBe(422);
        expect(res.body.errors?.[0]?.campo).toBe('fechaEntrega');
      }
    });

    it('rechaza cuando ya no quedan fechas futuras', async () => {
      const cancelado = await crearCanceladoConEntrega(-2);

      const res = await reprogramar(cancelado.id, fechaISO(1));
      expect(res.status).toBe(422);
      expect(res.body.errors?.[0]?.campo).toBe('fechaEntrega');
    });

    it('rechaza reprogramar un pedido que no está Cancelado', async () => {
      const pedido = await crearPedido();

      const res = await reprogramar(pedido.id, fechaISO(1));
      expect(res.status).toBe(409);
    });

    it('rechaza reprogramar después de las 48 horas desde la cancelación', async () => {
      const cancelado = await crearPedidoCancelado();
      await query(
        'UPDATE pedido SET fecha_cancelacion = DATE_SUB(NOW(), INTERVAL 3 DAY) WHERE id = ?',
        [cancelado.id]
      );

      const res = await reprogramar(cancelado.id, fechaISO(1));
      expect(res.status).toBe(409);
    });

    it('rechaza reprogramar un cancelado sin fecha de cancelación', async () => {
      const cancelado = await crearPedidoCancelado();
      await query('UPDATE pedido SET fecha_cancelacion = NULL WHERE id = ?', [
        cancelado.id,
      ]);

      const res = await reprogramar(cancelado.id, fechaISO(1));
      expect(res.status).toBe(409);
    });

    it('solo lo permite un rol con Pedidos · Cambiar estado', async () => {
      const cancelado = await crearPedidoCancelado();

      const repartidor = await reprogramar(
        cancelado.id,
        fechaISO(1),
        tokenRepartidor
      );
      expect(repartidor.status).toBe(403);

      const cliente = await reprogramar(cancelado.id, fechaISO(1), tokenCliente);
      expect(cliente.status).toBe(403);
    });
  });

  describe('Rechazo', () => {
    let pedidoId;

    beforeAll(async () => {
      const pedido = await crearPedido();
      pedidoId = pedido.id;
    });

    it('rechazar sin motivo devuelve 422', async () => {
      const res = await auth(request(app).patch(`/api/pedidos/${pedidoId}/rechazar`)).send({});
      expect(res.status).toBe(422);
    });

    it('rechaza con motivo y bloquea cambios posteriores', async () => {
      const res = await auth(request(app).patch(`/api/pedidos/${pedidoId}/rechazar`)).send({
        motivo: 'Comprobante de pago inválido.',
      });

      expect(res.status).toBe(200);
      expect(res.body.data.estado.nombre).toBe('Rechazado');
      expect(res.body.data.motivoRechazo).toBe('Comprobante de pago inválido.');

      const otra = await cambiarEstado(pedidoId, 'en_preparacion');
      expect(otra.status).toBe(409);
    });

    it('no se puede rechazar un pedido que no está Pendiente', async () => {
      const pedidos = await auth(request(app).get('/api/pedidos').query({ estado: 'entregado' }));
      const entregado = pedidos.body.data[0];

      const res = await auth(
        request(app).patch(`/api/pedidos/${entregado.id}/rechazar`).send({
          motivo: 'Motivo con longitud válida.',
        })
      );
      expect(res.status).toBe(409);
    });
  });

  describe('Edición y eliminación', () => {
    it('PUT actualiza la cabecera y conserva las líneas y el domicilio recalculado', async () => {
      const pedido = await crearPedido();
      const otroMunicipio = municipios.find((m) => m.id !== municipio.id);
      const idsLineasOriginales = pedido.lineas.map((linea) => linea.id);

      const res = await auth(request(app).put(`/api/pedidos/${pedido.id}`)).send({
        direccion: 'Carrera 50 # 10-20',
        idMunicipio: otroMunicipio.id,
      });

      expect(res.status).toBe(200);
      expect(res.body.data.direccion).toBe('Carrera 50 # 10-20');
      expect(res.body.data.municipio.id).toBe(otroMunicipio.id);
      expect(res.body.data.precioDomicilio).toBe(otroMunicipio.precioDomicilio);
      expect(res.body.data.lineas).toHaveLength(pedido.lineas.length);
      expect(res.body.data.lineas.map((linea) => linea.id)).toEqual(idsLineasOriginales);
      expect(res.body.data.total).toBe(
        redondear(res.body.data.subtotal + otroMunicipio.precioDomicilio)
      );
    });

    it('PUT reemplaza las líneas de un pedido pendiente y recalcula los totales', async () => {
      const pedido = await crearPedido();
      const lineaOriginal = pedido.lineas[0];

      const res = await auth(request(app).put(`/api/pedidos/${pedido.id}`)).send({
        lineas: [
          {
            id: lineaOriginal.id,
            idProducto: producto.id,
            idPresentacion: presentacion.id,
            cantidadProductos: 3,
            idColorGlaseado: color.id,
            letrasFresas: 'TQM',
          },
          {
            idProducto: producto.id,
            idPresentacion: presentacion.id,
            cantidadProductos: 1,
            idColorGlaseado: color.id,
          },
        ],
      });

      expect(res.status).toBe(200);
      expect(res.body.data.lineas).toHaveLength(2);
      expect(res.body.data.lineas[0].cantidadProductos).toBe(3);
      expect(res.body.data.lineas[1].cantidadProductos).toBe(1);

      const subtotalEsperado = redondear(presentacion.precio * 4);
      expect(res.body.data.subtotal).toBe(subtotalEsperado);
      expect(res.body.data.total).toBe(
        redondear(subtotalEsperado + res.body.data.precioDomicilio)
      );
    });

    it('PUT conserva el precio histórico de una línea sin cambios de producto, presentación ni glaseado', async () => {
      const pedido = await crearPedido();
      const linea = pedido.lineas[0];
      const precioHistorico = 12345.67;
      const nuevaCantidad = linea.cantidadProductos + 1;

      // Simula un pedido viejo cuyo precio unitario ya no coincide con el
      // catálogo actual. Solo se modifica esta línea temporal de prueba.
      await query(
        'UPDATE productoPedido SET precio_unitario = ?, subtotal = ? WHERE id = ?',
        [precioHistorico, redondear(precioHistorico * linea.cantidadProductos), linea.id]
      );

      const res = await auth(request(app).put(`/api/pedidos/${pedido.id}`)).send({
        lineas: [
          {
            id: linea.id,
            idProducto: producto.id,
            idPresentacion: presentacion.id,
            cantidadProductos: nuevaCantidad,
            idColorGlaseado: color.id,
          },
        ],
      });

      expect(res.status).toBe(200);
      expect(res.body.data.lineas[0].precioUnitario).toBe(precioHistorico);
      expect(res.body.data.lineas[0].subtotal).toBe(
        redondear(precioHistorico * nuevaCantidad)
      );
    });

    it('PUT rechaza editar un pedido que ya no está Pendiente', async () => {
      const pedido = await crearPedido();
      await cambiarEstado(pedido.id, 'en_preparacion');

      const res = await auth(request(app).put(`/api/pedidos/${pedido.id}`)).send({
        direccion: 'No debería guardarse 123',
        lineas: [
          {
            id: pedido.lineas[0].id,
            idProducto: producto.id,
            idPresentacion: presentacion.id,
            cantidadProductos: 5,
            idColorGlaseado: color.id,
          },
        ],
      });

      expect(res.status).toBe(409);
    });

    it('PUT con una línea inválida no modifica ni la cabecera ni las líneas', async () => {
      const pedido = await crearPedido();
      const direccionOriginal = pedido.direccion;

      const res = await auth(request(app).put(`/api/pedidos/${pedido.id}`)).send({
        direccion: 'Dirección que no debe guardarse',
        lineas: [
          {
            id: pedido.lineas[0].id,
            idProducto: producto.id,
            idPresentacion: presentacion.id,
            cantidadProductos: 2,
            idColorGlaseado: color.id,
          },
          {
            idProducto: 999999,
            idPresentacion: presentacion.id,
            cantidadProductos: 1,
            idColorGlaseado: color.id,
          },
        ],
      });

      expect(res.status).toBe(400);

      const detalle = await auth(request(app).get(`/api/pedidos/${pedido.id}`));
      expect(detalle.status).toBe(200);
      expect(detalle.body.data.direccion).toBe(direccionOriginal);
      expect(detalle.body.data.lineas).toHaveLength(pedido.lineas.length);
    });

    it('PUT rechaza una línea que pertenece a otro pedido', async () => {
      const pedido = await crearPedido();
      const otroPedido = await crearPedido();

      const res = await auth(request(app).put(`/api/pedidos/${pedido.id}`)).send({
        lineas: [
          {
            id: otroPedido.lineas[0].id,
            idProducto: producto.id,
            idPresentacion: presentacion.id,
            cantidadProductos: 1,
            idColorGlaseado: color.id,
          },
        ],
      });

      expect(res.status).toBe(400);
    });

    it('al editar, un pedido de 41 a 150 fresas no puede quedar para mañana', async () => {
      const pedido = await crearPedido();
      const linea = pedido.lineas[0];

      const res = await auth(request(app).put(`/api/pedidos/${pedido.id}`)).send({
        fechaEntrega: fechaISO(1),
        lineas: [
          {
            id: linea.id,
            idProducto: producto.id,
            idPresentacion: presentacion.id,
            cantidadProductos: 11,
            idColorGlaseado: color.id,
          },
        ],
      });

      expect(res.status).toBe(422);
      expect(res.body.errors?.[0]?.campo).toBe('fechaEntrega');
    });

    it('el administrador puede editar un pedido para superar el umbral de la tienda', async () => {
      const pedido = await crearPedido();
      const linea = pedido.lineas[0];

      const res = await auth(request(app).put(`/api/pedidos/${pedido.id}`)).send({
        fechaEntrega: fechaISO(10),
        lineas: [
          {
            id: linea.id,
            idProducto: producto.id,
            idPresentacion: presentacion.id,
            cantidadProductos: 25,
            idColorGlaseado: color.id,
          },
        ],
      });

      expect(res.status).toBe(200);
      expect(res.body.data.lineas[0].cantidadProductos).toBe(25);
    });

    it('el administrador puede crear un pedido a nombre de un cliente', async () => {
      const pedido = await crearPedido({
        token: tokenAdmin,
        datos: { idUsuario: otroClienteId },
      });

      expect(pedido.cliente.id).toBe(otroClienteId);
    });

    it('un cliente no puede eliminar un pedido (403)', async () => {
      const res = await auth(
        request(app).delete(`/api/pedidos/${pedidosCreados[0]}`),
        tokenCliente
      );
      expect(res.status).toBe(403);
    });

    it('el administrador elimina el pedido y sus líneas', async () => {
      const pedido = await crearPedido();

      const res = await auth(request(app).delete(`/api/pedidos/${pedido.id}`));
      expect(res.status).toBe(200);

      const detalle = await auth(request(app).get(`/api/pedidos/${pedido.id}`));
      expect(detalle.status).toBe(404);

      const lineas = await query(
        'SELECT COUNT(*) AS total FROM productoPedido WHERE id_pedido = ?',
        [pedido.id]
      );
      expect(Number(lineas[0].total)).toBe(0);

      // Ya fue eliminado: no debe reintentarse en el afterAll.
      pedidosCreados.splice(pedidosCreados.indexOf(pedido.id), 1);
    });
  });
});
