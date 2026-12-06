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
  En los campos obligatorios (`nombre`, `tipo`, `precioBase`), `null` es `BAD_USER_INPUT`.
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
- **Unicidad**: no se consulta antes (habría carrera). Se confía en el `UNIQUE` de la base y el
  `23505` se traduce a `BAD_USER_INPUT` con "Ya existe un producto con ese nombre." Como el
  nombre se guarda con `trim`, " Muffin de chocolate " choca con "Muffin de chocolate".

## R4. Orden de los controles (FR-009, CA-18)

1. Sesión → `UNAUTHENTICATED`.
2. Rol `admin` → `FORBIDDEN`. Se usa el helper de Persona 1 (`exigirRol(ctx, 'admin')`) y se
   reutiliza `ROLES_ADMIN` del TP4 si Persona 1 no lo reemplaza.
3. `idValido(id)` → si no, `NOT_FOUND` (un id inválido es "no existe", igual que en
   `producto(id)`).
4. Zod → `BAD_USER_INPUT`.
5. Servicio → `null` = `NOT_FOUND`; `23505` = `BAD_USER_INPUT`.

## R5. Baja (FR-006, CA-13, CA-15)

- **Decisión**: se mantiene `UPDATE productos SET activo = false WHERE id = $1 RETURNING *`.
  Si ya estaba de baja, la fila igual vuelve y la operación termina bien (idempotente).
- **Pedidos viejos**: `pedido_items` guarda `producto_id` (FK sin `ON DELETE`) y
  `precio_unitario`. Como no se borra la fila, el pedido sigue resolviendo el producto y el
  total no se recalcula. El test de CA-13 inserta un pedido por SQL en la base de test, para no
  depender de la spec de pedidos de Persona 3.
- **Reactivar (FR-007, CA-11)**: `actualizarProducto(id, { activo: true })`. No hace falta una
  mutation aparte.

## R6. El servicio devuelve el precio

`crear`, `actualizar` y `eliminar` hoy devuelven la fila sin `precio`. Pasan a devolver
`ProductoConPrecio` (`{ ...fila, precio: calcularPrecio(fila) }`), así el mapper `Producto`
de 010 sirve para las tres mutations y la regla sigue en un solo lugar (principio III).

## R7. Lo que se elimina

- Las rutas `POST/PUT/DELETE /api/admin/productos` de `src/routes/admin.routes.ts`
  (líneas 151-193). El resto de `admin.routes.ts` es de otros integrantes y no se toca.
- Persona 5 conecta `admin.js` a estas mutations: se le pasa el contrato
  ([contracts/abm-productos.graphql](contracts/abm-productos.graphql)) y las constantes de
  operación de ejemplo del [quickstart.md](quickstart.md).
