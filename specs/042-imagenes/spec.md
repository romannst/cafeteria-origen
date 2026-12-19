# Feature Specification: Subida de imágenes del panel

**Feature Branch**: `spec/castellini-042-imagenes`

**Created**: 2026-12-19

**Status**: Draft

**Input**: User description: "Spec 042: la consigna y la constitución dejan como únicas rutas
REST `POST /api/admin/imagenes` y `GET /api/salud`. Hoy la subida de imágenes del panel es
`POST /api/admin/subir-archivo`: pasarla a `/api/admin/imagenes` conservando todos sus
controles, y que el panel y las pruebas existentes usen la ruta nueva."

## User Scenarios & Testing *(mandatory)*

Esta funcionalidad no cambia lo que hace la subida: la pasa a la ruta nueva, borra la vieja y
fija por escrito los controles que ya tiene, para que no se pierdan en el cambio.

- Usuarios de prueba: `admin`, `barista`, `mozo`, `cliente`.
- **PNG válido**: PNG completo, RGB o RGBA de 8 bits, sin entrelazado, de hasta 4096 píxeles
  de ancho y de alto, hasta 2 MB, y que descomprimido no pasa de 16 MB.
- **Petición protegida**: lleva el token anti-CSRF de la sesión actual y, si informa su
  origen, es del mismo sitio.
- "No se guarda nada": no aparece ningún archivo nuevo, ni dentro ni fuera de la carpeta de
  imágenes.

### User Story 1 - Subir una imagen desde la ruta nueva (Priority: P1)

Como administradora, quiero subir el logo o una foto del menú y recibir la dirección donde
quedó publicada.

**Why this priority**: es la ruta que nombra la consigna.

**Independent Test**: subir un PNG válido como admin y pedir la imagen en la dirección
devuelta.

**Acceptance Scenarios**:

1. **CA-1** — **Dado** una sesión de admin y una petición protegida, **Cuando** sube un PNG
   válido llamado `foto.png` a `/api/admin/imagenes`, **Entonces** la subida se acepta (200) y
   la respuesta trae un mensaje de éxito, la dirección `/uploads/<nombre>.png` y el tamaño en
   bytes de la imagen guardada.
2. **CA-2** — **Dado** una subida aceptada, **Cuando** se mira la dirección devuelta,
   **Entonces** el nombre del archivo es un identificador aleatorio generado por el servidor
   (formato UUID) con extensión `.png`, y no contiene nada del nombre que mandó el cliente.
3. **CA-3** — **Dado** dos subidas aceptadas del mismo archivo con el mismo nombre,
   **Cuando** se comparan las direcciones devueltas, **Entonces** son distintas y las dos
   imágenes siguen disponibles: ninguna subida reemplaza un archivo que ya existía.
4. **CA-4** — **Dado** una subida aceptada, **Cuando** cualquier visitante pide la dirección
   devuelta, **Entonces** recibe la imagen (200) con la indicación de no adivinar el tipo de
   contenido y con la política que la aísla del resto del sitio.

---

### User Story 2 - Solo se aceptan imágenes PNG válidas (Priority: P1)

Como responsable de seguridad, quiero que la subida rechace todo lo que no sea un PNG válido,
para que nadie publique HTML o archivos dañinos desde el propio sitio.

**Why this priority**: es la corrección de carga de archivos del TP4; la constitución prohíbe
reabrirla.

**Independent Test**: enviar como admin cada caso inválido y verificar el rechazo y que no se
guarda nada.

**Acceptance Scenarios**:

1. **CA-5** — **Dado** una sesión de admin y una petición protegida, **Cuando** sube a
   `/api/admin/imagenes` una petición sin nombre o sin contenido, **Entonces** se rechaza
   como datos inválidos (400) con el mensaje "Falta el archivo." y no se guarda nada.
2. **CA-6** — **Dado** una sesión de admin y una petición protegida, **Cuando** sube un
   archivo cuyo nombre no termina en `.png` (por ejemplo `prueba.html`), **Entonces** se
   rechaza como datos inválidos (400) y no se guarda nada.
3. **CA-7** — **Dado** una sesión de admin y una petición protegida, **Cuando** sube un PNG
   válido con un nombre que incluye una ruta (`../../foto.png`, `..\fuera.png`,
   `/tmp/foto.png`) o un nombre de más de 120 caracteres, **Entonces** se rechaza como datos
   inválidos (400) y no se guarda nada.
4. **CA-8** — **Dado** una sesión de admin y una petición protegida, **Cuando** sube con
   nombre `foto.png` un contenido que no es base64 válido (por ejemplo `%%%=`), **Entonces**
   se rechaza como datos inválidos (400) y no se guarda nada.
5. **CA-9** — **Dado** una sesión de admin y una petición protegida, **Cuando** sube con
   nombre `foto.png` un contenido que no es un PNG (texto o HTML), solo la firma de un PNG, o
   un PNG con un byte alterado, **Entonces** se rechaza como datos inválidos (400) y no se
   guarda nada.
