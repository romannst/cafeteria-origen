# Plan 020 — Creación y seguimiento de pedidos

## Contexto técnico
Node, Express, TypeScript estricto, Apollo Server 4 (`@apollo/server`), `graphql` 16, Zod, Vitest + Supertest. Se reutilizan `src/services/` y el contexto/loaders de `src/graphql/`.

## Estructura
- `src/graphql/schema.graphql`       esquema SDL (fuente de verdad; regenerar tipos con `npm run codegen`)
- `src/graphql/validacion-pedido.ts`  esquemas Zod para `NuevoPedidoInput` y `ItemPedidoInput`
- `src/graphql/resolvers/`            resolver de `Query.pedido`, `Mutation.crearPedido` y guard de `resetear`/`sembrar`
- `src/graphql/contexto.ts`           usuario de sesión y `loaders` (evitar N+1)
- `src/public/js/graphql.js`          cliente único `consultar(operacion, variables)`
- `src/public/js/app.js`              carrito, confirmación y seguimiento con `textContent`
- `src/tests/unit/graphql/`           tests unitarios Zod
- `src/tests/resolvers/`              tests con `server.executeOperation`
- `src/tests/integration/`            tests HTTP con Supertest

## Decisiones
1. **Validación antes del dominio**: Zod rechaza entradas inválidas con `BAD_USER_INPUT` antes de llamar a `src/services/`.
2. **Guard explícito de entorno**: `resetear` y `sembrar` exigen `NODE_ENV === "test"`.
3. **Carrito intacto ante error**: el catch de la UI no limpia el estado del carrito.
4. **Respeto estricto de TDD**: commits en orden `spec` → `test (... rojo)` → `feat (... verde)` → `refactor`, sin modificar tests para hacerlos pasar.

## Riesgos
- Desalineación con tipos generados: ejecutar `npm run codegen` y `npm run typecheck` antes de abrir el PR.
- Consultas N+1 en `Pedido.items` / `Pedido.mesa`: delegar en los `loaders` del contexto.
