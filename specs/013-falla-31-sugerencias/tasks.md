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

- [X] T001 Rama `fix/strizzi-falla-31` desde `tp-final`, con 010 integrada (`productos`, `TipoProducto`, `FiltroProductos`)
- [X] T002 Ver la versión de `@apollo/server`: es 4.13, así que existe `hideSchemaDetailsFromClientErrors` (research R2). `crearServidorApollo` acepta opciones; se suma `mostrarDetalles` (research R3)

---

## Phase 2: Observar la falla (evidencia para CA-8)

- [ ] T003 Con `NODE_ENV=production` (Docker Compose usa `development`: ver quickstart), correr los `curl` del [quickstart.md](quickstart.md) y guardar las respuestas con "Did you mean" (antes de la corrección) para `informe/SEGURIDAD-GRAPHQL.md`

---

## Phase 3: User Story 1 - No revelar nombres en producción (P1) 🎯 MVP

### Tests (rojo)

- [X] T004 [P] [US1] `tests/unit/sugerencias.test.ts`: `ocultarDetalles(undefined | 'production' | 'test' | 'staging')` → `true`; `'development'` → `false`; `mensajeSeguro` reemplaza el mensaje de un error de validación y de uno de variable por el fijo que corresponde, conserva `extensions` y `locations`, y deja intacto un error con `path` y uno con código propio en el original
- [X] T005 [P] [US1] `tests/seguridad/falla-31-sugerencias.test.ts` con `mostrarDetalles: false`: CA-1 (`productoss`), CA-2 (`cambiarRo`; si `cambiarRol` todavía no existe, se usa un esquema mínimo de prueba con ese nombre), CA-3 (`precioo`), CA-4 (`EXPRESSO` literal y por variable), CA-5 (`precioMaximo`), CA-6 (mensaje fijo, `BAD_USER_INPUT`; por Supertest, HTTP 400 en validación y 200 en coerción de variables); CA-10 (`precioMax` con `3.5` y con `<script>x</script>`), CA-11 (`tipo` `<b>X</b>` en variable y literal), CA-12 (mensaje de Zod de 101 caracteres, `NOT_FOUND` de un resolver y límite de profundidad conservados); edge: dos errores en una consulta y sintaxis rota, todos con mensaje fijo; un nombre correcto funciona igual
- [X] T006 [US1] Commit `test: falla 31 sin sugerencias ni entrada repetida en producción (rojo)`

### Implementación (verde)

- [X] T007 [US1] `src/graphql/sugerencias.ts`: `ocultarDetalles`, `mensajeSeguro` y los dos mensajes fijos
- [X] T008 [US1] Integración en `src/graphql/servidor.ts`: opción `mostrarDetalles`, `hideSchemaDetailsFromClientErrors` y `mensajeSeguro` después de `formatearError` (plan: así se conserva el mensaje de la falla 25). Commit `feat: falla 31 sin sugerencias ni entrada repetida en producción (verde)`

---

## Phase 4: User Story 2 - Sugerencias en desarrollo (P2)

- [X] T009 [US2] `tests/seguridad/falla-31-sugerencias.test.ts`: CA-7 (con `mostrarDetalles: true`, `productoss` sugiere `productos`). Debería pasar sin cambios. Si pasa de entrada, se commitea como `test:` y se anota que es el control de los CA de producción
- [X] T010 [US2] Si falló, corregir. Commit `feat: sugerencias en desarrollo (verde)` No hizo falta: CA-7 pasó de entrada.

---

## Phase 5: User Story 3 - Evidencia y reflexión (P1)

- [X] T011 [US3] CA-9: confirmar que `npm run test:seguridad` incluye `tests/seguridad/falla-31-sugerencias.test.ts`; sacar `mensajeSeguro` del `formatError`, ver el test en rojo y volver a ponerlo. Hecho: sin `mensajeSeguro` ni la opción de Apollo fallan 14 de 19.
- [ ] T012 [US3] CA-8: sección "Falla 31" en `informe/SEGURIDAD-GRAPHQL.md` con qué es, cómo se observó (salida de T003), cómo se corrigió, qué test la cubre y la reflexión sobre un proyecto real (research R5). CA-8 no tiene test automático: es la excepción documentada en el plan, y se verifica en la revisión del PR. Commit `docs: falla 31`

---

## Phase 6: Polish

- [ ] T013 `npm test`, `npm run test:seguridad`, `npm run check:security` en verde
- [ ] T014 PR a `tp-final`; la revisa otro integrante (toca `servidor.ts`)

## Dependencies

- 010 (esquema del catálogo) y la PR #11 (servidor, `formatearError`) antes de todo.
- T003 antes de T008: la evidencia del "antes" se toma sin la corrección.
