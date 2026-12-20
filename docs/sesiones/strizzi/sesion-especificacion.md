# Sesión de especificación con Claude Code (Román Strizzi)

Extractos de una sesión de Claude Code con las partes en las que se escribieron, revisaron y corrigieron las specs 010 a 013. Cada tramo es continuo, entre un tramo y otro la sesión siguió con otras tareas (implementación, revisión de PRs, uso de git), que no se incluyen.

---

# Tramo 1 · Especificación de 010 a 013

*Desde que pido arrancar las specs hasta que quedan escritas con plan, contrato, modelo de datos y tareas.*

## Román

> No, arrancá las specs

*Nota (agregada al exportar): Pido empezar a escribir las especificaciones de mis cuatro funcionalidades (010 catálogo y filtros, 011 reseñas, 012 ABM de productos y 013 falla 31) en lugar de seguir leyendo apuntes.*

> *herramienta: update_plan*

> *herramienta: PowerShell* — Check git, uv, specify, python, node availability

> *herramienta: AskUserQuestion*

> *herramienta: update_plan*

> *herramienta: PowerShell* — Show gitignore and git identity

> *herramienta: PowerShell* — Init repo, commit TP4 baseline, create branch

**Claude:**

Repo listo en la rama `persona2-specs`. Ahora instalo uv y spec-kit.

> *herramienta: update_plan*

> *herramienta: PowerShell* — Install uv from PyPI for the user

> *herramienta: PowerShell* — Look for py launcher and winget

> *herramienta: PowerShell* — Install uv with Python 3.11 pip

> *herramienta: PowerShell* — Install specify-cli with uv and check version

> *herramienta: PowerShell* — Initialize spec-kit in the repo for Claude Code

> *herramienta: PowerShell* — List files created by specify init

**Claude:**

Spec-kit 1.4.8 quedó instalado e inicializado en el repo. Commiteo la inicialización y después sigo con la constitución.

> *herramienta: PowerShell* — Ignore local settings and commit spec-kit init

> *herramienta: Read*

> *herramienta: Read*

> *herramienta: PowerShell* — Confirm local settings untracked; resolve constitution template

**Claude:**

Escribo la constitución en borrador, armada con las reglas del enunciado y del reparto.

> *herramienta: update_plan*

> *herramienta: Write*

> *herramienta: PowerShell* — Commit draft constitution

> *herramienta: Read*

> *herramienta: Read*

**Claude:**

Ahora la primera spec. Uso el rango 010–019 que asigné a Persona 2 en la constitución.

> *herramienta: update_plan*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Grep*

> *herramienta: Grep*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

**Claude:**

Ya están escritas las cuatro specs (catálogo, reseñas, ABM y falla 31), con sus checklists. Las commiteo y te hago las dos preguntas que quedaron abiertas.

> *herramienta: PowerShell* — Commit each spec separately with spec: messages

> *herramienta: AskUserQuestion*

> *herramienta: Edit*

> *herramienta: Edit*

> *herramienta: Edit*

> *herramienta: Edit*

> *herramienta: Grep*

> *herramienta: Edit*

> *herramienta: Edit*

> *herramienta: Edit*

> *herramienta: Edit*

> *herramienta: Grep*

> *herramienta: Edit*

> *herramienta: PowerShell* — Tick clarification items and confirm no markers remain

**Claude:**

Respuestas aplicadas en las specs. Actualizo las notas de los checklists y lo commiteo.

> *herramienta: PowerShell* — Update checklist notes and commit clarifications

> *herramienta: wrap_up*

**Claude:**

Las 4 specs de tu parte están escritas y commiteadas, con las dos aclaraciones ya aplicadas.

**Repo:** inicialicé git en `./tp4 seguridad`. El primer commit es el TP4 tal como estaba, y trabajo en la rama `persona2-specs`.

**Spec-Kit:** instalé `uv` y spec-kit con el Python 3.11 que tenías. Se instaló la 1.4.8, un poco más nueva que la 1.3.3 del apunte. Después corrí `specify init --here --integration claude`.

**Quién inicializa:** el reparto no le asigna a nadie el `specify init` ni la constitución. Lo más cercano es Persona 1, que propone el `AGENTS.md`.
- Dejé la [constitución](.specify/memory/constitution.md) como **borrador v0.1.0** para que el grupo la apruebe en un PR.
- Incluye las reglas del enunciado: sin `any`, rojo antes que verde, el agente no toca tests, resolvers delgados, consultas parametrizadas y los códigos de error.
- También propone que cada persona numere sus specs en un rango propio para que no choquen: el tuyo es 010–019.

**Specs** (criterios CA-n en formato Dado/Cuando/Entonces, sin tecnología, como pide el apunte):

| Carpeta | Qué cubre | Criterios |
|---|---|---|
| [010-catalogo-filtros](specs/010-catalogo-filtros/spec.md) | F2 y F3: filtros, `precioMax`, $7.360, producto inexistente → `null`, inyección SQL y XSS | CA-1 a CA-22 |
| [011-resenas](specs/011-resenas/spec.md) | F7: sesión obligatoria, 1–500 caracteres, puntaje 1–5, autor tomado de la sesión | CA-1 a CA-15 |
| [012-abm-productos](specs/012-abm-productos/spec.md) | Alta, baja lógica y modificación; solo admin | CA-1 a CA-18 |
| [013-falla-31-sugerencias](specs/013-falla-31-sugerencias/spec.md) | Sin "¿Quisiste decir…?" en producción y sí en desarrollo | CA-1 a CA-9 |

