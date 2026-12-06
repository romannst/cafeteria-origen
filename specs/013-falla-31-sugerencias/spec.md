# Feature Specification: Falla 31, mensajes que filtran el esquema

**Feature Branch**: `roman-strizzi/013-falla-31-sugerencias`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Falla 31 del TP final (responsable: Persona 2). Cuando alguien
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
   mal escrita (`productoss`), **Entonces** la consulta se rechaza y ningún mensaje de error
   contiene `productos` ni una sugerencia del tipo "Did you mean" o "¿Quisiste decir".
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
   escrito en un filtro (`precioMaximo`), **Entonces** ningún mensaje de error sugiere
   `precioMax`.
6. **CA-6** — **Dado** cualquiera de los casos anteriores, **Cuando** se rechaza la consulta,
   **Entonces** la respuesta sigue diciendo que la consulta es inválida (el cliente legítimo
   sabe que se equivocó), solo que sin proponer alternativas.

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
  con un mensaje que indique que la consulta es inválida.
- **FR-003**: Solo en desarrollo las sugerencias MAY mantenerse; en prueba se ocultan igual
  que en producción.
- **FR-004**: Si el modo de ejecución no está definido, el sistema MUST comportarse como en
  producción.
- **FR-005**: La protección MUST aplicarse a todas las operaciones del sistema, no solo a las
  del catálogo.
- **FR-006**: La batería de seguridad MUST incluir al menos un test que verifique FR-001 y que
  falle si la protección se quita.
- **FR-007**: El documento de seguridad de GraphQL MUST incluir la reflexión de la falla 31
  con el formato: qué es, cómo se observó, cómo se corrigió y qué test la cubre.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: En producción, 0 de las consultas mal escritas de la batería devuelven un nombre
  real del esquema en sus mensajes.
- **SC-002**: En desarrollo, las consultas mal escritas de la batería (por ejemplo
  `productoss`) muestran su sugerencia.
- **SC-003**: La falla 31 queda documentada y cubierta por al menos un test que corre en la
  batería de seguridad.

## Assumptions

- La falla 25 (no publicar el esquema ni el explorador en producción) la corrige Persona 1.
  Sin la falla 25 corregida, esta protección sirve de poco, y las dos se prueban juntas en
  la batería.
- El formato general de los errores lo define Persona 1. Esta spec solo exige que en
  producción no haya sugerencias, sin cambiar el resto del formato.
- "Producción" es el modo en que corre la aplicación con Docker Compose; "prueba" es el modo
  en que corren los tests y los E2E; "desarrollo" es el modo en que cada integrante corre la
  aplicación en su máquina.
