# Plan 005 — Profundidad

- Regla de validación `reglaLimiteProfundidad(max)` en `seguridad.ts`, registrada en `reglasDeSeguridad()` → `validationRules`.
- Altura calculada recursivamente: campo = `1 + altura(hijos)`; fragmento en línea = altura de su contenido; fragmento con nombre = altura memorizada por nombre.
- Error con `extensions.code = TOO_MANY_REQUESTS`; `formatearError` lo conserva (CA-8 de la spec 001).
- Alternativa descartada: `graphql-depth-limit` (sin tipos propios y sin memo de fragmentos).
