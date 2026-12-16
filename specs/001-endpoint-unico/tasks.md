# Tareas 001 — Endpoint único (TDD)

- [x] T001 Andamiaje: dependencias, `vitest.config.mts`, `codegen.ts`, `schema.graphql`, tipos generados, esqueleto de módulos (commit `chore`)
- [x] T002 **Rojo** `formatear-error.test.ts` (CA-4…CA-8)
- [x] T003 **Rojo** `autorizacion.test.ts` (CA-10)
- [x] T004 **Rojo** `graphql-http.test.ts` (CA-1…CA-3, CA-9) + controles GQL-01, GQL-03 y GQL-07 en `check-security.ts`
- [x] T005 **Verde** `seguridad.ts` → `formatearError`
- [x] T006 **Verde** `autorizacion.ts`
- [x] T007 **Verde** `contexto.ts` y `servidor.ts` (csrfPrevention, sin stacktrace, no-store, validationRules)
- [x] T008 **Verde** montar `/graphql` en `app.ts`
- [x] T009 Refactor y `npm run typecheck && npm test && npm run check:security`

# Tareas 002 — Sesión (TDD)

- [ ] T001 **Rojo** `validacion-sesion.test.ts`, `resolvers/sesion.test.ts`, `integration/sesion-http.test.ts`
- [ ] T002 **Rojo** migrar `tests/helpers.ts` y los tests heredados (`auth`, `sesiones-regresion`, `seguridad`, `seguridad-login`, `csrf-regresion`, `permisos-regresion`, `subidas-regresion`) a `/graphql`
- [ ] T003 **Rojo** mover AUTH-11 y AUTH-12 de `check-security.ts` a los archivos de GraphQL
- [ ] T004 **Verde** `validacion-sesion.ts`
- [ ] T005 **Verde** `Query.yo`, `Mutation.login/logout`, `Usuario` y `contexto.sesion`
- [ ] T006 **Verde** `graphql.js`, `admin.js`, `admin.html`
- [ ] T007 **Verde** quitar `/api/auth` (`app.ts`, borrar `auth.routes.ts`)
- [ ] T008 Con Postgres: `npm run test:todo` y `npm run check:security`
