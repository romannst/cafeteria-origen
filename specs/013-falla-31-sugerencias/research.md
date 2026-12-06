# Research: Falla 31, mensajes que filtran el esquema

## R1. De dónde salen las sugerencias

`graphql-js` agrega "Did you mean …?" en tres lugares, y los tres tienen que quedar cubiertos:

| Origen | Ejemplo | CA |
|---|---|---|
| Validación del documento (`FieldsOnCorrectTypeRule`, `KnownArgumentNamesRule`) | `Cannot query field "productoss" on type "Query". Did you mean "productos"?` | CA-1, CA-2, CA-3, CA-5 |
| Enum literal en el documento (`ValuesOfCorrectTypeRule`) | `Value "EXPRESSO" does not exist in "TipoProducto" enum. Did you mean the enum value "EXPRESO"?` | CA-4 |
| Coerción de variables (`coerceInputValue`) | el mismo texto, pero con `$filtro` como variable | CA-4 (variante) |

## R2. Cómo se apagan

- **Decisión**: dos capas.
  1. La opción `hideSchemaDetailsFromClientErrors: true` de `new ApolloServer(...)`, que quita
     las sugerencias de los errores de validación. Está desde `@apollo/server` 4.12; hay que
     confirmar que la versión que fija Persona 1 la tenga.
  2. Un paso en el `formatError` de Persona 1 que, en producción, quita cualquier
     `/\s*Did you mean[^]*$/` del `message` de los errores con código
     `GRAPHQL_VALIDATION_FAILED` o `BAD_USER_INPUT`.
- **Por qué dos**: la opción cubre lo que Apollo decidió cubrir, y el filtro cubre la coerción
  de variables y cualquier cambio de versión. Si la opción no existe en la versión fijada, el
  filtro solo alcanza igual, y los tests lo prueban.
- **Alternativa descartada**: reemplazar todos los mensajes de validación por "Consulta
  inválida". Rompe FR-002 / CA-6 (el cliente legítimo tiene que saber qué campo falló) y
  esconde errores útiles.
- **Lo que queda visible**: el nombre que escribió el cliente (`productoss`) y el tipo
  (`Query`, `TipoProducto`). No revelan nada que el atacante no supiera o que no esté en el
  front público.

## R3. Qué es "producción" (FR-004)

- **Decisión**: función pura `ocultarSugerencias(entorno: string | undefined): boolean`, que
  devuelve `entorno !== 'development'`.
  - `undefined`, `'production'`, `'test'` o cualquier otro valor → se ocultan.
  - Solo `'development'` las muestra.
- **Por qué**: ante la duda, no se revela nada (edge case de la spec). Los tests corren con
  `NODE_ENV=test` y así ejercitan el modo seguro por defecto. El test de CA-7 arma el servidor
  con `'development'` explícito.
- El servidor recibe el valor como parámetro (`crearServidor({ entorno })`) en lugar de leer
  `process.env` adentro, para poder probar los dos modos en el mismo proceso de Vitest.
  Se coordina con Persona 1.

## R4. Dónde va el código

`src/graphql/seguridad.ts` es de Persona 1. Persona 2 aporta:

- `ocultarSugerencias()` y `quitarSugerencias(error)` en `src/graphql/seguridad/sugerencias.ts`
  (archivo propio, sin conflictos).
- Dos líneas de integración en el archivo de Persona 1 (la opción de Apollo y la llamada
  dentro de `formatError`), que van en el PR con su revisión.

## R5. Evidencia para SEGURIDAD-GRAPHQL.md (CA-8)

- **Antes de la corrección**: `curl` en localhost con `productoss` y `cambiarRo`, y la respuesta
  completa con el "Did you mean".
- **Después**: la misma consulta, sin la sugerencia.
- **Reflexión para un proyecto real**: además de apagar sugerencias, usar *persisted queries*
  o una lista de operaciones permitidas. Así el servidor directamente no acepta documentos
  arbitrarios, y la falla 31 deja de importar.
