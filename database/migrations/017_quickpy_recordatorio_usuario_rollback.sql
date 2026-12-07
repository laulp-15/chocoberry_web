-- =============================================================================
-- 017_quickpy_recordatorio_usuario_rollback.sql
-- Revierte 017_quickpy_recordatorio_usuario.sql sin afectar los registros de
-- recordatorios ni el resto de tablas.
--
-- Es idempotente: se puede ejecutar más de una vez.
-- =============================================================================

USE chocoberry;

-- 1) Llave foránea
SET @tiene_fk := (
    SELECT COUNT(*)
      FROM information_schema.TABLE_CONSTRAINTS
     WHERE CONSTRAINT_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'recordatoriocarrito'
       AND CONSTRAINT_NAME = 'fk_recordatorioCarrito_usuario'
       AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);

SET @sql := IF(
    @tiene_fk = 1,
    'ALTER TABLE recordatorioCarrito DROP FOREIGN KEY fk_recordatorioCarrito_usuario',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 2) Índice
SET @tiene_indice := (
    SELECT COUNT(*)
      FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'recordatoriocarrito'
       AND INDEX_NAME = 'idx_recordatorio_usuario_correo'
);

SET @sql := IF(
    @tiene_indice = 1,
    'ALTER TABLE recordatorioCarrito DROP INDEX idx_recordatorio_usuario_correo',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- 3) Columnas nuevas
SET @tiene_correo_destinatario := (
    SELECT COUNT(*)
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'recordatoriocarrito'
       AND COLUMN_NAME = 'correo_destinatario'
);

SET @sql := IF(
    @tiene_correo_destinatario = 1,
    'ALTER TABLE recordatorioCarrito DROP COLUMN correo_destinatario',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @tiene_id_usuario := (
    SELECT COUNT(*)
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'recordatoriocarrito'
       AND COLUMN_NAME = 'id_usuario'
);

SET @sql := IF(
    @tiene_id_usuario = 1,
    'ALTER TABLE recordatorioCarrito DROP COLUMN id_usuario',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
