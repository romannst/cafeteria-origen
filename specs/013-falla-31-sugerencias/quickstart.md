# Quickstart: validar 013-falla-31-sugerencias

## Tests

```bash
npm test -- sugerencias      # ocultarDetalles() y mensajeSeguro()
npm run test:seguridad       # CA-1..7 y CA-10..12 contra el servidor en los dos modos
```

## A mano (observar la falla y la corrección)

```bash
# Desarrollo: aparece la sugerencia (CA-7). Es el modo con que arranca hoy `docker compose up`.
NODE_ENV=development npm run dev
curl -s localhost:3000/graphql -H 'content-type: application/json' \
  -d '{"query":"{ productoss { id } }"}'
# → "Cannot query field \"productoss\" on type \"Query\". Did you mean \"productos\"?"

# Producción: sin sugerencia (CA-1, CA-6). Con Docker:
#   docker compose run --rm -e NODE_ENV=production --service-ports app
NODE_ENV=production npm start
curl -s localhost:3000/graphql -H 'content-type: application/json' \
  -d '{"query":"mutation { cambiarRo(id: 1) { id } }"}'
# → "La consulta no es válida." (BAD_USER_INPUT), sin el nombre escrito ni sugerencias

curl -s localhost:3000/graphql -H 'content-type: application/json' \
  -d '{"query":"query P($f: FiltroProductos) { productos(filtro: $f) { id } }","variables":{"f":{"precioMax":3.5}}}'
# → "Algún dato enviado no tiene el formato esperado." (CA-10)
```

Las dos respuestas, la de antes y la de después, se copian en la sección "Falla 31" de
`informe/SEGURIDAD-GRAPHQL.md` (CA-8). La de "antes" se toma también con
`NODE_ENV=production`, para mostrar que la falla estaba en producción.
