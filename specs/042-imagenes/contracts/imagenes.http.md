# Contrato REST: `POST /api/admin/imagenes`

Única ruta de subida (constitución III). Reemplaza a `POST /api/admin/subir-archivo`, que se
borra. El pedido y la respuesta son los mismos que hoy; solo cambia la ruta.

## Pedido

```http
POST /api/admin/imagenes
Content-Type: application/json
Cookie: sid=<sesión de admin>
X-CSRF-Token: <token de GET /api/csrf-token, pedido con esa sesión>

{ "nombre": "foto.png", "contenidoBase64": "<PNG en base64 estricto>" }
```

- Cuerpo de hasta 3 MB (solo esta ruta; el resto de `/api` sigue en 1 MB).
- Reglas de `nombre` y `contenidoBase64`: ver [data-model.md](../data-model.md).

## Respuestas

| Estado | Cuerpo | Cuándo | CA |
|---|---|---|---|
| 200 | `{ "mensaje": "Archivo subido.", "url": "/uploads/<uuid>.png", "bytes": <n> }` | PNG válido | CA-1 a CA-3 |
| 400 | `{ "error": "Falta el archivo." }` | falta `nombre` o `contenidoBase64` | CA-5 |
| 400 | `{ "error": "Sólo se aceptan PNG de hasta 2 MB." }` | nombre, extensión o largo del base64 inválidos | CA-6, CA-7, CA-10, CA-12 |
| 400 | `{ "error": "Sólo se aceptan PNG válidos de hasta 2 MB." }` | base64 o PNG inválido | CA-7 a CA-11, CA-12 |
| 401 | `{ "error": "Necesitás iniciar sesión." }` | sin sesión (con token de visitante) | CA-13 |
| 403 | `{ "error": "No tenés permisos para esta operación." }` | sesión de cliente, mozo o barista | CA-14 |
| 403 | `{ "error": "Token CSRF inválido o ausente." }` | sin token, mal formado o anónimo tras el login | CA-15, CA-16 |
| 403 | `{ "error": "Origen de petición no permitido." }` | `Origin`/`Referer` de otro sitio | CA-17 |
| 413 | `{ "error": "La solicitud es demasiado grande." }` | cuerpo de más de 3 MB | — |
| 500 | `{ "error": "Error interno del servidor." }` | error inesperado al guardar (por ejemplo, UUID repetido) | Edge Cases; CA-3 verifica que no se reemplaza nada |

Orden de los controles: tope del cuerpo → CSRF → sesión → rol → validación (CA-18).

## Ruta borrada

| Pedido | Estado | CA |
|---|---|---|
| `POST /api/admin/subir-archivo` con sesión admin y token válido | 404 `{ "error": "Ruta no encontrada." }` | CA-19 |
| Cualquier ruta que no sea `/api/admin/imagenes`, cuerpo de más de 1 MB | 413 | CA-20 |

## Imágenes servidas: `GET /uploads/<archivo>`

Sin cambios. Cabeceras: `X-Content-Type-Options: nosniff` y
`Content-Security-Policy: sandbox`; además `Content-Disposition: attachment` si la extensión
no es `.png` (CA-4, CA-25).
