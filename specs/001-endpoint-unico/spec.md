# Especificación 001 — Endpoint único `POST /graphql` (F1)

**Responsable:** Julián Peralta · **Estado:** aprobada · **Tests:** `tests/unit/graphql/formatear-error.test.ts`, `tests/unit/graphql/autorizacion.test.ts`, `tests/integration/graphql-http.test.ts`

## Historia
Como cliente de la API quiero hablar con **un único endpoint** (`POST /graphql`) que responda con un formato de error uniforme, para que ninguna pantalla dependa de rutas REST y ningún error filtre detalles internos.

## Requisitos funcionales
- **RF-1** El servidor expone `/graphql` con Apollo Server 4 montado sobre el Express existente.
- **RF-2** Las mutaciones **nunca** se aceptan por `GET`.
- **RF-3** Apollo rechaza las peticiones que un sitio ajeno podría disparar desde un formulario (`csrfPrevention`).
- **RF-4** Todo error esperado lleva `extensions.code` ∈ {`BAD_USER_INPUT`, `NOT_FOUND`, `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`} y un mensaje en castellano.
- **RF-5** Un error inesperado se informa como `INTERNAL_SERVER_ERROR` con el mensaje genérico `Error interno del servidor.`; el stack, el SQL y el detalle van sólo al log.
- **RF-6** El contexto de cada resolver expone `usuario`, `ip`, `loaders` y `sesion` (contrato en `src/graphql/contexto.ts`). Los helpers `exigirSesion` y `exigirRol` controlan el rol dentro del resolver.
- **RF-7** Las respuestas no se guardan en cachés (`Cache-Control: no-store`).

## Criterios de aceptación
| # | Dado / cuando / entonces | Test |
|---|---|---|
| CA-1 | `POST /graphql {__typename}` → 200 `{data:{__typename:"Query"}}` y la app real tiene `/graphql` montado | graphql-http |
| CA-2 | `GET /graphql?query=mutation{logout}` → 405 y no se ejecuta; un `GET` de consulta exige `apollo-require-preflight` | graphql-http |
| CA-3 | `POST` con `text/plain`, `x-www-form-urlencoded` o `multipart` → 400 (bloqueo CSRF); con `application/json` → 200 | graphql-http |
| CA-4 | Error inesperado → `INTERNAL_SERVER_ERROR`, mensaje genérico, sin `stacktrace` ni texto interno; el detalle queda en `console.error` | formatear-error, graphql-http |
| CA-5 | Los cinco códigos esperados conservan mensaje y código | formatear-error |
| CA-6 | Un `ZodError` o una consulta inválida/mal escrita → `BAD_USER_INPUT` | formatear-error, graphql-http |
| CA-7 | El rechazo de la introspección se explica en castellano | formatear-error |
| CA-8 | El código propio de una regla de validación (p. ej. `TOO_MANY_REQUESTS`) no lo pisa Apollo | formatear-error |
| CA-9 | `Cache-Control: no-store` | graphql-http |
| CA-10 | `exigirSesion`/`exigirRol`: anónimo → `UNAUTHENTICATED`; cliente/mozo/barista sin rol → `FORBIDDEN`; con rol → devuelve el usuario | autorizacion |

## Decisiones y casos borde
- Los rechazos que Apollo hace **antes de ejecutar** (sintaxis, campo inexistente, CSRF, límites) responden **HTTP 400/405**; los errores de resolver responden **HTTP 200** con `errors`. El cliente revisa siempre `errors`.
- `app.ts` sigue exportando una `app` síncrona: Apollo arranca en segundo plano y la primera petición espera a que esté listo.
- Los mensajes de validación de graphql-js vienen en inglés; las sugerencias ("Did you mean…") las desactiva la falla 31 (Integrante 2).

# Especificación 002 — Sesión: `login`, `logout` y `yo` (F8)

