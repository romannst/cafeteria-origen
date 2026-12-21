# Research: Reseñas de clientes con sesión

## R1. ¿De dónde sale el autor?

- **Decisión**: `autor = ctx.usuario.nombre?.trim() || 'Cliente'`. El resolver lo calcula y se
  lo pasa a `comentarios.crear({ autor, texto, calificacion })`. La mutation no tiene argumento
  `autor`.
- **Por qué**: FR-004 y FR-005 (aclaración del 2026-12-06). Si el SDL no tiene el argumento,
  no hay forma de indicar otro autor: mandar `autor` lo rechaza la validación de GraphQL
  antes de llegar al resolver. El test de CA-7 verifica el esquema y el autor guardado.
- **Alternativas descartadas**: guardar el `usuario_id` y resolver el nombre en cada lectura.
  Exige cambiar la tabla y un DataLoader, y no lo pide ninguna CA. Se deja anotado para una
  versión futura.

## R2. Orden de los controles

- **Decisión**: primero la sesión (`UNAUTHENTICATED`) y después Zod (`BAD_USER_INPUT`).
- **Por qué**: un anónimo no tiene por qué enterarse de qué datos son válidos, y así CA-9 da
  siempre el mismo error, mande lo que mande.

## R3. Reseñas heredadas del TP4

La tabla `comentarios` permite `NULL` en `autor`, `texto` y `calificacion`, y el TP4 no
validaba el rango.

- **Decisión**:
  - `autor` nulo o vacío → `'Cliente'`.
  - `texto` nulo → `''`.
  - Las filas con `calificacion` nula o fuera de 1..5 **no se listan**
    (`WHERE calificacion BETWEEN 1 AND 5`, sin parámetros del usuario).
- **Por qué**: `puntaje: Int!` no puede inventar un valor. Mostrar un puntaje falso sería peor
  que ocultar una fila rota. Hoy la base arranca sin reseñas, así que no se pierde nada real.
- **A revisar en el PR**: si el equipo prefiere `puntaje: Int` (nullable), se cambia acá y en el
  contrato.

## R4. Validación del texto

- **Decisión** (Zod):
  - `texto`: `z.string().refine(t => t.trim().length >= 1)` y
    `refine(t => [...t].length <= 500)`. Se cuentan *code points*, no unidades UTF-16 (edge
    case de los 500 emojis). Se guarda el valor **sin** `trim` (FR-007).
  - `puntaje`: `z.number().int().min(1).max(5)`.
- **Mensajes fijos**:
  - "La reseña no puede estar vacía."
  - "La reseña puede tener hasta 500 caracteres."
  - "El puntaje tiene que ser un número entero del 1 al 5."
- **CA-13 (3.5)**: si `puntaje` se declara `Int!`, GraphQL rechaza `3.5` antes del resolver,
  con `BAD_USER_INPUT` cuando llega como variable (o `GRAPHQL_VALIDATION_FAILED` si va literal
  en el documento). El test de CA-13 usa variables y además verifica que no se guardó nada.

## R5. Fecha

- **Decisión**: `creadaEn: String!` en ISO 8601 (`creado_en.toISOString()`).
- **Alternativa**: un escalar `DateTime`. Habría que agregarlo para todo el
  esquema; si lo agrega, se cambia solo el tipo del campo.

## R6. El sitio público no tiene inicio de sesión

Hoy `index.html` no tiene formulario de login: está en `admin.html`/`admin.js`. El login
es la funcionalidad 8.

- **Decisión**: el formulario de reseñas se muestra siempre. Si la respuesta es
  `UNAUTHENTICATED`, se muestra "Iniciá sesión para dejar tu reseña", con un link a la
  pantalla de login (constante `URL_LOGIN` en `app.js`, hoy
  `/admin.html`), y **no se borra** lo escrito (FR-009, edge case de la sesión vencida).
- **Por qué**: no se depende de una query `yo` para pintar el formulario. Una sola petición
  decide, y funciona igual si la sesión venció mientras se escribía.

## R7. Lo que se elimina

- `src/routes/comentarios.routes.ts` (GET, POST anónimo y DELETE de admin). Cada una tiene
  su reemplazo en GraphQL: `resenas`, `crearResena` y `eliminarResena` (R8).
- `comentarios.eliminar` se conserva: lo usa `eliminarResena`.
- Tests heredados que usan esas rutas y se migran (se justifica en el PR):

| Test heredado | Lo cubre en GraphQL |
|---|---|
| `tests/permisos-regresion.test.ts:102` (`DELETE /api/comentarios/:id` sin sesión y con cliente) | CA-17 y CA-18 (`tests/seguridad/resena.seguridad.test.ts`) |
| `tests/validacion-regresion.test.ts:41-45` (reseña de 50.000 caracteres y una normal) | CA-11 y CA-4 |
| `tests/seguridad.test.ts:381` (reseña de 5000 caracteres) | CA-11 y el test heredado de `tests/seguridad/resena.seguridad.test.ts` (el `<script>` lo cubre CA-3) |
| `tests/validacion-regresion.test.ts:90-107` (autor, largo, tipo y rango de la reseña REST) | CA-10 a CA-13 y los de tipo en `tests/resolvers/resena.test.ts`. Cambia a propósito: ya no hay `autor` (CA-7) y el texto va de 1 a 500 caracteres en lugar de 3 a 280 (FR-006) |
- `scripts/check-security.ts:212` apunta a esa ruta: se actualiza en la misma PR para que
  el control apunte a `src/graphql/resolvers/Mutation.ts` (`crearResena`).

## R8. Moderación de reseñas (lo marcó la revisión de la PR #12)

- **Decisión**: `eliminarResena(id: ID!): Resena!`, solo admin, con la misma baja definitiva
  del TP4 (`comentarios.eliminar`). Orden de controles: sesión → rol → id → existencia, como
  en 012, para que un usuario sin permiso no pueda averiguar qué reseñas existen.
- **Por qué**: al exigir sesión para publicar, el spam baja, pero no desaparece, y sin esta
  operación nadie podría borrar contenido ofensivo. Además, `permisos-regresion` cubre esa ruta
  y el principio IV de la constitución no deja reabrir correcciones del TP4.
- **Alternativa descartada**: baja lógica (columna `oculta`). Cambia la tabla y no la pide
  nadie; la baja definitiva es la conducta que ya tenía el TP4.
