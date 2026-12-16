import path from 'node:path';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  resolve: {
    // Apollo Server (CommonJS) y los tests (ESM) tienen que compartir UNA sola
    // copia de `graphql`: con dos copias `instanceof GraphQLError` falla.
    alias: { graphql: path.resolve(__dirname, 'node_modules/graphql/index.js') },
  },
  test: {
    environment: 'node',
    include: [
      'tests/unit/**/*.test.ts',
      'tests/resolvers/**/*.test.ts',
      'tests/integration/**/*.test.ts',
      'tests/seguridad/**/*.test.ts',
    ],
  },
});
