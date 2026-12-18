---
description: "Tareas de 040-administracion"
---

# Tasks: Administración (usuarios, reportes y herramientas)

**Input**: [spec.md](spec.md), [plan.md](plan.md), [research.md](research.md),
[data-model.md](data-model.md), [contracts/administracion.graphql](contracts/administracion.graphql),
[quickstart.md](quickstart.md)

**Tests**: obligatorios (TDD, constitución II). Cada test empieza con su CA (`CA-n: …`). En
cada historia: tests → commit `test: 040 <tema> (rojo)` → implementación → commit
`feat: 040 <tema> (verde)` → `refactor: 040 <tema>` solo si hace falta. El commit en rojo
tiene que fallar por la conducta, no por un import o un tipo que falta: por eso la fase 2 deja
los módulos nuevos como esqueletos tipados.

**Commits**: el primero es `spec: 040 administración` y lleva solo `specs/040-administracion/`.
Todo commit hecho con el agente termina con el trailer
`Co-Authored-By: <agente> <correo>` (constitución II). Las tareas de commit solo indican el
mensaje; los commits los hace quien implementa.

**Rama**: `spec/castellini-040-administracion`.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: se puede hacer en paralelo (otro archivo, sin depender de una tarea pendiente).
- **[USn]**: historia de [spec.md](spec.md).

---

## Phase 1: Setup

- [ ] T001 Commit `spec: 040 administración` solo con `specs/040-administracion/` (spec, plan, research, data-model, contracts, quickstart, checklists, tasks), antes de tocar código
- [ ] T002 Verificar la línea de base en la rama actual: PR #11 integrada (`src/graphql/autorizacion.ts` con `exigirRol`, `src/graphql/errores.ts` con `errorGraphQL`/`errorDesdeZod`, `src/graphql/seguridad.ts` con `formatearError`, `tests/helpers-graphql.ts`) y `npm run typecheck && npm test` en verde
- [ ] T003 [P] Revisar si `codegen.ts` ya tiene `enumValues` de `TipoProducto` (lo trae 010); anotar el resultado para T005 (research R5)

---

## Phase 2: Foundational (bloquea todas las historias)

- [ ] T004 Agregar el fragmento de [contracts/administracion.graphql](contracts/administracion.graphql) a `src/graphql/schema.graphql`, dentro de los bloques existentes (`type Usuario`, `type ReporteOrigen`, `type Query`) y sin `extend`; ninguna firma existente cambia
- [ ] T005 Si T003 dio que falta, sumar a `codegen.ts` `enumValues: { TipoProducto: { EXPRESO: 'espresso', FILTRADO: 'filtrado', PASTELERIA: 'pasteleria' } }`; correr `npm run codegen` (regenera `src/graphql/generated/tipos.ts`, no se edita a mano)
- [ ] T006 [P] Crear el esqueleto tipado de `src/graphql/validacion-admin.ts`: exporta `validarRango`, `validarIdUsuario` y `validarHost` con sus tipos de salida (data-model.md `RangoFechas.desde`, `RangoFechas.hasta`, `HostPermitido`), que por ahora devuelven la entrada sin validar
- [ ] T007 [P] Crear el esqueleto de `src/services/conexion.service.ts`: exporta `HOSTS_PERMITIDOS`, `TIEMPO_LIMITE_MS = 3000`, el tipo `HostPermitido` y `probarConexion(host): Promise<boolean>` que por ahora resuelve `false`
- [ ] T008 [P] En `src/services/reportes.service.ts`, declarar los tipos `ReporteOrigen`, `VentaProductoOrigen` y `ResumenVentas` (data-model.md) y las funciones `ventasPorOrigen(rango)` y `resumenVentas()`, que por ahora lanzan `new Error('No implementado')`
- [ ] T009 `npm run typecheck` en verde. Commit `chore: 040 esqueletos y esquema`

**Checkpoint**: el esquema compila y los módulos nuevos existen; ninguna conducta implementada.

---

## Phase 3: User Story 6 - Solo un administrador puede administrar (P1) 🎯 primero

**Goal**: las cinco operaciones rechazan sin sesión (`UNAUTHENTICATED`) y con cliente, mozo o
barista (`FORBIDDEN`), antes de validar o buscar nada.

**Independent Test**: matriz 5 operaciones × 4 contextos con los servicios simulados; ningún
servicio se llama.

Va primero porque es la corrección de las fallas 18/19 y todas las demás historias pasan por
ese control.

### Tests (rojo)

