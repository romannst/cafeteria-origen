import type { CodegenConfig } from '@graphql-codegen/cli';

/**
 * Genera los tipos de TypeScript a partir del esquema (única fuente de verdad).
 *   npm run codegen
 *
 * - `contextType`: el contexto que reciben todos los resolvers.
 * - `mappers`: el padre real de cada tipo. Un resolver de `Usuario` recibe la
 *   fila de la sesión (rol en minúscula, id numérico), no el tipo GraphQL.
 * - `enumsAsTypes`: los enums del SDL son uniones de texto, sin código en runtime.
 */
const config: CodegenConfig = {
  schema: 'src/graphql/schema.graphql',
  generates: {
    'src/graphql/generated/tipos.ts': {
      plugins: ['typescript', 'typescript-resolvers'],
      config: {
        contextType: '../contexto#Contexto',
        enumsAsTypes: true,
        useTypeImports: true,
        // La base guarda el tipo de producto en minúscula ('espresso'); el
        // esquema expone el enum de la consigna. Apollo traduce en los dos sentidos.
        enumValues: {
          TipoProducto: { EXPRESO: 'espresso', FILTRADO: 'filtrado', PASTELERIA: 'pasteleria' },
        },
        mappers: {
          Usuario: '../../tipos#UsuarioSesion',
          ProductoMasVendido: '../../services/reportes.service#ProductoMasVendidoResumen',
          Producto: '../../tipos#ProductoConPrecio',
          Resena: '../../tipos#Comentario',
        },
      },
    },
  },
};

export default config;
