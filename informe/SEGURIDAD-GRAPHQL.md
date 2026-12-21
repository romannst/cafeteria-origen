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
- `GQL-08` sólo mira el texto del archivo. Los comentarios no lo engañan: `check-security.ts` los oculta (`enmascararComentarios`) antes de buscar, así que un `// allowBatchedHttpRequests: false` no cuenta. El punto ciego son los literales fuera de comentarios: el texto dentro de un string (`'allowBatchedHttpRequests: false'`) o la opción escrita en otro objeto de configuración que no se pasa a `new ApolloServer(...)`, mientras el real dice `true`. En esos casos `GQL-08` da ✔ igual; por eso la conducta la verifican los tests HTTP y no el control.
- Una lista de más de 1 MB no llega a Apollo: `express.json({ limit: '1mb' })` de `src/app.ts` la corta antes con HTTP 413, sin el mensaje de esta falla. Tampoco ejecuta nada. El ataque de la consigna (500 `login`, unos 98 KB) queda muy por debajo y sí recibe el rechazo de arriba.
- El rechazo ocurre antes de leer las operaciones, así que no protege contra un único POST con una operación cara (eso lo cubren las fallas 26, 27 y 28).

**Reflexión para un proyecto real.** El valor por defecto de una biblioteca no es una decisión de seguridad hasta que alguien lo escribe y lo controla. En un proyecto real dejaría explícitas en la configuración todas las opciones con impacto en seguridad, aunque coincidan con el valor por defecto, y sumaría un test de conducta, no sólo uno que mire el texto, para que una actualización de la dependencia no las cambie sin que nadie lo note.

## Semántica HTTP común a las tres
Los rechazos de validación y límites devuelven **HTTP 400** y los errores de resolvers devuelven **HTTP 200**. Está documentado para que el front y los tests no asuman un solo patrón.

---

# Administración (Nicolás Castellini)

Spec `specs/040-administracion`. Cubre las cinco operaciones del panel (`usuarios`, `cambiarRol`, `resumenVentas`, `reportePorOrigen`, `probarConexion`) y la eliminación de las rutas REST que reemplazan.

## Permisos por rol en cada resolver

**Qué es.** El panel es solo para administradores, pero ocultarlo en el front no protege nada: cualquiera puede mandar la operación a `/graphql` a mano.

**Qué hicimos.** Cada uno de los cinco resolvers empieza con `exigirRol(ctx, 'admin')`, antes de validar la entrada y antes de llamar al servicio. Sin sesión, la respuesta es `UNAUTHENTICATED`; con otro rol, `FORBIDDEN`. Como el rol se controla primero, un mozo que manda un id inexistente o una fecha inválida recibe `FORBIDDEN` y no `NOT_FOUND` ni `BAD_USER_INPUT`, así que no puede usar los errores para averiguar qué existe.

**Cómo lo probamos.** `tests/seguridad/administracion-permisos.test.ts` recorre las cinco operaciones: anónimo → `UNAUTHENTICATED` (CA-23); cliente, mozo y barista → `FORBIDDEN` sin `data` y sin llamar a ningún servicio (CA-24); mozo con entradas inválidas → `FORBIDDEN` (CA-25).

## Cambio de rol: el propio no, y la sesión vieja se cierra

**Qué hicimos.**
- `cambiarRol` rechaza con `FORBIDDEN` el cambio del propio rol. Así un admin no se puede quitar el permiso por error ni dejar el sistema sin administradores.
- Al cambiar el rol de otro usuario, se cierran todas sus sesiones (`destruirSesionesDeUsuario`). La próxima operación de ese usuario ya usa el rol nuevo; no queda una sesión abierta con el rol anterior.
- `usuarioId` se valida con Zod (entero positivo, sin ceros a la izquierda, hasta el máximo de un `INTEGER` de PostgreSQL) antes de llegar a la base.
- El tipo `Usuario` no tiene campo de contraseña: pedir `password` es un error de validación del esquema, y la respuesta nunca contiene un hash.

**Cómo lo probamos.** `tests/resolvers/administracion.test.ts`: CA-5 (rol propio), CA-4 (cierre de sesiones), CA-7 (ids `abc`, `0`, `-1`, `1.5`, `2147483648` → `BAD_USER_INPUT`), CA-2 (sin `password` ni `$2a$`). Con la base real, `tests/seguridad.test.ts` ('un usuario NO puede cambiar su propio rol a admin') y `tests/permisos-regresion.test.ts` ('el admin no recibe hashes, valida los cambios y no cambia su propio rol', que verifica además que la sesión vieja del usuario modificado responde 401).

## `probarConexion`: sin shell y con lista blanca

