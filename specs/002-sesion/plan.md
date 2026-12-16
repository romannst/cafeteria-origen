# Plan 002 — Sesión

## Decisiones
1. **Se reutiliza `middleware/sesion.ts`** (almacén en memoria, cookie, expiración por inactividad y absoluta). Sólo cambia quién lo llama: `contexto.ts` (`sesion.iniciar/cerrar`).
2. **`login` es un resolver delgado**: Zod → `usuarios.autenticar` → `ctx.sesion.iniciar`. Sin SQL ni bcrypt en el resolver.
3. **Un mismo mensaje** (`CREDENCIALES_INVALIDAS`) para todo fallo de credenciales (falla 17 del TP4).
4. **`Usuario` con mapper** (`UsuarioSesion`): el resolver de tipo traduce `id` numérico → `ID` y `rol` minúscula → enum.
5. **`graphql.js` mínimo** con la firma `consultar(operacion, variables) → Promise<data>` acordada con el Integrante 2; si él ya la publicó, se usa la suya.
6. `/api/csrf-token` y el middleware CSRF **siguen** hasta que se migre el resto de REST (Integrantes 2 a 5).

## Archivos
`src/graphql/{contexto,validacion-sesion}.ts`, `src/graphql/resolvers/{Query,Mutation,Usuario}.ts`, `src/public/js/{graphql,admin}.js`, `src/public/admin.html`, `src/app.ts`, `tests/helpers.ts` y los tests heredados.
