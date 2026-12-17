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
     las sugerencias de los errores de validación. Está desde `@apollo/server` 4.12; Persona 1
     fijó `^4.13.0` (verificado en `node_modules/@apollo/server`).
  2. Un paso antes del `formatearError` de Persona 1 que, fuera de desarrollo, quita cualquier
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
- `crearServidorApollo` recibe `mostrarSugerencias?: boolean`; si no se pasa, se calcula con
  `!ocultarSugerencias(process.env.NODE_ENV)`. Así se prueban los dos modos en el mismo
  proceso de Vitest, igual que hace Persona 1 con `produccion` para la falla 25.
- No se reutiliza `produccion`: su valor por defecto es `false` (solo `NODE_ENV=production`
  lo activa), y acá el valor seguro tiene que ser el de por defecto.
- Verificado el 2026-12-17 contra el servidor integrado: con `produccion: true`,
  `{ productoss { id } }` responde HTTP 400 y "Did you mean "productos" or "producto"?", y
  una variable con `precioMaximo` responde HTTP 200 y "Did you mean "precioMax"?". Las dos
  con `extensions.code` `BAD_USER_INPUT`.

## R4. Dónde va el código

`src/graphql/seguridad.ts` y `servidor.ts` son de Persona 1. Persona 2 aporta:

- `ocultarSugerencias()` y `quitarSugerencias(error)` en `src/graphql/sugerencias.ts`
  (archivo propio, sin conflictos).
- La opción `mostrarSugerencias` en `servidor.ts` (la opción de Apollo y la llamada antes de
  `formatearError`), que va en el PR con su revisión.

## R5. Evidencia para informe/SEGURIDAD-GRAPHQL.md (CA-8)

- **Antes de la corrección**: `curl` en localhost con `productoss` y `cambiarRo`, y la respuesta
  completa con el "Did you mean".
- **Después**: la misma consulta, sin la sugerencia.
- **Reflexión para un proyecto real**: además de apagar sugerencias, usar *persisted queries*
  o una lista de operaciones permitidas. Así el servidor directamente no acepta documentos
  arbitrarios, y la falla 31 deja de importar.
