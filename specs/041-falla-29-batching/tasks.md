# Tasks: Falla 29, varias operaciones en una misma petición (batching)

**Input**: Design documents from `/specs/041-falla-29-batching/`

**Prerequisites**: plan.md, spec.md, research.md, quickstart.md, contracts/respuesta-batching.md (no hay data-model.md: la falla no toca datos)

**Tests**: obligatorios (constitución, principio II, y AGENTS.md regla 1). Cada test empieza con su `CA-n:`.

**Organization**: una fase por historia de usuario. Dentro de cada una: test en rojo → commit `test(rojo)` → código mínimo → commit `feat(verde)`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: se puede hacer en paralelo (otro archivo, sin depender de una tarea pendiente)
- **[Story]**: historia de `spec.md` (US1, US2, US3)

## Reglas para quien implemente

- Los tests usan el mensaje como **texto literal** (`'No se aceptan varias operaciones en una misma petición.'`), no importan `MENSAJE_BATCHING`: así el commit en rojo compila y falla por la conducta, no por un import inexistente.
- `usuarios.service` se reemplaza con `vi.mock`; ningún test de esta falla usa PostgreSQL.
- Ningún test se modifica para que pase (constitución, principio II).

---

## Phase 1: Setup

**Purpose**: dejar registrado el punto de partida.

- [x] T001 Confirmar que la spec 013 (`fix/strizzi-falla-31`) ya está en `tp-final` y rebasar esta rama sobre `tp-final` (T006 usa `mostrarDetalles`; research.md R4). Después, correr `npm run typecheck && npm test && npm run check:security` y anotar en la descripción del PR que todo está en verde y que `scripts/check-security.ts` todavía no tiene `GQL-08` (punto de partida; sin cambios de archivos)

---

## Phase 2: Foundational

**Purpose**: el archivo de tests que usan las tres historias.

- [x] T002 Crear `tests/seguridad/falla-29-batching.test.ts` con: comentario de cabecera (qué es la falla 29), `vi.mock('../../src/services/usuarios.service')`, `autenticar` mockeado como en `tests/seguridad/falla-26-alias-login.test.ts` (devuelve el usuario sólo con la contraseña correcta), `beforeEach` con `reiniciarLimitesDeLogin()` y `mockReset`, `afterEach(() => vi.restoreAllMocks())`, y un helper `lote(app, operaciones)` que hace `request(app).post('/graphql').send(operaciones)` con un array. Sin casos todavía.

**Checkpoint**: el archivo existe y `npx vitest run tests/seguridad/falla-29-batching.test.ts` corre (sin tests).

---

## Phase 3: User Story 1 — Rechazar los lotes de operaciones (Priority: P1) 🎯 MVP

**Goal**: cualquier array de operaciones se rechaza con 400, `BAD_USER_INPUT` y el mensaje en castellano, sin ejecutar nada (FR-001 a FR-003).

**Independent Test**: mandar un array de 3 login y ver el rechazo fijo con `autenticar` sin llamar.

### Tests (rojo)

