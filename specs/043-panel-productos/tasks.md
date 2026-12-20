---
description: "Tareas de 043-panel-productos"
---

# Tasks: Sección de productos del panel con GraphQL

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/panel-productos.md](contracts/panel-productos.md)

**Tests**: obligatorios. Nombre `CA-n: …`; commit `test:` en rojo antes de cada `feat:`.

## Format: `[ID] [P?] [Story] Description`

---

## Phase 1: Setup

- [X] T001 Rama `feat/strizzi-panel-productos` desde `feat/strizzi-abm-productos` (012), que ya trae la 010; se rebasa sobre `tp-final` cuando la 012 esté mergeada
- [X] T002 Commit `spec: 043 sección de productos del panel` con spec, plan, research, data-model, contrato, quickstart y estas tareas

---

## Phase 2: Foundational

- [X] T003 Mover el `document` falso, `ElementoFalso` y `vaciarPromesas` de `tests/unit/front/admin-subida.test.ts` a `tests/unit/front/dom-falso.ts`, con `cargarPanel` aceptando un `consultar` falso que registre `(operacion, variables)` y responda según la operación (research R5). Los tests de la 042 siguen en verde sin cambiar sus asserts. Commit `refactor: DOM falso compartido para los tests del panel`

---

## Phase 3: User Story 1 - Ver el catálogo en el panel (P1) 🎯 MVP

### Tests (rojo)

- [X] T004 [P] [US1] `tests/unit/front/admin-panel.test.ts`: sumar `OP_PRODUCTOS` (`query ProductosPanel` sobre `productos`) a `OPERACIONES`, con el CA-1, y verificar que pide `id nombre tipo variedad { nombre } precio` ([contracts/panel-productos.md](contracts/panel-productos.md), "Operaciones")
- [X] T005 [P] [US1] `tests/unit/front/admin-productos.test.ts`: CA-1 (abrir Productos llama a `consultar(OP_PRODUCTOS)` y arma una fila por producto con número, nombre, tipo en texto del panel, origen y precio con `money`), CA-2 (pastelería → origen "—"), CA-3 (nombre `<script>…` queda en `textContent` y no se asigna `innerHTML`), CA-4 (`consultar` rechaza → `#producto-feedback` dice "No se pudo cargar el catálogo: " + mensaje)
- [X] T006 [US1] Commit `test: lista de productos del panel (rojo)`

### Implementación (verde)

- [X] T007 [US1] `src/public/js/admin.js`: `OP_PRODUCTOS` y `cargarProductos()` con `consultar`, `TIPO_A_TEXTO` en la columna de tipo, `variedad.nombre` en la de origen y el mensaje de error de CA-4. Commit `feat: lista de productos del panel (verde)`

---

## Phase 4: User Story 2 - Dar de alta un producto desde el panel (P1)

### Tests (rojo)

- [X] T008 [P] [US2] `tests/unit/front/admin-panel.test.ts`: sumar `OP_CREAR_PRODUCTO` (`mutation CrearProducto` sobre `crearProducto`) a `OPERACIONES`, con el CA-5
- [X] T009 [P] [US2] `tests/unit/front/admin-productos.test.ts`: CA-5 (filtrado de Colombia → `consultar(OP_CREAR_PRODUCTO, { datos })` con `tipo: 'FILTRADO'`, `origen`, `tamanio`, `gramosCafe: 20`, `precioBase: 2500`, `precioPorGramo: 140`; muestra "Producto guardado correctamente.", limpia el formulario y vuelve a llamar a `OP_PRODUCTOS`), CA-6 (Pastelería con 140 por gramo y un origen elegido → `datos` sin `origen`, `tamanio`, `gramosCafe` ni `precioPorGramo`), CA-7 y CA-8 (`consultar` rechaza → "No se pudo guardar: " + mensaje, el formulario conserva sus valores y no se recarga la lista)
- [X] T010 [US2] Commit `test: alta de productos desde el panel (rojo)`

### Implementación (verde)

- [X] T011 [US2] `src/public/js/admin.js`: `OP_CREAR_PRODUCTO`, `TEXTO_A_TIPO` y `aDatos()` según la tabla "Del formulario a las variables" del contrato (research R3, R4); `guardarProducto()` sin `postJSON`. Commit `feat: alta de productos desde el panel (verde)`

---

## Phase 5: User Story 4 - Dar de baja un producto desde el panel (P1)

### Tests (rojo)

- [X] T012 [P] [US4] `tests/unit/front/admin-panel.test.ts`: sumar `OP_ELIMINAR_PRODUCTO` (`mutation EliminarProducto` sobre `eliminarProducto`) a `OPERACIONES`, con el CA-14
- [X] T013 [P] [US4] `tests/unit/front/admin-productos.test.ts`: CA-14 (click en `[data-borrar="12"]` y `confirm` → `consultar(OP_ELIMINAR_PRODUCTO, { id: '12' })` y recarga la lista), CA-15 (`confirm` en falso → no llama a `consultar`), CA-16 (`consultar` rechaza → "No se pudo borrar: " + mensaje y recarga la lista)
- [X] T014 [US4] Commit `test: baja de productos desde el panel (rojo)`

### Implementación (verde)

- [X] T015 [US4] `src/public/js/admin.js`: `OP_ELIMINAR_PRODUCTO` y `borrarProducto()` con `consultar`, mensaje en `#producto-feedback` en lugar de `alert`. Commit `feat: baja de productos desde el panel (verde)`

---

## Phase 6: User Story 3 - Editar un producto desde el panel (P2)

### Tests (rojo)

