-- =============================================================================
-- 017_quickpy_recordatorio_usuario.sql
-- Conserva el rechazo permanente de QuickPy Cart aunque se elimine el carrito.
--
-- `recordatorioCarrito` se enlazaba con el usuario únicamente a través del
-- carrito. Como la limpieza de 14 días elimina el carrito y deja su id en NULL,
-- el rechazo permanente se perdía. Se agregan id_usuario y el correo usado en
-- el envío para mantener la trazabilidad sin depender del carrito.
--
-- Es idempotente y no modifica datos existentes salvo el relleno de las dos
-- columnas nuevas. Para revertirla usa 017_quickpy_recordatorio_usuario_rollback.sql.
-- =============================================================================

USE chocoberry;

-- -----------------------------------------------------------------------------
-- 1) Columnas nuevas
-- -----------------------------------------------------------------------------
SET @tiene_id_usuario := (
    SELECT COUNT(*)
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'recordatoriocarrito'
       AND COLUMN_NAME = 'id_usuario'
);

SET @sql := IF(
    @tiene_id_usuario = 0,
    'ALTER TABLE recordatorioCarrito ADD COLUMN id_usuario INT NULL AFTER id_carrito',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @tiene_correo_destinatario := (
    SELECT COUNT(*)
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'recordatoriocarrito'
       AND COLUMN_NAME = 'correo_destinatario'
);

SET @sql := IF(
    @tiene_correo_destinatario = 0,
    'ALTER TABLE recordatorioCarrito ADD COLUMN correo_destinatario VARCHAR(150) NULL AFTER id_usuario',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------
-- 2) Rellenar los registros existentes desde el carrito y el usuario
-- -----------------------------------------------------------------------------
UPDATE recordatorioCarrito r
  JOIN carrito c ON c.id = r.id_carrito
  JOIN usuario u ON u.id = c.id_usuario
   SET r.id_usuario = c.id_usuario,
       r.correo_destinatario = u.correo
 WHERE r.id_carrito IS NOT NULL
   AND (r.id_usuario IS NULL OR r.correo_destinatario IS NULL);

-- -----------------------------------------------------------------------------
-- 3) Índice para la comprobación de rechazo permanente
-- -----------------------------------------------------------------------------
SET @tiene_indice := (
    SELECT COUNT(*)
      FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'recordatoriocarrito'
       AND INDEX_NAME = 'idx_recordatorio_usuario_correo'
);

SET @sql := IF(
    @tiene_indice = 0,
    'ALTER TABLE recordatorioCarrito ADD INDEX idx_recordatorio_usuario_correo (id_usuario, correo_destinatario, estado, motivo)',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------
-- 4) Llave foránea con el usuario (el historial sobrevive al borrar el usuario)
-- -----------------------------------------------------------------------------
SET @tiene_fk := (
    SELECT COUNT(*)
      FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'recordatoriocarrito'
       AND CONSTRAINT_NAME = 'fk_recordatorioCarrito_usuario'
       AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);

SET @sql := IF(
    @tiene_fk = 0,
    'ALTER TABLE recordatorioCarrito ADD CONSTRAINT fk_recordatorioCarrito_usuario FOREIGN KEY (id_usuario) REFERENCES usuario(id) ON DELETE SET NULL',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
