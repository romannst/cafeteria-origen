# Implementation Plan: Reseñas de clientes con sesión

**Branch**: `feat/strizzi-resenas` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/011-resenas/spec.md`

## Summary

`query resenas` y `mutation crearResena(texto, puntaje)` reemplazan a
`GET/POST /api/comentarios`. La mutation exige sesión, toma el autor del nombre visible del
usuario y valida con Zod (texto de 1–500 caracteres, puntaje entero 1–5). Se conserva
`comentarios.service.ts`. El sitio deja de pedir el nombre y usa `consultar` (del
cliente que entrega 010).

## Technical Context

**Language/Version**: TypeScript 5 (`strict`), Node 22

**Primary Dependencies**: `@apollo/server` 4, `graphql` 16, `zod`, GraphQL Code Generator

**Storage**: PostgreSQL, tabla `comentarios` del TP4 sin cambios

**Testing**: Vitest (Zod y resolvers con `executeOperation` y contextos anónimo, cliente,
personal y "vale"), Supertest contra `POST /graphql`

**Target Platform**: servidor Linux (Docker Compose); front JS sin build

**Project Type**: web-service + sitio estático

**Performance Goals**: publicar y ver la reseña en la lista sin recargar (SC-003): la mutation
devuelve la reseña y el front vuelve a pedir `resenas` (2 peticiones)

**Constraints**: sin `any`; el texto se guarda sin tocar y se muestra con `textContent`; los
mensajes no repiten la entrada

**Scale/Scope**: 1 query, 1 mutation, 1 tipo

**Depende de**: la PR #11 (`ctx.usuario: UsuarioSesion | null`, helpers de error, login) y de
la spec 010 (`public/js/graphql.js`).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumple | Cómo |
|---|---|---|
| I. Tipado estricto | ✅ | Mapper `Resena: Comentario`; tipos de resolver generados |
| II. Spec → test rojo → verde | ✅ | 15 CA, cada una con su test `CA-n:` (ver tasks.md) |
| III. Otra puerta al mismo dominio | ✅ | El resolver solo controla la sesión, valida y llama a `comentarios.listar` / `comentarios.crear` |
| IV. Seguridad sin regresiones | ✅ | Falla 6 (XSS almacenado): `textContent` + test migrado. SQL parametrizado (ya estaba). Se agrega la sesión obligatoria |
| V. Errores con extensions.code | ✅ | `UNAUTHENTICATED` antes que `BAD_USER_INPUT`; HTTP 200 |

Re-check después del diseño: sin violaciones. No hace falta Complexity Tracking.

## Diseño

### Resolvers: `src/graphql/resolvers/Query.ts`, `Mutation.ts` y `Resena.ts`

```ts
Query.resenas(_, __, ctx)                    → comentarios.listar()
Mutation.crearResena(_, { texto, puntaje }, ctx):
  if (!ctx.usuario) throw sinSesion('Tenés que iniciar sesión para publicar una reseña.')
  ResenaSchema.parse({ texto, puntaje })     → si falla: errorGraphQL('BAD_USER_INPUT', mensaje fijo)
  autor = ctx.usuario.nombre?.trim() || 'Cliente'
  return comentarios.crear({ autor, texto, calificacion: puntaje })
Mutation.eliminarResena(_, { id }, ctx):
  exigirRol(ctx, 'admin')                    → UNAUTHENTICATED / FORBIDDEN (FR-011)
  if (!idValido(id)) throw errorGraphQL('NOT_FOUND', 'No existe esa reseña.')
  return (await comentarios.eliminar(Number(id))) ?? throw errorGraphQL('NOT_FOUND', …)
