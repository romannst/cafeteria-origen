# Implementation Plan: Subida de imágenes del panel

**Branch**: `spec/castellini-042-imagenes` | **Date**: 2026-12-19 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/042-imagenes/spec.md`

## Summary

`POST /api/admin/subir-archivo` pasa a `POST /api/admin/imagenes`, la ruta REST que nombran la
consigna y la constitución III, y la vieja se borra (404, como en la 040). El cambio de
conducta toca tres líneas:

- `src/routes/admin.routes.ts:143`: `router.post('/subir-archivo'` → `router.post('/imagenes'`.
- `src/app.ts:37`: el `express.json({ limit: '3mb' })` pasa a `/api/admin/imagenes`.
- `src/public/js/admin.js:352`: `postJSON('/admin/subir-archivo'` → `postJSON('/admin/imagenes'`.

Sesión, rol, CSRF, validación PNG, nombre UUID y servido de `/uploads` no cambian; los
fijan tests nuevos sin base (Vitest) y los heredados, que pasan a la ruta nueva sin perder
casos. El código sale de `feat/castellini-040-administracion` (PR #15), no de `master`
(research R1). Las líneas citadas son de esa rama.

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

**Scale/Scope**: 1 ruta renombrada, 3 archivos de código, 25 CA

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumple | Cómo |
|---|---|---|
| I. Tipado estricto | ✔ | Sin `any`; la ruta ya está tipada. No hay cambios de esquema ni de codegen. |
| II. Spec antes que código, test antes que implementación | ✔ | CA-1 a CA-25 en Dado/Cuando/Entonces; cada test empieza con su CA y todos van en el PR (todas las fases). Commits `test: 042 … (rojo)` → `feat: 042 … (verde)`. Los tests heredados cambian de ruta en el commit en rojo, justificado por FR-002/CA-19 (research R8). Los tests que ya pasan antes del cambio son de conservación (research R6). |
| III. GraphQL es otra puerta al mismo dominio | ✔ | La subida queda en `POST /api/admin/imagenes`, una de las dos rutas REST permitidas; la otra ruta se borra. |
| IV. Seguridad sin regresiones | ✔ | No se toca ningún control. `test:seguridad` suma la batería de subidas (research R8) y un archivo Vitest nuevo; `check:security` sin ✘ críticos (VAL-04/VAL-05 siguen en `admin.routes.ts`, research R3). El front muestra con `textContent`. |
| V. Errores con `extensions.code` | N/A | Aplica a `/graphql`. La ruta REST conserva estados HTTP y `{ error }` en castellano (spec, Assumptions). |
| Restricción: `graphql.js` es el único archivo que hace `fetch` | ✘ justificado | `admin.js` ya hace `fetch` en `api()` (productos, pedidos, contraseña y subida) en la rama de la 040. La 042 solo cambia la URL de la subida: no agrega `fetch` ni lo agrava. Ver Complexity Tracking y research R9. |

Re-check después del diseño: una violación preexistente, justificada en Complexity Tracking.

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
│   └── imagenes.http.md  # POST /api/admin/imagenes, ruta borrada, /uploads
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
└── public/js/admin.js           # línea 352: URL de la subida

tests/
├── helpers-png.ts                              # NUEVO: arma PNG de prueba
├── helpers-imagenes.ts                         # NUEVO: sesión, token y subida con Supertest
├── integration/imagenes-subida-http.test.ts    # NUEVO, US1 (npm test): CA-1–4
├── integration/imagenes-ruta-vieja.test.ts     # NUEVO, US4 (npm test): CA-19, CA-20
├── seguridad/imagenes-validacion.test.ts       # NUEVO, US2 (test:seguridad): CA-5–12
├── seguridad/imagenes-permisos.test.ts         # NUEVO, US3 (test:seguridad): CA-13–18
├── seguridad/imagenes-servido.test.ts          # NUEVO, US6 (test:seguridad): CA-25
├── unit/front/admin-subida.test.ts             # NUEVO, US5 (npm test): CA-21–24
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
- **Olvidar el tope de `app.ts`**: la ruta nueva respondería 413 a PNG de más de ~750 KB. Lo
  detecta CA-20 (PNG de 1,5 MB aceptado) en `imagenes-ruta-vieja.test.ts`.
- **Refactor tentador de la validación duplicada**: deja VAL-04/VAL-05 en ✘ crítico (R3).
- **CA-13 mal armado**: sin token de visitante el rechazo es 403 de CSRF, no 401 (R6).
- **Contenedor con tests viejos** tras editar desde el host: `docker compose restart app`
  antes de los heredados.

## Complexity Tracking

| Violation | Why Needed | Simpler Alternative Rejected Because |
|-----------|------------|-------------------------------------|
| `admin.js` hace `fetch` (en `api()`) para la subida, y la constitución dice que solo `graphql.js` hace `fetch` | La subida es REST por la constitución III, y `admin.js` ya usa `api()` para las rutas REST que siguen vivas en la rama de la 040 (productos, pedidos, contraseña). La 042 cambia una URL. | Mover la subida a `graphql.js` (`window.subirImagen`) toca el módulo con firma acordada con Persona 2, deja `api()` igual en `admin.js` por las otras rutas y no saca la violación. Cuando la última ruta REST que no es imágenes salga de `admin.js`, la subida puede pasar a `graphql.js`; eso se decide en esa spec o en una enmienda de la constitución que nombre la excepción. |
