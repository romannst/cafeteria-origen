# Feature Specification: Sección de productos del panel con GraphQL

**Feature Branch**: `feat/strizzi-panel-productos`

**Created**: 2026-12-20

**Status**: Draft

**Input**: User description: "La sección de productos del panel de administración deja de
usar las rutas REST y pasa a GraphQL. Listar usa la consulta de productos de la spec 010; el
alta, la edición y la baja usan las operaciones de la spec 012. El panel hace lo mismo que
hoy: los mensajes se muestran como texto y los errores dicen qué pasó. Después se borran las
rutas REST de productos y los tests heredados que las usaban, según la tabla R7 de la 012 y
la tarea T033 de la 010. Depende de la 010 y la 012 en `tp-final`."

## Contexto

La spec 040 migró el resto del panel y dejó afuera la sección de productos: "la UI de ABM …
de productos del panel va en la spec 043". Hoy esa sección sigue usando las rutas REST
(`GET /api/productos` para listar y `POST`, `PUT` y `DELETE /api/admin/productos` para el
ABM), que la 010 y la 012 dejaron vivas a propósito para no romper el panel entre dos
integraciones (012 research R7). Esta spec conecta el panel con las operaciones GraphQL que
ya existen y, como es la última que usa esas rutas, las borra junto con sus tests.

Al revisar la sección se encontró que **la edición no tiene cómo empezar**: el formulario
tiene un campo oculto con el id del producto y el panel guarda los productos listados, pero
ningún botón carga un producto en el formulario. Por eso "editar" hoy solo funciona si
alguien completa el id a mano desde las herramientas del navegador. Esta spec agrega el botón
"Editar" que faltaba (User Story 3).

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ver el catálogo en el panel (Priority: P1)

Como administradora, quiero ver en el panel la lista de productos que están en el menú, con
su tipo, origen y precio, para saber qué hay antes de cambiar algo.

**Why this priority**: sin la lista no se puede borrar ni editar nada; es la base de la
sección.

**Independent Test**: con una sesión de admin se abre la pestaña Productos y se comparan las
filas con el menú del sitio.

**Acceptance Scenarios**:

1. **CA-1** — **Dado** una sesión de admin, **Cuando** abre la pestaña Productos,
   **Entonces** ve una fila por cada producto activo con número, nombre, tipo, origen y
   precio final, los mismos que muestra el menú del sitio.
2. **CA-2** — **Dado** una pastelería en la lista, **Cuando** se muestra su fila,
   **Entonces** la columna de origen dice "—".
3. **CA-3** — **Dado** un producto con `<script>` en el nombre, **Cuando** se muestra la
   lista, **Entonces** el nombre aparece como texto y no se ejecuta nada.
4. **CA-4** — **Dado** que el servidor responde con error al listar, **Cuando** se abre la
   pestaña, **Entonces** la administradora ve un mensaje que dice que no se pudo cargar el
   catálogo, no una tabla vacía sin explicación.

---

### User Story 2 - Dar de alta un producto desde el panel (Priority: P1)

Como administradora, quiero completar el formulario y guardar un producto nuevo, para que
aparezca en el menú.

**Why this priority**: es el uso principal del formulario del panel.

**Independent Test**: con una sesión de admin se carga un café y una pastelería y se
verifica que los dos aparecen en la lista con el precio calculado.

**Acceptance Scenarios**:

1. **CA-5** — **Dado** una sesión de admin y el formulario vacío, **Cuando** carga un café
   filtrado de Colombia, tamaño "Mediano", con 20 g, precio base $2.500 y $140 por gramo, y
   guarda, **Entonces** ve "Producto guardado correctamente.", el formulario se limpia y el
   producto aparece en la lista a $5.300.
2. **CA-6** — **Dado** una sesión de admin, **Cuando** elige el tipo Pastelería, completa
   nombre y precio base y guarda, **Entonces** el producto se crea sin origen, tamaño ni
   gramos y sin precio por gramo, aunque esos campos del formulario tengan un valor cargado.
3. **CA-7** — **Dado** una sesión de admin, **Cuando** guarda un producto con un nombre que
   ya existe, **Entonces** ve "No se pudo guardar: " seguido del mensaje del servidor (que ya
   existe un producto con ese nombre), el formulario conserva lo escrito y la lista no
   cambia.
4. **CA-8** — **Dado** una sesión de admin, **Cuando** guarda un café sin origen o con
   gramos fuera de rango, **Entonces** ve "No se pudo guardar: " seguido del mensaje del
   servidor que dice qué dato está mal, y el formulario conserva lo escrito.

---

### User Story 3 - Editar un producto desde el panel (Priority: P2)

Como administradora, quiero tocar "Editar" en una fila, corregir algún dato en el formulario
y guardar, para actualizar el menú sin cargar el producto de nuevo.

