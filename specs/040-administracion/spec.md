# Feature Specification: Administración (usuarios, reportes y herramientas)

**Feature Branch**: `spec/castellini-040-administracion`

**Created**: 2026-12-17

**Status**: Draft

**Input**: User description: "Spec 040 del TP final, Persona 5: administración (funcionalidad 9).
Solo un administrador puede: (1) ver la lista de usuarios (identificador, nombre de usuario y
rol; nunca la contraseña); (2) cambiar el rol de otro usuario a uno de una lista cerrada (ADMIN,
BARISTA, MOZO, CLIENTE), sin poder cambiar su propio rol; si el usuario no existe se informa que
no se encontró, y el usuario modificado tiene que volver a iniciar sesión; (3) ver las ventas
por origen del café (Brasil, Colombia, Etiopía) con unidades y facturado, opcionalmente entre
dos fechas válidas donde "desde" no puede ser posterior a "hasta"; (4) ver un resumen para el
panel: facturación total, cantidad de pedidos, ticket promedio, producto más vendido y unidades
vendidas por tipo de producto; (5) probar la conexión con un servidor interno elegido de una
lista cerrada (127.0.0.1, localhost, db), respondiendo solo si hubo conexión o no, sin mostrar
nunca la salida del comando ni ejecutar nada que venga del usuario. Sin sesión: no autenticado.
Con sesión de cliente, mozo o barista: prohibido. Entrada inválida: entrada inválida. Usá los
códigos de error de la constitución. El panel de administración actual tiene que seguir
haciendo lo mismo que antes."

## Clarifications

### Session 2026-12-17

- Q: ¿El panel puede perder información que hoy muestra (el nombre de cada usuario y el
  detalle por producto de las ventas por origen)? → A: No. La consigna permite que cambien
  los nombres de los campos, pero no la información. El usuario suma su nombre a la lista, y
  las ventas por origen traen, además del total por origen con el rango de fechas opcional,
  el detalle por producto de cada origen (nombre del producto, unidades y total).
- Q: ¿Se acepta que la prueba de conexión deje de mostrar la salida del comando? → A: Sí. Es
  una corrección de seguridad y queda documentada como cambio intencional del panel.
- Q: ¿Se mantienen las demás decisiones por defecto (propio rol siempre rechazado, se cuentan
  todos los pedidos, orígenes y tipos siempre presentes con 0, empate por menor
  identificador, fechas AAAA-MM-DD incluidas en hora de Argentina)? → A: Sí, quedan como
  están.

## User Scenarios & Testing *(mandatory)*

Los ejemplos usan los datos de prueba: los usuarios `admin` (ADMIN), `barista` (BARISTA),
`mozo` (MOZO) y `cliente` (CLIENTE), y pedidos ya cargados con cafés de los tres orígenes y
pastelería.

### User Story 1 - Ver la lista de usuarios (Priority: P1)

Como administradora, quiero ver quiénes tienen cuenta y con qué rol, para saber a quién darle
o quitarle permisos.

**Why this priority**: es la puerta de entrada de la gestión de usuarios; sin la lista no se
puede elegir a quién cambiarle el rol.

**Independent Test**: con una sesión de admin se pide la lista y se verifica que están todos
los usuarios con su identificador, nombre de usuario, nombre y rol, y que ningún dato de
contraseña aparece en la respuesta.

**Acceptance Scenarios**:

1. **CA-1** — **Dado** una sesión de admin, **Cuando** pide la lista de usuarios, **Entonces**
   recibe a todos los usuarios registrados, cada uno con su identificador, su nombre de
   usuario, su nombre y su rol (uno de ADMIN, BARISTA, MOZO, CLIENTE).
2. **CA-2** — **Dado** una sesión de admin, **Cuando** pide la lista de usuarios, incluso
   pidiendo explícitamente un dato de contraseña, **Entonces** la respuesta no contiene
   ninguna contraseña ni nada derivado de ella, y pedir ese dato se rechaza como consulta
   inválida.

---

### User Story 2 - Cambiar el rol de otro usuario (Priority: P1)

Como administradora, quiero cambiarle el rol a un empleado (por ejemplo, pasar a un mozo a
barista), para que sus permisos acompañen su tarea, sin riesgo de quitarme a mí misma el
acceso de administradora.

**Why this priority**: es la única forma de dar permisos sin tocar la base a mano; corrige la
escalada de privilegios del TP4, que no se puede reabrir.

