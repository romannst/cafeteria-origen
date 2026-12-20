# Contrato: sección de productos del panel (`src/public/js/admin.js`)

No cambia el esquema GraphQL (FR-010). Este contrato fija qué operaciones usa el panel y
cómo pasa del formulario a las variables. Lo verifican `tests/unit/front/admin-panel.test.ts`
(operaciones contra el esquema) y `tests/unit/front/admin-productos.test.ts` (conducta).

## Operaciones (constantes con nombre, valores solo en `variables`)

| Constante | Operación | Raíz | Contrato |
|---|---|---|---|
| `OP_PRODUCTOS` | `query ProductosPanel` | `productos { id nombre tipo descripcion tamanio gramosCafe variedad { nombre } precio }` | 010 |
| `OP_CREAR_PRODUCTO` | `mutation CrearProducto($datos: ProductoNuevo!)` | `crearProducto(datos: $datos) { id nombre tipo precio activo }` | 012 |
| `OP_ACTUALIZAR_PRODUCTO` | `mutation ActualizarProducto($id: ID!, $cambios: CambiosProducto!)` | `actualizarProducto(id: $id, cambios: $cambios) { id nombre precio activo }` | 012 |
| `OP_ELIMINAR_PRODUCTO` | `mutation EliminarProducto($id: ID!)` | `eliminarProducto(id: $id) { id activo }` | 012 |

## Del formulario a las variables

| Campo del formulario | Alta (`datos`) | Edición (`cambios`) |
|---|---|---|
| `#p-nombre` | `nombre` | `nombre` |
| `#p-tipo` (`espresso`/`filtrado`/`pasteleria`) | `tipo` (`EXPRESO`/`FILTRADO`/`PASTELERIA`, con `TEXTO_A_TIPO`) | `tipo` |
| `#p-descripcion` | `descripcion` | `descripcion` |
| `#p-variedad` | `origen` (café); no va (pastelería) | `origen` (café); `null` (pastelería) |
| `#p-tamano` | `tamanio` (café); no va (pastelería) | `tamanio` (café); `null` (pastelería) |
| `#p-gramos` | `gramosCafe` (número, café); no va (pastelería) | `gramosCafe` (café); `null` (pastelería) |
| `#p-precio-base` | `precioBase` (vacío → 0) | `precioBase`; vacío → no va |
| `#p-precio-gramo` | `precioPorGramo` (café); no va (pastelería) | `precioPorGramo` (café; vacío → no va); `0` (pastelería) |

- En un café, un campo vacío de origen, tamaño o gramos no se manda: el servidor responde
  `BAD_USER_INPUT` con el dato faltante (012 CA-5).
- La edición nunca manda `activo` (CA-13): editar no reactiva ni da de baja.

## Lista

- Una fila por producto: `[id, nombre, TIPO_A_TEXTO[tipo], variedad ? variedad.nombre : '—', money(precio), Editar, Borrar]`.
- Los botones llevan `data-editar` y `data-borrar` con el id. Todo texto va con
  `textContent` (`llenarTabla`), nunca con `innerHTML`.

## Mensajes (`#producto-feedback`)

| Caso | Texto |
|---|---|
| Guardado | `Producto guardado correctamente.` (y se limpia el formulario) |
| Error al guardar | `No se pudo guardar: ` + `err.message` (el formulario no se toca) |
| Error al borrar | `No se pudo borrar: ` + `err.message` (y se recarga la lista) |
| Error al listar | `No se pudo cargar el catálogo: ` + `err.message` |
| Modo edición | `Editando #<id> · precio actual <money(precio)>`; "Limpiar" lo borra (CA-12) |