**Tus dos respuestas:** la búsqueda ignora los acentos (CA-22 del catálogo) y el autor de una reseña es el nombre visible, o "Cliente" si no tiene uno (CA-15 de reseñas).

**Cosas para revisar en el PR:**
- **Edición de productos:** en el TP4, editar un producto pisaba los campos que no se mandaban y ponía los precios en 0. La spec del ABM lo corrige: se cambia solo lo que se manda.
- **Valores por defecto que elegí yo:** límites de largo (texto de búsqueda hasta 100 caracteres, nombre de producto hasta 80), solo los 3 orígenes actuales y precios enteros. Están marcados en cada spec.
- **Borrar reseñas:** la ruta REST del TP4 para que un admin borre reseñas no tiene equivalente nuevo. Hay que justificarlo en el PR.

**Pendiente:** `plan.md` (con el fragmento SDL, los errores, el diseño de resolvers, Zod y los riesgos) y `tasks.md`.

Para la **sesión de especificación** que te toca entregar: esta conversación sirve. Al terminar, exportala con `/export` en Claude Code de terminal; en la app de escritorio, buscá la opción de exportar la conversación. Guardala en `docs/sesiones/`.

## Román

> una cosa, para las ramas podes trabajar con esta convencion?
> roman-strizzi/
> despues de la / iria por ejemplo "specs" y asi

*Nota (agregada al exportar): Pido que las ramas sigan la convención `roman-strizzi/<tema>` (por ejemplo `roman-strizzi/specs`), para identificar mi trabajo dentro del repositorio del grupo.*

> *herramienta: update_plan*

> *herramienta: PowerShell* — Rename branch and list spec branch fields

> *herramienta: update_plan*

> *herramienta: PowerShell* — Prefix spec branch names and commit

**Claude:**

Those are my own edits. Saving the convention to memory.

> *herramienta: update_plan*

> *herramienta: Write*

> *herramienta: Edit*

> *herramienta: wrap_up*

**Claude:**

Sí, desde ahora uso esa convención:

- La rama de trabajo pasó de `persona2-specs` a **`roman-strizzi/specs`**. `main` queda igual.
- El campo "Feature Branch" de cada spec ahora dice `roman-strizzi/010-catalogo-filtros`, `roman-strizzi/011-resenas`, `roman-strizzi/012-abm-productos` y `roman-strizzi/013-falla-31-sugerencias`. Ese cambio está commiteado.
- Me lo guardé en memoria para usarlo también en próximas sesiones.

## Román

> Primero las reviso

*Nota (agregada al exportar): Antes de que el agente avance con planes y tareas, me reservo revisar yo las specs.*

> *herramienta: show_pane*

> *herramienta: show_pane*

> *herramienta: show_pane*

> *herramienta: show_pane*

**Claude:**

Te abrí las 4 specs en pestañas del panel de archivos, al costado del chat. Cuando las revises, decime qué querés cambiar y lo corrijo en la spec, con su propio commit `spec:`.

Lo que más conviene mirar, porque son decisiones que tomé yo:

- **[010 catálogo](specs/010-catalogo-filtros/spec.md):**
  - Un id con formato inválido devuelve "nada" en vez de un error (CA-16).
  - El texto de búsqueda admite hasta 100 caracteres (CA-21).
  - El precio máximo incluye el precio exacto (CA-11).
- **[011 reseñas](specs/011-resenas/spec.md):**
  - Cualquier rol con sesión puede publicar, incluido el personal (CA-8).
  - No hay límite de reseñas por usuario.
  - La función de borrar reseñas del admin queda afuera.
- **[012 ABM](specs/012-abm-productos/spec.md):**
  - Solo se aceptan los 3 orígenes actuales.
  - Los precios son enteros entre 0 y 1.000.000, el nombre tiene hasta 80 caracteres y la descripción hasta 300 (FR-002).
  - Dar de baja dos veces el mismo producto no da error (CA-15).
  - Un usuario sin permiso recibe `FORBIDDEN` antes que `NOT_FOUND` (CA-18).
- **[013 falla 31](specs/013-falla-31-sugerencias/spec.md):** si no está definido en qué modo corre el sistema, se comporta como en producción, sin sugerencias (FR-004).
- **[Constitución](.specify/memory/constitution.md):** como la tiene que aprobar el grupo, fijate sobre todo en los rangos de numeración por persona y en las revisiones cruzadas.

## Román

> ya revise las specs y me parece que estan bien

*Nota (agregada al exportar): Terminé la revisión de las specs y las doy por buenas; el agente puede seguir con plan, contrato, modelo de datos y tareas.*

> *herramienta: update_plan*

> *herramienta: Read*

> *herramienta: Read*

> *herramienta: PowerShell* — Run spec-kit setup-plan for active feature

> *herramienta: Read*

> *herramienta: Read*

> *herramienta: Grep*