**Qué es.** La versión original armaba un comando de texto con el host del usuario y lo ejecutaba con una shell. Con `db; ls` se ejecutaba un segundo comando (falla 20, CMD-01/02/03).

**Qué hicimos.** Dos capas:
1. **Lista blanca exacta**: solo `127.0.0.1`, `localhost` y `db`, comparados tal cual (sin `trim` ni mayúsculas). Cualquier otro valor es `BAD_USER_INPUT` con un mensaje que no repite lo que se mandó, y el servicio ni se llama.
2. **Sin shell**: `spawn('ping', ['-c', '1', host], { shell: false, stdio: 'ignore' })` en `src/services/conexion.service.ts`. El comando es siempre el mismo y el host va como argumento separado, así que aunque se colara un `;` no habría shell que lo interpretara. El servicio vuelve a comprobar la lista blanca por si alguien lo llama sin pasar por el resolver.

**Cambio intencional.** La operación devuelve solo `true` o `false`. La salida de `ping` ya no se muestra (`stdio: 'ignore'`): no se lee, así que tampoco se puede filtrar información por ahí.

**Cómo lo probamos.** `tests/unit/servicios/conexion.test.ts` (CA-22: siempre el mismo comando, `shell: false`, `stdio: 'ignore'`; CA-21: host fuera de la lista → `false` sin llamar a `spawn`; CA-20: error, código distinto de 0 o tiempo límite → `false`), `tests/resolvers/administracion.test.ts` (CA-21: `db; ls` → `BAD_USER_INPUT` sin repetir el valor) y, con la base, `tests/seguridad.test.ts` ('probarConexion NO ejecuta el comando inyectado (CA-21, CA-22)' y 'probarConexion NO ejecuta un segundo comando encadenado (CA-21, CA-22)'). En `check:security`, CMD-02 y CMD-03 revisan la mutación.

## Reporte por origen: SQL parametrizado (SQLI-01, fase 8)

**Qué es.** El reporte de ventas por origen era el ejemplo de UNION del práctico (falla 4): concatenaba el origen en el SQL.

**Qué hicimos.** `reportePorOrigen` solo recibe fechas (`desde`, `hasta`), validadas con Zod en el resolver (formato `AAAA-MM-DD`, fecha real, `desde` ≤ `hasta`). En el SQL viajan como parámetros `$1` y `$2`, y la lista de orígenes como `$3`.

El `${ZONA_CAFETERIA}` (la zona horaria de la cafetería) lo introdujimos nosotros en la fase 6, al parametrizar el reporte (commit `3fb4821`, verde de ventas por origen). No lo vimos en ese momento porque al cerrar esa fase no corrimos `check:security`. Apareció recién en la fase 8, unas horas después, cuando `check:security` marcó **SQLI-01** en este reporte. Era una **constante del código y no un valor del usuario**, así que no había inyección explotable, pero el control estático no puede distinguirlo y la regla es que ningún SQL tenga `${...}`. Se corrigió escribiendo la zona como literal en el texto SQL (commit `881ffd1`), y SQLI-01 volvió a ✔.

**Cómo lo probamos.** `tests/unit/graphql/validacion-admin.test.ts` (CA-13: fecha inválida → `BAD_USER_INPUT` sin repetir el valor; CA-14: `desde` posterior a `hasta`) y `tests/seguridad.test.ts` ('el reporte por origen NO filtra otras tablas con UNION': el UNION mandado como `desde` es `BAD_USER_INPUT` y la respuesta no contiene ningún hash de la tabla `usuarios`). `check:security` termina con 44/44 controles críticos.

## Menos superficie: rutas REST quitadas (opción B)

**Qué hicimos.** La consigna deja como REST solo imágenes y `/api/salud`. Cuando el panel pasó a GraphQL, se borraron `GET /api/admin/usuarios`, `PUT /api/admin/usuarios/:id`, `POST /api/admin/probar-conexion` y las cinco rutas de `/api/reportes/*`, junto con `ventasPorVariedad` y `src/validacion-usuario.ts`.

`PUT /api/admin/usuarios/:id` aceptaba un objeto de cambios y permitía que un admin fijara la **contraseña o el nombre de usuario de otra cuenta**. El equipo decidió quitar esa capacidad sin reemplazo (research R8, opción B): el panel solo mandaba el rol y el esquema de referencia solo tiene `cambiarRol`. Con eso desaparecen dos riesgos:
- **Asignación masiva**: no queda ninguna operación que reciba un objeto de cambios arbitrario. Los argumentos de `cambiarRol(usuarioId, rol)` son fijos y `rol` es un enum.
- **Toma de cuentas por un admin**: nadie puede fijar la contraseña de otro. Cada usuario cambia la suya con `POST /api/admin/cambiar-contrasena`, que exige la actual y cierra sus otras sesiones.

