# Feature Specification: Catálogo con filtros y precio del dominio

**Feature Branch**: `feat/strizzi-catalogo`

**Created**: 2026-12-06

**Status**: Draft

**Input**: User description: "Funcionalidades 2 y 3 del TP final. El menú
del sitio muestra el catálogo de la cafetería y deja filtrarlo por tipo de producto, por origen
del café, por un texto libre y por un precio máximo. Un producto también se puede consultar por
su identificador: si no existe, la respuesta es 'nada', no un error. El precio de cada producto
es siempre el que calcula la regla del negocio (gramos de café por precio por gramo del origen,
más el precio base); por ejemplo, el expreso mediano de Colombia vale $7.360. Nadie más
recalcula precios. Los filtros no pueden permitir alterar la consulta (inyección)."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver el menú con sus precios (Priority: P1)

Como cliente sentado en la vereda con el celular, quiero ver el menú completo con el nombre y
el precio final de cada producto, para elegir qué pedir sin preguntarle al mozo.

**Why this priority**: sin el menú no hay pedido posible. Es el MVP de esta funcionalidad.

**Independent Test**: se consulta el catálogo sin filtros y se comparan la cantidad de
productos y los precios con la tabla del parcial.

**Acceptance Scenarios**:

1. **CA-1** — **Dado** el catálogo inicial de la cafetería, **Cuando** el cliente consulta el
   menú sin filtros, **Entonces** recibe los 20 productos activos: 9 expresos, 9 filtrados y
   2 de pastelería.
2. **CA-2** — **Dado** el catálogo inicial, **Cuando** el cliente consulta el menú,
   **Entonces** el expreso mediano de Colombia figura a $7.360, el expreso pocillo de Brasil a
   $5.020, el filtrado taza grande de Etiopía a $9.200 y el muffin a $2.500.
3. **CA-3** — **Dado** un café del catálogo, **Cuando** el cliente lo ve en el menú,
   **Entonces** también ve su origen con la descripción del origen y su tamaño; un producto de
   pastelería no muestra origen ni tamaño.
4. **CA-4** — **Dado** un producto dado de baja por el administrador, **Cuando** el cliente
   consulta el menú, **Entonces** ese producto no aparece.

---

### User Story 2 - Filtrar el menú (Priority: P1)

Como cliente, quiero filtrar el menú por tipo, por origen, por un texto o por cuánto quiero
gastar, para encontrar rápido lo que busco.

**Why this priority**: el menú tiene 20 productos y crece; los filtros ya existían en el sitio
y el cliente los usa a diario.

**Independent Test**: se aplica cada filtro por separado y combinados, y se verifica que todos
los productos devueltos lo cumplen y que no falta ninguno que lo cumpla.

**Acceptance Scenarios**:

1. **CA-5** — **Dado** el catálogo inicial, **Cuando** el cliente filtra por tipo expreso,
   **Entonces** recibe los 9 expresos y ningún otro producto.
2. **CA-6** — **Dado** el catálogo inicial, **Cuando** el cliente filtra por tipo pastelería,
   **Entonces** recibe 2 productos.
3. **CA-7** — **Dado** el catálogo inicial, **Cuando** el cliente filtra por origen Colombia,
   **Entonces** recibe 6 productos (3 tamaños de expreso y 3 de filtrado), todos de Colombia.
4. **CA-8** — **Dado** el catálogo inicial, **Cuando** el cliente busca el texto "muffin",
   **Entonces** recibe el muffin de chocolate.
5. **CA-9** — **Dado** el catálogo inicial, **Cuando** el cliente busca un texto que aparece
   solo en la descripción de un producto (por ejemplo "avellana"), **Entonces** recibe los
   productos cuya descripción lo contiene.
6. **CA-10** — **Dado** un catálogo con un expreso mediano de Colombia a $7.360 y un muffin a
   $2.500, **Cuando** el cliente filtra con un precio máximo de $3.000, **Entonces** recibe el
   muffin y no el expreso.
7. **CA-11** — **Dado** el catálogo inicial, **Cuando** el cliente filtra con un precio máximo
   igual al precio exacto de un producto ($7.360), **Entonces** ese producto está incluido.
8. **CA-12** — **Dado** el catálogo inicial, **Cuando** el cliente combina tipo filtrado,
   origen Etiopía y precio máximo de $7.000, **Entonces** recibe solo el filtrado pocillo
   ($4.640) y el filtrado mediano ($6.800) de Etiopía.
9. **CA-13** — **Dado** el catálogo inicial, **Cuando** el cliente busca un texto que no
   coincide con ningún producto, **Entonces** recibe una lista vacía, sin error.
