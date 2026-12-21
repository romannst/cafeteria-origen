# Feature Specification: Falla 29, varias operaciones en una misma petición (batching)

**Feature Branch**: `spec/castellini-041-batching`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "Falla 29 del TP final. Texto de la consigna (tabla de la
página 8): «29 · Batching sin límite · Cómo se explota: un arreglo de 500 operaciones en un
solo POST · Defensa: batching deshabilitado, o un máximo de 5 operaciones por petición».
Hoy el servidor no declara si acepta varias operaciones en una misma petición; lo rechaza
sólo porque ese es el valor por defecto de la biblioteca. Se pide dejarlo escrito
explícitamente como desactivado, rechazar con un mensaje en castellano cualquier petición que
traiga una lista de operaciones sin ejecutar ninguna, cubrirlo con un test y sumar un control a
la verificación de seguridad que falle si la opción no está escrita como desactivada."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Rechazar los lotes de operaciones (Priority: P1)

Como dueña de la cafetería, quiero que el sistema rechace cualquier petición que traiga una
lista de operaciones, para que nadie pueda empaquetar muchos intentos de login (u otras
operaciones) en un solo envío y esquivar así los límites que se cuentan por petición.

**Why this priority**: es la falla que hay que corregir. Es la misma idea que la de la falla
26 (muchos `login` en una sola petición), pero usando una lista de operaciones en vez de alias.

**Independent Test**: se manda al servidor una lista con varios intentos de login y se revisa
que la respuesta sea el rechazo fijo y que no se haya verificado ninguna contraseña.

**Acceptance Scenarios**:

1. **CA-1** — **Dado** el servidor en funcionamiento, **Cuando** alguien manda en una sola
   petición una lista con 3 operaciones de login para la cuenta `admin`, cada una con una
   contraseña distinta, **Entonces** la petición se rechaza como petición inválida (HTTP 400)
   con un único error `BAD_USER_INPUT` y el mensaje fijo "No se aceptan varias operaciones en
   una misma petición.", la respuesta no trae `data` y no se verifica ninguna contraseña.
2. **CA-2** — **Dado** el servidor en funcionamiento, **Cuando** alguien manda una lista que
   mezcla una consulta y una mutación, **Entonces** recibe el mismo rechazo de CA-1 y no se
   ejecuta ninguna de las dos.
3. **CA-3** — **Dado** el servidor en funcionamiento, **Cuando** alguien manda una lista con
   una sola operación, o una lista vacía, **Entonces** recibe el mismo rechazo de CA-1: lo que
   decide es que el cuerpo sea una lista, no cuántas operaciones trae.
4. **CA-4** — **Dado** el servidor en modo producción y también en modo desarrollo, y en cada
   modo tanto mostrando como ocultando los detalles de los mensajes de error (la protección de
   la falla 31, spec 013, que se decide aparte del modo), **Cuando** alguien manda la lista de
   CA-1, **Entonces** en las cuatro combinaciones recibe el mismo rechazo, con el mismo código
   y el mismo mensaje: ocultar los detalles no lo reemplaza por el mensaje genérico de la
   falla 31.
5. **CA-10** — **Dado** el servidor en funcionamiento, **Cuando** alguien manda un arreglo de
   500 operaciones de login en un solo POST (el ataque que describe la consigna), **Entonces**
   recibe el mismo rechazo de CA-1 y no se verifica ninguna contraseña.

---

### User Story 2 - Las operaciones sueltas siguen igual (Priority: P1)

Como cliente legítimo (el front de la cafetería), quiero que mis operaciones, que siempre van
de a una por petición, sigan funcionando exactamente como antes.

**Why this priority**: la corrección no puede romper el uso normal ni la protección de la
falla 26.

**Independent Test**: se hace un login normal antes y después de mandar un lote rechazado.

**Acceptance Scenarios**:

1. **CA-5** — **Dado** el servidor en funcionamiento, **Cuando** alguien manda una sola
   operación de login (no una lista) con la contraseña correcta, **Entonces** inicia sesión
   igual que antes de esta corrección.
2. **CA-6** — **Dado** que ya se rechazó una lista con 5 intentos de login con contraseñas
   incorrectas para `admin`, **Cuando** `admin` hace un login suelto con la contraseña
   correcta, **Entonces** inicia sesión: el lote rechazado no consumió ningún intento del
   límite de la falla 26.

