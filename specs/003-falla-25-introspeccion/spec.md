# Especificación 003 — Falla 25: introspección y explorador abiertos

**Responsable:** Julián Peralta · **Test:** `tests/seguridad/falla-25-introspeccion.test.ts` · **Control:** `GQL-02`

## Amenaza
GraphQL permite preguntar por su propio esquema (`__schema`, `__type`). Con eso un atacante obtiene gratis el mapa completo: `probarConexion`, `cambiarRol`, `reportePorOrigen`, argumentos y tipos. Un explorador (Sandbox/Playground) abierto en producción lo hace cómodo.

## Cómo se observa (en `localhost`, antes de corregir)
```bash
curl -s localhost:3000/graphql -H 'Content-Type: application/json' \
  -d '{"query":"{ __schema { mutationType { fields { name } } } }"}'
```
Devuelve la lista de mutaciones, incluidas las de administración. Abrir `http://localhost:3000/graphql` en el navegador muestra el explorador.

## Requisitos
- **RF-1** Con `NODE_ENV=production`, `__schema` y `__type` se rechazan: HTTP 400, `BAD_USER_INPUT`, `La introspección del esquema no está habilitada.`, sin `data`.
- **RF-2** Con `NODE_ENV=production`, abrir `/graphql` en un navegador no sirve Sandbox ni Playground (landing page deshabilitada).
- **RF-3** En desarrollo la introspección sigue disponible.
- **RF-4** El servidor decide por `NODE_ENV` sin que nadie pase opciones.

## Criterios de aceptación
CA-1 introspección y `__type` rechazados en producción · CA-2 sin landing page · CA-3 operaciones normales siguen funcionando · CA-4 `NODE_ENV=production` configura el servidor solo · CA-5 en desarrollo la introspección funciona.

## Corrección
`introspection: !produccion` y `ApolloServerPluginLandingPageDisabled()` en producción (`servidor.ts`).

## Límites de la defensa
Ocultar el esquema **no** es autorización: sigue haciendo falta `exigirRol` en cada resolver. Un atacante puede adivinar nombres de campos por prueba y error (por eso las sugerencias del esquema se apagan en la falla 31).