Resena.autor    → fila.autor?.trim() || 'Cliente'
Resena.texto    → fila.texto ?? ''
Resena.puntaje  → fila.calificacion
Resena.creadaEn → fila.creado_en.toISOString()
```

### Servicio: `src/services/comentarios.service.ts`

- `listar()`: agrega `WHERE calificacion BETWEEN 1 AND 5` (research R3). Sin parámetros del
  usuario.
- `eliminar(id)`: se conserva tal cual (`DELETE … WHERE id = $1 RETURNING *`); ahora la usa
  `eliminarResena`.
- `crear()`: no cambia la firma. La validación vive en la capa GraphQL, que es la única puerta
  que queda.
- Se borran los comentarios de "FALLA" que ya no aplican.

### Validación: `src/graphql/validacion-resena.ts`

`ResenaSchema` (Zod), con los mensajes de [data-model.md](data-model.md).

### Errores

| Caso | extensions.code | CA |
|---|---|---|
| Sin sesión o sesión vencida | `UNAUTHENTICATED` | CA-9 |
| Texto vacío o solo espacios | `BAD_USER_INPUT` | CA-10 |
| Texto > 500 caracteres | `BAD_USER_INPUT` | CA-11 |
| Puntaje 0 o 6 | `BAD_USER_INPUT` | CA-12 |
| Puntaje 3.5 (variable) | `BAD_USER_INPUT` (coerción de GraphQL) | CA-13 |
| Argumento `autor` | No existe en el SDL; el test de CA-7 lo verifica sobre el esquema (el código lo pone la validación de GraphQL, no este resolver) | CA-7 |

### Front: `src/public/js/app.js` (reseñas) e `index.html`

- Constantes `OP_RESENAS` y `OP_CREAR_RESENA`.
- `cargarReseñas()` usa `consultar(OP_RESENAS)`; lista vacía → "Todavía no hay
  reseñas" (CA-2). Autor y texto con `crearEl(..., textContent)`, como ya hace hoy.
- `enviarReseña()`: manda `{ texto, puntaje }`.
  - Si sale bien: limpia el formulario y recarga la lista.
  - Si falla: muestra `err.message` con `textContent` y **no** hace `reset()` (CA-14).
  - Si `err.codigo === 'UNAUTHENTICATED'`: además muestra el link a `URL_LOGIN` (research R6).
- `index.html`: se quita `#resena-autor`. `#resena-texto` queda **sin `maxlength`** (el navegador cuenta
  unidades UTF-16 y cortaría en unos 250 emojis) y se quita el `minlength` de 3. El límite de
  500 lo valida el servidor. El select pasa a llamarse `#resena-puntaje`.

### Riesgos de seguridad

| Riesgo | Mitigación | Test |
|---|---|---|
| XSS almacenado (falla 6) | Texto tal cual en la base y `textContent` en el front | CA-3 (seguridad) + `check:security` (`innerHTML`) |
| Suplantar al autor | No hay argumento `autor`; sale de la sesión | CA-7 |
| Revelar el login | Se muestra el nombre visible | CA-15 |
| Spam anónimo | Sesión obligatoria | CA-9 |
| Spam con sesión | Fuera de alcance; límites generales del endpoint (fallas 26 a 28) | — |
| Mensajes que repiten la entrada | Mensajes fijos | CA-14 |

## Project Structure

### Documentation (this feature)

```text
specs/011-resenas/
├── spec.md
├── plan.md               # este archivo
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/resenas.graphql
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── graphql/
│   ├── schema.graphql            # + fragmento de contracts/resenas.graphql
│   ├── resolvers/Query.ts        # + resenas
│   ├── resolvers/Mutation.ts     # + crearResena, eliminarResena
│   ├── resolvers/Resena.ts       # NUEVO: campos del tipo Resena
│   └── validacion-resena.ts      # NUEVO (Zod)
├── services/comentarios.service.ts   # listar filtra puntajes válidos
├── routes/comentarios.routes.ts      # SE ELIMINA (actualizar check-security.ts:212)
└── public/
    ├── index.html                # formulario sin autor ni maxlength
    └── js/app.js                 # reseñas migradas

tests/
├── unit/resena.validacion.test.ts      # Zod: bordes 1/500/501, emojis, puntaje
├── resolvers/resena.test.ts            # CA-1, 2, 4–13, 15
├── integration/resena.http.test.ts     # 200 + errors (CA-9 por HTTP)
└── seguridad/resena.seguridad.test.ts  # CA-3 (migrado de seguridad.test.ts:381), CA-14
```

**Structure Decision**: la misma de 010. El XSS de reseñas de `tests/seguridad.test.ts` se
migra a `tests/seguridad/resena.seguridad.test.ts` contra GraphQL.
