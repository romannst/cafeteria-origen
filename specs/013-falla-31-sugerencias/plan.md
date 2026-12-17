# Implementation Plan: Falla 31, mensajes que filtran el esquema

**Branch**: `fix/strizzi-falla-31` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/013-falla-31-sugerencias/spec.md`

## Summary

Fuera de desarrollo, los errores de GraphQL dejan de traer "Did you mean …?". Se usa la
opción `hideSchemaDetailsFromClientErrors` de Apollo y, además, un filtro en `formatError`
que cubre la coerción de variables (research R2). El modo se decide con una función pura,
segura por defecto (R3). Se entrega con la batería de tests de seguridad y la reflexión en
`informe/SEGURIDAD-GRAPHQL.md`.

## Technical Context

**Language/Version**: TypeScript 5 (`strict`), Node 22

**Primary Dependencies**: `@apollo/server` 4.13 (trae la opción, que existe desde 4.12),
`graphql` 16

**Storage**: N/A

**Testing**: Vitest (unitarios de las dos funciones; servidor con `executeOperation` con
`mostrarSugerencias: false` y `true`), Supertest para una prueba por HTTP

**Target Platform**: servidor Linux (Docker Compose). Ojo: `docker-compose.yml` arranca con
`NODE_ENV=development`, así que ahí las sugerencias se ven; la evidencia del "después" se toma
con `NODE_ENV=production` (quickstart)

**Project Type**: web-service

**Performance Goals**: N/A (un `replace` sobre el mensaje, solo cuando hay error)

**Constraints**: no cambiar el resto del formato de error de Persona 1; aplicar a todas las
operaciones (FR-005)

**Scale/Scope**: 2 funciones, 2 líneas de integración, 1 sección de documento

**Depende de**: Persona 1 (`crearServidorApollo`, `formatearError`, falla 25; integrados en la
PR #11) y spec 010 (las
operaciones `productos` y el enum `TipoProducto`, que usan los CA). `cambiarRol` (CA-2) es de
otro integrante: si todavía no está en el esquema, el test agrega un tipo mínimo de prueba con
ese nombre.

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumple | Cómo |
|---|---|---|
| I. Tipado estricto | ✅ | `quitarSugerencias(e: GraphQLFormattedError): GraphQLFormattedError` |
| II. Spec → test rojo → verde | ✅ | 9 CA; CA-1..7 y CA-9 con test `CA-n:`. CA-8 se verifica en la revisión del PR |
| III. Otra puerta al mismo dominio | ✅ | No toca el dominio |
| IV. Seguridad sin regresiones | ✅ | Corrige la falla 31 y suma su test a `test:seguridad` (CA-9) |
| V. Errores con extensions.code | ✅ | Se conserva el `code` (`formatearError` ya lo deja en `BAD_USER_INPUT`); solo cambia el texto |

Re-check después del diseño: sin violaciones. No hace falta Complexity Tracking.

## Diseño

### `src/graphql/sugerencias.ts` (nuevo, Persona 2)

```ts
export function ocultarSugerencias(entorno: string | undefined): boolean {
  return entorno !== 'development';
}

const SUGERENCIA = /\s*Did you mean[\s\S]*$/;

export function quitarSugerencias(e: GraphQLFormattedError): GraphQLFormattedError {
  return SUGERENCIA.test(e.message) ? { ...e, message: e.message.replace(SUGERENCIA, '') } : e;
}
```

### Integración en `src/graphql/servidor.ts` (archivo de Persona 1)

`crearServidorApollo` ya recibe `OpcionesServidor` con `produccion?: boolean`, que decide la
falla 25. Se suma una opción propia, independiente de esa:

```ts
export interface OpcionesServidor {
  produccion?: boolean;
  /** Por defecto: solo con NODE_ENV === 'development'. Los tests lo fuerzan. */
  mostrarSugerencias?: boolean;
  reglas?: ValidationRule[];
}

const mostrar = opciones.mostrarSugerencias ?? !ocultarSugerencias(process.env.NODE_ENV);
new ApolloServer<Contexto>({
  ...,
  hideSchemaDetailsFromClientErrors: !mostrar,
  formatError: (formateado, error) =>
    formatearError(mostrar ? formateado : quitarSugerencias(formateado), error),
});
```

No se reutiliza `produccion` porque su valor por defecto es el opuesto: `produccion` es
`false` salvo con `NODE_ENV=production`, y la falla 31 tiene que estar corregida salvo con
`NODE_ENV=development` (FR-004).

### Tests

| Test | Modo | Consulta | Aserción |
|---|---|---|---|
| CA-1 | ocultar | `{ productoss { id } }` | hay `errors`; ningún `message` contiene `productos"` ni `Did you mean` |
| CA-2 | ocultar | `mutation { cambiarRo }` | ningún `message` contiene `cambiarRol` |
| CA-3 | ocultar | `{ productos { precioo } }` | ningún `message` contiene `"precio"` |
| CA-4 | ocultar | `tipo: EXPRESSO` literal **y** como variable | ningún `message` contiene `EXPRESO"` |
| CA-5 | ocultar | `productos(filtro: { precioMaximo: 1 })` | ningún `message` contiene `precioMax"` |
| CA-6 | ocultar | las anteriores | `errors[0].message` contiene el nombre mal escrito; `extensions.code` es `BAD_USER_INPUT`; el HTTP es el de Apollo (400 en validación, 200 en coerción de variables) |
| CA-7 | mostrar | `{ productoss { id } }` | el `message` contiene `Did you mean "productos"` |
| Edge | ocultar | dos errores en la misma consulta | ninguno sugiere |
| Edge | — | `ocultarSugerencias(undefined/'test'/'staging')` | `true` |
| CA-9 | — | `test:seguridad` | incluye `tests/seguridad/falla-31-sugerencias.test.ts` |

CA-7 es el control del test: prueba que la consulta *sí* produciría la sugerencia, así los CA
de producción no pasan por casualidad.

### Riesgos

| Riesgo | Mitigación |
|---|---|
| La versión de Apollo no trae la opción | El filtro de `formatError` alcanza solo; los tests no dependen de la opción |
| Un cambio de texto en `graphql-js` ("Did you mean" con otra forma) | Las aserciones buscan los **nombres reales**, no la frase, así que el test falla si se filtra algo |
| Otro integrante reemplaza `formatError` y pierde el paso | CA-9: el test está en la batería de seguridad (`npm run test:seguridad`), que se corre antes de cada PR |
| Sin la falla 25 corregida, la introspección revela todo igual | Fuera de alcance (Persona 1); se menciona en la reflexión |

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
└── servidor.ts                   # opción mostrarSugerencias (archivo de Persona 1)

tests/
├── unit/sugerencias.test.ts      # ocultarSugerencias, quitarSugerencias
└── seguridad/falla-31-sugerencias.test.ts  # CA-1..7 + edge cases

informe/SEGURIDAD-GRAPHQL.md       # sección "Falla 31" (CA-8)
```

**Structure Decision**: el código propio va en un archivo plano nuevo (`AGENTS.md`) para no
chocar con Persona 1; en `servidor.ts` solo se suma la opción.
El test vive en `tests/seguridad/` para que `npm run test:seguridad` lo incluya (CA-9).