**Responsable:** Julián Peralta · **Tests:** `tests/unit/graphql/validacion-sesion.test.ts`, `tests/resolvers/sesion.test.ts`, `tests/integration/sesion-http.test.ts`, más los tests heredados migrados (`auth`, `sesiones-regresion`, `seguridad-login`, `csrf-regresion`, …)

## Historia
Como persona del local quiero iniciar y cerrar sesión desde el panel con la **misma cookie de sesión de siempre** (`sid`), y que el servidor sepa quién soy en cada operación.

## Requisitos funcionales
- **RF-1** `Mutation.login(usuario, contrasena): Usuario!` verifica las credenciales con `usuarios.service` y abre la sesión.
- **RF-2** `Query.yo: Usuario` devuelve el usuario de la sesión o `null` (un visitante no es un error).
- **RF-3** `Mutation.logout: Boolean!` borra la sesión **en el servidor** y la cookie del navegador.
- **RF-4** La cookie `sid` es aleatoria (64 hex), `HttpOnly`, `SameSite=Lax`, vida máxima 8 h y `Secure` en producción. Cada login genera un id nuevo (anti fijación de sesión).
- **RF-5** Credenciales inválidas, usuario inexistente y cuenta bloqueada no se distinguen por el mensaje de login incorrecto: `Usuario o contraseña incorrectos.`
- **RF-6** La entrada se valida con Zod: vacíos, tipos que no son texto y tamaños desmedidos → `BAD_USER_INPUT` sin llegar al servicio.
- **RF-7** A la sesión sólo se guardan `id`, `username`, `rol`, `nombre`; la respuesta nunca incluye contraseña ni hash.
- **RF-8** El panel (`admin.html`) inicia sesión, cierra sesión y recupera la sesión al cargar usando `consultar()` de `graphql.js`.
- **RF-9** Se eliminan `POST /api/auth/login`, `POST /api/auth/logout` y `GET /api/auth/yo`.

## Criterios de aceptación
| # | Criterio | Test |
|---|---|---|
| CA-1 | login válido → usuario + cookie con `HttpOnly`, `SameSite=Lax`, `Max-Age=28800`; `Secure` sólo con `NODE_ENV=production` | resolvers, sesion-http |
| CA-2 | `yo` sin sesión → `null`; con sesión de cliente/mozo/barista/admin → usuario con `rol` enum; cookie inventada → `null` | resolvers, sesion-http |
| CA-3 | contraseña incorrecta y usuario inexistente → misma respuesta `UNAUTHENTICATED`; no emite cookie | resolvers, sesion-http |
| CA-4 | entradas vacías, largas o de tipo equivocado → `BAD_USER_INPUT`; `autenticar` no se llama | validacion-sesion, resolvers |
| CA-5 | `logout` → `true`, idempotente; tras él la cookie vieja ya no sirve | resolvers, sesion-http |
| CA-6 | dos logins seguidos emiten ids distintos; el cliente no elige su id | sesion-http |
| CA-7 | `Usuario` no tiene `password`; el hash no aparece en ninguna respuesta; la sesión guarda 4 campos | resolvers, sesion-http |
| CA-8 | si el servicio falla (`ECONNREFUSED db:5432`) → `INTERNAL_SERVER_ERROR` genérico | resolvers |
| CA-9 | `/api/auth/*` → 404 | sesion-http |
| CA-10 | el formulario del panel envía la operación `Login` a `/graphql` con `variables` (nunca el texto concatenado) | csrf-regresion (heredado, migrado) |

## Migración de los tests heredados
`tests/helpers.ts` ofrece `login()`, `yo()`, `logout()` que hablan con `/graphql` y traducen el código de error al estado REST de la tabla de la consigna (`UNAUTHENTICATED`→401, `TOO_MANY_REQUESTS`→429, …). Así los tests de otros integrantes siguen verificando lo mismo sin reescribirse. Los tests que ejercitaban el CSRF **del login REST** se reemplazan por los de `csrfPrevention` (spec 001).
