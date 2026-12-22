# Implementation Plan: Falla 31, mensajes que filtran el esquema

**Branch**: `fix/strizzi-falla-31` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/013-falla-31-sugerencias/spec.md`

## Summary

Fuera de desarrollo, los errores de GraphQL dejan de traer "Did you mean …?" y dejan de
repetir lo que mandó el cliente. Se usa la opción `hideSchemaDetailsFromClientErrors` de
Apollo y, además, un paso después de `formatearError` que reemplaza por mensajes fijos en
castellano los que arma `graphql-js` al leer, validar o convertir variables (research R2). Los
mensajes propios (`errorGraphQL`, Zod, reglas de límite) se conservan. El modo se decide con
una función pura, segura por defecto (R3). Se entrega con la batería de tests de seguridad y la reflexión en
`informe/SEGURIDAD-GRAPHQL.md`.

## Technical Context

**Language/Version**: TypeScript 5 (`strict`), Node 22

**Primary Dependencies**: `@apollo/server` 4.13 (trae la opción, que existe desde 4.12),
`graphql` 16

**Storage**: N/A

**Testing**: Vitest (unitarios de las dos funciones; servidor con `executeOperation` con
`mostrarDetalles: false` y `true`), Supertest para una prueba por HTTP

**Target Platform**: servidor Linux (Docker Compose). `docker-compose.yml` arranca hoy con
`NODE_ENV=development`, así que ahí los mensajes detallados se ven; la evidencia del "después"
se toma con `NODE_ENV=production` (quickstart). Pasar Compose a `production` lo decide el grupo
(spec, Assumptions)

**Project Type**: web-service

**Performance Goals**: N/A (un reemplazo del mensaje, solo cuando hay error)

**Constraints**: no cambiar el resto del formato de error; aplicar a todas las
operaciones (FR-005)

**Scale/Scope**: 2 funciones, 2 líneas de integración, 1 sección de documento. Cubre
también los CA de 010 (FR-008) y 011 (CA-13, CA-14) sobre mensajes que no repiten la entrada

**Depende de**: la PR #11 (`crearServidorApollo`, `formatearError`, falla 25; integrados en la
PR #11) y spec 010 (las
operaciones `productos` y el enum `TipoProducto`, que usan los CA). `cambiarRol` (CA-2) es de
otro integrante: si todavía no está en el esquema, el test agrega un tipo mínimo de prueba con
ese nombre.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumple | Cómo |
|---|---|---|
| I. Tipado estricto | ✅ | `mensajeSeguro(resultado, formateado: GraphQLFormattedError, error: unknown): GraphQLFormattedError` |
| II. Spec → test rojo → verde | ✅ | 12 CA; todos con test `CA-n:` salvo CA-8 (el informe), que se verifica en la revisión del PR: es la excepción documentada a "un test por CA" |
| III. Otra puerta al mismo dominio | ✅ | No toca el dominio |
| IV. Seguridad sin regresiones | ✅ | Corrige la falla 31 y suma su test a `test:seguridad` (CA-9) |
| V. Errores con extensions.code | ✅ | Se conserva el `code` (`formatearError` lo deja en `BAD_USER_INPUT`); solo cambia el texto, y solo el de los errores de `graphql-js` |

Re-check después del diseño: sin violaciones. No hace falta Complexity Tracking.

## Diseño

### `src/graphql/sugerencias.ts` (nuevo)

```ts
export const MENSAJE_CONSULTA_INVALIDA = 'La consulta no es válida.';
export const MENSAJE_DATO_INVALIDO = 'Algún dato enviado no tiene el formato esperado.';

export function ocultarDetalles(entorno: string | undefined): boolean {
  return entorno !== 'development';
}

/**
 * Reemplaza los mensajes que arma graphql-js (lectura, validación y coerción de
 * variables) por uno fijo. Recibe lo que ya devolvió `formatearError`
 * (`resultado`) y el error tal como lo armó Apollo (`formateado`). Se conserva:
 *  - un error con `path` (salió de un resolver: errorGraphQL, Zod);
 *  - un error con un `extensions.code` de la consigna puesto por nosotros en el
 *    error original (reglas de límite de la PR #11);
 *  - un mensaje que `formatearError` ya tradujo (el de la introspección de la
 *    falla 25, el genérico de INTERNAL_SERVER_ERROR).
 */
export function mensajeSeguro(
  resultado: GraphQLFormattedError,
  formateado: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  if (esErrorPropio(resultado, formateado, error)) return resultado;
  const enVariable = /^Variable "\$/.test(formateado.message);
  return { ...resultado, message: enVariable ? MENSAJE_DATO_INVALIDO : MENSAJE_CONSULTA_INVALIDA };
}
```

`esErrorPropio` mira el error original: es propio si tiene `path`, si su `extensions.code`
original es uno de la consigna, o si `formatearError` ya cambió el mensaje. Además, solo se
reemplazan los errores con código `GRAPHQL_PARSE_FAILED`, `GRAPHQL_VALIDATION_FAILED` o
`BAD_USER_INPUT` (el que puso Apollo): el aviso de CSRF y los demás `BAD_REQUEST` se conservan
(research R2). Los errores de
`graphql-js` no traen código propio: Apollo les pone `GRAPHQL_PARSE_FAILED`,
`GRAPHQL_VALIDATION_FAILED` o `BAD_USER_INPUT` después (research R2).

### Integración en `src/graphql/servidor.ts` (archivo existente)

`crearServidorApollo` ya recibe `OpcionesServidor` con `produccion?: boolean`, que decide la
falla 25. Se suma una opción propia, independiente de esa:

```ts
export interface OpcionesServidor {
  produccion?: boolean;
  /** Por defecto: solo con NODE_ENV === 'development'. Los tests lo fuerzan. */
  mostrarDetalles?: boolean;
  reglas?: ValidationRule[];
}

