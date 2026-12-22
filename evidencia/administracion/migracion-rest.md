# 040 · Migración de los tests heredados que usaban REST de administración (T065)

La consigna deja como REST solo imágenes y `/api/salud`. Antes de borrar `GET /api/admin/usuarios`,
`PUT /api/admin/usuarios/:id` y `/api/reportes/*` (T068), cada caso heredado que las usa pasa a la
operación GraphQL equivalente (T066). Los casos que probaban la edición de contraseña y nombre de
usuario ajenos se eliminan sin reemplazo, porque esa capacidad se quita (research R8, opción B).

Rutas que se borran en T068 y que T066 cubre con un test de 404 (con sesión admin):
`GET /api/admin/usuarios`, `PUT /api/admin/usuarios/:id`, `GET /api/reportes/facturacion`,
`GET /api/reportes/cantidad-vendida`, `GET /api/reportes/mas-vendido`,
`GET /api/reportes/ticket-promedio` y `GET /api/reportes/ventas-por-variedad`.

## Casos migrados a GraphQL

| Archivo | Caso heredado | Antes (REST) | Después (GraphQL) |
|---|---|---|---|
| `tests/seguridad.test.ts` | 'el reporte por origen NO filtra otras tablas con UNION' | `GET /api/reportes/ventas-por-variedad?variedad=Brasil' UNION SELECT username, password…` sin hashes en la respuesta | `reportePorOrigen(desde: "Brasil' UNION SELECT…")` → `BAD_USER_INPUT` y ningún hash en la respuesta |
| `tests/seguridad.test.ts` | 'un usuario sin rol admin NO puede entrar al panel' | cliente: `GET /api/admin/usuarios` → 401/403 | cliente: `usuarios` → `FORBIDDEN`. La línea de `GET /api/admin/productos` no cambia |
| `tests/seguridad.test.ts` | 'un usuario NO puede cambiar su propio rol a admin' | cliente: `PUT /api/admin/usuarios/:id { rol: 'admin' }` y en la base sigue `cliente` | cliente: `cambiarRol(usuarioId: propio, rol: ADMIN)` → `FORBIDDEN` y en la base sigue `cliente` |
| `tests/permisos-regresion.test.ts` | 'sólo un admin usa el panel' | cliente, mozo y barista: `GET` → 403 y `PUT { rol: 'admin' }` → 403; anónimo: `GET` → 401 | cliente, mozo y barista: `usuarios` y `cambiarRol(…, ADMIN)` → `FORBIDDEN` y el rol no cambia; anónimo: `usuarios` → `UNAUTHENTICATED`. La parte de `probarConexion` ya estaba en GraphQL |
| `tests/permisos-regresion.test.ts` | 'el admin no recibe hashes, valida los cambios y no cambia su propio rol': lista | `GET /api/admin/usuarios` → 200 sin `password` ni `$2[aby]$` | `usuarios` sin `password` ni `$2[aby]$` |
| `tests/permisos-regresion.test.ts` | ídem: rol inválido | `PUT { rol: 'root' }` → 400 | `cambiarRol(…, rol: "ROOT")` → error de validación del enum `Rol` |
| `tests/permisos-regresion.test.ts` | ídem: rol propio | `PUT` propio `{ rol: 'cliente' }` → 403 y sigue `admin` | `cambiarRol(propio, CLIENTE)` → `FORBIDDEN` y sigue `admin` |
| `tests/permisos-regresion.test.ts` | ídem: cambio de rol de otro | `PUT { rol: 'barista', … }` → 200, sin `password` en el cuerpo, y la sesión del modificado → 401 | `cambiarRol(otro, BARISTA)` → `{ id rol: BARISTA }` sin `password`, y `yo` con la sesión anterior del otro → 401 |
| `tests/permisos-regresion.test.ts` | 'con acceso estricto impide ver y modificar pedidos ajenos (IDOR)': bloque de `/api/reportes/facturacion` | anónimo 401, mozo 403, admin 200 | `resumenVentas`: anónimo `UNAUTHENTICATED`, mozo `FORBIDDEN`, admin con datos |
| `tests/subidas-regresion.test.ts` | 'separa el token anónimo del autenticado y valida IDs del panel': solo la línea de usuarios | `PUT /api/admin/usuarios/{abc,0,-1,1.5,2147483648}` → 400 | `cambiarRol(usuarioId: {abc,0,-1,1.5,2147483648}, …)` → `BAD_USER_INPUT` (**CA-7**). Las líneas de `/api/admin/productos` no cambian |
| `tests/reportes.test.ts` | 'GET /api/reportes/facturacion devuelve el total facturado' | `GET /api/reportes/facturacion` | `resumenVentas { facturacion }` |
| `tests/reportes.test.ts` | 'la facturación crece al crear un pedido' | `GET /api/reportes/facturacion` antes y después | `resumenVentas { facturacion }` antes y después |
| `tests/reportes.test.ts` | 'GET /api/reportes/cantidad-vendida agrupa por tipo' | `GET /api/reportes/cantidad-vendida` | `resumenVentas { unidadesPorTipo }` |
| `tests/reportes.test.ts` | 'GET /api/reportes/mas-vendido devuelve el producto más vendido' | `GET /api/reportes/mas-vendido` | `resumenVentas { masVendido }` |
| `tests/reportes.test.ts` | 'GET /api/reportes/ventas-por-variedad filtra por origen' | `GET /api/reportes/ventas-por-variedad?variedad=Brasil` | `reportePorOrigen` (fila `Brasil`) |

