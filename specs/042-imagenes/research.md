# Research: 042 · Subida de imágenes del panel

Base de código: rama `feat/castellini-040-administracion` (PR #15, `02a6ab6`). Las líneas
citadas son de esa rama, no de `master`. `graphql.js` se cita de
`origin/feat/strizzi-graphql-cliente` (PR #14, `297e2e6`).

## R1. De qué rama sale el código

- **Decisión**: el código de la 042 va **después del PR #14**
  (`feat/strizzi-graphql-cliente`, contrato del cliente con `operationName`, `RED` y
  `CLIENTE`), porque `subirImagen` se agrega a su `graphql.js` (R9). Al 2026-12-19 el PR #14
  no está en `tp-final` ni en la rama de la 040. La rama `feat/castellini-042-imagenes` se
  crea cuando el PR #14 ya está en `tp-final`:
  - si el PR #15 también se integró, desde `tp-final`;
  - si no, desde `feat/castellini-040-administracion` con `origin/tp-final` mergeado, para
    traer el PR #14.
- **Razón**: la 040 ya cambió los mismos archivos que toca la 042: `src/routes/admin.routes.ts`
  (borró `usuarios` y `probar-conexion`), `src/public/js/admin.js` (el panel pasó a
  `window.consultar`), `src/app.ts` (sacó `reportes`), `tests/seguridad.test.ts` y
  `tests/subidas-regresion.test.ts`. Partir de `master` garantiza conflictos en los cinco.
- **Alternativas**: partir de `master` y resolver conflictos después (rechazada: los
  conflictos caen justo en las líneas de la subida); esperar el merge del PR #15 (posible,
  pero no hace falta para escribir los tests).

## R2. Dónde vive la ruta

- **Decisión**: `router.post('/subir-archivo', …)` (`admin.routes.ts:143`) pasa a
  `router.post('/imagenes', …)` en el mismo archivo, con el mismo cuerpo. Se actualiza el
  comentario de cabecera (`admin.routes.ts:130`).
- **Razón**: es el cambio mínimo. La ruta queda detrás de `router.use(requiereSesion)` y
  `router.use(requiereRol(...ROLES_ADMIN))`, y `/api` ya pasa por `protegerCsrf`
  (`app.ts:63`): los controles de US3 no cambian. Los controles VAL-04 (`extname`) y VAL-05
  (`.length >`) de `check:security` buscan en `src/routes/admin.routes.ts`, así que siguen
  encontrándolos.
- **Alternativas**: mover la ruta a un `imagenes.routes.ts` propio (rechazada: obliga a
  cambiar `archivos` de VAL-04/VAL-05 y no aporta nada); pasar la subida a GraphQL
  (rechazada: la constitución III la deja como REST).

## R3. Validación duplicada en la ruta

- **Decisión**: no se toca. La ruta vuelve a comprobar nombre, extensión y largo del base64
  antes de llamar a `imagenPng` (`src/validacion-archivo.ts`), que repite esos controles.
- **Razón**: esa comprobación previa es la que encuentran VAL-04 y VAL-05; quitarla deja dos
  controles críticos en ✘. Además devuelve el mensaje "Sólo se aceptan PNG de hasta 2 MB."
  que CA-12 fija. Esta funcionalidad no agrega conducta: no hay refactor.
- **Alternativas**: dejar solo `imagenPng` y apuntar VAL-04/VAL-05 a `validacion-archivo.ts`
  (rechazada: cambia mensajes y el checklist sin necesidad; puede ser otra spec).

## R4. Tope del cuerpo (CA-20)

- **Decisión**: `app.use('/api/admin/subir-archivo', express.json({ limit: '3mb' }))`
  (`app.ts:37`) pasa a `'/api/admin/imagenes'`. El `express.json({ limit: '1mb' })` general
  queda igual.
- **Razón**: si no se cambia, la ruta nueva recibe el tope de 1 MB y un PNG de más de unos
  750 KB (≈1 MB en base64) responde 413 en vez de subirse. El tope ampliado vale solo para
  esa ruta: un pedido de más de 1 MB a cualquier otra ruta (incluida la vieja) responde 413
  con "La solicitud es demasiado grande." (`middleware/errores.ts`).
- **Observación**: el cuerpo se lee antes de los controles de CSRF y de sesión, como hoy. No
  cambia con esta funcionalidad.

## R5. Qué responde la ruta vieja (CA-19)

- **Decisión**: no se agrega nada; al borrar la ruta, una petición de admin con token válido
  pasa CSRF, sesión y rol, no encuentra ruta en el router y cae en
  `app.use('/api', rutaNoEncontrada)` → 404 "Ruta no encontrada.". Igual que las rutas que
  borró la 040 (su T048/T066 verifica el 404 con sesión admin).
- Sin sesión responde 401 y con un rol que no es admin, 403, porque el router controla eso
  antes de buscar la ruta. Sin token anti-CSRF responde 403 antes que todo.

## R6. Orden real de los rechazos (US3)

El orden en el servidor es: cuerpo (tope) → CSRF (`/api`) → sesión → rol → ruta →
validación del archivo. Consecuencias para los tests:

- **CA-13** (sin sesión → 401): el test tiene que mandar el token de visitante, como hace el
  panel. Sin ningún token la respuesta es 403 de CSRF, que también es un rechazo pero no es
  el caso del CA.
- **CA-15/16/17**: 403 con "Token CSRF inválido o ausente." u "Origen de petición no
  permitido.".
- **CA-18**: con un archivo inválido, la respuesta es la del permiso o del token, nunca 400.

Varios de estos tests pasan antes del cambio (los rechazos ocurren antes de buscar la ruta).
Son tests de conservación: el commit en rojo falla igual por CA-1 a CA-4, CA-19, CA-20 y
CA-21, que dependen de la conducta pendiente. Así se informa en el PR.

## R7. Tests sin base de datos (Vitest)

- **Decisión**: un archivo por historia, que importa la app real (`src/app.ts`), como
  `tests/integration/sesion-http.test.ts`, con `vi.mock('../../src/services/usuarios.service')`
  para el login por `POST /graphql`, y `UPLOADS_DIR` apuntando a una carpeta temporal
  (`config.uploadsDir` lee la variable al importarse: se fija en `vi.hoisted` antes de
  importar la app).
  - En `tests/integration/` (corren con `npm test`): `imagenes-subida-http.test.ts` (US1,
    CA-1 a CA-4) e `imagenes-ruta-vieja.test.ts` (US4, CA-19 y CA-20).
  - En `tests/seguridad/` (corren con `npm run test:seguridad`):
    `imagenes-validacion.test.ts` (US2, CA-5 a CA-12), `imagenes-permisos.test.ts` (US3,
    CA-13 a CA-18) e `imagenes-servido.test.ts` (US6, CA-25).
  - Lo común va en `tests/helpers-png.ts` y `tests/helpers-imagenes.ts`.
- **Razón**: AGENTS.md regla 7. `crearAppDePrueba` solo monta `/graphql`, así que no sirve
  para una ruta REST. Los PNG de prueba se arman en el test (firma, IHDR, IDAT, IEND con su
  CRC), como hace `subidas-regresion.test.ts`.
- **CA-3 (sin sobrescribir)**: con UUID reales es trivial. Se prueba además forzando el mismo
  UUID dos veces (`vi.mock('crypto', …)` que conserva el resto del módulo): la segunda subida
  responde 500 genérico y el primer archivo queda intacto.
- **Alternativas**: solo tests heredados con base (rechazada: no corren sin Docker y no están
  en `npm test`).

## R8. Tests heredados

- **Decisión**: en `tests/subidas-regresion.test.ts` (8 usos) y `tests/seguridad.test.ts`
  (líneas 413 y 435) se cambia `/api/admin/subir-archivo` por `/api/admin/imagenes`, sin
  quitar ni cambiar ningún otro caso; en `subidas-regresion.test.ts` se agrega el caso "con
  sesión admin, `POST /api/admin/subir-archivo` responde 404". Esos cambios van en el commit
  en rojo y se justifican en la spec (FR-002, CA-19), como pide la constitución II.
- **Decisión**: `tests/subidas-regresion.test.ts` se suma a `npm run test:seguridad`
  (`package.json`), en un commit `chore` propio.
- **Razón**: la constitución IV exige `test:seguridad` en verde en cada PR, y la subida es una
  corrección de seguridad del TP4; hoy esa batería solo corre con `test:todo`. Necesita
  PostgreSQL: se corre dentro de Docker, como el resto de los tests heredados.

## R9. Panel

- **Decisión**: la subida sale de `api()`/`postJSON` de `admin.js` y pasa a una función nueva
  `window.subirImagen(nombre, contenidoBase64)` en `src/public/js/graphql.js`. `subirArchivo`
  (`admin.js:338`) sigue leyendo el archivo con `FileReader` y mostrando los mensajes con
  `feedback()`, pero envía con `subirImagen`. El contrato está en
  [contracts/cliente-subida.md](contracts/cliente-subida.md).
- **Razón**: la constitución dice que `graphql.js` es el único archivo del front que hace
  `fetch`. La 042 toca la subida, así que la saca de `admin.js` en vez de dejarla como
  violación. Las otras rutas REST del panel no son de esta spec y siguen en `api()` (plan.md,
  Complexity Tracking).
- **Contrato del PR #14** (`specs/010-catalogo-filtros/contracts/cliente-graphql.md` y
  `graphql.js` en `origin/feat/strizzi-graphql-cliente`). `subirImagen` lo respeta así:
  - `window.consultar` no cambia de firma ni de conducta: `subirImagen` es una función
    aparte en el mismo IIFE, expuesta como `global.subirImagen`;
  - nunca toca el DOM: devuelve una promesa y la pantalla muestra con `textContent`;
  - rechaza con el mismo error que `consultar` (`errorLocal`: `name` `'ErrorGraphQL'`,
    `message`, `codigo`, `errores: []`), así el panel trata igual los dos;
  - `codigo` `RED` si falla la conexión o la respuesta no es JSON, con el mismo mensaje
    "No se pudo conectar con el servidor.";
  - `credentials: 'same-origin'` y `Content-Type: application/json`, como `consultar`;
  - sin `exec(`: CMD-01 de `check:security` lo busca en `src/`, como avisa el comentario de
    `consultar`.
