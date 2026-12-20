---
description: "Tareas de 011-resenas"
---

# Tasks: Reseñas de clientes con sesión

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/resenas.graphql](contracts/resenas.graphql)

**Tests**: obligatorios. Nombre `CA-n: …`; commit `test:` en rojo antes de cada `feat:`.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [X] T001 Rama `feat/strizzi-resenas` desde `tp-final`, con 010 integrada (necesita `graphql.js`)
- [X] T002 Verificar que `ctx.usuario` trae `nombre` y que existe el helper de `UNAUTHENTICATED` (`exigirSesion`); ver en qué ruta queda el login (`URL_LOGIN`, research R6)

---

## Phase 2: Foundational

- [X] T003 Agregar [contracts/resenas.graphql](contracts/resenas.graphql) a `src/graphql/schema.graphql`; mapper `Resena: ../tipos#Comentario`; `npm run codegen`
- [X] T004 [P] contextos de prueba con `usuarioDePrueba` y `crearContextoDePrueba` de `tests/helpers-graphql.ts`: anónimo, `cliente`, `mozo`, `barista`, `admin` y `{ username: 'vale', nombre: 'Valentina' }`
- [X] T005 Commit `spec: esquema de reseñas`

---

## Phase 3: User Story 1 - Leer las reseñas (P1) 🎯 MVP

### Tests (rojo)

- [X] T006 [P] [US1] `tests/resolvers/resena.test.ts`: CA-1 (orden de la más nueva a la más vieja, con autor, texto, puntaje y `creadaEn` ISO), CA-2 (tabla vacía → `[]` sin `errors`); filas heredadas con `autor` nulo → "Cliente" y con `calificacion` fuera de rango → no se listan (research R3)
- [X] T007 [P] [US1] `tests/integration/resena.http.test.ts`: `query Resenas` sin cookie → HTTP 200
- [X] T008 [US1] Commit `test: lectura de reseñas (rojo)`

### Implementación (verde)

- [X] T009 [US1] `src/services/comentarios.service.ts`: `listar()` con `WHERE calificacion BETWEEN 1 AND 5`; quitar los comentarios de FALLA que ya no aplican
- [X] T010 [US1] `src/graphql/resolvers/Query.ts` (`Query.resenas`) y `src/graphql/resolvers/Resena.ts` (campos `autor`, `texto`, `puntaje`, `creadaEn`). Commit `feat: lectura de reseñas (verde)`

---

## Phase 4: User Story 2 - Publicar una reseña (P1)

### Tests (rojo)

- [X] T011 [P] [US2] `tests/unit/resena.validacion.test.ts`: 1 carácter válido, 500 válidos, 500 emojis válidos, 501 inválido, solo espacios inválido, puntaje 1 y 5 válidos
- [X] T012 [P] [US2] `tests/resolvers/resena.test.ts`: CA-4 (cliente publica y queda primera), CA-5 (1 y 500 caracteres), CA-6 (`<b>`, comillas, emojis y acentos se guardan iguales, sin `trim`), CA-7 (el SDL no tiene argumento `autor` en `crearResena`, se verifica sobre el esquema; la reseña guardada tiene el autor de la sesión), CA-8 (mozo, barista y admin publican), CA-15 ("Valentina", la respuesta no contiene `vale`; con `nombre: ''` → "Cliente")
- [X] T013 [US2] Commit `test: publicar reseñas (rojo)`

### Implementación (verde)

- [X] T014 [US2] `src/graphql/validacion-resena.ts`: `ResenaSchema` según [data-model.md](data-model.md): `crearResena.texto` (trim ≥ 1, ≤ 500 code points) y `crearResena.puntaje` (entero 1..5), con sus mensajes
- [X] T015 [US2] `Mutation.crearResena`: sesión → Zod → `autor` desde la sesión → `comentarios.crear`. Commit `feat: publicar reseñas (verde)`

---

## Phase 5: User Story 3 - Rechazar reseñas inválidas o anónimas (P1)

### Tests (rojo)