- [X] T016 [P] [US3] `tests/unit/front/admin-panel.test.ts`: sumar `OP_ACTUALIZAR_PRODUCTO` (`mutation ActualizarProducto` sobre `actualizarProducto`) a `OPERACIONES`, con el CA-10
- [X] T017 [P] [US3] `tests/unit/front/admin-productos.test.ts`: CA-9 (cada fila tiene un botón "Editar" con `data-editar`; el click completa nombre, tipo, descripción, origen, tamaño y gramos desde la lista, deja vacíos los precios, pone el id en `#producto-id` y muestra "Editando #… · precio actual $…"), CA-10 (precio base 2800 → `consultar(OP_ACTUALIZAR_PRODUCTO, { id, cambios })` con `precioBase: 2800` y sin `precioPorGramo`; no llama a `OP_CREAR_PRODUCTO`), CA-11 (café pasado a Pastelería → `cambios` con `origen`, `tamanio` y `gramosCafe` en `null` y `precioPorGramo: 0`), CA-12 ("Limpiar" en edición → el próximo guardado usa `OP_CREAR_PRODUCTO`), CA-13 (`cambios` nunca lleva `activo`)
- [X] T018 [US3] Commit `test: edición de productos desde el panel (rojo)`

### Implementación (verde)

- [X] T019 [US3] `src/public/js/admin.js`: `OP_ACTUALIZAR_PRODUCTO`, botón "Editar" en `cargarProductos()`, `editarProducto()` desde `productosCache` ([data-model.md](data-model.md), "Estado del panel") y `aCambios()` según el contrato; `guardarProducto()` sin `putJSON`. Commit `feat: edición de productos desde el panel (verde)`

---

## Phase 7: User Story 5 - Las rutas viejas de productos ya no existen (P1)

Va al final: hasta T019 el panel todavía podría usar alguna ruta, y borrar antes lo rompería.

### Tests (rojo)

- [ ] T020 [P] [US5] `tests/unit/front/admin-panel.test.ts`: CA-20 (`admin.js` no contiene `'/productos'` ni `'/admin/productos'`), sumándolas a las rutas REST prohibidas
- [ ] T021 [P] [US5] `tests/integration/panel-productos.http.test.ts` (Supertest, sin base): CA-17 (`GET /api/productos` y `/api/productos/5` → 404), CA-18 (con la sesión de admin y el token CSRF de los helpers de integración, `GET`, `POST`, `PUT /1` y `DELETE /1` sobre `/api/admin/productos` → 404, y `catalogo.service` no se llama: `vi.mock`)
- [ ] T022 [US5] Commit `test: sin rutas REST de productos (rojo)`

### Implementación (verde)

- [ ] T023 [US5] Borrar `src/routes/productos.routes.ts` y su import y montaje en `src/app.ts`; quitar `POST/PUT/DELETE /productos` de `src/routes/admin.routes.ts` (y `router.param('id')` si queda sin uso)
- [ ] T024 [US5] Tests heredados según research R6 (CA-19): borrar `tests/productos.test.ts` y su entrada en `test:legacy` de `package.json`; `productoPorNombre()` de `tests/helpers.ts` por GraphQL (`id` como número); en `tests/seguridad.test.ts`, quitar las dos inyecciones de catálogo (ya en `tests/seguridad/catalogo.seguridad.test.ts`), pasar el test de HTML sin escapar a `producto(id)` en GraphQL y cambiar `GET /api/admin/productos` por `GET /api/admin/imagenes`; quitar las líneas de productos de `tests/subidas-regresion.test.ts` y `tests/validacion-regresion.test.ts`. Cada lugar queda con un comentario que nombra su reemplazo
- [ ] T025 [US5] Commit `feat: quita las rutas REST de productos (verde)`, con la tabla de research R6 en el cuerpo del mensaje

---

## Phase 8: Polish

- [ ] T026 [P] README: quitar las filas de `/api/productos` de la tabla REST y las notas "siguen hasta que se migre" de las secciones del catálogo y del ABM
- [ ] T027 [P] Marcar como hechas T033 de [010](../010-catalogo-filtros/tasks.md) y T026 de [012](../012-abm-productos/tasks.md), con un enlace a esta spec
- [ ] T028 Quitar de `src/services/catalogo.service.ts` lo que haya quedado sin uso (si queda algo), con `npm run typecheck` en verde
- [ ] T029 `npm run typecheck`, `npm test`, `npm run test:seguridad`, `npm run test:legacy` (con PostgreSQL) y `npm run check:security` en verde; el [quickstart.md](quickstart.md) a mano. Commit `refactor: limpia el catálogo REST` solo si T026–T028 cambiaron algo
- [ ] T030 PR a `tp-final`; la revisa otro integrante

## Dependencies

- 010 y 012 antes de todo (T001). T003 antes de cualquier test de conducta.
- US1 → US2 → US4 → US3 → US5. Todas tocan `admin.js`, así que van en serie; US3 reutiliza el
  botón y la caché de US1 y `guardarProducto()` de US2.
- US5 al final: borra rutas que el panel deja de usar recién en US3.

## Parallel

- Dentro de cada historia, los tests de `admin-panel.test.ts` y de `admin-productos.test.ts`
  ([P]) se escriben a la vez; T020 y T021 también.
- T026 y T027 son independientes entre sí.

## Implementation Strategy

- MVP: US1 (la lista por GraphQL). Con US1, US2 y US4 el panel hace lo mismo que hoy sin
  REST; US3 suma la edición; US5 cierra los pendientes de la 010 y la 012.