- [ ] T010 [US6] Crear `tests/seguridad/administracion-permisos.test.ts` (Vitest, `ejecutar` + `crearContextoDePrueba` + `usuarioDePrueba` de `tests/helpers-graphql.ts`; `vi.mock` de `src/services/usuarios.service`, `src/services/reportes.service`, `src/services/conexion.service` y `src/middleware/sesion`): para `usuarios`, `cambiarRol`, `reportePorOrigen`, `resumenVentas` y `probarConexion`, **CA-23** anónimo → `UNAUTHENTICATED`, sin `data` y sin llamadas a servicios; **CA-24** cliente, mozo y barista → `FORBIDDEN`, sin llamadas; **CA-25** mozo con `cambiarRol(usuarioId: "9999")`, `reportePorOrigen(desde: "2026-02-30")` y `probarConexion(host: "8.8.8.8")` → `FORBIDDEN`, no `NOT_FOUND` ni `BAD_USER_INPUT`
- [ ] T011 [US6] Correr `npm run test:seguridad -- administracion-permisos` y confirmar que falla por la conducta (respuestas sin el error esperado). Commit `test: 040 permisos de administración (rojo)`

### Implementación (verde)

- [ ] T012 [US6] En `src/graphql/resolvers/Query.ts`, agregar `usuarios`, `reportePorOrigen` y `resumenVentas` con `exigirRol(ctx, 'admin')` como primera línea; el resto, por ahora, `throw new Error('No implementado')`
- [ ] T013 [US6] En `src/graphql/resolvers/Mutation.ts`, agregar `cambiarRol` y `probarConexion` igual que T012
- [ ] T014 [US6] Tests de T010 en verde. Commit `feat: 040 permisos de administración (verde)`

**Checkpoint**: ninguna operación de administración responde a quien no es admin.

---

## Phase 4: User Story 1 - Ver la lista de usuarios (P1)

**Goal**: el admin ve todos los usuarios con identificador, nombre de usuario, nombre y rol,
nunca la contraseña.

**Independent Test**: `usuarios` con sesión admin y `usuarios.listar` simulado.

### Tests (rojo)

- [ ] T015 [US1] Crear `tests/resolvers/administracion.test.ts` (Vitest, `vi.mock` de los mismos cuatro módulos que T010), bloque `describe('usuarios')`: **CA-1** con `listar` devolviendo filas con rol en minúscula → recibe `{ id, usuario, nombre, rol }` con `id` texto y rol `ADMIN|BARISTA|MOZO|CLIENTE`; **CA-2** (a) con sesión admin, una consulta que pide `password` → `BAD_USER_INPUT` (`formatearError` de `src/graphql/seguridad.ts` convierte el error de validación; mismo criterio que el CA-7 de `tests/resolvers/sesion.test.ts`), `data` indefinido y `listar` no se llama; (b) con `listar` devolviendo además un campo `password: '$2a$…'`, el JSON de la respuesta no contiene `password` ni `$2a$`; **CA-32** con `listar` devolviendo un usuario con `nombre: null` → ese usuario llega con `nombre: ''`, la respuesta no tiene `errors` y los demás usuarios llegan completos
- [ ] T016 [US1] Confirmar el rojo por conducta. Commit `test: 040 lista de usuarios (rojo)`

### Implementación (verde)

- [ ] T017 [US1] En `src/graphql/resolvers/Usuario.ts`, agregar el resolver `nombre` (data-model.md `Usuario.nombre`)
- [ ] T018 [US1] En `src/graphql/resolvers/Query.ts`, `usuarios` devuelve `usuarios.listar()` después de `exigirRol` (data-model.md `Usuario.id`, `Usuario.usuario`, `Usuario.rol`)
- [ ] T019 [US1] T015 y T010 en verde. Commit `feat: 040 lista de usuarios (verde)`

**Checkpoint**: US6 + US1 forman el MVP mínimo (lista de usuarios protegida).

---

## Phase 5: User Story 2 - Cambiar el rol de otro usuario (P1)

**Goal**: el admin cambia el rol de otro usuario (lista cerrada), no el propio; el modificado
pierde sus sesiones.

**Independent Test**: `cambiarRol` con `usuarios.actualizar` y `destruirSesionesDeUsuario`
simulados, más el recorrido HTTP de CA-4.

### Tests (rojo)

