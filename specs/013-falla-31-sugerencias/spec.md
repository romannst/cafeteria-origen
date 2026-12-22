# Feature Specification: Falla 31, mensajes que filtran el esquema

**Feature Branch**: `fix/strizzi-falla-31`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Falla 31 del TP final. Cuando alguien
escribe mal el nombre de una operación o de un dato, el servidor responde con sugerencias del
tipo '¿Quisiste decir cambiarRol?'. Así, un atacante que no puede descargar el esquema
(falla 25) igual puede ir descubriendo las operaciones ocultas, incluidas las de
administración, probando nombres parecidos. En producción esas sugerencias tienen que estar
desactivadas. En desarrollo pueden seguir, porque ayudan a programar."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - No revelar nombres en producción (Priority: P1)

Como dueña de la cafetería, quiero que el sistema en producción no le sugiera a nadie los
nombres de las operaciones y los datos que existen, para que no se pueda reconstruir la API
de administración a fuerza de prueba y error.

**Why this priority**: es la falla que hay que corregir; sin esto, la protección de la falla
25 (no publicar el esquema) se puede esquivar.

**Independent Test**: con el servidor en modo producción, se envían consultas con nombres mal
escritos y se revisa que ningún mensaje de error contenga el nombre real.

**Acceptance Scenarios**:

1. **CA-1** — **Dado** el servidor en producción, **Cuando** alguien consulta una operación
   mal escrita (`productoss`), **Entonces** la consulta se rechaza, ningún mensaje de error
   contiene el texto `productos` (ni la sugerencia ni lo que escribió el cliente, que tampoco
   se repite) y no aparece "Did you mean" ni "¿Quisiste decir".
2. **CA-2** — **Dado** el servidor en producción, **Cuando** alguien intenta una operación de
   administración mal escrita (`cambiarRo`), **Entonces** ningún mensaje de error contiene
   `cambiarRol`.
3. **CA-3** — **Dado** el servidor en producción, **Cuando** alguien pide un dato mal escrito
   dentro de un producto (`precioo`), **Entonces** ningún mensaje de error contiene `precio`
   como sugerencia.
4. **CA-4** — **Dado** el servidor en producción, **Cuando** alguien usa un valor de tipo de
   producto mal escrito (`EXPRESSO`), **Entonces** ningún mensaje de error sugiere
   `EXPRESO`.
5. **CA-5** — **Dado** el servidor en producción, **Cuando** alguien usa un argumento mal
   escrito en un filtro (`precioMaximo`), **Entonces** ningún mensaje de error contiene el
   texto `precioMax`.
6. **CA-6** — **Dado** cualquiera de los casos anteriores, **Cuando** se rechaza la consulta,
   **Entonces** la respuesta es un error de datos inválidos (`BAD_USER_INPUT`) con un mensaje
   fijo en castellano que dice que la consulta no es válida (el cliente legítimo sabe que se
   equivocó), sin proponer alternativas ni repetir lo que escribió.

### User Story 1b - No repetir la entrada en los errores de tipo (Priority: P1)

Como dueña de la cafetería, quiero que un dato con el tipo equivocado (un número con
decimales donde va un entero, un texto donde va un número, un valor fuera de una lista
cerrada) se rechace sin que el mensaje repita lo que mandó el cliente, para que el error no
sirva para reflejar contenido ni para tantear el esquema.

**Why this priority**: lo encontró la revisión de la spec: los mensajes de tipo que arma la
biblioteca de GraphQL repiten el valor recibido, y eso contradice los CA de 010 y 011 que dicen
que los mensajes no repiten la entrada.

**Independent Test**: con el servidor en producción, se mandan valores del tipo equivocado y
se revisa que el mensaje sea el fijo y no contenga el valor.

**Acceptance Scenarios**:

1. **CA-10** — **Dado** el servidor en producción, **Cuando** alguien manda en una variable un
   número con decimales (`3.5`) o un texto (`<script>x</script>`) donde va un entero,
   **Entonces** recibe `BAD_USER_INPUT` con el mensaje fijo "Algún dato enviado no tiene el
   formato esperado." y el mensaje no contiene `3.5` ni `<script>`.
2. **CA-11** — **Dado** el servidor en producción, **Cuando** alguien manda un valor fuera de
   una lista cerrada (`<b>X</b>` como tipo de producto), en una variable o escrito en la
   consulta, **Entonces** recibe `BAD_USER_INPUT` con un mensaje fijo que no contiene `<b>X</b>`.
3. **CA-12** — **Dado** el servidor en producción, **Cuando** un error lo arma el propio
   sistema (una validación con su mensaje en castellano, un "no encontrado", o los límites de
   profundidad y de alias), **Entonces** su mensaje y su código se conservan tal cual: solo se
   reemplazan los mensajes que arma la biblioteca de GraphQL.

---

### User Story 2 - Sugerencias útiles mientras se desarrolla (Priority: P2)

