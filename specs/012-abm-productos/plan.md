# Implementation Plan: Alta, baja y modificación de productos

**Branch**: `feat/strizzi-abm-productos` | **Date**: 2026-12-06 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/012-abm-productos/spec.md`

## Summary

Tres mutations solo para admin (`crearProducto`, `actualizarProducto`, `eliminarProducto`)
reemplazan a `POST/PUT/DELETE /api/admin/productos`.

- Validan con un único `ProductoSchema` de Zod, que incluye la coherencia con el tipo.
- La modificación pasa a ser parcial: corrige el bug del TP4 que ponía en 0 los precios que
  no se mandaban.
- La baja sigue siendo lógica e idempotente.
- Las tres devuelven `Producto` con el precio de `calcularPrecio()`.
- La pantalla del panel se conecta con este contrato en otra spec.

## Technical Context

**Language/Version**: TypeScript 5 (`strict`), Node 22

**Primary Dependencies**: `@apollo/server` 4, `graphql` 16, `zod`, GraphQL Code Generator

**Storage**: PostgreSQL, tabla `productos` sin cambios

**Testing**: Vitest (Zod; resolvers con `executeOperation` y contextos anónimo, cliente,
mozo, barista y admin), Supertest contra `POST /graphql`

**Target Platform**: servidor Linux (Docker Compose)

**Project Type**: web-service

**Performance Goals**: cada operación es 1 petición y devuelve el producto (FR-010, SC-002)

**Constraints**: sin `any`; SQL parametrizado; permiso antes que existencia; mensajes que
nombran el campo y no el valor

**Scale/Scope**: 3 mutations, 2 inputs

**Depende de**: la PR #11 (contexto, `exigirRol`, helpers de error) y spec 010 (`Producto`,
`TipoProducto`, mapper y `enumValues`).

## Constitution Check

*GATE: Must pass before Phase 0 research. Re-check after Phase 1 design.*

| Principio | Cumple | Cómo |
|---|---|---|
| I. Tipado estricto | ✅ | Tipos de los inputs generados; `ProductoSchema` infiere el tipo de `DatosProducto` validado |
| II. Spec → test rojo → verde | ✅ | 18 CA, cada una con su test `CA-n:` (ver tasks.md) |
| III. Otra puerta al mismo dominio | ✅ | El precio sigue saliendo de `calcularPrecio()` en el servicio; el admin solo carga componentes (FR-004) |
| IV. Seguridad sin regresiones | ✅ | Fallas 18/19 (autorización): `exigirRol` antes de todo, con una matriz de tests. Falla 1: SQL parametrizado. Falla 5: el panel muestra con `textContent` |
| V. Errores con extensions.code | ✅ | `UNAUTHENTICATED` → `FORBIDDEN` → `NOT_FOUND` → `BAD_USER_INPUT`; HTTP 200 |

Re-check después del diseño: sin violaciones. No hace falta Complexity Tracking.

## Diseño

### Resolvers: `src/graphql/resolvers/Mutation.ts`

```ts
Mutation.crearProducto(_, { datos }, ctx):
  exigirRol(ctx, 'admin')                         // UNAUTHENTICATED | FORBIDDEN
  const valido = validarProducto(aEntrada(datos)) // BAD_USER_INPUT
  return catalogo.crear(valido)                   // 23505 → BAD_USER_INPUT

Mutation.actualizarProducto(_, { id, cambios }, ctx):
  exigirRol(ctx, 'admin')
  if (!idValido(id)) throw errorGraphQL('NOT_FOUND', 'Producto no encontrado.')
  const r = await catalogo.actualizar(Number(id), aCambios(cambios), validarProducto)
  if (!r) throw errorGraphQL('NOT_FOUND', 'Producto no encontrado.')
  return r

Mutation.eliminarProducto(_, { id }, ctx):
  exigirRol(ctx, 'admin')
  if (!idValido(id)) throw errorGraphQL('NOT_FOUND', ...)
  return (await catalogo.eliminar(Number(id))) ?? throw errorGraphQL('NOT_FOUND', ...)