**Independent Test**: con una sesión de admin se cambia el rol de `mozo` a BARISTA, se
verifica que la lista muestra el rol nuevo y que la sesión que tenía `mozo` ya no sirve.

**Acceptance Scenarios**:

1. **CA-3** — **Dado** una sesión de admin y el usuario `mozo` con rol MOZO, **Cuando** le
   cambia el rol a BARISTA, **Entonces** recibe a `mozo` con rol BARISTA y la lista de
   usuarios lo muestra con ese rol.
2. **CA-4** — **Dado** que `mozo` tenía una sesión abierta, **Cuando** el admin le cambia el
   rol, **Entonces** la siguiente operación que `mozo` intenta con esa sesión se trata como
   sin sesión (`UNAUTHENTICATED`), y al volver a iniciar sesión obtiene los permisos del rol
   nuevo.
3. **CA-5** — **Dado** una sesión de admin, **Cuando** intenta cambiar su propio rol (a
   cualquier rol, incluso el mismo que ya tiene), **Entonces** recibe un error de permiso
   (`FORBIDDEN`) que dice que no puede cambiar su propio rol, su rol no cambia y su sesión
   sigue abierta.
4. **CA-6** — **Dado** una sesión de admin, **Cuando** cambia el rol de un usuario que no
   existe, **Entonces** recibe un error de usuario no encontrado (`NOT_FOUND`).
5. **CA-7** — **Dado** una sesión de admin, **Cuando** pide un rol que no está en la lista
   cerrada (por ejemplo "SUPERADMIN" o "admin" en minúsculas) o un identificador de usuario
   que no es un número entero positivo, **Entonces** recibe un error de datos inválidos
   (`BAD_USER_INPUT`) y ningún usuario cambia.
6. **CA-8** — **Dado** una sesión de admin y el usuario `barista` con rol BARISTA,
   **Cuando** le asigna el rol que ya tiene, **Entonces** la operación termina bien y
   devuelve al usuario sin cambios.

---

### User Story 3 - Ver las ventas por origen del café (Priority: P2)

Como dueña, quiero ver cuántas unidades se vendieron y cuánto se facturó de cada origen
(Brasil, Colombia, Etiopía), y qué productos de cada origen se vendieron, en todo el período
o entre dos fechas, para decidir qué café comprar.

**Why this priority**: es el reporte central del negocio, pero el panel funciona sin él.

**Independent Test**: con una sesión de admin se pide el reporte sin fechas y con un rango, y
se comparan las unidades, lo facturado y el detalle por producto con los pedidos de prueba.

**Acceptance Scenarios**:

1. **CA-9** — **Dado** una sesión de admin, **Cuando** pide el reporte sin fechas,
   **Entonces** recibe exactamente tres filas, una por origen (Brasil, Colombia, Etiopía),
   cada una con las unidades de café de ese origen vendidas en todos los pedidos y lo
   facturado por ellas en pesos enteros.
2. **CA-10** — **Dado** pedidos del 2026-12-01 y del 2026-12-10, **Cuando** el admin pide el
   reporte desde 2026-12-05 hasta 2026-12-10, **Entonces** solo cuentan los pedidos de esos
   días, con ambos extremos incluidos (el día "hasta" cuenta completo).
3. **CA-11** — **Dado** una sesión de admin, **Cuando** indica solo "desde" o solo "hasta",
   **Entonces** el reporte cuenta los pedidos a partir de esa fecha, o hasta esa fecha,
   respectivamente.
4. **CA-12** — **Dado** un origen sin ventas en el rango pedido, **Cuando** el admin pide el
   reporte, **Entonces** ese origen aparece igual, con 0 unidades y $0 facturados.
5. **CA-13** — **Dado** una sesión de admin, **Cuando** pide el reporte con una fecha que no
   es válida (formato distinto de AAAA-MM-DD, o un día que no existe como 2026-02-30),
   **Entonces** recibe un error de datos inválidos (`BAD_USER_INPUT`) que indica qué fecha
   está mal.
6. **CA-14** — **Dado** una sesión de admin, **Cuando** pide el reporte con "desde"
   posterior a "hasta", **Entonces** recibe un error de datos inválidos (`BAD_USER_INPUT`)
   que dice que "desde" no puede ser posterior a "hasta".