**Why this priority**: los precios cambian seguido, pero el alta y la baja ya cubren lo
mínimo; hoy la edición no se puede iniciar desde la pantalla (ver Contexto).

**Independent Test**: con una sesión de admin se edita el precio base del muffin y se
verifica que la lista lo muestra con el precio nuevo y el mismo nombre.

**Acceptance Scenarios**:

1. **CA-9** — **Dado** la lista de productos, **Cuando** la administradora toca "Editar" en
   la fila del muffin, **Entonces** el formulario se completa con su nombre, tipo,
   descripción, origen, tamaño y gramos, muestra su precio final actual como referencia y
   queda en modo edición de ese producto. Los campos de precio quedan vacíos: el catálogo
   público no expone cómo se compone el precio (research R2).
2. **CA-10** — **Dado** el muffin cargado en el formulario, **Cuando** escribe $2.800 en el
   precio base y guarda, **Entonces** ve "Producto guardado correctamente.", la lista lo
   muestra a $2.800 y no aparece un producto nuevo. Si deja un precio vacío, ese precio no
   cambia.
3. **CA-11** — **Dado** un café cargado en el formulario, **Cuando** lo cambia a Pastelería
   y guarda, **Entonces** el producto queda sin origen, tamaño ni gramos.
4. **CA-12** — **Dado** un producto en modo edición, **Cuando** toca "Limpiar",
   **Entonces** el formulario se vacía, desaparece el aviso "Editando #…" y el próximo
   guardado es un alta, no una edición.
5. **CA-13** — **Dado** un producto que otro administrador dio de baja mientras se lo
   editaba, **Cuando** se guarda, **Entonces** se guarda igual: la edición no lo reactiva ni
   da error, y deja de aparecer en la lista al recargarla.

---

### User Story 4 - Dar de baja un producto desde el panel (Priority: P1)

Como administradora, quiero tocar "Borrar" en una fila y confirmar, para sacar el producto
del menú.

**Why this priority**: completa el ABM del panel y es lo que hoy más se usa además del alta.

**Independent Test**: con una sesión de admin se borra la torta y se verifica que sale de la
lista y del menú del sitio.

**Acceptance Scenarios**:

1. **CA-14** — **Dado** la lista de productos, **Cuando** toca "Borrar" en la torta y
   confirma, **Entonces** la torta deja de aparecer en la lista y en el menú del sitio.
2. **CA-15** — **Dado** la confirmación de borrado, **Cuando** la cancela, **Entonces** no
   se borra nada.
3. **CA-16** — **Dado** que el servidor rechaza la baja (por ejemplo, el producto ya no
   existe), **Cuando** se intenta borrar, **Entonces** ve "No se pudo borrar: " seguido del
   mensaje del servidor y la lista se recarga.

---

### User Story 5 - Las rutas viejas de productos ya no existen (Priority: P1)

Como responsable de la seguridad del sistema, quiero que las operaciones de productos
existan por un solo camino, para no tener que controlar y probar dos veces los mismos
permisos y validaciones.

**Why this priority**: es la condición que dejaron la 010 (T033) y la 012 (research R7):
la PR que migre el panel borra las rutas REST. Dejar dos caminos para lo mismo es superficie
de ataque sin uso.

**Independent Test**: con el servidor levantado se piden las rutas viejas y se verifica que
no responden, y que los ataques que las usaban siguen cubiertos por los tests de GraphQL.

**Acceptance Scenarios**:

1. **CA-17** — **Dado** el servidor, **Cuando** se pide `GET /api/productos` o
   `GET /api/productos/5`, **Entonces** responde 404.
2. **CA-18** — **Dado** una sesión de admin con su token CSRF válido, **Cuando** se llama a
   `GET`, `POST`, `PUT` o `DELETE` sobre `/api/admin/productos`, **Entonces** responde 404 y
   el catálogo no cambia. (Sin token, la protección CSRF sigue respondiendo antes, como en
   cualquier otra ruta de `/api`.)
3. **CA-19** — **Dado** cada test heredado que usaba esas rutas (tabla R7 de la 012),
   **Cuando** se lo elimina, **Entonces** queda nombrado el test de GraphQL que cubre el mismo
   caso, y la cantidad de tests de seguridad no baja sin esa justificación.
4. **CA-20** — **Dado** el panel y el sitio público, **Cuando** se recorren todas sus
   pantallas, **Entonces** ninguna pide una de las rutas eliminadas.

---

### Edge Cases

- La sesión vence con la pestaña abierta: cualquier operación responde que no hay sesión y el
  panel muestra ese mensaje con el prefijo de la acción ("No se pudo guardar: …"); no queda
  una pantalla rota.
- Un usuario que no es admin no llega a esta pestaña (el panel ya lo controla), y si llamara
  a las operaciones igual, el servidor responde `FORBIDDEN` (lo cubre la 012).
