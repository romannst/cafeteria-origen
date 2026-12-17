# Feature Specification: Alta, baja y modificación de productos

**Feature Branch**: `feat/strizzi-abm-productos`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Parte de la funcionalidad 9 del TP final:
el contrato, las operaciones del servidor y sus pruebas para que un administrador dé de alta,
modifique y dé de baja productos del catálogo. La pantalla del panel se conecta en otra spec. Solo
un administrador puede hacerlo. Los datos se validan antes de guardarse, el precio final lo
sigue calculando la regla del negocio y dar de baja no borra el producto (los pedidos viejos lo
siguen nombrando)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Dar de alta un producto (Priority: P1)

Como administradora, quiero cargar un producto nuevo (por ejemplo una pastelería de
temporada), para que aparezca en el menú sin pedirle nada a un programador.

**Why this priority**: es la operación que más se usa del ABM y la base de las otras dos.

**Independent Test**: con una sesión de admin se da de alta un producto válido y se verifica
que aparece en el menú con el precio calculado.

**Acceptance Scenarios**:

1. **CA-1** — **Dado** una sesión de admin, **Cuando** da de alta una pastelería "Alfajor de
   maicena" con precio base $1.800, **Entonces** el producto queda activo, aparece en el menú y
   su precio final es $1.800.
2. **CA-2** — **Dado** una sesión de admin, **Cuando** da de alta un café filtrado de
   Colombia, tamaño "Jarra", con 40 g, precio base $3.200 y $180 por gramo, **Entonces** su
   precio final es 40 × 180 + 3.200 = $10.400.
3. **CA-3** — **Dado** una sesión de admin, **Cuando** da de alta un producto con un nombre
   que ya existe ("Muffin de chocolate"), **Entonces** recibe un error de datos inválidos
   (`BAD_USER_INPUT`) que dice que ya existe un producto con ese nombre, y no se crea nada.
   Lo mismo si el nombre solo difiere en mayúsculas ("muffin de chocolate").
4. **CA-4** — **Dado** una sesión de admin, **Cuando** da de alta un producto sin nombre, con
   un tipo inexistente o con un precio negativo, **Entonces** recibe un error de datos
   inválidos (`BAD_USER_INPUT`) con un mensaje que indica qué dato está mal.
5. **CA-5** — **Dado** una sesión de admin, **Cuando** da de alta un café sin origen, sin
   tamaño, sin gramos o sin precio por gramo, **Entonces** recibe un error de datos inválidos (`BAD_USER_INPUT`).
6. **CA-6** — **Dado** una sesión de admin, **Cuando** da de alta una pastelería indicando un
   origen, gramos de café o un precio por gramo mayor a $0, **Entonces** recibe un error de datos inválidos (`BAD_USER_INPUT`).

---

### User Story 2 - Modificar un producto (Priority: P1)

Como administradora, quiero corregir el precio o la descripción de un producto, para que el
menú refleje la realidad (por ejemplo, después de un aumento).

**Why this priority**: los precios cambian seguido; sin esto el menú queda desactualizado.

**Independent Test**: con una sesión de admin se cambia un solo dato de un producto y se
verifica que los demás datos no cambiaron.

**Acceptance Scenarios**:

1. **CA-7** — **Dado** el muffin a $2.500 y una sesión de admin, **Cuando** cambia solo su
   precio base a $2.800, **Entonces** el muffin pasa a costar $2.800 en el menú y conserva su
   nombre, su descripción y su tipo.
2. **CA-8** — **Dado** el expreso mediano de Colombia y una sesión de admin, **Cuando** cambia
   solo su descripción, **Entonces** su precio sigue siendo $7.360.
3. **CA-9** — **Dado** una sesión de admin, **Cuando** modifica un producto que no existe,
   **Entonces** recibe un error de producto no encontrado (`NOT_FOUND`).
4. **CA-10** — **Dado** una sesión de admin, **Cuando** modifica un producto con datos
   inválidos (precio negativo, nombre vacío o el nombre de otro producto), **Entonces**
   recibe un error de datos inválidos (`BAD_USER_INPUT`) y el producto no cambia.
5. **CA-11** — **Dado** un producto dado de baja y una sesión de admin, **Cuando** lo vuelve a
   activar, **Entonces** vuelve a aparecer en el menú.

---

### User Story 3 - Dar de baja un producto (Priority: P1)

Como administradora, quiero sacar del menú un producto que ya no vendemos, sin perder los
pedidos viejos que lo incluyen.

**Why this priority**: completa el ABM; sin baja, el menú ofrece cosas que no hay.

**Independent Test**: con una sesión de admin se da de baja un producto y se verifica que no
aparece en el menú pero un pedido viejo lo sigue mostrando.

**Acceptance Scenarios**:

1. **CA-12** — **Dado** la torta selva negra y una sesión de admin, **Cuando** la da de baja,
   **Entonces** deja de aparecer en el menú.
2. **CA-13** — **Dado** un pedido viejo que incluye un producto, **Cuando** el admin da de baja
   ese producto, **Entonces** el pedido sigue mostrando el producto y su total no cambia.
3. **CA-14** — **Dado** una sesión de admin, **Cuando** da de baja un producto que no existe,
   **Entonces** recibe un error de producto no encontrado (`NOT_FOUND`).
4. **CA-15** — **Dado** un producto ya dado de baja, **Cuando** el admin lo vuelve a dar de
   baja, **Entonces** la operación termina bien y el producto sigue de baja.

---

### User Story 4 - Solo un administrador puede cambiar el catálogo (Priority: P1)

