# Implementation Plan: Falla 29, varias operaciones en una misma petición (batching)

**Branch**: `spec/castellini-041-batching` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/041-falla-29-batching/spec.md`

## Summary

Hoy Apollo rechaza los arrays de operaciones sólo porque `allowBatchedHttpRequests` vale
`false` por defecto, y responde en inglés (ver [research.md](research.md) R1). Esta falla:

1. escribe `allowBatchedHttpRequests: false` en `crearServidorApollo` (`src/graphql/servidor.ts`);
2. traduce en `formatearError` el `Operation batching disabled.` a
   `No se aceptan varias operaciones en una misma petición.`, conservando `BAD_USER_INPUT`;
3. suma el control crítico `GQL-08` a `scripts/check-security.ts`;
4. cubre CA-1 a CA-8 con tests de Vitest sin base y documenta la falla en
   `informe/SEGURIDAD-GRAPHQL.md` (CA-9).

No cambian `schema.graphql`, los resolvers, `services/` ni el front: no hace falta `codegen`.

## Technical Context

**Language/Version**: Node 22, TypeScript estricto

**Primary Dependencies**: Express 4, Apollo Server 4.13 (`@apollo/server`), `graphql` 16

**Storage**: N/A (el rechazo ocurre antes de ejecutar; los tests mockean `usuarios.service`)

**Testing**: Vitest + Supertest (`tests/seguridad/`, `tests/unit/graphql/`)

**Target Platform**: servidor Linux en Docker

**Project Type**: web-service (API GraphQL)

**Performance Goals**: N/A (el rechazo es más barato que cualquier operación)

**Constraints**: mismo rechazo en producción, desarrollo y prueba; el mensaje no repite nada
del cliente

**Scale/Scope**: 2 líneas de configuración, 1 constante y 1 rama en `formatearError`,
1 control, 1 archivo de tests nuevo y casos en 1 existente, 1 sección del informe

**Consigna**: la cita de la falla 29 (tabla de la página 8) está en el Input de la spec. Admite
dos defensas; se elige "batching deshabilitado" y no "máximo de 5 operaciones por petición"
(spec, Assumptions; research R5).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumple | Cómo |
|---|---|---|
| I. Tipado estricto | ✔ | Sin `any`; el cuerpo de la respuesta en los tests se tipa con los helpers existentes (`codigoDe`). Sin cambios de esquema. |
| II. Spec → test rojo → código | ✔ | Commit `test(rojo)` con los tests y `GQL-08`; falla por el mensaje y el control, no por compilación. CA-5 y CA-6 nacen en verde (regresión) y se dice en el PR. Nombres de test empiezan con `CA-n:`. |
| III. GraphQL otra puerta | ✔ | No se tocan resolvers ni `services/`. |
| IV. Seguridad sin regresiones | ✔ | Agrega `GQL-08`; `test:seguridad` y `check:security` quedan en verde; CA-6 protege la falla 26. |
| V. Errores con `extensions.code` | ✔ | `BAD_USER_INPUT` con mensaje en castellano; los tests verifican el código. |
| Flujo: `spec.md` sin tecnología | ⚠ | FR-006, FR-007 y CA-7 nombran la opción, el archivo y el control. Ver Complexity Tracking. |
| Flujo: rango de numeración | ✔ | 041 está en el rango 040–049. |

Re-chequeo post-diseño: sin cambios; el diseño no agrega violaciones.

## Project Structure

### Documentation (this feature)

```text
specs/041-falla-29-batching/
├── spec.md
├── plan.md                       # este archivo
├── research.md
├── quickstart.md
├── contracts/respuesta-batching.md
├── checklists/requirements.md
└── tasks.md                      # /speckit-tasks
```

No hay `data-model.md`: la falla no agrega ni cambia datos.

### Source Code (repository root)

```text
src/graphql/
├── servidor.ts        # + allowBatchedHttpRequests: false (y falla 29 en el comentario)
└── seguridad.ts       # + MENSAJE_BATCHING y su traducción en formatearError

scripts/
└── check-security.ts  # + GQL-08; comentario de la sección: fallas 25 a 27 y 29

tests/
├── seguridad/falla-29-batching.test.ts   # nuevo: CA-1..CA-8 por HTTP
└── unit/graphql/formatear-error.test.ts  # + caso: traduce el mensaje de batching

