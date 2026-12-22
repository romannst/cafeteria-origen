# Plan 003 — Introspección

- `crearServidorApollo({ produccion })` calcula `produccion = opciones.produccion ?? NODE_ENV === 'production'` **al crear** el servidor.
- Apollo agrega `NoSchemaIntrospectionCustomRule` cuando `introspection: false`; `formatearError` traduce su mensaje al castellano.
- Plugin `ApolloServerPluginLandingPageDisabled` sólo en producción; en desarrollo se conserva el de Apollo.
- Los tests crean apps con `produccion: true/false` explícito y un caso con `vi.stubEnv('NODE_ENV','production')`.
