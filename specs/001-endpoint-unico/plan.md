# Plan 001 — Endpoint único

## Contexto técnico
Node 22, Express 4, TypeScript estricto, Apollo Server 4 (`@apollo/server`), `graphql` 16, Vitest + Supertest. Los tests no usan base de datos: el servicio de usuarios se reemplaza con `vi.mock`.

## Estructura
```
src/graphql/schema.graphql      esquema de referencia (única fuente de verdad)
src/graphql/generated/tipos.ts  generado con `npm run codegen`
src/graphql/contexto.ts         contrato del contexto
src/graphql/loaders.ts          punto de extensión de los DataLoaders (Integrante 4)
src/graphql/errores.ts          códigos y fábrica de errores
src/graphql/autorizacion.ts     exigirSesion / exigirRol
src/graphql/seguridad.ts        formatearError (+ reglas de las fallas 26 y 27)
src/graphql/servidor.ts         ApolloServer + middleware de Express
src/graphql/resolvers/          un archivo por tipo
```

## Decisiones
1. **Contexto sin `req`/`res`**: los resolvers usan `ctx.sesion.iniciar/cerrar`, así se prueban con `executeOperation` sin HTTP.
2. **formatError central**: una sola función decide qué sale al cliente; ningún resolver necesita acordarse de esconder nada.
3. **Montaje diferido**: `crearManejadorGraphQL()` devuelve un middleware que espera a `server.start()`; evita volver asíncrono a `app.ts`.
4. **Vitest con alias de `graphql`** al build CommonJS, para que Apollo y los tests compartan una sola copia (si no, `instanceof GraphQLError` falla).

## Riesgos
- Dos copias de `graphql` en `node_modules` rompen `instanceof`: se resuelve con el alias y se detecta con el test CA-8.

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