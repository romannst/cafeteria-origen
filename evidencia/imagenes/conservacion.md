# 042 · Tests de conservación: pruebas de mutación

Los tests de US2, US3 y US6 fijan protecciones que ya existían, así que nacen en verde y no
tienen commit en rojo (research R6). Para mostrar que detectan una regresión, se rompió a
propósito cada protección, se corrió el test, se revirtió con `git checkout -- <archivo>` y
se comprobó que `git diff src/` quedaba vacío. Ningún cambio roto se commiteó.

Base: `7e21184 feat: 042 subida por /api/admin/imagenes (verde)`, 2026-12-19. Con `src/`
intacto, `npx vitest run tests/seguridad/imagenes-*.test.ts` da 15/15 antes y después de
las mutaciones.

| # | Tarea | Test | Mutación (temporal) | Resultado | Fallan |
|---|---|---|---|---|---|
| 1 | T013 | `tests/seguridad/imagenes-validacion.test.ts` | `src/validacion-archivo.ts`: `imagenPng` devuelve los datos sin llamar a `pngValido` | 3 fallan, 5 pasan | CA-9 (`texto`: 200 en vez de 400), CA-11 (`4097 de ancho`: 200), CA-12 (`marca-contenido.png`: 200) |
| 2 | T013 | ídem | `src/validacion-archivo.ts`: se saca `datos.length <= MAX_BYTES` (tope de 2 MB decodificado) | 1 falla, 7 pasan | CA-10 (`2 MB + 1`: 200 en vez de 400) |
| 3 | T015 | `tests/seguridad/imagenes-permisos.test.ts` | `src/routes/admin.routes.ts`: se comenta `router.use(requiereRol(...ROLES_ADMIN))` | 2 fallan, 4 pasan | CA-14 (`cliente`: 200 en vez de 403), CA-18 (`cliente`: 400 en vez de 403) |
| 4 | T015 | ídem | `src/app.ts`: se comenta `app.use('/api', protegerCsrf)` | 4 fallan, 2 pasan | CA-15 (`sin token`: 200 en vez de 403), CA-16 (200 en vez de 403), CA-17 (200 en vez de 403), CA-18 (`admin sin token`: 400 en vez de 403) |
| 5 | T021 | `tests/seguridad/imagenes-servido.test.ts` | `src/app.ts`: se comenta `res.setHeader('Content-Disposition', 'attachment')` en `setHeaders` | 1 falla | CA-25 (`content-disposition`: `undefined` en vez de `attachment`) |

CA-13 (sin sesión → 401) no tiene mutación propia: T015 no la pide. Sacar solo
`router.use(requiereSesion)` tampoco lo rompería, porque `requiereRol` también responde 401
cuando no hay usuario.

Después de cada mutación:

```
$ git checkout -- <archivo de src/>
$ git diff src/
(sin salida)
```
