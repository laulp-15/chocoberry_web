-- =============================================================================
-- 014_producto_imagen_color.sql
-- Asocia cada imagen de producto con un color de glaseado: ahora hay una imagen
-- por cada color activo (máximo 7) y el detalle de producto muestra la imagen
-- del color seleccionado.
--
-- Las imágenes existentes quedan con id_color_glaseado NULL y se siguen usando
-- como portada/fallback hasta que se les asigne un color desde el panel.
--
-- Es repetible: cada bloque comprueba information_schema antes de alterar.
-- =============================================================================

USE chocoberry;

-- -----------------------------------------------------------------------------
-- 1) Nueva columna: color de glaseado de la imagen
-- -----------------------------------------------------------------------------
SET @tiene_columna_color := (
    SELECT COUNT(*)
      FROM information_schema.COLUMNS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'imagenProducto'
       AND COLUMN_NAME = 'id_color_glaseado'
);

SET @sql := IF(
    @tiene_columna_color = 0,
    'ALTER TABLE imagenProducto ADD COLUMN id_color_glaseado INT NULL AFTER public_id',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------
-- 2) Índice para el FK (MySQL lo crea solo si falta; aquí queda explícito)
-- -----------------------------------------------------------------------------
SET @tiene_indice_color := (
    SELECT COUNT(*)
      FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'imagenProducto'
       AND INDEX_NAME = 'idx_imagenProducto_color'
);

SET @sql := IF(
    @tiene_indice_color = 0,
    'ALTER TABLE imagenProducto ADD INDEX idx_imagenProducto_color (id_color_glaseado)',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------
-- 3) FK al color (si se elimina un color, la imagen queda sin color)
-- -----------------------------------------------------------------------------
SET @tiene_fk_color := (
    SELECT COUNT(*)
      FROM information_schema.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'imagenProducto'
       AND CONSTRAINT_NAME = 'fk_imagenProducto_color'
       AND CONSTRAINT_TYPE = 'FOREIGN KEY'
);

SET @sql := IF(
    @tiene_fk_color = 0,
    'ALTER TABLE imagenProducto ADD CONSTRAINT fk_imagenProducto_color
        FOREIGN KEY (id_color_glaseado) REFERENCES colorGlaseado(id)
        ON DELETE SET NULL',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------
-- 4) Una sola imagen por color dentro de un producto
-- -----------------------------------------------------------------------------
SET @tiene_uq_color := (
    SELECT COUNT(*)
      FROM information_schema.STATISTICS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'imagenProducto'
       AND INDEX_NAME = 'uq_imagenProducto_color'
);

SET @sql := IF(
    @tiene_uq_color = 0,
    'ALTER TABLE imagenProducto ADD CONSTRAINT uq_imagenProducto_color
        UNIQUE (id_producto, id_color_glaseado)',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

-- -----------------------------------------------------------------------------
-- 5) Ampliar el tope de imágenes de 4 a 7 (una por color activo)
-- -----------------------------------------------------------------------------
SET @tiene_check_viejo := (
    SELECT COUNT(*)
      FROM information_schema.TABLE_CONSTRAINTS
     WHERE TABLE_SCHEMA = DATABASE()
       AND TABLE_NAME = 'imagenProducto'
       AND CONSTRAINT_NAME = 'ck_imagenProducto_orden'
       AND CONSTRAINT_TYPE = 'CHECK'
);

SET @sql := IF(
    @tiene_check_viejo > 0,
    'ALTER TABLE imagenProducto DROP CONSTRAINT ck_imagenProducto_orden',
    'SELECT 1'
);

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;

SET @sql := 'ALTER TABLE imagenProducto
    ADD CONSTRAINT ck_imagenProducto_orden CHECK (orden BETWEEN 1 AND 7)';

PREPARE stmt FROM @sql;
EXECUTE stmt;
DEALLOCATE PREPARE stmt;
