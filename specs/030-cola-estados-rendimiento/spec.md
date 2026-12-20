# Especificación 030 — Cola de barra, estados y rendimiento (F6, F10)

**Responsable:** Nikolas Ramos (Persona 4) · **Estado:** borrador · **Rama spec:** `docs/ramos-specs` · **Rama feat:** `feat/ramos-cola-estados`

## Historia
Como personal de la cafetería (mozo, barista o admin) quiero ver la cola de pedidos pendientes y en preparación con su mesa e ítems en una sola consulta, y avanzar el estado de cada pedido, para operar la barra sin recargar toda la pantalla. Como equipo queremos que el listado no dispare consultas N+1 y que la API limite el costo de las consultas.

## Requisitos funcionales
- **RF-1** `pedidos(estado, limite, pagina)` lista pedidos para roles `MOZO`, `BARISTA` y `ADMIN`. Acepta filtro opcional por `estado`. Devuelve resultados paginados con un máximo por página (tope servidor) para evitar respuestas sin límite.
- **RF-2** La cola de barra trae en una sola operación GraphQL los pedidos `PENDIENTE` y `EN_PREPARACION` con su `mesa` e `items` (producto + cantidad + subtotal), suficiente para renderizar `barra.html` sin consultas extra por pedido.
- **RF-3** `cambiarEstadoPedido(id, estado)` permite solo las transiciones válidas: `PENDIENTE -> EN_PREPARACION`, `EN_PREPARACION -> LISTO`, `LISTO -> ENTREGADO`. Solo se cancela desde `PENDIENTE`. Roles permitidos: `BARISTA` y `ADMIN`.
- **RF-4** `Pedido.mesa` y `Mesa.pedidos(estado)` se resuelven con DataLoaders por petición (batch por `mesa_id` / por mesa) para evitar N+1. Se demuestra con conteo de consultas SQL para 20 pedidos con productos y mesas.
- **RF-5** `barra.html` muestra pendientes y en preparación, permite avanzar estado y refresca la cola cada 10 segundos. Usa solo `consultar()` de `public/js/graphql.js` y muestra errores con `textContent`.
- **RF-6** Campos sensibles (por ejemplo credenciales/hash) no son seleccionables desde el esquema ni expuestos por resolvers de usuarios/pedidos.

## Criterios de aceptación
| # | Dado / cuando / entonces | Test |
|---|---|---|
| CA-1 | Dado un usuario con rol `MOZO`, `BARISTA` o `ADMIN` autenticado, cuando consulta `pedidos(estado: PENDIENTE)`, entonces recibe la lista con mesa e ítems; dado un usuario `CLIENTE` o no autenticado, recibe `FORBIDDEN`/`UNAUTHENTICATED`. | `cola.test.ts` |
| CA-2 | Dado un pedido `PENDIENTE`, cuando un `BARISTA` ejecuta `cambiarEstadoPedido` a `EN_PREPARACION` y luego a `LISTO`, entonces el estado avanza; cuando intenta `LISTO -> ENTREGADO -> ...` inválido o salta estados, recibe `BAD_USER_INPUT`. | `cola.test.ts` |
| CA-3 | Dado un pedido `PENDIENTE`, cuando un `BARISTA`/`ADMIN` lo cancela, entonces pasa a `CANCELADO`; dado un pedido `EN_PREPARACION` (o posterior), cuando se intenta cancelar, recibe `BAD_USER_INPUT`/`FORBIDDEN` según regla. | `cola.test.ts` |
| CA-4 | Dado un visitante con el ID de su propio pedido, cuando consulta `pedido(id)` recibe su pedido; cuando consulta `pedidos` (listado) sin rol de staff, no puede listar los demás (rechazo por autorización). | `cola.test.ts` |
| CA-5 | Dado 20 pedidos con productos y mesas, cuando se consulta el listado con mesa e ítems, entonces el número de consultas SQL está acotado (no escala como N+1 por pedido). | `cola-dataloader.test.ts` |
| CA-6 | Dado una consulta con costo/alias excesivo o profundidad abusiva sobre pedidos, cuando se ejecuta, entonces es rechazada por la regla de costo/límites (Falla 28). | `seguridad-cola.test.ts` |
| CA-7 | Dado la petición de listado, cuando se pide `limite` mayor al máximo, entonces el servidor aplica el tope (paginación con máximo). | `cola.test.ts` |
| CA-8 | Dado el esquema/resolvers, cuando se inspeccionan campos de usuario expuestos, entonces no existe campo de contraseña/hash/token; un visitante no puede obtener datos sensibles (Falla 30). | `seguridad-cola.test.ts` |
| CA-9 | Dado `barra.html` cargada como barista, cuando la cola se refresca, entonces se hace una consulta GraphQL cada 10 segundos y la UI actualiza pendientes/en preparación sin recargar la página. | `barra.e2e` (manual/integración) |

