# ☕ Cafetería Origen — proyecto didáctico de Ciberseguridad

> Sitio web + API de una cafetería de especialidad **deliberadamente vulnerable**,
> para el práctico de **Redes y Seguridad (Programación IV)**.
>
> La historia es la de **Valentina**, que abrió una cafetería de especialidad y
> necesita ordenar los pedidos que hoy anota en un cuaderno.

El proyecto **funciona**: la web anda, la API responde, los pedidos se calculan
y los tests pasan. Sobre esa base hay **fallas de seguridad reales** (OWASP Top 10)
que los alumnos tienen que encontrar, observar, explicar y corregir.

---
## Grupo 04

- Castellini, Nicolás
- Oela, Ramiro
- Peralta, Julián
- Ramos, Nikolás
- Strizzi, Román

### Reparto de tareas

| # | Tema | Fallas | Archivos principales |
|---|---|---|---|
| 1 | Inyección SQL | VUL-01 a VUL-04 | `services/usuarios`, `catalogo`, `pedidos`, `reportes` |
| 2 | XSS y seguridad del frontend | VUL-05 a VUL-08 | `public/js/app.js`, `admin.js`, mensajes de `routes/` |
| 3 | CSRF y validación de entrada | VUL-09 a VUL-12 | `routes/`, `pedidos.service.ts`, middleware CSRF |
| 4 | Autenticación, sesiones y permisos | VUL-13 a VUL-21, VUL-27, VUL-28 | `auth.routes.ts`, `middleware/sesion.ts`, `auth.ts`, `inicializar.ts` |
| 5 | Configuración y protección del servidor | VUL-22 a VUL-26 | `admin.routes.ts`, `debug.routes.ts`, `errores.ts`, `app.ts`, Docker |

 La evidencia de los tests (antes y después) está en la carpeta [`evidencia/`](evidencia/).

### Flujo de trabajo con Git

- `master`: versión final para la entrega.
- `dev`: integración de los trabajos de todos.
- Una rama por integrante, creada desde `dev`. Los cambios se integran con un
  **Pull Request hacia `dev`**. Al final, `dev` se pasa a `master`.
