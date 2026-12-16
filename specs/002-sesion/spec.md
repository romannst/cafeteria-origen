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
