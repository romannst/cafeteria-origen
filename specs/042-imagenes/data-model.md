# Data Model: 042 · Subida de imágenes del panel

Sin cambios en la base ni en `schema.graphql`. Las imágenes son archivos en
`config.uploadsDir` (variable `UPLOADS_DIR`, por defecto `uploads/` en la raíz del proyecto).
Las reglas son las que ya aplican `admin.routes.ts` e `imagenPng` (`src/validacion-archivo.ts`);
esta funcionalidad no las cambia.

## Pedido de subida (cuerpo JSON)

| Campo | Regla | CA |
|---|---|---|
| `nombre` | texto, obligatorio; igual a su `basename` POSIX y win32 (sin `/` ni `\`); extensión `.png` sin distinguir mayúsculas; hasta 120 caracteres. Solo se usa para validar. | CA-5 a CA-7 |
| `contenidoBase64` | texto, obligatorio; base64 estricto (`^(?:[A-Za-z0-9+/]{4})*(?:…==\|…=)?$`, sin espacios ni prefijo `data:`); hasta `ceil(2 MB / 3) × 4` caracteres; decodificado, hasta 2 MB (`MAX_BYTES`). | CA-5, CA-8, CA-10 |

## Contenido PNG aceptado

- Firma PNG; cada bloque con largo válido, tipo de 4 letras y CRC correcto.
- `IHDR` primero, de 13 bytes: ancho y alto entre 1 y 4096; profundidad 8; color 2 (RGB) o 6
  (RGBA); compresión, filtro y entrelazado en 0; imagen descomprimida de hasta 16 MB.
- Al menos un `IDAT`; los datos descomprimidos miden exactamente `alto × (1 + ancho × canales)`
  y cada línea usa un filtro de 0 a 4.
- `IEND` vacío y último byte del archivo.
- Otros bloques permitidos: `PLTE`, `tRNS`, `gAMA`, `sRGB`, `pHYs`, `cHRM`, `iCCP`. Cualquier
  otro se rechaza.

(CA-9, CA-11)

## Imagen subida

| Atributo | Valor | CA |
|---|---|---|
| nombre en disco | `randomUUID()` + `.png`, escrito con `flag: 'wx'` (falla si existe) | CA-2, CA-3 |
| dirección | `/uploads/<nombre en disco>` | CA-1 |
| bytes | largo del PNG decodificado | CA-1 |

No tiene estados ni relaciones: no se asocia a productos, no se lista ni se borra.
