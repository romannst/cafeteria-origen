---
description: "Tareas de 012-abm-productos"
---

# Tasks: Alta, baja y modificación de productos

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/abm-productos.graphql](contracts/abm-productos.graphql)

**Tests**: obligatorios. Nombre `CA-n: …`; commit `test:` en rojo antes de cada `feat:`.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [X] T001 Rama `feat/strizzi-abm-productos` desde `tp-final`, con 010 integrada (tipo `Producto`, mapper y enum)
- [X] T002 Verificar el helper de rol (`exigirRol(ctx, ...roles)`) y `errorGraphQL(codigo, mensaje)`, integrados en la PR #11

---

## Phase 2: Foundational

- [X] T003 Agregar [contracts/abm-productos.graphql](contracts/abm-productos.graphql) a `src/graphql/schema.graphql`; `npm run codegen`
- [X] T004 [P] `tests/helpers-catalogo.ts`: filas falsas de un pedido con un producto, para reemplazar `src/db` (para CA-13)
- [X] T004a `docker/initdb/04-productos-nombre-unico.sql` (índice único por `lower(nombre)`, research R3), nota en el README para aplicarlo en una base existente, y `tests/productos-nombre.test.ts` (heredado, con base): insertar "muffin de chocolate" falla con `23505`
- [X] T005 Commit `spec: esquema del ABM de productos`

---

## Phase 3: User Story 4 - Solo un administrador puede cambiar el catálogo (P1) 🎯 primero

Se hace primero porque es la corrección de las fallas 18/19 y todas las demás historias pasan
por ese control.

### Tests (rojo)

- [X] T006 [P] [US4] `tests/seguridad/producto.abm.seguridad.test.ts`: matriz 3 operaciones × {anónimo → `UNAUTHENTICATED` (CA-16); cliente, mozo, barista → `FORBIDDEN` (CA-17)}, y en todos los casos el catálogo no cambia; CA-18 (mozo actualiza el id 9999 → `FORBIDDEN`, no `NOT_FOUND`)
- [X] T007 [US4] Commit `test: permisos del ABM (rojo)`

### Implementación (verde)

- [X] T008 [US4] `src/graphql/resolvers/Mutation.ts`: las tres mutations, con `exigirRol(ctx, 'admin')` como primera línea; el resto lanza "no implementado" por ahora
- [X] T009 [US4] Registrar los resolvers. Commit `feat: permisos del ABM (verde)`

---

## Phase 4: User Story 1 - Dar de alta un producto (P1)

### Tests (rojo)

- [X] T010 [P] [US1] `tests/unit/producto.validacion.test.ts`: cada regla y cada mensaje de research R3; coherencia café/pastelería; nombre con `trim`
- [X] T011 [P] [US1] `tests/resolvers/producto.abm.test.ts`: CA-1 (alfajor, $1.800, activo y en `productos`), CA-2 (filtrado Jarra 40 g → $10.400), CA-3 (nombre repetido, también "muffin de chocolate" en minúsculas con el `23505` simulado, también con espacios alrededor → `BAD_USER_INPUT`, no se crea), CA-4 (sin nombre, precio negativo → `BAD_USER_INPUT` con un mensaje que nombra el campo y no repite el valor; tipo fuera del enum → `BAD_USER_INPUT`), CA-5 (café sin origen, sin tamaño, sin gramos o sin precio por gramo), CA-6 (pastelería con origen, con gramos o con `precioPorGramo > 0`)
- [X] T012 [P] [US1] `tests/seguridad/producto.abm.seguridad.test.ts`: un nombre `'); DROP TABLE productos;--` se guarda literal; un nombre con `<script>` vuelve literal en `productos`
- [X] T013 [US1] Commit `test: alta de productos (rojo)`

### Implementación (verde)

