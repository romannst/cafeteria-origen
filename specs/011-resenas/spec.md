# Feature Specification: Reseñas de clientes con sesión

**Feature Branch**: `feat/strizzi-resenas`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Funcionalidad 7 del TP final. Cualquier
visitante puede leer las reseñas de la cafetería. Para publicar una reseña hay que haber
iniciado sesión: el autor es el usuario de la sesión, no un nombre que se escribe a mano. El
texto tiene entre 1 y 500 caracteres y el puntaje es un entero de 1 a 5. El texto se guarda
tal cual lo escribió la persona y se muestra siempre como texto, para que nadie pueda inyectar
código en la página (falla 6 del TP4)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Leer las reseñas (Priority: P1)

Como visitante del sitio, quiero leer lo que opinaron otros clientes, con su puntaje, para
decidir si vengo a la cafetería.

**Why this priority**: las reseñas ya se muestran hoy en el sitio; no se puede perder lo que
existe.

**Independent Test**: sin iniciar sesión, se consultan las reseñas y se verifica el orden y
los datos de cada una.

**Acceptance Scenarios**:

1. **CA-1** — **Dado** que hay reseñas publicadas, **Cuando** un visitante sin sesión las
   consulta, **Entonces** recibe todas, de la más nueva a la más vieja, cada una con autor,
   texto, puntaje y fecha de publicación.
2. **CA-2** — **Dado** que no hay reseñas, **Cuando** un visitante las consulta, **Entonces**
   recibe una lista vacía, sin error, y el sitio muestra "Todavía no hay reseñas".
3. **CA-3** — **Dado** una reseña cuyo texto es `<script>alert(1)</script>`, **Cuando** el
   sitio la muestra, **Entonces** se ve el texto literal y no se ejecuta ningún código.

---

### User Story 2 - Publicar una reseña (Priority: P1)

Como cliente que inició sesión, quiero dejar mi opinión con un puntaje, para contar mi
experiencia.

**Why this priority**: es la parte nueva de la funcionalidad y la que exige el enunciado.

**Independent Test**: con una sesión de cliente se publica una reseña válida y se verifica que
aparece primera en la lista, con el autor de la sesión.

**Acceptance Scenarios**:

1. **CA-4** — **Dado** un cliente con sesión iniciada, **Cuando** publica una reseña con texto
   "Muy rico el expreso" y puntaje 5, **Entonces** la reseña queda publicada con su nombre
   como autor, ese texto, puntaje 5 y la fecha actual, y aparece primera en la lista.
2. **CA-5** — **Dado** un cliente con sesión, **Cuando** publica un texto de exactamente 1
   carácter, y otro de exactamente 500, **Entonces** las dos reseñas se publican.
3. **CA-6** — **Dado** un cliente con sesión, **Cuando** publica un texto con caracteres
   especiales (`<b>`, comillas, emojis, acentos), **Entonces** se guarda exactamente igual a
   como lo escribió.
4. **CA-7** — **Dado** un cliente con sesión, **Cuando** publica una reseña, **Entonces** la
   operación no ofrece ninguna forma de indicar el autor y la reseña queda guardada con el
   autor de la sesión.
5. **CA-8** — **Dado** un usuario del personal (barista, mozo o admin) con sesión, **Cuando**
   publica una reseña válida, **Entonces** se publica igual que la de un cliente.
6. **CA-15** — **Dado** un usuario con sesión cuyo nombre de login es `vale` y su nombre
   visible es "Valentina", **Cuando** publica una reseña, **Entonces** el autor que ve
   cualquier visitante es "Valentina" y la respuesta no contiene `vale`; si no tuviera nombre
   visible, el autor sería "Cliente".

---

### User Story 3 - Rechazar reseñas inválidas o anónimas (Priority: P1)

Como dueña de la cafetería, quiero que solo se publiquen reseñas de personas identificadas y
con datos válidos, para evitar spam y contenido roto.

**Why this priority**: es el control que agrega el TP final sobre el TP4 (antes eran
anónimas).

