# Data Model: Sección de productos del panel con GraphQL

Esta spec no agrega tablas, columnas ni tipos GraphQL. Usa `Producto`, `ProductoNuevo` y
`CambiosProducto` tal como los definen la 010 y la 012.

## Estado del panel (en el navegador)

| Dato | Qué guarda | Cambia cuando |
|---|---|---|
| `productosCache` | los productos de la última lista, por id | se recarga la lista |
| `#producto-id` | el id del producto en edición, o vacío | "Editar" lo completa; guardar con éxito o "Limpiar" lo vacía |

## Estados del formulario

```text
alta ──(Editar en una fila)──▶ edición #id
edición #id ──(guardar con éxito | Limpiar)──▶ alta
cualquiera ──(error al guardar)──▶ el mismo, con lo escrito intacto
```

El mapeo del formulario a `datos` y `cambios` está en
[contracts/panel-productos.md](contracts/panel-productos.md).
