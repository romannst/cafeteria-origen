-- =============================================================================
-- Nombre de producto único sin distinguir mayúsculas (spec 012, research R3).
-- El UNIQUE de productos.nombre distingue "Muffin" de "muffin"; este índice
-- no. Un alta repetida falla con el código 23505, que la API traduce a
-- BAD_USER_INPUT ("Ya existe un producto con ese nombre.").
--
-- Con un volumen nuevo se ejecuta solo. Sobre una base que ya existe hay que
-- correrlo a mano como administrador:
--
--   docker compose exec -T db psql -U postgres -d origen \
--     < docker/initdb/04-productos-nombre-unico.sql
-- =============================================================================

CREATE UNIQUE INDEX IF NOT EXISTS productos_nombre_unico ON productos (lower(nombre));