- [ ] T020 [P] [US2] Crear `tests/unit/graphql/validacion-admin.test.ts`, bloque `validarIdUsuario`: **CA-7** acepta `"1"` y `"2147483647"`; rechaza `"0"`, `"-1"`, `"abc"`, `"1.5"`, `" 1"`, `""` y `"2147483648"` con `BAD_USER_INPUT`, y el mensaje no contiene el valor recibido
- [ ] T021 [US2] En `tests/resolvers/administracion.test.ts`, bloque `describe('cambiarRol')` (admin con id 1): **CA-3** `mozo` (id 3) a `BARISTA` → devuelve rol `BARISTA` y `actualizar` recibió `(3, { rol: 'barista' })`; **CA-4** `destruirSesionesDeUsuario` se llamó con `3`; **CA-5** `usuarioId: "1"` con `BARISTA` y con `ADMIN` → `FORBIDDEN` "No podés cambiar tu propio rol.", sin llamar a `actualizar` ni a `destruirSesionesDeUsuario`; **CA-6** `actualizar` devuelve `null` → `NOT_FOUND` y no se cierran sesiones; **CA-7** `rol: "SUPERADMIN"` y `rol: "admin"` en `variables` → `BAD_USER_INPUT` y `usuarioId: "abc"` → `BAD_USER_INPUT`, sin llamar a `actualizar`; **CA-8** asignar el rol que ya tiene → termina bien y devuelve el usuario
- [ ] T022 [P] [US2] Crear `tests/integration/administracion-http.test.ts` (Supertest contra `crearAppDePrueba()`; `vi.mock` de `src/services/usuarios.service` con `autenticar` y `actualizar`, sesiones reales): **CA-4** el agente `mozo` inicia sesión, el agente `admin` cambia su rol a `BARISTA`, y la siguiente `query Usuarios` del agente `mozo` responde HTTP 200 con `errors[0].extensions.code === 'UNAUTHENTICATED'` (antes era `FORBIDDEN`)
- [ ] T023 [US2] Confirmar el rojo por conducta. Commit `test: 040 cambio de rol (rojo)`

### Implementación (verde)

- [ ] T024 [US2] En `src/graphql/validacion-admin.ts`, implementar `IdUsuarioSchema` y `validarIdUsuario` (research R2) con `errorDesdeZod`
- [ ] T025 [US2] En `src/graphql/resolvers/Usuario.ts`, exportar `ENUM_A_ROL` (inverso de `ROL_A_ENUM`, data-model.md `Usuario.rol`)
- [ ] T026 [US2] En `src/graphql/resolvers/Mutation.ts`, implementar `cambiarRol` como en plan.md: `exigirRol` → `validarIdUsuario` → propio → `FORBIDDEN` → `usuarios.actualizar(id, { rol })` → `null` ⇒ `NOT_FOUND 'Usuario no encontrado.'` → `destruirSesionesDeUsuario(id)` (de `src/middleware/sesion.ts`) → usuario
- [ ] T027 [US2] T020, T021 y T022 en verde. Commit `feat: 040 cambio de rol (verde)`
- [ ] T028 [US2] Si hace falta: mover los mensajes a constantes exportadas (`PROPIO_ROL`, `USUARIO_NO_ENCONTRADO`) en `src/graphql/resolvers/Mutation.ts` y usarlas en los tests. Commit `refactor: 040 cambio de rol`

**Checkpoint**: US1 + US2 + US6 cubren toda la gestión de usuarios.

---

## Phase 6: User Story 3 - Ver las ventas por origen del café (P2)

**Goal**: tres filas (Brasil, Colombia, Etiopía) con unidades, facturado y detalle por
producto, con rango de fechas opcional.

**Independent Test**: validación de fechas, armado de filas con `src/db` simulado, resolver con
el servicio simulado y el SQL real llamando al servicio con base.

### Tests (rojo)

