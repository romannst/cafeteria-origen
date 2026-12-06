# Contrato del cliente común: `public/js/graphql.js`

Lo entrega Persona 2 y lo usan todas las pantallas (sitio, panel y barra). Es el **único**
archivo del front que hace `fetch`.

## Carga

```html
<script src="/js/graphql.js"></script>   <!-- antes que app.js / admin.js / barra.js -->
<script src="/js/app.js"></script>
```

## API

```js
// Promise<data>: el objeto `data` de la respuesta.
window.Origen.consultar(operacion, variables)
```

| Parámetro | Tipo | Regla |
|---|---|---|
| `operacion` | string | Documento GraphQL **con nombre** (`query Productos(...)`). Tiene que ser una constante del archivo de la pantalla; nunca se arma concatenando datos del usuario. |
| `variables` | object, opcional | Todos los valores que vienen del usuario viajan acá. |

- La petición es `POST /graphql`, con `Content-Type: application/json` y
  `credentials: 'same-origin'`. El body es `{ query, variables, operationName }`, y
  `operationName` se extrae del documento.
- Si la respuesta trae `errors` (aunque el HTTP sea 200), la promesa se rechaza con un
  `Origen.ErrorGraphQL`:

```js
err.message  // errors[0].message: castellano, apto para mostrar con textContent
err.code     // errors[0].extensions.code, o 'RED' si falló la conexión o la respuesta no es JSON
err.errores  // el arreglo errors completo, para depurar
```

- `consultar` nunca toca el DOM. Cada pantalla decide cómo mostrar el error (con
  `textContent`) y conserva su estado: carrito, formulario y filtros.

## Uso típico

```js
var PRODUCTOS = 'query Productos($filtro: FiltroProductos) { productos(filtro: $filtro) { id tipo nombre descripcion tamanio variedad { nombre } precio } }';

Origen.consultar(PRODUCTOS, { filtro: { texto: estado.texto } })
  .then(function (data) { renderProductos(data.productos); })
  .catch(function (err) { mostrarError(err.message); }); // el estado no se toca
```
