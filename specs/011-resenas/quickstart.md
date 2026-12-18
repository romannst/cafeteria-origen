# Quickstart: validar 011-resenas

## Requisitos

- PR #11 integrada: servidor Apollo, contexto con `usuario` e inicio de sesión.
- `npm install` y `npm run codegen`.

## Tests

```bash
npm test -- resena           # unitarios (Zod) + resolvers + HTTP
npm run test:seguridad       # XSS almacenado en reseñas (CA-3) y reseña anónima (CA-9)
```

## A mano (localhost)

```bash
# Sin sesión → errors[0].extensions.code = UNAUTHENTICATED, HTTP 200
curl -s localhost:3000/graphql -H 'content-type: application/json' \
  -d '{"query":"mutation R($t:String!,$p:Int!){ crearResena(texto:$t,puntaje:$p){ id } }","variables":{"t":"Rico","p":5}}'

# Lectura pública
curl -s localhost:3000/graphql -H 'content-type: application/json' \
  -d '{"query":"query Resenas { resenas { autor texto puntaje creadaEn } }"}'
```

En el sitio:

1. Sin sesión, publicar → aparece "Iniciá sesión para dejar tu reseña" y el texto sigue en
   el formulario.
2. Con sesión de `valentina`, publicar "Muy rico el expreso" con 5 → aparece primera, con
   autor "Valentina", sin recargar.
3. Publicar `<script>alert(1)</script>` → se ve el texto literal.
4. El formulario ya no tiene el campo "Tu nombre".
5. Con sesión de `valentina` (admin), `mutation EliminarResena($id: ID!) { eliminarResena(id: $id) { id } }`
   con el id de la reseña del paso 3 → la reseña deja de aparecer. Con sesión de cliente, la
   misma operación responde `FORBIDDEN` (CA-16, CA-18).
