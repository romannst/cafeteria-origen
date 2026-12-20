# Tareas 020 — Creación y seguimiento de pedidos (TDD)

- [ ] T001 **Rojo** `src/tests/unit/graphql/validacion-pedido.test.ts` (CA-2)
- [ ] T002 **Rojo** `src/tests/resolvers/pedido.test.ts` (CA-1, CA-2, CA-3, CA-5)
- [ ] T003 **Rojo** `src/tests/integration/pedidos-http.test.ts` (CA-1, CA-5)
- [ ] T004 **Verde** `src/graphql/validacion-pedido.ts` + guard `NODE_ENV=test` (CA-2, CA-5)
- [ ] T005 **Verde** resolvers de `pedido`, `crearPedido`, `resetear` y `sembrar` delegando a `src/services/` (CA-1, CA-3, CA-5)
- [ ] T006 **Verde** migración de carrito, confirmación y seguimiento en `src/public/js/app.js` usando `src/public/js/graphql.js` (CA-4)
- [ ] T007 Refactor y `npm run typecheck && npm test`
