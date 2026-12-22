<!--
Sync Impact Report
- Versión: 0.1.2 → 0.1.3 (PATCH, aclaración, de la revisión de la PR #12): "producción" se
  define por `NODE_ENV=production` y también excluye los mensajes de graphql-js que repiten la
  entrada; las ramas se integran a `tp-final`.
- Versión anterior: 0.1.1 → 0.1.2 (PATCH, aclaración): la estructura de `src/graphql/` queda como la
  integró la PR #11 y la describe `AGENTS.md` (archivos planos, un archivo de
  resolvers por tipo). Se cierra el TODO del hallazgo F7.
- Versión anterior: 0.1.0 → 0.1.1 (PATCH, aclaración): spec.md puede nombrar los códigos de error del
  contrato (surgió de /speckit-analyze sobre las specs 010–013)
- Versión anterior: plantilla → 0.1.0 (borrador inicial, pendiente de aprobación del grupo)
- Principios agregados: I. Tipado estricto de punta a punta; II. Especificación antes que código,
  test antes que implementación (NO NEGOCIABLE); III. GraphQL es otra puerta al mismo dominio;
  IV. Seguridad sin regresiones; V. Errores con extensions.code
- Secciones agregadas: Restricciones técnicas; Flujo de trabajo del equipo
- Secciones eliminadas: ninguna
- TODO: el grupo aprueba esta constitución en un PR (se cruza con AGENTS.md).
  Al aprobarla se pasa a 1.0.0 y se quita este comentario.
-->
# Constitución de Cafetería Origen GraphQL

## Core Principles

### I. Tipado estricto de punta a punta

- Todo el código TypeScript usa `"strict": true`. Está prohibido `any`, también en resolvers,
  loaders y tests.
- El esquema SDL (`src/graphql/schema.graphql`) es la única fuente de verdad del contrato. Los
  tipos de los resolvers se generan con GraphQL Code Generator (`npm run codegen`) y nunca se
  escriben a mano.
- Lo que llega del cliente se valida en ejecución: el tipo de TypeScript no garantiza la forma
  de los datos.

Razón: el TP integra TypeScript y POO (TP1) y exige un esquema tipado de punta a punta.

### II. Especificación antes que código, test antes que implementación (NO NEGOCIABLE)

- Cada funcionalidad (F1 a F10) y cada falla nueva (25 a 32) tiene su carpeta en `specs/` y se
  aprueba en un PR, revisado por otro integrante, antes de pedir código al agente.
- Los criterios de aceptación se numeran `CA-1`, `CA-2`… en formato Dado / Cuando / Entonces.
  Cada criterio tiene al menos un test, y el nombre del test empieza con su CA
  (por ejemplo `CA-3: rechaza cantidad 0 con BAD_USER_INPUT`).
- Orden de commits por funcionalidad: `spec: <f>` → `test: <f> (rojo)` → `feat: <f> (verde)` →
  `refactor: <f>` si hace falta. El commit en rojo tiene que fallar por la conducta pendiente,
  no por un error de compilación o de configuración.
- El agente MUST NOT modificar un test para que pase. Si un test está mal, primero se corrige la
  especificación en un commit propio, y después el test.
- Los commits generados por el agente llevan su trailer `Co-Authored-By`.

Razón: cada cambio de conducta tiene que poder rastrearse desde su criterio hasta su test y
su implementación.

### III. GraphQL es otra puerta al mismo dominio

- Se conservan la base de datos, `services/` y las reglas de negocio del TP4
  (`calcularPrecio()`, totales, transiciones de estado).
- Los resolvers son delgados: validan la entrada con Zod, controlan el rol y llaman a
  `services/`. La lógica de negocio MUST NOT moverse a los resolvers.
- Ni la API ni el front recalculan precios: `precio` sale siempre de `calcularPrecio()`.
- Toda la API vive en `POST /graphql`. Las únicas rutas REST que quedan son
  `POST /api/admin/imagenes` y `GET /api/salud`.

Razón: es la arquitectura que pide el enunciado y evita duplicar reglas entre capas.

### IV. Seguridad sin regresiones

- Ninguna de las 24 correcciones del TP4 se puede reabrir. Las fallas 25 a 32 se previenen
  desde el primer commit.
- Todo SQL es parametrizado (`$1`, `$2`…). Nunca se concatena un valor del cliente.
- La autorización se controla en cada resolver o con una directiva, y en cada campo sensible,
  no solo en la query raíz ni en el front.
- El front muestra todo dato del usuario o del servidor con `textContent`, nunca con
  `innerHTML`. Las operaciones del front tienen nombre, son constantes, y los valores viajan
  siempre en `variables`.
