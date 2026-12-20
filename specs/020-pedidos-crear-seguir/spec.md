# Especificación 020 — Creación y seguimiento de pedidos (F4, F5)

**Responsable:** Ramiro Olea (Persona 3) · **Estado:** aprobada · **Tests:** `src/tests/unit/graphql/validacion-pedido.test.ts`, `src/tests/resolvers/pedido.test.ts`, `src/tests/integration/pedidos-http.test.ts`

## Historia
Como cliente de Cafetería Origen quiero crear un pedido (con o sin mesa) y seguir su estado sin iniciar sesión, conservando mi carrito si hay un error, para completar el recorrido del cliente sobre GraphQL manteniendo las reglas del TP4.

## Requisitos funcionales
- **RF-1** `crearPedido(input)` acepta `mesaId` opcional (`null` u omitido para retirar en la barra) y entre 1 y 20 ítems con cantidad entera entre 1 y 20.
- **RF-2** El precio unitario y el `total` salen de los servicios/dominio (`calcularPrecio()`), nunca recalculados en resolvers ni en el front; el pedido se crea en estado `PENDIENTE`.
- **RF-3** `pedido(id)` es público (sin sesión) y devuelve estado, ítems, total y `mesa` (si aplica); si no existe, devuelve `NOT_FOUND`.
- **RF-4** Las mutaciones `resetear` y `sembrar` solo están habilitadas cuando `NODE_ENV=test` (no disponibles en producción).
- **RF-5** El frontend (`src/public/js/app.js`) usa únicamente `consultar()` de `src/public/js/graphql.js`, muestra `errors[0].message` con `textContent` y conserva el carrito si el pedido es rechazado.

## Criterios de aceptación
| # | Dado / cuando / entonces | Test |
|---|---|---|
| CA-1 | Dado 2 expresos medianos de Colombia y 1 muffin (mesa 4 o `mesaId: null`), cuando se ejecuta `CrearPedido`, entonces se crea en `PENDIENTE` con total `$17.220` | pedido, pedidos-http |
| CA-2 | Dado cantidad `0`, `21`, decimal, `items` vacío/`21`, o mesa/producto inexistente, cuando se ejecuta `CrearPedido`, entonces devuelve `BAD_USER_INPUT` | validacion-pedido, pedido |
| CA-3 | Dado un pedido existente y sin sesión, cuando se consulta `pedido(id)`, entonces devuelve estado, ítems, total y mesa; si no existe, `NOT_FOUND` | pedido |
| CA-4 | Dado un carrito con ítems y un error de GraphQL en `CrearPedido`, cuando falla `consultar()`, entonces se muestra `message` con `textContent` y no se vacía el carrito | app / e2e |
| CA-5 | Dado `NODE_ENV=test`, cuando se ejecutan `resetear` y `sembrar`, entonces reinician y siembran datos de prueba; fuera de `test` son rechazadas | pedido, pedidos-http |

## Decisiones y casos borde
- Los errores esperados (Zod, rangos, inexistentes) responden con `extensions.code` en castellano (`BAD_USER_INPUT` / `NOT_FOUND`) y nunca filtran stack trace ni SQL.
- Las operaciones llevan nombre y pasan variables parametrizadas (sin interpolación de strings).
- La cola de la barra (`barra.html`), transiciones de estado del personal y la Falla 32 quedan fuera de esta spec (esta última en su rama/PR correspondiente).