- [x] T003 [US1] `CA-1: un lote de 3 login se rechaza sin verificar ninguna contraseña` en `tests/seguridad/falla-29-batching.test.ts`: 400, `errors` de largo 1, `codigoDe(res.body) === 'BAD_USER_INPUT'`, mensaje literal, `res.body.data` indefinido, `usuarios.autenticar` no llamado (contrato en `contracts/respuesta-batching.md`)
- [x] T004 [US1] `CA-2: un lote que mezcla consulta y mutación se rechaza entero` en `tests/seguridad/falla-29-batching.test.ts`: `[{ query: '{ __typename }' }, LOGIN]`, mismo rechazo, `autenticar` no llamado
- [x] T005 [US1] `CA-3` con `it.each` sobre una lista de 1 login y una lista vacía en `tests/seguridad/falla-29-batching.test.ts`: mismo rechazo
- [x] T006 [US1] `CA-4` con `it.each` sobre las cuatro combinaciones de `produccion` y `mostrarDetalles` (`[true, true]`, `[true, false]`, `[false, true]`, `[false, false]`) con `crearAppDePrueba({ produccion, mostrarDetalles })` en `tests/seguridad/falla-29-batching.test.ts`: mismo estado, código y mensaje en las cuatro; con `mostrarDetalles: false` el mensaje no es `La consulta no es válida.` (research.md R4). Necesita la spec 013 integrada (`mostrarDetalles` en `OpcionesServidor`) → Hecho tras rebasar sobre `tp-final` (`5d87f19`, PR #24). `crearAppDePrueba` ya aceptaba `mostrarDetalles` (recibe `OpcionesServidor`), sin cambios en el helper. Test de conservación: las cuatro en verde de entrada (12/12 en el archivo); con `allowBatchedHttpRequests: true` en `servidor.ts` las cuatro fallan (`expected 200 to be 400`); revertido, `git diff src/` vacío
- [x] T024 [US1] `CA-10: un arreglo de 500 login en un solo POST se rechaza sin verificar ninguna contraseña` en `tests/seguridad/falla-29-batching.test.ts`: 500 copias de `LOGIN` con variables `{ usuario: 'admin', contrasena: 'mala' + i }`, mismo rechazo de CA-1, `autenticar` no llamado. No usa `crearAppDePrueba` (límite por defecto de 100 KB, el cuerpo pesa ~98 KB): arma una app propia con `express.json({ limit: '1mb' })`, el límite real de `src/app.ts`, y `crearManejadorGraphQL()` (plan.md, Tests, CA-10). Sin test para el 413 de más de 1 MB (plan.md, caso borde). Se agregó después con el número siguiente, por eso va acá y no al final. → Ajustado en la review del PR #17: el test pasó de la `app` común (100 KB) a `appConLimiteReal` con 1 MB; en verde (10/10 en el archivo, 105 en `npm test`, 28 en `tests/seguridad`)
- [x] T007 [P] [US1] En `tests/unit/graphql/formatear-error.test.ts`: `CA-1: traduce "Operation batching disabled." a BAD_USER_INPUT con el mensaje en castellano` (error con código `BAD_REQUEST`) y un caso de control: otro `BAD_REQUEST` conserva su mensaje
- [x] T008 [US1] Correr `npx vitest run tests/seguridad/falla-29-batching.test.ts tests/unit/graphql/formatear-error.test.ts` y comprobar que T003–T007 y T024 fallan **sólo** por el mensaje (`Operation batching disabled.` ≠ texto esperado) y que `npm run typecheck` pasa. Commit `test(rojo): 041 rechazo de lotes en castellano`. → Hecho en `a77ae3a` ("test: 041 rechazo de lotes en castellano (rojo)"), un solo commit en rojo con los tests de US1, US2 y US3 y el control `GQL-08` (T013 y T017)

### Implementación (verde)

- [x] T009 [US1] En `src/graphql/seguridad.ts`: exportar `MENSAJE_BATCHING` y, en la rama de `CODIGOS_DE_ENTRADA_INVALIDA` de `formatearError`, reemplazar el mensaje cuando sea exactamente `Operation batching disabled.` (research.md R2); sumar la falla 29 al comentario de cabecera del archivo
- [x] T010 [US1] Correr los tests de T008 y `npm run typecheck`: en verde. Commit `feat(verde): 041 rechazo de lotes en castellano`. → Hecho en `7697b29` ("feat: 041 rechazo de lotes en castellano (verde)"), un solo commit en verde con T009 y T018 (T019)

**Checkpoint**: US1 completa; el rechazo ya responde en castellano en todos los modos.

---

## Phase 4: User Story 2 — Las operaciones sueltas siguen igual (Priority: P1)

**Goal**: el login suelto y el límite de la falla 26 no cambian (FR-004, FR-005).

**Independent Test**: login suelto correcto después de un lote rechazado.

### Tests (regresión: nacen en verde)

- [x] T011 [US2] `CA-5: un login suelto con la contraseña correcta inicia sesión` en `tests/seguridad/falla-29-batching.test.ts`: cuerpo objeto (no array) con `LOGIN`, `res.body.data.login.usuario === 'admin'`. → El test compara el objeto completo `{ id: '1', usuario: 'admin_prueba', rol: 'ADMIN' }`: `usuarioDePrueba('admin')` arma el nombre `admin_prueba`, así que `'admin'` era un error de esta tarea
- [x] T012 [US2] `CA-6: un lote rechazado no consume intentos del límite de login` en `tests/seguridad/falla-29-batching.test.ts`: lote de 5 login malos para `admin`, luego login suelto con la contraseña correcta → entra y `autenticar` se llamó exactamente 1 vez
- [x] T013 [US2] Correr el archivo: T011 y T012 pasan desde el primer momento (no hay conducta pendiente; research.md R1). Commit `test: 041 regresión de operaciones sueltas y límite de login` y declararlo así en el PR. → Sin commit propio: entraron en `a77ae3a`, cuyo cuerpo aclara que CA-5 y CA-6 nacen en verde por ser de regresión

**Checkpoint**: US1 y US2 verdes.

---

## Phase 5: User Story 3 — Control, test y evidencia (Priority: P1)

**Goal**: la opción queda escrita y controlada por `GQL-08`; la falla queda documentada (FR-006 a FR-009).

**Independent Test**: `npm run check:security` muestra `✔ GQL-08`; el informe tiene la sección de la falla 29.

### Tests y control (rojo)

- [x] T014 [US3] En `scripts/check-security.ts`: agregar `GQL-08` después de `GQL-07`, exactamente como en plan.md ("Diseño › check-security.ts"), y cambiar el comentario de la sección a "fallas 25 a 27 y 29"
- [x] T015 [US3] `CA-7: check:security tiene GQL-08 y lo da por cumplido` en `tests/seguridad/falla-29-batching.test.ts`: ejecutar `node --import tsx scripts/check-security.ts` con `child_process` (capturando la salida aunque el código de salida sea 1) y esperar `/✔ GQL-08/` (research.md R3)
- [ ] T016 [US3] `CA-8` (**sin test automático**: spec.md, "Criterios sin test automático") en el comentario de cabecera de `tests/seguridad/falla-29-batching.test.ts`: aclarar que el archivo forma parte de `npm run test:seguridad` (glob `tests/seguridad`) y que CA-1 a CA-4 y CA-10 fallan si se reactiva el batching o se pierde el mensaje; verificar a mano que `npx vitest run tests/seguridad` lo incluye y anotarlo en el PR para la revisión
- [x] T017 [US3] Correr `npm run check:security` (debe mostrar `✘ GQL-08` y salir con código 1) y el test de T015 (rojo). Commit `test(rojo): 041 control GQL-08`. → Comprobado (`✘ GQL-08`, 44/45, código de salida 1); sin commit propio: entró en `a77ae3a`

### Implementación (verde)

- [x] T018 [US3] En `src/graphql/servidor.ts`: agregar `allowBatchedHttpRequests: false,` en `new ApolloServer(...)` y la falla 29 en el comentario de cabecera ("Configuración de seguridad"). → El comentario dice "allowBatchedHttpRequests en false". Esa redacción no cambia nada para `GQL-08`: `check-security.ts` enmascara los comentarios antes de buscar. Su punto ciego son los literales en strings o en otros objetos de configuración (plan.md, Riesgos)
- [x] T019 [US3] Correr `npm run check:security` (`✔ GQL-08`, sin ✘ críticos) y el archivo de tests completo: en verde. Commit `feat(verde): 041 allowBatchedHttpRequests explícito`. → Comprobado (`✔ GQL-08`, 45/45); sin commit propio: entró en `7697b29`

### Documentación

- [x] T020 [US3] En `informe/SEGURIDAD-GRAPHQL.md`: sección "Falla 29 · Varias operaciones en una misma petición" con qué es, cómo se observó (comando y respuesta de "Antes" de `quickstart.md`), cómo se corrigió, qué test la cubre y la reflexión sobre un proyecto real (CA-9); sumar la falla 29 a "Semántica HTTP común" si corresponde. Commit `docs: 041 falla 29 en el informe`. → La sección se titula "Falla 29 · Batching sin límite", como la consigna. No se tocaron el título del informe ni "Semántica HTTP común a las tres", que son de otro integrante: el responsable le avisa

**Checkpoint**: las tres historias completas.

---

## Phase 6: Polish & Cross-Cutting Concerns

- [x] T021 Refactor sólo si hace falta (por ejemplo, agrupar los mensajes fijos de `formatearError` en `src/graphql/seguridad.ts`), con los tests en verde. Commit `refactor: 041 …` o se omite. → Se omite, no hay nada que refactorizar: el cambio en `src/` son 12 líneas, y con dos mensajes fijos (introspección y batching) agruparlos no simplifica nada. Conviene revisarlo cuando la spec 013 (falla 31) sume sus mensajes a la misma rama de `formatearError`
- [x] T022 Checklist de PR de AGENTS.md: `npm run typecheck && npm test && npm run test:seguridad && npm run check:security`. La parte heredada de `test:seguridad` usa PostgreSQL: correrla con `docker compose exec app npm run test:seguridad` (reiniciar `app` antes si se editaron tests). → Corrido el 2026-12-19 antes de `7697b29`, todo en verde: `typecheck` sin errores, `npx vitest run` 133/133 y `test:legacy` 28/28 en Docker, `test:seguridad` Vitest 28/28 + heredados 29/29 en Docker, `check:security` 45/45. Después de esa corrida sólo cambiaron el informe y este archivo. PR del código: #17; la spec está en el PR #16. Recorrido el 2026-12-20 tras el rebase sobre `tp-final` y T006: `typecheck` sin errores, `npm test` 317/317 (24 archivos), Vitest de `tests/seguridad` 99/99, `check:security` 45/45. Los heredados en Docker no se recorrieron en esta pasada
- [x] T023 Reemplazar la marca `[NEEDS CLARIFICATION]` del Input de `specs/041-falla-29-batching/spec.md` por la cita textual de la falla 29; justificar la defensa elegida en Assumptions y cubrir el ataque de la consigna con CA-10 (T024), sin renumerar. Hecho en la etapa de spec, antes del primer commit

---

## Dependencies & Execution Order

### Phase Dependencies

- Setup (T001) → Foundational (T002) → US1 → US2 → US3 → Polish.
- US2 y US3 dependen sólo de T002; se ordenan después de US1 para que cada commit en rojo/verde sea limpio.
- T023 ya está hecha. T024 va con US1, entre T006 y T007 (los IDs no se renumeran).

### User Story Dependencies

- **US1**: independiente.
- **US2**: independiente en código; usa el mismo archivo de tests que US1 (no en paralelo con US1).
- **US3**: T018 hace verde a `GQL-08`; el rechazo de US1 ya funcionaba por el valor por defecto.

### Within Each User Story

- Test en rojo → commit → implementación → commit en verde.

### Parallel Opportunities

- T007 (`tests/unit/graphql/formatear-error.test.ts`) en paralelo con T003–T006 y T024.
- T014 (`scripts/check-security.ts`) en paralelo con T015–T016.
- T020 (informe) en paralelo con cualquier tarea de código una vez cerrada US1.

---

## Parallel Example: User Story 1

```text
Task: "T003–T006 y T024 casos CA-1..CA-4 y CA-10 en tests/seguridad/falla-29-batching.test.ts"
Task: "T007 caso unitario en tests/unit/graphql/formatear-error.test.ts"
```

---

## Implementation Strategy

### MVP First (User Story 1)

1. T001–T002.
2. US1 (T003–T010): con esto el rechazo ya responde según el contrato.
3. Parar y validar con `quickstart.md`.

### Incremental Delivery

1. US1 → mensaje en castellano.
2. US2 → regresión de la falla 26 y del uso normal.
3. US3 → opción explícita, `GQL-08` e informe.
4. Polish → checklist de PR y la cita de la consigna.