- Commits con [Conventional Commits](https://www.conventionalcommits.org/es/):
  `fix(xss): ...`, `fix(sqli): ...`, `docs(informe): ...`, etc.

### Verificación final

El trabajo está terminado cuando los tres comandos dan verde:

```bash
docker compose exec app npm test
docker compose exec app npm run test:seguridad
docker compose exec app npm run check:security
```


---

## 1. Levantar el proyecto

Requisitos: **Docker Desktop** (o Docker Engine + Compose v2).

```bash
cd cafeteria-origen
docker compose up -d --build
```

| Qué | Dónde |
|---|---|
| Sitio web | http://localhost:8080 |
| Panel de administración | http://localhost:8080/admin.html |
| API | http://localhost:8080/api |
| Healthcheck | http://localhost:8080/api/salud |

> **Si el puerto 8080 está ocupado** (es muy común en máquinas con varios
> proyectos): `export APP_PORT=8090` (Linux/macOS) o `$env:APP_PORT=8090`
> (PowerShell) antes de `docker compose up -d`.

Otros comandos:

```bash
docker compose ps              # estado de los contenedores
docker compose logs -f app     # logs de la aplicación
docker compose restart app     # reiniciar tras editar código
docker compose down            # bajar los contenedores
docker compose down -v         # bajar TODO y borrar la base (volumen)
```

### Modo `development` (el de Compose) y modo `production`

`docker-compose.yml` levanta la app con `NODE_ENV: development`. Es a propósito: así el proyecto arranca sin configurar nada y genera las claves de prueba (ver "2. Usuarios de prueba"). En ese modo quedan habilitados el explorador y la introspección (falla 25) y las sugerencias del esquema, del tipo "Did you mean …?" (falla 31), porque ayudan a desarrollar.

En `production` se desactivan la introspección, el explorador y las sugerencias. `npm run test:seguridad` prueba los dos modos, así que no hace falta cambiar Compose para verificarlo.

Para levantarlo en `production` a mano:

1. En `docker-compose.yml`, cambiar `NODE_ENV: development` por `NODE_ENV: production`.
2. En el mismo bloque `environment`, definir `CLAVE_INICIAL_ADMIN`, `CLAVE_INICIAL_VALENTINA`, `CLAVE_INICIAL_BARISTA`, `CLAVE_INICIAL_MOZO` y `CLAVE_INICIAL_CLIENTE`, porque en producción las claves no se generan y, sin ellas, las cuentas no se crean. Tienen que cumplir la política de contraseñas.
3. Recrear la base: `docker compose down -v` y `docker compose up -d --build`.

Esas claves no se suben al repositorio.

### Bases creadas antes de un script nuevo

Los scripts de `docker/initdb/` corren solo cuando el volumen de la base es
nuevo. Si tu base ya existía, aplicá a mano los que se agregaron después:

```bash
docker compose exec -T db psql -U postgres -d origen < docker/initdb/03-pedidos-propietario.sql
docker compose exec -T db psql -U postgres -d origen < docker/initdb/04-productos-nombre-unico.sql
```

### Editar código

El código está **montado desde el host** (`./src`, `./tests`, `./scripts`), así que
se edita con el IDE y el contenedor toma los cambios al reiniciar:

```bash
docker compose restart app
```

> **Después de cambiar código del servidor o tests, reiniciá antes de correr nada
> en el contenedor** (`docker compose restart app`). Sin el reinicio, el contenedor
> puede seguir viendo la copia anterior de los archivos y los tests fallan con
> errores que no corresponden al código actual (por ejemplo, `X is not defined`
> aunque `npm run typecheck` pase).

### Correr los tests

Hay **dos baterías**, y conviene entender la diferencia:

| Comando | Qué mide | Al empezar | Al terminar |
|---|---|---|---|
| `npm test` | **Funcional**: el negocio (catálogo, pedidos, login, reportes) | ✔ en verde | ✔ en verde |
| `npm run test:seguridad` | **Seguridad**: comprueba que las fallas estén corregidas | ✘ en rojo | ✔ en verde |
| `npm run test:todo` | Las dos juntas | — | — |

```bash
docker compose exec app npm test              # tests funcionales
docker compose exec app npm run test:seguridad # batería de seguridad
docker compose exec app npm run test:todo      # todo junto
```

> **La batería funcional** describe el comportamiento del negocio. Debe quedar
> **en verde antes de las correcciones y en verde después** (los helpers ya
> buscan el token anti-CSRF si existe, así que el token no los rompe).
>
> **La batería de seguridad** (`tests/seguridad*.test.ts`) es la que comprueba que
> las vulnerabilidades estén **solucionadas**: al principio falla casi entera,
> porque el proyecto es vulnerable a propósito. Cada test que falla dice **qué
> corregir y en qué archivo**. Es la **rúbrica automática** del práctico.

### Correr la checklist de seguridad

```bash
docker compose exec app npm run check:security
```

Devuelve **1** mientras queden controles críticos sin cubrir. Es el **análisis
estático** que complementa a la batería: mira el código, no ejecuta ataques.
El objetivo es que termine en `✔` sin que se rompan los tests.

---

## 2. Usuarios de prueba

| Usuario | Rol | Qué sirve para |
|---|---|---|
| `admin` | admin | Administración del panel |
| `valentina` | admin | La dueña del negocio |
| `barista` | barista | Usuario legítimo no administrador |
| `mozo` | mozo | Personal de sala |
| `cliente` | cliente | Para probar que un rol sin permisos no entra al panel |

**Las contraseñas ya no son fijas.** El código no contiene ninguna clave
(`src/inicializar.ts`):

- La primera vez que arranca la app, cada cuenta que todavía no existe en la base
  se crea con una **clave aleatoria**. La clave se guarda con bcrypt y se muestra
  **una sola vez** en el log de la aplicación:

  ```bash
  docker compose logs app | grep 'clave generada'
  ```

- Para elegir la clave de una cuenta, definí `CLAVE_INICIAL_<USUARIO>` (por ejemplo
  `CLAVE_INICIAL_ADMIN`) antes del primer arranque. Tiene que cumplir la política
  de contraseñas; si no la cumple, la cuenta no se crea y el log dice por qué.
- Con `NODE_ENV=production` no se generan claves: sin `CLAVE_INICIAL_<USUARIO>`
  la cuenta no se crea.
- Si una cuenta ya existe, no se toca. Para volver a generar las claves (y
  perder los datos) usá `docker compose down -v` y levantá de nuevo.

---

## 3. Estructura

```
cafeteria-origen/
├── docker-compose.yml          # app + base de datos, red propia (10.89.0.0/24)
├── Dockerfile
├── tsconfig.json               # configuración de TypeScript
├── docker/initdb/              # esquema SQL + usuario de mínimos privilegios
├── src/
│   ├── server.ts               # arranque
│   ├── app.ts                  # Express, middlewares, rutas
│   ├── config.ts               # configuración  ← secretos hardcodeados (falla)
│   ├── db.ts                   # pool de PostgreSQL
│   ├── catalogo.ts             # catálogo y cálculo de precios
│   ├── inicializar.ts          # carga inicial de datos
│   ├── tipos.ts                # tipos compartidos (filas de la base, sesión)
│   ├── middleware/             # sesión, auth, errores
│   ├── services/               # lógica de negocio  ← inyecciones SQL
│   ├── routes/                 # endpoints REST
│   └── public/                 # el sitio web (HTML + CSS + JS)
├── tests/                      # tests funcionales (npm test)
│   ├── productos.test.ts
│   ├── pedidos.test.ts
│   ├── auth.test.ts
│   ├── reportes.test.ts
│   ├── seguridad.test.ts            # batería de seguridad (npm run test:seguridad)
│   ├── seguridad-login.test.ts      # (aislada: usa el rate limiter)
│   └── seguridad-fuerza-bruta.test.ts
└── scripts/check-security.ts   # checklist de seguridad (npm run check:security)
```

---

## 4. API

| Método | Ruta | Descripción |
|---|---|---|
| GET | `/api/productos?tipo=&variedad=&q=` | Catálogo con filtros |
| GET | `/api/productos/variedades` | Orígenes disponibles |
| GET | `/api/productos/:id` | Un producto |
| POST | `/api/pedidos` | Crear pedido (devuelve el total) |
| GET | `/api/pedidos?mesa=` | Pedidos de todas las mesas |
| GET | `/api/pedidos/:id` | Pedido con sus items |
| PATCH | `/api/pedidos/:id/estado` | Cambiar estado |
| POST | `/graphql`: `mutation login(usuario, contrasena)` · `mutation logout` · `query yo` | Sesión (ejemplos abajo) |
| — | `/api/admin/*` | Panel (productos, subida de archivos, cambiar mi contraseña) |
| GET | `/api/_diagnostico` | Diagnóstico del servidor |

### GraphQL: sesión (`POST /graphql`)

Iniciar y cerrar sesión y saber quién soy se hace por GraphQL. `login` abre la
sesión (el servidor responde con la cookie de sesión), `logout` la cierra en el
servidor y `yo` devuelve el usuario de la sesión actual.

```graphql
# Abre la sesión. Devuelve el usuario sin la contraseña. rol: ADMIN | BARISTA |
# MOZO | CLIENTE. Cada intento cuenta contra el límite, también el que falla.
mutation Login($usuario: String!, $contrasena: String!) {
  login(usuario: $usuario, contrasena: $contrasena) { id usuario nombre rol }
}
# variables: { "usuario": "barista", "contrasena": "<la clave de la cuenta>" }
# → { "data": { "login": { "id": "<id>", "usuario": "barista", "nombre": "Barista", "rol": "BARISTA" } } }

# Cierra la sesión en el servidor (la cookie vieja deja de servir). Devuelve
# true; llamarla sin sesión tampoco da error.
mutation Logout {
  logout
}

# El usuario de la sesión actual. Sin sesión devuelve null, no un error:
# un visitante es válido.
query Yo {
  yo { id usuario nombre rol }
}
# sin sesión → { "data": { "yo": null } }
```

| Caso | `errors[0].extensions.code` |
|---|---|
| `login` con usuario o contraseña vacíos o demasiado largos | `BAD_USER_INPUT` |
| `login` con usuario inexistente o contraseña incorrecta (mismo mensaje en los dos casos, para no revelar qué cuentas existen) | `UNAUTHENTICATED` |
| `login` después de superar el máximo de intentos (5 por cuenta y 20 por IP cada 15 minutos) | `TOO_MANY_REQUESTS` |
| `logout` y `yo` | nunca dan error de sesión |

### GraphQL · administración (040)

El panel de administración usa `POST /graphql`. Las cinco operaciones exigen
sesión con rol **admin** en el servidor: sin sesión responden `UNAUTHENTICATED`
y con otro rol `FORBIDDEN`.

| Operación | Qué hace |
|---|---|
| `query usuarios` | Lista de usuarios (`id`, `usuario`, `nombre`, `rol`), nunca la contraseña |
| `mutation cambiarRol(usuarioId, rol)` | Cambia el rol de **otro** usuario y cierra sus sesiones; el propio rol no se puede cambiar |
| `query resumenVentas` | Facturación, pedidos, ticket promedio, más vendido y unidades por tipo |
| `query reportePorOrigen(desde, hasta)` | Ventas por origen con detalle por producto; fechas opcionales `AAAA-MM-DD` |
| `mutation probarConexion(host)` | Dice si hay conexión (`true`/`false`) con un servidor de la lista permitida |

**Agregados al esquema de referencia:** `Usuario.nombre`, `ReporteOrigen.productos`
y los tipos `VentaProductoOrigen`, `ProductoMasVendido`, `UnidadesPorTipo` y
`ResumenVentas`, con su consulta `Query.resumenVentas`. La fuente de verdad es
[`src/graphql/schema.graphql`](src/graphql/schema.graphql).

**Cambio intencional:** la prueba de conexión ya no muestra la salida de `ping`.
Solo responde sí o no, y únicamente para `127.0.0.1`, `localhost` y `db`.

**Rutas REST quitadas** (ahora responden 404): `GET /api/admin/usuarios`,
`PUT /api/admin/usuarios/:id`, `POST /api/admin/probar-conexion` y
`/api/reportes/*` (`facturacion`, `cantidad-vendida`, `mas-vendido`,
`ticket-promedio`, `ventas-por-variedad`). Ya no se puede editar la contraseña
ni el nombre de usuario de otra cuenta: cada uno cambia la suya con
`POST /api/admin/cambiar-contrasena`.

#### Ejemplos de administración (sesión de admin)

```graphql
query Usuarios {
  usuarios { id usuario nombre rol }
}
```

```graphql
mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {
  cambiarRol(usuarioId: $usuarioId, rol: $rol) { id usuario rol }
}
```

Variables: `{ "usuarioId": "3", "rol": "BARISTA" }`. Con el id propio, o con una sesión que no es de admin, responde `FORBIDDEN`. Sin sesión, `UNAUTHENTICATED`.

```graphql
query ReportePorOrigen($desde: String, $hasta: String) {
  reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado }
}
```

Variables: `{ "desde": "2026-12-01", "hasta": "2026-12-31" }`. Las dos fechas son opcionales y van en formato `AAAA-MM-DD`. Devuelve siempre los tres orígenes, con 0 si no hubo ventas.

```graphql
mutation ProbarConexion($host: String!) {
  probarConexion(host: $host)
}
```

Variables: `{ "host": "db" }`. Responde `true` o `false`. Solo acepta `127.0.0.1`, `localhost` y `db`. Cualquier otro host se rechaza y no se ejecuta nada.

### Subida de imágenes (REST, spec 042)

Es la única ruta REST del panel que deja la consigna: subir archivos por GraphQL agrega riesgos que no vale la pena asumir.

- `POST /api/admin/imagenes`, con sesión de admin y el token de `GET /api/csrf-token` en la cabecera `X-CSRF-Token`.
- Cuerpo JSON: `{ "nombre": "logo.png", "contenidoBase64": "iVBORw0KGgo…" }`.
- Respuesta `200`: `{ "mensaje": "…", "url": "/uploads/<uuid>.png", "bytes": 68 }`. El nombre del archivo lo genera el servidor.
- Solo acepta PNG válidos de hasta 2 MB. Cualquier otro archivo da `400` ("Sólo se aceptan PNG válidos de hasta 2 MB."). Sin sesión, `401`; con otro rol o sin token, `403`.
- La ruta vieja `POST /api/admin/subir-archivo` responde `404`.
- En el panel se usa con `window.subirImagen(nombre, contenidoBase64)` de `public/js/graphql.js`.

### GraphQL: catálogo (`POST /graphql`)

El sitio público ya pide el menú por GraphQL. `GET /api/productos` queda solo
para el panel hasta que se migre el ABM de productos.

```graphql
# Menú filtrado. Todos los filtros son opcionales y se cumplen a la vez:
# tipo (EXPRESO | FILTRADO | PASTELERIA), origen, texto (sin acentos ni
# mayúsculas; busca en nombre y descripción) y precioMax (inclusivo).
query Productos($filtro: FiltroProductos) {
  productos(filtro: $filtro) { id tipo nombre descripcion tamanio gramosCafe precio variedad { nombre descripcion } }
}
# variables: { "filtro": { "tipo": "FILTRADO", "origen": "Etiopía", "precioMax": 7000 } }
# → filtrado pocillo ($4.640) y filtrado mediano ($6.800) de Etiopía

# Un producto, aunque esté dado de baja (activo: false). Si no existe o el id
# no es válido, devuelve null, no un error.
query Producto($id: ID!) {
  producto(id: $id) { id nombre precio activo }
}
# variables: { "id": "5" } → Espresso Mediano Colombia, $7.360
```

Un filtro inválido (texto de más de 100 caracteres, origen de más de 40 o
`precioMax` negativo) devuelve `errors[0].extensions.code = "BAD_USER_INPUT"`.

### GraphQL: reseñas (`POST /graphql`)

Las reseñas ya no usan `/api/comentarios`: leer es público, publicar exige sesión
(cualquier rol) y eliminar es solo para admin.

```graphql
# Públicas, de la más nueva a la más vieja. creadaEn en ISO 8601.
query Resenas {
  resenas { id autor texto puntaje creadaEn }
}

# Requiere sesión. No hay argumento autor: sale del nombre visible de la
# sesión ("Cliente" si no tiene). texto: 1 a 500 caracteres, se guarda tal
# cual; puntaje: entero de 1 a 5.
mutation CrearResena($texto: String!, $puntaje: Int!) {
  crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje creadaEn }
}
# variables: { "texto": "Muy rico el expreso", "puntaje": 5 }

# Solo admin. Baja definitiva; devuelve la reseña eliminada.
mutation EliminarResena($id: ID!) {
  eliminarResena(id: $id) { id }
}
# variables: { "id": "3" }
```

| Caso | `errors[0].extensions.code` |
|---|---|
| Publicar o eliminar sin sesión | `UNAUTHENTICATED` |
| Eliminar con un rol que no es admin (aunque la reseña no exista) | `FORBIDDEN` |
| Texto vacío o de más de 500 caracteres; puntaje fuera de 1..5 | `BAD_USER_INPUT` |
| Eliminar una reseña que no existe | `NOT_FOUND` |

### GraphQL: ABM de productos (`POST /graphql`)

Estas tres mutations no están en el esquema de referencia del enunciado: las
agrega la spec 012. Son solo para admin. Las rutas REST del panel
(`/api/admin/productos`) siguen hasta que se migre esa sección del panel.

```graphql
# Alta. Un café lleva origen, tamanio, gramosCafe y precioPorGramo; una
# pastelería no lleva ninguno. El precio final lo calcula el servidor.
mutation CrearProducto($datos: ProductoNuevo!) {
  crearProducto(datos: $datos) { id nombre tipo precio activo }
}
# variables: { "datos": { "nombre": "Filtrado Jarra Colombia", "tipo": "FILTRADO",
#   "origen": "Colombia", "tamanio": "Jarra", "gramosCafe": 40,
#   "precioBase": 3200, "precioPorGramo": 180 } }  → precio 10400

# Modificación parcial: lo que no se manda se conserva. null en origen,
# tamanio o gramosCafe los borra (para pasar un café a pastelería).
# { "activo": true } reactiva un producto dado de baja.
mutation ActualizarProducto($id: ID!, $cambios: CambiosProducto!) {
  actualizarProducto(id: $id, cambios: $cambios) { id nombre precio activo }
}
# variables: { "id": "19", "cambios": { "precioBase": 2800 } }  → muffin a $2.800

# Baja lógica (activo: false): sale del menú, los pedidos viejos lo siguen
# nombrando. Repetirla no da error.
mutation EliminarProducto($id: ID!) {
  eliminarProducto(id: $id) { id activo }
}
```

| Caso | `errors[0].extensions.code` |
|---|---|
| Sin sesión | `UNAUTHENTICATED` |
| Rol que no es admin (aunque el producto no exista) | `FORBIDDEN` |
| Id inexistente o inválido | `NOT_FOUND` |
| Dato fuera de rango, incoherente con el tipo o nombre repetido (sin distinguir mayúsculas) | `BAD_USER_INPUT` |

Para conectar el panel (`admin.js`) con `consultar()`:

```js
var OP_CREAR_PRODUCTO = 'mutation CrearProducto($datos: ProductoNuevo!) { crearProducto(datos: $datos) { id nombre tipo precio activo } }';
var OP_ACTUALIZAR_PRODUCTO = 'mutation ActualizarProducto($id: ID!, $cambios: CambiosProducto!) { actualizarProducto(id: $id, cambios: $cambios) { id nombre precio activo } }';
var OP_ELIMINAR_PRODUCTO = 'mutation EliminarProducto($id: ID!) { eliminarProducto(id: $id) { id activo } }';
```

### Reglas de negocio

`total de un pedido = Σ (calcularPrecio(producto) × cantidad)`
`calcularPrecio = gramos × precioPorGramo + precioBase`

Precio por gramo: Brasil 140 · Colombia 180 · Etiopía 240.
Precio base: espresso 2500 · filtrado 3200 · muffin 2500 · torta 4200.

El catálogo son **20 productos**: 9 espressos + 9 filtrados + 2 de pastelería.

---

## 5. Las fallas que hay que encontrar

Están alineadas con las planillas de seguridad del apunte y con OWASP Top 10.
La tabla es un resumen; el **inventario detallado con archivo y línea** está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md).