> *herramienta: update_plan*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Grep*

> *herramienta: Grep*

> *herramienta: PowerShell* — Run setup-plan for specs 011, 012 and 013

> *herramienta: update_plan*

*(Aquí la conversación se resumió automáticamente para continuar.)*

> *herramienta: update_plan*

> *herramienta: PowerShell* — Commit catalog plan artifacts

> *herramienta: Read*

> *herramienta: Read*

> *herramienta: Bash* — Inspect reviews schema, type and front code

> *herramienta: Bash* — Check review seeds and front review code

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

**Claude:**

Estoy con el plan de reseñas (011): ya están research, contrato, data-model y quickstart. Antes de escribir plan.md, reviso los usuarios del seed.

> *herramienta: Bash* — Check seeded user logins and names

> *herramienta: Edit*

> *herramienta: Write*

**Claude:**

Ahora el ABM (012). Leo la spec y la ruta actual.

> *herramienta: update_plan*

> *herramienta: Bash* — Commit 011 and read ABM spec and code

> *herramienta: Bash* — Read catalog service head, price rule and orders schema

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: update_plan*

> *herramienta: Bash* — Commit 012 and read falla 31 spec

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

**Claude:**

Los planes de las 4 specs están listos. Ahora armo los tasks.md: primero miro la plantilla de Spec-Kit.

> *herramienta: update_plan*

> *herramienta: Bash* — Commit 013 plan and read tasks template

> *herramienta: Bash* — List catalog user stories and acceptance criteria

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

> *herramienta: Write*

**Claude:**

Ahora reviso la consistencia: que cada CA de cada spec aparezca en su tasks.md.

> *herramienta: update_plan*

> *herramienta: Bash* — Check every acceptance criterion has a task

> *herramienta: Bash* — Check catalog security criteria wording

**Claude:**

Ajusto los payloads de CA-17/18 en tasks.md para que coincidan con la spec y commiteo.

> *herramienta: Edit*

> *herramienta: Bash* — Commit tasks files and show branch log

> *herramienta: wrap_up*

**Claude:**

Ya tenés terminados los planes y las tareas de tus 4 specs, en la rama `roman-strizzi/specs` (un commit por spec y otro con todas las tareas). Todavía no hay código: la implementación arranca cuando Persona 1 integre la plataforma (servidor Apollo, Vitest y el contexto con el usuario).

**Qué hay en cada spec**
- **010 catálogo**: además del plan, está el contrato de `public/js/graphql.js`, para que el resto del equipo empiece a usarlo ya.
- **011 reseñas** ([plan.md](specs/011-resenas/plan.md)):
  - El autor sale del nombre visible de la sesión.
  - La mutation no tiene argumento `autor`, así que no se puede suplantar a nadie.
  - Primero se controla la sesión (`UNAUTHENTICATED`) y después los datos (`BAD_USER_INPUT`).
  - El sitio público no tiene login. Si falta la sesión, se muestra un link al login y no se borra lo que la persona escribió.
- **012 ABM** ([plan.md](specs/012-abm-productos/plan.md)):
  - Tres mutations, solo para admin.
  - La modificación pasa a ser parcial. Así se corrige el bug del TP4 que dejaba en 0 los precios que no se mandaban.
  - Arranca por los permisos (fallas 18 y 19), con tests de las 3 operaciones para cada caso sin permiso: anónimo, cliente, mozo y barista.
- **013 falla 31** ([plan.md](specs/013-falla-31-sugerencias/plan.md)):
  - Dos capas: la opción de Apollo `hideSchemaDetailsFromClientErrors` y un filtro en `formatError`.
  - Solo `NODE_ENV=development` muestra sugerencias; si el modo no está definido, se ocultan.
- **tasks.md**: los 64 CA de las 4 specs tienen su tarea de test. Los tests van en un commit en rojo y la implementación en otro, en verde.

**Decisiones para que revise el grupo**
- **Reseñas viejas del TP4 con puntaje inválido** ([research R3](specs/011-resenas/research.md)): no se muestran, porque `puntaje: Int!` no puede inventar un valor. La alternativa es que el puntaje pueda ser nulo.
- **Versión de Apollo**: la opción de la falla 31 existe desde `@apollo/server` 4.12. Si Persona 1 fija una versión anterior, alcanza con el filtro de `formatError`, y los tests no dependen de la opción.
- **Archivo de Persona 1**: la integración de la falla 31 toca su archivo del servidor, así que tiene que revisar ese PR.
- **Ruta de reseñas que se elimina**: `check-security.ts:212` apunta a esa ruta y hay que avisarle a Persona 5.

## Román

> Primero los reviso

*Nota (agregada al exportar): Antes de pasar a implementar, me reservo revisar los planes, contratos y tareas.*

**Claude:**

Dale, tomate tu tiempo. Si querés revisar en orden, te sugiero este:

1. **Los `research.md`**: tienen las decisiones con sus alternativas, y ahí es donde más se puede discutir.
   - [010](specs/010-catalogo-filtros/research.md)
   - [011](specs/011-resenas/research.md)
   - [012](specs/012-abm-productos/research.md)
   - [013](specs/013-falla-31-sugerencias/research.md)
