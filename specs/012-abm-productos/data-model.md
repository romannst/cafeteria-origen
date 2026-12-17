# Data Model: Alta, baja y modificación de productos

No hay cambios en la base. Se usa la tabla `productos` del TP4; el tipo de salida es el
`Producto` de [010](../010-catalogo-filtros/data-model.md).

## Entrada → columna

| Campo GraphQL | Columna | Regla |
|---|---|---|
| `nombre` | `nombre` (UNIQUE, y único por `lower(nombre)`: research R3) | `trim`, 1–80 |
| `tipo` | `tipo` | `EXPRESO`/`FILTRADO`/`PASTELERIA` → `espresso`/`filtrado`/`pasteleria` |
| `descripcion` | `descripcion` | ≤ 300; ausente → `''` |
| `origen` | `variedad` | clave de `NOTAS_ORIGEN`; `NULL` en pastelería |
| `tamanio` | `tamano` | `trim`, 1–40; `NULL` en pastelería |
| `gramosCafe` | `gramos` | entero 1–100; `NULL` en pastelería |
| `precioBase` | `precio_base` | entero 0–1.000.000 |
| `precioPorGramo` | `precio_por_gramo` | entero 0–1.000.000; `0` en pastelería |
| `activo` (solo cambios) | `activo` | booleano |

## Coherencia por tipo

| Tipo | `origen` | `tamanio` | `gramosCafe` | `precioPorGramo` |
|---|---|---|---|---|
| EXPRESO, FILTRADO | obligatorio | obligatorio | obligatorio | obligatorio |
| PASTELERIA | prohibido | prohibido | prohibido | ausente o 0 |

En una modificación, la coherencia se controla sobre el producto **fusionado**
(fila actual + cambios), no solo sobre los cambios.

## Casos de referencia para los tests

| CA | Entrada | Resultado |
|---|---|---|
| CA-1 | Alfajor de maicena, PASTELERIA, base 1.800 | precio 1.800, activo |
| CA-2 | FILTRADO, Colombia, "Jarra", 40 g, base 3.200, 180/g | precio 10.400 |
| CA-3 | nombre "Muffin de chocolate" | `BAD_USER_INPUT`, no se crea |
| CA-7 | muffin (19), `precioBase: 2800` | precio 2.800, mismo nombre, descripción y tipo |
| CA-8 | expreso mediano Colombia (5), `descripcion` nueva | precio 7.360 |
| CA-12 | torta selva negra (20), baja | no aparece en `productos` |
| CA-13 | pedido con el producto 20, después baja | mismo total, el ítem sigue nombrando el producto |
