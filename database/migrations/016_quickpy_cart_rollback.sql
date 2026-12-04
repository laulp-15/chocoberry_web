-- =============================================================================
-- 016_quickpy_cart_rollback.sql
-- Revierte 016_quickpy_cart.sql: elimina las tablas de QuickPy Cart y los dos
-- campos de autorización de `usuario`.
--
-- Es idempotente: se puede ejecutar más de una vez y no falla si algo ya no
-- existe. No afecta pedidos, ventas, productos ni otras tablas existentes.
-- =============================================================================

USE chocoberry;

-- Primero las tablas que dependen de carrito.
DROP TABLE IF EXISTS recordatorioCarrito;
DROP TABLE IF EXISTS productoCarrito;
DROP TABLE IF EXISTS carrito;

-- Luego los campos agregados a usuario.
SET @tiene_fecha_cambio_recordatorios := (
    SELECT COUNT(*)
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'usuario'
       AND COLUMN_NAME = 'fecha_cambio_recordatorios'
);

SET @sql := IF(
    @tiene_fecha_cambio_recordatorios = 1,
    'ALTER TABLE usuario DROP COLUMN fecha_cambio_recordatorios',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @tiene_acepta_recordatorios := (
    SELECT COUNT(*)
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND LOWER(TABLE_NAME) = 'usuario'
       AND COLUMN_NAME = 'acepta_recordatorios'
);

SET @sql := IF(
    @tiene_acepta_recordatorios = 1,
    'ALTER TABLE usuario DROP COLUMN acepta_recordatorios',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