| # | Falla | Dónde | Control del checklist |
|---|---|---|---|
| 1 | **Inyección SQL** en el login | `services/usuarios.service.ts` | SQLI-01/02 |
| 2 | **Inyección SQL** en los filtros del catálogo | `services/catalogo.service.ts` | SQLI-01/02 |
| 3 | **Inyección SQL** en el filtro por mesa | `services/pedidos.service.ts` | SQLI-01/02 |
| 4 | **Inyección SQL** en el reporte por origen | `services/reportes.service.ts` | SQLI-01/02 |
| 5 | **XSS reflejado** en el buscador y en los mensajes de error | `public/js/app.js`, `routes/` | XSS-01/02 |
| 6 | **XSS almacenado** en las reseñas | `public/js/app.js` | XSS-01/02 |
| 7 | **XSS de DOM** en el panel | `public/js/admin.js` | XSS-01 |
| 8 | **CSRF** en todos los formularios que cambian estado | `routes/` | CSRF-01/02 |
| 9 | **Validación débil**: cantidades negativas, sin límites | `services/pedidos.service.ts` | VAL-01/02/03 |
| 10 | **Subida de archivos sin restricciones** (ni extensión, ni MIME, ni tamaño) | `routes/admin.routes.ts` | VAL-04/05 |
| 11 | **Contraseñas en texto plano** | `services/usuarios.service.ts`, `inicializar.ts` | AUTH-01/02/03 |
| 12 | **Sin protección contra fuerza bruta** | `routes/auth.routes.ts` | AUTH-04 |
| 13 | **Cookie de sesión sin HttpOnly/Secure/SameSite** | `middleware/sesion.ts` | AUTH-05/06 |
| 14 | **ID de sesión predecible** (contador) | `middleware/sesion.ts` | AUTH-07/08 |
| 15 | **Sesiones que nunca expiran** | `middleware/sesion.ts` | AUTH-09/10 |
| 16 | **Logout que no invalida la sesión en el servidor** | `routes/auth.routes.ts` | AUTH-11 |
| 17 | **Enumeración de usuarios** en el login | `routes/auth.routes.ts` | AUTH-12 |
| 18 | **Autorización ausente**: cualquier usuario entra al panel | `routes/admin.routes.ts` | AUTH-14 |
| 19 | **Escalada de privilegios**: cualquiera se cambia el rol a admin | `routes/admin.routes.ts` | AUTH-15 |
| 20 | **Inyección de comandos** en "probar conexión" | `graphql/resolvers/Mutation.ts`, `services/conexion.service.ts` | CMD-01/02/03 |
| 21 | **Exposición de secretos** por `/api/_diagnostico` | `routes/debug.routes.ts` | CFG-03/04 |
| 22 | **Stack traces al cliente** | `middleware/errores.ts` | VAL-06 |
| 23 | **Sin cabeceras de seguridad** (helmet, CSP) | `app.ts` | XSS-03 / CFG-01 |
| 24 | **Base de datos sin contraseña y con el superusuario** | `docker-compose.yml` | SQLI-03/05 |

