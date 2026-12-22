# Research: Alta, baja y modificación de productos

## R1. Forma de las mutations

- **Decisión**:
  - `crearProducto(datos: ProductoNuevo!): Producto!`
  - `actualizarProducto(id: ID!, cambios: CambiosProducto!): Producto!`
  - `eliminarProducto(id: ID!): Producto!`
- **Por qué**: un `input` por operación deja que el panel mande un solo objeto. Devolver el
  `Producto` (con `precio` y `activo`) cumple FR-010 sin otra consulta. Los nombres siguen el
  estilo del esquema de referencia (`crearPedido`, `cambiarRol`).
- **Alternativa descartada**: `guardarProducto(id?, datos)`, que mezcla alta y modificación y
  hace más difícil validar los obligatorios.

## R2. Modificación parcial (FR-005)

El `actualizar()` del TP4 pisa todas las columnas: lo que no se manda queda en `0` o `NULL`.

- **Decisión**: en el servicio, `actualizar(id, cambios)` lee la fila, arma
  `fusionado = { ...fila, ...cambios }`, lo valida con el **mismo** esquema completo del alta
  (coherencia con el tipo incluida) y recién ahí hace el `UPDATE` con todas las columnas
  parametrizadas.
- **Ausente vs. `null`**: un campo ausente se conserva. Un `null` explícito en `origen`,
  `tamanio` o `gramosCafe` lo borra. Es lo que permite pasar un café a pastelería (edge case).
  Un `null` en `descripcion` la deja en `''`. En `nombre`, `tipo`, `precioBase`,
  `precioPorGramo` y `activo`, `null` es `BAD_USER_INPUT` ("<Campo> no puede quedar vacío.").
  Una pastelería no necesita mandar `precioPorGramo`: si se omite, se guarda `0`.
- **Concurrencia**: lectura y escritura no van en transacción. Dos admins editando el mismo
  producto al mismo tiempo: gana el último, igual que en el TP4. Se acepta para esta versión.

## R3. Validación (Zod)

Un solo `ProductoSchema` con `superRefine` para la coherencia por tipo:

| Campo | Regla | Mensaje |
|---|---|---|
| `nombre` | `trim`, 1–80 caracteres | "El nombre tiene que tener entre 1 y 80 caracteres." |
| `tipo` | enum GraphQL | (coerción de GraphQL) |
| `descripcion` | hasta 300 caracteres; ausente → `''` | "La descripción puede tener hasta 300 caracteres." |
| `origen` | una clave de `NOTAS_ORIGEN` | "El origen tiene que ser Brasil, Colombia o Etiopía." |
| `tamanio` | `trim`, 1–40 caracteres | "El tamaño tiene que tener entre 1 y 40 caracteres." |
| `gramosCafe` | entero 1–100 | "Los gramos de café tienen que ser un entero entre 1 y 100." |
| `precioBase`, `precioPorGramo` | entero 0–1.000.000 | "El precio base tiene que ser un entero entre 0 y 1.000.000." (y su par) |
| café sin `origen`/`tamanio`/`gramosCafe`/`precioPorGramo` | — | "Un café necesita origen, tamaño, gramos y precio por gramo." |
| pastelería con `origen`/`tamanio`/`gramosCafe` o `precioPorGramo > 0` | — | "Una pastelería no lleva origen, tamaño ni gramos de café." |

- Los mensajes nombran el campo, nunca el valor (edge case: no repetir la entrada).
- `precioPorGramo` de una pastelería se guarda en `0`.
- **Unicidad**: no se consulta antes (habría carrera). Se confía en la base y el `23505` se
  traduce a `BAD_USER_INPUT` con "Ya existe un producto con ese nombre." Como el nombre se
  guarda con `trim`, " Muffin de chocolate " choca con "Muffin de chocolate".