10. **CA-22** — **Dado** el catálogo inicial, **Cuando** el cliente busca "etiopia" (sin
    tilde y en minúsculas), **Entonces** recibe los 6 productos de Etiopía.

---

### User Story 3 - Consultar un producto puntual (Priority: P2)

Como cliente (o como otra pantalla del sitio, por ejemplo el carrito), quiero consultar un
producto por su identificador, para ver sus datos y su precio actual.

**Why this priority**: lo necesitan el carrito y el seguimiento de pedidos, pero el menú
funciona sin esto.

**Independent Test**: se consulta un identificador existente y uno inexistente.

**Acceptance Scenarios**:

1. **CA-14** — **Dado** el expreso mediano de Colombia, **Cuando** se consulta su
   identificador, **Entonces** se recibe ese producto con tipo expreso y precio $7.360.
2. **CA-15** — **Dado** un identificador que no corresponde a ningún producto (por ejemplo
   99999), **Cuando** se consulta, **Entonces** la respuesta es "nada" y no un error.
3. **CA-16** — **Dado** un identificador con formato inválido (por ejemplo `abc` o
   `1 OR 1=1`), **Cuando** se consulta, **Entonces** la respuesta es "nada", no un error, y la
   respuesta no repite el texto recibido.
4. **CA-23** — **Dado** un producto dado de baja por el administrador, **Cuando** se consulta
   su identificador, **Entonces** se recibe el producto, marcado como inactivo (el carrito y
   los pedidos viejos lo siguen nombrando). Es intencional que sea público y traiga su precio
   actual: es el mismo dato que el producto tenía en el menú antes de la baja, y lo necesitan
   el carrito del sitio y los pedidos viejos.

---

### User Story 4 - Filtros que no se pueden usar para atacar (Priority: P1)

Como dueña de la cafetería, quiero que nada de lo que alguien escriba en los filtros pueda
cambiar lo que el sistema busca, para no reabrir las fallas corregidas en el TP4.

**Why this priority**: es una condición del TP: migrar no puede reabrir ninguna de las 24
fallas del TP4 (fallas 1 a 4: inyección SQL; fallas 5 a 7: XSS).

**Independent Test**: se envían los textos de ataque de la batería de seguridad del TP4 en
cada filtro y se verifica el resultado.

**Acceptance Scenarios**:

1. **CA-17** — **Dado** el catálogo inicial, **Cuando** se busca el texto
   `' OR '1'='1`, **Entonces** se recibe una lista vacía (ningún producto contiene ese texto
   literal).
2. **CA-18** — **Dado** el catálogo inicial, **Cuando** se filtra por el origen
   `Colombia' OR '1'='1`, **Entonces** no se recibe ningún producto de otro origen.
3. **CA-19** — **Dado** el catálogo inicial, **Cuando** se busca el texto
   `<script>alert(1)</script>`, **Entonces** la respuesta no lo devuelve como parte de los
   datos y el menú del sitio, si lo muestra, lo muestra como texto.
4. **CA-20** — **Dado** el catálogo inicial, **Cuando** se filtra con un precio máximo
   negativo, **Entonces** se recibe un error de datos inválidos (`BAD_USER_INPUT`) con un
   mensaje en castellano.
5. **CA-21** — **Dado** el catálogo inicial, **Cuando** se busca un texto de más de 100
   caracteres, **Entonces** se recibe un error de datos inválidos (`BAD_USER_INPUT`).
6. **CA-24** — **Dado** el catálogo inicial, **Cuando** se filtra por un tipo que no existe
   (`MATE`), **Entonces** se recibe un error de datos inválidos (`BAD_USER_INPUT`) y ningún
   producto.
7. **CA-25** — **Dado** el catálogo inicial, **Cuando** se filtra con un precio máximo no
   entero (`3000.5`), **Entonces** se recibe un error de datos inválidos (`BAD_USER_INPUT`).
8. **CA-26** — **Dado** el catálogo inicial, **Cuando** se filtra por un origen de más de 40
   caracteres, **Entonces** se recibe un error de datos inválidos (`BAD_USER_INPUT`) con un
   mensaje en castellano.

---

### Edge Cases

- Filtros vacíos (texto en blanco, sin origen) se comportan como si no se hubieran enviado.
- Un tipo de producto que no existe en la lista de tipos se rechaza como dato inválido antes de
  buscar.
- Un origen que no existe (por ejemplo "Perú") devuelve una lista vacía, sin error.
- La búsqueda por texto no distingue mayúsculas de minúsculas ("MUFFIN" encuentra el muffin).
- La búsqueda por texto ignora los acentos: "etiopia" encuentra "Etiopía" (CA-22).
- Un precio máximo de $0 devuelve una lista vacía, no un error.

