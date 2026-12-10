-- DROP DATABASE IF EXISTS chocoberry;  -- descomentar SOLO para recrear desde cero (borra todos los datos)

CREATE DATABASE IF NOT EXISTS chocoberry
    CHARACTER SET utf8mb4
    COLLATE utf8mb4_spanish_ci;

USE chocoberry;

-- CONFIGURACIÓN DEL SISTEMA (clave/valor)

CREATE TABLE configuracion (
    clave VARCHAR(100) NOT NULL,
    valor VARCHAR(255) NOT NULL,
    PRIMARY KEY (clave)
) ENGINE=InnoDB;

-- ROLES, PERMISOS Y USUARIOS

CREATE TABLE rol (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre_rol VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE modulo (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE accion (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE permiso (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL UNIQUE,
    id_modulo INT NOT NULL,
    id_accion INT NOT NULL,
    -- Un permiso es una combinación única módulo + acción
    CONSTRAINT uq_permiso_modulo_accion UNIQUE (id_modulo, id_accion),
    CONSTRAINT fk_permiso_modulo
        FOREIGN KEY (id_modulo) REFERENCES modulo(id),
    CONSTRAINT fk_permiso_accion
        FOREIGN KEY (id_accion) REFERENCES accion(id)
) ENGINE=InnoDB;

CREATE TABLE rolPermiso (
    id_rol INT NOT NULL,
    id_permiso INT NOT NULL,
    PRIMARY KEY (id_rol, id_permiso),
    CONSTRAINT fk_rolPermiso_rol
        FOREIGN KEY (id_rol) REFERENCES rol(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_rolPermiso_permiso
        FOREIGN KEY (id_permiso) REFERENCES permiso(id)
        ON DELETE CASCADE
) ENGINE=InnoDB;

CREATE TABLE usuario (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombres VARCHAR(100) NOT NULL,
    apellidos VARCHAR(100) NOT NULL,
    tipo_documento VARCHAR(20) NOT NULL,
    numero_documento VARCHAR(20) NOT NULL,
    correo VARCHAR(150) NOT NULL UNIQUE,
    contrasena VARCHAR(255) NOT NULL,
    telefono VARCHAR(20),
    direccion VARCHAR(200),
    fecha DATE NOT NULL DEFAULT (CURRENT_DATE),
    estado BOOLEAN NOT NULL DEFAULT TRUE,
    id_rol INT NOT NULL DEFAULT 3, -- por defecto: Cliente (id 3)
    acepta_recordatorios BOOLEAN NOT NULL DEFAULT FALSE,
    fecha_cambio_recordatorios DATETIME NULL,
    CONSTRAINT uq_usuario_numero_documento UNIQUE (numero_documento),
    CONSTRAINT fk_usuario_rol
        FOREIGN KEY (id_rol) REFERENCES rol(id)
) ENGINE=InnoDB;

-- Tokens de un solo uso para recuperación de contraseña y activación de cuentas.
-- Solo se almacena el hash SHA-256 del token.
CREATE TABLE tokenContrasena (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    token_hash CHAR(64) NOT NULL UNIQUE,
    tipo ENUM('recuperacion','activacion') NOT NULL,
    fecha_expiracion DATETIME NOT NULL,
    usado BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT fk_tokenContrasena_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario(id)
        ON DELETE CASCADE,
    INDEX idx_token_usuario_tipo_usado (id_usuario, tipo, usado)
) ENGINE=InnoDB;

-- CATÁLOGOS: PRODUCTOS, PRESENTACIONES, COLORES, ESTADOS, MUNICIPIOS

CREATE TABLE categoria (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    estado BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE producto (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    descripcion VARCHAR(1000),
    estado BOOLEAN NOT NULL DEFAULT TRUE,
    id_categoria INT NOT NULL,
    CONSTRAINT fk_producto_categoria
        FOREIGN KEY (id_categoria) REFERENCES categoria(id)
) ENGINE=InnoDB;

CREATE TABLE colorGlaseado (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE,
    codigo_hex VARCHAR(7) NOT NULL,
    estado BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

-- Una imagen por color de glaseado (hasta 7). `orden = 1` es la portada.
CREATE TABLE imagenProducto (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_producto INT NOT NULL,
    url VARCHAR(500) NOT NULL,
    public_id VARCHAR(255) NULL,
    id_color_glaseado INT NULL,
    orden INT NOT NULL,
    INDEX idx_imagenProducto_color (id_color_glaseado),
    CONSTRAINT fk_imagenProducto_producto
        FOREIGN KEY (id_producto) REFERENCES producto(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_imagenProducto_color
        FOREIGN KEY (id_color_glaseado) REFERENCES colorGlaseado(id)
        ON DELETE SET NULL,
    CONSTRAINT uq_imagenProducto_orden UNIQUE (id_producto, orden),
    CONSTRAINT uq_imagenProducto_color UNIQUE (id_producto, id_color_glaseado),
    CONSTRAINT ck_imagenProducto_orden CHECK (orden BETWEEN 1 AND 7)
) ENGINE=InnoDB;

CREATE TABLE presentacion (
    id INT AUTO_INCREMENT PRIMARY KEY,
    cantidad_fresas INT NOT NULL,
    precio DECIMAL(10,2) NOT NULL,
    estado BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

CREATE TABLE estadosPedido (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE estadosComprobante (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(50) NOT NULL UNIQUE
) ENGINE=InnoDB;

CREATE TABLE municipio (
    id INT AUTO_INCREMENT PRIMARY KEY,
    nombre VARCHAR(100) NOT NULL,
    precio_domicilio DECIMAL(10,2) NOT NULL,
    estado BOOLEAN NOT NULL DEFAULT TRUE
) ENGINE=InnoDB;

-- PEDIDOS

CREATE TABLE pedido (
    id INT AUTO_INCREMENT PRIMARY KEY,
    fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_entrega DATETIME,
    direccion VARCHAR(200) NOT NULL,
    precio_domicilio DECIMAL(10,2) NOT NULL,
    nombre_receptor VARCHAR(100) NOT NULL,
    telefono_receptor VARCHAR(20) NOT NULL,
    motivo_rechazo VARCHAR(255),
    fecha_cancelacion DATETIME,
    -- Entregas
    instrucciones_entrega VARCHAR(255),
    observaciones_entrega VARCHAR(255),
    evidencia_entrega VARCHAR(500),
    evidencia_public_id VARCHAR(255) NULL,
    id_usuario INT NOT NULL,
    id_estado INT NOT NULL,
    id_municipio INT NOT NULL,
    CONSTRAINT fk_pedido_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario(id),
    CONSTRAINT fk_pedido_estado
        FOREIGN KEY (id_estado) REFERENCES estadosPedido(id),
    CONSTRAINT fk_pedido_municipio
        FOREIGN KEY (id_municipio) REFERENCES municipio(id)
) ENGINE=InnoDB;

CREATE TABLE productoPedido (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_pedido INT NOT NULL,
    id_producto INT NOT NULL,
    id_presentacion INT NOT NULL,
    cantidad_productos INT NOT NULL,
    precio_unitario DECIMAL(10,2) NOT NULL,
    subtotal DECIMAL(10,2) NOT NULL,
    letras_fresas VARCHAR(255),
    mensaje_tarjeta VARCHAR(500),
    id_color_glaseado INT,
    CONSTRAINT fk_prodPedido_pedido
        FOREIGN KEY (id_pedido) REFERENCES pedido(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_prodPedido_producto
        FOREIGN KEY (id_producto) REFERENCES producto(id),
    CONSTRAINT fk_prodPedido_presentacion
        FOREIGN KEY (id_presentacion) REFERENCES presentacion(id),
    CONSTRAINT fk_prodPedido_color
        FOREIGN KEY (id_color_glaseado) REFERENCES colorGlaseado(id)
) ENGINE=InnoDB;

-- CAPACIDAD DIARIA DE PRODUCCIÓN (fresas por fecha de entrega)
-- Un día sin fila usa el tope estándar de `configuracion`.
-- max_fresas = 0 significa día bloqueado.

CREATE TABLE capacidadDia (
    id INT AUTO_INCREMENT PRIMARY KEY,
    fecha DATE NOT NULL,
    max_fresas INT NOT NULL,
    CONSTRAINT uq_capacidadDia_fecha UNIQUE (fecha),
    CONSTRAINT ck_capacidadDia_max_fresas CHECK (max_fresas >= 0)
) ENGINE=InnoDB;

-- COMPROBANTES DE PAGO (puede haber varios por pedido)

CREATE TABLE comprobantePago (
    id INT AUTO_INCREMENT PRIMARY KEY,
    url VARCHAR(500) NOT NULL,
    public_id VARCHAR(255) NULL,
    monto DECIMAL(10,2),
    fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    fecha_aprobacion DATETIME NULL,
    motivo_devolucion VARCHAR(255),
    id_pedido INT NOT NULL,
    id_estado INT NOT NULL,
    CONSTRAINT fk_comprobantePago_pedido
        FOREIGN KEY (id_pedido) REFERENCES pedido(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_comprobantePago_estado
        FOREIGN KEY (id_estado) REFERENCES estadosComprobante(id)
) ENGINE=InnoDB;

-- VENTAS (evento: cierre de pago del pedido)
-- Se crea una fila cada vez que, tras aprobar un comprobante, el pedido queda
-- totalmente pagado. `monto` es lo aprobado aún no registrado como venta y
-- `fecha` es la fecha/hora de la aprobación que completó el total.

CREATE TABLE venta (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_pedido INT NOT NULL,
    id_comprobante INT NULL,
    monto DECIMAL(10,2) NOT NULL,
    fecha DATETIME NOT NULL,
    CONSTRAINT fk_venta_pedido
        FOREIGN KEY (id_pedido) REFERENCES pedido(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_venta_comprobante
        FOREIGN KEY (id_comprobante) REFERENCES comprobantePago(id)
        ON DELETE SET NULL,
    CONSTRAINT uq_venta_comprobante UNIQUE (id_comprobante),
    INDEX idx_venta_fecha (fecha),
    INDEX idx_venta_pedido (id_pedido)
) ENGINE=InnoDB;

-- RESEÑAS (por usuario)

CREATE TABLE resena (
    id INT AUTO_INCREMENT PRIMARY KEY,
    calificacion INT NOT NULL CHECK (calificacion BETWEEN 1 AND 5),
    comentario VARCHAR(500),
    fecha DATE NOT NULL DEFAULT (CURRENT_DATE),
    estado BOOLEAN NOT NULL DEFAULT FALSE,
    id_usuario INT NOT NULL,
    CONSTRAINT fk_resena_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario(id)
) ENGINE=InnoDB;

-- QUICKPY CART: carrito persistente, sus líneas y recordatorios por correo

-- Carrito: uno por cliente y su última actividad
CREATE TABLE carrito (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    fecha_ultima_modificacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_carrito_usuario UNIQUE (id_usuario),
    CONSTRAINT fk_carrito_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario(id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Productos del carrito: misma personalización que productoPedido, sin precios.
-- Las relaciones borran en cascada para no bloquear borrar/desactivar catálogo.
CREATE TABLE productoCarrito (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_carrito INT NOT NULL,
    id_producto INT NOT NULL,
    id_presentacion INT NOT NULL,
    cantidad_productos INT NOT NULL,
    letras_fresas VARCHAR(255) NULL,
    mensaje_tarjeta VARCHAR(500) NULL,
    id_color_glaseado INT NULL,
    CONSTRAINT ck_productoCarrito_cantidad CHECK (cantidad_productos > 0),
    CONSTRAINT fk_productoCarrito_carrito
        FOREIGN KEY (id_carrito) REFERENCES carrito(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_productoCarrito_producto
        FOREIGN KEY (id_producto) REFERENCES producto(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_productoCarrito_presentacion
        FOREIGN KEY (id_presentacion) REFERENCES presentacion(id)
        ON DELETE CASCADE,
    CONSTRAINT fk_productoCarrito_color
        FOREIGN KEY (id_color_glaseado) REFERENCES colorGlaseado(id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- Recordatorios: trazabilidad, control de duplicados y rechazo permanente.
-- El historial sobrevive al borrar el carrito o el usuario (id en NULL).
CREATE TABLE recordatorioCarrito (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_carrito INT NULL,
    id_usuario INT NULL,
    correo_destinatario VARCHAR(150) NULL,
    numero_recordatorio INT NOT NULL,
    intentos INT NOT NULL DEFAULT 0,
    fecha_modificacion_carrito DATETIME NOT NULL,
    estado VARCHAR(20) NOT NULL DEFAULT 'pendiente',
    motivo VARCHAR(255) NULL,
    fecha_envio DATETIME NULL,
    CONSTRAINT ck_recordatorioCarrito_numero
        CHECK (numero_recordatorio BETWEEN 1 AND 3),
    CONSTRAINT ck_recordatorioCarrito_intentos
        CHECK (intentos >= 0),
    CONSTRAINT ck_recordatorioCarrito_estado
        CHECK (estado IN ('pendiente', 'enviado', 'fallido', 'omitido')),
    CONSTRAINT uq_recordatorioCarrito_carrito_numero_fecha
        UNIQUE (id_carrito, numero_recordatorio, fecha_modificacion_carrito),
    CONSTRAINT fk_recordatorioCarrito_carrito
        FOREIGN KEY (id_carrito) REFERENCES carrito(id)
        ON DELETE SET NULL,
    CONSTRAINT fk_recordatorioCarrito_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario(id)
        ON DELETE SET NULL,
    INDEX idx_recordatorio_usuario_correo (id_usuario, correo_destinatario, estado, motivo)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;