- **Mayúsculas** (lo marcó la revisión de la PR #12): el `UNIQUE` de `productos.nombre`
  distingue mayúsculas, así que "muffin de chocolate" y "Muffin de chocolate" podían
  convivir. Se suma `docker/initdb/04-productos-nombre-unico.sql` con
  `CREATE UNIQUE INDEX IF NOT EXISTS productos_nombre_unico ON productos (lower(nombre));`,
  que choca con el mismo `23505`. Como los scripts de `initdb` corren solo en una base nueva,
  una base existente lo aplica a mano (se documenta en el README, igual que el script 03).
  La carga inicial no tiene nombres repetidos sin distinguir mayúsculas (verificado en la
  tabla de los 20 productos de 010).

## R4. Orden de los controles (FR-009, CA-18)

1. Sesión → `UNAUTHENTICATED`.
2. Rol `admin` → `FORBIDDEN`. Se usa `exigirRol(ctx, 'admin')` de `src/graphql/autorizacion.ts`
   (PR #11).
3. `idValido(id)` → si no, `NOT_FOUND` (un id inválido es "no existe", igual que en
   `producto(id)`).
4. Zod → `BAD_USER_INPUT`.
5. Servicio → `null` = `NOT_FOUND`; `23505` = `BAD_USER_INPUT`.

## R5. Baja (FR-006, CA-13, CA-15)

- **Decisión**: se mantiene `UPDATE productos SET activo = false WHERE id = $1 RETURNING *`.
  Si ya estaba de baja, la fila igual vuelve y la operación termina bien (idempotente).
- **Pedidos viejos**: `pedido_items` guarda `producto_id` (FK sin `ON DELETE`) y
  `precio_unitario`. Como no se borra la fila, el pedido sigue resolviendo el producto y el
  total no se recalcula. El test de CA-13 reemplaza `src/db` con filas falsas de `productos` y
  `pedido_items` (regla 7 de `AGENTS.md`), sin depender de la spec de pedidos.
- **Reactivar (FR-007, CA-11)**: `actualizarProducto(id, { activo: true })`. No hace falta una
  mutation aparte.

## R6. El servicio devuelve el precio

`crear`, `actualizar` y `eliminar` hoy devuelven la fila sin `precio`. Pasan a devolver
`ProductoConPrecio` (`{ ...fila, precio: calcularPrecio(fila) }`), así el mapper `Producto`
de 010 sirve para las tres mutations y la regla sigue en un solo lugar (principio III).

## R7. Lo que no se elimina (y quién lo elimina)

Lo marcó la revisión de la PR #12: borrar acá las rutas REST de productos rompía el alta, la
edición y la baja del panel (`admin.js:291`, `admin.js:311`) hasta que se migre, y dejaba
`GET /api/productos` (`admin.js:257`) sin dueño.

- **Decisión**: esta spec **agrega** la API GraphQL del ABM y **no borra** ninguna ruta REST.
  Las rutas y sus tests se eliminan en la PR que migre la sección de productos del panel
  (la spec del panel, según la asignación de responsabilidades), que es la que deja de
  usarlas. Así ningún merge deja el panel roto.
- **Qué tiene que eliminar esa PR**, con su justificación, para que no quede repartido:

| Qué | Dónde | Lo cubre en GraphQL |
|---|---|---|
| `GET /api/productos` y `GET /api/productos/:id` | `src/routes/productos.routes.ts` y su montaje en `src/app.ts` | `productos` y `producto(id)` (010) |
| `POST/PUT/DELETE /api/admin/productos` | `src/routes/admin.routes.ts` (líneas 151-193) | `crearProducto`, `actualizarProducto`, `eliminarProducto` (esta spec) |
| `tests/productos.test.ts` | heredado, con base | `tests/resolvers/producto.test.ts` e `integration/catalogo.http.test.ts` (010) |
| ids inválidos en `PUT/DELETE /api/admin/productos/:id` | `tests/subidas-regresion.test.ts:90-91` | CA-18 e ids inválidos de esta spec (T006, T018) |
| `GET /api/admin/productos` sin rol admin | `tests/seguridad.test.ts:550` | CA-16 y CA-17 de esta spec (T006) |
| `GET /api/productos/:id` con id inválido → 404 | `tests/validacion-regresion.test.ts:66` | 010: `producto(id)` con id inválido devuelve `null` |

- Lo de `DELETE /api/comentarios` (`tests/permisos-regresion.test.ts:102`) y
  `POST /api/comentarios` (`tests/validacion-regresion.test.ts:41-45`) es de reseñas: lo
  resuelve 011.
- `admin.js` se conecta a estas mutations en la spec del panel: se le pasa el contrato
  ([contracts/abm-productos.graphql](contracts/abm-productos.graphql)) y las constantes de
  operación de ejemplo del [quickstart.md](quickstart.md).
