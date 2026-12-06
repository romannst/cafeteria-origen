---
description: "Tareas de 013-falla-31-sugerencias"
---

# Tasks: Falla 31, mensajes que filtran el esquema

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md),
[quickstart.md](quickstart.md)

**Tests**: obligatorios. Nombre `CA-n: …`; commit `test:` en rojo antes de cada `feat:`.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [ ] T001 Rama `roman-strizzi/013-falla-31-sugerencias` desde `main`, con 010 integrada (`productos`, `TipoProducto`, `FiltroProductos`)
- [ ] T002 Ver la versión de `@apollo/server` en `package-lock.json`: si es ≥ 4.12, existe `hideSchemaDetailsFromClientErrors` (research R2). Confirmar con Persona 1 que `crearServidor` acepta `entorno` (research R3)

---

## Phase 2: Observar la falla (evidencia para CA-8)

- [ ] T003 Con `NODE_ENV=production`, correr los `curl` del [quickstart.md](quickstart.md) y guardar las respuestas con "Did you mean" (antes de la corrección) para `SEGURIDAD-GRAPHQL.md`

---

## Phase 3: User Story 1 - No revelar nombres en producción (P1) 🎯 MVP

### Tests (rojo)

- [ ] T004 [P] [US1] `tests/unit/sugerencias.test.ts`: `ocultarSugerencias(undefined | 'production' | 'test' | 'staging')` → `true`; `'development'` → `false`; `quitarSugerencias` quita la sugerencia y conserva `extensions`
- [ ] T005 [P] [US1] `tests/seguridad/falla-31.test.ts` con el servidor en `production`: CA-1 (`productoss`), CA-2 (`cambiarRo`; si `cambiarRol` todavía no existe, se usa un esquema mínimo de prueba con ese nombre), CA-3 (`precioo`), CA-4 (`EXPRESSO` literal y por variable), CA-5 (`precioMaximo`), CA-6 (hay `errors`, el mensaje nombra lo mal escrito, HTTP 200 por Supertest); edge: dos errores en una consulta, ninguno sugiere; un nombre correcto funciona igual
- [ ] T006 [US1] Commit `test: falla 31 sin sugerencias en producción (rojo)`

### Implementación (verde)

- [ ] T007 [US1] `src/graphql/seguridad/sugerencias.ts`: `ocultarSugerencias` y `quitarSugerencias`
- [ ] T008 [US1] Integración en el servidor de Persona 1: `hideSchemaDetailsFromClientErrors` (si la versión la trae) y el paso en `formatError`. Commit `feat: falla 31 sin sugerencias en producción (verde)`

---

## Phase 4: User Story 2 - Sugerencias en desarrollo (P2)

- [ ] T009 [US2] `tests/seguridad/falla-31.test.ts`: CA-7 (en `development`, `productoss` sugiere `productos`). Debería pasar sin cambios. Si pasa de entrada, se commitea como `test:` y se anota que es el control de los CA de producción
- [ ] T010 [US2] Si falló, corregir. Commit `feat: sugerencias en desarrollo (verde)`

---

## Phase 5: User Story 3 - Evidencia y reflexión (P1)

- [ ] T011 [US3] CA-9: confirmar que `npm run test:seguridad` incluye `tests/seguridad/falla-31.test.ts`; sacar el paso de `formatError`, ver el test en rojo y volver a ponerlo
- [ ] T012 [US3] CA-8: sección "Falla 31" en `SEGURIDAD-GRAPHQL.md` con qué es, cómo se observó (salida de T003), cómo se corrigió, qué test la cubre y la reflexión sobre un proyecto real (research R5). Commit `docs: falla 31`

---

## Phase 6: Polish

- [ ] T013 `npm test`, `npm run test:seguridad`, `npm run check:security` en verde
- [ ] T014 PR a `main`; revisa Persona 1 (toca su archivo de servidor)

## Dependencies

- 010 (esquema del catálogo) y Persona 1 (servidor, `formatError`) antes de todo.
- T003 antes de T008: la evidencia del "antes" se toma sin la corrección.