Los detalle de cada falla, cómo observarlas **sin automatizar** y cómo
corregirlas están en:

- **[`VULNERABILIDADES.md`](VULNERABILIDADES.md)** — **catálogo completo** con la
  ubicación exacta (archivo y línea) de las 28 fallas, por qué ocurre cada una,
  cómo se observa a mano y qué control del checklist cubre.
- **[`GUIA-PRACTICA.md`](GUIA-PRACTICA.md)** — para los alumnos.


Cada falla de la tabla tiene además **un test que la detecta** en
`npm run test:seguridad`. El mapeo falla → test está en
[`VULNERABILIDADES.md`](VULNERABILIDADES.md) (columna *Test que la detecta*).

---

## 6. Reglas de la práctica

El apunte es explícito: **se observa y se defiende, no se automatiza**.

- Todo se hace **contra la instalación local** (`localhost`). Nunca contra sistemas ajenos.
- **No se escriben scripts que automatiquen ataques** (ni de fuerza bruta, ni de CSRF).
  La observación es manual, desde la interfaz.
- Cada práctica va acompañada de una **reflexión**: ¿qué habría que cambiar en un
  proyecto real para que esto no pasara?

---

## 7. Entregables del alumno

Copiar el link del repositorio en [`Documento de Google Sheet`](https://docs.google.com/spreadsheets/d/1pDqMmQXn5BgECrv8xF_jXD2uE_Iyz9xq38HmnOxnvBU/edit?gid=0#gid=0).
Link al video explicativo del proyecto: https://youtu.be/xjLOewTOAA4.