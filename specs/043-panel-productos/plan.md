# Implementation Plan: Sección de productos del panel con GraphQL

**Branch**: `feat/strizzi-panel-productos` | **Date**: 2026-12-20 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/043-panel-productos/spec.md`

## Summary

La pestaña Productos del panel pasa de REST a GraphQL con `consultar()`:

- La lista usa `productos` (010); el alta, la edición y la baja usan las mutations de la 012.
- Se agrega el botón "Editar", que faltaba: carga el producto en el formulario. Los precios
  quedan vacíos y se conservan si no se escriben, porque el esquema no expone su composición
  (research R2).
- Con el tipo Pastelería, el panel no manda los campos de café (research R3).
- Se borran las rutas REST de productos y los tests heredados que las usaban, cada uno con su
  reemplazo nombrado (research R6, que actualiza la tabla R7 de la 012).

## Technical Context

**Language/Version**: JavaScript ES5 en el navegador (`admin.js`, sin build); TypeScript 5
(`strict`) y Node 22 en el servidor y los tests

**Primary Dependencies**: `public/js/graphql.js` (`consultar`), Express 4 (solo para quitar
rutas)

**Storage**: sin cambios

**Testing**: Vitest: lectura de `admin.js` como texto contra el esquema (modelo 040) y
ejecución en `vm` con un DOM falso (modelo 042); Supertest para las rutas borradas; los
heredados con base (`node:test`) siguen corriendo sin `tests/productos.test.ts`

**Target Platform**: navegador (panel) y servidor Linux (Docker Compose)

**Project Type**: web-service con front estático

**Performance Goals**: cada acción es una petición; después de guardar o borrar, una más
para recargar la lista (igual que hoy)

**Constraints**: sin cambios al esquema GraphQL; `textContent` siempre; operaciones con
nombre y valores en `variables`; ningún test de seguridad se borra sin reemplazo

**Scale/Scope**: 4 operaciones en el panel, 1 botón nuevo, 2 archivos de rutas tocados, 5
archivos de tests heredados tocados

**Depende de**: 010 y 012 en `tp-final`. Se escribe sobre `feat/strizzi-abm-productos` y se
rebasa cuando entre.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumple | Cómo |
|---|---|---|
| I. Tipado estricto | ✅ | `admin.js` no lo revisa `tsc`: sus operaciones se validan contra `schema.graphql` en `admin-panel.test.ts`. Los tests y el helper migrado son TypeScript estricto |
| II. Spec → test rojo → verde | ✅ | 20 CA, cada una con su test `CA-n:` (tasks.md). La tarea de refactor del DOM falso va antes del rojo, con los tests de la 042 en verde |
| III. Otra puerta al mismo dominio | ✅ | El panel no calcula precios: muestra `precio`. Se quitan dos routers REST y queda más cerca de "solo `POST /api/admin/imagenes` y `GET /api/salud`" |
| IV. Seguridad sin regresiones | ✅ | `textContent` (falla 5), operaciones constantes, y cada test de seguridad borrado tiene su reemplazo (research R6). `check:security` sigue 44/44 |
| V. Errores con extensions.code | ✅ | El panel muestra `err.message` (castellano, del servidor); los códigos ya los prueba la 012 |

Re-check después del diseño: sin violaciones. No hace falta Complexity Tracking.

## Diseño

### Panel: `src/public/js/admin.js`

```text
cargarProductos():
  consultar(OP_PRODUCTOS) → productosCache por id → llenarTabla(… Editar, Borrar)
  error → feedback('No se pudo cargar el catálogo: ' + err.message)

editarProducto(evento [data-editar]):
  p = productosCache[id] → completa el formulario (sin precios) → #producto-id = id
  feedback('Editando #id · precio actual $…')

guardarProducto(evento):
  id vacío → consultar(OP_CREAR_PRODUCTO, { datos: aDatos(formulario) })
  id       → consultar(OP_ACTUALIZAR_PRODUCTO, { id, cambios: aCambios(formulario) })
  ok    → 'Producto guardado correctamente.', limpiar, cargarProductos()
  error → 'No se pudo guardar: ' + err.message (el formulario queda igual)

borrarProducto(evento [data-borrar]):
  confirm → consultar(OP_ELIMINAR_PRODUCTO, { id }) → cargarProductos()
  error → 'No se pudo borrar: ' + err.message
```

`aDatos` y `aCambios` siguen la tabla de [contracts/panel-productos.md](contracts/panel-productos.md).

### Servidor

- `src/app.ts`: sin el import ni el montaje de `productos.routes`.
- `src/routes/productos.routes.ts`: se borra.
- `src/routes/admin.routes.ts`: sin `POST/PUT/DELETE /productos`; `router.param('id')` se
  quita si no queda ninguna ruta con `:id`.

### Tests heredados

Según research R6: se borra `tests/productos.test.ts` (y su entrada en `test:legacy`), se
quitan las líneas de rutas de productos de `subidas-regresion`, `seguridad` y
`validacion-regresion` (con un comentario que nombra su reemplazo, como hizo la 011) y
`productoPorNombre()` pasa a GraphQL.

## Project Structure

### Documentation (this feature)

```text
specs/043-panel-productos/
├── spec.md
├── plan.md
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/panel-productos.md
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/public/js/admin.js                      # sección de productos con consultar()
src/public/admin.html                       # sin cambios de estructura (el botón se arma en JS)
src/app.ts                                  # sin productos.routes
src/routes/productos.routes.ts              # se borra
src/routes/admin.routes.ts                  # sin las rutas de productos
tests/unit/front/dom-falso.ts               # nuevo: DOM falso compartido (sale de admin-subida)
tests/unit/front/admin-panel.test.ts        # + 4 operaciones y rutas prohibidas
tests/unit/front/admin-productos.test.ts    # nuevo: conducta de la sección
tests/integration/panel-productos.http.test.ts  # nuevo: rutas borradas → 404
tests/helpers.ts                            # productoPorNombre por GraphQL
tests/productos.test.ts                     # se borra
tests/seguridad.test.ts, tests/subidas-regresion.test.ts, tests/validacion-regresion.test.ts
README.md                                   # sin las filas REST de productos
```

**Structure Decision**: la misma estructura del repo; un solo archivo de front cambia.
