# USO-DE-IA.md — Bitácora (Julián Peralta)
## Entrada 1 · Códigos de error que Apollo pisa (relacionada con fallas 25 a 27)
- **Qué se pidió:** reglas de validación propias (alias, profundidad) que devuelvan `TOO_MANY_REQUESTS`.
- **Qué devolvió el agente:** reglas que lanzaban `GraphQLError` con `extensions.code`.
- **Qué estaba mal:** Apollo reemplaza el código de cualquier error de validación por `GRAPHQL_VALIDATION_FAILED`, así que el cliente nunca veía el código esperado.
- **Cómo se detectó:** el test de formateo de errores (`formatear-error.test.ts`) y un experimento contra Apollo real.
- **Corrección:** `formatearError` recupera el error original (`originalError`) y respeta el código propio.

## Entrada 2 · Tests de la falla 26 que suponían ejecución completa
- **Qué se pidió:** tests que demuestren que 10 logins con alias no pueden probar 10 contraseñas.
- **Qué devolvió el agente:** tests que asumían que todos los alias se ejecutaban.
- **Qué estaba mal:** `login` devuelve `Usuario!` (no nulo); el primer fallo anula la operación y frena los siguientes, entonces el test no medía lo que decía.
- **Cómo se detectó:** el test falló en verde al correrlo contra el código real.
- **Corrección:** se reescribió como invariante ("nunca se verifican más de 5 contraseñas por cuenta") sin depender del orden de ejecución.

## Entrada 3 · Dos copias de `graphql` en Vitest
- **Qué se pidió:** pruebas unitarias del formateo de errores.
- **Qué estaba mal:** `instanceof GraphQLError` daba falso porque Vitest cargaba el paquete dual (ESM y CJS).
- **Cómo se detectó:** un test de la propia regla fallaba con un error "inexplicable".
- **Corrección:** alias de `graphql` hacia `node_modules/graphql/index.js` en `vitest.config.mts`.

## Entrada 4 · Edición que rompió los finales de línea
- **Qué se pidió:** modificar `src/app.ts` para montar `/graphql`.
- **Qué devolvió el agente:** un script que reescribió todo el archivo con LF en un repo que usa CRLF, produciendo un diff gigante.
- **Cómo se detectó:** `git diff` mostró todas las líneas cambiadas.
- **Corrección:** se restauró desde git y se rehízo la edición preservando CRLF.

## Entrada 5 · Control de seguridad insertado en el lugar equivocado
- **Qué se pidió:** agregar los controles GQL-01 a GQL-07 a `scripts/check-security.ts`.
- **Qué estaba mal:** el bloque quedó en otra lista del archivo y el script lanzó `TypeError` al ejecutarse.
- **Cómo se detectó:** `npm run check:security` falló.
- **Corrección:** se movió el bloque antes del primer cierre de la lista `CONTROLES`.

## Entrada 6 · Una falla que ya existía en el material (no del agente)
- **Qué se observó:** `check:security` marca SQLI-03 y SQLI-04 como fallidos.
- **Qué se verificó:** también fallan en el proyecto original; el zip no incluye `docker-compose.yml`.
- **Decisión:** no se tocó y se informó al equipo.

## Nota metodológica (honesta)
Se exploró el comportamiento real de Apollo antes de formalizar specs y tests, y los estados rojo y verde de cada ciclo se verificaron en copias de prueba. Al commitear los ciclos en el orden spec, rojo, verde se reproduce la trazabilidad pedida.

---

# Administración (Nicolás Castellini)

## Cómo se usó el agente en la 040
- **specify, clarify, plan y tasks:** el agente redactó `spec.md`, `research.md`, `plan.md` y `tasks.md` de `specs/040-administracion` a partir de la consigna. En clarify planteó tres preguntas y las respuestas las decidió el equipo: el panel no pierde información (el usuario suma su nombre y el reporte por origen trae el detalle por producto); la prueba de conexión deja de mostrar la salida de `ping` como cambio intencional; y se mantienen las decisiones por defecto (propio rol siempre rechazado, orígenes y tipos siempre presentes con 0, empate por menor id, fechas en hora de Argentina).
- **Decisiones del equipo en plan y tasks:**
  - El orden de los códigos de error: `UNAUTHENTICATED` → `FORBIDDEN` → `BAD_USER_INPUT` → `FORBIDDEN` (propio rol) → `NOT_FOUND`.
  - Quitar las rutas REST de administración, con un inventario de los tests heredados antes de borrarlas (research R8).
  - Quitar sin reemplazo la edición de contraseña y nombre de usuario ajenos (R8, opción B).
  - El orden de los commits: rojo y verde por historia, y la parte de quitar REST al final, después del panel.