- [ ] T029 [P] [US3] En `tests/unit/graphql/validacion-admin.test.ts`, bloque `validarRango`: **CA-11** solo `desde`, solo `hasta`, ninguna y `desde = hasta` son válidas; **CA-13** `"2026-2-3"`, `"2026-02-30"`, `"2026-13-01"`, `""` y `"2026-12-01'; DROP TABLE pedidos;--"` → `BAD_USER_INPUT` con un mensaje que nombra "desde" o "hasta" y no repite el valor; **CA-14** `desde: "2026-12-10", hasta: "2026-12-01"` → `BAD_USER_INPUT` '"desde" no puede ser posterior a "hasta".'
- [ ] T030 [P] [US3] Crear `tests/unit/servicios/reportes-normalizacion.test.ts` (`vi.mock('../../../src/db')` con filas falsas), bloque `ventasPorOrigen`: **CA-9** siempre tres filas en orden Brasil, Colombia, Etiopía con `unidades` y `facturado` enteros; **CA-12** un origen sin filas → `0`, `0` y `productos: []`; **CA-15** la consulta suma `pi.cantidad * pi.precio_unitario` (se verifica el texto SQL) y redondea `NUMERIC` a pesos; **CA-31** `productos` ordenado por unidades desc y por nombre si empatan, y su suma igual a `unidades`/`facturado` del origen; además, `desde`/`hasta` viajan como parámetros `$n` (nunca en el texto SQL) y la zona `America/Argentina/Buenos_Aires` es constante
- [ ] T031 [US3] En `tests/resolvers/administracion.test.ts`, bloque `describe('reportePorOrigen')`: **CA-9** y **CA-31** devuelve lo del servicio con `productos { nombre unidades total }`; **CA-11** `ventasPorOrigen` recibe `{ desde: '2026-12-05', hasta: undefined }`; **CA-13** y **CA-14** → `BAD_USER_INPUT` y el servicio no se llama
- [ ] T032 [P] [US3] En `tests/reportes.test.ts` (heredado, `node:test` con base), agregar casos que llaman directo a `reportes.ventasPorOrigen` (no a una ruta REST): **CA-10** pedidos con `creado_en` 2026-12-01 12:00 y 2026-12-10 23:30 (hora de Argentina) → el rango 2026-12-05..2026-12-10 cuenta solo el del 10; **CA-11** solo `desde` y solo `hasta`; **CA-15** cambiar el precio del producto después de la venta no cambia `facturado`
- [ ] T033 [US3] Confirmar el rojo por conducta (`npm test` y `npm run test:legacy`). Commit `test: 040 ventas por origen (rojo)`

### Implementación (verde)

- [ ] T034 [US3] En `src/graphql/validacion-admin.ts`, implementar `FechaSchema`, `RangoSchema` y `validarRango` (research R2; data-model.md `RangoFechas.desde`, `RangoFechas.hasta`)
- [ ] T035 [US3] En `src/services/reportes.service.ts`, implementar `ventasPorOrigen({ desde, hasta })` con la consulta parametrizada de research R1/R3 y el armado de filas (data-model.md `ReporteOrigen.origen`, `ReporteOrigen.unidades`, `ReporteOrigen.facturado`, `ReporteOrigen.productos`, `VentaProductoOrigen.nombre`, `VentaProductoOrigen.unidades`, `VentaProductoOrigen.total`)
- [ ] T036 [US3] En `src/graphql/resolvers/Query.ts`, `reportePorOrigen`: `exigirRol` → `validarRango(args)` → `reportes.ventasPorOrigen(rango)`
- [ ] T037 [US3] T029–T032 en verde. Commit `feat: 040 ventas por origen (verde)`
- [ ] T038 [US3] Si hace falta: extraer `aPesos(valor: Numerico): number` en `src/services/reportes.service.ts` para todos los redondeos. Commit `refactor: 040 ventas por origen`

**Checkpoint**: el reporte por origen funciona por sí solo, sin el panel.

---

## Phase 7: User Story 4 - Ver el resumen del panel (P2)

**Goal**: facturación, pedidos, ticket promedio, más vendido y unidades por tipo en una sola
consulta.

**Independent Test**: normalización con `src/db` simulado, resolver con el servicio simulado y
desempate real llamando al servicio con base.

### Tests (rojo)

- [ ] T039 [P] [US4] En `tests/unit/servicios/reportes-normalizacion.test.ts`, bloque `resumenVentas`: **CA-16** convierte `NUMERIC` a enteros y redondea el ticket promedio (p. ej. `4133.33` → `4133`); **CA-17** sin pedidos → `facturacion`, `pedidos` y `ticketPromedio` en `0`, `masVendido: null` y `unidadesPorTipo` con `espresso`, `filtrado`, `pasteleria` en ese orden y en `0`; **CA-18** la consulta de `masVendido` ordena por `unidades DESC, pr.id ASC`
- [ ] T040 [P] [US4] En `tests/resolvers/administracion.test.ts`, bloque `describe('resumenVentas')`: **CA-16** devuelve los cinco indicadores con `unidadesPorTipo { tipo }` como `EXPRESO`, `FILTRADO`, `PASTELERIA`; **CA-17** `masVendido` en `null` sin error
- [ ] T041 [P] [US4] En `tests/reportes.test.ts` (heredado, con base), llamando directo a `reportes.masVendido` y `reportes.resumenVentas`: **CA-18** dos productos empatados en unidades → el más vendido es el de menor `id`
- [ ] T042 [US4] Confirmar el rojo por conducta. Commit `test: 040 resumen del panel (rojo)`

### Implementación (verde)

