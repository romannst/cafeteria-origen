# Plan 030 — Cola de barra, estados y rendimiento

## Objetivo
Implementar la cola operativa de barra (F6) y los controles de rendimiento/seguridad asociados (F10, Falla 28, Falla 30) sobre la API GraphQL del TP final.

## Pasos
1. **Contrato y validación**
   - Confirmar SDL de `pedidos`, `cambiarEstadoPedido`, `Pedido.mesa`, `Mesa.pedidos`.
   - Agregar argumentos `limite` y `pagina` a `pedidos` (tope servidor) si no están.
   - Definir esquema Zod para filtro/paginación y transición de estados.

2. **Servicio de pedidos (dominio)**
   - Reusar `listar`/`obtenerConItems`/`cambiarEstado` adaptando estados GraphQL (`PENDIENTE`, `EN_PREPARACION`, `LISTO`, `ENTREGADO`, `CANCELADO`).
   - Implementar regla: solo cancelar desde `PENDIENTE`; transiciones lineales para avance.
   - Normalizar mapeo estado DB <-> enum GraphQL.

3. **DataLoaders (F10)**
   - Crear loaders por petición: `mesasPorId` y `pedidosPorMesa`.
   - Resolver `Pedido.mesa` y `Mesa.pedidos` con loaders.
   - Contar SQL en test para 20 pedidos.

4. **Resolvers y autorización**
   - `Query.pedidos`: requiere rol `MOZO|BARISTA|ADMIN`, aplica paginación máxima.
   - `Mutation.cambiarEstadoPedido`: requiere `BARISTA|ADMIN`, valida transición.
   - `Query.pedido`: sigue público por ID (no lista).
   - Errores con `errorGraphQL(codigo, mensaje)`.

5. **Frontend barra (F6)**
   - Crear `src/public/barra.html` y `src/public/js/barra.js`.
   - Una consulta trae pendientes y en preparación (o dos filtradas en una sola operación nombrada por estado según diseño final).
   - Botones de avance según estado; refresco cada 10 s con `setInterval`; mensajes con `textContent`.

6. **Pruebas (TDD)**
   - Rojo: tests de autorización, transición, paginación, N+1, campos sensibles.
   - Verde: implementación mínima.
   - Refactor: extraer helpers de transición/paginación sin cambiar tests.

## Archivos previstos
- `src/graphql/schema.graphql` (extensión paginación)
- `src/graphql/resolvers/Query.ts`, `Mutation.ts`, `Pedido.ts`, `Mesa.ts`, `index.ts`
- `src/graphql/loaders.ts`, `src/graphql/contexto.ts`
- `src/services/pedidos.service.ts`
- `src/public/barra.html`, `src/public/js/barra.js`
- `src/tests/unit/graphql/cola.validacion.test.ts`
- `src/tests/resolvers/cola.test.ts`
- `src/tests/integration/cola-http.test.ts`

## Riesgos
- Divergencia de estados entre REST viejo y enum GraphQL.
- Dependencia de DataLoader/loader plumbing de Persona 1.
- El límite de costo global (Falla 28) puede estar implementado por Persona 1; esta spec cubre la parte de paginación máxima y pruebas de costo en el alcance de pedidos.

## Definición de hecho
- CAs CA-1..CA-8 en verde.
- Conteo SQL demuestra ausencia de N+1.
- `barra.html` operativa con refresco 10s.
- Sin exposición de campos sensibles.