6. **CA-10** — **Dado** una sesión de admin y una petición protegida, **Cuando** sube un PNG
   que supera los 2 MB, **Entonces** se rechaza como datos inválidos (400) y no se guarda
   nada.
7. **CA-11** — **Dado** una sesión de admin y una petición protegida, **Cuando** sube un PNG
   de más de 4096 píxeles de ancho o de alto, que descomprimido pasa de 16 MB, en escala de
   grises o con paleta, de una profundidad distinta de 8 bits, entrelazado, con datos después
   del final de la imagen o con un bloque que no está en la lista de bloques permitidos,
   **Entonces** se rechaza como datos inválidos (400) y no se guarda nada.
8. **CA-12** — **Dado** cualquier subida rechazada por datos inválidos, **Cuando** se lee el
   mensaje de error, **Entonces** es uno de los mensajes fijos en castellano ("Falta el
   archivo.", "Sólo se aceptan PNG de hasta 2 MB.", "Sólo se aceptan PNG válidos de hasta
   2 MB.") y no repite el nombre ni el contenido que mandó el cliente.

---

### User Story 3 - Solo un administrador, y solo desde el propio sitio (Priority: P1)

Como responsable de seguridad, quiero que solo un admin, desde el propio panel, pueda subir
imágenes.

**Why this priority**: la constitución exige controlar el permiso en el servidor y no reabrir
la protección anti-CSRF del TP4.

**Independent Test**: enviar un PNG válido sin sesión, con cada rol no admin y como admin sin
token válido o desde otro origen; todos se rechazan.

**Acceptance Scenarios**:

1. **CA-13** — **Dado** un visitante sin sesión, con el token anti-CSRF de visitante,
   **Cuando** sube un PNG válido a
   `/api/admin/imagenes`, **Entonces** se rechaza como no autenticado (401) y no se guarda
   nada.
2. **CA-14** — **Dado** un usuario con sesión de cliente, mozo o barista y una petición
   protegida, **Cuando** sube un PNG válido, **Entonces** se rechaza como prohibido (403) y no
   se guarda nada.
3. **CA-15** — **Dado** una sesión de admin, **Cuando** sube un PNG válido sin token
   anti-CSRF o con un token que no tiene el formato esperado, **Entonces** se rechaza como
   prohibido (403) y no se guarda nada.
4. **CA-16** — **Dado** un token anti-CSRF obtenido antes de iniciar sesión, **Cuando** el
   admin, ya con sesión, lo usa para subir a `/api/admin/imagenes`, **Entonces** se rechaza
   como prohibido (403); y **Cuando** usa el token obtenido después de iniciar sesión, la
   petición llega a la validación del archivo.
5. **CA-17** — **Dado** una sesión de admin y un token válido, **Cuando** la petición informa
   un origen de otro sitio, **Entonces** se rechaza como prohibido (403) y no se guarda nada.
6. **CA-18** — **Dado** un usuario sin permiso o una petición sin token válido, **Cuando**
   sube además un archivo inválido, **Entonces** recibe el rechazo por permiso o por token,
   no el de datos inválidos: el permiso y el token se controlan antes que el archivo.

---

### User Story 4 - La ruta vieja deja de existir (Priority: P2)

Como equipo, queremos que la subida quede solo en la ruta que nombra la consigna, igual que
la spec 040 borró las rutas REST de administración.

**Why this priority**: la constitución solo deja `POST /api/admin/imagenes` y
`GET /api/salud` como rutas REST.

**Independent Test**: enviar como admin un PNG válido a la ruta vieja; responde 404.

**Acceptance Scenarios**:

1. **CA-19** — **Dado** una sesión de admin y una petición protegida, **Cuando** sube un PNG
   válido a `/api/admin/subir-archivo`, **Entonces** la ruta no existe (404) y no se guarda
   nada.
2. **CA-20** — **Dado** cualquier otra ruta que no sea `/api/admin/imagenes`, **Cuando** se le
   manda un pedido de más de 1 MB, **Entonces** se rechaza como antes: el tope ampliado que
   permite enviar una imagen de 2 MB codificada vale solo para la ruta de imágenes.

---

### User Story 5 - El panel sigue subiendo imágenes (Priority: P1)

Como administradora, quiero que el formulario "Subir imagen" del panel siga funcionando igual.

**Why this priority**: el TP final no puede romper lo que el TP4 ya ofrecía.

**Independent Test**: desde el panel, subir un PNG válido y uno inválido y ver los mensajes.

**Acceptance Scenarios**:

1. **CA-21** — **Dado** una sesión de admin en el panel, **Cuando** elige un PNG válido y
   pulsa "Subir archivo", **Entonces** la subida va a `/api/admin/imagenes` como una petición
   protegida y el panel muestra la dirección donde quedó la imagen.
2. **CA-22** — **Dado** una sesión de admin en el panel, **Cuando** sube un archivo que el
   servidor rechaza, **Entonces** el panel muestra el mensaje de error del servidor.
3. **CA-23** — **Dado** una sesión de admin en el panel, **Cuando** pulsa "Subir archivo" sin
   elegir un archivo, **Entonces** el panel pide que elija uno y no envía nada.
4. **CA-24** — **Dado** cualquier mensaje que el panel muestra después de una subida,
   **Cuando** se muestra, **Entonces** se ve como texto y nunca se interpreta como HTML.

---

### User Story 6 - Lo que ya estaba en la carpeta de imágenes no se ejecuta (Priority: P3)

Como responsable de seguridad, quiero que un archivo que no sea PNG y que ya estuviera en la
carpeta de imágenes se descargue en vez de abrirse.

**Why this priority**: es una defensa de respaldo; la subida ya no admite archivos que no
sean PNG.

**Independent Test**: dejar un `.html` en la carpeta de imágenes y pedirlo por su dirección.

**Acceptance Scenarios**:

1. **CA-25** — **Dado** un archivo `.html` que ya está en la carpeta de imágenes, **Cuando**
   un visitante lo pide por `/uploads/<nombre>.html`, **Entonces** se entrega como descarga
   forzada, aislado del sitio y con la indicación de no adivinar el tipo de contenido.

---

### Edge Cases

- Límites incluidos: 2 MB, 4096 píxeles de ancho o de alto y 120 caracteres de nombre se
  aceptan; uno más se rechaza.
- Una imagen de 4096×4096 se rechaza aunque pese poco, porque descomprimida pasa de 16 MB.
- La extensión no distingue mayúsculas: `FOTO.PNG` se acepta.
- El base64 es estricto (sin espacios, saltos de línea ni prefijo `data:`); el panel quita el
  prefijo antes de enviarlo.
- Si guardar falla por un error inesperado, la respuesta es un error genérico, sin detalles
  del sistema ni dirección.
- Las imágenes subidas antes del cambio siguen disponibles en sus direcciones.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: La subida de imágenes MUST estar en `POST /api/admin/imagenes`, con el mismo
  pedido (nombre y contenido en base64) y la misma respuesta que hoy (CA-1).
- **FR-002**: `/api/admin/subir-archivo` MUST dejar de existir, y la subida MUST NOT estar en
  ninguna otra ruta (CA-19).
- **FR-003**: La ruta nueva MUST conservar sin cambios los controles de sesión, rol admin y
  anti-CSRF, antes de mirar el archivo (CA-13 a CA-18).
- **FR-004**: La ruta nueva MUST conservar sin cambios la validación del nombre, del base64,
  del tamaño y del formato PNG, con los mismos mensajes fijos (CA-5 a CA-12).
- **FR-005**: El nombre en disco MUST seguir generándolo el servidor, sin sobrescribir nada
  (CA-2, CA-3), y las imágenes MUST seguir sirviéndose como hoy (CA-4, CA-25).
- **FR-006**: El tope ampliado de tamaño del pedido MUST valer solo para la ruta nueva
  (CA-20).
- **FR-007**: El panel MUST subir por la ruta nueva sin otro cambio visible (CA-21 a CA-24).
- **FR-008**: Los casos que hoy cubren las pruebas de regresión de subidas y de seguridad
  MUST seguir cubiertos sobre la ruta nueva, sin quitar ninguno, y el checklist de controles
  MUST seguir verificando la extensión y el tamaño sin controles críticos en falla.

### Key Entities *(include if feature involves data)*

- **Imagen subida**: un archivo PNG guardado en la carpeta de imágenes con un nombre aleatorio
  del servidor; se describe por su dirección pública y su tamaño en bytes. No se guarda en la
  base ni se asocia a un producto.
- **Pedido de subida**: el nombre que el cliente da al archivo (solo para validar la
  extensión) y su contenido en base64.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: La subida existe en exactamente una ruta, `/api/admin/imagenes`.
- **SC-002**: Ningún intento rechazado (por permiso, token o archivo inválido) deja un
  archivo nuevo, y ningún mensaje de error repite lo que mandó el cliente.
- **SC-003**: Una administradora sube una imagen desde el panel y ve su dirección en un solo
  paso, igual que antes.
- **SC-004**: El 100% de los casos de prueba de subidas anteriores al cambio sigue cubierto,
  y el checklist de controles termina sin controles críticos en falla.

## Assumptions

- La ruta es REST, no GraphQL: conserva los códigos HTTP (400, 401, 403, 404) y el cuerpo de
  error con un mensaje, que es lo que lee el panel. `extensions.code` aplica a `/graphql`.
- Una subida aceptada sigue respondiendo 200 (no 201), como hoy.
- La ruta vieja se borra sin período de transición, como en la spec 040: su único cliente es
  el panel, que cambia en esta misma funcionalidad. Sin sesión o sin rol admin el rechazo es
  el de cualquier ruta del panel (401 o 403).
- Las imágenes no se asocian a productos: el esquema no tiene un campo de imagen.
- Las pruebas existentes nombran la ruta vieja: cambiarla en esas pruebas va en el commit en
  rojo, sin quitar casos. La batería de regresión de subidas, que hoy corre solo con la
  corrida completa, se suma a la de seguridad (research R8).