**Independent Test**: se intentan publicar reseñas sin sesión y con datos fuera de rango, y se
verifica el error y que no se guardó nada.

**Acceptance Scenarios**:

1. **CA-9** — **Dado** un visitante sin sesión, **Cuando** intenta publicar una reseña válida,
   **Entonces** recibe un error de falta de sesión (`UNAUTHENTICATED`) y no se guarda nada.
2. **CA-10** — **Dado** un cliente con sesión, **Cuando** publica un texto vacío o formado solo
   por espacios, **Entonces** recibe un error de datos inválidos (`BAD_USER_INPUT`) y no se
   guarda nada.
3. **CA-11** — **Dado** un cliente con sesión, **Cuando** publica un texto de 501 caracteres,
   **Entonces** recibe un error de datos inválidos (`BAD_USER_INPUT`).
4. **CA-12** — **Dado** un cliente con sesión, **Cuando** publica con puntaje 0 o 6,
   **Entonces** recibe un error de datos inválidos (`BAD_USER_INPUT`) con un mensaje que dice
   que el puntaje va de 1 a 5.
5. **CA-13** — **Dado** un cliente con sesión, **Cuando** publica con un puntaje no entero
   (3.5), **Entonces** la reseña se rechaza como dato inválido y no se guarda nada.
6. **CA-14** — **Dado** cualquiera de los rechazos anteriores, **Cuando** se recibe el error,
   **Entonces** el mensaje está en castellano, no repite el texto enviado y el formulario del
   sitio conserva lo que la persona había escrito. Para el puntaje no entero (CA-13), el
   mensaje lo arma la biblioteca de GraphQL antes de llegar a esta funcionalidad: fuera de
   desarrollo lo reemplaza por uno fijo la spec 013 (CA-10).

---

### User Story 4 - Moderar reseñas (Priority: P1)

Como dueña de la cafetería, quiero poder borrar una reseña ofensiva o de spam, para que el
sitio no muestre contenido que no corresponde.

