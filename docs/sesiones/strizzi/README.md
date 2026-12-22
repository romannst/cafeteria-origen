# Sesiones de Román Strizzi (specs 010 a 013)

Sesiones con Claude Code de mi parte del TP: catálogo (010), reseñas (011), ABM de productos
(012) y falla 31 (013). Los tres `.txt` son el log tal cual lo exportó Claude Code (`/export`).

El agente me proponía cada paso y yo lo aprobaba, lo corregía o lo frenaba. Abajo está qué pedí en cada sesión, qué revisé y dónde se ve. Las decisiones que tomé yo, también fuera de estas sesiones (reviews y orden de las PRs), están en [`informe/USO-DE-IA.md`](../../../informe/USO-DE-IA.md), en "Mis decisiones".

| Archivo | Tipo (enunciado) | Qué cubre |
|---|---|---|
| [`sesion-especificacion.md`](sesion-especificacion.md) | Especificación | Specs 010 a 013 con Spec-Kit y el análisis con `/speckit-analyze` |
| [`sesion-seguridad-falla-31.txt`](sesion-seguridad-falla-31.txt) | Seguridad | Implementación de la falla 31 (013) |
| [`sesion-tdd-011-resenas.txt`](sesion-tdd-011-resenas.txt) | Implementación con TDD | Reseñas (011) |
| [`sesion-tdd-012-abm.txt`](sesion-tdd-012-abm.txt) | Implementación con TDD | ABM de productos (012) |

## Especificación

Desde la terminal esa sesión se exportó vacía, así que es un extracto de la exportación de la app. Mis mensajes están textuales y, debajo de cada
uno, una nota marcada *(agregada al exportar)* explica qué estaba indicando.

- **Revisé antes de avanzar:** las specs y después los planes,
  contratos y tareas, antes de pasar a implementar.
- **Pedí verificar la coherencia:** acepté correr `/speckit-analyze`, pedí que el agente
  propusiera cada corrección antes de tocar archivos y las aprobé.

## Seguridad: falla 31

El log empieza en medio de la sesión, después de que la conversación se resumió, así que no
tiene mensajes míos: muestra el trabajo del agente sobre la spec que yo había aprobado.

- **El plan se corrigió antes del código** (línea 21): el paso nuevo tenía que ir después de
  `formatearError` para no perder el mensaje de la falla 25.
- **Rojo y verde** (líneas 250 a 300): primero los tests, después el código.
- **Un test de otro integrante detectó un error** (línea 461): el reemplazo tapaba el aviso de
  CSRF. Se corrigió la spec y el código, sin tocar ese test (Entrada 3 de la bitácora).
- **Prueba de que los tests sirven** (línea 624): sin la protección fallan 14 de 19.
- **Al final** (línea 857) el agente pregunta si sigue con la 011. Mi respuesta es la primera
  línea de la sesión siguiente.

## TDD: reseñas (011)

- **Línea 1 · "Sí, seguí":** apruebo empezar la 011 después de cerrar la falla 31.
- **Ciclos rojo → verde:** lectura (líneas 275 a 294), publicación (597 a 724) y moderación
  (897 a 1121), cada uno con su commit `test:` y su commit `feat:`.
- **Línea 1698 · "Sí, corregilo":** el agente encontró "Persona 2" en `graphql.js`, que viene de
  la rama del cliente (línea 1692). Apruebo corregirlo en esa rama y rebasar encima las demás,
  en vez de taparlo en la última.
- **Línea 1750:** pido renombrar la rama a `feat/strizzi-reseñas`.

## TDD: ABM de productos (012)

- **Línea 1 · "seguí con la 012":** apruebo empezar la 012.
- **Ciclos rojo → verde:** por ejemplo, permisos (líneas 354 a 425).
- **Un test mal escrito** (línea 1392): un caso le borraba los gramos a la torta, que es
  pastelería. Se revisó el test en lugar de cambiar el código para que pasara, y se explicó en el
  commit (Entrada 4 de la bitácora).