- [ ] T043 [US4] En `src/services/reportes.service.ts`: sumar `pr.id ASC` al `ORDER BY` de `masVendido` e implementar `resumenVentas()` reusando `facturacion`, `ticketPromedio`, `masVendido` y `cantidadVendidaPorTipo` (research R4; data-model.md `ResumenVentas.facturacion`, `ResumenVentas.pedidos`, `ResumenVentas.ticketPromedio`, `ResumenVentas.masVendido`, `ResumenVentas.unidadesPorTipo`)
- [ ] T044 [US4] En `src/graphql/resolvers/Query.ts`, `resumenVentas`: `exigirRol` → `reportes.resumenVentas()`
- [ ] T045 [US4] T039–T041 en verde. Commit `feat: 040 resumen del panel (verde)`

**Checkpoint**: los indicadores del panel salen de una sola operación.

---

## Phase 8: User Story 5 - Probar la conexión con un servidor interno (P3)

**Goal**: solo `true`/`false` para 127.0.0.1, localhost o db; cualquier otro valor es
`BAD_USER_INPUT` sin ejecutar nada. La ruta REST `POST /api/admin/probar-conexion` desaparece.

**Independent Test**: servicio con `spawn` simulado y timers falsos; resolver con el servicio
simulado; los tests heredados de inyección pasan por GraphQL.

### Tests (rojo)

- [x] T046 [P] [US5] En `tests/unit/graphql/validacion-admin.test.ts`, bloque `validarHost`: **CA-21** acepta exactamente `127.0.0.1`, `localhost` y `db`; rechaza `8.8.8.8`, `db; cat /etc/passwd`, `localhost && ls`, `DB`, `" localhost"` y `""` con `BAD_USER_INPUT` y un mensaje que no repite el valor
- [x] T047 [P] [US5] Crear `tests/unit/servicios/conexion.test.ts` (`vi.mock('node:child_process')` con un `EventEmitter` tipado, sin `any`): **CA-19** `close` con código 0 → `true`; **CA-22** `spawn` recibió exactamente `('ping', ['-c', '1', host], { shell: false, stdio: 'ignore' })`; **CA-20** código 1 → `false`, evento `error` `ENOENT` → `false`, sin respuesta en 3000 ms (`vi.useFakeTimers()`) → `false` y `kill()` llamado, y resuelve una sola vez; **CA-21** un host fuera de la lista (forzado con `as`) → `false` sin llamar a `spawn`
- [x] T048 [P] [US5] Pasar a GraphQL los tests heredados (con base) de `POST /api/admin/probar-conexion`, sin perder casos: en `tests/seguridad.test.ts`, los dos de inyección de comandos (`127.0.0.1; echo <marcador>` y `127.0.0.1 && id`) mandan `mutation ProbarConexion` a `POST /graphql` con sesión admin y verifican `BAD_USER_INPUT` y que la respuesta no contiene el marcador ni `uid=` (**CA-21**, **CA-22**); en `tests/permisos-regresion.test.ts` ('sólo un admin usa el panel'), el caso de `probar-conexion` pasa a `probarConexion` → `FORBIDDEN` para cada rol no admin (**CA-24**). Agregar en `tests/seguridad.test.ts`: con sesión admin, `POST /api/admin/probar-conexion` responde 404 (la ruta ya no existe)
- [x] T049 [US5] En `tests/resolvers/administracion.test.ts`, bloque `describe('probarConexion')`: **CA-19** el servicio da `true` → `true`; **CA-20** da `false` → `false` sin `errors`; **CA-21** `host: "db; ls"` → `BAD_USER_INPUT` y el servicio no se llama
- [x] T050 [US5] Confirmar el rojo por conducta. Commit `test: 040 prueba de conexión (rojo)`

### Implementación (verde)

- [x] T051 [US5] En `src/graphql/validacion-admin.ts`, implementar `HostSchema` y `validarHost` (data-model.md `HostPermitido`)
- [x] T052 [US5] Implementar `probarConexion` en `src/services/conexion.service.ts` como en research R6
- [x] T053 [US5] En `src/graphql/resolvers/Mutation.ts`, `probarConexion`: `exigirRol` → `validarHost` → `conexion.probarConexion(host)`
- [x] T054 [US5] En `src/routes/admin.routes.ts`, borrar `POST /probar-conexion`, el `HOSTS_PERMITIDOS` local y el `import { spawn }`
- [x] T055 [US5] T046–T049 en verde. Commit `feat: 040 prueba de conexión (verde)`

**Checkpoint**: las cinco operaciones existen y están probadas. Entre T054 y T061 la sección
Herramientas del panel no funciona: no se abre el PR en el medio.

