# SEGURIDAD-GRAPHQL.md — Fallas 25, 26 y 27 (Julián Peralta)

## Falla 25 · Introspección y explorador abiertos en producción

**Qué es.** GraphQL permite preguntarle al servidor por su propio esquema (`__schema`, `__type`). En producción eso entrega el mapa completo de la API, incluidas las operaciones administrativas (`cambiarRol`, `probarConexion`, `reportePorOrigen`). El explorador web (landing page de Apollo) lo vuelve cómodo para cualquiera.

**Cómo se explota.**
```bash
curl -s localhost:3000/graphql -H 'content-type: application/json' \
  -d '{"query":"{ __schema { queryType { name } } }"}'
```
Sin la defensa, responde `200` con el esquema.

**Qué hicimos.** En `src/graphql/servidor.ts`: `introspection: !produccion` y, en producción, `ApolloServerPluginLandingPageDisabled()`. El mensaje de rechazo se traduce a "La introspección del esquema no está habilitada." con código `BAD_USER_INPUT`, y no se revela nada del esquema.

**Evidencia (ejecutada sobre el código final).**
```
dev : HTTP 200 {"data":{"__schema":{"queryType":{"name":"Query"}}}}
prod: HTTP 400 {"errors":[{"message":"La introspección del esquema no está habilitada.","extensions":{"code":"BAD_USER_INPUT"}}]}
```

**Cómo lo probamos.** `tests/seguridad/falla-25-introspeccion.test.ts` (rechazo de `__schema` y `__type`, sin explorador, operaciones normales intactas, desarrollo conserva la introspección) y el control `GQL-02` de `npm run check:security`.

**Costo y límites.** Desactivar la introspección es oscuridad, no autorización: un atacante puede adivinar nombres de operaciones y, además, el mensaje de "Did you mean…" de Apollo filtra nombres (esa falla es la 31, a cargo de otro integrante). La protección real sigue siendo exigir sesión y rol en cada resolver. En desarrollo la introspección queda activa para poder trabajar con el codegen y el front.

## Falla 26 · Fuerza bruta con alias y sin límite de intentos de login

**Qué es.** GraphQL admite varias operaciones con alias dentro de una sola petición HTTP. Un atacante envía cientos de `login` con contraseñas distintas en un único request, y cualquier límite por petición HTTP queda inútil.

**Cómo se explota.**
```graphql
mutation { a0: login(usuario:"admin", contrasena:"x0") { id }  a1: login(usuario:"admin", contrasena:"x1") { id }  … }
```

**Qué hicimos.** Dos capas:
1. Regla de validación `reglaLimiteAlias` (máximo 5 alias por operación, cuenta cada fragmento una vez). Rechaza antes de ejecutar nada.
2. Limitador por intento de login, no por petición (`src/graphql/rate-limit-login.ts`): máximo 20 intentos por IP y 5 por cuenta en una ventana de 15 minutos. El intento se **reserva antes** de verificar la contraseña y se devuelve si el login es correcto.

**Evidencia.**
```
26 con 6 alias: HTTP 400 {"errors":[{"message":"La operación usa 6 alias y el máximo es 5.","extensions":{"code":"TOO_MANY_REQUESTS"}}]}
```

**Cómo lo probamos.** `limite-alias.test.ts`, `rate-limit-login.test.ts` (con reloj inyectable) y `falla-26-alias-login.test.ts`, que verifica el invariante "nunca se verifican más de 5 contraseñas por cuenta", más el control `GQL-05` y `GQL-06`.

**Costo y límites.**
- El bloqueo por cuenta permite un **DoS de cuenta**: quien conoce un usuario puede dejarlo sin acceso 15 minutos fallando a propósito.
- Los contadores viven en memoria: se pierden al reiniciar y no se comparten entre instancias. Con más de una réplica haría falta Redis o la base de datos.
- Detrás de un proxy, la IP depende de `trust proxy`; mal configurado, el límite por IP se puede esquivar o castigar a todos por igual.
- Como `login` devuelve `Usuario!` (no nulo), el primer fallo anula la operación y frena los alias siguientes. Es un efecto colateral útil, pero no se debe contar como defensa.

## Falla 27 · Consultas anidadas sin límite de profundidad

**Qué es.** Si el esquema tiene relaciones circulares (pedido → ítems → producto → …), una consulta con anidamiento enorme obliga al servidor a hacer trabajo exponencial con una petición pequeña.

**Qué hicimos.** `reglaLimiteProfundidad` en `src/graphql/seguridad.ts`: profundidad máxima 6 (`MAX_PROFUNDIDAD`), con la altura de cada fragmento memoizada para no recorrerlo varias veces y sin contar los campos de introspección (`__typename`). Se aplica como regla de validación, así que corta antes de ejecutar.

**Evidencia.**
```
27 con 7 niveles: HTTP 400 {"errors":[{"message":"La consulta tiene 7 niveles de profundidad y el máximo es 6.","extensions":{"code":"TOO_MANY_REQUESTS"}}, …]}
```

**Cómo lo probamos.** `limite-profundidad.test.ts` (casos con fragmentos, fragmentos anidados y `__typename`) y `falla-27-profundidad.test.ts`, más el control `GQL-04`.