2. **Los contratos**: esto es lo que van a usar los demás integrantes.
   - [catalogo.graphql](specs/010-catalogo-filtros/contracts/catalogo.graphql)
   - [cliente-graphql.md](specs/010-catalogo-filtros/contracts/cliente-graphql.md)
   - [resenas.graphql](specs/011-resenas/contracts/resenas.graphql)
   - [abm-productos.graphql](specs/012-abm-productos/contracts/abm-productos.graphql)
3. **Los `tasks.md`**: para ver que el orden de rojo y verde y los commits te cierren.

Cuando termines, decime qué querés cambiar o si sigo con `graphql.js`, que es lo único que se puede implementar sin esperar a Persona 1.

---

# Tramo 2 · Análisis de consistencia con /speckit-analyze

*Verificación cruzada de spec, plan y tareas, y corrección de lo encontrado.*

## Román

> para todo lo que venimos haciendo utilizaste alguna skill o algo de ese estilo?

*Nota (agregada al exportar): Pregunto si las specs se escribieron con los comandos de Spec-Kit, como indica el apunte de la materia, o solo siguiendo sus plantillas.*

> *herramienta: Grep*

> *herramienta: Grep*

> *herramienta: Bash* — Find Spec-Kit script commands run in transcript

> *herramienta: Bash* — Check whether Spec-Kit scripts were executed

> *herramienta: wrap_up*

**Claude:**

No, ninguna skill de Spec-Kit. Lo revisé en el historial de la sesión.

**Lo que sí usé:**
- **Spec-Kit, la herramienta de línea de comandos (`specify`)**: la instalé y corrí `specify init`. Eso creó `.specify/` con las plantillas y dejó instaladas las skills `/speckit-*`.
- **Dos skills de navegador**: la de Chrome, que descartamos porque usás Opera GX, y la del navegador integrado, con la que leí los apuntes del aula virtual.

**Lo que no usé:**
- **Ningún comando `/speckit-*`** (`specify`, `clarify`, `plan`, `tasks`, `analyze`, `implement`). Escribí a mano los `spec.md`, `plan.md`, `research.md`, `contracts/` y `tasks.md` de las 4 specs. Seguí las plantillas de `.specify/templates/` y las reglas del apunte: CA-n, la spec sin tecnología y las aclaraciones anotadas dentro de la spec.
- **Tampoco los scripts de Spec-Kit** que crean la carpeta y la rama de cada spec. Las carpetas `specs/010-…` a `013-…` y las ramas las armé yo.

**Por qué importa para el TP:**
- **La entrega es válida.** La estructura y el contenido son los que genera Spec-Kit.
- **La sesión exportada no va a mostrar los comandos `/speckit-*`**, que es lo que el profesor podría esperar ver en `docs/sesiones/`.
- **Conviene decirlo tal cual en `USO-DE-IA.md`**: Spec-Kit inicializado y las specs escritas con el agente siguiendo sus plantillas, sin los comandos.

**Cómo se puede corregir a partir de ahora:**
1. **Correr `/speckit-analyze` sobre las 4 specs.** Revisa que spec, plan y tareas sean coherentes entre sí, y deja en la sesión el uso real de la herramienta.
2. **Implementar con los comandos.** Cuando esté lo de Persona 1, usar `/speckit-implement` por partes (primero los tests, después el código) y `/speckit-converge`, como indica el apunte.

## Román

> Sí, analizalas

*Nota (agregada al exportar): Acepto la propuesta de correr `/speckit-analyze` sobre las cuatro specs para verificar que spec, plan y tareas sean coherentes entre sí.*

> *herramienta: update_plan*

> *herramienta: Skill*

**Claude:**

Reviso los hooks y cómo detecta la spec el script.

> *herramienta: Bash* — Check Spec-Kit hooks and feature detection

**Claude:**

No hay hooks. Corro el script de prerrequisitos para cada una de las cuatro specs.

> *herramienta: PowerShell* — Run Spec-Kit prerequisite check for each spec

**Claude:**

Las cuatro tienen todos los archivos que hacen falta. Leo la constitución y la spec 010.

> *herramienta: update_plan*

> *herramienta: Bash* — Read constitution and catalog spec

**Claude:**

Ahora leo las tareas y verifico los datos de los CA contra el catálogo real.

> *herramienta: Bash* — Read catalog tasks and research

**Claude:**

Verifico contra el catálogo real los datos que usan los CA: avellana, los precios de CA-2 y los de CA-12.

> *herramienta: Bash* — Search catalog data for CA references

> *herramienta: Bash* — Read catalog construction and price rule

**Claude:**

Los datos del catálogo coinciden con los CA: 5020, 9200, 7360, 4640 y 6800. "avellana" aparece en los 6 productos de Brasil. Paso a la spec 011.

> *herramienta: update_plan*

> *herramienta: Bash* — Read reviews spec and tasks

> *herramienta: Bash* — Check reviews table, seed and messages

**Claude:**

Paso a la spec 012.

> *herramienta: update_plan*

> *herramienta: Bash* — Read product admin spec and tasks

> *herramienta: Bash* — Check price-per-gram rules in ABM design

**Claude:**

Paso a la spec 013.

> *herramienta: update_plan*