- **Qué agrega**, porque la ruta es REST y no GraphQL:
  - pide `GET /api/csrf-token` y manda el token en `X-CSRF-Token` (lo que hoy hace `api()`);
  - si el estado no es 2xx, `message` es el `error` del cuerpo y `codigo` sale del estado:
    400 y 413 → `BAD_USER_INPUT`, 401 → `UNAUTHENTICATED`, 403 → `FORBIDDEN`,
    404 → `NOT_FOUND`, 429 → `TOO_MANY_REQUESTS`, otro → `INTERNAL_SERVER_ERROR`;
  - no valida nombre, tipo ni tamaño: eso lo decide el servidor (US2), para no duplicar
    reglas.
- **Documentación del contrato**: el de la 010 dice que `graphql.js` expone
  `window.consultar`. En el PR de código se le suma una línea que remite a
  `contracts/cliente-subida.md`, coordinada con quien lleva el PR #14 (T024).
- **Test**: no hay DOM en Vitest (`environment: 'node'`, sin jsdom). Son dos archivos:
  - `tests/unit/front/graphql-subida.test.ts` carga `graphql.js` en un contexto `vm` sin
    `document` y con `fetch` falso, como `tests/unit/graphql-cliente.test.ts` del PR #14.
    Cubre CA-21 (token, POST a `/api/admin/imagenes`, cuerpo y resultado con `url`), CA-22
    (`message` y `codigo` del rechazo, y `RED`) y CA-24 (no toca el DOM).
  - `tests/unit/front/admin-subida.test.ts` ejecuta `admin.js` en un contexto `vm` con un
    DOM falso: elementos que guardan listeners, `className` y `textContent` y registran si
    se les asigna `innerHTML`, más `FileReader`, `subirImagen`, `consultar` y `fetch` falsos.
    Dispara el `submit` del formulario y prueba la conducta, no el texto del archivo:
    CA-21 (qué recibe `subirImagen`, que no haya `fetch` en `admin.js` y el mensaje de
    éxito), CA-22 (el mensaje de error con `err.message`), CA-23 (sin archivo no lee ni
    envía) y CA-24 (el HTML se muestra como texto, sin `innerHTML`). En el rojo, CA-24
    falló junto con CA-21 y CA-22, porque el mensaje que muestra el panel viene de
    `subirImagen`.
- **Alternativas**:
  - dejar la subida en `postJSON` (rechazada en la review del PR #18: mantenía una violación
    que esta spec puede sacar);
  - mover `api()` entero a `graphql.js` (rechazada: lo convierte en un cliente REST genérico,
    fuera de su contrato, y arrastra rutas que no son de esta spec);
  - agregar jsdom para probar el formulario (rechazada: dependencia nueva, y el contexto `vm`
    ya prueba `graphql.js`).

## R10. Documentación

- `INFORME-SEGURIDAD.md:751,759` cita la ruta vieja como evidencia del TP4: no se reescribe
  (es historia); se agrega una nota de que la ruta pasó a `/api/admin/imagenes` en la 042.
- `informe/SEGURIDAD-GRAPHQL.md`: una línea en la sección de rutas REST que quedan.
- `evidencia/imagenes/`: salidas de `typecheck`, `npm test`, `test:seguridad` y
  `check:security`, como hizo la 040.