**Cómo lo probamos.** `tests/permisos-regresion.test.ts` ('las rutas REST de administración ya no existen (404)') entra como admin, con token CSRF, y comprueba 404 en las siete rutas de usuarios y reportes; `tests/seguridad.test.ts` ('la ruta REST POST /api/admin/probar-conexion ya no existe (404)') hace lo mismo con `POST /api/admin/probar-conexion`.

**Spec 042.** También se quitó `POST /api/admin/subir-archivo`: la subida de imágenes pasó a `POST /api/admin/imagenes` (ver la sección siguiente). `tests/integration/imagenes-ruta-vieja.test.ts` entra como admin con token CSRF y comprueba que la ruta vieja responde 404 "Ruta no encontrada." sin guardar ningún archivo (CA-19), y que un cuerpo de más de 1 MB enviado ahí responde 413, porque el límite de 3 MB quedó solo en la ruta nueva (CA-20). Con la base real, `tests/subidas-regresion.test.ts` ('CA-19: con sesión admin, POST /api/admin/subir-archivo responde 404') hace la misma comprobación.

**Tests heredados.** Los casos del TP4 que usaban esas rutas se pasaron a GraphQL uno por uno, y los que probaban la capacidad quitada se eliminaron con su justificación. Las dos tablas (migrados y eliminados) están en [`evidencia/administracion/migracion-rest.md`](../evidencia/administracion/migracion-rest.md).

**Costo y límites.**
- Un admin ya no puede resetear la contraseña de alguien que la olvidó. Hoy eso requiere acceso a la base, y sería una funcionalidad nueva con su propia spec (por ejemplo, un reseteo que obligue a cambiarla en el próximo login).
- El cierre de sesiones al cambiar de rol se hace sobre las sesiones en memoria del proceso. Con más de una instancia habría que guardar las sesiones en un almacenamiento compartido.
- `probarConexion` sigue lanzando un proceso por pedido. Lo acota el tiempo límite y que solo puede usarla un admin, pero no tiene un límite propio de frecuencia.

## Subida de imágenes: `/api/admin/imagenes` (spec 042)

**Qué es.** La subida de imágenes es una de las dos rutas REST que deja la consigna. En la 042 cambió de ruta y el panel dejó de subir por su propio `fetch`.

**Qué hicimos.**
- **Ruta nueva**: `POST /api/admin/imagenes` en lugar de `POST /api/admin/subir-archivo`, con el mismo handler. Sigue aceptando solo PNG válidos de hasta 2 MB, guarda con un nombre UUID generado en el servidor y nunca usa el nombre recibido como ruta. El límite de 3 MB del cuerpo JSON se aplica solo a esta ruta; el resto de `/api` queda en 1 MB.
- **`subirImagen` en `graphql.js`**: el panel sube con `window.subirImagen(nombre, contenidoBase64)`, así `graphql.js` sigue siendo el único archivo del front que hace la petición. La función no toca el DOM y rechaza con el mismo `ErrorGraphQL` que `consultar`. `admin.js` muestra el resultado y los errores con `textContent` (contrato en `specs/042-imagenes/contracts/cliente-subida.md`).
- **CSRF**: `subirImagen` pide `GET /api/csrf-token` y manda el token en `X-CSRF-Token`. La ruta pasa por `protegerCsrf`, que también rechaza un `Origin` de otro sitio, y por `requiereRol` de admin. La sesión y el rol se controlan antes que el archivo, así que un pedido sin permiso nunca recibe un 400 que revele algo de la validación.

**Cómo lo probamos.** `tests/seguridad/imagenes-permisos.test.ts`: sin sesión → 401 (CA-13); cliente, mozo y barista → 403 (CA-14); admin sin token o con token falso → 403 "Token CSRF inválido o ausente." (CA-15); token pedido antes del login → 403 (CA-16); `Origin` de otro sitio → 403 "Origen de petición no permitido." (CA-17); con un archivo inválido siguen siendo 401/403 y nunca 400 (CA-18), y en ningún caso queda un archivo nuevo. Del lado del front, `tests/unit/front/graphql-subida.test.ts` prueba `subirImagen` sin `document` (token, `X-CSRF-Token`, cuerpo y errores), y `tests/unit/front/admin-subida.test.ts` ejecuta el panel con un DOM falso y comprueba que un mensaje con HTML se muestra como texto (CA-21 a CA-24).

---

# Sugerencias del esquema (Román Strizzi)

Spec `specs/013-falla-31-sugerencias`.

## Falla 31 · Mensajes de error que filtran el esquema