> *herramienta: Bash* — Read fault-31 spec, tasks and research

**Claude:**

Me falta revisar las tablas de campos de 011 y 012 para controlar las restricciones.

> *herramienta: Bash* — Read reviews and ABM data models

> *herramienta: update_plan*

> *herramienta: wrap_up*

**Claude:**

# Análisis de las specs 010–013 con `/speckit-analyze`

Revisé las cuatro specs y no encontré problemas críticos, así que se pueden implementar cuando esté lo de Persona 1. Antes conviene corregir 4 problemas de severidad alta. El análisis fue solo de lectura: no modifiqué ningún archivo. No hay hooks de Spec-Kit configurados.

Comprobé los datos de los CA contra el catálogo real y coinciden: 7360, 5020, 9200, 4640, 6800 y 2500. "avellana" aparece en los 6 productos de Brasil.

## Hallazgos

| ID | Categoría | Severidad | Dónde | Problema | Recomendación |
|---|---|---|---|---|---|
| I1 | Inconsistencia | ALTA | 011 spec.md:61 (CA-7) contra tasks.md T012 | La spec dice que, si el cliente intenta mandar otro autor, la reseña se publica con el autor de la sesión. La tarea espera un error, porque `crearResena` no tiene argumento `autor`. Además, GraphQL respondería `GRAPHQL_VALIDATION_FAILED`, que no está en la lista de códigos de la constitución. | Reescribir CA-7: "la operación no acepta un autor; el autor es siempre el de la sesión". El test verifica que el campo no existe en el contrato y que el autor guardado es el de la sesión. |
| A1 | Ambigüedad | ALTA | 013 spec.md:98 contra research R3 | El caso borde dice "lo que no sea producción **ni prueba** se trata como producción". No aclara qué pasa en modo prueba. Research decide que en prueba también se ocultan las sugerencias. | Escribir en la spec: "solo en desarrollo se muestran sugerencias; en cualquier otro modo, incluida la prueba, no". |
| I2 | Inconsistencia | ALTA | 011 spec.md:105 contra tasks.md T021 | La spec dice que 500 emojis son válidos, pero el formulario tendrá `maxlength="500"`. El navegador cuenta en unidades UTF-16 y un emoji ocupa 2, así que en el sitio solo entran unos 250. | Sacar `maxlength` y validar en JS con `[...texto].length`, o aclarar en la spec que el límite del formulario es orientativo. |
| C1 | Cobertura | ALTA (formal) | tasks.md de 010, 011 y 012 | Ninguna tarea cita los campos como `data-model.md` + `Entidad.campo`. Citan research o plan. Los valores son consistentes (texto ≤100, origen ≤40, nombre 1–80, gramos 1–100, puntaje 1–5), pero es la convención de Spec-Kit. | Agregar la cita en T018 (010), T014 (011) y T014 (012). |
| D1 | Constitución | MEDIA | spec.md de las 4 specs | La constitución dice que en `spec.md` no se nombra tecnología. Las specs usan `BAD_USER_INPUT`, `UNAUTHENTICATED`, `NOT_FOUND` y `FORBIDDEN`. Es un principio del flujo de trabajo, no un MUST de los principios, por eso no la clasifico como crítica. | Dejar "error de datos inválidos" o "falta de sesión" en la spec y llevar los códigos a plan/contracts, o enmendar la constitución para permitir los códigos de error. |
| D2 | Constitución | MEDIA | `tests/unit/graphql-cliente.test.ts` y 010 T028 | `graphql.js` ya está hecho, pero T028 sigue sin marcar y no existe una tarea de test previa. El test usa `node:test`, no Vitest. | Marcar T028 como hecha, agregar la tarea del test (rojo) y una tarea para migrarlo a Vitest cuando lo instale Persona 1. |
| U1 | Cobertura | MEDIA | 010 FR-007 y casos borde | Ningún test cubre un tipo inexistente → `BAD_USER_INPUT`. Tampoco hay test para `precioMax: 0` → `[]`, "MUFFIN" en mayúsculas, el origen "Perú" → `[]` ni los filtros en blanco. | Sumar esos casos a T015 y T021. |
| U2 | Cobertura | MEDIA | 010 CA-2 y SC-002 contra T007 | La spec pide los 4 precios de CA-2 y el 100% de los 20 precios. T007 solo prueba 7360 y 2500. | En T007, comparar los 20 precios contra una tabla en `tests/helpers/catalogo.ts`. |
| U3 | Cobertura | MEDIA | 010 CA-16 contra T025 | La spec usa los ejemplos `abc` y `1 OR 1=1` y pide que la respuesta no repita el texto. La tarea prueba `abc` y `-1` y no verifica que no se repita. | Alinear la tarea con la spec. |
| I3 | Inconsistencia | MEDIA | 011 spec.md:110 contra research R3 y T009 | La spec dice que las reseñas del TP4 se siguen mostrando. El plan oculta las que tienen puntaje nulo o fuera de 1..5. Hoy la base arranca sin reseñas, así que no se pierde nada real. | Agregar a la spec: "salvo las que no tienen un puntaje válido". |
| I4 | Inconsistencia | MEDIA | 012 FR-003 y CA-5 contra research R3 y data-model | El plan exige precio por gramo en un café y lo prohíbe (mayor a 0) en pastelería. La spec solo nombra origen, tamaño y gramos. | Agregar el precio por gramo a FR-003, CA-5 y CA-6. |
| U4 | Subespecificación | MEDIA | 010 spec, US3 | `producto(id)` devuelve también productos dados de baja. Lo dicen el contrato y 012 CA-12, pero no la spec 010. | Agregar a FR-006 que el producto se devuelve aunque esté dado de baja. |
| A2 | Ambigüedad | MEDIA | 013 SC-002 | "El 100% de los errores de un carácter muestra sugerencia" no está garantizado: depende del algoritmo de graphql-js y hay un solo test (CA-7). | Cambiarlo por "las consultas mal escritas de la batería muestran su sugerencia". |
| U5 | Cobertura | MEDIA | 010 FR-010/SC-004, 011 FR-009/CA-14 y CA-2 (parte del sitio) | Que el formulario y el carrito se conserven ante un error, y el texto "Todavía no hay reseñas", se verifican solo a mano. La constitución pide al menos un test por CA. | Agregar un E2E cuando Persona 1 deje Playwright, o un test del front. |
| F1 | Terminología | BAJA | 010 Key Entities contra 012 Assumptions | En 010 el precio por gramo es dato del origen; en 012 lo carga el administrador en cada producto. | Unificar: en el TP4 es por producto. |
| F2 | Terminología | BAJA | 010 plan contra research R4 | Hay dos versiones del mensaje: "El texto de búsqueda puede tener…" y "El texto puede tener…". | Dejar uno solo. |
| F3 | Detalle | BAJA | 010 CA-15 contra T025 | La spec usa el id 99999 y la tarea, 9999. | Unificar. |
| F4 | Detalle | BAJA | 012 FR-002 | El tamaño (1–40 caracteres) está en el data-model pero no en la spec. | Agregarlo a FR-002. |
| F5 | Ambigüedad | BAJA | 011 casos borde | "Caracteres" se cuenta en code points: algunos emojis compuestos, como banderas o tonos de piel, cuentan más de 1. | Aclararlo en la spec. |
| F6 | Constitución | BAJA | 013 T009 | Es un test que pasa desde el primer commit, sin rojo previo. La tarea ya lo justifica. | Dejarlo y explicarlo en el mensaje del commit. |
| F7 | Estructura | BAJA | 010/012/013 plan | Se agregan `src/graphql/validacion/` y `src/graphql/seguridad/`, más `producto.abm.ts`. La constitución lista otra estructura: un archivo por tipo y `seguridad.ts`. | Acordarlo con Persona 1. |

