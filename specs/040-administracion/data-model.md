# Data Model: 040-administracion

Sin cambios en la base: se leen `usuarios`, `productos`, `pedidos` y `pedido_items` como están
(`docker/initdb/01-esquema.sql`). Los tipos nuevos son de TypeScript (servicios) y de GraphQL
([contracts/administracion.graphql](contracts/administracion.graphql)).

## Usuario (GraphQL `Usuario`, padre `UsuarioSesion`)

| Campo GraphQL | Origen | Regla |
|---|---|---|
| `id: ID!` | `usuarios.id` | `String(id)` |
| `usuario: String!` | `usuarios.username` | tal cual |
| `nombre: String!` | `usuarios.nombre` | NUEVO; tal cual, `NULL` → `''` (CA-32); el front lo muestra con `textContent` |
| `rol: Rol!` | `usuarios.rol` | minúscula → enum (`ROL_A_ENUM` de `Usuario.ts`) |

- `password` no está en el tipo ni en el `SELECT` de `listar()` (FR-001, CA-2).
- `usuarios.listar()` devuelve `UsuarioPublico` (incluye `creado_en`), compatible con el
  mapper `UsuarioSesion` (solo se leen `id`, `username`, `nombre`, `rol`).

## Rol

`ADMIN | BARISTA | MOZO | CLIENTE` en GraphQL; `admin | barista | mozo | cliente` en la base.
Para `cambiarRol` se traduce con el mapa inverso `ENUM_A_ROL` (junto a `ROL_A_ENUM`).

Transición: cualquier rol → cualquier rol, salvo sobre la propia cuenta (FORBIDDEN). Efecto:
todas las sesiones del usuario modificado se cierran (FR-005).

## RangoFechas (entrada de `reportePorOrigen`)

| Campo | Tipo | Validación (Zod, `validacion-admin.ts`) |
|---|---|---|
| `desde` | `string \| undefined` | `AAAA-MM-DD`, fecha real |
| `hasta` | `string \| undefined` | `AAAA-MM-DD`, fecha real |
| — | — | si están las dos: `desde <= hasta` |

`null` y ausente se tratan igual (sin límite). Mensajes: `'La fecha "desde" no es válida (usá
AAAA-MM-DD).'`, ídem "hasta", `'"desde" no puede ser posterior a "hasta".'`.

## ReporteOrigen (servicio `ReporteOrigen`, GraphQL `ReporteOrigen`)

```ts
interface VentaProductoOrigen { nombre: string; unidades: number; total: number }
interface ReporteOrigen {
  origen: 'Brasil' | 'Colombia' | 'Etiopía';
  unidades: number;   // suma de productos[].unidades
  facturado: number;  // suma de productos[].total
  productos: VentaProductoOrigen[];  // unidades desc, nombre asc
}
```

- Siempre tres elementos, en ese orden (FR-006, CA-9, CA-12).
- `total` = `Σ cantidad × precio_unitario` redondeado a pesos (CA-15).
- Solo cuentan productos con `variedad` en la lista; la pastelería (`variedad NULL`) no.
- Los productos dados de baja cuentan (no se filtra por `activo`).

## ResumenVentas (servicio `ResumenVentas`, GraphQL `ResumenVentas`)

```ts
interface ResumenVentas {
  facturacion: number;
  pedidos: number;
  ticketPromedio: number;                 // Math.round(AVG(total)); 0 sin pedidos
  masVendido: { productoId: number; nombre: string; unidades: number } | null;
  unidadesPorTipo: { tipo: 'espresso' | 'filtrado' | 'pasteleria'; unidades: number }[];
}
```

- `unidadesPorTipo` siempre con los tres tipos en ese orden, 0 si faltan (CA-17).
- `masVendido`: `ORDER BY unidades DESC, pr.id ASC LIMIT 1` (CA-18). `productoId` es un
  número en el servicio; GraphQL lo serializa como `ID` sin resolver propio.
- `tipo` se traduce al enum por `enumValues` (research R5).

## HostPermitido (entrada de `probarConexion`)

`'127.0.0.1' | 'localhost' | 'db'`, comparación exacta (sin `trim` ni mayúsculas). Salida:
`boolean`. Nunca se guarda ni se devuelve la salida del comando.
