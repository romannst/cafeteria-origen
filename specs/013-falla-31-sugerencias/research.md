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
     las sugerencias de los errores de validación. Está desde `@apollo/server` 4.12; la PR #11
     fijó `^4.13.0` (verificado en `node_modules/@apollo/server`).
  2. Un paso después de `formatearError`, `mensajeSeguro(resultado, formateado, error)`, que fuera de
     desarrollo **reemplaza entero** el mensaje de todo error que arme `graphql-js` (lectura,
     validación y coerción de variables) por uno fijo en castellano:
     "Algún dato enviado no tiene el formato esperado." si el error es de una variable, y "La
     consulta no es válida." en los demás casos. No recorta la frase "Did you mean": la
     cambia toda, porque el resto del mensaje también repite la entrada.
- **Qué es un error de `graphql-js`**: el que no es propio. Es propio el que trae `path`
  (salió de un resolver: `errorGraphQL`, `NOT_FOUND`, Zod) o el que trae en el error original
  un `extensions.code` de la consigna (las reglas de profundidad y de alias de la PR #11 lo
  ponen así, y `formatearError` ya lo respeta). Los de `graphql-js` no traen código propio:
  Apollo les pone `GRAPHQL_PARSE_FAILED`, `GRAPHQL_VALIDATION_FAILED` o `BAD_USER_INPUT`
  después. Solo se reemplazan los errores con uno de esos tres códigos: los demás rechazos
  de Apollo (`BAD_REQUEST`: el bloqueo por CSRF, un body inválido) tienen mensajes fijos que no
  repiten la entrada ni nombran el esquema, y se conservan. Lo mostró el test de CSRF de la
  PR #11 (`tests/integration/graphql-http.test.ts`), que espera "CSRF" en el mensaje.
- **Por qué dos capas**: la opción cubre lo que Apollo decidió cubrir, y el paso propio cubre
  la coerción de variables, los mensajes que repiten la entrada y cualquier cambio de versión.
  Si la opción no existe en la versión fijada, el paso propio alcanza solo, y los tests lo
  prueban.
- **Lo que encontró la revisión**: con `graphql@16.15.0`, un `Int` con `3.5` responde
  `Variable "$f" got invalid value 3.5 at "f.precioMax"; Int cannot represent non-integer
  value: 3.5` (verificado el 2026-12-17 contra la rama del catálogo). Un `<script>` en una
  variable `Int` o enum vuelve entero en el mensaje. Eso contradecía 010 FR-008 y 011 CA-13 y
  CA-14, y por eso esta spec reemplaza los mensajes en lugar de solo recortar la sugerencia.
- **Alternativa descartada**: acotar los CA de 010 y 011 a "los mensajes de Zod no repiten la
  entrada". Deja el problema donde está.
- **Lo que queda visible**: el código `BAD_USER_INPUT` y el `locations` (línea y columna), que
  no revelan nada del esquema ni repiten la entrada. El cliente legítimo sabe que se equivocó;
  en desarrollo ve el mensaje completo.

## R3. Qué es "producción" (FR-004)

- **Decisión**: función pura `ocultarDetalles(entorno: string | undefined): boolean`, que
  devuelve `entorno !== 'development'`.
  - `undefined`, `'production'`, `'test'` o cualquier otro valor → se ocultan.
  - Solo `'development'` las muestra.
- **Por qué**: ante la duda, no se revela nada (edge case de la spec). Los tests corren con
  `NODE_ENV=test` y así ejercitan el modo seguro por defecto. El test de CA-7 arma el servidor
  con `'development'` explícito.
- `crearServidorApollo` recibe `mostrarDetalles?: boolean`; si no se pasa, se calcula con
  `!ocultarDetalles(process.env.NODE_ENV)`. Así se prueban los dos modos en el mismo
  proceso de Vitest, igual que hace la PR #11 con `produccion` para la falla 25.
- No se reutiliza `produccion`: su valor por defecto es `false` (solo `NODE_ENV=production`
  lo activa), y acá el valor seguro tiene que ser el de por defecto.
- Verificado el 2026-12-17 contra el servidor integrado: con `produccion: true`,
  `{ productoss { id } }` responde HTTP 400 y "Did you mean "productos" or "producto"?", y
  una variable con `precioMaximo` responde HTTP 200 y "Did you mean "precioMax"?". Las dos
  con `extensions.code` `BAD_USER_INPUT`.

## R4. Dónde va el código

`src/graphql/seguridad.ts` y `servidor.ts` ya existen. Esta spec aporta:

- `ocultarDetalles()` y `mensajeSeguro(resultado, formateado, error)` en `src/graphql/sugerencias.ts`
  (archivo propio, sin conflictos).
- La opción `mostrarDetalles` en `servidor.ts` (la opción de Apollo y la llamada antes de
  `formatearError`), que va en el PR con su revisión.

## R5. Evidencia para informe/SEGURIDAD-GRAPHQL.md (CA-8)

- **Antes de la corrección**: `curl` en localhost con `productoss` y `cambiarRo`, y la respuesta
  completa con el "Did you mean".
- **Después**: la misma consulta, sin la sugerencia.
- **Reflexión para un proyecto real**: además de apagar sugerencias, usar *persisted queries*
  o una lista de operaciones permitidas. Así el servidor directamente no acepta documentos
  arbitrarios, y la falla 31 deja de importar.