## Cobertura

| Spec | Requisitos (FR + SC) | Con tarea | Cubiertos solo en parte |
|---|---|---|---|
| 010 | 11 FR + 4 SC | 15/15 | FR-007, SC-002, FR-010/SC-004 (a mano) |
| 011 | 10 FR + 4 SC | 14/14 | FR-009 (a mano) |
| 012 | 10 FR + 4 SC | 14/14 | — |
| 013 | 7 FR + 3 SC | 10/10 | SC-002 |

No hay tareas sin requisito asociado: las de setup, commits y PR son de proceso.

**Métricas:**
- Requisitos: 53
- Tareas: 107
- Requisitos con al menos una tarea: 100% (6 cubiertos solo en parte)
- Ambigüedades: 3
- Duplicados: 0
- Críticos: 0

## Próximos pasos

- **Los 4 de severidad alta** se arreglan editando a mano spec.md y tasks.md, con un commit `spec:` por spec.
- **D1** es una decisión de equipo: o se sacan los códigos de error de las specs, o se enmienda la constitución. Conviene plantearlo cuando se apruebe la constitución en el PR.
- **No pasa nada por implementar ahora**: lo único que puede afectar el código son I1 e I2.

## Román

> Sí, proponelas

*Nota (agregada al exportar): Pido que el agente proponga la corrección concreta de cada hallazgo del análisis antes de tocar los archivos.*

> *herramienta: wrap_up*

**Claude:**

Te propongo correcciones para todos los problemas que encontró el análisis. Todavía no apliqué ninguna.

D1 es la única que tenés que decidir antes. Las demás no cambian ninguna decisión: alinean los textos entre sí. Si las apruebo, van en la rama `roman-strizzi/specs` con un commit `spec:` por cada spec y después las paso a `graphql-cliente`.

## Severidad alta

**I1. 011, CA-7: el autor de la reseña**
- `spec.md` (CA-7), cambiar el "Entonces" por:
  > **Entonces** la operación no ofrece ninguna forma de indicar el autor y la reseña queda guardada con el autor de la sesión.
- `tasks.md` T012, cambiar el CA-7 por:
  > CA-7 (el esquema no tiene argumento `autor` en `crearResena`, se verifica sobre el SDL; la reseña guardada tiene el autor de la sesión)

Así el test no depende de `GRAPHQL_VALIDATION_FAILED`, que no está en la lista de códigos de la constitución.

**A1. 013: qué pasa en modo prueba**
- Caso borde, reemplazar por:
  > Solo el modo desarrollo muestra sugerencias. En producción, en prueba y en cualquier modo no definido se ocultan (ante la duda, no se revela nada).