- **implement:** el agente escribió los tests en rojo, el código en verde y la documentación, tarea por tarea. Trabajamos en modo manual: cada edición y cada comando se aprobaban uno por uno; solo el comienzo de la primera sesión de implementación arrancó en modo automático y se pasó a manual enseguida. Los tests heredados con base se corrieron siempre dentro de Docker.

## Entrada 040-1 · No renumerar los CA de una spec ya escrita
- **Qué se pidió:** ordenar los criterios de aceptación de `spec.md` después de la review de Román en el PR #13.
- **Qué devolvió el agente:** un script que renumeraba todos los CA.
- **Qué estaba mal:** los tests de las ramas `feat` ya citan los CA por número en su nombre (por ejemplo `'CA-7: un usuarioId que no es entero positivo…'`). Renumerar rompía la relación entre spec y tests.
- **Cómo se detectó:** en la revisión del cambio, antes de aplicarlo.
- **Corrección:** se rechazó el script. En `fc18cd1` el bloque de CA-31 se movió de lugar conservando su número, y el criterio nuevo se agregó al final como CA-32. Desde entonces las specs se editan a mano, sin scripts.

## Entrada 040-2 · SQLI-01: una interpolación que vio `check:security` y no los tests
- **Qué se pidió:** el verde de ventas por origen (fase 6), con las fechas como parámetros del SQL.
- **Qué devolvió el agente:** un SQL con `$1`, `$2` y `$3`, pero con la zona horaria interpolada como `${ZONA_CAFETERIA}` (commit `3fb4821`).
- **Qué estaba mal:** era una constante y no una entrada del usuario, así que no había inyección explotable. Pero el control SQLI-01 exige que ningún SQL tenga `${...}`, y los tests no lo pueden detectar porque el reporte funcionaba bien.
- **Cómo se detectó:** al cerrar la fase 6 no corrimos `check:security`. Apareció recién en la fase 8, unas horas después, con SQLI-01 en ✘.
- **Corrección:** la zona se escribió como literal en el texto SQL (`881ffd1`) y SQLI-01 volvió a ✔.

## Entrada 040-3 · El contenedor corría copias viejas de los tests
- **Qué se pidió:** migrar a GraphQL los tests heredados (T066) y correrlos en Docker.
- **Qué pasó:** tres tests fallaron con `codigo is not defined` y `postGraphQL is not defined`, y el test nuevo de 404 ni siquiera se ejecutaba, aunque `npm run typecheck` pasaba.
- **Cómo se detectó:** el agente comparó el `md5sum` de los archivos en el host y en el contenedor, y no coincidían. Los archivos del contenedor tenían otro inodo y una fecha anterior a la edición, aunque `./tests` está montada.
- **Corrección:** `docker compose restart app`, después de lo cual los md5 coincidieron y solo falló el test de 404, que era el rojo esperado. Quedó como nota en el README: después de cambiar código del servidor o tests, reiniciar `app` antes de correr nada en el contenedor.

## Entrada 040-4 · Inventario de los tests heredados antes de borrar REST
- **Qué se pidió:** antes de borrar `GET/PUT /api/admin/usuarios` y `/api/reportes/*`, armar el inventario de los tests heredados que las usaban: cuáles se migran a GraphQL y cuáles se eliminan (`evidencia/administracion/migracion-rest.md`).
- **Qué se encontró al revisarlo contra el código:**
  - La tarea decía "todos los de `reportes.test.ts`", pero los bloques 040 (CA-10, CA-11, CA-15, CA-18) llaman directo al servicio y 'Sitio web' usa `/`, `/admin.html` y `/api/salud`. No se migran, y quedó anotado en el inventario.
  - `/api/reportes` tenía **cinco** rutas, no cuatro (faltaba `ticket-promedio`). El test de 404 terminó cubriendo las siete rutas que se borraron, no las tres que pedía la tarea.
  - Para justificar la eliminación de `{ password: 'corta' }` → 400, se verificó que el largo mínimo sigue probado en `POST /api/admin/cambiar-contrasena` ('cambiar la contraseña exige la actual y cierra las otras sesiones').
  - `leerCambiosUsuario` quedó sin uso y sin tests propios, así que se borró `src/validacion-usuario.ts` sin sumar casos a la tabla de eliminados.
