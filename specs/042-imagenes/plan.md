# Implementation Plan: Subida de imágenes del panel

**Branch**: `spec/castellini-042-imagenes` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/042-imagenes/spec.md`

## Summary

`POST /api/admin/subir-archivo` pasa a `POST /api/admin/imagenes`, la ruta REST que nombran la
consigna y la constitución III, y la vieja se borra (404, como en la 040). El cambio de
conducta:

- `src/routes/admin.routes.ts:143`: `router.post('/subir-archivo'` → `router.post('/imagenes'`.
- `src/app.ts:37`: el `express.json({ limit: '3mb' })` pasa a `/api/admin/imagenes`.
- `src/public/js/graphql.js`: función nueva `window.subirImagen(nombre, contenidoBase64)`,
  que pide el token CSRF y hace el `POST /api/admin/imagenes`
  ([contracts/cliente-subida.md](contracts/cliente-subida.md), research R9).
- `src/public/js/admin.js:352`: `subirArchivo` deja `postJSON('/admin/subir-archivo'` y usa
  `subirImagen`.

Sesión, rol, CSRF, validación PNG, nombre UUID y servido de `/uploads` no cambian; los
fijan tests nuevos sin base (Vitest) y los heredados, que pasan a la ruta nueva sin perder
casos. El código sale de `feat/castellini-040-administracion` (PR #15), no de `master`, y va
**después del PR #14** (`feat/strizzi-graphql-cliente`), porque `subirImagen` se suma a su
`graphql.js` (research R1). Las líneas citadas son de esas ramas.

## Technical Context

**Language/Version**: TypeScript 5 (`strict`), Node 22; `admin.js` es JavaScript plano del
navegador

**Primary Dependencies**: Express 4 (`express.json`, `express.static`), `node:crypto`
(`randomUUID`), `node:zlib` (validación PNG existente). Sin dependencias nuevas.

**Storage**: archivos en `config.uploadsDir` (`UPLOADS_DIR`); sin cambios en PostgreSQL ni en
`schema.graphql`

**Testing**: Vitest + Supertest sobre la app real con `usuarios.service` mockeado (sin base);
`node:test` heredados con base, dentro de Docker; `check:security`

**Target Platform**: servidor Linux en Docker (`docker compose`)

**Project Type**: web-service con front estático

**Performance Goals**: N/A (misma subida que hoy)

**Constraints**: cuerpo de hasta 3 MB solo en la ruta de imágenes y 1 MB en el resto; VAL-04 y
VAL-05 buscan la validación en `src/routes/admin.routes.ts`

**Scale/Scope**: 1 ruta renombrada, 1 función nueva del cliente, 4 archivos de código, 25 CA

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumple | Cómo |
|---|---|---|
| I. Tipado estricto | ✔ | Sin `any`; la ruta ya está tipada. No hay cambios de esquema ni de codegen. |
| II. Spec antes que código, test antes que implementación | ✔ | CA-1 a CA-25 en Dado/Cuando/Entonces; cada test empieza con su CA y todos van en el PR (todas las fases). Commits `test: 042 … (rojo)` → `feat: 042 … (verde)`. Los tests heredados cambian de ruta en el commit en rojo, justificado por FR-002/CA-19 (research R8). Los tests que ya pasan antes del cambio son de conservación (research R6). |
| III. GraphQL es otra puerta al mismo dominio | ✔ | La subida queda en `POST /api/admin/imagenes`, una de las dos rutas REST permitidas; la otra ruta se borra. |
| IV. Seguridad sin regresiones | ✔ | No se toca ningún control. `test:seguridad` suma la batería de subidas (research R8) y un archivo Vitest nuevo; `check:security` sin ✘ críticos (VAL-04/VAL-05 siguen en `admin.routes.ts`, research R3). El front muestra con `textContent`. |
| V. Errores con `extensions.code` | N/A | Aplica a `/graphql`. La ruta REST conserva estados HTTP y `{ error }` en castellano (spec, Assumptions). |
| Restricción: `graphql.js` es el único archivo que hace `fetch` | ✘ justificado (sólo lo preexistente) | La subida pasa a `window.subirImagen` en `graphql.js` y sale de `api()` (research R9). En `admin.js` sigue el `fetch` de `api()` para las rutas REST que todavía no se migran y no son de esta spec. La 042 no agrega `fetch` en `admin.js`: le quita uno. Ver Complexity Tracking. |

Re-check después del diseño: queda una violación preexistente, ya sin la subida, justificada
en Complexity Tracking.

## Project Structure

### Documentation (this feature)

```text
specs/042-imagenes/
├── spec.md
├── plan.md               # este archivo
├── research.md           # R1–R10
├── data-model.md         # reglas del pedido y del PNG
├── quickstart.md
├── contracts/
│   ├── imagenes.http.md  # POST /api/admin/imagenes, ruta borrada, /uploads
│   └── cliente-subida.md # window.subirImagen en graphql.js
├── checklists/
│   └── requirements.md
└── tasks.md              # /speckit-tasks
```

### Source Code (repository root)

```text
src/
├── app.ts                       # línea 37: tope de 3 MB → /api/admin/imagenes
├── routes/admin.routes.ts       # línea 143: /subir-archivo → /imagenes (+ comentario, línea 130)
├── validacion-archivo.ts        # sin cambios
└── public/js/
    ├── graphql.js               # + window.subirImagen (contracts/cliente-subida.md)
    └── admin.js                 # línea 352: subirArchivo usa subirImagen

tests/
├── helpers-png.ts                              # NUEVO: arma PNG de prueba
├── helpers-imagenes.ts                         # NUEVO: sesión, token y subida con Supertest
├── integration/imagenes-subida-http.test.ts    # NUEVO, US1 (npm test): CA-1–4
├── integration/imagenes-ruta-vieja.test.ts     # NUEVO, US4 (npm test): CA-19, CA-20
├── seguridad/imagenes-validacion.test.ts       # NUEVO, US2 (test:seguridad): CA-5–12
├── seguridad/imagenes-permisos.test.ts         # NUEVO, US3 (test:seguridad): CA-13–18
├── seguridad/imagenes-servido.test.ts          # NUEVO, US6 (test:seguridad): CA-25
├── unit/front/graphql-subida.test.ts           # NUEVO, US5 (npm test): subirImagen, CA-21, CA-22, CA-24
├── unit/front/admin-subida.test.ts             # NUEVO, US5 (npm test): admin.js, CA-21–24
├── subidas-regresion.test.ts               # heredado: ruta nueva + 404 de la vieja
└── seguridad.test.ts                       # heredado: ruta nueva (líneas 413 y 435)

package.json                     # test:seguridad suma tests/subidas-regresion.test.ts
scripts/check-security.ts        # sin cambios de patrón; se verifica VAL-04/VAL-05
INFORME-SEGURIDAD.md             # nota: la ruta del TP4 pasó a /api/admin/imagenes
informe/SEGURIDAD-GRAPHQL.md     # sección "rutas REST quitadas": suma subir-archivo
evidencia/imagenes/              # salidas de las corridas
```

**Structure Decision**: proyecto único existente; no se crean carpetas en `src/`. Los tests
nuevos siguen las carpetas de AGENTS.md (`integration/`, `seguridad/`, `unit/front/`).

## Riesgos

- **Conflictos con el PR #15** si se parte de `master` → partir de la rama de la 040 (R1).
- **Empezar antes del PR #14**: `subirImagen` se escribiría sobre el `graphql.js` viejo y
  chocaría con el contrato nuevo (`operationName`, `RED`, `CLIENTE`). El código empieza con
  el PR #14 en `tp-final` (R1, T001).
- **Romper `consultar` al editar `graphql.js`**: correr también
  `tests/unit/graphql-cliente.test.ts` del PR #14 en el rojo y en el verde de la fase 6.
- **Olvidar el tope de `app.ts`**: la ruta nueva respondería 413 a PNG de más de ~750 KB. Lo
  detecta CA-20 (PNG de 1,5 MB aceptado) en `imagenes-ruta-vieja.test.ts`.
- **Refactor tentador de la validación duplicada**: deja VAL-04/VAL-05 en ✘ crítico (R3).
- **CA-13 mal armado**: sin token de visitante el rechazo es 403 de CSRF, no 401 (R6).
- **Contenedor con tests viejos** tras editar desde el host: `docker compose restart app`
  antes de los heredados.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| `admin.js` sigue haciendo `fetch` (en `api()`) para las rutas REST que todavía no se migran, y la constitución dice que solo `graphql.js` hace `fetch`. Son, en la rama de la 040: `GET /api/pedidos`, `GET /api/productos`, `POST`/`PUT`/`DELETE /api/admin/productos`, `POST /api/admin/cambiar-contrasena` y `GET /api/_diagnostico`. La subida ya no está en esta lista: pasa a `subirImagen` en `graphql.js` (research R9). | Esas rutas no son de esta spec: cada una sale de `admin.js` cuando su spec la migre a GraphQL o la borre. La 042 no agrega ningún `fetch` en `admin.js` y le quita el de la subida. | Migrarlas en la 042 mezcla en un PR de imágenes cambios de productos, pedidos y contraseña, con sus propios CA. Moverlas a `graphql.js` como funciones REST sueltas lo convierte en un cliente REST genérico para rutas que van a desaparecer. Cuando salga la última, se borran `api()`, `postJSON`, `putJSON` y esta fila. |
