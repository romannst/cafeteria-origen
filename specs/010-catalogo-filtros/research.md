# Research: Catálogo con filtros y precio del dominio

## R1. Dónde se aplica cada filtro

- **Decision** (revisada el 2026-12-17): los cuatro filtros se aplican en memoria, en la
  función pura `filtrarCatalogo(productos, filtro)`, sobre las filas que devuelve
  `SELECT * FROM productos ORDER BY ...` (sin `WHERE` ni parámetros) y después de
  `calcularPrecio()`. `activo` también se filtra en memoria.
  - La versión anterior filtraba `tipo` y `origen` en SQL con `$n`. Se cambió para que los
    tests no necesiten PostgreSQL (regla 7 de `AGENTS.md`, R8) y porque así ningún dato del
    usuario llega al SQL.
- **Rationale**:
  - `precioMax` compara contra el precio final (FR-004). Calcularlo en SQL
    (`gramos * precio_por_gramo + precio_base`) duplicaría la regla de `calcularPrecio()`,
    algo que la constitución (principio III) prohíbe.
  - Ignorar acentos (FR-004b) en PostgreSQL necesita la extensión `unaccent`. El usuario de
    la aplicación (`origen_app`, falla 24) no puede crearla, y la base en memoria de los
    tests tampoco la tiene. Normalizar en JavaScript (`normalize('NFD')`, quitar marcas
    diacríticas y pasar a minúsculas) funciona igual en los dos lados.
  - El catálogo tiene 20 productos (unas decenas a futuro), así que filtrar en memoria no
    tiene costo apreciable.
  - Ningún filtro llega al SQL, así que no hay inyección posible por los filtros (FR-005).
  - Si el catálogo creciera a miles de filas, `tipo` y `origen` volverían a SQL con `$n`.
- **Alternatives considered**:
  - `ILIKE` + `unaccent`: requiere permisos de superusuario en la base.
  - Columna normalizada guardada: obliga a migrar la base y a mantenerla sincronizada.
  - Precio calculado en SQL: duplica la regla del dominio.

## R2. Enum `TipoProducto` contra los valores de la base

- **Decision**: valores internos de enum en el resolver de Apollo
  (`TipoProducto: { EXPRESO: 'espresso', FILTRADO: 'filtrado', PASTELERIA: 'pasteleria' }`)
  y `enumValues` en GraphQL Code Generator, para que los tipos generados usen el valor
  interno.
- **Rationale**: la base y los servicios del TP4 siguen igual (`'espresso'`), y la API expone
  los nombres del enunciado (`EXPRESO`). La traducción la hace la librería en los dos
  sentidos, tanto en argumentos como en resultados.
- **Alternatives considered**: renombrar los valores en la base implica migrar datos y tocar
  los tests del TP4. Un mapeo manual en cada resolver se puede olvidar en algún lado.

## R3. Forma de `Producto` (nombres del esquema contra columnas)

- **Decision**: el resolver devuelve la fila `ProductoConPrecio` del servicio, y los campos que
  cambian de nombre tienen resolver propio:
  - `tamanio` ← `tamano`
  - `gramosCafe` ← `gramos`
  - `variedad` ← `{ nombre: variedad, descripcion: NOTAS_ORIGEN[variedad] }`, o `null`
  - `precio` ← el `precio` que ya calculó el servicio
- **Rationale**: los servicios no cambian. El "mapper" de codegen (`Producto: ProductoConPrecio`)
  hace que los resolvers queden tipados sin `any`.
- **Agregados al esquema de referencia**: `descripcion: String!` (el menú la muestra y la
  búsqueda la usa) y `activo: Boolean!` (lo necesita el panel del ABM). El enunciado permite
  que los nombres varíen mientras la información sea la misma, y agregar campos no rompe a
  nadie. Se documenta en el README.

## R4. Validación de entrada del filtro

- **Decision**: esquema Zod `FiltroProductosSchema` en `src/graphql/validacion-catalogo.ts`:
  - `texto`: string de hasta 100 caracteres, con `trim`; si queda vacío se toma como sin filtro.
  - `origen`: string de hasta 40 caracteres, con `trim`; si queda vacío, sin filtro.
  - `precioMax`: entero ≥ 0.
  - `tipo`: lo valida GraphQL por ser un enum.

  Un error de Zod se convierte en `BAD_USER_INPUT` con el primer mensaje en castellano.