```

- `aEntrada` / `aCambios`: traducen los nombres de GraphQL a los de la base
  (`origen→variedad`, `tamanio→tamano`, `gramosCafe→gramos`, `precioBase→precio_base`,
  `precioPorGramo→precio_por_gramo`). Distinguen ausente de `null` (research R2).
- El resolver traduce `23505` a `BAD_USER_INPUT`; cualquier otro error de base se deja pasar
  para que `formatError` lo enmascare como `INTERNAL_SERVER_ERROR`.

### Servicio: `src/services/catalogo.service.ts`

- `crear(datos: DatosProductoValidos)`: `INSERT` igual que hoy; devuelve `ProductoConPrecio`.
- `actualizar(id, cambios, validar)`: lee la fila (`null` si no existe), fusiona, llama a
  `validar(fusionado)` y hace el `UPDATE` de todas las columnas con `$n`. Devuelve
  `ProductoConPrecio`. Se pasa la función de validación para que el servicio no dependa de
  la capa GraphQL.
- `eliminar(id)`: igual que hoy; devuelve `ProductoConPrecio`.
- `DatosProductoEntrada` (el `Partial` sin validar del TP4) se reemplaza por
  `DatosProductoValidos`.

### Validación: `src/graphql/validacion-producto.ts`

`ProductoSchema` (Zod) con los rangos y mensajes de [research.md](research.md) R3, y
`superRefine` para la coherencia por tipo. Se exporta `validarProducto(datos)`, que lanza
`errorGraphQL('BAD_USER_INPUT', mensaje)` con el primer problema.

### Errores

| Caso | extensions.code | CA |
|---|---|---|
| Sin sesión | `UNAUTHENTICATED` | CA-16 |
| Cliente, mozo o barista | `FORBIDDEN` | CA-17, CA-18 |
| Id inexistente o inválido | `NOT_FOUND` | CA-9, CA-14 |
| Nombre repetido | `BAD_USER_INPUT` | CA-3, CA-10 |
| Rango, vacío, negativo | `BAD_USER_INPUT` | CA-4, CA-10 |
| Incoherente con el tipo | `BAD_USER_INPUT` | CA-5, CA-6 |
| Tipo fuera del enum | `BAD_USER_INPUT` (coerción de GraphQL) | CA-4 |

### Riesgos de seguridad

| Riesgo | Mitigación | Test |
|---|---|---|
| Escalada: un mozo cambia precios (fallas 18/19) | `exigirRol(ctx, 'admin')` primero | Matriz CA-16/17: 3 operaciones × 4 contextos |
| Enumerar productos sin permiso | Permiso antes que existencia | CA-18 |
| Inyección SQL en el alta | `$n` en `INSERT`/`UPDATE` | Test con un nombre `'); DROP TABLE productos;--` que se guarda literal |
| XSS almacenado por nombre o descripción | Texto tal cual; front con `textContent` (010 y el panel) | Edge case: nombre con `<script>` en el menú |
| Precios absurdos o negativos | Zod 0–1.000.000 | CA-4 |
| Mensajes que repiten la entrada | Mensajes fijos por campo | Aserción en CA-4 y CA-10 |

## Project Structure

### Documentation (this feature)

```text
specs/012-abm-productos/
├── spec.md
├── plan.md                      # este archivo
├── research.md
├── data-model.md
├── quickstart.md
├── contracts/abm-productos.graphql
├── checklists/requirements.md
└── tasks.md
```

### Source Code (repository root)

```text
src/
├── graphql/
│   ├── schema.graphql               # + fragmento de contracts/abm-productos.graphql
│   ├── resolvers/Mutation.ts        # + crearProducto, actualizarProducto, eliminarProducto
│   └── validacion-producto.ts       # NUEVO (Zod)
├── services/catalogo.service.ts     # crear/actualizar/eliminar devuelven precio; actualizar parcial
└── routes/admin.routes.ts           # sin cambios: lo elimina la migración del panel (research R7)

docker/initdb/04-productos-nombre-unico.sql  # NUEVO: nombre único sin distinguir mayúsculas

tests/
├── unit/producto.validacion.test.ts     # rangos, coherencia, ausente vs null
├── resolvers/producto.abm.test.ts       # CA-1..15
├── integration/producto.abm.http.test.ts# 200 + errors
└── seguridad/producto.abm.seguridad.test.ts  # CA-16..18, inyección SQL en el alta
```

**Structure Decision**: la misma de 010. Las mutations van en `resolvers/Mutation.ts`
(un archivo por tipo, `AGENTS.md`) y se revisan en un PR aparte del catálogo. Las dos comparten el mapper
`Producto`.