Como integrante del equipo, quiero seguir viendo las sugerencias cuando trabajo en mi
máquina, para encontrar rápido mis errores de tipeo.

**Why this priority**: no es seguridad, es comodidad; pero desactivar las sugerencias en
todos los entornos haría más lento el desarrollo sin ningún beneficio.

**Independent Test**: con el servidor en modo desarrollo, se envía una consulta mal escrita y
se verifica que aparece la sugerencia.

**Acceptance Scenarios**:

1. **CA-7** — **Dado** el servidor en modo desarrollo, **Cuando** alguien consulta
   `productoss`, **Entonces** el mensaje de error sugiere `productos`.

---

### User Story 3 - Evidencia y reflexión de la falla (Priority: P1)

Como docente que corrige el TP, quiero ver cómo se observó la falla, cómo se corrigió, qué
test la cubre y qué cambiaría en un proyecto real.

**Why this priority**: el enunciado pide que cada falla 25–32 se observe a mano, se explique,
se corrija y se cubra con un test.

**Independent Test**: se lee la sección de la falla 31 en el documento de seguridad.

**Acceptance Scenarios**:

1. **CA-8** — **Dado** el documento de seguridad de GraphQL, **Cuando** se busca la falla 31,
   **Entonces** tiene las cuatro partes: qué es, cómo se observó en localhost (con la
   respuesta antes de la corrección), cómo se corrigió y qué test la cubre, más una reflexión
   sobre un proyecto real.
2. **CA-9** — **Dado** la batería de seguridad del proyecto, **Cuando** se ejecuta,
   **Entonces** incluye al menos un test de la falla 31 que falla si se vuelven a activar las
   sugerencias en producción.

---

### Edge Cases

- Una consulta con varios errores de tipeo a la vez no sugiere nada en ninguno de sus errores.
- Una consulta que ni siquiera se puede leer (sintaxis rota) también recibe un mensaje fijo,
  sin repetir el fragmento que no se entendió.
- Un nombre que coincide exactamente con uno existente no se ve afectado: funciona igual en
  los dos modos.
- Solo el modo desarrollo muestra sugerencias. En producción, en prueba y en cualquier modo no
  definido se ocultan (ante la duda, no se revela nada).
- La protección no depende de qué operación se pidió: vale también para las operaciones que
  agregan otros integrantes.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: En producción, ningún mensaje de error MUST incluir sugerencias de nombres de
  operaciones, datos, argumentos o valores existentes.
- **FR-002**: En producción, una consulta con nombres inexistentes MUST seguir rechazándose
  con un mensaje fijo en castellano que indique que la consulta es inválida.
- **FR-002a**: En producción, los mensajes que arma la biblioteca de GraphQL al leer, validar
  o convertir los datos de una consulta MUST reemplazarse por mensajes fijos en castellano que
  no repitan nada de lo que mandó el cliente, conservando el código `BAD_USER_INPUT`. Los
  mensajes que arma el propio sistema MUST conservarse.
- **FR-003**: Solo en desarrollo las sugerencias MAY mantenerse; en prueba se ocultan igual
  que en producción.
- **FR-004**: Si el modo de ejecución no está definido, el sistema MUST comportarse como en
  producción.
- **FR-005**: La protección MUST aplicarse a todas las operaciones del sistema, no solo a las
  del catálogo.
- **FR-006**: La batería de seguridad MUST incluir al menos un test que verifique FR-001 y que
  falle si la protección se quita.
- **FR-007**: El documento de seguridad de GraphQL MUST incluir la reflexión de la falla 31
  con el formato: qué es, cómo se observó, cómo se corrigió y qué test la cubre. Es el único
  requisito sin test automático (CA-8): se verifica en la revisión del PR.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En producción, 0 de las consultas mal escritas de la batería devuelven un nombre
  real del esquema o un valor enviado por el cliente en sus mensajes.
- **SC-002**: En desarrollo, las consultas mal escritas de la batería (por ejemplo
  `productoss`) muestran su sugerencia.
- **SC-003**: La falla 31 queda documentada y cubierta por al menos un test que corre en la
  batería de seguridad.

## Assumptions

- La falla 25 (no publicar el esquema ni el explorador en producción) tiene su propia spec.
  Sin la falla 25 corregida, esta protección sirve de poco, y las dos se prueban juntas en
  la batería.
- El formato general de los errores ya está definido. Esta spec solo exige que en
  producción no haya sugerencias, sin cambiar el resto del formato.
- Los modos se definen por la variable `NODE_ENV`: "desarrollo" es `development`;
  "producción" es `production`; "prueba" es `test`, el de los tests. Cualquier otro valor, o
  ninguno, se trata como producción (FR-004).
- Hoy `docker-compose.yml` arranca con `NODE_ENV: development`, así que la entrega levantada
  con Compose muestra las sugerencias (y la introspección de la falla 25). Que Compose pase a
  `production` es una decisión del grupo, fuera de esta spec. Mientras tanto, la evidencia del
  "después" se toma con `NODE_ENV=production`.
