# AGENTS.md — Cafetería Origen (TP final GraphQL)

Guía para quien programe en este repositorio, sea persona o asistente. Es corta a propósito: leela antes de tocar código.

## Stack
Node 22 · TypeScript estricto · Express 4 · **Apollo Server 4** (`@apollo/server`) · `graphql` 16 · Zod · PostgreSQL (`pg`) · **Vitest** + Supertest (tests nuevos) · `node:test` (tests heredados con base de datos).

## Comandos
| Comando | Qué hace |
|---|---|
| `npm run codegen` | regenera `src/graphql/generated/tipos.ts` desde `schema.graphql` (se versiona) |
| `npm run typecheck` | `tsc --noEmit` |
| `npm test` | unitarios + resolvers + integración (Vitest, **sin base de datos**) |
| `npm run test:seguridad` | batería de seguridad (Vitest + heredada con base) |
| `npm run test:legacy` | tests heredados que necesitan PostgreSQL |
| `npm run test:todo` | todo lo anterior |
| `npm run check:security` | checklist de controles (debe quedar sin ✘ críticos) |

## Estructura
`src/graphql/` → `schema.graphql` (única fuente de verdad), `generated/`, `contexto.ts`, `loaders.ts`, `errores.ts`, `autorizacion.ts`, `seguridad.ts`, `servidor.ts`, `resolvers/` (**un archivo por tipo**, `index.ts` los junta).
`src/services/` lógica de negocio y SQL · `tests/unit|resolvers|integration|seguridad/` Vitest · `specs/NNN-nombre/` spec, plan y tareas.

## Reglas
1. **TDD, siempre en este orden:** `spec` → test que falla (commit `test:`, en rojo) → código mínimo (commit `feat:`, en verde) → refactor. Nunca código de comportamiento sin un test rojo antes. Mensajes: `spec: <funcionalidad>`, `test: <funcionalidad> (rojo)`, `feat: <funcionalidad> (verde)`, `refactor: <funcionalidad>`, `docs:` y `chore:`. Son los prefijos que usa la consigna y los que tiene el historial.
2. **El esquema manda.** Se cambia `schema.graphql`, se corre `npm run codegen` y recién ahí se escriben resolvers. Sin `any`: los resolvers se tipan con los tipos generados.
3. **Resolvers delgados:** validan la entrada (Zod), controlan el rol (`exigirRol`/`exigirSesion`) y llaman a `services/`. Nada de SQL ni bcrypt en un resolver.
4. **Contexto:** `ctx.usuario` (o `null`), `ctx.ip`, `ctx.loaders`, `ctx.sesion`. Los resolvers no tocan `req` ni `res`.
5. **Errores:** siempre `errorGraphQL(codigo, mensaje)` con uno de `BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`; mensaje en castellano. Un error inesperado se deja propagar: `formatearError` lo vuelve genérico.
6. **Seguridad:** el rol se controla en cada resolver (no sólo en el front); las consultas a la base van parametrizadas; el front usa `textContent` y manda los valores del usuario sólo en `variables`; nunca se loguean contraseñas, hashes ni cookies.
7. **Los tests no dependen de la base:** el servicio se reemplaza con `vi.mock('../../src/services/…')`. Los que necesitan PostgreSQL viven en `tests/*.test.ts` (heredados).
8. Antes de abrir un PR: `npm run typecheck && npm test && npm run test:seguridad && npm run check:security`.
9. Los archivos de `generated/` no se editan a mano.
