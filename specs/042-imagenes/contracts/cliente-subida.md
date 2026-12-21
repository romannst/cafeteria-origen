# Contrato del cliente: `window.subirImagen` en `public/js/graphql.js`

Se suma al cliente común del PR #14
(`specs/010-catalogo-filtros/contracts/cliente-graphql.md`) sin cambiar `window.consultar`.
`graphql.js` sigue siendo el único archivo del front que hace `fetch` (constitución,
restricciones del front). Decisión y alternativas: [research.md](../research.md) R9.

## API

```js
// Promise<{ mensaje, url, bytes }>: el cuerpo del 200 de POST /api/admin/imagenes.
window.subirImagen(nombre, contenidoBase64)
```

| Parámetro | Tipo | Regla |
|---|---|---|
| `nombre` | string | El nombre del archivo elegido, tal cual. No se valida en el cliente. |
| `contenidoBase64` | string | El PNG en base64 estricto, sin el prefijo `data:`. No se valida en el cliente. |

## Peticiones

1. `GET /api/csrf-token` con `credentials: 'same-origin'`.
2. `POST /api/admin/imagenes` con `credentials: 'same-origin'`,
   `Content-Type: application/json`, `X-CSRF-Token: <token del paso 1>` y el cuerpo
   `{ "nombre": …, "contenidoBase64": … }` ([imagenes.http.md](imagenes.http.md)).

## Errores

La promesa se rechaza con el mismo error que `consultar` (`name` `'ErrorGraphQL'`,
`errores: []`), así el panel los trata igual:

| Caso | `codigo` | `message` |
|---|---|---|
| Falla la conexión, o una respuesta no es JSON (en el token o en la subida) | `RED` | "No se pudo conectar con el servidor." |
| El token no se pudo obtener (estado no 2xx) | según el estado (abajo) | el `error` del cuerpo, si es texto; si no, "No se pudo obtener el token CSRF." |
| La subida responde con estado no 2xx | según el estado (abajo) | el `error` del cuerpo, si es texto; si no, "error desconocido" (el panel muestra "No se pudo subir: error desconocido", como hoy) |

Estado → `codigo`: 400 y 413 → `BAD_USER_INPUT`; 401 → `UNAUTHENTICATED`; 403 → `FORBIDDEN`;
404 → `NOT_FOUND`; 429 → `TOO_MANY_REQUESTS`; otro → `INTERNAL_SERVER_ERROR`.

## Reglas

- No toca el DOM ni lee archivos: el `FileReader` y `feedback()` quedan en `admin.js`.
- No cambia nada de `consultar` (firma, `operationName`, `RED`, `CLIENTE`).
- Sin `exec(` (CMD-01 de `check:security`).

## Uso en el panel

```js
subirImagen(archivo.name, base64)
  .then(function (resultado) { feedback(caja, 'Archivo subido a ' + resultado.url, true); })
  .catch(function (err) { feedback(caja, 'No se pudo subir: ' + err.message, false); });
```
