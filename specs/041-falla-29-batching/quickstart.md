# Quickstart 041 — Verificar la falla 29

## Tests (sin base de datos)

```bash
npx vitest run tests/seguridad/falla-29-batching.test.ts tests/unit/graphql/formatear-error.test.ts
npm run check:security        # tiene que mostrar ✔ GQL-08 y ningún ✘ crítico
```

Antes de pedir el PR: `npm run typecheck && npm test && npm run test:seguridad && npm run check:security`.
La parte heredada de `test:seguridad` usa PostgreSQL: se corre dentro del contenedor
(`docker compose exec app npm run test:seguridad`).

## A mano en localhost (evidencia para el informe)

```bash
curl -s -i localhost:3000/graphql -H 'Content-Type: application/json' \
  -d '[{"query":"{ __typename }"},{"query":"{ __typename }"}]'
```

- **Antes**: `400` y `"message":"Operation batching disabled."`.
- **Después**: `400`, un único error `BAD_USER_INPUT` con
  `"No se aceptan varias operaciones en una misma petición."` y sin `data` (ver
  [contrato](contracts/respuesta-batching.md)).

Una operación suelta (`-d '{"query":"{ __typename }"}'`) sigue respondiendo `200`.
