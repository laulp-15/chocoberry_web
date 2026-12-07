-- =============================================================================
-- 016_quickpy_cart.sql
-- Persistencia de QuickPy Cart: carrito, sus productos y los recordatorios
-- enviados, además de la autorización del cliente para recibirlos.
--
-- No modifica datos ni tablas existentes, salvo los dos campos nuevos de
-- `usuario` autorizados por la especificación. Las fechas se guardan en UTC.
--
-- Es idempotente: se puede ejecutar más de una vez. Para revertirla usa
-- 016_quickpy_cart_rollback.sql.
-- =============================================================================

USE chocoberry;

-- -----------------------------------------------------------------------------
-- 1) Carrito: uno por cliente y su última actividad
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS carrito (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_usuario INT NOT NULL,
    fecha_ultima_modificacion DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    CONSTRAINT uq_carrito_usuario UNIQUE (id_usuario),
    CONSTRAINT fk_carrito_usuario
        FOREIGN KEY (id_usuario) REFERENCES usuario(id)
        ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- -----------------------------------------------------------------------------
-- 2) Productos del carrito: misma personalización que productoPedido, sin
--    precios. Las relaciones no bloquean borrar o desactivar productos,
--    presentaciones ni colores (borrado en cascada).
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS productoCarrito (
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

-- -----------------------------------------------------------------------------
-- 3) Recordatorios: trazabilidad y control de duplicados. Si se elimina el
--    carrito (limpieza de 14 días) el registro se conserva con id_carrito NULL.
-- -----------------------------------------------------------------------------
CREATE TABLE IF NOT EXISTS recordatorioCarrito (
    id INT AUTO_INCREMENT PRIMARY KEY,
    id_carrito INT NULL,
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
        ON DELETE SET NULL
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_spanish_ci;

-- -----------------------------------------------------------------------------
-- 4) Autorización del cliente para recibir recordatorios (falso por defecto)
-- -----------------------------------------------------------------------------
SET @tiene_acepta_recordatorios := (
    SELECT COUNT(*)
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'usuario'
       AND COLUMN_NAME = 'acepta_recordatorios'
);

SET @sql := IF(
    @tiene_acepta_recordatorios = 0,
    'ALTER TABLE usuario ADD COLUMN acepta_recordatorios BOOLEAN NOT NULL DEFAULT FALSE AFTER id_rol',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @tiene_fecha_cambio_recordatorios := (
    SELECT COUNT(*)
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'usuario'
       AND COLUMN_NAME = 'fecha_cambio_recordatorios'
);

SET @sql := IF(
    @tiene_fecha_cambio_recordatorios = 0,
    'ALTER TABLE usuario ADD COLUMN fecha_cambio_recordatorios DATETIME NULL AFTER acepta_recordatorios',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
