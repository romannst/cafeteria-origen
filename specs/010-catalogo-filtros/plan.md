# Implementation Plan: Catálogo con filtros y precio del dominio

**Branch**: `feat/strizzi-catalogo` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/010-catalogo-filtros/spec.md`

## Summary

Las queries `productos(filtro)` y `producto(id)` reemplazan a `GET /api/productos` y
`GET /api/productos/:id` en el sitio público. Los resolvers son delgados: validan con Zod y llaman a
`catalogo.service.ts`, que sigue usando `calcularPrecio()`.

- Los cuatro filtros (`tipo`, `origen`, `texto` sin acentos y `precioMax` sobre el precio
  final) y `activo` se aplican en memoria, sobre las filas de un `SELECT` sin parámetros del
  usuario (research R1, revisado). Ningún valor de un filtro llega al SQL.
- El sitio pasa a usar el cliente común `public/js/graphql.js`, que también se entrega acá
  (contrato en [contracts/cliente-graphql.md](contracts/cliente-graphql.md)).
- `src/routes/productos.routes.ts` **no se elimina acá**: el panel de administración
  (`admin.js:272`) todavía lista productos con `GET /api/productos`. La ruta solo traduce los
  nombres viejos de la query string al servicio, y la elimina la PR que migre la sección de
  productos del panel (spec 043), con la tabla de 012 research R7 (T033, Complexity Tracking).

## Technical Context

**Language/Version**: TypeScript 5 (`strict`), Node 22

**Primary Dependencies**: `@apollo/server` 4 + `expressMiddleware`, `graphql` 16, `zod`,
GraphQL Code Generator (`@graphql-codegen/typescript-resolvers`). Ya integrados en `tp-final` (PR #11).

**Storage**: PostgreSQL (tabla `productos` del TP4, sin cambios). Base en memoria o de test
para `npm test`, integrada en la PR #11.

**Testing**: Vitest (unitarios y resolvers con `server.executeOperation`), Supertest contra
`POST /graphql` (HTTP y seguridad)

**Target Platform**: servidor Linux (Docker Compose); el front es JS sin build

**Project Type**: web-service + sitio estático

**Performance Goals**: el menú, completo o filtrado, se resuelve en **1** petición
(SC-001). El filtrado en memoria trabaja sobre ≤ 100 filas.

**Constraints**: sin `any`; SQL siempre parametrizado; el texto nunca llega al SQL; los
mensajes de error no repiten la entrada

**Scale/Scope**: 20 productos hoy; 2 queries, 1 input, 2 tipos, 1 enum

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumple | Cómo |
|---|---|---|
| I. Tipado estricto | ✅ | Tipos de resolver generados con un mapper `Producto: ProductoConPrecio`; `enumValues` para `TipoProducto` |
| II. Spec → test rojo → verde | ✅ | 26 CA, cada uno con su test nombrado `CA-n:` (ver tasks.md); `spec:` ya commiteado |
| III. Otra puerta al mismo dominio | ✅ | El resolver solo valida y llama a `catalogo.listar` / `catalogo.obtener`; `precio` sale de `calcularPrecio()` |
| IV. Seguridad sin regresiones | ✅ | Fallas 1–4: ningún valor de un filtro llega al SQL (se filtra en memoria; el `SELECT` no tiene parámetros del usuario). Fallas 5–7: sin eco de filtros y front con `textContent` |
| V. Errores con extensions.code | ✅ | Zod → `BAD_USER_INPUT`; producto inexistente → `null` (no es error) |

Re-check después del diseño: sin violaciones de los principios. Queda una ruta REST de
productos viva por el panel, justificada en Complexity Tracking.

## Diseño

### Resolvers: `src/graphql/resolvers/Query.ts` y `src/graphql/resolvers/Producto.ts`

```ts
Query.productos(_, { filtro }, ctx)  → valida FiltroProductosSchema → catalogo.listar(filtro)
Query.producto(_, { id }, ctx)       → idValido(id) ? catalogo.obtener(Number(id)) : null
Producto.tamanio    → fila.tamano
Producto.gramosCafe → fila.gramos
Producto.variedad   → fila.variedad ? { nombre, descripcion: NOTAS_ORIGEN[...] } : null
Producto.descripcion→ fila.descripcion ?? ''
TipoProducto        → { EXPRESO: 'espresso', FILTRADO: 'filtrado', PASTELERIA: 'pasteleria' }
```

### Servicio: `src/services/catalogo.service.ts` (cambios mínimos)

- `FiltrosCatalogo` pasa a ser `{ tipo?, origen?, texto?, precioMax? }`.
- En SQL: `SELECT * FROM productos ORDER BY ...`, sin datos del usuario (research R1).
- Después de mapear `calcularPrecio()`, en memoria: `filtrarCatalogo(productos, filtro)`
  aplica `activo`, `tipo`, `origen`, `texto` y `precioMax`.
- Funciones puras nuevas y exportadas: `normalizarTexto(s)` y `filtrarCatalogo()`, que se
  testean solas.

### Validación: `src/graphql/validacion-catalogo.ts`

`FiltroProductosSchema` (Zod), con mensajes fijos en castellano:

- "El texto de búsqueda puede tener hasta 100 caracteres."
- "El origen puede tener hasta 40 caracteres."
- "El precio máximo tiene que ser un entero mayor o igual a 0."

### Errores

| Caso | extensions.code | CA |
|---|---|---|
| `texto` > 100, `origen` > 40, `precioMax` < 0 | `BAD_USER_INPUT` | CA-20, CA-21 |
| `tipo` fuera del enum, enviado como variable | `BAD_USER_INPUT` (coerción de Apollo) | Edge case |
| Producto inexistente o id inválido | — (devuelve `null`) | CA-15, CA-16 |
| Error de base | `INTERNAL_SERVER_ERROR` (lo enmascara `formatearError`) | — |

### Front: `src/public/js/graphql.js` (nuevo) y `src/public/js/app.js` (catálogo)

- `graphql.js`: según [contracts/cliente-graphql.md](contracts/cliente-graphql.md).
- `app.js`:
  - Se agrega la constante `OP_PRODUCTOS`, sin `gramosCafe`.
  - `cargarProductos()` usa `consultar`.
  - Los chips `data-tipo` pasan a `EXPRESO`/`FILTRADO`/`PASTELERIA`.
  - El select de variedad manda `origen` y el buscador manda `texto`.
  - Ante un error se muestra `err.message` con `textContent` y no se tocan
    `estado.carrito` ni los filtros.
  - El texto del resultado de búsqueda se arma con lo que escribió el cliente, no con un
    eco del servidor.
- `index.html`: se carga `graphql.js` antes de `app.js`.

### Riesgos de seguridad

| Riesgo | Mitigación | Test |
|---|---|---|
| Inyección SQL por `origen` | Nunca llega al SQL (research R1) | CA-18 (seguridad) |
| Inyección por `texto` | Nunca llega al SQL | CA-17 (seguridad) |
| XSS reflejado | No hay eco de filtros en la respuesta; front con `textContent` | CA-19 + `check:security` (`innerHTML`) |
| Mensajes que repiten la entrada | Mensajes fijos de Zod | CA-20/21 verifican que el mensaje no contiene la entrada |
| Listas enormes o consultas costosas | 20 filas; el límite de costo y la paginación son de la falla 28 | — |

## Project Structure

### Documentation (this feature)

```text
specs/010-catalogo-filtros/
├── spec.md
├── plan.md               # este archivo
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/
│   ├── catalogo.graphql   # fragmento SDL
│   └── cliente-graphql.md # firma de consultar()
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── graphql/
│   ├── schema.graphql              # + fragmento de contracts/catalogo.graphql
│   ├── resolvers/Query.ts          # + productos, producto
│   ├── resolvers/Producto.ts       # NUEVO: campos del tipo Producto
│   └── validacion-catalogo.ts      # NUEVO (Zod)
├── services/catalogo.service.ts    # filtros nuevos + normalizarTexto
├── routes/productos.routes.ts      # queda para el panel hasta la 043 (T033)
└── public/
    ├── index.html                  # carga graphql.js; chips con valores del enum
    └── js/
        ├── graphql.js              # NUEVO: cliente común
        └── app.js                  # catálogo migrado