**Costo y límites.**
- Es un límite de forma, no de costo: una consulta ancha y poco profunda puede ser igual de cara (eso lo cubre el análisis de costo, a cargo de otro integrante).
- Un valor demasiado bajo rompería consultas legítimas del front. Elegimos 6 porque el esquema de referencia más profundo (pedidos → ítems → producto → variedad) usa 4 niveles de datos.
- Cuando coinciden varias reglas en un mismo error, Apollo devuelve también los errores de validación del esquema; el cliente debe tomar `errors[0]`.

## Falla 29 · Batching sin límite (Nicolás Castellini)

**Qué es.** La consigna (tabla de la página 8) la describe así: «29 · Batching sin límite · Cómo se explota: un arreglo de 500 operaciones en un solo POST · Defensa: batching deshabilitado, o un máximo de 5 operaciones por petición». Si el servidor acepta un array JSON como cuerpo, ejecuta cada elemento como una operación aparte: 500 `login` viajan en un solo POST y cualquier límite que se cuente por petición HTTP queda inútil. Es la misma idea que la falla 26, pero con una lista de operaciones en vez de alias.

**Cómo se explota.**
```bash
curl -s -i localhost:3000/graphql -H 'Content-Type: application/json' \
  -d '[{"query":"{ __typename }"},{"query":"{ __typename }"}]'
```
En el ataque real, el array trae 500 copias de la mutación `login` con contraseñas distintas.

**Cómo se observó (antes de la corrección).** Apollo Server 4 ya trae `allowBatchedHttpRequests` en `false` por defecto, así que el array se rechazaba sin ejecutar nada, pero el código no lo declaraba y el mensaje llegaba en inglés. Lo comprobamos con arrays de 0, 1, 3 y 500 operaciones y con uno que mezcla consulta y mutación, en producción y en desarrollo, siempre con la misma respuesta:
```
HTTP 400 {"errors":[{"message":"Operation batching disabled.","extensions":{"code":"BAD_USER_INPUT"}}]}
```
La protección dependía de un valor por defecto: una actualización de la biblioteca o un `true` escrito sin querer la habrían abierto, y nada lo habría detectado.

**Qué hicimos.** De las dos defensas que admite la consigna, elegimos **batching deshabilitado** y no el máximo de 5 operaciones por petición (justificación completa en `specs/041-falla-29-batching/spec.md`, Assumptions): el front manda siempre una operación por petición, el rechazo total ya lo trae Apollo y un máximo de 5 pediría código propio y seguiría dejando empaquetar 5 `login` (25 con los alias de la falla 26) por envío.
1. `src/graphql/servidor.ts` declara `allowBatchedHttpRequests: false` aunque coincida con el valor por defecto.
2. `formatearError` (`src/graphql/seguridad.ts`) traduce el mensaje de Apollo a "No se aceptan varias operaciones en una misma petición." y conserva `BAD_USER_INPUT`, igual que hicimos con la introspección de la falla 25.

**Evidencia (ejecutada sobre el código final, array de 500 `login`).**
```
HTTP 400 {"errors":[{"message":"No se aceptan varias operaciones en una misma petición.","extensions":{"code":"BAD_USER_INPUT"}}]}
```
No se verificó ninguna contraseña y no se consumió ningún intento del límite de la falla 26.

**Cómo lo probamos.** `tests/seguridad/falla-29-batching.test.ts`:
- CA-1 a CA-4 y CA-10: rechazo de arrays de 3, 1, 0 y 500 operaciones y de uno mixto, en producción y en desarrollo, sin llamar a `autenticar`.
- CA-5 y CA-6: el login suelto sigue funcionando, y un lote rechazado no gasta intentos.
- CA-7: ejecuta `npm run check:security` y exige `✔ GQL-08`.

Además, un caso unitario en `tests/unit/graphql/formatear-error.test.ts` y el control crítico `GQL-08` de `npm run check:security`, que falla si `allowBatchedHttpRequests: false` no está escrito en `servidor.ts`.

**Costo y límites.**
- Si en algún momento un cliente legítimo necesitara batching (por ejemplo, para ahorrar viajes en una red lenta), habría que pasar a la segunda defensa de la consigna: un máximo de operaciones por petición, contado antes de ejecutar y combinado con el límite de alias, porque los dos multiplican.
- `GQL-08` sólo mira el texto del archivo: no distingue una línea de código de un comentario que diga lo mismo. Por eso el comentario de `servidor.ts` está redactado para que no coincida, y por eso la conducta la verifican los tests HTTP y no el control.
- El rechazo ocurre antes de leer las operaciones, así que no protege contra un único POST con una operación cara (eso lo cubren las fallas 26, 27 y 28).

**Reflexión para un proyecto real.** El valor por defecto de una biblioteca no es una decisión de seguridad hasta que alguien lo escribe y lo controla. En un proyecto real dejaría explícitas en la configuración todas las opciones con impacto en seguridad, aunque coincidan con el valor por defecto, y sumaría un test de conducta, no sólo uno que mire el texto, para que una actualización de la dependencia no las cambie sin que nadie lo note.

## Semántica HTTP común a las tres
Los rechazos de validación y límites devuelven **HTTP 400** y los errores de resolvers devuelven **HTTP 200**. Está documentado para que el front y los tests no asuman un solo patrón.