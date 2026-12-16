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