- FR-003: "**Solo en desarrollo** las sugerencias MAY mantenerse."
- Supuestos, agregar:
  > "Desarrollo" es el modo en que cada integrante corre la aplicación en su máquina.

**I2. 011: los emojis y el `maxlength` del formulario**
- `tasks.md` T021, reemplazar por:
  > `#resena-texto` **sin `maxlength`**: el navegador cuenta unidades UTF-16 y un emoji ocupa 2, así que cortaría en unos 250. El límite de 500 lo valida el servidor, y ante el error el formulario conserva el texto (FR-009).
- Casos borde, aclarar:
  > Se cuentan caracteres Unicode (code points): un emoji compuesto, como una bandera, puede contar más de 1.

  Con esto queda resuelto también F5.

**C1. Citas al data-model en las tareas**
- 010 T018:
  > `FiltroProductosSchema` según data-model.md: `FiltroProductos.texto` (trim, ≤100), `FiltroProductos.origen` (trim, ≤40) y `FiltroProductos.precioMax` (entero ≥0), con los mensajes fijos del plan.
- 011 T014:
  > `ResenaSchema` según data-model.md: `crearResena.texto` (trim ≥1, ≤500 code points) y `crearResena.puntaje` (entero 1..5), con sus mensajes.
- 012 T014:
  > `ProductoSchema` según data-model.md: `ProductoNuevo.nombre` (trim, 1–80), `.descripcion` (≤300), `.tamanio` (trim, 1–40), `.gramosCafe` (1–100), `.precioBase` y `.precioPorGramo` (0–1.000.000), más la tabla "Coherencia por tipo".

## Severidad media

**D1. Códigos de error en la spec: esta la tenés que decidir vos.** Hay dos opciones:
- **(a) Enmendar la constitución a 0.2.0** agregando: "Excepción: los códigos de error del contrato (`BAD_USER_INPUT`, etc.) pueden nombrarse en spec.md, porque el enunciado los pide en los CA." **Te recomiendo esta**: es un solo cambio y el enunciado justifica la excepción.
- **(b) Sacar los códigos de las 4 specs** y dejar "error de datos inválidos", "falta de sesión", etc. Son unos 25 cambios.

**D2. 010 `tasks.md`**
- Marcar T028 como `[X]`.
- Agregar antes de T028: `- [X] T027a [P] tests/unit/graphql-cliente.test.ts (rojo)`.
- Agregar en Polish: `- [ ] T033a Migrar tests/unit/graphql-cliente.test.ts a Vitest cuando lo instale Persona 1`.

**U1. 010: casos sin test**
- T015, sumar:
  - "MUFFIN" encuentra el muffin.
  - `precioMax: 0` devuelve `[]`.
  - El origen "Perú" devuelve `[]`.
  - Un texto de solo espacios devuelve los 20 productos.
- T021, sumar: un `tipo` fuera del enum mandado como variable devuelve `BAD_USER_INPUT`.

**U2. 010 T007: los 20 precios.** Pasa a: "CA-2 y SC-002: los 20 precios contra la tabla de `tests/helpers/catalogo.ts` (T005)". En T005 se agregan los 20 precios.

**U3. 010 T025: producto inexistente e id inválido.** Pasa a: "CA-15 (id `99999` → `null`), CA-16 (`abc` y `1 OR 1=1` → `null`, y el cuerpo de la respuesta no contiene la entrada)". Con esto queda resuelto también F3.

**I3. 011: reseñas viejas del TP4.** El caso borde pasa a:
> Las reseñas que ya existían del TP4 se siguen mostrando con el autor que tenían ("Cliente" si no tenían ninguno), **salvo las que no tienen un puntaje de 1 a 5, que no se muestran**.

**I4. 012: precio por gramo del café**
- FR-003:
  > Un café MUST tener origen, tamaño, gramos **y precio por gramo**; una pastelería MUST NOT tener origen, tamaño ni gramos, **y su precio por gramo es 0**.
- CA-5: agregar "o sin precio por gramo".
- CA-6: agregar "o con un precio por gramo mayor a 0".

**U4. 010: productos dados de baja en `producto(id)`**
- FR-006, agregar:
  > La consulta por identificador MUST devolver el producto aunque esté dado de baja (lo necesitan el carrito y los pedidos viejos).
- Nuevo **CA-23**:
  > **Dado** un producto dado de baja, **Cuando** se consulta su identificador, **Entonces** se recibe el producto marcado como inactivo.
- T025: sumar CA-23.

**A2. 013 SC-002**, pasa a:
> En desarrollo, las consultas mal escritas de la batería (`productoss`) muestran su sugerencia.

**U5. Tests del sitio (010 y 011).** En el Polish de cada una, agregar:
> E2E con Playwright cuando lo deje Persona 1: con el servidor fallando, el carrito, los filtros y el texto de la reseña se conservan; con la lista vacía se ve "Todavía no hay reseñas".

## Severidad baja