- **Resultado:** siete casos eliminados, cada uno con su justificación (opción B), y el resto migrado uno por uno. Antes de borrar el código se confirmó el rojo: solo fallaba el 404.

## Cómo se usó el agente en la 041 y la 042
- Mismo esquema que en la 040: specify, clarify, plan y tasks con el agente; implement en modo manual, aprobando cada edición y cada comando. Los commits, los `git add` y los pushes los revisé uno por uno, y los pushes los hice siempre yo desde la terminal.
- Las reviews de Julián (PR #16 y #17) y de Román (PR #18) cambiaron la spec después de escrita. Cada ajuste fue en un commit `spec:` propio, separado del código.

## Entrada 041-1 · Un falso positivo de GQL-08 que no existía
- **Qué se pidió:** el verde de la falla 29, con `allowBatchedHttpRequests: false` en `src/graphql/servidor.ts`.
- **Qué devolvió el agente:** además del cambio, reescribió el comentario de esa línea, con el argumento de que el control GQL-08 podía coincidir con el comentario. Lo dejó anotado así en el informe y en T018.
- **Qué estaba mal:** `check:security` ya enmascara los comentarios antes de buscar, así que el problema no existía y el informe afirmaba algo falso.
- **Cómo se detectó:** en la review de Julián del PR #17.
- **Corrección:** se corrigieron el informe y la nota de T018 en el commit de ajustes de la review del PR #17.

## Entrada 041-2 · Un commit de merge en una rama que debía ser lineal
- **Qué se pidió:** traer a la rama de código los ajustes de la spec 041.
- **Qué devolvió el agente:** se hizo un `git merge` de la rama de la spec, y el agente resolvió el conflicto en `tasks.md` con reglas explícitas que le pasé. Quedó el commit "Merge branch 'spec/castellini-041-batching' into feat/castellini-041-batching" (`f5eebf2`, hash previo al rebase).
- **Qué estaba mal:** el grupo pidió ramas sin commits de merge, y además la rama arrastraba commits de la spec que ya estaban en `tp-final`.
- **Cómo se detectó:** en la review de Julián del PR #17.
- **Corrección (pendiente):** cuando entre la 013 a `tp-final`, se hace el rebase sobre `tp-final` (T001), que elimina el merge. Para la 042 ya se trabajó así: rebase con ramas de respaldo y `git push --force-with-lease`.

## Entrada 042-1 · Tests del panel que leían el código como texto
- **Qué se pidió:** el rojo de US5 (el panel sube por la ruta nueva).
- **Qué devolvió el agente:** tests que leían `src/public/js/admin.js` como texto y buscaban con expresiones regulares que dijera `postJSON('/admin/imagenes', …)`. Así lo planteaba también la spec (research R9).
- **Qué estaba mal:** probaban la forma del código, no lo que hace el panel. Cuando Román pidió en el PR #18 subir con `subirImagen` desde `graphql.js`, esos tests habrían fallado aunque el panel funcionara bien.
- **Cómo se detectó:** al aplicar el cambio de la review de Román.
- **Corrección:** en `b201435` (rama `feat/castellini-042-imagenes`) se reescribió `admin-subida.test.ts`: ejecuta `admin.js` en `vm` con un DOM falso y mira qué recibe `subirImagen` y qué texto queda en pantalla. También se sumó `graphql-subida.test.ts`. La spec (T016, T017 y R9) se actualizó en un commit `spec:` aparte.

## Entrada 042-2 · Una tarea que pedía editar la sección de otro integrante
- **Qué se pidió:** T024, documentar la ruta nueva en los informes.
- **Qué devolvió el agente:** T024, que el agente escribió en la etapa de tasks, pedía agregar notas en `INFORME-SEGURIDAD.md`, en la entrada VUL-12. Al implementarla, detectó que esa sección es de Román y preguntó antes de editar.
- **Qué estaba mal:** la tarea no respetaba el acuerdo del grupo de no tocar secciones ajenas.
- **Cómo se detectó:** el agente lo planteó antes de editar.
- **Corrección:** no se tocó `INFORME-SEGURIDAD.md`. La nota fue solo en mi sección de `SEGURIDAD-GRAPHQL.md`, y lo de VUL-12 se coordinó con Román.

## Entrada general · Las sugerencias en gris del prompt
- **Qué pasó:** Claude Code propone en gris el próximo pedido. Varias veces sugirió el prefijo `docs(spec)`, que figura en `AGENTS.md` aunque en la práctica usamos `spec:`, un `git push`, o seguir con T024 sobre el archivo de otro integrante.
- **Corrección:** no acepté ninguna sugerencia sin leerla. Cada prompt lo escribí yo, y los pushes los hice siempre a mano.

## Revisado o corregido a mano
- **Informe de seguridad:** los nombres de tests citados estaban abreviados (`'el admin no recibe hashes…'`, `'…un segundo comando encadenado'`) o sin el sufijo `(CA-21, CA-22)`. Se buscaron con `grep` y se pusieron tal cual.
- **Fase de SQLI-01:** se corrigió con `git log` en qué fase entró `${ZONA_CAFETERIA}`; fue la 6, no la 7.
- **README:** antes de reemplazar la fila de `/api/auth/*` se verificó en `src/app.ts` que esas rutas ya no estaban montadas.
- **Commits:** el `git add` de los dos archivos borrados con `git rm` falló porque git no acepta nombrar un archivo que ya no existe. No se commiteó nada hasta corregir el comando.
- **Commits de la 041 y la 042:** antes de cada commit revisé el `git add`. En los archivos de otros (`graphql.js` de Román, `SEGURIDAD-GRAPHQL.md`) comprobé con `git diff … | grep "^-"` que solo se agregaran líneas.
- **Docker:** antes de correr los tests heredados reinicié `app` y comparé los archivos del contenedor con los de mi máquina.
- **Prueba a mano (042):** la hice yo en el navegador (T019). En la captura de red tapé el valor del token CSRF.
- **Sesiones exportadas:** antes de subirlas al Drive y a `docs/sesiones/castellini/` (PR #22) revisé con `grep` que no tuvieran contraseñas, claves generadas, cookies ni tokens CSRF.

---

# Bitácora (Román Strizzi) · catálogo, reseñas, ABM de productos, panel de productos y falla 31

## Entrada 1 · La spec prometía algo que graphql-js no cumple (falla 31)
- **Qué se pidió:** las specs de catálogo (010) y reseñas (011), con el criterio "un error nunca repite lo que mandó el usuario".
- **Qué devolvió el agente:** criterios que suponían que todos los mensajes de error salían de nuestro código (Zod y `errorGraphQL`).
- **Qué estaba mal:** cuando una variable no tiene el tipo esperado, el mensaje lo arma graphql-js antes de llegar al resolver y repite el valor: `precioMax: "<script>x</script>"` volvía dos veces en el texto del error, y `3.5` en un `Int` también. Era una promesa incumplible y, además, una vía para reflejar entrada del usuario.
- **Cómo se detectó:** en la revisión de la PR #12 (Julián). Después se confirmó con el servidor en `NODE_ENV=production`: el mensaje traía el valor enviado.
- **Corrección:** la spec 013 (falla 31) se amplió con CA-10 a CA-12. Fuera de desarrollo, `mensajeSeguro` (`src/graphql/sugerencias.ts`) reemplaza esos mensajes por uno fijo, y `tests/seguridad/falla-31-sugerencias.test.ts` verifica que ni `3.5` ni `<script>` vuelven en la respuesta.

## Entrada 2 · El paso nuevo iba en el orden equivocado (falla 31, cruce con la falla 25)
- **Qué se pidió:** ocultar las sugerencias "Did you mean…?" y los mensajes de graphql-js fuera de desarrollo.
- **Qué devolvió el agente:** un plan que aplicaba `mensajeSeguro` **antes** de `formatearError`.
- **Qué estaba mal:** `formatearError` reconoce el rechazo de la introspección (falla 25) por su texto en inglés y lo traduce. Si el mensaje ya venía reemplazado, se perdía el texto de la falla 25 y su test se rompía.
- **Cómo se detectó:** al diseñar los tests de la 013, revisando qué otros tests de seguridad pasaban por el mismo `formatError`.
- **Corrección:** se corrigió la spec antes de escribir el código (el plan de la 013 explica por qué el paso va después de `formatearError`), y hay un test que exige que el mensaje de la introspección se conserve.

## Entrada 3 · La protección tapaba también el aviso de CSRF (falla 31)
- **Qué se pidió:** la implementación de `mensajeSeguro`.
- **Qué devolvió el agente:** una función que reemplazaba todo error que no tuviera `path` ni un código propio.
- **Qué estaba mal:** el rechazo por CSRF de Apollo (`BAD_REQUEST`) también entraba en ese grupo y perdía su mensaje. No filtraba nada del esquema, pero dejaba sin explicación una protección de la falla 8.
- **Cómo se detectó:** al correr la suite completa, fallaron los 3 tests de CSRF de `tests/integration/graphql-http.test.ts` (PR #11), que esperan "CSRF" en el mensaje. Los tests de la 013 pasaban todos.
- **Corrección:** se corrigió la spec (solo se reemplazan los códigos `GRAPHQL_PARSE_FAILED`, `GRAPHQL_VALIDATION_FAILED` y `BAD_USER_INPUT`) y después el código, sin tocar el test de CSRF. Lección: correr siempre la suite entera, no solo los tests de la funcionalidad.

## Entrada 4 · Un test en rojo que estaba mal escrito (ABM de productos)
- **Qué se pidió:** los tests de CA-10 de la spec 012: una modificación con datos inválidos se rechaza y la fila no cambia.
- **Qué devolvió el agente:** una tabla de casos que incluía "borrar los gramos de un café", aplicada a la torta.
- **Qué estaba mal:** la torta es pastelería y no tiene gramos, así que ese cambio es válido. El test exigía un rechazo que no correspondía.
- **Cómo se detectó:** al pasar a verde falló un único caso. En lugar de ajustar el código para que pasara, se revisó el test.
- **Corrección:** se quitó ese caso y se explicó en el commit `feat: modificación de productos (verde)`. El caso correcto (un café sin gramos → `BAD_USER_INPUT`) ya estaba en el test siguiente. Queda como ejemplo de por qué el agente no debe tocar un test para que pase sin explicar el motivo.

## Entrada 5 · La spec del ABM rompía el panel (ABM de productos)
- **Qué se pidió:** la spec 012, con la limpieza de las rutas REST de productos.
- **Qué devolvió el agente:** un plan que borraba `/api/admin/productos` y `GET /api/productos` en la misma PR.
- **Qué estaba mal:** el panel de administración todavía usa esas rutas para el alta, la edición y la baja. Al mergear, el panel quedaba roto hasta que alguien lo migrara. Además, el nombre "único" distinguía mayúsculas: "muffin de chocolate" y "Muffin de chocolate" podían convivir.
- **Cómo se detectó:** en la revisión de la PR #12 (Julián).
- **Corrección:** la 012 agrega la API GraphQL sin borrar rutas REST, y lista qué tiene que borrar la PR que migre el panel (research R7). Se sumó `docker/initdb/04-productos-nombre-unico.sql` (índice por `lower(nombre)`), con un test contra PostgreSQL.

## Entrada 6 · Fallas falsas por correr los tests heredados en paralelo
- **Qué se pidió:** verificar contra PostgreSQL real las ramas después de rebasarlas sobre `tp-final`.
- **Qué devolvió el agente:** un informe con 5 o 6 tests heredados fallando.
- **Qué estaba mal:** los había corrido con `node --test` sin `--test-concurrency=1`. Los archivos comparten la misma base y se pisaban los datos entre sí; el código estaba bien.
- **Cómo se detectó:** los mismos tests pasaban de a uno, y los scripts de `package.json` usan `--test-concurrency=1`.
- **Corrección:** se recreó la base de prueba y se corrió en serie: 84 de 84. Desde entonces se usa siempre el mismo comando que `package.json`.

## Entrada 7 · Comentarios con la asignación interna de tareas
- **Qué se pidió:** el código y las specs del catálogo y del cliente GraphQL.
- **Qué devolvió el agente:** comentarios del tipo "Persona 2" en el esquema, en los resolvers y en `public/js/graphql.js`.
- **Qué estaba mal:** esa numeración era solo la organización del grupo y no aporta nada a quien lee el código.
- **Cómo se detectó:** en mi revisión antes de abrir la PR.
- **Corrección:** commits `refactor:` que reemplazan esas menciones por la spec correspondiente o por "el grupo".

## Entrada 8 · Un recorte que borró rutas ajenas y el typecheck no lo vio (panel de productos)
- **Qué se pidió:** quitar de `src/routes/admin.routes.ts` las rutas REST de productos (spec 043, research R6).
- **Qué devolvió el agente:** un cambio que cortaba el archivo desde el primer `router.param('id')`.
- **Qué estaba mal:** había dos `router.param('id')`, y el corte se llevó también `/cambiar-contrasena` y el `requiereRol` del router, que no son de productos. El typecheck pasaba igual.
- **Cómo se detectó:** revisando el diff antes del commit.
- **Corrección:** se restauró el archivo y se rehízo el cambio con reemplazos exactos, comprobando que cada texto a quitar apareciera una sola vez. Lección: un typecheck en verde no dice que no se borró de más.

## Entrada 9 · La prueba a mano encontró lo que los tests no pedían (panel de productos)
- **Qué se pidió:** probar en el navegador, contra la base de prueba, el alta, la edición y la baja del panel.
- **Qué devolvió el agente:** todos los CA en verde, con 490 tests pasando.
- **Qué estaba mal:** después de "Editar" y "Limpiar" el formulario volvía al alta, pero seguía el aviso "Editando #408…", incluso después de borrar ese producto. El CA-12 no lo pedía, así que ningún test fallaba.
- **Cómo se detectó:** en la prueba a mano, leyendo la caja de mensajes después de cada paso.
- **Corrección:** primero la spec (CA-12 precisado, en un commit propio que lo cuenta), después el test en rojo y por último el código en verde. Antes, en la misma 043, un test del alta exigía que no hubiera ningún `fetch`, pero la sección de pedidos (020) todavía lo usa: se corrigió en un commit `test:` propio, antes del verde, sin tocar el código para que pasara.

## Cómo trabajé con el agente
- El orden fue siempre spec → test en rojo → código en verde. Cuando hizo falta un archivo para que el test compilara, el agente lo creó en un commit `chore:` aparte, solo con firmas y sin conducta, para que el rojo fallara por lo pendiente y no por un import roto.
- Cuando un test pasaba de entrada (porque la conducta ya existía), el commit lo dice ("ya en verde"). Para mostrar que el test sirve, se sacó la protección y se vio el rojo: en la falla 31, sin `mensajeSeguro` fallan 14 de 19 tests.
- Todo se verificó también a mano en localhost, con el navegador y con `curl`, contra una base de prueba propia. Así apareció, por ejemplo, que un texto de prueba de "501 caracteres" en realidad tenía 464.

## Mis decisiones
Estas son las decisiones que tomé yo, el README de `docs/sesiones/strizzi/` indica dónde se ven en cada log.

**Especificación**
- Revisé las specs antes de dejar que el agente pasara a planes y tareas, y revisé planes, contratos y tareas antes de implementar.
- Pedí correr `/speckit-analyze` sobre las cuatro specs y que el agente me propusiera la corrección de cada hallazgo antes de tocar los archivos. Después las aprobé.
- Con lo que encontró la revisión de la PR #12, decidí ampliar la spec 013 (CA-10 a CA-12) en lugar de dejar en la 010 y la 011 un criterio que no se podía cumplir (Entrada 1), y que la 012 no borrara rutas REST que el panel todavía usa (Entrada 5).

**Implementación**
- Cada paso lo aprobé por separado: cuándo empezar cada spec, cuándo pasar del rojo al verde y cuándo seguir con la siguiente.
- Pedí sacar del código y de las specs las menciones a la asignación interna ("Persona 2"). Cuando apareció una en `graphql.js`, aprobé corregirla en la rama del cliente y rebasar encima las demás, en vez de taparla en la última rama.
- Nada se sube al remoto sin mi OK: los pushes los autoricé uno por uno y las PRs las abrí yo.
- Elegí subir mis PRs de a una contra `tp-final` (cliente, catálogo, falla 31, reseñas, ABM y panel de productos), esperando que se mergee cada una antes de rebasar la siguiente.
- Acordé con Nico hacer yo la migración del panel de productos (043) y subirla recién cuando el ABM estuviera en `tp-final`.
- Antes de subir la 043 decidí separarla en dos PRs, la spec (#28) y el código (#29), como pide la constitución, en lugar de mandar todo junto. El código se rebasó sobre la spec sin rehacer los ciclos de TDD.
- Decidí usar `Co-Authored-By` en los commits nuevos sin reescribir los que ya estaban subidos.

**Reviews que recibí**
- PR #14 (cliente GraphQL): Julián pidió cambios en cómo se obtiene `operationName` y en el error `RED`. Los apliqué con el mismo orden que el resto: primero la spec, después el test en rojo y por último el código en verde.
- PR #19 (catálogo): Nico preguntó quién saca `GET /api/productos`. Vi que el `plan.md` de la 010 seguía diciendo que se eliminaba ahí y lo corregí, con la fila de Complexity Tracking.
- PR #28 (spec 043): Nico la aprobó con dos observaciones. Mantuve el test de rol contra `GET /api/admin/imagenes` (`POST` sin token lo frenaría la protección CSRF y no el control de rol) y respondí qué REST sigue en `admin.js` y por qué, y lo sumé a la descripción de la #29.

**Reviews que hice**
- PR #13 (spec 040): pedí cambios y después revisé la corrección.
- PR #15 (implementación 040): la aprobé después de correr la verificación completa, incluidos los tests heredados contra PostgreSQL, y de comprobar que cada CA tuviera su test.
- PR #18 (spec 042): pedí que la subida de imágenes pasara por `graphql.js` (`subirImagen`) en lugar de quedar con `fetch` en `admin.js`, porque el enunciado pide que solo ese módulo haga `fetch`. Acepté sumarla a mi contrato de la 010 y avisé que `POST /api/admin/cambiar-contrasena` no tenía spec que lo migrara.
- PR #20 (implementación 042): la aprobé probándola junto con mi catálogo. Decidí no reescribir VUL-12 del informe del TP4, porque es evidencia de ese trabajo y el cambio ya está documentado en `SEGURIDAD-GRAPHQL.md`.
- PR #17 (implementación 041): su CA-4 depende de mi spec 013. Lo probé combinado y decidí aprobarla cuando Nico lo complete, después de que entre la 013.
- PR #22 (sesiones de Nico): la aprobé después de revisar que no tuviera datos sensibles, y acepté guardar las sesiones en `docs/sesiones/<apellido>/`.
- PR #27 (sesión de la 041 de Nico): la aprobé después de revisar que no tuviera datos sensibles y de comprobar que el commit que cita estuviera en la rama de la #17.

## Nota metodológica (honesta)
La implementación del cliente GraphQL (`public/js/graphql.js`) y del catálogo (spec 010) se empezó antes de que se aprobara la PR #12 de specs. Los commits de test y feat son del mismo día en que se aprobó la PR, pero anteriores a la aprobación. Cada ciclo siguió el orden spec → rojo → verde, pero sobre la versión de la spec que todavía estaba en revisión. Después de la aprobación, esas ramas se rebasaron sobre las specs aprobadas y lo que agregó la revisión se cubrió con tests nuevos: CA-24 a CA-26 del catálogo, que pasaron de entrada con el código que ya existía. Las specs 011, 012 y 013 se implementaron recién después de la aprobación.

---

## Nikolas Ramos (Persona 4)

### Entrada 1 · Ayuda con TDD
- **Qué se pidió:** ayuda para aplicar la metodología TDD en la funcionalidad de cola/estados/rendimiento (F6, F10).
- **Qué devolvió el agente:** orientación para estructurar el ciclo rojo/verde (primero tests de autorización/transiciones/paginación y luego la implementación mínima para hacerlos pasar).
- **Uso:** se usó la ayuda únicamente para TDD.

### Entrada 2 · Falla 28/30 (paginación y campos sensibles)
- **Qué se pidió:** ayuda para aplicar TDD al control de paginación máxima y a la verificación de campos sensibles.
- **Qué devolvió el agente:** propuesta de tests (límite/tope de paginación y chequeo de que Usuario no exponga password/hash/token) antes de ajustar schema/resolvers.
- **Qué se verificó:** los tests definen el tope esperado y la ausencia de campos sensibles en el SDL.
- **Uso:** se usó como apoyo para redactar/ordenar tests y la corrección correspondiente.