## Contrato GraphQL (fragmento SDL)
```graphql
type Mesa {
  id: ID!
  numero: Int!
  pedidos(estado: EstadoPedido): [Pedido!]!
}

type Pedido {
  id: ID!
  mesa: Mesa
  estado: EstadoPedido!
  items: [ItemPedido!]!
  total: Int!
  creadoEn: String!
}

type Query {
  pedido(id: ID!): Pedido
  pedidos(mesaId: Int, estado: EstadoPedido, limite: Int, pagina: Int): [Pedido!]! # BARISTA, MOZO, ADMIN
}

type Mutation {
  cambiarEstadoPedido(id: ID!, estado: EstadoPedido!): Pedido! # BARISTA, ADMIN
}
```

> Nota: `limite`/`pagina` son la extensión de contrato propuesta por Persona 4 para cumplir Falla 28 (paginación con máximo). Se coordina con Persona 1/3 antes de integrar.

## Diseño técnico
- **Resolvers:** `Query.pedidos` (autoriza rol staff, valida filtro/paginación, delega a servicio), `Query.pedido` (público por id, ya existente), `Mutation.cambiarEstadoPedido` (autoriza barista/admin, valida transición con Zod/regla de dominio), `Pedido.mesa` (DataLoader por `mesa_id`), `Mesa.pedidos` (DataLoader por mesa, con filtro estado opcional).
- **Servicios:** extender `pedidos.service` con `listarParaBarra({ estado, mesaId, limite, pagina })` y `cambiarEstado(id, estadoNuevo, rol)` que valide la máquina de estados.
- **DataLoaders (por petición):** `mesaPorId`, `pedidosPorMesaId` (y/o items por pedido si se requiere) creados en `contexto.ts`/`loaders.ts` y usados por resolvers de tipo.
- **Validación (Zod):** `estado` enum, `limite` entero 1..MAX, `pagina` entero >=1, transición de estado válida.
- **Errores GraphQL:** `UNAUTHENTICATED`, `FORBIDDEN`, `BAD_USER_INPUT`, `NOT_FOUND` con mensajes en castellano y sin stack/SQL.

## Seguridad (Fallas 28 y 30)
- **Falla 28 (costo/paginación):** límite máximo de resultados por defecto y tope duro (ej. 50). Rechazar `limite` fuera de rango. Mantener límite de complejidad/alias/profundidad del servidor (coordina con Persona 1).
- **Falla 30 (campos sensibles):** no exponer `password`/hash en ningún tipo GraphQL; verificar que el tipo `Usuario` solo tenga `id`, `usuario`, `nombre`, `rol`. Listado de pedidos solo para staff.

## Riesgos y dependencias
- Depende del contrato de contexto/sesión de Persona 1 (`ctx.usuario`, `exigirRol`).
- Depende del esquema base y de que `Pedido`/`Mesa`/`ItemPedido` estén en el SDL (ya están en tp-final).
- El modelo de estados en DB puede diferir (`abierto` en REST vs `PENDIENTE` en GraphQL): la migración debe mapear/normalizar.
- Coordinar con Persona 3 la forma de `pedido(id)` público y con Persona 5 el uso del panel.

## Fuera de alcance
- Creación de pedido/carrito (Persona 3).
- Pantallas de admin/reportes (Persona 5).
- Rate limit/login/introspección global (Persona 1).

## Evidencia esperada
- Commits: `spec: cola-estados-rendimiento`, `test: cola-estados-rendimiento (rojo)`, `feat: cola-estados-rendimiento (verde)`.
- Tests unitarios/resolvers/integración + conteo SQL N+1.
- `docs/sesiones/` export de sesión de seguridad (Persona 4).
- Entrada en `USO-DE-IA.md` (al menos una sobre Falla 28 o 30).