**Qué es.** Cuando una consulta nombra algo que no existe, `graphql-js` responde con sugerencias del tipo "Did you mean …?". Aunque la introspección esté apagada (falla 25), un atacante puede reconstruir el esquema probando nombres parecidos: con `cambiarRo` el servidor le contesta que la operación se llama `cambiarRol`. Además, los mensajes de tipo repiten lo que mandó el cliente (`3.5`, `<script>…`), y eso contradecía los criterios de las specs 010 y 011 que dicen que un error no repite la entrada. Esto último lo encontró la revisión de la PR #12.

**Cómo se observó.** En localhost, con `NODE_ENV=production`, antes de la corrección:
```
{ productoss { id } }
HTTP 400 "Cannot query field \"productoss\" on type \"Query\". Did you mean \"productos\" or \"producto\"?"

mutation { cambiarRo(usuarioId: 1, rol: ADMIN) { id } }
HTTP 400 "Cannot query field \"cambiarRo\" on type \"Mutation\". Did you mean \"cambiarRol\"?"

productos(filtro: $f) con { "precioMax": "<script>x</script>" }
HTTP 200 "Variable \"$f\" got invalid value \"<script>x</script>\" at \"f.precioMax\"; Int cannot represent non-integer value: \"<script>x</script>\""
```
La falla estaba en producción: el `produccion: true` de la falla 25 no la cubría.

**Qué hicimos.** Dos capas, activas en todo modo salvo `development` (ante la duda, no se revela nada):
1. La opción `hideSchemaDetailsFromClientErrors` de Apollo, que quita las sugerencias de los errores de validación.
2. `mensajeSeguro` (`src/graphql/sugerencias.ts`), que corre después de `formatearError` y reemplaza todo mensaje que arma `graphql-js` al leer, validar o convertir variables por uno fijo en castellano: "La consulta no es válida." o "Algún dato enviado no tiene el formato esperado.". Conserva el código `BAD_USER_INPUT` y la ubicación. Los mensajes propios no se tocan: los de los resolvers y Zod, los de los límites de profundidad y alias, el de la introspección y el aviso de CSRF de Apollo.

La opción `mostrarDetalles` de `crearServidorApollo` no se deriva de `produccion`, porque su valor seguro tiene que ser el de por defecto: `produccion` vale `false` salvo con `NODE_ENV=production`, y acá hay que ocultar salvo con `NODE_ENV=development`.

**Evidencia (después de la corrección, mismas consultas).**
```
productoss            HTTP 400 {"message":"La consulta no es válida.","extensions":{"code":"BAD_USER_INPUT"}}
cambiarRo             HTTP 400 {"message":"La consulta no es válida.","extensions":{"code":"BAD_USER_INPUT"}}
precioMax <script>    HTTP 200 {"message":"Algún dato enviado no tiene el formato esperado.","extensions":{"code":"BAD_USER_INPUT"}}
texto de 101 (propio) HTTP 200 {"message":"El texto de búsqueda puede tener hasta 100 caracteres.","extensions":{"code":"BAD_USER_INPUT"}}
```

**Cómo lo probamos.** `tests/seguridad/falla-31-sugerencias.test.ts` (corre en `npm run test:seguridad`): los cinco nombres mal escritos no revelan el nombre real, ni literales ni en variables; los valores de tipo equivocado no vuelven en el mensaje; los mensajes propios se conservan; el modo por defecto oculta. El control es CA-7: en desarrollo, la misma consulta sí sugiere `productos`, así los demás tests no pasan por casualidad. Sacando la corrección, fallan 14 de los 19 tests. `tests/unit/sugerencias.test.ts` prueba las dos funciones puras.

**Costo y límites.**
- El cliente legítimo sabe que se equivocó, pero ya no sabe en qué campo. En desarrollo ve el mensaje completo, y el front manda operaciones constantes que no deberían fallar así.
- Hoy `docker-compose.yml` arranca con `NODE_ENV=development`, así que la entrega levantada con Compose muestra las sugerencias, igual que la introspección de la falla 25. Pasar Compose a `production` lo decide el grupo.
- Distinguir un mensaje propio de uno de `graphql-js` depende de cómo Apollo envuelve los errores (código, `path`, error original). Si una versión nueva cambia eso, los tests lo muestran: buscan los nombres reales y los valores enviados, no una frase.

**Reflexión para un proyecto real.** Apagar sugerencias es oscuridad, no control de acceso: quien adivine `cambiarRol` igual tiene que pasar por la sesión y el rol de cada resolver, que es la defensa real. En un proyecto con clientes propios conviene ir más lejos y aceptar solo operaciones conocidas (*persisted queries* o una lista de operaciones permitidas). Así el servidor no ejecuta documentos arbitrarios, y esta falla deja de importar porque nadie puede tantear nombres.