## Clarifications

### Session 2026-12-06

- Q: ¿La búsqueda por texto ignora los acentos? → A: Sí. En el celular casi nadie escribe
  tildes; "etiopia" tiene que encontrar "Etiopía" (FR-004b, CA-22).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST listar todos los productos activos del catálogo cuando no se
  aplica ningún filtro, y MUST excluir los productos dados de baja.
- **FR-002**: El sistema MUST permitir filtrar por tipo de producto (expreso, filtrado,
  pastelería), por origen del café, por texto libre (buscado en nombre y descripción) y por
  precio máximo, en cualquier combinación. Combinados, los filtros se cumplen todos a la vez.
- **FR-003**: El precio de cada producto MUST ser el que resulta de la regla de precios del
  negocio (gramos × precio por gramo del origen + precio base; en pastelería, el precio base).
  Ninguna otra parte del sistema (incluido el sitio) MUST recalcularlo.
- **FR-004**: El filtro de precio máximo MUST compararse contra ese precio final, y MUST ser
  inclusivo.
- **FR-004b**: La búsqueda por texto MUST ignorar mayúsculas, minúsculas y acentos.
- **FR-005**: Los valores de los filtros MUST tratarse siempre como datos literales: ningún
  valor puede modificar el criterio de búsqueda.
- **FR-006**: La consulta por identificador MUST devolver "nada", sin error, cuando el
  producto no existe o el identificador tiene un formato inválido. Si el producto existe,
  MUST devolverlo aunque esté dado de baja, indicando que está inactivo (CA-23).
- **FR-007**: El sistema MUST rechazar con un error de datos inválidos (`BAD_USER_INPUT`) y un
  mensaje en castellano: un tipo inexistente, un precio máximo negativo o no entero, un texto
  de más de 100 caracteres y un origen de más de 40 caracteres.
- **FR-008**: Los mensajes de error MUST NOT repetir lo que escribió el usuario. Los mensajes
  propios (largo del texto y del origen, precio negativo) son fijos. Los de tipo inexistente y
  precio no entero los arma la biblioteca de GraphQL antes de llegar a esta funcionalidad:
  fuera de desarrollo los reemplaza por uno fijo la spec 013 (CA-10, CA-11).
- **FR-009**: El sitio MUST pedir solo los datos que muestra el menú (nombre, precio, tipo,
  origen, tamaño y descripción), y MUST mostrar todo texto como texto, nunca como código.
- **FR-010**: Un error al cargar el menú MUST mostrarse con un mensaje legible y MUST NOT
  borrar lo que el cliente ya tenía en pantalla (filtros elegidos y carrito).

### Key Entities *(include if feature involves data)*

- **Producto**: identificador, tipo (expreso, filtrado o pastelería), nombre, descripción,
  tamaño (solo cafés), gramos de café (solo cafés), origen (solo cafés), precio final y si está
  activo.
- **Origen (variedad)**: nombre (Brasil, Colombia, Etiopía) y descripción de su perfil de
  sabor. El precio por gramo es un dato de cada producto de café, no del origen.
- **Filtro del catálogo**: tipo, origen, texto y precio máximo; todos opcionales.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El cliente ve el menú completo, o filtrado, con una sola petición al servidor
  (hoy el sitio REST hace una por carga y otra por cada cambio de filtro).
- **SC-002**: El 100% de los precios mostrados coincide con la tabla de precios del parcial
  (los 20 productos).
- **SC-003**: El 100% de los textos de ataque de la batería de seguridad del TP4 sobre el
  catálogo sigue fallando como ataque (ningún producto de más, ningún script ejecutado).
- **SC-004**: El menú se actualiza al cambiar un filtro sin que el cliente pierda el carrito.

## Assumptions

- El catálogo inicial es el del TP4: 3 orígenes × 3 tamaños × 2 métodos (18 cafés) más 2
  productos de pastelería, con los identificadores de la carga inicial (el 5 es el expreso
  mediano de Colombia y el 19 el muffin).
- El precio máximo es inclusivo ("hasta $X"), porque así lo lee un cliente.
- El texto se busca en nombre y descripción, como ya hacía el sitio del TP4.
- El límite de 100 caracteres para el texto alcanza para cualquier búsqueda real del menú.
- La consulta del catálogo es pública: no requiere sesión.
- El alta, la baja y la modificación de productos se especifican aparte
  (`012-abm-productos`).
- Las protecciones generales del endpoint (profundidad, costo, tamaño, lotes) las especifican
  otros integrantes; esta spec solo cubre lo propio del catálogo.