- `npm run test:seguridad` y `npm run check:security` MUST quedar en verde en cada PR.

Razón: el TP final exige conservar el TP4 y suma las fallas propias de GraphQL.

### V. Errores con extensions.code

- Los errores se comunican en `errors[]`, con un `message` en castellano apto para mostrarse al
  cliente y un `extensions.code` de esta lista: `BAD_USER_INPUT`, `NOT_FOUND`,
  `UNAUTHENTICATED`, `FORBIDDEN`, `TOO_MANY_REQUESTS`, `INTERNAL_SERVER_ERROR`.
- Un error esperado MUST NOT terminar como `INTERNAL_SERVER_ERROR`. Un error de Zod se
  convierte en `BAD_USER_INPUT` con un mensaje legible.
- `INTERNAL_SERVER_ERROR` lleva un mensaje genérico, sin stack trace ni SQL.
- Los tests de error verifican el `extensions.code`, no solo que haya un error.

Razón: es el contrato de errores del enunciado y lo que el front usa para reaccionar.

## Restricciones técnicas

- Servidor: Apollo Server 4 (`@apollo/server`) con `expressMiddleware` sobre el Express del
  TP4, y `graphql` 16. Las versiones se fijan en `package.json`.
- Estructura: la de `AGENTS.md`. `src/graphql/schema.graphql`, `src/graphql/resolvers/` (un
  archivo por tipo, que `index.ts` junta) y archivos planos en `src/graphql/` (`contexto.ts`,
  `loaders.ts`, `errores.ts`, `autorizacion.ts`, `seguridad.ts`, `servidor.ts`,
  `validacion-<tema>.ts`). Sin subcarpetas nuevas.
- DataLoader por petición, nunca global.
- Tests: Vitest para unidad, resolvers (`server.executeOperation`) e integración HTTP
  (Supertest contra `POST /graphql`); Playwright para E2E. `npm test` corre sin Docker.
- Con `NODE_ENV=test` existen las mutaciones `resetear` y `sembrar`; en producción no.
- En producción (`NODE_ENV=production`): sin introspección, sin Sandbox, sin sugerencias de
  campos y sin mensajes de `graphql-js` que repitan la entrada. Hoy `docker-compose.yml`
  arranca en `development`; pasarlo a `production` lo decide el grupo.
- Front: un único módulo `public/js/graphql.js` expone `window.consultar(operacion, variables)`
  y es el único archivo que hace `fetch`. Los errores llevan `codigo` con el
  `extensions.code`.
- Docker: `docker compose up -d --build` levanta todo, con la base usando usuario propio y
  contraseña.

## Flujo de trabajo del equipo

- Todos los artefactos (specs, planes, tareas, docs) se escriben en castellano.
- Herramienta de SDD: Spec-Kit, para todo el TP. En `spec.md` no se nombra tecnología. El
  fragmento SDL, los errores, los resolvers, los servicios, los loaders, Zod y los riesgos
  van en `plan.md` y `contracts/`. Excepción: los criterios de aceptación pueden nombrar los
  códigos de error del contrato (`BAD_USER_INPUT`, `UNAUTHENTICATED`, `FORBIDDEN`,
  `NOT_FOUND`…), porque el enunciado los pide en los CA y son lo que el cliente observa.
- Numeración de `specs/NNN-nombre/` por rangos, para que las ramas en paralelo no choquen:
  cada integrante usa un rango propio de diez números (001–009, 010–019, 020–029, 030–039,
  040–049).
- Una rama por funcionalidad, integrada a `tp-final` (que llega a `main` para la entrega) con
  un PR revisado por otro integrante,
  en la rotación que fija el reparto. El revisor verifica criterios de aceptación,
  permisos, pruebas y evidencia de rojo y verde.
- Un test funcional del TP4 que se elimine se justifica en el PR.

## Governance

- Esta constitución está por encima de cualquier otra práctica del repo. `AGENTS.md` la
  resume para el agente y no la puede contradecir.
- Para enmendarla: PR propio, aprobado por al menos otro integrante, con la versión
  actualizada.
- Versionado semántico: MAJOR si se quita o redefine un principio, MINOR si se agrega uno o
  se amplía, PATCH si son aclaraciones.
- Cada `plan.md` incluye un "Constitution Check". Si algo la viola, se justifica ahí o se
  cambia el plan.

**Version**: 0.1.3 | **Ratified**: TODO(RATIFICATION_DATE): fecha en que el grupo apruebe el PR | **Last Amended**: 2026-12-17