7. **CA-15** — **Dado** un producto cuyo precio cambió después de venderse, **Cuando** el
   admin pide el reporte, **Entonces** lo facturado usa el precio al que se vendió, no el
   precio actual.

---

### User Story 4 - Ver el resumen del panel (Priority: P2)

Como administradora, quiero ver de un vistazo cómo va el negocio (cuánto se facturó, cuántos
pedidos hubo, el ticket promedio, el producto más vendido y cuántas unidades se vendieron de
cada tipo de producto), apenas entro al panel.

**Why this priority**: es la primera pantalla del panel y hoy ya muestra estos números; tiene
que seguir haciéndolo.

**Independent Test**: con una sesión de admin se pide el resumen y se comparan los cinco
indicadores con los pedidos de prueba.

**Acceptance Scenarios**:

1. **CA-16** — **Dado** una sesión de admin y pedidos cargados, **Cuando** pide el resumen,
   **Entonces** recibe la facturación total (suma de los totales de los pedidos), la
   cantidad de pedidos, el ticket promedio (facturación ÷ pedidos, redondeado a pesos
   enteros), el producto más vendido con sus unidades, y las unidades vendidas de cada tipo
   de producto (expreso, filtrado, pastelería).
2. **CA-17** — **Dado** que todavía no hay pedidos, **Cuando** el admin pide el resumen,
   **Entonces** la facturación, la cantidad de pedidos y el ticket promedio son 0, no hay
   producto más vendido, y los tres tipos de producto aparecen con 0 unidades.
3. **CA-18** — **Dado** dos productos empatados en unidades vendidas, **Cuando** el admin pide
   el resumen, **Entonces** el más vendido es el de menor identificador, de modo que la
   respuesta es siempre la misma.

---

### User Story 5 - Probar la conexión con un servidor interno (Priority: P3)

Como administradora, quiero comprobar si la aplicación llega a la base de datos o a sí misma,
para saber si un problema es de red, sin poder usar esta herramienta para ejecutar otra cosa.

**Why this priority**: es una herramienta de diagnóstico ocasional; además mantiene cerrada la
inyección de comandos del TP4. Que deje de mostrarse la salida del comando es un cambio
intencional, aceptado por el equipo como corrección de seguridad.

**Independent Test**: con una sesión de admin se prueba cada servidor de la lista y uno que no
está, y se verifica que la respuesta es solo sí o no, o un error de datos inválidos.

**Acceptance Scenarios**:

1. **CA-19** — **Dado** una sesión de admin, **Cuando** prueba la conexión con un servidor de
   la lista (127.0.0.1, localhost o db) que responde, **Entonces** recibe solo "hubo
   conexión" (verdadero), sin ningún texto de la salida del comando.
2. **CA-20** — **Dado** una sesión de admin, **Cuando** prueba un servidor de la lista que no
   responde, o la prueba no termina dentro del tiempo límite, **Entonces** recibe solo "no
   hubo conexión" (falso), no un error.
3. **CA-21** — **Dado** una sesión de admin, **Cuando** pide probar un servidor que no está en
   la lista (por ejemplo "8.8.8.8", "db; cat /etc/passwd", "localhost && ls", "DB" o
   " localhost"), **Entonces** recibe un error de datos inválidos (`BAD_USER_INPUT`) y no se
   ejecuta ningún comando.
4. **CA-22** — **Dado** cualquier pedido de prueba de conexión, **Cuando** el sistema la
   ejecuta, **Entonces** lo que se ejecuta es siempre el mismo comando fijo, y lo único que
   aporta el pedido es la elección de uno de los tres servidores de la lista.

---

### User Story 6 - Solo un administrador puede administrar (Priority: P1)

Como dueña de la cafetería, quiero que nadie más que un administrador vea usuarios o reportes,
cambie roles o pruebe conexiones, para que un cliente o un empleado no puedan darse permisos
ni ver la facturación.

**Why this priority**: es la corrección de las fallas de autorización del TP4, que no se puede
reabrir; aplica a las cinco operaciones de esta spec.

**Independent Test**: cada una de las cinco operaciones se intenta sin sesión y con cada rol
que no es admin.

**Acceptance Scenarios**:

1. **CA-23** — **Dado** un visitante sin sesión, **Cuando** intenta cualquiera de las cinco
   operaciones, **Entonces** recibe un error de falta de sesión (`UNAUTHENTICATED`), no
   recibe datos y nada cambia.
