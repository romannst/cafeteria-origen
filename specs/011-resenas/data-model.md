# Data Model: Reseñas de clientes con sesión

No hay cambios en la base. Se usa la tabla `comentarios` del TP4.

## Resena (fila → tipo GraphQL)

| Columna | Tipo SQL | Campo GraphQL | Regla |
|---|---|---|---|
| `id` | SERIAL | `id: ID!` | — |
| `autor` | TEXT | `autor: String!` | Al crear: `usuario.nombre?.trim() \|\| 'Cliente'`. Al leer: nulo o vacío → `'Cliente'` |
| `texto` | TEXT | `texto: String!` | Se guarda sin modificar; nulo → `''` |
| `calificacion` | INTEGER | `puntaje: Int!` | 1..5; las filas fuera de rango no se listan (research R3) |
| `creado_en` | TIMESTAMPTZ | `creadaEn: String!` | `toISOString()` |

## Argumentos de `crearResena`

| Argumento | Validación | Mensaje |
|---|---|---|
| `texto` | `trim().length >= 1` | "La reseña no puede estar vacía." |
| `texto` | `[...texto].length <= 500` | "La reseña puede tener hasta 500 caracteres." |
| `puntaje` | entero, 1..5 | "El puntaje tiene que ser un número entero del 1 al 5." |
| — (sesión) | `ctx.usuario !== null` | "Tenés que iniciar sesión para publicar una reseña." (`UNAUTHENTICATED`) |

## Usuarios de prueba (de `inicializar.ts`)

| Login | Rol | Nombre visible | Autor esperado |
|---|---|---|---|
| `cliente` | cliente | "Cliente" | "Cliente" |
| `valentina` | admin | "Valentina" | "Valentina" |
| `barista` | barista | "Barista" | "Barista" (CA-8) |
| `mozo` | mozo | "Mozo de sala" | "Mozo de sala" (CA-8) |
| `admin` | admin | "Administración" | "Administración" (CA-8) |

CA-15 no usa el seed: el test de resolvers arma un contexto con
`{ username: 'vale', nombre: 'Valentina' }` y verifica que la respuesta no contiene `vale`.
Para el caso "sin nombre visible" usa `nombre: ''` y espera "Cliente".
