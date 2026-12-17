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
| `tipo` | Enum GraphQL | En memoria: `tipo === filtro.tipo` |
| `origen` | `trim`, hasta 40 caracteres; vacío = sin filtro | En memoria: `variedad === origen` |
| `texto` | `trim`, hasta 100 caracteres; vacío = sin filtro | En memoria: `normalizar(nombre + ' ' + descripcion).includes(normalizar(texto))` |
| `precioMax` | Entero ≥ 0 | En memoria: `precio <= precioMax` |

`normalizar(s)` = `s.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase()`.

## Catálogo inicial (referencia para los tests)

Ids en el orden de `construirCatalogo()`: expresos Brasil 1–3, Colombia 4–6, Etiopía 7–9;
filtrados Brasil 10–12, Colombia 13–15, Etiopía 16–18; muffin 19; torta 20.
Precios clave: expreso mediano Colombia (5) = 7.360; muffin (19) = 2.500; filtrado pocillo
Etiopía (16) = 4.640; filtrado mediano Etiopía (17) = 6.800.

### Los 20 precios (SC-002)

Regla: `gramos × precio_por_gramo + precio_base`. Precio por gramo: Brasil 140, Colombia 180,
Etiopía 240. Base: expreso 2.500 (18/27/36 g), filtrado 3.200 (6/15/25 g).

| Id | Producto | Precio |
|---|---|---|
| 1 | Espresso Pocillo Brasil | 5.020 |
| 2 | Espresso Mediano Brasil | 6.280 |
| 3 | Espresso Taza grande Brasil | 7.540 |
| 4 | Espresso Pocillo Colombia | 5.740 |
| 5 | Espresso Mediano Colombia | 7.360 |
| 6 | Espresso Taza grande Colombia | 8.980 |
| 7 | Espresso Pocillo Etiopía | 6.820 |
| 8 | Espresso Mediano Etiopía | 8.980 |
| 9 | Espresso Taza grande Etiopía | 11.140 |
| 10 | Filtrado Pocillo Brasil | 4.040 |
| 11 | Filtrado Mediano Brasil | 5.300 |
| 12 | Filtrado Taza grande Brasil | 6.700 |
| 13 | Filtrado Pocillo Colombia | 4.280 |
| 14 | Filtrado Mediano Colombia | 5.900 |
| 15 | Filtrado Taza grande Colombia | 7.700 |
| 16 | Filtrado Pocillo Etiopía | 4.640 |
| 17 | Filtrado Mediano Etiopía | 6.800 |
| 18 | Filtrado Taza grande Etiopía | 9.200 |
| 19 | Muffin de chocolate | 2.500 |
| 20 | Porción de torta selva negra | 4.200 |
