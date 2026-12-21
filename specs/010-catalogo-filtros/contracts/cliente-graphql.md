# Contrato del cliente común: `public/js/graphql.js`

Lo usan todas las pantallas (sitio, panel y barra). Es el **único**
archivo del front que hace `fetch`.

La primera versión llegó con la PR #11 (`window.consultar`, `err.codigo`), y el
panel ya la usa. Este contrato conserva esa firma y le suma `operationName`, el código `RED`
y el rechazo de operaciones sin nombre.

## Carga

```html
<script src="/js/graphql.js"></script>   <!-- antes que app.js / admin.js / barra.js -->
<script src="/js/app.js"></script>
```

## API

```js
// Promise<data>: el objeto `data` de la respuesta.
window.consultar(operacion, variables)
```

| Parámetro | Tipo | Regla |
|---|---|---|
| `operacion` | string | Documento GraphQL **con nombre** (`query Productos(...)`). Tiene que ser una constante del archivo de la pantalla; nunca se arma concatenando datos del usuario. Puede tener comentarios (`#`), comas y fragmentos antes o después de la operación. |
| `variables` | object, opcional | Todos los valores que vienen del usuario viajan acá. |

- La petición es `POST /graphql`, con `Content-Type: application/json` y
  `credentials: 'same-origin'`. El body es `{ query, variables, operationName }`, y
  `operationName` se extrae del documento: es el nombre de la primera `query`, `mutation` o
  `subscription` que aparece fuera de las llaves, sin contar comentarios ni strings. Si
  ninguna tiene nombre, se rechaza con `CLIENTE` y no se hace el fetch.
- Si la respuesta trae `errors` (aunque el HTTP sea 200, o 400 en los errores de
  validación), la promesa se rechaza con un `Error` de `name` `'ErrorGraphQL'`:

```js
err.name     // 'ErrorGraphQL'
err.message  // errors[0].message: castellano, apto para mostrar con textContent
err.codigo   // errors[0].extensions.code; 'INTERNAL_SERVER_ERROR' si no trae código;
             // 'RED' si falló la conexión o la respuesta no es una respuesta GraphQL
             //   (no es JSON, o es un JSON sin `data` ni `errors`, como el
             //   `{ error }` de Express en un 413);
             // 'CLIENTE' si la operación no tiene nombre (no se hace el fetch)
err.errores  // el arreglo errors completo, para depurar ([] en RED y CLIENTE)
```

- En `RED`, `message` es el `error` que mandó el servidor si viene como texto (por ejemplo
  "La solicitud es demasiado grande."); si no, "No se pudo conectar con el servidor.".

- `consultar` nunca toca el DOM. Cada pantalla decide cómo mostrar el error (con
  `textContent`) y conserva su estado: carrito, formulario y filtros.

- `graphql.js` expone también `window.subirImagen(nombre, contenidoBase64)`, la subida de
  imágenes del panel (spec 042). Rechaza con el mismo `ErrorGraphQL` y no cambia
  `consultar`. Su contrato está en `specs/042-imagenes/contracts/cliente-subida.md`.

## Uso típico

```js
var PRODUCTOS = 'query Productos($filtro: FiltroProductos) { productos(filtro: $filtro) { id tipo nombre descripcion tamanio variedad { nombre } precio } }';

consultar(PRODUCTOS, { filtro: { texto: estado.texto } })
  .then(function (data) { renderProductos(data.productos); })
  .catch(function (err) { mostrarError(err.message); }); // el estado no se toca
```
