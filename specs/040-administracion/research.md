# Research: 040-administracion

No quedaron `NEEDS CLARIFICATION` en el Technical Context. Cada decisión sigue el formato
Decisión / Razón / Alternativas.

## R1. Rango de fechas en la zona de la cafetería

- **Decisión**: las fechas llegan como texto `AAAA-MM-DD` y se pasan al SQL como `$1::date` y
  `$2::date`. El filtro es
  `($1::date IS NULL OR p.creado_en >= ($1::date)::timestamp AT TIME ZONE 'America/Argentina/Buenos_Aires')`
  y `($2::date IS NULL OR p.creado_en < ($2::date + 1)::timestamp AT TIME ZONE 'America/Argentina/Buenos_Aires')`.
  La zona es una constante del servicio, nunca un valor del cliente.
- **Razón**: `creado_en` es `TIMESTAMPTZ`; convertir el inicio de cada día local a un instante
  hace que "hasta" cuente el día completo (CA-10) sin depender de la zona del servidor ni de
  Node. Un solo SQL cubre los cuatro casos (sin fechas, solo desde, solo hasta, ambas: CA-11).
- **Alternativas**: armar los instantes en JavaScript (depende de la zona del proceso y del
  horario de verano histórico); concatenar condiciones según qué fecha llegó (más ramas de
  SQL para probar).

## R2. Validación de fechas, id, host y rol

- **Decisión**: `src/graphql/validacion-admin.ts` con Zod:
  - `FechaSchema`: regex `^\d{4}-\d{2}-\d{2}$` y `refine` que reconstruye la fecha con
    `Date.UTC` y compara año, mes y día (rechaza 2026-02-30, CA-13).
  - `RangoSchema`: `{ desde?, hasta? }` con `refine(desde <= hasta)` (comparación de texto,
    válida en ISO) y mensaje `'"desde" no puede ser posterior a "hasta".'` (CA-14).
  - `IdUsuarioSchema`: `^[1-9]\d{0,9}$` y ≤ 2.147.483.647 (entero de PostgreSQL) (CA-7).
  - `HostSchema`: `z.enum(['127.0.0.1', 'localhost', 'db'])`, comparación exacta (FR-011).
  - El rol lo valida el enum `Rol` de GraphQL: enviado en `variables`, un valor fuera del
    enum da `BAD_USER_INPUT` por la coerción de Apollo (CA-7), igual que en 010/012.
  - Los mensajes nombran el dato y nunca repiten el valor (FR-014).
- **Razón**: AGENTS.md (Zod en el resolver, `errorDesdeZod`); un archivo `validacion-<tema>.ts`
  plano en `src/graphql/`, como pide la constitución.
- **Alternativas**: un scalar `Date` propio (cambia la firma `String` del esquema de
  referencia); `Date.parse` (acepta 2026-02-30 y lo corre a marzo).

## R3. Reporte por origen con detalle por producto

- **Decisión**: una consulta agrupada por `pr.variedad, pr.id, pr.nombre` con
  `SUM(pi.cantidad)` y `SUM(pi.cantidad * pi.precio_unitario)`, filtrada por
  `pr.variedad = ANY($3::text[])` con la lista fija de orígenes y por el rango de R1. El
  servicio arma las tres filas en orden Brasil, Colombia, Etiopía, completa con 0 y lista
  vacía los orígenes sin ventas (CA-12), suma el detalle para el total del origen y ordena el
  detalle por unidades desc, nombre asc (CA-31). Los `NUMERIC` se convierten con
  `Math.round(Number(x))` a pesos enteros.
- **Razón**: una sola consulta parametrizada; la suma del detalle coincide por construcción
  con el total (CA-31). `precio_unitario` es el precio de la venta (CA-15). Agrupar por id
  evita mezclar dos productos con el mismo nombre en distinto origen.
- **Alternativas**: dos consultas (total y detalle) que pueden no coincidir; reusar
  `ventasPorVariedad` (un origen por llamada, sin fechas y con `HAVING` sobre la variedad).
  `ventasPorVariedad` queda mientras viva la ruta REST.

## R4. Resumen del panel

- **Decisión**: `reportes.resumenVentas()` llama en paralelo a `facturacion()`,
  `ticketPromedio()`, `masVendido()` y `cantidadVendidaPorTipo()` y normaliza:
  números enteros (`Math.round`), `unidadesPorTipo` siempre con `espresso`, `filtrado`,
  `pasteleria` en ese orden y 0 si faltan (CA-17), `masVendido` null si no hay ventas.
  `masVendido` suma `pr.id ASC` al `ORDER BY` para desempatar (CA-18).
- **Razón**: reusa las funciones del TP4 que hoy alimentan el panel (misma información,
  SC-007); el único cambio de SQL es el desempate.
- **Alternativas**: una consulta nueva con todo junto (duplica reglas que ya están probadas
  por `tests/reportes.test.ts`).

## R5. Enum `TipoProducto` en el resumen

- **Decisión**: `codegen.ts` suma `enumValues: { TipoProducto: { EXPRESO: 'espresso',
  FILTRADO: 'filtrado', PASTELERIA: 'pasteleria' } }` (la misma línea que define 010). Así
  el resolver devuelve el tipo de la base y Apollo lo traduce. Si 010 ya se integró, se
  reusa la suya y este paso no se hace.
- **Razón**: evita un mapa duplicado en el resolver y un mapper extra.
- **Alternativas**: un resolver `UnidadesPorTipo.tipo` con un mapa local (duplica lo de 010).

## R6. Prueba de conexión

