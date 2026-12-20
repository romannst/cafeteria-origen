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

## Revisado o corregido a mano
- **Informe de seguridad:** los nombres de tests citados estaban abreviados (`'el admin no recibe hashes…'`, `'…un segundo comando encadenado'`) o sin el sufijo `(CA-21, CA-22)`. Se buscaron con `grep` y se pusieron tal cual.
- **Fase de SQLI-01:** se corrigió con `git log` en qué fase entró `${ZONA_CAFETERIA}`; fue la 6, no la 7.
- **README:** antes de reemplazar la fila de `/api/auth/*` se verificó en `src/app.ts` que esas rutas ya no estaban montadas.
- **Commits:** el `git add` de los dos archivos borrados con `git rm` falló porque git no acepta nombrar un archivo que ya no existe. No se commiteó nada hasta corregir el comando.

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
