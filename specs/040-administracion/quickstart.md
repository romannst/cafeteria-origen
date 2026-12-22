# Quickstart: validar 040-administracion

## Requisitos

- PR #11 integrada: servidor, contexto, `exigirRol`, `errorGraphQL`/`errorDesdeZod`,
  `tests/helpers-graphql.ts`.
- Fragmento de [contracts/administracion.graphql](contracts/administracion.graphql) en
  `src/graphql/schema.graphql` y `npm run codegen` corrido.

## Tests (sin base de datos)

```bash
npm run typecheck
npm test -- administracion          # unit (validacion-admin, conexion) + resolvers + HTTP
npm run test:seguridad              # matriz 5 operaciones × 4 contextos (CA-23..25)
npm run check:security              # sin ✘ críticos
```

Con base (heredados, pasados a GraphQL): `npm run test:legacy` (incluye `tests/reportes.test.ts`,
que llama directo al servicio para el rango de fechas, el precio de venta y el desempate) y
`npm run test:seguridad` (incluye `tests/seguridad.test.ts`, con la inyección de comandos y el
UNION por GraphQL). Las rutas `/api/admin/usuarios`, `/api/admin/probar-conexion` y
`/api/reportes/*` responden 404.

## Operaciones del panel (`src/public/js/admin.js`)

```js
var OP_RESUMEN = 'query ResumenVentas { resumenVentas { facturacion pedidos ticketPromedio masVendido { nombre unidades } unidadesPorTipo { tipo unidades } } }';
var OP_USUARIOS = 'query Usuarios { usuarios { id usuario nombre rol } }';
var OP_CAMBIAR_ROL = 'mutation CambiarRol($usuarioId: ID!, $rol: Rol!) { cambiarRol(usuarioId: $usuarioId, rol: $rol) { id rol } }';
var OP_REPORTE_ORIGEN = 'query ReportePorOrigen($desde: String, $hasta: String) { reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado productos { nombre unidades total } } }';
var OP_PROBAR_CONEXION = 'mutation ProbarConexion($host: String!) { probarConexion(host: $host) }';

window.consultar(OP_REPORTE_ORIGEN, { desde: '2026-12-01', hasta: null })
  .then(function (data) { mostrarVentas(data.reportePorOrigen); })
  .catch(function (err) { feedback(caja, err.message, false); }); // BAD_USER_INPUT, FORBIDDEN…
```

## Escenarios a mano (`docker compose up -d --build`, panel en `/admin.html`)

1. Login `admin` → el resumen muestra facturación, pedidos, más vendido y unidades por tipo;
   la pestaña Reportes suma el ticket promedio (CA-26).
2. Usuarios: se ve identificador, usuario, **nombre** y rol. Cambiar `mozo` a barista → la
   lista se actualiza; en otra ventana, la sesión de `mozo` pide volver a entrar (CA-27, CA-4).
3. Cambiar el rol propio desde la lista → "No podés cambiar tu propio rol." (CA-5).
4. Ventas por origen sin fechas → tres filas (Brasil, Colombia, Etiopía) con su detalle por
   producto; con desde 2026-12-10 y hasta 2026-12-01 → "\"desde\" no puede ser posterior a
   \"hasta\"." (CA-28, CA-14).
5. Herramientas → probar `db` → "Hay conexión" / "Sin conexión", sin salida del comando (CA-29).
6. Login `mozo` y abrir el panel → cada sección muestra el error de permiso (CA-24).

## Cambio intencional a documentar

README e INFORME-SEGURIDAD: la prueba de conexión ya no muestra la salida de `ping`; responde
solo si hubo conexión (FR-010, SC-007). README: `Usuario.nombre`, `ReporteOrigen.productos` y
`Query.resumenVentas` se suman al esquema de referencia.
