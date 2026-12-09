-- =============================================================================
-- 018_ventas_por_aprobacion.sql
-- Registra una venta cada vez que un pedido queda totalmente pagado tras
-- aprobar un comprobante. La venta guarda el monto incremental aprobado y la
-- fecha/hora de la aprobación que completó el total.
--
-- Además agrega `fecha_aprobacion` a comprobantePago (la `fecha` existente es
-- la de subida) y migra el histórico: para pedidos ya pagados se crea una venta
-- por cada comprobante aprobado, usando la fecha de subida como aproximación de
-- la fecha de aprobación.
--
-- Se puede ejecutar más de una vez.
-- =============================================================================

USE chocoberry;

-- 1) Fecha/hora de aprobación del comprobante.
SET @tiene_fecha_aprobacion := (
    SELECT COUNT(*)
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'comprobantePago'
       AND COLUMN_NAME = 'fecha_aprobacion'
);

SET @sql_fecha_aprobacion := IF(
    @tiene_fecha_aprobacion = 0,
    'ALTER TABLE comprobantePago ADD COLUMN fecha_aprobacion DATETIME NULL AFTER fecha',
    'SELECT 1'
);

PREPARE stmt FROM @sql_fecha_aprobacion;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2) Defensivo: si `fecha` quedó como DATE en alguna base antigua, pasarla a
-- DATETIME para conservar la hora. En las bases actuales ya es DATETIME.
SET @fecha_es_date := (
    SELECT COUNT(*)
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'comprobantePago'
       AND COLUMN_NAME = 'fecha'
       AND DATA_TYPE = 'date'
);

SET @sql_fecha_datetime := IF(
    @fecha_es_date = 1,
    'ALTER TABLE comprobantePago MODIFY COLUMN fecha DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP',
    'SELECT 1'
);

PREPARE stmt FROM @sql_fecha_datetime;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3) Tabla de ventas (evento: cierre de pago del pedido).
CREATE TABLE IF NOT EXISTS venta (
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

-- 4) Histórico: los aprobados previos no tienen hora de aprobación; se usa la
-- de subida como aproximación.
UPDATE comprobantePago cp
  JOIN estadosComprobante ec ON ec.id = cp.id_estado
   SET cp.fecha_aprobacion = cp.fecha
 WHERE ec.nombre = 'Aprobado'
   AND cp.fecha_aprobacion IS NULL;

-- 5) Histórico: para pedidos totalmente pagados, una venta por comprobante
-- aprobado. Idempotente gracias a uq_venta_comprobante / NOT EXISTS.
INSERT INTO venta (id_pedido, id_comprobante, monto, fecha)
SELECT cp.id_pedido, cp.id, cp.monto, COALESCE(cp.fecha_aprobacion, cp.fecha)
  FROM comprobantePago cp
  JOIN estadosComprobante ec ON ec.id = cp.id_estado AND ec.nombre = 'Aprobado'
  JOIN pedido p ON p.id = cp.id_pedido
 WHERE cp.monto IS NOT NULL
   AND cp.monto > 0
   AND (
        (SELECT COALESCE(SUM(pp.subtotal), 0)
           FROM productoPedido pp
          WHERE pp.id_pedido = p.id) + p.precio_domicilio
       ) > 0
   AND (
        (SELECT COALESCE(SUM(cp2.monto), 0)
           FROM comprobantePago cp2
           JOIN estadosComprobante ec2 ON ec2.id = cp2.id_estado AND ec2.nombre = 'Aprobado'
          WHERE cp2.id_pedido = p.id
            AND cp2.monto IS NOT NULL)
       ) >= (
        (SELECT COALESCE(SUM(pp.subtotal), 0)
           FROM productoPedido pp
          WHERE pp.id_pedido = p.id) + p.precio_domicilio
       )
   AND NOT EXISTS (
        SELECT 1 FROM venta v WHERE v.id_comprobante = cp.id
       )
 ORDER BY cp.fecha ASC, cp.id ASC;