- **Rationale**: la constitución exige Zod en los resolvers y mensajes que no repitan la
  entrada (FR-008). Los mensajes de Zod son fijos ("El texto de búsqueda puede tener hasta 100
  caracteres") y no incluyen el valor.
- **Nota sobre `tipo` inválido**: si viene como variable, Apollo 4 responde `BAD_USER_INPUT`
  por el error de coerción de variables. Si viene escrito en la query, responde
  `GRAPHQL_VALIDATION_FAILED`. El front siempre usa variables, así que el test cubre el caso
  con variables.

## R5. `producto(id)` con id inválido

- **Decision**: se reutiliza `idValido()` de `src/validacion.ts`. Si el id no es válido, el
  resultado es `null` sin consultar la base. Si es válido y no existe, también `null`
  (`catalogo.obtener` ya devuelve `null`).
- **Detalle**: hoy `catalogo.obtener` devuelve también productos inactivos. La query pública
  `producto(id)` los sigue devolviendo, porque el carrito y los pedidos viejos los nombran
  (CA-13 de `012-abm-productos`). El menú (`productos`) solo lista activos.

## R6. Cliente común `public/js/graphql.js`

- **Decision**: un IIFE sin dependencias que expone `window.consultar(operacion,
  variables)`. Hace `POST /graphql` con `Content-Type: application/json` (lo que pide
  `csrfPrevention` de Apollo), `credentials: 'same-origin'` y el body
  `{ query, variables, operationName }`. Devuelve una promesa con `data`.
  - Si hay `errors`, aunque el HTTP sea 200, la promesa se rechaza con un `ErrorGraphQL` que
    lleva `message` y `codigo` del primer error.
  - Si falla la red o la respuesta no es JSON, se rechaza con un `ErrorGraphQL` con mensaje
    genérico y `codigo: 'RED'`. Una operación sin nombre se rechaza con
    `codigo: 'CLIENTE'` sin hacer la petición.
- **Rationale**: es el único `fetch` del front (constitución, "Restricciones técnicas"). La
  firma la piden los demás integrantes (reparto: "Persona 2 publica la firma del cliente").
  El sitio no usa módulos ES (los scripts son IIFE con `'use strict'`), así que se expone en
  una función global, `window.consultar`, que es la que integró Persona 1 en la PR #11 y ya
  usa el panel. Los errores llevan `codigo` (no `code`) por la misma razón.
- **Alternatives considered**: módulos ES (`type="module"`) obligan a reescribir `app.js` y
  `admin.js` completos. Un cliente como Apollo Client agrega una dependencia y un build que
  el sitio no tiene.

## R7. Dependencias con otros integrantes

| Necesito | De quién | Si todavía no está |
|---|---|---|
| Servidor Apollo montado, `schema.graphql` base, codegen | Persona 1 | Se agrega solo el fragmento propio al SDL y se espera el montaje para los tests HTTP |
| `Contexto` con `usuario: UsuarioSesion \| null` | Persona 1 | Los tests de resolvers arman el contexto a mano con esa forma |
| Helper de error `errorGraphQL(codigo, mensaje)` y `formatearError` | Persona 1 | Integrados en la PR #11 (`src/graphql/errores.ts`, `seguridad.ts`) |
| Vitest configurado y base en memoria para `npm test` | Persona 1 | Los tests unitarios (Zod, filtros en memoria) no necesitan base |

## R8. Tests sin base de datos

- **Decision**: los tests de resolvers, integración y seguridad del catálogo reemplazan
  `src/db` con `vi.mock`. El falso `query` devuelve las 20 filas de `CATALOGO`
  (`src/catalogo.ts`) con los ids de la carga inicial, y para `WHERE id = $1` devuelve la
  fila de ese id. Así se prueba el servicio real con `calcularPrecio()` real.
- **Rationale**: `AGENTS.md` (regla 7) pide que `npm test` corra sin PostgreSQL. Reemplazar
  el servicio entero (`vi.mock('../../src/services/catalogo.service')`) dejaría sin probar los
  filtros, que son el centro de esta spec.
- Los tests de seguridad además verifican que ningún texto de los filtros aparece en el SQL
  ni en los parámetros que recibe `db.query`.
- **Alternatives considered**: tests con base en `tests/*.test.ts` (node:test, heredados):
  necesitan Docker y no corren en `npm test`.
