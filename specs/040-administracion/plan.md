# Implementation Plan: Administración (usuarios, reportes y herramientas)

**Branch**: `spec/castellini-040-administracion` | **Date**: 2026-12-17 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/040-administracion/spec.md`

## Summary

Cinco operaciones solo para admin reemplazan a `GET/PUT /api/admin/usuarios`,
`/api/reportes/*` y `POST /api/admin/probar-conexion`, que se borran:

- `Query.usuarios` (con el campo nuevo `Usuario.nombre`).
- `Mutation.cambiarRol`: no sobre la propia cuenta; cierra las sesiones del modificado.
- `Query.reportePorOrigen(desde, hasta)`: siempre los tres orígenes, con el detalle nuevo
  `ReporteOrigen.productos`, rango en hora de Argentina.
- `Query.resumenVentas` (nueva): reusa las cuatro funciones de reportes del TP4.
- `Mutation.probarConexion`: lista blanca, `spawn` sin shell, solo `true`/`false`.

Los resolvers son delgados (`exigirRol` → Zod → servicio). El panel migra esas secciones a
`window.consultar` sin perder información; la salida de `ping` deja de mostrarse (cambio
intencional por seguridad).

## Technical Context

**Language/Version**: TypeScript 5 (`strict`), Node 22

**Primary Dependencies**: `@apollo/server` 4, `graphql` 16, `zod` 4, GraphQL Code Generator,
`node:child_process`

**Storage**: PostgreSQL, sin cambios de esquema (`usuarios`, `productos`, `pedidos`,
`pedido_items`)

**Testing**: Vitest (unit: Zod y servicio de conexión con `spawn` simulado; resolvers con
`executeOperation` y los contextos anónimo, cliente, mozo, barista y admin; integración HTTP
con Supertest contra `crearAppDePrueba`), con `vi.mock` de `services/` y
`middleware/sesion`. `node:test` heredado con base para el SQL de reportes.

**Target Platform**: servidor Linux (Docker Compose); front vanilla JS en `src/public/`

**Project Type**: web-service + panel web

**Performance Goals**: cada sección del panel es 1 petición; la prueba de conexión responde
en ≤ 3 s (tiempo límite)

**Constraints**: sin `any`; SQL parametrizado; permiso antes que validación y existencia;
mensajes que no repiten la entrada; nunca se lee ni devuelve la salida del comando; no se
cambia ninguna firma del esquema de referencia

**Scale/Scope**: 3 queries, 2 mutations, 1 campo nuevo en `Usuario`, 1 en `ReporteOrigen`,
4 tipos nuevos; 6 funciones del panel

**Depende de**: PR #11 (contexto, `exigirRol`, `errorGraphQL`, `errorDesdeZod`,
`tests/helpers-graphql.ts`, mapper `Usuario`). De 010 solo el `enumValues` de `TipoProducto`
(si 010 no está integrada, esta spec lo agrega; research R5).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumple | Cómo |
|---|---|---|
| I. Tipado estricto | ✅ | Tipos de resolvers generados; `RangoSchema`/`HostSchema` infieren los tipos validados; `ReporteOrigen` y `ResumenVentas` tipados en el servicio; sin `any` en el `EventEmitter` falso de los tests |
| II. Spec → test rojo → verde | ✅ | 31 CA, cada uno con al menos un test `CA-n:`; orden rojo → verde por bloque (ver Tests) |
| III. Otra puerta al mismo dominio | ✅ | Reportes y usuarios siguen en `services/`; el resumen reusa `facturacion`, `ticketPromedio`, `masVendido`, `cantidadVendidaPorTipo`; resolvers sin SQL |
| IV. Seguridad sin regresiones | ✅ | Fallas 18/19: `exigirRol` primero, matriz 5 × 4. Inyección SQL (reporte por variedad): `$n` y orígenes fijos. Inyección de comandos: lista blanca + `shell:false` + `stdio:'ignore'`. Exposición de credenciales: `Usuario` sin `password`. XSS: `textContent` |
| V. Errores con extensions.code | ✅ | `UNAUTHENTICATED` → `FORBIDDEN` → `BAD_USER_INPUT` → `FORBIDDEN` (propio rol) → `NOT_FOUND`; ping fallido no es error (`false`) |

Re-check después del diseño: sin violaciones. Las rutas REST de esta funcionalidad
(`/api/admin/usuarios`, `/api/admin/probar-conexion`, `/api/reportes/*`) se borran y sus tests
heredados pasan a GraphQL sin perder casos, justificado en el PR (research R8). No hace falta
Complexity Tracking.

## Diseño

### Esquema: `src/graphql/schema.graphql`

Se agrega el fragmento de [contracts/administracion.graphql](contracts/administracion.graphql)
dentro de los bloques existentes (`Usuario.nombre`, `ReporteOrigen.productos`,
`VentaProductoOrigen`, `ProductoMasVendido`, `UnidadesPorTipo`, `ResumenVentas`,
`Query.resumenVentas`). `codegen.ts` suma `enumValues` de `TipoProducto` (R5). Después,
`npm run codegen`.

### Resolvers

```ts
// resolvers/Query.ts
usuarios: (_, __, ctx) => { exigirRol(ctx, 'admin'); return usuarios.listar() }

reportePorOrigen: (_, args, ctx) => {
  exigirRol(ctx, 'admin')
  const { desde, hasta } = validarRango(args)          // BAD_USER_INPUT (CA-13, CA-14)
  return reportes.ventasPorOrigen({ desde, hasta })
}

resumenVentas: (_, __, ctx) => { exigirRol(ctx, 'admin'); return reportes.resumenVentas() }

// resolvers/Mutation.ts
cambiarRol: async (_, { usuarioId, rol }, ctx) => {
  const yo = exigirRol(ctx, 'admin')
  const id = validarIdUsuario(usuarioId)                // BAD_USER_INPUT (CA-7)
  if (id === yo.id) throw errorGraphQL('FORBIDDEN', 'No podés cambiar tu propio rol.')  // CA-5
  const usuario = await usuarios.actualizar(id, { rol: ENUM_A_ROL[rol] })
  if (!usuario) throw errorGraphQL('NOT_FOUND', 'Usuario no encontrado.')             // CA-6
  destruirSesionesDeUsuario(id)                         // CA-4
  return usuario
}

probarConexion: (_, args, ctx) => {
  exigirRol(ctx, 'admin')
  const host = validarHost(args.host)                   // BAD_USER_INPUT (CA-21)
  return conexion.probarConexion(host)                  // true | false
}

// resolvers/Usuario.ts
nombre: (usuario) => usuario.nombre
```

`ENUM_A_ROL` se exporta junto a `ROL_A_ENUM` en `Usuario.ts`. `ReporteOrigen`,
`VentaProductoOrigen`, `ResumenVentas` y `UnidadesPorTipo` usan los resolvers por defecto (el
servicio devuelve la forma exacta del esquema), así que no hay archivos de resolvers nuevos.

### Validación: `src/graphql/validacion-admin.ts` (NUEVO)

`FechaSchema`, `RangoSchema`, `IdUsuarioSchema`, `HostSchema` (research R2), y
`validarRango`, `validarIdUsuario`, `validarHost`, que lanzan `errorDesdeZod(error)`.

### Servicios

- `src/services/reportes.service.ts`:
  - `ventasPorOrigen({ desde?, hasta? }): Promise<ReporteOrigen[]>` (R1, R3), con
    `ORIGENES = ['Brasil', 'Colombia', 'Etiopía'] as const` y
    `ZONA = 'America/Argentina/Buenos_Aires'`.
  - `resumenVentas(): Promise<ResumenVentas>` (R4).
  - `masVendido`: `ORDER BY unidades DESC, pr.id ASC` (CA-18).
- `src/services/conexion.service.ts` (NUEVO): `HOSTS_PERMITIDOS`, `TIEMPO_LIMITE_MS = 3000`,
  `probarConexion(host)` (R6).
- `src/services/usuarios.service.ts`: sin cambios (`listar`, `actualizar`).
- `src/routes/admin.routes.ts`: se borran `POST /probar-conexion` (US5), `GET /usuarios` y
  `PUT /usuarios/:id` (US7, cuando el panel ya no las usa), con el `HOSTS_PERMITIDOS` local y
  el `import { spawn }`.
- `src/routes/reportes.routes.ts` y su montaje en `src/app.ts`: se borran (US7), junto con
  `reportes.ventasPorVariedad`.

### Front: `src/public/js/admin.js` y `admin.html`

Operaciones y comportamiento en [quickstart.md](quickstart.md) y research R9. Se migran
`cargarResumen`, `cargarReportes`, `consultarVentas`, `cargarUsuarios`, `cambiarRol` y
`probarConexion`. La tabla de usuarios conserva la columna Nombre; las ventas muestran fila
por origen y su detalle por producto; la conexión muestra "Hay conexión" / "Sin conexión".
Pedidos, productos, imágenes, contraseña y diagnóstico no se tocan.

### Errores

| Caso | extensions.code | CA |
|---|---|---|
| Sin sesión (las 5 operaciones) | `UNAUTHENTICATED` | CA-23, CA-4 |
| Cliente, mozo o barista | `FORBIDDEN` | CA-24, CA-25 |
| Pedir `password` en `usuarios` | `BAD_USER_INPUT` (`formatearError` convierte el error de validación) | CA-2 |
| Fecha mal formada o inexistente | `BAD_USER_INPUT` | CA-13 |
| `desde` > `hasta` | `BAD_USER_INPUT` | CA-14 |
| Id de usuario no entero positivo | `BAD_USER_INPUT` | CA-7 |
| Rol fuera del enum (en `variables`) | `BAD_USER_INPUT` (coerción de Apollo) | CA-7 |
| Cambiar el propio rol | `FORBIDDEN` | CA-5 |
| Usuario inexistente | `NOT_FOUND` | CA-6 |
| Host fuera de la lista | `BAD_USER_INPUT` | CA-21 |
| Ping sin respuesta, sin `ping` o tiempo límite | sin error: `false` | CA-20 |

### Riesgos de seguridad

| Riesgo | Mitigación | Test |
|---|---|---|
| Escalada: un mozo se da rol admin (18/19) | `exigirRol(ctx, 'admin')` primero en las 5 | Matriz CA-23/24 |
| Admin se quita su rol y deja el sistema sin admin | FORBIDDEN sobre la propia cuenta | CA-5 |
| Sesión vieja con permisos viejos | `destruirSesionesDeUsuario` | CA-4 (resolver + HTTP) |
| Inyección de comandos | `HostSchema` + recheck en servicio + `shell:false`; ruta REST borrada | CA-21, CA-22; heredados de `seguridad.test.ts` pasados a GraphQL |
| Filtración de la salida del comando | `stdio:'ignore'`, retorno booleano | CA-19 |
| Inyección SQL en el reporte | fechas como `$n::date`, orígenes como `$n::text[]` | CA-13 y test heredado con `'; DROP…` como fecha → BAD_USER_INPUT |
| Exposición de hashes | `Usuario` sin `password`; `listar()` sin la columna | CA-2 |
| Enumerar usuarios sin permiso | permiso antes que existencia y validación | CA-25 |
| XSS por nombre de usuario | `textContent` en el panel | CA-30 |
| Mensajes que repiten la entrada | mensajes fijos por campo | aserciones en CA-7, CA-13, CA-21 |

### Tests (cada bloque: commit `test(rojo)` y después `feat(verde)`)

| Archivo | Cubre |
|---|---|
| `tests/unit/graphql/validacion-admin.test.ts` | CA-7 (id), CA-13, CA-14, CA-21 (host), rango de un día, solo desde/solo hasta |
| `tests/unit/servicios/conexion.test.ts` (`vi.mock('node:child_process')`, timers falsos) | CA-19, CA-20, CA-21, CA-22 |
| `tests/unit/servicios/reportes-normalizacion.test.ts` (`vi.mock('../../../src/db')`) | CA-9, CA-12, CA-15, CA-16, CA-17, CA-18, CA-31 (armado de filas, orden, ceros, redondeo) |
| `tests/resolvers/administracion.test.ts` (mocks de usuarios, reportes, conexión, sesión) | CA-1..CA-8, CA-9..CA-14, CA-16, CA-19..CA-21, CA-31 |
| `tests/seguridad/administracion-permisos.test.ts` | CA-23, CA-24, CA-25 (5 operaciones × 4 contextos; servicios nunca llamados) |
| `tests/integration/administracion-http.test.ts` (Supertest) | 200 + `errors[].extensions.code`; CA-4 de punta a punta (login mozo → admin cambia rol → mozo recibe `UNAUTHENTICATED`) |
| `tests/reportes.test.ts` (heredado, con base) | SQL real llamando directo al servicio: rango con extremos incluidos (CA-10, CA-11), precio de venta (CA-15), desempate (CA-18); sus casos REST pasan a GraphQL |
| `tests/seguridad.test.ts`, `tests/permisos-regresion.test.ts` (heredados, con base) | Casos de `/api/admin/usuarios`, `/api/admin/probar-conexion` y `/api/reportes/*` pasados a GraphQL sin perder ninguno; las rutas borradas responden 404 |
| `tests/unit/front/admin-panel.test.ts` (estático) | CA-26..CA-30: operaciones del panel con nombre, válidas contra el esquema, sin REST viejo ni `innerHTML` |
| Quickstart a mano | CA-26..CA-30 (panel en el navegador) |

## Project Structure

### Documentation (this feature)

```text
specs/040-administracion/
├── spec.md
├── plan.md                          # este archivo
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/administracion.graphql
├── checklists/requirements.md
└── tasks.md                         # lo genera /speckit-tasks
```

### Source Code (repository root)

```text
codegen.ts                               # + enumValues TipoProducto (si 010 no lo trajo)
src/
├── graphql/
│   ├── schema.graphql                   # + fragmento de contracts/administracion.graphql
│   ├── generated/tipos.ts               # regenerado (npm run codegen)
│   ├── validacion-admin.ts              # NUEVO (Zod)
│   └── resolvers/
│       ├── Query.ts                     # + usuarios, reportePorOrigen, resumenVentas
│       ├── Mutation.ts                  # + cambiarRol, probarConexion
│       └── Usuario.ts                   # + nombre, ENUM_A_ROL
├── services/
│   ├── reportes.service.ts              # + ventasPorOrigen, resumenVentas; desempate en masVendido
│   └── conexion.service.ts              # NUEVO
├── app.ts                               # sin app.use('/api/reportes', …)
├── routes/admin.routes.ts               # sin /usuarios ni /probar-conexion
├── routes/reportes.routes.ts            # SE BORRA
└── public/
    ├── admin.html                       # fechas desde/hasta en ventas por origen
    └── js/admin.js                      # 6 funciones migradas a window.consultar

tests/
├── unit/graphql/validacion-admin.test.ts
├── unit/servicios/conexion.test.ts
├── unit/servicios/reportes-normalizacion.test.ts
├── unit/front/admin-panel.test.ts
├── resolvers/administracion.test.ts
├── seguridad/administracion-permisos.test.ts
├── integration/administracion-http.test.ts
├── reportes.test.ts                     # heredado: servicio directo + casos REST a GraphQL
├── seguridad.test.ts                    # heredado: casos de estas rutas a GraphQL
└── permisos-regresion.test.ts           # heredado: casos de estas rutas a GraphQL
```

**Structure Decision**: la de `AGENTS.md`: archivos planos en `src/graphql/`, un archivo de
resolvers por tipo (se amplían `Query.ts`, `Mutation.ts` y `Usuario.ts`, sin archivos nuevos
de resolvers), servicios en `src/services/`. Los tests nuevos son Vitest sin base; el SQL real
se verifica en el test heredado de reportes.