---

### User Story 3 - Control, test y evidencia de la falla (Priority: P1)

Como docente que corrige el TP, quiero que la decisión de rechazar los lotes quede escrita en
la configuración, verificada por un control automático y por un test, y explicada en el
documento de seguridad.

**Why this priority**: hoy el rechazo depende de un valor por defecto de la biblioteca; una
actualización o un cambio sin querer podría activarlo sin que nadie lo note. El enunciado
pide además que cada falla 25–32 se observe, se corrija, se cubra con un test y se documente.

**Independent Test**: se corre la verificación de seguridad del proyecto y se revisa el
control nuevo; se lee la sección de la falla 29 del documento de seguridad.

**Acceptance Scenarios**:

1. **CA-7** — **Dado** la verificación de seguridad del proyecto (`npm run check:security`),
   **Cuando** se ejecuta, **Entonces** incluye un control crítico nuevo, `GQL-08`, que pasa
   sólo si `src/graphql/servidor.ts` tiene escrito `allowBatchedHttpRequests: false`, y falla
   (✘ crítico) si la opción no está escrita o está en `true`.
2. **CA-8** — **Dado** la batería de seguridad del proyecto (`npm run test:seguridad`),
   **Cuando** se ejecuta, **Entonces** incluye al menos un test de la falla 29 que falla si el
   servidor vuelve a aceptar listas de operaciones o si el rechazo deja de usar el mensaje
   fijo en castellano.
3. **CA-9** — **Dado** el documento de seguridad de GraphQL, **Cuando** se busca la falla
   29, **Entonces** tiene las cuatro partes: qué es, cómo se observó en localhost (con la
   respuesta antes de la corrección), cómo se corrigió y qué test la cubre, más una reflexión
   sobre un proyecto real.

---

### Edge Cases

- Una lista con una sola operación también se rechaza (CA-3): no hay "lotes chicos"
  permitidos.
- Una lista vacía se rechaza con el mismo error, no con uno distinto ni con un error interno.
- Una lista cuyas operaciones están mal escritas o exceden los límites de profundidad o de
  alias recibe igual el rechazo de esta falla: el rechazo ocurre antes de leer las
  operaciones.
- El rechazo no depende de si quien envía tiene sesión ni de su rol.
- El mensaje del rechazo no repite nada de lo que mandó el cliente.
- Una lista cuyo cuerpo pesa más de 1 MB (el límite de tamaño de la aplicación) no llega al
  servidor GraphQL: la corta antes el servidor web con HTTP 413, y no recibe el rechazo de
  CA-1. Tampoco ejecuta nada. El ataque de CA-10 (500 login) pesa unos 98 KB, así que sí
  llega y recibe el rechazo de CA-1.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST rechazar toda petición cuyo cuerpo sea una lista de
  operaciones, cualquiera sea su largo (incluidas una sola o ninguna), sin ejecutar ninguna de
  ellas.
- **FR-002**: Para las listas cuyo cuerpo no supera el límite de 1 MB de la aplicación, el
  rechazo MUST responder como petición inválida (HTTP 400), con un único error de código
  `BAD_USER_INPUT` y el mensaje fijo en castellano "No se aceptan varias operaciones en una
  misma petición.", sin `data`. Las de más de 1 MB reciben el HTTP 413 del límite de tamaño
  (ver Edge Cases), que esta falla no cambia.
- **FR-003**: El rechazo MUST ser igual en todos los modos de ejecución (producción,
  desarrollo y prueba), muestre u oculte el servidor los detalles de los mensajes de error
  (falla 31).
- **FR-004**: Un lote rechazado MUST NOT verificar contraseñas ni consumir intentos del límite
  de login de la falla 26.
- **FR-005**: Las peticiones con una sola operación (no una lista) MUST seguir funcionando
  igual que antes.
- **FR-006**: La configuración del servidor (`src/graphql/servidor.ts`) MUST declarar
  explícitamente `allowBatchedHttpRequests: false`, aunque coincida con el valor por defecto
  de la biblioteca.