- Los tipos se muestran en la lista y en el selector con los mismos textos que hoy
  (espresso, filtrado, pastelería), aunque el servidor los nombre de otra forma.
- Campos numéricos vacíos: gramos vacío en un café es un dato faltante (lo rechaza el
  servidor). En un alta, precio base vacío se manda como 0, igual que hoy; en una edición,
  un precio vacío no se manda y se conserva.
- Los mensajes de error del servidor se muestran como texto y no repiten lo que escribió el
  usuario (lo garantiza la 012 y la 013).
- La lista muestra solo productos activos; reactivar un producto dado de baja desde el panel
  queda fuera de esta spec (la operación existe en la 012).

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La lista de la pestaña Productos MUST obtenerse de la consulta pública de
  productos (010) y mostrar número, nombre, tipo, origen y precio final de cada producto
  activo.
- **FR-002**: Guardar el formulario sin un producto en edición MUST dar de alta el producto
  con la operación de alta (012); con un producto en edición, MUST modificarlo con la
  operación de modificación (012).
- **FR-003**: Si el tipo elegido es Pastelería, el panel MUST NOT mandar origen, tamaño,
  gramos ni precio por gramo en el alta, y en la edición MUST mandarlos vacíos para que se
  borren.
- **FR-004**: Cada fila MUST tener un botón "Editar" que carga el producto en el formulario
  y un botón "Borrar" que, después de confirmar, lo da de baja con la operación de baja
  (012).
- **FR-005**: Después de guardar o borrar con éxito, el panel MUST recargar la lista; después
  de guardar, MUST limpiar el formulario y salir del modo edición.
- **FR-006**: Ante un error, el panel MUST mostrar el prefijo de la acción ("No se pudo
  guardar: " o "No se pudo borrar: ") seguido del mensaje del servidor, y MUST conservar lo
  escrito en el formulario.
- **FR-007**: Todo texto que venga del servidor (nombres, tipos, mensajes) MUST mostrarse
  como texto, nunca interpretarse como HTML. Los valores que carga el usuario MUST viajar
  como variables de la operación, nunca pegados al texto de la consulta.
- **FR-008**: El sistema MUST dejar de ofrecer `GET /api/productos`, `GET /api/productos/:id`
  y `POST`, `PUT` y `DELETE /api/admin/productos`.
- **FR-009**: Los tests heredados que usaban esas rutas MUST eliminarse junto con ellas, cada
  uno con el test de GraphQL que cubre su caso (tabla R7 de la 012), y el checklist de
  controles de seguridad MUST seguir sin controles críticos sin cubrir.
- **FR-010**: Esta spec MUST NOT cambiar el contrato GraphQL: usa las operaciones de la 010
  y la 012 tal como están.

### Key Entities *(include if feature involves data)*

- **Producto**: el de la 010 y la 012 (nombre, tipo, descripción, origen, tamaño, gramos,
  precios, estado). Esta spec no agrega datos.
- **Formulario de producto**: lo que carga la administradora, más el producto en edición (o
  ninguno, si es un alta).

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: La administradora puede dar de alta, editar y dar de baja un producto desde el
  panel, y cada cambio se ve en el menú del sitio sin recargar a mano ninguna otra pantalla.
- **SC-002**: Ninguna pantalla del panel ni del sitio pide una ruta de productos eliminada (0
  pedidos a esas rutas al recorrerlas).
- **SC-003**: Las rutas eliminadas no ejecutan nada en el 100% de los casos: con un pedido
  válido responden 404, con y sin sesión.
- **SC-004**: Cada test heredado eliminado tiene su reemplazo nombrado, y el checklist de
  seguridad sigue con 0 controles críticos sin cubrir.
- **SC-005**: Ante cualquier error, la administradora ve un mensaje que dice qué pasó, y no
  pierde lo que había escrito.

## Assumptions

- La 010 (catálogo) y la 012 (ABM) están en `tp-final` antes de integrar esta spec. El código
  se escribe sobre la rama del ABM y se rebasa cuando entre; la spec y el código se suben
  juntos cuando el ABM esté mergeado (acordado con el responsable de la 040).
- El botón "Editar" es el único cambio visible: el resto de la sección se ve igual que hoy.
  Mostrar los productos dados de baja y reactivarlos desde el panel queda fuera.
- La sección de subida de imágenes (042) comparte la pestaña Productos pero no cambia.
- El control de permisos y la validación de datos ya los hace el servidor (012); el panel no
  los repite.
- Las pruebas del panel siguen el modelo de la 040: tests que leen `admin.js` como texto y
  verifican qué operaciones usa y cómo muestra los mensajes, más los tests de GraphQL de la
  010 y la 012. No hay pruebas de navegador (Playwright no está en `tp-final`).
