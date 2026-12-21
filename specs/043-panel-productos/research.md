# Research: Sección de productos del panel con GraphQL

## R1. Qué operaciones usa el panel

- **Decisión**: cuatro constantes en `admin.js`, con nombre y valores siempre en
  `variables`:
  - `OP_PRODUCTOS`: `query ProductosPanel { productos { id nombre tipo descripcion tamanio gramosCafe variedad { nombre } precio } }`.
  - `OP_CREAR_PRODUCTO`, `OP_ACTUALIZAR_PRODUCTO` y `OP_ELIMINAR_PRODUCTO`: las del
    [quickstart de la 012](../012-abm-productos/quickstart.md), tal cual.
- **Rationale**: la 012 ya publicó esas constantes para el panel. La lista pide solo lo que la
  tabla y el formulario de edición usan.
- **Alternativas**: usar `producto(id)` al tocar "Editar". Se descarta: suma una petición y
  la lista ya trae los datos (el panel ya guardaba la lista en `productosCache`).

## R2. Datos que necesita el formulario de edición

- **Hallazgo**: el tipo `Producto` del esquema expone `precio` (el final), pero no
  `precioBase` ni `precioPorGramo`, que son los que carga el formulario. Sin ellos, "Editar"
  no puede completar los precios.
- **Decisión**: el formulario en modo edición completa nombre, tipo, descripción, origen,
  tamaño y gramos, y **deja los dos precios vacíos**; al guardar, un precio vacío **no se
  manda** (en `actualizarProducto`, ausente = se conserva, 012 FR-005). Se muestra el precio
  final actual al lado del título del formulario ("Editando #19 · precio actual $2.500")
  para que la administradora sepa qué está cambiando.
- **Rationale**: FR-010 de esta spec prohíbe cambiar el contrato GraphQL, y la modificación
  parcial de la 012 cubre exactamente este caso: cambiar solo lo que se escribe.
- **Alternativas**:
  - Agregar `precioBase` y `precioPorGramo` a `Producto`. Cambia el contrato (lo usa el
    sitio público y lo revisó la 010) y expone la composición del precio en una consulta
    pública. Se descarta.
  - Calcular el precio base desde el final. Imposible sin conocer el precio por gramo.
- **Consecuencia en la spec**: CA-9 decía "nombre, tipo, descripción y precios". Se corrigió
  junto con este plan: los precios quedan vacíos y el precio final se muestra como
  referencia (CA-9 y CA-10).

## R3. Pastelería en el formulario

- **Decisión**: si el tipo es Pastelería, el alta no manda `origen`, `tamanio`,
  `gramosCafe` ni `precioPorGramo`; la edición los manda en `null` (origen, tamaño y gramos
  se borran) y `precioPorGramo: 0`.
- **Rationale**: la 012 rechaza una pastelería con origen, gramos o precio por gramo > 0
  (CA-6), y el formulario trae 140 por gramo por defecto. Sin esto, el alta de una
  pastelería con los valores por defecto falla.

## R4. Tipos: textos del selector y valores del esquema

- **Decisión**: el selector conserva `espresso`, `filtrado`, `pasteleria`. Se suma
  `TEXTO_A_TIPO` (la inversa de `TIPO_A_TEXTO`, que ya existe en `admin.js`) para mandar
  `EXPRESO`, `FILTRADO`, `PASTELERIA`; la lista muestra `TIPO_A_TEXTO[p.tipo]`.
- **Rationale**: no cambia nada visible (Assumptions de la spec).

## R5. Cómo se prueba el panel

- **Decisión**: dos niveles, los dos sin base ni navegador (Vitest corre sin DOM, 042 R9):
  1. `tests/unit/front/admin-panel.test.ts` (modelo de la 040): se suman las cuatro
     operaciones a `OPERACIONES` (existen, tienen nombre, validan contra el esquema) y las
     rutas `/productos` y `/admin/productos` a la lista de rutas REST prohibidas.
  2. `tests/unit/front/admin-productos.test.ts` (modelo de `admin-subida.test.ts` de la
     042): ejecuta `admin.js` en un contexto `vm` con un `document` falso y un `consultar`
     falso que registra las llamadas. Prueba la conducta: qué variables manda cada acción,
     qué muestra con éxito y con error, que conserva el formulario y que no usa `innerHTML`.