Como dueña de la cafetería, quiero que nadie más que un administrador pueda tocar el
catálogo, para que un cliente o un empleado no puedan cambiar precios.

**Why this priority**: es la corrección de las fallas 18 y 19 del TP4 (autorización), que no
se puede reabrir.

**Independent Test**: cada una de las tres operaciones se intenta sin sesión y con cada rol
que no es admin.

**Acceptance Scenarios**:

1. **CA-16** — **Dado** un visitante sin sesión, **Cuando** intenta dar de alta, modificar o
   dar de baja un producto, **Entonces** recibe un error de falta de sesión
   (`UNAUTHENTICATED`) y el catálogo no cambia.
2. **CA-17** — **Dado** un usuario con sesión de cliente, mozo o barista, **Cuando** intenta
   cualquiera de las tres operaciones, **Entonces** recibe un error de permiso
   (`FORBIDDEN`) y el catálogo no cambia.
3. **CA-18** — **Dado** un usuario sin permiso, **Cuando** intenta modificar un producto que
   no existe, **Entonces** recibe el error de permiso, no el de "no encontrado" (no se le
   revela qué productos existen).

---

### Edge Cases

- Cambiar el tipo de un producto de café a pastelería (o al revés) exige que los datos
  queden coherentes con el nuevo tipo; si no, es un dato inválido.
- Un nombre con espacios al principio o al final se guarda sin ellos, y dos nombres que solo
  difieren en esos espacios o en mayúsculas se consideran el mismo.
- En una modificación, mandar un dato vacío explícitamente borra la descripción (queda vacía)
  o el origen, el tamaño y los gramos (para pasar un café a pastelería). En nombre, tipo,
  precios y estado, un dato vacío es un dato inválido.
- Los textos (nombre, descripción, tamaño) se guardan tal cual y el sitio los muestra como
  texto: un nombre con `<script>` no se ejecuta en el menú ni en el panel.
- Los mensajes de error no repiten lo que escribió el usuario.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST permitir a un administrador dar de alta un producto con:
  nombre, tipo, descripción y precio base; y, si es un café, también origen, tamaño, gramos
  de café y precio por gramo.
- **FR-002**: El sistema MUST validar antes de guardar: nombre de 1 a 80 caracteres y único,
  tipo de la lista (expreso, filtrado, pastelería), origen de la lista de orígenes, tamaño
  de 1 a 40 caracteres, gramos enteros entre 1 y 100, precios enteros entre 0 y 1.000.000 y descripción de hasta 300
  caracteres. Un dato inválido MUST responderse con un error de datos inválidos
  (`BAD_USER_INPUT`) y un mensaje en castellano que diga qué dato está mal.
- **FR-003**: Un café MUST tener origen, tamaño, gramos y precio por gramo; una pastelería
  MUST NOT tener origen, tamaño ni gramos, y su precio por gramo es 0.
- **FR-004**: El precio final de un producto creado o modificado MUST seguir calculándose con
  la regla de precios del negocio; el administrador carga los componentes, no el precio final.
- **FR-005**: La modificación MUST cambiar solo los datos enviados y conservar el resto.
- **FR-006**: La baja MUST ser lógica: el producto deja de aparecer en el menú, pero se
  conserva para los pedidos que ya lo incluyen. La baja de un producto ya dado de baja MUST
  terminar bien.
- **FR-007**: El administrador MUST poder reactivar un producto dado de baja.
- **FR-008**: Modificar o dar de baja un producto inexistente MUST responder con un error de
  producto no encontrado (`NOT_FOUND`).
- **FR-009**: Las tres operaciones MUST exigir sesión (`UNAUTHENTICATED` si no hay) y rol
  administrador (`FORBIDDEN` si el rol no alcanza). El control de permiso MUST hacerse antes de
  buscar el producto.
- **FR-010**: Cada operación MUST devolver el producto resultante con su precio final, para
  que el panel lo muestre sin otra consulta.

### Key Entities *(include if feature involves data)*

- **Producto**: el mismo de `010-catalogo-filtros`, más su estado (activo o dado de baja).
- **Datos de producto nuevo**: lo que carga el administrador; no incluye identificador, estado
  ni precio final, que los define el sistema.
- **Cambios de producto**: los mismos datos, todos opcionales, más el estado activo.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los intentos de cambiar el catálogo sin rol admin se rechaza, para
  las tres operaciones y los cuatro casos (sin sesión, cliente, mozo, barista).
- **SC-002**: Un administrador da de alta un producto y lo ve en el menú en una sola acción.
- **SC-003**: Ningún producto guardado tiene datos incoherentes con su tipo ni precios
  negativos.
- **SC-004**: Dar de baja un producto no cambia el total de ningún pedido existente.

## Assumptions

- Los orígenes válidos son los tres del catálogo (Brasil, Colombia, Etiopía), cada uno con su
  descripción de sabor. Sumar un origen nuevo queda fuera de esta funcionalidad.
- El precio por gramo lo carga el administrador por producto, como en el TP4.
- Los precios son enteros en pesos, igual que el precio final del esquema.
- La pantalla del panel que usa estas operaciones va en otra spec; esta cubre el
  contrato, las operaciones y sus pruebas.
- Esta spec no elimina las operaciones anteriores del catálogo y del panel: el panel las
  sigue usando hasta que su spec lo migre, y esa migración las elimina junto con sus tests
  (research R7). Así el panel nunca queda roto entre dos integraciones.
- Estas tres operaciones no están en el esquema de referencia del enunciado: se agregan y se
  documentan en el README.
