-- =============================================================================
-- 015_glaseados_paleta.sql
-- Elimina el glaseado Amarillo y actualiza la paleta a 6 colores.
--
-- Las líneas de pedido que usaban Amarillo se reasignan a Blanco para no
-- romper el FK de productoPedido; luego se borra Amarillo. Las imágenes de
-- producto asociadas a Amarillo quedan sin color por el ON DELETE SET NULL.
--
-- Es idempotente: se puede ejecutar más de una vez.
-- =============================================================================

USE chocoberry;

SET @id_amarillo := (SELECT id FROM colorGlaseado WHERE nombre = 'Amarillo' LIMIT 1);
SET @id_blanco := (SELECT id FROM colorGlaseado WHERE nombre = 'Blanco' LIMIT 1);

-- 1) Las líneas históricas del color retirado pasan a Blanco.
UPDATE productoPedido
   SET id_color_glaseado = @id_blanco
 WHERE id_color_glaseado = @id_amarillo;

-- 2) Se elimina el color retirado (las imágenes quedan con id_color_glaseado NULL).
DELETE FROM colorGlaseado WHERE id = @id_amarillo;

-- 3) Nueva paleta de 6 colores.
UPDATE colorGlaseado SET nombre = 'Blanco',       codigo_hex = '#F3EFE0' WHERE id = @id_blanco;
UPDATE colorGlaseado SET nombre = 'Marrón',       codigo_hex = '#93644B' WHERE nombre = 'Chocolate';
UPDATE colorGlaseado SET nombre = 'Verde Menta',  codigo_hex = '#59C093' WHERE nombre = 'Verde';
UPDATE colorGlaseado SET nombre = 'Rosa Pastel',  codigo_hex = '#E6839F' WHERE nombre = 'Rosa';
UPDATE colorGlaseado SET nombre = 'Azul Celeste', codigo_hex = '#64BFE8' WHERE nombre = 'Azul';
UPDATE colorGlaseado SET nombre = 'Lila',         codigo_hex = '#C38FDD' WHERE nombre = 'Morado';
