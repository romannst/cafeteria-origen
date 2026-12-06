# Quickstart: validar 010-catalogo-filtros

## Requisitos

- Rama de Persona 1 integrada (servidor Apollo en `POST /graphql`).
- `npm install` y `npm run codegen`.

## Tests

```bash
npm test -- catalogo          # unitarios + resolvers + HTTP del catálogo
npm run test:seguridad        # incluye la inyección SQL migrada (CA-17, CA-18)
```

Cada test lleva su CA en el nombre (por ejemplo `CA-10: filtra por precio final`).

## A mano (localhost)

```bash
curl -s localhost:3000/graphql -H 'content-type: application/json' \
  -d '{"query":"query Menu($f: FiltroProductos){ productos(filtro:$f){ nombre precio } }","variables":{"f":{"precioMax":3000}}}'
# → solo el muffin (2500)

curl -s localhost:3000/graphql -H 'content-type: application/json' \
  -d '{"query":"query P($id: ID!){ producto(id:$id){ nombre precio } }","variables":{"id":"5"}}'
# → Espresso Mediano Colombia, 7360
```

En el sitio (`http://localhost:3000`):

1. El menú muestra 20 productos. El expreso mediano de Colombia figura a $7.360.
2. Buscar "etiopia" muestra los 6 productos de Etiopía.
3. Buscar `<script>alert(1)</script>` no ejecuta nada.
4. En DevTools → Red: cada cambio de filtro hace un solo `POST /graphql`.
5. Con el servidor apagado, cambiar un filtro muestra un error y el carrito sigue igual.