const mostrar = opciones.mostrarDetalles ?? !ocultarDetalles(process.env.NODE_ENV);
new ApolloServer<Contexto>({
  ...,
  hideSchemaDetailsFromClientErrors: !mostrar,
  formatError: (formateado, error) => {
    const resultado = formatearError(formateado, error);
    return mostrar ? resultado : mensajeSeguro(resultado, formateado, error);
  },
});
```

El paso va **después** de `formatearError` y no antes: `formatearError` reconoce el rechazo de
la introspección (falla 25) por su texto en inglés y lo traduce a "La introspección del
esquema no está habilitada."; si el mensaje se reemplazara antes, ese texto se perdería y se
rompería el test de la falla 25. Se encontró al diseñar los tests de esta spec.

No se reutiliza `produccion` porque su valor por defecto es el opuesto: `produccion` es
`false` salvo con `NODE_ENV=production`, y la falla 31 tiene que estar corregida salvo con
`NODE_ENV=development` (FR-004).

### Tests

| Test | Modo | Consulta | Aserción |
|---|---|---|---|
| CA-1 | ocultar | `{ productoss { id } }` | hay `errors`; ningún `message` contiene `productos` ni `Did you mean` |
| CA-2 | ocultar | `mutation { cambiarRo }` | ningún `message` contiene `cambiarRo` |
| CA-3 | ocultar | `{ productos { precioo } }` | ningún `message` contiene `precio` |
| CA-4 | ocultar | `tipo: EXPRESSO` literal **y** como variable | ningún `message` contiene `EXPRES` |
| CA-5 | ocultar | `productos(filtro: { precioMaximo: 1 })` | ningún `message` contiene `precioMax` |
| CA-6 | ocultar | las anteriores | `message` es `MENSAJE_CONSULTA_INVALIDA` (o `MENSAJE_DATO_INVALIDO` en variables); `extensions.code` es `BAD_USER_INPUT`; el HTTP es el de Apollo (400 en validación, 200 en coerción de variables) |
| CA-7 | mostrar | `{ productoss { id } }` | el `message` contiene `Did you mean "productos"` |
| CA-10 | ocultar | `$f` con `precioMax: 3.5` y con `"<script>x</script>"` | `message` es `MENSAJE_DATO_INVALIDO`; no contiene `3.5` ni `<script>` |
| CA-11 | ocultar | `tipo: "<b>X</b>"` en variable y `tipo: X` literal | mensaje fijo; no contiene `<b>X</b>` ni `X` sola como valor |
| CA-12 | ocultar | `texto` de 101 caracteres (Zod), `producto(id: "999")` sin error, consulta de profundidad 7 | el mensaje propio en castellano y su código se conservan |
| Edge | ocultar | dos errores en la misma consulta; sintaxis rota (`{ productos {`) | todos con mensaje fijo |
| Edge | — | `ocultarDetalles(undefined/'test'/'staging')` | `true` |
| CA-9 | — | `test:seguridad` | incluye `tests/seguridad/falla-31-sugerencias.test.ts` |

CA-7 es el control del test: prueba que la consulta *sí* produciría la sugerencia, así los CA
de producción no pasan por casualidad.

### Riesgos

| Riesgo | Mitigación |
|---|---|
| La versión de Apollo no trae la opción | El filtro de `formatError` alcanza solo; los tests no dependen de la opción |
| Un cambio de texto en `graphql-js` ("Did you mean" con otra forma) | El mensaje se reemplaza entero, no se recorta; las aserciones buscan los **nombres reales** y los valores enviados |
| Reemplazar por error un mensaje propio (pierde el texto en castellano de Zod o de un límite) | CA-12 prueba un error de cada origen propio; `esErrorPropio` mira el error original |
| Otro integrante reemplaza `formatError` y pierde el paso | CA-9: el test está en la batería de seguridad (`npm run test:seguridad`), que se corre antes de cada PR |
| Sin la falla 25 corregida, la introspección revela todo igual | Fuera de alcance (falla 25); se menciona en la reflexión |

## Project Structure

### Documentation (this feature)

```text
specs/013-falla-31-sugerencias/
├── spec.md
├── plan.md               # este archivo
├── research.md
├── quickstart.md
├── checklists/requirements.md
└── tasks.md
```

No hay `data-model.md` (no hay datos) ni `contracts/` (no cambia el esquema).

### Source Code (repository root)

```text
src/graphql/
├── sugerencias.ts                # NUEVO
└── servidor.ts                   # opción mostrarDetalles

tests/
├── unit/sugerencias.test.ts      # ocultarDetalles, mensajeSeguro
└── seguridad/falla-31-sugerencias.test.ts  # CA-1..7, CA-10..12 + edge cases

informe/SEGURIDAD-GRAPHQL.md       # sección "Falla 31" (CA-8)
```

**Structure Decision**: el código propio va en un archivo plano nuevo (`AGENTS.md`) para no
chocar con otros cambios; en `servidor.ts` solo se suma la opción.
El test vive en `tests/seguridad/` para que `npm run test:seguridad` lo incluya (CA-9).