- **Decisión**: `src/services/conexion.service.ts` con
  `probarConexion(host: HostPermitido): Promise<boolean>`:
  - vuelve a comprobar la lista blanca (defensa en profundidad) y devuelve `false` sin
    ejecutar nada si no está;
  - `spawn('ping', ['-c', '1', host], { shell: false, stdio: 'ignore' })`: no se lee la
    salida, así que no puede filtrarse (FR-010);
  - `close` con código 0 → `true`; código ≠ 0, evento `error` (por ejemplo `ENOENT`, sin
    `ping` en la imagen) o tiempo límite de 3 s → `false` y `kill()` del proceso (CA-20);
  - resuelve una sola vez (bandera `resuelto`).
  - Los tests reemplazan `spawn` con `vi.mock('node:child_process')` y un `EventEmitter`
    falso; verifican los argumentos exactos (CA-22) y que con un host no permitido no se llama
    (CA-21). El tiempo límite se prueba con `vi.useFakeTimers()`.
- **Ruta REST**: `POST /api/admin/probar-conexion` se borra. Los tests heredados de inyección
  (`tests/seguridad.test.ts`) y de permisos (`tests/permisos-regresion.test.ts`) pasan a
  `mutation ProbarConexion` por `POST /graphql`, con los mismos casos.
- **Razón**: pedido del usuario; `-c 1` acota la duración; `stdio: 'ignore'` hace imposible
  devolver la salida.
- **Alternativas**: `net.connect` a un puerto (cambia la semántica de "ping" del TP4);
  `execFile` (mismo riesgo que `spawn` sin ventaja).

## R7. Cambio de rol y cierre de sesiones

- **Decisión**: `Mutation.cambiarRol`: `exigirRol(ctx, 'admin')` → `IdUsuarioSchema` →
  si `id === yo.id` `FORBIDDEN 'No podés cambiar tu propio rol.'` (CA-5, también con el mismo
  rol) → `usuarios.actualizar(id, { rol: minuscula })` → `null` ⇒
  `NOT_FOUND 'Usuario no encontrado.'` (CA-6) → `destruirSesionesDeUsuario(id)` (CA-4) →
  devuelve el usuario. Si el rol pedido es igual al actual, igual termina bien (CA-8) y las
  sesiones se cierran igual (es inocuo y más simple).
- **Razón**: reusa lo que ya usa la ruta REST. `destruirSesionesDeUsuario` recibe un id, no
  `req`/`res`, así que no viola la regla 4 de AGENTS.md. En los tests se mockea
  `../../src/middleware/sesion` solo para verificar la llamada.
- **Alternativas**: `usuarios.service.cambiarRol` que envuelva las dos llamadas (el servicio
  pasaría a depender de `middleware/`); exponerlo en `ctx.sesion` (cambia el contrato del
  contexto de la PR #11).

## R8. Rutas REST de administración

- **Decisión (del equipo)**: la consigna elimina las rutas REST salvo imágenes y `/api/salud`.
  `POST /api/admin/probar-conexion` se borra en US5; `GET/PUT /api/admin/usuarios` y
  `/api/reportes/*` (con `ventasPorVariedad`) se borran al final de US7, cuando el panel ya no
  las usa. Antes, los casos heredados que las usan (`tests/seguridad.test.ts`,
  `tests/permisos-regresion.test.ts`, `tests/reportes.test.ts`) pasan a GraphQL uno por uno,
  con un inventario en `evidencia/administracion/migracion-rest.md` que justifica el cambio
  en el PR. Los casos con base de CA-10, CA-11, CA-15 y CA-18 llaman directo al servicio.
- **Decisión (del equipo, opción B)**: `PUT /api/admin/usuarios/:id` también permitía que un
  admin cambiara la contraseña y el nombre de usuario de otro usuario. Esa capacidad se quita
  sin reemplazo: el panel nunca la usó (`admin.js` solo envía el rol) y el esquema de
  referencia de la consigna solo tiene `cambiarRol`. Los casos heredados que la prueban se
  eliminan y se justifican en el PR uno por uno (tasks T065, T068, T069). La superficie de
  ataque se reduce: ya no hay una ruta que acepte un objeto de cambios arbitrario (asignación
  masiva) ni que permita a un admin fijar la contraseña de otra cuenta; se anota en
  `informe/SEGURIDAD-GRAPHQL.md`.
- **Razón**: constitución III (solo quedan `POST /api/admin/imagenes` y `GET /api/salud`) y
  "un test del TP4 que se elimine se justifica en el PR".
- **Alternativas**: mantenerlas hasta una spec de cierre de REST (descartada por el equipo);
  otra spec con una mutation para editar usuarios (opción A, descartada: nadie la usa y no está
  en la consigna).

## R9. Front del panel

- **Decisión**: en `src/public/js/admin.js` se agregan las operaciones constantes
  `OP_RESUMEN`, `OP_USUARIOS`, `OP_CAMBIAR_ROL`, `OP_REPORTE_ORIGEN`, `OP_PROBAR_CONEXION`
  (ver [quickstart.md](quickstart.md)) y `cargarResumen`, `cargarReportes`,
  `consultarVentas`, `cargarUsuarios`, `cambiarRol` y `probarConexion` pasan a
  `window.consultar`. El rol se muestra en minúscula como hoy y el select envía el enum en
  mayúscula. Las ventas muestran una fila por origen y debajo su detalle por producto.
  `admin.html` cambia el `<select>` de origen por dos `<input type="date">` (desde/hasta).
  Todo con `textContent` / `crearEl`.
- **Razón**: constitución (operaciones con nombre, `variables`, `textContent`) y SC-007.
- **Alternativas**: una sola operación para todo el panel (acopla secciones y complica los
  errores por sección).
