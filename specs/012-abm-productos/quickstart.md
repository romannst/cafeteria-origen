# Quickstart: validar 012-abm-productos

## Requisitos

- Rama de Persona 1 integrada: servidor, contexto con `usuario`, helpers de error y de rol.
- Spec 010 implementada (tipo `Producto` y su mapper).

## Tests

```bash
npm test -- producto.abm     # unitarios (Zod) + resolvers + HTTP
npm run test:seguridad       # matriz de permisos (CA-16..18)
```

## Operaciones para el panel (Persona 5)

```js
var OP_CREAR_PRODUCTO = 'mutation CrearProducto($datos: ProductoNuevo!) { crearProducto(datos: $datos) { id nombre tipo precio activo } }';
var OP_ACTUALIZAR_PRODUCTO = 'mutation ActualizarProducto($id: ID!, $cambios: CambiosProducto!) { actualizarProducto(id: $id, cambios: $cambios) { id nombre precio activo } }';
var OP_ELIMINAR_PRODUCTO = 'mutation EliminarProducto($id: ID!) { eliminarProducto(id: $id) { id activo } }';

Origen.consultar(OP_ACTUALIZAR_PRODUCTO, { id: '19', cambios: { precioBase: 2800 } })
  .then(function (data) { mostrar(data.actualizarProducto); })
  .catch(function (err) { mostrarError(err.message); }); // FORBIDDEN, NOT_FOUND, BAD_USER_INPUT
```

## A mano

Con sesión de admin, desde el panel o con la cookie de sesión:

1. Alta del "Alfajor de maicena" a $1.800 → aparece en el menú del sitio.
2. Cambiar solo el precio base del muffin a $2.800 → el menú lo muestra a $2.800 y la
   descripción no cambió.
3. Baja de la torta → desaparece del menú; un pedido viejo con la torta mantiene su total.
4. Con sesión de `mozo`, cualquier operación → "No tenés permiso…" (`FORBIDDEN`).
