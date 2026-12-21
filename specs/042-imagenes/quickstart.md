# Quickstart: validar 042 · Subida de imágenes del panel

Contrato: [contracts/imagenes.http.md](contracts/imagenes.http.md).

## Sin base de datos

```bash
npm run typecheck
npm test                 # tests/integration/imagenes-subida-http.test.ts (CA-1 a CA-4),
                         # tests/integration/imagenes-ruta-vieja.test.ts (CA-19, CA-20)
                         # y tests/unit/front/{graphql,admin}-subida.test.ts (CA-21 a CA-24)
npx vitest run tests/seguridad   # tests/seguridad/imagenes-{validacion,permisos,servido}.test.ts
                                 # (CA-5 a CA-12, CA-13 a CA-18, CA-25)
npm run check:security   # VAL-04 y VAL-05 en ✔, sin ✘ críticos
```

## Con PostgreSQL (dentro de Docker)

```bash
docker compose up -d --build
docker compose restart app   # después de editar tests desde el host: si no, el contenedor ve la copia vieja
docker compose exec app npm run test:seguridad   # suma tests/subidas-regresion.test.ts
docker compose exec app npm run test:todo
```

## A mano, en el panel

1. Entrar a `http://localhost:8080/admin.html` como `admin`.
2. "Subir imagen" → elegir un PNG RGB de menos de 2 MB → "Subir archivo". Se ve "Archivo
   subido a /uploads/<uuid>.png"; esa dirección abre la imagen (CA-21).
3. Elegir un `.html` renombrado a `.png` → se ve "No se pudo subir: Sólo se aceptan PNG
   válidos de hasta 2 MB." (CA-22).
4. Pulsar "Subir archivo" sin elegir nada → "Elegí un archivo primero." (CA-23).
5. En las herramientas del navegador, la petición va a `POST /api/admin/imagenes` con la
   cabecera `X-CSRF-Token`; ninguna va a `/api/admin/subir-archivo`.

## Resultado esperado

- Todas las corridas en verde y `check:security` sin ✘ críticos.
- `grep -rn "subir-archivo" src tests` no encuentra nada en `src/`; en `tests/` solo aparece
  en los tests que verifican el 404 o que el panel ya no la usa.