2. **CA-24** — **Dado** un usuario con sesión de cliente, mozo o barista, **Cuando** intenta
   cualquiera de las cinco operaciones, **Entonces** recibe un error de permiso (`FORBIDDEN`),
   no recibe datos y nada cambia.
3. **CA-25** — **Dado** un usuario sin permiso, **Cuando** intenta cambiar el rol de un
   usuario que no existe, o pide un reporte con fechas inválidas, o prueba un servidor que no
   está en la lista, **Entonces** recibe el error de permiso (o de falta de sesión), no el de
   "no encontrado" ni el de datos inválidos: el permiso se controla antes que todo lo demás.

---

### User Story 7 - El panel de administración sigue funcionando (Priority: P1)

Como administradora, quiero que el panel siga mostrando y haciendo lo mismo que antes después
del cambio, para no perder herramientas de trabajo.

**Why this priority**: el TP final no puede romper lo que el TP4 ya ofrecía; la consigna
permite que cambien los nombres de los campos, pero no la información.

**Independent Test**: se recorre el panel con una sesión de admin (resumen, reportes,
usuarios, herramientas) y se comparan los datos con los que devuelven las operaciones.

**Acceptance Scenarios**:

1. **CA-26** — **Dado** una sesión de admin en el panel, **Cuando** abre el resumen,
   **Entonces** ve la facturación total, los pedidos registrados, el producto más vendido y
   las unidades por tipo; y en reportes ve además el ticket promedio.
2. **CA-27** — **Dado** una sesión de admin en el panel, **Cuando** abre la sección de
   usuarios, **Entonces** ve de cada usuario su identificador, nombre de usuario, nombre y
   rol, como antes; y **Cuando** cambia el rol de otro usuario desde la lista, el cambio se
   guarda y la lista se actualiza; si falla, ve el mensaje del error.
3. **CA-28** — **Dado** una sesión de admin en el panel, **Cuando** consulta las ventas por
   origen, con o sin fechas, **Entonces** ve el total de cada origen (unidades y facturado) y
   puede ver el detalle por producto de cada origen (nombre del producto, unidades y total),
   como antes; si las fechas son inválidas, ve el mensaje del error.
4. **CA-29** — **Dado** una sesión de admin en el panel, **Cuando** prueba la conexión con un
   servidor de la lista, **Entonces** ve solo si hubo conexión o no, sin la salida del
   comando (cambio intencional por seguridad).
5. **CA-30** — **Dado** un nombre de usuario con `<script>` o etiquetas HTML, **Cuando** el
   panel lo muestra en la lista de usuarios, **Entonces** se ve como texto y no se ejecuta.
6. **CA-31** *(US3)* — **Dado** una sesión de admin, **Cuando** pide el reporte, con o sin
   fechas, **Entonces** cada origen trae además su detalle por producto: el nombre de cada
   producto de ese origen vendido en el período, sus unidades y su total en pesos enteros,
   ordenado de más a menos unidades (y por nombre si empatan); la suma del detalle coincide
   con las unidades y lo facturado del origen, y un origen sin ventas trae el detalle vacío.
7. **CA-32** *(US1)* — **Dado** una sesión de admin y un usuario cuyo nombre es NULL en la
   base, **Cuando** pide la lista de usuarios, **Entonces** ese usuario aparece con nombre
   `''` (texto vacío), la consulta no falla (sin `errors`) y los demás usuarios llegan
   completos.

---

### Edge Cases

- Un administrador que le quita el rol ADMIN a otro administrador puede hacerlo; como nadie
  puede cambiar su propio rol, siempre queda al menos un administrador (el que hizo el cambio).
- Si dos administradores se cambian el rol uno al otro, cada operación se evalúa por separado
  y el que ya no es admin recibe `UNAUTHENTICATED` en su siguiente operación, porque su sesión
  se cerró.
- Las fechas se interpretan como días del calendario de la cafetería: "desde" cuenta desde el
  comienzo de ese día y "hasta" hasta el final de ese día.
- Un rango de un solo día (desde = hasta) es válido.
- La pastelería no tiene origen: no suma en el reporte por origen, pero sí en la facturación
  total, en el producto más vendido y en las unidades por tipo del resumen.
- Los productos dados de baja siguen contando en los reportes y en el resumen por los pedidos
  en que se vendieron, y aparecen en el detalle por producto de su origen.