---

## Phase 9: User Story 7 - El panel de administración sigue funcionando (P1, depende de US1–US5)

**Goal**: resumen, reportes, ventas por origen, usuarios y herramientas del panel usan las
operaciones nuevas sin perder información; la conexión muestra solo sí o no. Después se borran
las rutas REST que el panel dejó de usar.

**Independent Test**: test estático de las operaciones del panel contra el esquema, recorrido
a mano del [quickstart.md](quickstart.md) y los tests heredados migrados a GraphQL.

Es P1, pero va al final porque usa las cinco operaciones.

### Tests (rojo)

- [x] T056 [US7] Crear `tests/unit/front/admin-panel.test.ts` (lee `src/public/js/admin.js` como texto): **CA-26..CA-29** existen `OP_RESUMEN`, `OP_USUARIOS`, `OP_CAMBIAR_ROL`, `OP_REPORTE_ORIGEN` y `OP_PROBAR_CONEXION`, cada una es una operación con nombre que valida contra `src/graphql/schema.graphql` (`buildSchema` + `parse` + `validate` de `graphql`); `OP_USUARIOS` pide `nombre` y `OP_REPORTE_ORIGEN` pide `productos { nombre unidades total }`; el archivo ya no llama a `/reportes/`, `/admin/usuarios` ni `/admin/probar-conexion`, ni lee `comando`/`salida`; **CA-30** no hay `innerHTML` ni `insertAdjacentHTML`
- [x] T057 [US7] Confirmar el rojo por conducta. Commit `test: 040 panel de administración (rojo)`

### Implementación (verde)

