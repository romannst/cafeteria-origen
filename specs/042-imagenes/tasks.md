---

description: "Tareas de 042 · Subida de imágenes del panel"
---

# Tasks: Subida de imágenes del panel

**Input**: Design documents from `/specs/042-imagenes/`

**Prerequisites**: plan.md, spec.md, research.md, data-model.md, contracts/imagenes.http.md,
contracts/cliente-subida.md, quickstart.md

**Tests**: pedidos (TDD, constitución II). Cada test empieza con su CA, por ejemplo
`CA-19: con sesión admin, POST /api/admin/subir-archivo responde 404`. Un archivo de test
por historia.

**Organization**: por historia. US1 y US4 van en la misma fase porque las dos salen del mismo
cambio: renombrar la ruta crea la nueva y borra la vieja a la vez, así que los tests de US4
tienen que estar en rojo antes de ese cambio.

**Commits**: cada tarea de cierre dice qué commit corresponde. No se hace ningún commit al
generar este archivo. Formato de la constitución: `test: 042 … (rojo)` → `feat: 042 …
(verde)`; `chore:` y `docs:` aparte. Trailer `Co-Authored-By` en los commits del agente.

**Base**: el código sale de `feat/castellini-040-administracion` (PR #15) y va **después
del PR #14** (`feat/strizzi-graphql-cliente`): ninguna tarea de código empieza hasta que el
PR #14 esté en `tp-final` (research R1). Las líneas citadas son de esas ramas.

## Format: `[ID] [P?] [Story] Description`

- **[P]**: puede hacerse en paralelo (otro archivo, sin depender de tareas pendientes)
- **[Story]**: historia de spec.md (US1…US6)

---

## Phase 1: Setup

**Purpose**: rama y línea de base

- [x] T001 Con el PR de la spec 042 aprobado **y el PR #14 integrado a `tp-final`**, crear
  la rama `feat/castellini-042-imagenes`: desde `tp-final` si el PR #15 también se integró; si
  no, desde `origin/feat/castellini-040-administracion` con `git merge origin/tp-final` para
  traer el PR #14. Correr `npm ci` y confirmar que coinciden con el plan:
  `src/routes/admin.routes.ts:143` (`router.post('/subir-archivo'`), `src/app.ts:37`
  (`express.json({ limit: '3mb' })` en `/api/admin/subir-archivo`),
  `src/public/js/admin.js:352` (`postJSON('/admin/subir-archivo'`) y que
  `src/public/js/graphql.js` es el del PR #14 (`operationName`, `RED`, `CLIENTE`) y existe
  `tests/unit/graphql-cliente.test.ts`. Si cambiaron, actualizar las líneas en plan.md antes
  de seguir.
- [x] T002 Guardar la línea de base en `evidencia/imagenes/linea-base.txt`: `npm run
  typecheck`, `npm test`, `npm run check:security` y, dentro de Docker,
  `docker compose exec app npm run test:seguridad` (antes, `docker compose restart app`).

---

## Phase 2: Foundational

**Purpose**: helpers que usan todos los tests nuevos. Sin ellos no empieza ninguna historia.

- [x] T003 [P] Crear `tests/helpers-png.ts` (sin `any`): `crc32`, `bloque(tipo, datos)` y
  `pngDePrueba(opciones)` que arma un PNG con su CRC. Las opciones son ancho, alto, tipo de
  color, profundidad, entrelazado, bloque extra, bytes después de `IEND` y tamaño exacto en
  bytes. El tamaño exacto se logra con píxeles al azar (para que no comprima) más un bloque
  `iCCP` de relleno, que está en la lista blanca. Devuelve `Buffer`; `aBase64(buffer)` aparte. Tomar `crc32` y `chunk` de `tests/subidas-regresion.test.ts`. Debe cubrir cada
  regla de data-model.md "Contenido PNG aceptado".
- [x] T004 [P] Crear `tests/helpers-imagenes.ts` para Supertest sobre la app real
  (`src/app.ts`), siguiendo `tests/integration/sesion-http.test.ts`:
  `agenteCon(rol | null)` inicia sesión por `POST /graphql` con `LOGIN` de
  `tests/helpers-graphql.ts` (el archivo de test mockea `usuarios.autenticar`);
  `tokenCsrf(agente)` llama `GET /api/csrf-token`;
  `subir(agente, cuerpo, { ruta, token, origen })` hace el POST con `X-CSRF-Token` y,
  opcionalmente, `Origin`; `archivosEn(dir)` lista la carpeta.
  Documentar en la cabecera lo que cada archivo de test tiene que hacer por su cuenta, porque
  `vi.hoisted` y `vi.mock` no se pueden compartir:
  - fijar `process.env.UPLOADS_DIR` a una carpeta de `fs.mkdtempSync` dentro de `vi.hoisted`,
    antes de importar la app;
  - `vi.mock('../../src/services/usuarios.service')`;
  - llamar `reiniciarLimitesDeLogin()` en `beforeEach`, como `sesion-http.test.ts`, para que
    los logins repetidos no choquen con el límite de intentos;
  - borrar la carpeta en `afterAll`.

**Checkpoint**: `npm run typecheck` en verde.

---

## Phase 3: US1 (P1) + US4 (P2): la subida cambia de ruta 🎯 MVP

**Goal**: la subida funciona en `POST /api/admin/imagenes` y la ruta vieja deja de existir.

**Independent Test**: como admin, un PNG válido en la ruta nueva responde 200 con
`/uploads/<uuid>.png`, que se puede pedir; el mismo pedido en la ruta vieja responde 404.

### Tests (rojo)

- [x] T005 [P] [US1] Crear `tests/integration/imagenes-subida-http.test.ts` con:
  - **CA-1**: 200 con `mensaje`, `url` y `bytes` igual al largo del PNG;
  - **CA-2**: nombre que cumple data-model.md `Imagen subida.nombre en disco` (UUID `.png`)
    y no contiene nada del nombre enviado;
  - **CA-3**: dos subidas iguales dan dos `url` distintas y dos archivos. Además, con
    `vi.mock('crypto', …)` que conserva el módulo real y fija `randomUUID`, la segunda subida
    no reemplaza el primer archivo (mismo contenido). Que esa segunda subida responda 500
    "Error interno del servidor." sin `url` es el caso borde de error inesperado de la spec;
    se verifica en el mismo test;
  - **CA-4**: `GET` de la `url` con un agente nuevo, sin sesión, responde 200 con `nosniff` y
    CSP `sandbox`.

  Ver `contracts/imagenes.http.md`.
- [x] T006 [P] [US4] Crear `tests/integration/imagenes-ruta-vieja.test.ts` con:
  - **CA-19**: admin con token válido, PNG válido a `/api/admin/subir-archivo` → 404
    "Ruta no encontrada." y sin archivos nuevos;
  - **CA-20**: un PNG válido de unos 1,5 MB (`pngDePrueba` con tamaño objetivo) se acepta en
    `/api/admin/imagenes` (200), y un cuerpo de más de 1 MB a `/api/admin/subir-archivo` y a
    `/api/pedidos` responde 413 "La solicitud es demasiado grande.".
- [x] T007 [US1] Pasar los tests heredados a la ruta nueva sin tocar nada más (research R8).
  - En `tests/subidas-regresion.test.ts`, cambiar los 8 usos de `/api/admin/subir-archivo`
    por `/api/admin/imagenes` y agregar
    `it('CA-19: con sesión admin, POST /api/admin/subir-archivo responde 404')`.
  - En `tests/seguridad.test.ts`, cambiar las líneas 413 y 435.
- [x] T008 [US1] Correr `npm test` y confirmar que fallan CA-1 a CA-4, CA-19 y CA-20 por la
  conducta pendiente (404, 200 o 400 donde se espera otra cosa), no por errores de
  compilación. Guardar la salida en `evidencia/imagenes/rojo-ruta.txt`. Commit:
  `test: 042 subida en /api/admin/imagenes (rojo)`.

### Implementación (verde)

- [x] T009 [US1] En `src/routes/admin.routes.ts:143`, cambiar `router.post('/subir-archivo'`
  por `router.post('/imagenes'` y actualizar el comentario de la línea 130. No tocar el cuerpo
  del handler: la validación previa es la que encuentran VAL-04/VAL-05 (research R3). El
  handler tiene que seguir aplicando, sin cambios, estas reglas de data-model.md:
  - `Pedido de subida.nombre` y `Pedido de subida.contenidoBase64`;
  - "Contenido PNG aceptado", a través de `imagenPng`;
  - `Imagen subida.nombre en disco`, `Imagen subida.dirección` e `Imagen subida.bytes`.
- [x] T010 [US4] En `src/app.ts:37`, cambiar la ruta del `express.json({ limit: '3mb' })` a
  `'/api/admin/imagenes'` (research R4).
- [x] T011 [US1] Correr `npm run typecheck`, `npm test` y, dentro de Docker (después de
  `docker compose restart app`), `node --import tsx --test tests/subidas-regresion.test.ts` y
  `npm run test:seguridad`, todo en verde. Guardar en `evidencia/imagenes/verde-ruta.txt`.
  Commit: `feat: 042 subida en /api/admin/imagenes (verde)`.

**Checkpoint**: MVP. La ruta nueva funciona y la vieja responde 404.

---

## Phase 4: US2 (P1): solo se aceptan PNG válidos

**Goal**: dejar fijada por tests la validación que ya existe (FR-004). No hay código nuevo.

**Independent Test**: cada caso inválido responde 400 con su mensaje fijo y no deja archivos.

- [x] T012 [US2] Crear `tests/seguridad/imagenes-validacion.test.ts`. Cada caso verifica
  400, el mensaje de `contracts/imagenes.http.md` y que `archivosEn(UPLOADS_DIR)` no cambió.
  Los casos:
  - **CA-5**: sin `nombre`, sin `contenidoBase64`, y vacíos.
  - **CA-6**: `prueba.html` y `foto.jpg`.
  - **CA-7**: `../../foto.png`, `..\fuera.png`, `/tmp/foto.png` y un nombre de 121
    caracteres. Aplica data-model.md `Pedido de subida.nombre`; acá se suma el borde: 120
    caracteres se aceptan.
  - **CA-8**: `%%%=`, base64 con espacios y con prefijo `data:`. Aplica data-model.md
    `Pedido de subida.contenidoBase64`.
  - **CA-9**: texto, HTML, solo la firma y un PNG con un byte alterado.
  - **CA-10**: 2 MB + 1 byte; acá se suma el borde de exactamente 2 MB, que se acepta.
  - **CA-11**: una regla de data-model.md "Contenido PNG aceptado" por caso: 4097 px de
    ancho y de alto, 4096×4096 RGB (descomprimido pasa de 16 MB), grises, paleta, 16 bits,
    entrelazado, bytes después de `IEND` y bloque `tEXt`. Los bordes 4096×1 y 1×4096 se
    aceptan.
  - **CA-12**: ningún `error` contiene el nombre ni el contenido enviados.
- [x] T013 [US2] Comprobar que el test detecta una regresión. Cambiar temporalmente
  `imagenPng` en `src/validacion-archivo.ts` para que devuelva los datos sin llamar a
  `pngValido`, correr el archivo y ver fallar CA-9 y CA-11. Revertir con
  `git checkout -- src/validacion-archivo.ts` y anotar el resultado en
  `evidencia/imagenes/conservacion.md`. Commit:
  `test: 042 validación de imágenes (conservación)`. Va sin commit en rojo porque no hay
  conducta pendiente (research R6); se explica en el PR.

---

## Phase 5: US3 (P1): solo un admin y desde el propio sitio

**Goal**: dejar fijados los rechazos de sesión, rol y CSRF sobre la ruta nueva (FR-003).

**Independent Test**: sin sesión, con rol no admin y sin token válido se rechaza, y no se
guarda nada.

- [x] T014 [US3] Crear `tests/seguridad/imagenes-permisos.test.ts` con un PNG válido y estos
  casos (orden de controles en research R6):
  - **CA-13**: sin sesión y con token de visitante → 401 (sin ningún token sería 403 de CSRF,
    que no es este caso);
  - **CA-14**: cliente, mozo y barista → 403 "No tenés permisos para esta operación.";
  - **CA-15**: admin sin token y con token `zz` → 403 "Token CSRF inválido o ausente.";
  - **CA-16**: token pedido antes del login → 403; token pedido después → llega a la
    validación (400 con un archivo inválido);
  - **CA-17**: `Origin: https://otro.example` → 403 "Origen de petición no permitido.";
  - **CA-18**: los casos de CA-13 a CA-17 con un archivo inválido siguen dando 401/403, nunca
    400.

  En todos los casos, sin archivos nuevos.
- [x] T015 [US3] Comprobar que el test detecta una regresión, revirtiendo cada cambio antes
  del siguiente:
  - sacar `router.use(requiereRol(...ROLES_ADMIN))` de `src/routes/admin.routes.ts` → falla
    CA-14;
  - sacar `app.use('/api', protegerCsrf)` de `src/app.ts` → fallan CA-15 a CA-17.

  Anotar en `evidencia/imagenes/conservacion.md`. Commit:
  `test: 042 permisos de la subida (conservación)`.

---

## Phase 6: US5 (P1): el panel sigue subiendo imágenes

**Goal**: el panel sube por `window.subirImagen` de `graphql.js`, que usa la ruta nueva; la
subida sale de `api()`/`postJSON` de `admin.js` (research R9,
`contracts/cliente-subida.md`).

**Independent Test**: desde el panel, un PNG válido muestra su dirección y uno inválido
muestra el error (quickstart.md, "A mano, en el panel").

- [x] T016 [P] [US5] Crear los dos tests del panel (sin DOM; research R9):
  - `tests/unit/front/graphql-subida.test.ts`: carga `src/public/js/graphql.js` en un
    contexto `vm` sin `document` y con `fetch` falso, como `tests/unit/graphql-cliente.test.ts`
    del PR #14, y exige `window.subirImagen`. Casos:
    - **CA-21**: pide `GET /api/csrf-token`; después hace `POST /api/admin/imagenes` con
      `X-CSRF-Token`, `Content-Type: application/json`, `credentials: 'same-origin'` y el
      cuerpo `{ nombre, contenidoBase64 }`; resuelve con el cuerpo del 200 (`url`);
    - **CA-22**: un 400 con `{ error }` rechaza con ese `message` y `codigo`
      `BAD_USER_INPUT`; un 403 rechaza con `FORBIDDEN`; una falla de `fetch` rechaza con
      `RED`; un 400 sin `error` rechaza con "error desconocido" (tabla de estados en
      `contracts/cliente-subida.md`);
    - **CA-24**: lo cumple el contexto sin `document`: si `subirImagen` tocara el DOM, el
      test fallaría.
  - `tests/unit/front/admin-subida.test.ts`: ejecuta `src/public/js/admin.js` en un contexto
    `vm` con un DOM falso (sin jsdom): cada selector devuelve un elemento falso que guarda sus
    listeners, `className` y `textContent`, y registra si se le asigna `innerHTML`.
    `FileReader`, `subirImagen`, `consultar` y `fetch` son falsos y registran sus llamadas. El
    test dispara el `submit` de `#form-upload` y mira lo que hace el panel. Casos:
    - **CA-21**: `subirImagen` recibe el nombre del archivo y el base64 sin el prefijo `data:`;
      `admin.js` no hace `fetch` para subir; con el 200, `#upload-feedback` muestra
      "Archivo subido a <url>" como éxito;
    - **CA-22**: si `subirImagen` rechaza, `#upload-feedback` muestra
      "No se pudo subir: <err.message>" como error;
    - **CA-23**: sin archivo, muestra "Elegí un archivo primero." y no crea `FileReader`, no
      llama `subirImagen` ni hace `fetch`;
    - **CA-24**: un error o una dirección con HTML se muestran como texto en `textContent` y
      no se asigna `innerHTML`.
- [x] T017 [US5] Correr `npx vitest run tests/unit/front/graphql-subida.test.ts
  tests/unit/front/admin-subida.test.ts tests/unit/graphql-cliente.test.ts` y confirmar:
  - fallan CA-21 y CA-22 de los dos archivos nuevos, porque `subirImagen` no existe y
    `admin.js` todavía sube por `api()`;
  - CA-24 también falla en los dos archivos: en `admin-subida.test.ts`, porque el mensaje que
    se muestra viene de `subirImagen`, que el panel todavía no llama, así que
    `#upload-feedback` queda vacío;
  - CA-23 de `admin-subida.test.ts` pasa (conservación);
  - los tests del PR #14 siguen en verde.

  Guardar en `evidencia/imagenes/rojo-panel.txt`. Commit:
  `test: 042 el panel sube con subirImagen (rojo)`.
- [x] T018 [US5] Implementar el panel:
  - en `src/public/js/graphql.js`, agregar `subirImagen` según `contracts/cliente-subida.md`,
    en el mismo IIFE, con `global.subirImagen = subirImagen`. Reusar `errorLocal` y
    `errorDeRed`, no tocar `consultar` ni `nivelSuperior`, no usar `exec(` (CMD-01) y sumar
    `subirImagen` al comentario de cabecera;
  - en `src/public/js/admin.js:352`, cambiar `postJSON('/admin/subir-archivo', …).then(…)`
    por `subirImagen(archivo.name, base64).then(…).catch(…)`, con los mismos mensajes
    ("Archivo subido a …", "No se pudo subir: …"). No tocar `api()`, `postJSON` ni
    `putJSON`: los siguen usando las rutas REST que no son de esta spec (plan.md, Complexity
    Tracking).
- [x] T019 [US5] Correr `npm test` en verde (incluido `tests/unit/graphql-cliente.test.ts`),
  `npm run check:security` sin ✘ críticos y los pasos 1 a 5 de quickstart.md "A mano, en el
  panel" (con `docker compose restart app`). Guardar las capturas en
  `evidencia/imagenes/capturas/`. Commit:
  `feat: 042 el panel sube con subirImagen (verde)`.

---

## Phase 7: US6 (P3): lo que ya estaba en la carpeta no se ejecuta

**Goal**: dejar fijado cómo se sirve `/uploads` (FR-005).

**Independent Test**: un `.html` puesto en la carpeta de imágenes se descarga.

- [x] T020 [P] [US6] Crear `tests/seguridad/imagenes-servido.test.ts` con **CA-25**: escribir
  `<uuid>.html` en la carpeta temporal y pedir `GET /uploads/<uuid>.html` sin sesión. Debe
  responder 200 con `Content-Disposition: attachment`, `Content-Security-Policy: sandbox` y
  `X-Content-Type-Options: nosniff`.
- [x] T021 [US6] Comprobar que el test detecta una regresión. Sacar temporalmente el
  `Content-Disposition` de `setHeaders` en `src/app.ts` → CA-25 falla. Revertir, anotar en
  `evidencia/imagenes/conservacion.md` y hacer el commit
  `test: 042 servido de /uploads (conservación)`.

---

## Phase 8: Polish

- [x] T022 En `package.json`, sumar `tests/subidas-regresion.test.ts` al script
  `test:seguridad` (research R8). Correrlo dentro de Docker. Commit:
  `chore: 042 test:seguridad suma la batería de subidas`.
- [x] T023 [P] Correr `npm run check:security` y confirmar VAL-04 y VAL-05 en ✔ y ningún ✘
  crítico. No se cambian patrones en `scripts/check-security.ts`. Guardar en
  `evidencia/imagenes/verificacion-check-security.txt`.
- [x] T024 [P] Documentar el cambio (research R10).
  - `INFORME-SEGURIDAD.md`: después de las líneas 751 y 759, agregar una nota de que la ruta
    pasó a `POST /api/admin/imagenes` en la 042, sin reescribir la evidencia del TP4.
  - `informe/SEGURIDAD-GRAPHQL.md`: en "Menos superficie: rutas REST quitadas", sumar
    `POST /api/admin/subir-archivo` y los tests que verifican su 404.
  - `specs/010-catalogo-filtros/contracts/cliente-graphql.md`: una línea que diga que
    `graphql.js` expone también `window.subirImagen` y remita a
    `specs/042-imagenes/contracts/cliente-subida.md`. Coordinarla con quien lleva el PR #14
    (research R9).

  Nota: `INFORME-SEGURIDAD.md` no se tocó. Es el informe del TP4, la VUL-12 es de otro integrante y en la review del #20 Román estuvo de acuerdo en dejarla como está. El cambio quedó en `informe/SEGURIDAD-GRAPHQL.md`.

  Commit: `docs: 042 subida en /api/admin/imagenes`.
- [x] T025 Verificación final, con las salidas en `evidencia/imagenes/` (`verificacion-*.txt`):
  - `npm run typecheck`, `npm test`, `npm run check:security`;
  - dentro de Docker, `npm run test:seguridad` y `npm run test:todo`.

  Revisar además `grep -rn "subir-archivo" src tests`: solo puede aparecer en los tests que
  verifican el 404 o que la ruta ya no se usa (T006, T007, T016). Y
  `grep -n "fetch(" src/public/js/admin.js`: solo dentro de `api()`, que usan las rutas de
  Complexity Tracking.
- [x] T026 Marcar las tareas hechas en este archivo y abrir el PR a `tp-final`. En la
  descripción van:
  - el commit en rojo y el verde de cada fase con conducta nueva (T008/T011, T017/T019);
  - por qué US2, US3 y US6 no tienen commit en rojo (research R6), con las mutaciones de
    `evidencia/imagenes/conservacion.md`;
  - el cambio de ruta en los tests heredados (research R8).

---

## Dependencies & Execution Order

- **PR #14 en `tp-final`** → **Setup (T001–T002)** → **Foundational (T003–T004)** →
  historias. Ninguna tarea de código empieza antes del PR #14.
- **Fase 3 (US1+US4)** va primero: es el MVP, y US2, US3 y US6 prueban la ruta nueva, que
  no existe hasta T009.
- **US2, US3 y US6** (fases 4, 5 y 7) dependen solo de la fase 3 y son independientes entre
  sí.
- **US5** (fase 6) es independiente del servidor: puede hacerse en paralelo con la fase 3.
  Para probarla a mano (T019) necesita la fase 3.
- **Polish (T022–T026)** al final; T022 puede ir apenas termina T007.

Dentro de cada fase: test → rojo confirmado (o mutación, si es de conservación) → código →
verde → commit.

## Parallel Opportunities

- T003 y T004.
- T005, T006 y T016: archivos distintos, todos se escriben antes de tocar código.
- Después de T011: T012, T014 y T020 en paralelo (archivos distintos). Las mutaciones (T013,
  T015, T021) van de a una, porque tocan `src/` y se revierten.
- T023 y T024.

### Ejemplo: fase 3

```text
T005 tests/integration/imagenes-subida-http.test.ts   ┐
T006 tests/integration/imagenes-ruta-vieja.test.ts    ├─ en paralelo
T016 tests/unit/front/{graphql,admin}-subida.test.ts (US5) ┘
→ T007 → T008 (rojo) → T009 + T010 → T011 (verde)
```

## Implementation Strategy

1. **MVP**: fases 1 a 3. Con eso la consigna se cumple: la subida está en
   `/api/admin/imagenes` y la vieja no existe. El panel queda roto hasta la fase 6, así que
   **no se integra sin la fase 6**.
2. **PR**: todas las fases (1 a 8). La constitución II pide al menos un test por CA con su
   nombre, así que las fases 4, 5 y 7 (CA-5 a CA-18 y CA-25) no son opcionales.

## Notes

- No se cambia ningún CA ni su número (`specs/042-imagenes/spec.md`).
- Un test que parezca mal se corrige primero en la spec, en un commit propio (constitución
  II). Ningún test se cambia para que pase.
- Los tests heredados con base corren solo en Docker; después de editar tests desde el host,
  `docker compose restart app`.
