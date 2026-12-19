# Research 041 — Falla 29, batching de operaciones

Todo lo de este archivo se observó el 2026-12-19 en `localhost`, con un script aparte (no
versionado) que monta `crearManejadorGraphQL` real sobre Express, con la base apuntando a una
dirección inválida a propósito.

## R1. Qué hace hoy Apollo 4.13 con un cuerpo que es un array

- **Observado**: con `produccion: true` y `false`, un array de 3 login, uno de 1, uno vacío y
  uno mixto (consulta + mutación) responden HTTP 400 con
  `{"errors":[{"message":"Operation batching disabled.","extensions":{"code":"BAD_USER_INPUT"}}]}`.
  No aparece ningún error de conexión a la base, así que no se ejecutó ninguna operación.
- **Por qué**: `allowBatchedHttpRequests` vale `false` por defecto. Apollo mira si el cuerpo es
  un array antes de leer las operaciones y lanza un `BadRequestError` (código `BAD_REQUEST`).
  Ese error pasa por `formatError`; `formatearError` lo convierte en `BAD_USER_INPUT` por estar
  en `CODIGOS_DE_ENTRADA_INVALIDA`, pero deja el mensaje en inglés.
- **Consecuencia para el rojo**: el rechazo ya existe. Los tests de CA-1 a CA-4 fallan por el
  mensaje, y el de CA-7 porque `GQL-08` no existe. CA-5 y CA-6 nacen en verde: protegen contra
  regresiones y se declaran así en el PR.

## R2. Dónde se traduce el mensaje

- **Decisión**: en `formatearError` (`src/graphql/seguridad.ts`), dentro de la rama de
  `CODIGOS_DE_ENTRADA_INVALIDA`, igual que el mensaje de introspección de la falla 25: si el
  mensaje es exactamente `Operation batching disabled.`, se reemplaza por la constante
  `MENSAJE_BATCHING = 'No se aceptan varias operaciones en una misma petición.'`.
- **Razón**: es el único lugar por el que pasa ese error. No hay resolver ni contexto
  involucrados, porque el rechazo ocurre antes de ejecutar.
- **Alternativas descartadas**:
  - Un middleware de Express que mire `Array.isArray(req.body)` antes de Apollo: duplica lo
    que Apollo ya hace, se salta `formatearError` y agrega un segundo punto de verdad.
  - Comparar con `startsWith`: el mensaje de Apollo es fijo, la comparación exacta evita
    traducir de más.

## R3. Cómo se prueba el control `GQL-08` (CA-7)

- **Decisión**: el test de seguridad ejecuta `scripts/check-security.ts` como proceso hijo y
  busca la línea `✔ GQL-08`. Fuera de una TTY el script no agrega colores, así que la línea
  se puede buscar tal cual.
- **Razón**: la constitución pide un test por CA, y `check-security.ts` no exporta nada. Correrlo
  entero es lo que verifica que el control existe, que está bien escrito y que pasa.
- **Alternativa descartada**: exportar `CONTROLES` para testearlo en memoria. Obliga a
  refactorizar el script (hoy imprime al importarse) sólo por esta falla.
- **Rojo y verde**: sin `GQL-08` no hay línea (rojo); con el control y sin la opción en
  `servidor.ts` sale `✘ GQL-08` (sigue rojo); con las dos cosas sale `✔ GQL-08`.

## R4. Integración con la spec 013 (falla 31)

Leído en `origin/fix/strizzi-falla-31` (commit `314594e`, todavía no integrada a `tp-final`).

- **Mecanismo real**: la 013 no toca `formatearError` (`seguridad.ts` queda igual). Agrega
  `src/graphql/sugerencias.ts` con `mensajeSeguro(resultado, formateado, error)` y, en
  `servidor.ts`, la opción `mostrarDetalles` de `OpcionesServidor`. El `formatError` de
  Apollo pasa a ser `formatearError` primero y, sólo si `mostrarDetalles` es `false`,
  `mensajeSeguro` sobre ese resultado.
- **`mostrarDetalles` no depende de `produccion`**: por defecto vale
  `!ocultarDetalles(process.env.NODE_ENV)`, es decir, `true` sólo con
  `NODE_ENV === 'development'`; los tests la fuerzan aparte. Hay cuatro combinaciones
  posibles de `produccion` y `mostrarDetalles`, y probar sólo `produccion` no recorre la rama
  de `mensajeSeguro`.
- **Qué hace `mensajeSeguro` con el rechazo de batching**: conserva `resultado` si el error
  es "propio" (`esErrorPropio`). El de batching lo es por dos motivos independientes:
  1. `formateado.extensions.code` es `BAD_REQUEST` (el que puso Apollo, antes de que
     `formatearError` lo pase a `BAD_USER_INPUT`), y `BAD_REQUEST` no está en
     `CODIGOS_DE_GRAPHQL_JS` (`GRAPHQL_PARSE_FAILED`, `GRAPHQL_VALIDATION_FAILED`,
     `BAD_USER_INPUT`). El comentario de ese conjunto ya dice que los `BAD_REQUEST` de Apollo
     "tienen mensajes fijos y se conservan".
  2. Con la traducción de esta falla, `resultado.message` (`MENSAJE_BATCHING`) es distinto de
     `formateado.message` (`Operation batching disabled.`), y eso también lo marca propio.
  Por lo tanto, con `mostrarDetalles` en `true` o en `false`, el cliente recibe
  `MENSAJE_BATCHING`, nunca `MENSAJE_CONSULTA_INVALIDA`.
- **Dónde puede chocar**: no en `formatearError`, sino en `servidor.ts`: las dos ramas editan
  el mismo `new ApolloServer({...})` (la 013 agrega `hideSchemaDetailsFromClientErrors` y
  cambia `formatError`; esta, `allowBatchedHttpRequests`). Al resolver el conflicto se
  conservan las tres cosas. También chocan los comentarios de cabecera de `servidor.ts`.
- **Riesgo que queda**: si alguien agrega `BAD_REQUEST` a `CODIGOS_DE_GRAPHQL_JS`, el motivo 1
  desaparece pero sigue el 2. Si además se quitara la traducción, con `mostrarDetalles: false`
  el rechazo saldría como `La consulta no es válida.`. CA-4 lo detecta porque recorre
  `mostrarDetalles` en `true` y en `false` (T006).
- **Orden**: el test de CA-4 usa `mostrarDetalles`, que sólo existe con la 013. Esta falla se
  implementa sobre `tp-final` con la 013 ya integrada (rebase antes de T003).

## R5. Texto de la consigna

- **Cita** (tabla de la página 8): «29 · Batching sin límite · Cómo se explota: un arreglo de
  500 operaciones en un solo POST · Defensa: batching deshabilitado, o un máximo de 5
  operaciones por petición». Está en el Input de `spec.md`.
- **Decisión**: batching deshabilitado.
- **Razón**: el front no lo usa; es lo que la biblioteca ya trae y sólo hay que escribirlo; un
  "todo o nada" se controla con `GQL-08` sin un número que se pueda subir sin querer.
- **Alternativa descartada**: máximo de 5 operaciones por petición. Necesita código propio que
  cuente las operaciones antes de ejecutar, y todavía deja empaquetar 5 login (25 con los alias
  de la falla 26) por envío. Detalle en Assumptions de `spec.md`.
- **Consecuencia**: el ataque de la consigna (500 operaciones) se cubre con CA-10, agregado al
  final sin renumerar.