tests/
├── unit/catalogo.filtros.test.ts      # normalizarTexto, coincideTexto, Zod
├── resolvers/producto.test.ts         # executeOperation: CA-1..16, 22, 23
├── integration/catalogo.http.test.ts  # 200 + errors, un solo POST
└── seguridad/catalogo.seguridad.test.ts  # CA-17..21 (migrado de seguridad.test.ts)
```

**Structure Decision**: un solo proyecto (el del TP4) con la estructura `src/graphql/` de
`AGENTS.md`: archivos planos y un archivo de resolvers por tipo. Los tests se ordenan por nivel de la pirámide. Los 9 tests de
`tests/productos.test.ts` del TP4 se migran a `tests/resolvers/producto.test.ts` (mismas
aserciones, contra GraphQL). El archivo viejo se elimina junto con la ruta REST, en la PR
que migre el panel (T033).

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| `GET /api/productos` y `GET /api/productos/:id` siguen vivos aunque el catálogo ya está en GraphQL | El panel de administración (`admin.js:272`) lista productos con `GET /api/productos` y la 010 no migra el panel. La ruta solo traduce `variedad` → `origen` y `q` → `texto` para el servicio nuevo. | Borrarla acá deja la sección de productos del panel vacía hasta que se migre. Migrar el panel en la 010 mezcla el ABM de administración con el catálogo público. La elimina la PR del panel (spec 043) junto con `tests/productos.test.ts` y lo que lista 012 research R7 (T033). |