- **F1.** En las Key Entities de 010, sacar "precio por gramo" del Origen. En el TP4 es un dato de cada producto.
- **F2.** Dejar un solo mensaje en el plan y en research: "El texto de búsqueda puede tener hasta 100 caracteres."
- **F4.** 012 FR-002: agregar "tamaño de 1 a 40 caracteres".
- **F6.** Sin cambios: se explica en el mensaje del commit de T009.
- **F7.** Sin cambios en las specs: se anota como tema para acordar con Persona 1 en la revisión de la constitución.

## Román

> Aplicalas todas

*Nota (agregada al exportar): Reviso las correcciones propuestas y autorizo aplicarlas todas.*

> *herramienta: update_plan*

> *herramienta: Bash* — Switch to specs branch

**Claude:**

Para D1 aplico la opción que te recomendé, la (a): enmendar la constitución. Empiezo por ahí.

> *herramienta: update_plan*

> *herramienta: Read*

> *herramienta: Edit*

> *herramienta: Edit*

> *herramienta: Edit*

> *herramienta: Bash* — Commit constitution amendment

**Claude:**

La constitución queda en 0.1.1. Es una aclaración, así que según sus propias reglas de versionado corresponde un PATCH y no 0.2.0. Sigo con la spec 010.

> *herramienta: update_plan*

> *herramienta: Edit*

> *herramienta: Edit*

> *herramienta: Edit*

> *herramienta: Bash* — Find inconsistent error message text

> *herramienta: Bash* — Unify search text error message in research

**Claude:**

Agrego la tabla de los 20 precios al data-model, calculada con la regla de `calcularPrecio()`.

> *herramienta: Edit*

> *herramienta: Bash* — Verify the 20 prices with the real rule

**Claude:**

Los 20 precios coinciden con `calcularPrecio()`. Ahora corrijo el `tasks.md` de 010.

> *herramienta: Bash* — Apply remediation edits to catalog tasks

> *herramienta: Bash* — Find CA count references to update

> *herramienta: Bash* — Update CA count in plan and commit 010

**Claude:**

Sigo con la spec 011.

> *herramienta: update_plan*

> *herramienta: Bash* — Apply remediation edits to reviews spec and tasks

> *herramienta: Read*

> *herramienta: Bash* — Find CA-7 author handling in plan and research

> *herramienta: Bash* — Align reviews plan with corrected CA-7 and maxlength

> *herramienta: Bash* — Fix research wording and commit 011

**Claude:**

Sigo con la spec 012.

> *herramienta: update_plan*

> *herramienta: Bash* — Apply 012 remediation and commit

**Claude:**

Sigo con la spec 013.

> *herramienta: update_plan*

> *herramienta: Bash* — Apply 013 spec clarifications

> *herramienta: Bash* — Commit 013 corrections

**Claude:**

Para F7 sumo una línea a los TODO de la constitución, así el tema queda anotado para la revisión con Persona 1.

> *herramienta: Edit*

> *herramienta: Bash* — Commit note and merge specs into graphql-cliente

**Claude:**

Las correcciones quedaron integradas en la rama de trabajo. Corro una verificación rápida.

> *herramienta: update_plan*

> *herramienta: Bash* — Check clean tree, security check and client tests

> *herramienta: Bash* — Show security check summary line

> *herramienta: wrap_up*

**Claude:**

Apliqué todas las correcciones del análisis: una por cada problema que encontró. Quedaron en 6 commits `spec:` en `roman-strizzi/specs`, y ya pasé esa rama a `roman-strizzi/graphql-cliente`, que es donde estás ahora. Los 11 tests de `graphql.js` siguen pasando y `check:security` da 37/37. Todo está solo en tu máquina, porque todavía no hay un repo del grupo adonde subirlo.

| Commit | Qué cambió |
|---|---|
| `2b0566c` constitución | Pasa a **0.1.1** y los CA pueden nombrar los códigos de error. Te había propuesto 0.2.0, pero sus propias reglas dicen que una aclaración sube solo el último número (PATCH). |
| `596d69a` 010 | Nuevo **CA-23**: consultar por id devuelve también los productos dados de baja. Tabla con los 20 precios, que verifiqué contra `calcularPrecio()`. Tareas para los casos borde y el tipo inexistente; CA-15 y CA-16 alineados con la spec. T028 marcada como hecha. Tareas nuevas para pasar el test a Vitest y para el E2E. |
| `7857a3b` 011 | CA-7 reescrito: el autor no se puede indicar y siempre es el de la sesión. El formulario queda **sin `maxlength`**, porque cortaba en unos 250 emojis. Aclarado cómo se cuentan los caracteres. Las reseñas viejas sin puntaje válido no se muestran. |
| `fec021d` 012 | El precio por gramo se agregó a FR-003, CA-5 y CA-6. El largo del tamaño (1–40) se agregó a FR-002. |
| `9c4d05d` 013 | Solo el modo desarrollo muestra sugerencias; en prueba se ocultan igual que en producción. SC-002 ahora se mide con las consultas mal escritas de la batería. |
| `4be754a` constitución | Queda anotado acordar con Persona 1 la estructura de carpetas (`validacion/`, `seguridad/`, `producto.abm.ts`). |

Cuando el grupo revise la constitución, conviene avisar que la excepción de los códigos de error en los CA la agregaste vos, para que la aprueben junto con el resto.