- **Refactor**: el `document` falso de `admin-subida.test.ts` se mueve a
  `tests/unit/front/dom-falso.ts` para que lo usen los dos archivos (commit `refactor:`
  aparte, antes del rojo, con los tests de la 042 en verde).
- **Alternativas**: Playwright. No está en `tp-final` (los E2E de la 010 y la 011 siguen
  pendientes por lo mismo).

## R6. Qué se borra (tabla R7 de la 012, actualizada)

Lo que la 012 R7 y la 010 T033 dejaron para "la PR que migre el panel", con las líneas
actuales y lo que aparece al buscar todos los usos:

| Qué | Dónde | Lo cubre |
|---|---|---|
| `GET /api/productos`, `/api/productos/variedades` y `/api/productos/:id` | `src/routes/productos.routes.ts` (archivo entero) y su montaje en `src/app.ts:7,64` | `productos` y `producto(id)` (010). `variedades` no lo usa ninguna pantalla |
| `POST/PUT/DELETE /api/admin/productos` | `src/routes/admin.routes.ts:85-126` | `crearProducto`, `actualizarProducto`, `eliminarProducto` (012) |
| `tests/productos.test.ts` (9 tests, heredado con base) y su entrada en `test:legacy` | `package.json` | `tests/resolvers/producto.test.ts` e `integration/catalogo.http.test.ts` (010) |
| ids inválidos en `PUT/DELETE /api/admin/productos/:id` | `tests/subidas-regresion.test.ts:90-91` | 012 T006 y T018 (ids inválidos → `NOT_FOUND`); el resto del test (usuarios) se queda |
| `GET /api/admin/productos` con rol cliente → 403 | `tests/seguridad.test.ts:552` | Se cambia por `GET /api/admin/imagenes`: lo que se prueba es el control de rol de `router.use` (`admin.routes.ts:74`), que responde 403 antes de buscar la ruta. Además 012 CA-16/17 |
| Inyección SQL en `?q=` y `?variedad=` | `tests/seguridad.test.ts:180-207` | `tests/seguridad/catalogo.seguridad.test.ts` (010 T022, copiados contra GraphQL) |
| HTML sin escapar en `GET /api/productos/<script>` | `tests/seguridad.test.ts:269-278` | Se cambia por `producto(id: "<script>…")` en GraphQL: la prueba (que el error no repite el HTML) sigue valiendo |
| `GET /api/productos/:id` con id inválido → 404 | `tests/validacion-regresion.test.ts:57` | 010: `producto(id)` con id inválido → `null` |
| `productoPorNombre()` pide `GET /api/productos` | `tests/helpers.ts:194` | Pasa a `postGraphQL` con `productos { id nombre precio }` y convierte `id` a número, así `pedidos.test.ts` y `permisos-regresion.test.ts` no cambian |
| Filas de `/api/productos` en la tabla REST y la nota "siguen hasta que se migre" | `README.md:216-218, 258, 319` | Sección GraphQL del catálogo (010) y del ABM (012) |

- **Regla**: ningún test de seguridad se borra sin su reemplazo nombrado (constitución IV);
  el total de `test:seguridad` puede bajar solo por los tests de esta tabla.
- Las funciones de `catalogo.service.ts` que solo usaban las rutas borradas (si queda
  alguna sin uso) se quitan en el `refactor:` final, con `tsc` y los tests en verde.

## R7. Rutas borradas: qué responden

- **Decisión**: no se agrega nada; las rutas caen en `rutaNoEncontrada` (`app.ts:72`) y
  responden 404. En `/api/admin/*` el control de sesión y de rol de `router.use` sigue
  respondiendo antes (401/403), y en métodos que cambian datos la protección CSRF también.
- **Test**: `tests/integration/panel-productos.http.test.ts` (Supertest, sin base: no llega a
  ningún servicio) para CA-17 y CA-18.