- El detalle por producto respeta el mismo rango de fechas que el total del origen.
- Los mensajes de error no repiten lo que escribió el usuario (ni el servidor pedido, ni la
  fecha, ni el rol).
- Si el comando de prueba de conexión no está disponible en el servidor, la respuesta es "no
  hubo conexión", no un error con detalles del sistema.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: El sistema MUST permitir a un administrador ver la lista de todos los usuarios,
  cada uno con identificador, nombre de usuario, nombre y rol. La lista MUST NOT exponer contraseñas
  ni datos derivados de ellas, ni siquiera si se piden.
- **FR-002**: El sistema MUST permitir a un administrador cambiar el rol de otro usuario a uno
  de la lista cerrada ADMIN, BARISTA, MOZO, CLIENTE, y devolver el usuario con su rol nuevo.
- **FR-003**: Un administrador MUST NOT poder cambiar su propio rol; el intento MUST
  responderse con un error de permiso (`FORBIDDEN`) sin cambiar nada.
- **FR-004**: Cambiar el rol de un usuario que no existe MUST responderse con un error de
  usuario no encontrado (`NOT_FOUND`).
- **FR-005**: Al cambiar el rol de un usuario, el sistema MUST cerrar todas sus sesiones
  abiertas, para que tenga que volver a iniciar sesión con los permisos nuevos.
- **FR-006**: El sistema MUST permitir a un administrador ver, para cada uno de los tres
  orígenes (Brasil, Colombia, Etiopía), las unidades de café vendidas y lo facturado por
  ellas, calculado con el precio al que se vendió cada ítem. Los tres orígenes MUST aparecer
  siempre, con 0 si no tuvieron ventas. Cada origen MUST traer además su detalle por
  producto (nombre del producto, unidades y total), con el mismo período, ordenado de más a
  menos unidades y por nombre si empatan, y cuya suma coincide con el total del origen.
- **FR-007**: El reporte por origen MUST aceptar opcionalmente una fecha "desde" y una
  "hasta" en formato AAAA-MM-DD, ambas incluidas. Una fecha con otro formato o inexistente, o
  un "desde" posterior al "hasta", MUST responderse con un error de datos inválidos
  (`BAD_USER_INPUT`) y un mensaje en castellano que diga qué está mal.
- **FR-008**: El sistema MUST ofrecer a un administrador un resumen con: facturación total,
  cantidad de pedidos, ticket promedio en pesos enteros, producto más vendido (o ninguno si no
  hay ventas) con sus unidades, y unidades vendidas por cada tipo de producto (los tres tipos
  siempre presentes). Un empate en el más vendido se resuelve por el menor identificador.
- **FR-009**: El sistema MUST permitir a un administrador probar la conexión con un servidor
  de la lista cerrada 127.0.0.1, localhost, db, y responder solo si hubo conexión o no.
- **FR-010**: La prueba de conexión MUST NOT devolver ni registrar ante el cliente la salida
  del comando, sus errores ni el comando ejecutado; MUST ejecutar siempre el mismo comando fijo
  con el servidor elegido de la lista, sin pasar el valor recibido por un intérprete de
  comandos; y MUST terminar con "no hubo conexión" si no hay respuesta dentro de un tiempo
  límite.
- **FR-011**: Un servidor que no esté en la lista (comparado de forma exacta, sin recortar ni
  cambiar mayúsculas) MUST responderse con un error de datos inválidos (`BAD_USER_INPUT`) sin
  ejecutar nada.
- **FR-012**: Un rol fuera de la lista o un identificador de usuario que no sea un entero
  positivo MUST responderse con un error de datos inválidos (`BAD_USER_INPUT`).
- **FR-013**: Las cinco operaciones MUST exigir sesión (`UNAUTHENTICATED` si no hay) y rol
  administrador (`FORBIDDEN` si el rol no alcanza). El control de permiso MUST hacerse antes de
  validar los datos o buscar el usuario.
- **FR-014**: Los mensajes de error MUST estar en castellano, ser aptos para mostrarse al
  cliente y no repetir lo que escribió el usuario.
- **FR-015**: El panel de administración MUST seguir ofreciendo el resumen, los indicadores de
  reportes, las ventas por origen, la lista de usuarios con cambio de rol y la prueba de
  conexión, usando estas operaciones, sin perder información respecto de antes (en
  particular, el nombre de cada usuario y el detalle por producto de las ventas por origen),
  y MUST mostrar los datos como texto (nunca interpretados como HTML). La prueba de conexión
  del panel MUST mostrar solo si hubo conexión o no; dejar de mostrar la salida del comando es
  el único cambio intencional de información, por seguridad.

