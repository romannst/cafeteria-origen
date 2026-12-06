# Data Model: Catálogo con filtros y precio del dominio

No hay cambios en la base. Se usa la tabla `productos` del TP4
(`docker/initdb/01-esquema.sql`).

## Producto (fila → tipo GraphQL)

| Columna | Tipo SQL | Campo GraphQL | Regla |
|---|---|---|---|
| `id` | SERIAL | `id: ID!` | Entero positivo, expuesto como string |
| `tipo` | TEXT | `tipo: TipoProducto!` | `espresso`/`filtrado`/`pasteleria` ↔ `EXPRESO`/`FILTRADO`/`PASTELERIA` |
| `nombre` | TEXT UNIQUE | `nombre: String!` | — |
| `descripcion` | TEXT | `descripcion: String!` | `null` en la base → `''` |
| `tamano` | TEXT | `tamanio: String` | `null` en pastelería |
| `gramos` | INTEGER | `gramosCafe: Int` | `null` en pastelería |
| `variedad` | TEXT | `variedad: Variedad` | `{ nombre, descripcion: NOTAS_ORIGEN[nombre] }`; `null` en pastelería |
| `precio_base`, `precio_por_gramo` | NUMERIC | (no se exponen) | Entran a `calcularPrecio()` |
| — | — | `precio: Int!` | `calcularPrecio(fila)`, redondeado a entero |
| `activo` | BOOLEAN | `activo: Boolean!` | `productos` solo lista `true` |

## FiltroProductos (entrada)

| Campo | Validación (Zod) | Dónde se aplica |
|---|---|---|
| `tipo` | Enum GraphQL | SQL parametrizado (`tipo = $n`) |
| `origen` | `trim`, hasta 40 caracteres; vacío = sin filtro | SQL parametrizado (`variedad = $n`) |
| `texto` | `trim`, hasta 100 caracteres; vacío = sin filtro | En memoria: `normalizar(nombre + ' ' + descripcion).includes(normalizar(texto))` |
| `precioMax` | Entero ≥ 0 | En memoria: `precio <= precioMax` |

`normalizar(s)` = `s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()`.

## Catálogo inicial (referencia para los tests)

Ids en el orden de `construirCatalogo()`: expresos Brasil 1–3, Colombia 4–6, Etiopía 7–9;
filtrados Brasil 10–12, Colombia 13–15, Etiopía 16–18; muffin 19; torta 20.
Precios clave: expreso mediano Colombia (5) = 7.360; muffin (19) = 2.500; filtrado pocillo
Etiopía (16) = 4.640; filtrado mediano Etiopía (17) = 6.800.