- [X] T016 [P] [US3] `tests/resolvers/resena.test.ts`: CA-9 (sin sesión → `UNAUTHENTICATED`; la tabla no cambia), CA-10 (vacío y solo espacios → `BAD_USER_INPUT`), CA-11 (501 → `BAD_USER_INPUT`), CA-12 (0 y 6 → `BAD_USER_INPUT`, el mensaje dice "1 al 5"), CA-13 (3.5 por variable → rechazado, no se guarda nada)
- [X] T017 [P] [US3] `tests/seguridad/resena.seguridad.test.ts`: CA-3 (`<script>alert(1)</script>` se guarda y vuelve literal; migrado de `tests/seguridad.test.ts:381`), CA-14 (los mensajes no contienen el texto enviado); sin sesión con un texto inválido → `UNAUTHENTICATED`, no `BAD_USER_INPUT` (research R2)
- [X] T018 [P] [US3] `tests/integration/resena.http.test.ts`: CA-9 por HTTP → 200 con `errors[0].extensions.code = UNAUTHENTICATED`
- [X] T019 [US3] Commit `test: rechazo de reseñas inválidas (rojo)` (anotar los que ya pasen por T014–T015)

### Implementación (verde)

- [X] T020 [US3] Ajustar el orden de los controles y los mensajes hasta verde. Commit `feat: rechazo de reseñas inválidas (verde)` No hizo falta: los controles de T014–T015 ya cubrían US3 (ver el commit de T019).

---

## Phase 5b: User Story 4 - Moderar reseñas (P1)

- [X] T020a [P] [US4] `tests/seguridad/resena.seguridad.test.ts`: CA-17 (sin sesión → `UNAUTHENTICATED`, `comentarios.eliminar` no se llama), CA-18 (cliente, mozo y barista → `FORBIDDEN`, también con id inexistente), migrados de `tests/permisos-regresion.test.ts:102`
- [X] T020b [P] [US4] `tests/resolvers/resena.test.ts`: CA-16 (admin elimina, devuelve la reseña y `resenas` ya no la trae), CA-19 (`"999"` con `eliminar` devolviendo `null`, y `"abc"`, `"0"`, `"-1"` → `NOT_FOUND`)
- [X] T020c [US4] Commit `test: moderación de reseñas (rojo)`
- [X] T020d [US4] `Mutation.eliminarResena` (plan, Resolvers). Commit `feat: moderación de reseñas (verde)`

---

## Phase 6: Front

- [X] T021 `src/public/index.html`: quitar `#resena-autor`; `#resena-texto` **sin `maxlength`** (el navegador cuenta unidades UTF-16 y un emoji ocupa 2, así que cortaría en unos 250) y sin `minlength`: el límite de 500 lo valida el servidor y ante el error el formulario conserva el texto (FR-009); select `#resena-puntaje`
- [X] T022 `src/public/js/app.js`: `OP_RESENAS`, `OP_CREAR_RESENA`; `cargarReseñas()` y `enviarReseña()` con `consultar`; ante un error, mensaje con `textContent` sin `reset()` (CA-14, FR-009); con `UNAUTHENTICATED`, link a `URL_LOGIN`
- [X] T023 Verificación manual del [quickstart.md](quickstart.md) (pasos 1–4). Commit `feat: reseñas del sitio en GraphQL`
- [ ] T023a E2E con Playwright (cuando el grupo lo agregue; hoy `tp-final` no lo tiene): con la lista vacía se ve "Todavía no hay reseñas" (CA-2); ante un error el formulario conserva el texto (CA-14, FR-009)

---

## Phase 7: Polish

- [X] T024 Eliminar `src/routes/comentarios.routes.ts` y su montaje, y migrar los tests heredados de la tabla de research R7 (justificarlo en el PR); actualizar `scripts/check-security.ts:212` para que apunte a `src/graphql/resolvers/Mutation.ts` (`crearResena`)
- [X] T025 [P] Ejemplos de `resenas`, `crearResena` y `eliminarResena` en el README
- [X] T026 `npm test`, `npm run test:seguridad`, `npm run check:security` en verde. Commit `refactor: limpia las reseñas REST`
- [ ] T027 PR a `tp-final`; la revisa otro integrante

## Dependencies

- 010 (T028 `graphql.js`) antes de la Phase 6. La PR #11 (contexto y login) antes de todo.
- US1 → US2 → US3 (US3 refuerza los controles de US2).