### Key Entities *(include if feature involves data)*

- **Usuario**: cuenta de la cafetería; para esta funcionalidad se expone su identificador, su
  nombre de usuario, su nombre y su rol. La contraseña existe pero nunca sale del sistema.
- **Rol**: uno de ADMIN, BARISTA, MOZO, CLIENTE; define qué puede hacer cada usuario.
- **Reporte por origen**: una fila por origen de café, con unidades vendidas y facturado en
  pesos, para un período opcional, y su detalle por producto.
- **Venta de un producto por origen**: una fila del detalle: nombre del producto, unidades y
  total en pesos dentro del período.
- **Resumen del panel**: facturación total, cantidad de pedidos, ticket promedio, producto más
  vendido con sus unidades y unidades por tipo de producto.
- **Servidor interno**: uno de 127.0.0.1, localhost, db; el resultado de probarlo es solo sí o
  no.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: El 100% de los intentos de usar cualquiera de las cinco operaciones sin rol admin
  se rechaza, para los cuatro casos (sin sesión, cliente, mozo, barista).
- **SC-002**: Ninguna respuesta de la lista de usuarios, en ninguna variante de consulta,
  contiene una contraseña o algo derivado de ella.
- **SC-003**: Ningún valor fuera de la lista de servidores provoca la ejecución de un comando,
  y ninguna respuesta de la prueba de conexión contiene texto de su salida.
- **SC-004**: Los números del reporte por origen y del resumen coinciden exactamente con los
  calculados a mano sobre los pedidos de prueba.
- **SC-005**: Un usuario al que se le cambió el rol no puede hacer ninguna operación más con
  su sesión anterior.
- **SC-006**: Una administradora que entra al panel ve el resumen y puede cambiar un rol o
  consultar las ventas por origen sin otras herramientas, igual que antes del cambio.
- **SC-007**: Toda la información que el panel mostraba antes sigue disponible después del
  cambio, salvo la salida del comando de la prueba de conexión (cambio intencional).

## Assumptions

- El rol que valida esta spec es el de la lista del esquema (ADMIN, BARISTA, MOZO, CLIENTE);
  el panel lo muestra en minúsculas como hoy.
- Para el cambio de rol se usa la misma regla para cualquier intento sobre la propia cuenta,
  aunque el rol pedido sea el mismo que ya tiene: la operación solo sirve para cambiar el rol
  de otro.
- La facturación, el ticket promedio y los reportes cuentan todos los pedidos registrados,
  como hace hoy el panel.
- Las fechas son días del calendario en la zona horaria de la cafetería (Argentina).
- El tiempo límite de la prueba de conexión es de unos pocos segundos (se fija en el plan);
  en las pruebas automáticas la conexión se simula, sin red.
- El nombre de cada usuario ya existe en el sistema (el panel lo muestra hoy); se agrega a los
  datos que expone el usuario.
- La consulta de ventas por origen del panel pasa de elegir un origen a mostrar los tres, con
  un rango de fechas opcional, y conserva el detalle por producto de cada origen.
- El resumen del panel, el nombre del usuario y el detalle por producto del reporte por origen
  no están en el esquema de referencia del enunciado: se agregan sin cambiar las firmas
  existentes y se documentan en el README. Las cuatro operaciones del esquema de referencia
  conservan sus firmas.
- Que la prueba de conexión del panel deje de mostrar la salida del comando es un cambio
  intencional por seguridad, aceptado por el equipo; se documenta en el README y en el
  informe de seguridad.
- Depende de la plataforma y la sesión (`001-endpoint-unico` y `002-sesion`): inicio y cierre
  de sesión, control de rol y cierre de las sesiones de un usuario.

## Fuera de alcance

- Las secciones del panel de pedidos, productos, carga de imágenes y cambio de la propia
  contraseña: siguen funcionando como hoy y las conectan sus propias specs. En particular, la
  UI de ABM (alta, baja y modificación) de productos del panel va en la spec 043, que depende
  de la 010.
- Excluir los pedidos cancelados de la facturación, el ticket promedio y los reportes.
- La falla 29: va en la spec 041.
