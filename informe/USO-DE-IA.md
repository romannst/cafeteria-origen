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