### Casos de `tests/reportes.test.ts` que no se migran

No usan REST de administración, así que quedan como están:

- 'Reportes · ventas por origen (040)' (CA-10, CA-11 y CA-15) y 'Reportes · más vendido con empate (040)' (CA-18) llaman directamente a `src/services/reportes.service.ts` (research R8).
- 'Sitio web' prueba `/`, `/admin.html` y `/api/salud`, que no se borran.

## Casos eliminados (capacidad quitada, research R8 opción B)

Están todos en `tests/permisos-regresion.test.ts`, en 'el admin no recibe hashes, valida los cambios y
no cambia su propio rol'. Probaban que un admin editara la contraseña o el nombre de usuario de otro
usuario, o que mandara un objeto de cambios arbitrario. Esa capacidad se quita sin reemplazo: el
panel solo enviaba el rol y el esquema de la consigna solo tiene `cambiarRol`.

| Caso | Justificación |
|---|---|
| `PUT { }` → 400 | Asignación masiva: en GraphQL los argumentos de `cambiarRol(usuarioId, rol)` son fijos y los dos obligatorios; no hay objeto de cambios que pueda llegar vacío. |
| `PUT { id: 1 }` → 400 | Asignación masiva: no existe un argumento con el que se pueda reescribir el `id`. |
| `PUT { password: 'corta' }` → 400 | Validaba un campo que ya no se puede editar en otro usuario. El largo mínimo de la contraseña sigue cubierto en la ruta que la cambia: `tests/permisos-regresion.test.ts`, 'cambiar la contraseña exige la actual y cierra las otras sesiones', `POST /api/admin/cambiar-contrasena { actual, nueva: 'corta' }` → 400. |
| `PUT { username: 'a b' }` → 400 | Validaba un campo que ya no se puede editar. |
| `PUT { username: 'sec_p_admin' }` → 409 | Nombre repetido: ya no se puede cambiar el nombre de usuario de otro usuario. |
| `PUT` propio `{ password: NUEVA }` → 403 | La contraseña propia se cambia con `POST /api/admin/cambiar-contrasena`, que no se toca y tiene su propio test ('cambiar la contraseña exige la actual y cierra las otras sesiones'). |
| `PUT { rol: 'barista', password: NUEVA }` → 200: la parte de contraseña y el `login` posterior con `NUEVA` | Se quita la edición de contraseña ajena. La parte de rol y de cierre de sesión se migra (primera tabla). |
