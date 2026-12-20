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