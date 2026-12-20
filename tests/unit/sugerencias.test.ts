/** Spec 013 · falla 31: las dos funciones puras de `src/graphql/sugerencias.ts`. */
import { GraphQLError, type GraphQLFormattedError } from 'graphql';
import { describe, expect, it } from 'vitest';

import {
  MENSAJE_CONSULTA_INVALIDA,
  MENSAJE_DATO_INVALIDO,
  mensajeSeguro,
  ocultarDetalles,
} from '../../src/graphql/sugerencias';

const VALIDACION = 'Cannot query field "productoss" on type "Query". Did you mean "productos" or "producto"?';
const VARIABLE = 'Variable "$f" got invalid value 3.5 at "f.precioMax"; Int cannot represent non-integer value: 3.5';

/** Lo que devolvería `formatearError` para un error de graphql-js: el mismo texto, con código. */
function deGraphql(message: string): GraphQLFormattedError {
  return { message, locations: [{ line: 1, column: 3 }], extensions: { code: 'BAD_USER_INPUT' } };
}

describe('ocultarDetalles (FR-003, FR-004)', () => {
  it.each([undefined, 'production', 'test', 'staging', ''])('oculta con NODE_ENV=%s', (entorno) => {
    expect(ocultarDetalles(entorno)).toBe(true);
  });

  it('solo desarrollo muestra los detalles', () => {
    expect(ocultarDetalles('development')).toBe(false);
  });
});

describe('mensajeSeguro', () => {
  it('reemplaza un error de validación por el mensaje fijo y conserva código y ubicación', () => {
    const formateado = deGraphql(VALIDACION);
    const resultado = mensajeSeguro(formateado, formateado, new GraphQLError(VALIDACION));

    expect(resultado).toEqual({ ...formateado, message: MENSAJE_CONSULTA_INVALIDA });
  });

  it('reemplaza un error de coerción de variables por el mensaje de dato inválido', () => {
    const formateado = deGraphql(VARIABLE);
    const resultado = mensajeSeguro(formateado, formateado, new GraphQLError(VARIABLE));

    expect(resultado.message).toBe(MENSAJE_DATO_INVALIDO);
    expect(resultado.extensions).toEqual({ code: 'BAD_USER_INPUT' });
  });

  it('conserva un error que salió de un resolver (tiene path)', () => {
    const propio = { message: 'El texto de búsqueda puede tener hasta 100 caracteres.', path: ['productos'], extensions: { code: 'BAD_USER_INPUT' } };

    expect(mensajeSeguro(propio, propio, new GraphQLError(propio.message))).toBe(propio);
  });

  it('conserva un error con código propio de la consigna en el original (reglas de límite)', () => {
    const texto = 'La operación usa 6 alias y el máximo es 5.';
    const original = new GraphQLError(texto, { extensions: { code: 'TOO_MANY_REQUESTS' } });
    const resultado = { message: texto, extensions: { code: 'TOO_MANY_REQUESTS' } };

    expect(mensajeSeguro(resultado, { message: texto, extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } }, original)).toBe(resultado);
  });

  it('conserva un mensaje que formatearError ya tradujo (introspección, falla 25)', () => {
    const formateado = { message: 'GraphQL introspection is not allowed by Apollo Server, but the query contained __schema or __type.', extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } };
    const resultado = { message: 'La introspección del esquema no está habilitada.', extensions: { code: 'BAD_USER_INPUT' } };

    expect(mensajeSeguro(resultado, formateado, new GraphQLError(formateado.message))).toBe(resultado);
  });
});