**Why this priority**: el TP4 ya permitía que un administrador borrara reseñas, y esa
corrección de permisos no se puede perder al migrar (lo marcó la revisión de la PR #12).

**Independent Test**: con una sesión de admin se borra una reseña y se verifica que deja de
aparecer; con cualquier otro rol o sin sesión, el intento se rechaza y la reseña sigue.

**Acceptance Scenarios**:

1. **CA-16** — **Dado** una sesión de admin y una reseña publicada, **Cuando** la elimina,
   **Entonces** recibe la reseña eliminada y la reseña deja de aparecer en la lista pública.
2. **CA-17** — **Dado** un visitante sin sesión, **Cuando** intenta eliminar una reseña,
   **Entonces** recibe un error de falta de sesión (`UNAUTHENTICATED`) y la reseña sigue.
3. **CA-18** — **Dado** un usuario con sesión de cliente, mozo o barista, **Cuando** intenta
   eliminar una reseña (incluso una propia), **Entonces** recibe un error de permiso
   (`FORBIDDEN`) y la reseña sigue.
4. **CA-19** — **Dado** una sesión de admin, **Cuando** elimina una reseña que no existe o con
   un identificador que no es un entero positivo, **Entonces** recibe un error de no
   encontrada (`NOT_FOUND`). Un usuario sin permiso recibe el error de permiso aunque la
   reseña no exista: el permiso se controla primero.

---

### Edge Cases

- El largo se mide en caracteres, no en bytes: un texto de 500 emojis es válido. Se cuentan
  caracteres Unicode (code points): un emoji compuesto, como una bandera o un emoji con tono de
  piel, puede contar más de 1.
- Los espacios al principio y al final no cuentan para decidir si el texto está vacío, pero el
  texto se guarda tal cual.
- Si la sesión venció entre que se cargó la página y se envió la reseña, el resultado es el
  mismo que sin sesión (CA-9) y el sitio invita a iniciar sesión sin perder el texto.
- Las reseñas que ya existían del TP4 (anónimas, con autor escrito a mano) se siguen mostrando
  con el autor que tenían ("Cliente" si no tenían ninguno), salvo las que no tienen un puntaje
  de 1 a 5, que no se muestran.

## Clarifications

### Session 2026-12-06

- Q: ¿Qué se muestra como autor de una reseña nueva? → A: El nombre visible del usuario, o
  "Cliente" si no tiene. No se muestra el nombre de login, para no ayudar a quien quiera
  adivinar contraseñas (FR-005, CA-15).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST permitir que cualquier visitante, con o sin sesión, lea todas las
  reseñas, ordenadas de la más nueva a la más vieja.
- **FR-002**: Cada reseña MUST mostrar autor, texto, puntaje (1 a 5) y fecha de publicación.
- **FR-003**: El sistema MUST exigir una sesión iniciada para publicar una reseña, y MUST
  rechazar el intento sin sesión con un error de falta de sesión (`UNAUTHENTICATED`).
- **FR-004**: El autor de una reseña nueva MUST ser el usuario de la sesión. El sistema MUST
  NOT aceptar un autor enviado por el cliente.
- **FR-005**: El autor que se muestra públicamente MUST ser el nombre visible del usuario
  (por ejemplo "Valentina"), o "Cliente" si no tiene uno. El sistema MUST NOT mostrar el
  nombre de usuario de login.
- **FR-006**: El texto MUST tener entre 1 y 500 caracteres y no estar formado solo por
  espacios; el puntaje MUST ser un entero entre 1 y 5. Si no, el sistema MUST responder con un
  error de datos inválidos (`BAD_USER_INPUT`) con un mensaje en castellano.
- **FR-007**: El texto MUST guardarse tal cual se recibió, sin modificarlo ni recortarlo.
- **FR-008**: El sitio MUST mostrar autor y texto siempre como texto, nunca como código.
- **FR-009**: Ante un error al publicar, el sitio MUST mostrar el mensaje y MUST conservar lo
  escrito en el formulario.
- **FR-010**: El formulario del sitio MUST NOT pedir el nombre del autor.
- **FR-011**: Solo un administrador MUST poder eliminar una reseña. Sin sesión se responde
  `UNAUTHENTICATED`; con otro rol, `FORBIDDEN`; una reseña inexistente, `NOT_FOUND`. El
  permiso se controla antes de buscar la reseña.
- **FR-012**: Una reseña eliminada MUST dejar de aparecer en la lista pública.

### Key Entities *(include if feature involves data)*

- **Reseña**: identificador, autor, texto, puntaje (1 a 5) y fecha de publicación.
- **Usuario de la sesión**: la persona identificada que publica; de ella sale el autor.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los intentos de publicar sin sesión se rechaza y no deja ningún dato
  guardado.
- **SC-002**: El 100% de los textos de ataque de la batería del TP4 sobre reseñas se muestra
  como texto, sin ejecutarse.
- **SC-003**: Un cliente con sesión publica una reseña y la ve en la lista en una sola acción,
  sin recargar la página.
- **SC-004**: Ninguna reseña guardada tiene un puntaje fuera de 1 a 5 ni un texto de más de
  500 caracteres.

## Assumptions

- "Usuario logueado" incluye a todos los roles (cliente, mozo, barista, admin), porque el
  enunciado no restringe por rol.
- No hay límite de reseñas por usuario en esta versión. El abuso masivo lo cubren los límites
  generales del endpoint, que especifican otros integrantes.
- La baja de reseñas por un administrador existía en el TP4 como ruta REST y se conserva como
  operación GraphQL (US4). No figura en el esquema de referencia: se agrega y se documenta en
  el README. La baja es definitiva, como en el TP4. Un botón en el panel para usarla queda
  para la spec del panel; esta spec entrega la operación, sus pruebas y un ejemplo.
- Las reseñas existentes del TP4 se conservan; su "calificación" pasa a llamarse "puntaje".
- El inicio y el cierre de sesión son la funcionalidad 8, fuera de esta spec.