- [X] T014 [US1] `src/graphql/validacion-producto.ts`: `ProductoSchema` con `superRefine` y `validarProducto()`, según [data-model.md](data-model.md): `ProductoNuevo.nombre` (trim, 1–80), `ProductoNuevo.descripcion` (≤ 300), `ProductoNuevo.tamanio` (trim, 1–40), `ProductoNuevo.gramosCafe` (1–100), `ProductoNuevo.precioBase` y `ProductoNuevo.precioPorGramo` (0–1.000.000), más la tabla "Coherencia por tipo"
- [X] T015 [US1] `catalogo.crear(datos: DatosProductoValidos)` devuelve `ProductoConPrecio` (research R6); reemplazar `DatosProductoEntrada`. `DatosProductoEntrada` se conserva mientras el panel REST use `crear` (research R7); se borra con esa ruta.
- [X] T016 [US1] `Mutation.crearProducto`: `aEntrada` → validar → `crear`; `23505` → `BAD_USER_INPUT`. Commit `feat: alta de productos (verde)`

---

## Phase 5: User Story 2 - Modificar un producto (P1)

### Tests (rojo)

- [X] T017 [P] [US2] `tests/unit/producto.validacion.test.ts`: fusión ausente vs `null`; pasar un café a pastelería con `null` en origen, tamaño y gramos es válido; sin los `null`, inválido; `descripcion: null` → `''`; `null` en `nombre`, `tipo`, `precioBase`, `precioPorGramo` o `activo` → `BAD_USER_INPUT`; pastelería sin `precioPorGramo` → `0`
- [X] T018 [P] [US2] `tests/resolvers/producto.abm.test.ts`: CA-7 (muffin `precioBase: 2800` → $2.800, conserva nombre, descripción y tipo), CA-8 (id 5, solo descripción → sigue a $7.360), CA-9 (id 9999 y `abc` → `NOT_FOUND`), CA-10 (precio negativo, nombre vacío, nombre de otro producto → `BAD_USER_INPUT` y la fila no cambió), CA-11 (dado de baja → `activo: true` → vuelve a `productos`)
- [X] T019 [US2] Commit `test: modificación de productos (rojo)`

### Implementación (verde)

- [X] T020 [US2] `catalogo.actualizar(id, cambios, validar)`: leer, fusionar, validar, `UPDATE` de todas las columnas con `$n`, devolver `ProductoConPrecio` (research R2)
- [X] T021 [US2] `Mutation.actualizarProducto`: `idValido` → `aCambios` → `actualizar`; `null` → `NOT_FOUND`. Commit `feat: modificación de productos (verde)`

---

## Phase 6: User Story 3 - Dar de baja un producto (P1)

### Tests (rojo)

- [X] T022 [P] [US3] `tests/resolvers/producto.abm.test.ts`: CA-12 (torta → no aparece en `productos`, `producto(20)` la devuelve con `activo: false`), CA-13 (pedido con la torta: mismo total y el ítem sigue apuntando al producto), CA-14 (9999 → `NOT_FOUND`), CA-15 (segunda baja → sin error, sigue `activo: false`)
- [X] T023 [US3] Commit `test: baja de productos (rojo)`

### Implementación (verde)

- [X] T024 [US3] `catalogo.eliminar` devuelve `ProductoConPrecio`; `Mutation.eliminarProducto`. Commit `feat: baja de productos (verde)`

---

## Phase 7: Polish

- [X] T025 [P] `tests/integration/producto.abm.http.test.ts`: una operación de cada tipo por HTTP con cookie de admin → 200; con cookie de mozo → 200 + `FORBIDDEN`
- [X] T026 No se quitan rutas REST (research R7). En la descripción del PR, copiar la tabla de R7 para la PR que migre el panel. Hecho: la tabla fue en la descripción de la PR, y la spec 043 quitó las rutas (`specs/043-panel-productos/`, research R6)
- [X] T027 [P] README: documentar las tres mutations (no están en el esquema de referencia) con ejemplos
- [X] T028 Dejar documentadas las constantes de operación del [quickstart.md](quickstart.md) para `admin.js`
- [X] T029 `npm test`, `npm run test:seguridad`, `npm run check:security` en verde. Commit `refactor:` solo si hace falta Sin `refactor:`: no hizo falta. Verificado también con PostgreSQL real: 85/85 heredados (con `productos-nombre`) y el ABM a mano (23505 sin distinguir mayúsculas, NUMERIC, baja).
- [ ] T030 PR a `tp-final`; la revisa otro integrante

## Dependencies

- 010 (Phase 2: esquema y mapper) antes de todo. La PR #11 (contexto y roles) antes de todo.
- US4 → US1 → US2 → US3. US2 reutiliza `validarProducto` de US1.
- La migración del panel depende de T028.
