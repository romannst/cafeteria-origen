---
description: "Tareas de 010-catalogo-filtros"
---

# Tasks: Catálogo con filtros y precio del dominio

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/](contracts/)

**Tests**: obligatorios (constitución, principio II). Cada test lleva su CA en el nombre
(`CA-n: …`). Los tests de cada historia se commitean **antes** y en rojo (`test:`); la
implementación va en otro commit (`feat:`). El agente no modifica los tests en la fase verde.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: se puede hacer en paralelo (otro archivo, sin dependencias pendientes)
- **[Story]**: US1–US4 de la spec

---

## Phase 1: Setup

- [X] T001 Crear la rama `feat/strizzi-catalogo` desde `feat/strizzi-graphql-cliente` (tiene la plataforma de la PR #11 y el cliente común)
- [X] T002 Verificar que existen `POST /graphql`, `npm test` con Vitest, `npm run codegen`, `ctx.usuario` y el helper `errorGraphQL(codigo, mensaje)` (research R7). Si falta algo, se frena y se avisa al grupo

---

## Phase 2: Foundational (bloquea a todas las historias)

- [X] T003 Agregar el fragmento de [contracts/catalogo.graphql](contracts/catalogo.graphql) a `src/graphql/schema.graphql`
- [X] T004 Configurar en `codegen.ts` el mapper `Producto: ../tipos#ProductoConPrecio` y `enumValues` de `TipoProducto` (research R2, R3); correr `npm run codegen`
- [X] T005 [P] Crear `tests/helpers-catalogo.ts` con los ids y los 20 precios de la tabla "Los 20 precios" de [data-model.md](data-model.md) y el falso `db.query` de research R8
- [X] T006 Commit `spec: esquema del catálogo` (solo SDL y codegen, sin resolvers)

**Checkpoint**: el esquema compila; las queries existen pero no tienen resolver.

---

## Phase 3: User Story 1 - Ver el menú con sus precios (P1) 🎯 MVP

**Goal**: `productos` devuelve el menú activo con el precio de `calcularPrecio()`.

**Independent Test**: sin filtros, 20 productos; id 5 a $7.360.

### Tests (rojo)

- [X] T007 [P] [US1] `tests/resolvers/producto.test.ts`: CA-1 (20 productos activos), CA-2 y SC-002 (los 20 precios contra la tabla de `tests/helpers-catalogo.ts`, entre ellos 7360, 5020, 9200 y 2500), CA-3 (café con variedad `{nombre, descripcion}`, `tamanio`, `gramosCafe`), CA-4 (un producto con `activo=false` no aparece)
- [X] T008 [P] [US1] Migrar a `tests/resolvers/producto.test.ts` las aserciones de listado de `tests/productos.test.ts` del TP4
- [X] T009 [P] [US1] `tests/integration/catalogo.http.test.ts`: `POST /graphql` con la query `Productos` → HTTP 200, `data.productos` con 20 elementos
- [X] T010 [US1] Correr `npm test -- catalogo`: tienen que fallar. Commit `test: menú con precios (rojo)`

### Implementación (verde)

- [X] T011 [US1] `src/graphql/resolvers/Query.ts` (`Query.productos` sin filtro) y `src/graphql/resolvers/Producto.ts` (resolvers de campo `tamanio`, `gramosCafe`, `variedad`, `descripcion`; plan, Diseño)
- [X] T012 [US1] Registrar los resolvers en `src/graphql/resolvers/index.ts`
- [X] T013 [US1] Correr los tests (verdes, sin tocarlos). Commit `feat: menú con precios (verde)`

---

## Phase 4: User Story 2 - Filtrar el menú (P1)

**Goal**: `FiltroProductos { tipo, origen, texto, precioMax }` combinables.

**Independent Test**: los filtros de CA-5..13 y CA-22 devuelven exactamente lo esperado.

### Tests (rojo)

- [X] T014 [P] [US2] `tests/unit/catalogo.filtros.test.ts`: `normalizarTexto` ("Etiopía" → "etiopia"), coincidencia en nombre y descripción, `precioMax` inclusivo
- [X] T015 [P] [US2] `tests/resolvers/producto.test.ts`: CA-5 (expreso: 9), CA-6 (pastelería: 2), CA-7 (Colombia: 6), CA-8 ("muffin"), CA-9 (texto en la descripción), CA-10 (`precioMax` 3000 → solo el muffin), CA-11 (borde inclusivo), CA-12 (filtros combinados), CA-13 (sin resultados → `[]`, sin error), CA-22 ("etiopia" → 6); casos borde: "MUFFIN" encuentra el muffin, `precioMax: 0` → `[]`, origen "Perú" → `[]`, texto de solo espacios → los 20
- [X] T016 [US2] Commit `test: filtros del menú (rojo)`

### Implementación (verde)

- [X] T017 [US2] `src/services/catalogo.service.ts`: `FiltrosCatalogo { tipo, origen, texto, precioMax }`; `SELECT` sin datos del usuario; los cuatro filtros y `activo` en memoria con `filtrarCatalogo()` después de `calcularPrecio()`; exportar `normalizarTexto` y `filtrarCatalogo` (research R1)
- [X] T018 [US2] `src/graphql/validacion-catalogo.ts`: `FiltroProductosSchema` (Zod) según [data-model.md](data-model.md): `FiltroProductos.texto` (trim, ≤ 100), `FiltroProductos.origen` (trim, ≤ 40) y `FiltroProductos.precioMax` (entero ≥ 0), con los mensajes fijos del plan
- [X] T019 [US2] `Query.productos` valida el filtro y llama a `catalogo.listar(filtro)`
- [X] T020 [US2] Tests en verde. Commit `feat: filtros del menú (verde)`

---

## Phase 5: User Story 4 - Filtros que no se pueden usar para atacar (P1)

**Goal**: sin regresiones de las fallas 1–7 del TP4 en la nueva puerta.

**Independent Test**: la batería de seguridad del catálogo pasa.

### Tests (rojo)

- [X] T021 [P] [US4] `tests/seguridad/catalogo.seguridad.test.ts`: CA-17 (texto `' OR '1'='1` → `[]`, sin error de SQL), CA-18 (origen `Colombia' OR '1'='1` → ningún producto de otro origen; extra: `'; DROP TABLE productos;--` → `[]`); en todos, el texto del filtro no aparece en el SQL ni en los parámetros de `db.query` (research R8), CA-19 (texto con `<script>` → la respuesta no lo repite), CA-20 (`precioMax: -1` → `BAD_USER_INPUT`, mensaje sin la entrada), CA-21 (texto de 101 caracteres → `BAD_USER_INPUT`); FR-007: `tipo` fuera del enum enviado como variable → `BAD_USER_INPUT`
- [X] T022 [P] [US4] Copiar a ese archivo, contra GraphQL, los ataques de inyección SQL de catálogo de `tests/seguridad.test.ts` (líneas 173-258). Los originales se quedan hasta que se quite la ruta REST (T033)
- [X] T022a [P] [US4] `tests/seguridad/catalogo.seguridad.test.ts`: CA-24 (`tipo` `MATE` en variable → `BAD_USER_INPUT`), CA-25 (`precioMax` `3000.5` → `BAD_USER_INPUT`), CA-26 (origen de 41 caracteres → `BAD_USER_INPUT` con el mensaje de Zod). Surgieron de la revisión de la PR #12, con la conducta ya implementada: se commitean como `test:` aparte y se anota que pasan de entrada; que el mensaje no repita la entrada lo prueba 013 (CA-10, CA-11)
- [X] T023 [US4] Commit `test: seguridad del catálogo (rojo)` (los que ya pasen por T017–T019 se anotan en el mensaje del commit)

### Implementación (verde)

- [X] T024 [US4] Ajustar lo que falte (mensajes fijos, límites de Zod) hasta verde. Commit `feat: seguridad del catálogo (verde)`

---

## Phase 6: User Story 3 - Consultar un producto puntual (P2)

**Goal**: `producto(id)` devuelve el producto o `null`.

### Tests (rojo)

- [X] T025 [P] [US3] `tests/resolvers/producto.test.ts`: CA-14 (id 5 → 7360), CA-15 (id `99999` → `null`, sin `errors`), CA-16 (`abc` y `1 OR 1=1` → `null`, y el cuerpo de la respuesta no contiene la entrada), CA-23 (un producto con `activo=false` → se devuelve con `activo: false`)
- [X] T026 [US3] Migrar el resto de `tests/productos.test.ts` (detalle y 404 → `null`). Commit `test: producto por id (rojo)`

### Implementación (verde)

- [X] T027 [US3] `Query.producto`: `idValido(id) ? catalogo.obtener(Number(id)) : null`. Commit `feat: producto por id (verde)`

---

## Phase 7: Front y cliente común

**Goal**: el sitio usa GraphQL con un solo `fetch` (SC-001).

- [X] T027a [P] `tests/unit/graphql-cliente.test.ts`: tests del cliente común según el contrato (rojo). Commit `test:` en `feat/strizzi-graphql-cliente`
- [X] T028 [P] `src/public/js/graphql.js` según [contracts/cliente-graphql.md](contracts/cliente-graphql.md) (`window.consultar`, `err.codigo`, códigos `RED` y `CLIENTE`), partiendo del que integró la PR #11
- [X] T029 `src/public/index.html`: cargar `graphql.js` antes de `app.js`; chips `data-tipo` con `EXPRESO`/`FILTRADO`/`PASTELERIA`
- [X] T030 `src/public/js/app.js`: `OP_PRODUCTOS`; `cargarProductos()` con `consultar`; select → `origen`, buscador → `texto`; errores con `textContent` sin tocar el carrito ni los filtros
- [X] T031 Verificación manual del [quickstart.md](quickstart.md) (pasos 1–5). Hecha el 2026-12-17 en el navegador con la app real y `db.query` reemplazado por la carga inicial (Docker no estaba disponible): filtros, búsqueda sin acentos, texto con HTML mostrado como texto, error de 101 caracteres con el carrito y los filtros intactos, ninguna petición a `/api/productos`. Repetido con PostgreSQL real (contenedor aparte con los scripts de `docker/initdb`): mismo resultado, y los 84 tests heredados con base pasan
- [ ] T031a E2E con Playwright (cuando el grupo lo agregue; hoy `tp-final` no lo tiene): el menú filtrado; con el servidor fallando, el error se muestra y el carrito y los filtros se conservan (FR-010, SC-004)
- [X] T032 Commit `feat: sitio con el catálogo en GraphQL`

---

## Phase 8: Polish

- [X] T033 Eliminar `src/routes/productos.routes.ts`, su montaje en `src/app.ts` y `tests/productos.test.ts` (ya migrado). **No se hace en 010 ni en 012**: el panel (`admin.js:272`) lista productos con `GET /api/productos` hasta que se migre, así que lo elimina la PR que migre el panel, con la justificación de la tabla de 012 research R7. Hecho en la spec 043 (`specs/043-panel-productos/`, research R6)
- [X] T033a [P] Crear `tests/unit/graphql-cliente.test.ts` en Vitest, ya instalado en `tp-final` (constitución, Restricciones técnicas). Es nuevo: el cliente de la PR #11 no tenía tests. Hecho en `feat/strizzi-graphql-cliente`
- [X] T034 [P] Ejemplos de `productos` y `producto` en el README (sección de la API)
- [X] T035 `npm test`, `npm run test:seguridad` y `npm run check:security` en verde. Commit `refactor: limpia el catálogo REST`
- [ ] T036 PR a `tp-final` con los CA cubiertos; la revisa otro integrante

## Dependencies

- Phase 2 bloquea todo. US1 → US2 → US4 (US4 usa el filtro de US2). US3 solo depende de Phase 2.
- Phase 7 depende de US1 y US2. T028 no depende de nada y se puede adelantar para destrabar
  a los demás integrantes.
- Las specs 011 y 012 usan `graphql.js` (T028) y el mapper `Producto` (T004).