informe/SEGURIDAD-GRAPHQL.md              # + sección "Falla 29"
```

**Structure Decision**: archivos planos existentes de `src/graphql/` (constitución, Restricciones
técnicas); sin carpetas nuevas.

## Diseño

### `servidor.ts`

```ts
allowBatchedHttpRequests: false, // falla 29: un array de operaciones se rechaza entero
```

Se escribe aunque sea el valor por defecto: es lo que mira `GQL-08`.

### `seguridad.ts`

- `export const MENSAJE_BATCHING = 'No se aceptan varias operaciones en una misma petición.';`
- En la rama `CODIGOS_DE_ENTRADA_INVALIDA`, junto al caso de introspección:
  `formateado.message === 'Operation batching disabled.'` → `MENSAJE_BATCHING`.
  Comparación exacta (research R2).

### `check-security.ts` — `GQL-08`

```ts
{
  id: 'GQL-08',
  categoria: 'GraphQL',
  titulo: 'Apollo Server rechaza varias operaciones en una misma petición (falla 29)',
  detalle: 'Escribir allowBatchedHttpRequests: false en new ApolloServer(...), aunque sea el valor por defecto.',
  tipo: 'presente',
  archivos: ['src/graphql/servidor.ts'],
  patron: /allowBatchedHttpRequests\s*:\s*false/,
  critico: true,
},
```

### Tests (`tests/seguridad/falla-29-batching.test.ts`)

- `vi.mock('../../src/services/usuarios.service')`; `autenticar` devuelve el usuario sólo
  con la contraseña correcta, como en el test de la falla 26.
- `beforeEach`: `reiniciarLimitesDeLogin()`.
- Por HTTP con `crearAppDePrueba({ produccion })` y `.send([...])`:
  - CA-1: 3 login → 400, un error, `BAD_USER_INPUT`, `MENSAJE_BATCHING`, sin `data`,
    `autenticar` no llamado.
  - CA-2: consulta + mutación → mismo rechazo, `autenticar` no llamado.
  - CA-3: `it.each` con lista de 1 y lista vacía.
  - CA-4: `it.each([true, false])` sobre `produccion`.
  - CA-10: arreglo de 500 login (el ataque de la consigna) → mismo rechazo, `autenticar` no
    llamado. Con el `LOGIN` de `tests/helpers-graphql.ts` el cuerpo pesa 97 891 bytes (medido),
    apenas bajo el límite por defecto de 100 KB de `express.json()` que usa
    `crearAppDePrueba`: no agrandar la operación ni las variables, porque pasaría a ser un 413
    de Express y no el rechazo de Apollo (el test lo detectaría, porque exige 400 y el mensaje).
    La app real (`src/app.ts`) acepta hasta 1 MB, así que el ataque de la consigna llega a
    Apollo y recibe este rechazo.
  - CA-5: login suelto con la contraseña correcta → `data.login.usuario === 'admin'`.
  - CA-6: lote de 5 login malos; después login suelto correcto entra y `autenticar` se llamó
    1 vez.
  - CA-7: `execFileSync('node', ['--import', 'tsx', 'scripts/check-security.ts'])` (sin
    lanzar si el código de salida es 1) y `expect(salida).toMatch(/✔ GQL-08/)` (research R3).
  - CA-8: lo cumple el archivo mismo, que corre en `npm run test:seguridad`; los asserts de
    CA-1 a CA-4 fallan si se reactiva el batching o se pierde el mensaje.
- Unitario en `formatear-error.test.ts`: un error con código `BAD_REQUEST` y mensaje
  `Operation batching disabled.` sale como `BAD_USER_INPUT` + `MENSAJE_BATCHING`; otro
  `BAD_REQUEST` conserva su mensaje.

### Riesgos

- La spec 013 toca la misma rama de `formatearError` (research R4): resolver el conflicto
  conservando ambos mensajes.
- `GQL-08` sólo mira el texto: no detecta un `allowBatchedHttpRequests: false` dentro de un
  comentario. Lo cubren los tests HTTP, que miran la conducta.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| `spec.md` nombra `allowBatchedHttpRequests`, `servidor.ts`, `check-security.ts` y `GQL-08` (FR-006, FR-007, CA-7) | El responsable pidió dejarlo en la spec: lo exigido es que esa línea esté escrita y controlada. Precedente: spec 003 con `GQL-02`. | Llevarlo sólo al plan dejaría el CA-7 sin decir qué controla, y el revisor no podría verificarlo desde la spec. |
