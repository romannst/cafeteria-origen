# Tasks 030 — Cola de barra, estados y rendimiento

## Trazabilidad
- F6 / CA-1, CA-4, CA-9: cola de barra + autorización listado
- F6 / CA-2, CA-3: transición de estados
- F10 / CA-5: DataLoaders y conteo SQL
- Falla 28 / CA-6, CA-7: límite de costo/paginación máxima
- Falla 30 / CA-8: campos sensibles no expuestos

## Tareas

- [ ] T1 (spec) Redactar spec/plan/tasks y revisar con el equipo.  
  **Test asociado:** revisión de criterios CA-1..CA-9 contra PDF.

- [ ] T2 (rojo) Crear tests de transición de estados y autorización de `pedidos`/`cambiarEstadoPedido`.  
  **CA:** CA-1, CA-2, CA-3, CA-4.  
  **Test:** `src/tests/resolvers/cola.test.ts`.

- [ ] T3 (rojo) Crear test de paginación máxima (`limite` tope).  
  **CA:** CA-7.  
  **Test:** `src/tests/unit/graphql/cola.validacion.test.ts`.

- [ ] T4 (rojo) Crear test de conteo SQL para 20 pedidos (DataLoader).  
  **CA:** CA-5.  
  **Test:** `src/tests/integration/cola-dataloader.test.ts`.

- [ ] T5 (rojo) Crear test de seguridad: listado no público y sin campos sensibles.  
  **CA:** CA-4, CA-6, CA-8.  
  **Test:** `src/tests/resolvers/seguridad-cola.test.ts`.

- [ ] T6 (verde) Implementar servicio de transición/paginación en `pedidos.service.ts`.  
  **CA:** CA-2, CA-3, CA-7.

- [ ] T7 (verde) Implementar resolvers `Query.pedidos`, `Mutation.cambiarEstadoPedido`, `Pedido.mesa`, `Mesa.pedidos` + loaders.  
  **CA:** CA-1, CA-2, CA-3, CA-4, CA-5.

- [ ] T8 (verde) Extender SDL con `limite`/`pagina` y registrar resolvers/loaders en contexto.  
  **CA:** CA-1, CA-7.

- [ ] T9 (verde) Crear `barra.html` + `barra.js` con refresco cada 10 s y manejo de errores.  
  **CA:** CA-9.

- [ ] T10 (verificación) Ejecutar tests, capturar evidencia rojo/verde y medir conteo SQL.  
  **CA:** CA-1..CA-8.

- [ ] T11 (cierre) Documentar en README/SEGURIDAD-GRAPHQL/USO-DE-IA y exportar sesión de seguridad.  
  **CA:** evidencia de cierre Persona 4.