- [x] T058 [US7] En `src/public/admin.html`, cambiar el `<select id="reporte-variedad">` por dos `<input type="date">` (`#reporte-desde`, `#reporte-hasta`) y dejar el contenedor del detalle por producto
- [x] T059 [US7] En `src/public/js/admin.js`, agregar las cinco operaciones de [quickstart.md](quickstart.md) y migrar `cargarResumen` y `cargarReportes` a `window.consultar(OP_RESUMEN)` (**CA-26**)
- [x] T060 [US7] En `src/public/js/admin.js`, migrar `cargarUsuarios` (columnas #, Usuario, Nombre, Rol, Acciones; rol mostrado en minúscula) y `cambiarRol` (envía el enum en mayúscula en `variables`; muestra `error.message` si falla) (**CA-27**, **CA-30**)
- [x] T061 [US7] En `src/public/js/admin.js`, migrar `consultarVentas` (manda `desde`/`hasta` o `null` en `variables`, muestra una fila por origen y debajo su detalle por producto, y el mensaje del error si las fechas son inválidas; **CA-28**) y `probarConexion` (`OP_PROBAR_CONEXION`, muestra "Hay conexión" o "Sin conexión" con `textContent`; **CA-29**)
- [x] T062 [US7] Recorrer a mano los escenarios 1–6 de [quickstart.md](quickstart.md) con `docker compose up -d --build` y guardar capturas o notas en `evidencia/administracion/panel.md`
- [x] T063 [US7] T056 en verde. Commit `feat: 040 panel de administración (verde)`
- [x] T064 [US7] Si hace falta: quitar de `src/public/js/admin.js` el código que quedó sin uso por la migración, sin tocar pedidos, productos, imágenes, contraseña ni diagnóstico. Commit `refactor: 040 panel de administración`. **Resultado: no hace falta.** Se revisó `admin.js` completo: todas las funciones están conectadas a un evento o las llama otra, y los helpers REST (`api`, `postJSON`, `putJSON`, `patchJSON`) los siguen usando pedidos, productos, imágenes, contraseña y diagnóstico; sin commit `refactor:`

### Quitar las rutas REST de administración (la consigna solo deja imágenes y `/api/salud`)

- [x] T065 [US7] Armar en `evidencia/administracion/migracion-rest.md` el inventario de cada caso heredado que usa `GET /api/admin/usuarios`, `PUT /api/admin/usuarios/:id` o `/api/reportes/*` y su reemplazo en GraphQL: `tests/seguridad.test.ts` ('el reporte por origen NO filtra otras tablas con UNION', 'un usuario sin rol admin NO puede entrar al panel', 'un usuario NO puede cambiar su propio rol a admin'), `tests/permisos-regresion.test.ts` ('sólo un admin usa el panel', 'el admin no recibe hashes, valida los cambios y no cambia su propio rol', y el bloque de `/api/reportes/facturacion`), `tests/subidas-regresion.test.ts` ('separa el token anónimo del autenticado y valida IDs del panel': solo el `PUT /api/admin/usuarios/:id` con IDs inválidos; las líneas de `/api/admin/productos` no se tocan) y todos los de `tests/reportes.test.ts`. En una segunda tabla, "Casos eliminados (capacidad quitada, research R8 opción B)", listar uno por uno los casos de 'el admin no recibe hashes…' que prueban editar la contraseña o el nombre de usuario de otro usuario o mandar un objeto de cambios arbitrario, con su justificación: `{}` → 400 y `{ id: 1 }` → 400 (asignación masiva: en GraphQL los argumentos de `cambiarRol` son fijos); `{ password: 'corta' }` → 400 y `{ username: 'a b' }` → 400 (validación de campos que ya no se pueden editar); `{ username: 'sec_p_admin' }` → 409 (nombre repetido); contraseña propia por `PUT` → 403 (la propia se sigue cambiando con `/api/admin/cambiar-contrasena`, que no se toca); `{ rol: 'barista', password: NUEVA }` → 200 y el login posterior con `NUEVA` (la parte de rol y cierre de sesión se migra; la de contraseña se elimina). Ninguno de estos se migra
- [x] T066 [US7] Pasar a GraphQL los casos de la primera tabla de T065, uno por uno y sin perder ninguno (los de la segunda tabla se borran del archivo, sin reemplazo): el UNION se manda como `desde` de `reportePorOrigen` → `BAD_USER_INPUT` y ningún hash en la respuesta; cliente → `usuarios` `FORBIDDEN`; cliente que se pone `ADMIN` con `cambiarRol` → `FORBIDDEN` y su rol sigue `cliente`; anónimo/mozo/admin sobre `usuarios`, `cambiarRol` y `resumenVentas` → `UNAUTHENTICATED`/`FORBIDDEN`/datos; lista sin `password` ni `$2a$`; rol inválido, propio rol, y sesión del modificado que ya no sirve; IDs `abc`, `0`, `-1`, `1.5` y `2147483648` en `cambiarRol` → `BAD_USER_INPUT` (**CA-7**, antes `PUT` → 400 en `tests/subidas-regresion.test.ts`); facturación, cantidad por tipo y más vendido → `resumenVentas`; ventas por variedad → `reportePorOrigen`. Agregar: con sesión admin, `GET /api/admin/usuarios`, `PUT /api/admin/usuarios/:id` y `GET /api/reportes/facturacion` responden 404. Archivos: `tests/seguridad.test.ts`, `tests/permisos-regresion.test.ts`, `tests/subidas-regresion.test.ts`, `tests/reportes.test.ts`
- [x] T067 [US7] Confirmar que solo fallan los casos de 404 (los migrados ya pasan contra GraphQL). Commit `test: 040 quitar REST de administración (rojo)`
- [x] T068 [US7] Borrar `GET /usuarios` y `PUT /usuarios/:id` de `src/routes/admin.routes.ts` (y los imports que queden sin uso; si `leerCambiosUsuario` de `src/validacion-usuario.ts` queda sin uso fuera de los tests, se borra y sus tests heredados se suman a la segunda tabla de T065). Ya no está bloqueada: el equipo eligió quitar la edición de contraseña y nombre de usuario ajenos (research R8, opción B); borrar `src/routes/reportes.routes.ts` y su `app.use('/api/reportes', …)` en `src/app.ts`; borrar `ventasPorVariedad` y `VentaPorVariedad` de `src/services/reportes.service.ts`; si `npm run check:security` revisa alguna de estas rutas, ajustarlo para que revise la operación GraphQL equivalente
- [ ] T069 [US7] T066 en verde y `npm run test:legacy` / `npm run test:seguridad` en verde. Commit `feat: 040 quitar REST de administración (verde)`. En el PR, justificar cada test heredado migrado con la primera tabla de T065 y cada caso eliminado, uno por uno, con la segunda (constitución: un test funcional del TP4 que se elimine se justifica en el PR). **Estado: commit `7586536` hecho y todo en verde; falta la justificación en el PR.**

**Checkpoint**: el panel muestra la misma información que antes, salvo la salida de `ping`, y
ya no quedan rutas REST de administración salvo las de otras specs (productos, imágenes,
contraseña propia).

---

## Phase 10: Polish, documentación y verificación

- [x] T070 [P] `README.md`: las cinco operaciones de administración, los campos y tipos nuevos (`Usuario.nombre`, `ReporteOrigen.productos`, `VentaProductoOrigen`, `ProductoMasVendido`, `UnidadesPorTipo`, `ResumenVentas`, `Query.resumenVentas`) como agregados al esquema de referencia, el cambio intencional de la prueba de conexión y las rutas REST quitadas (`/api/admin/usuarios`, `/api/admin/probar-conexion`, `/api/reportes/*`)
- [x] T071 [P] `informe/SEGURIDAD-GRAPHQL.md`: controles de 040 (autorización en cada resolver, propio rol, cierre de sesiones, lista blanca + `shell:false` + `stdio:'ignore'`, SQL parametrizado del reporte, `Usuario` sin contraseña) con el test que prueba cada uno, la salida de `ping` como cambio intencional, la migración de los tests heredados, y que la superficie de ataque se reduce al quitar `PUT /api/admin/usuarios/:id`: ya no hay una ruta que acepte un objeto de cambios arbitrario (asignación masiva) ni que permita a un admin fijar la contraseña o el nombre de usuario de otra cuenta (research R8, opción B)
- [x] T072 [P] `informe/USO-DE-IA.md`: registrar el uso del agente en 040 (specify, clarify, plan, tasks, implement), las decisiones del equipo en clarify y en tasks (códigos de error, quitar REST, orden de commits, quitar la edición de contraseña y nombre de usuario ajenos) y lo que se revisó o corrigió a mano
- [x] T073 Commit `docs: 040 administración`
- [x] T074 Verificar que cada CA-1..CA-32 tiene al menos un test cuyo nombre empieza con su CA (`CA-26..CA-30` cubiertos por T056 y T062). **Resultado: los 32 tienen al menos uno** en los archivos de test que tocó la 040 (títulos de `it`/`test`/`describe`, incluidos `it.each<…>` y rangos como `CA-26..CA-29`)
- [x] T075 `npm run typecheck`
- [x] T076 `npm test`
- [x] T077 `npm run test:seguridad` (con la base levantada)
- [x] T078 `npm run check:security` (sin ✘ críticos)
- [x] T079 `npm run test:legacy` (con base) y guardar las salidas de T075–T079 en `evidencia/administracion/`. **Resultado:** typecheck sin errores; `npm test` 203/203; `npx vitest run` 244/244; en Docker después de `docker compose restart app`: `test:legacy` 35/35, `test:seguridad` 41/41 (Vitest) + 30/30 (heredados), `check:security` 44/44 sin ✘. Salidas en `evidencia/administracion/verificacion-*.txt`

---

## Dependencies & Execution Order

- **T001** (commit de la spec) va antes que todo.
- **Setup (T002–T003)** → **Foundational (T004–T009)** → historias.
- **US6** primero: deja los cinco resolvers con el control de rol.
- **US1** y **US2** (P1) después de US6. US2 usa `Usuario.ts` de US1 (T017) y comparte
  `tests/resolvers/administracion.test.ts`.
- **US3** y **US4** (P2) después de US6; comparten `reportes.service.ts` y sus tests, así que
  van en secuencia (US3 → US4).
- **US5** (P3) después de US6; independiente de US1–US4 salvo los archivos compartidos
  (`validacion-admin.ts`, `Mutation.ts`, tests de resolvers).
- **US7** al final: necesita US1–US5. T065–T069 (quitar REST) van después de T063, cuando el
  panel ya no llama a esas rutas.
- **Polish (T070–T079)** al final.

Dentro de cada historia: tests → commit rojo → implementación → commit verde → refactor.

## Parallel Opportunities

- Fase 2: T006, T007 y T008 (tres archivos distintos).
- US2: T020 y T022 en paralelo; T021 aparte (archivo compartido).
- US3: T029, T030 y T032 en paralelo; T031 después.
- US4: T039, T040 y T041 en paralelo.
- US5: T046, T047 y T048 en paralelo; T049 después.
- Polish: T070, T071 y T072 en paralelo.

```text
# Ejemplo US5: tres tests en paralelo
T046 tests/unit/graphql/validacion-admin.test.ts (validarHost)
T047 tests/unit/servicios/conexion.test.ts
T048 tests/seguridad.test.ts + tests/permisos-regresion.test.ts (inyección y permisos por GraphQL)
```

## Implementation Strategy

1. **MVP**: commit de la spec + Setup + Foundational + US6 + US1 → lista de usuarios protegida.
2. **+US2**: gestión de usuarios completa (la corrección de escalada del TP4).
3. **+US3, +US4**: reportes y resumen.
4. **+US5**: herramienta de conexión (y se va su ruta REST).
5. **+US7**: el panel pasa a GraphQL sin perder información y se borran las rutas REST.
6. **Polish**: documentación y verificación; PR revisado por otro integrante.
