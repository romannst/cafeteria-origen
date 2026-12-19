# Research: 042 · Subida de imágenes del panel

Base de código: rama `feat/castellini-040-administracion` (PR #15, `02a6ab6`). Las líneas
citadas son de esa rama, no de `master`.

## R1. De qué rama sale el código

- **Decisión**: la rama `feat/castellini-042-imagenes` se crea desde
  `feat/castellini-040-administracion`. Si el PR #15 ya se integró a `tp-final`, se crea desde
  `tp-final` (el resultado es el mismo).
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

- **Decisión**: en `admin.js:352` solo cambia la URL: `postJSON('/admin/subir-archivo', …)` →
  `postJSON('/admin/imagenes', …)`. `api()` ya pide el token CSRF, `feedback()` usa
  `textContent` y el aviso "Elegí un archivo primero." ya existe.
- **Constitución**: dice que `graphql.js` es el único archivo que hace `fetch`. `admin.js`
  ya lo hace en `api()` para las rutas REST que siguen vivas en la rama de la 040. La 042 no
  agrega `fetch`; queda como violación preexistente, justificada en plan.md (Complexity
  Tracking).
- **Test**: no hay DOM en Vitest (`environment: 'node'`, sin jsdom). Se sigue el patrón de
  `tests/unit/front/admin-panel.test.ts`, que lee `admin.js` como texto, en un archivo propio
  `tests/unit/front/admin-subida.test.ts`: `subirArchivo` usa
  `postJSON('/admin/imagenes'`, no queda ninguna mención de `subir-archivo`, los mensajes
  pasan por `feedback` y no hay `innerHTML` (CA-21 a CA-24).
- **Alternativa**: agregar jsdom para probar el formulario (rechazada: dependencia nueva para
  un cambio de una línea).

## R10. Documentación

- `INFORME-SEGURIDAD.md:751,759` cita la ruta vieja como evidencia del TP4: no se reescribe
  (es historia); se agrega una nota de que la ruta pasó a `/api/admin/imagenes` en la 042.
- `informe/SEGURIDAD-GRAPHQL.md`: una línea en la sección de rutas REST que quedan.
- `evidencia/imagenes/`: salidas de `typecheck`, `npm test`, `test:seguridad` y
  `check:security`, como hizo la 040.