- **FR-007**: La verificación de seguridad (`scripts/check-security.ts`) MUST sumar el control
  crítico `GQL-08`, que falla si `allowBatchedHttpRequests: false` no está escrito en
  `src/graphql/servidor.ts`. El comentario de la sección GraphQL de ese script MUST nombrar
  también la falla 29.
- **FR-008**: La batería de seguridad MUST incluir al menos un test que verifique FR-001 a
  FR-004 y que falle si la protección se quita.
- **FR-009**: El documento de seguridad de GraphQL MUST incluir la falla 29 con el formato:
  qué es, cómo se observó, cómo se corrigió y qué test la cubre. No tiene test automático
  (CA-9): se verifica en la revisión del PR.

**Criterios sin test automático**: CA-8 y CA-9. CA-8 habla de la batería misma (que incluya
un test de la falla 29 y que ese test falle si se quita la protección): no hay un test que lo
compruebe; se verifica en la revisión del PR, viendo que `npm run test:seguridad` lista el
archivo de la falla 29 y que los tests de CA-1 a CA-4 y CA-10 exigen el 400 y el mensaje fijo.
CA-9 es documentación y se verifica igual.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: 0 de las listas de operaciones de la batería (con 0, 1, 3, 5 y 500 operaciones, en
  producción y en desarrollo) llegan a ejecutar alguna operación.
- **SC-002**: 100 % de los rechazos de lotes de hasta 1 MB devuelven el mismo código y el
  mismo mensaje en castellano. Los de más de 1 MB quedan fuera: reciben el HTTP 413 del
  límite de tamaño.
- **SC-003**: Después de un lote rechazado de 5 intentos, el dueño de la cuenta puede iniciar
  sesión al primer intento con su contraseña correcta.
- **SC-004**: La verificación de seguridad termina sin ✘ críticos con la configuración
  corregida, y marca ✘ crítico si se quita la declaración explícita.

## Assumptions

- **Defensa elegida**: de las dos que admite la consigna, se elige la primera, **batching
  deshabilitado**, y no el máximo de 5 operaciones por petición, porque:
  - ningún cliente legítimo la necesita: el front manda siempre una operación por petición,
    así que prohibir las listas no le quita nada a nadie;
  - con un máximo de 5 una sola petición todavía podría traer 5 login, y combinados con los
    alias de la falla 26 (hasta 5 por operación) serían 25 intentos por envío. El límite de
    intentos de la falla 26 los frenaría, pero se le volvería a dar al atacante una forma de
    empaquetar intentos que cuesta lo mismo que una petición;
  - la biblioteca ya trae el rechazo total y sólo hay que dejarlo escrito. Un máximo de 5 pide
    código propio que cuente las operaciones antes de ejecutarlas, y eso es más superficie para
    equivocarse y para probar;
  - una regla de "todo o nada" es más fácil de verificar con un control automático (CA-7) que
    un número que alguien puede subir sin querer.

- Estado observado antes de esta spec (2026-12-19, en `localhost`): una lista de 3 login, una
  lista de 1, una lista vacía y una lista mixta responden, en producción y en desarrollo,
  HTTP 400 con
  `{"errors":[{"message":"Operation batching disabled.","extensions":{"code":"BAD_USER_INPUT"}}]}`
  y sin ejecutar nada. Es decir: la protección ya existe por el valor por defecto de la
  biblioteca, pero no está escrita, no está controlada y el mensaje está en inglés. Por eso
  el commit en rojo falla por el mensaje (CA-1 a CA-4 y CA-10) y por el control `GQL-08` (CA-7).
- **Excepción a la regla de no nombrar tecnología en `spec.md`**: FR-006, FR-007 y CA-7 nombran
  la opción, el archivo y el control a pedido expreso del responsable, porque lo que se exige
  es justamente que esa línea esté escrita. Lo mismo hace la spec 003 con `GQL-02`. El resto
  del cómo (dónde se traduce el mensaje, forma del test) va en `plan.md`.
- La traducción del mensaje sigue el mismo criterio que las fallas 25 a 27: el mensaje de la
  biblioteca se reemplaza por uno fijo en castellano y se conserva `BAD_USER_INPUT`.
- El front (`window.consultar`) ya manda una operación por petición, así que no cambia.
- La falla 26 (alias y límite de intentos por intento) tiene su propia spec; esta spec sólo
  exige que los lotes no la esquiven ni consuman su cupo.
