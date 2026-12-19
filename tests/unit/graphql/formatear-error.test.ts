/** F1 · formato de errores: nunca se filtra stack, SQL ni detalle interno. */
import { GraphQLError } from 'graphql';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { z } from 'zod';

import { CODIGOS_ESPERADOS } from '../../../src/graphql/errores';
import { formatearError } from '../../../src/graphql/seguridad';

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe('formatearError', () => {
  it('CA-4: un error inesperado se reemplaza por un mensaje genérico sin stack ni SQL', () => {
    const interno = new Error('relation "usuarios" does not exist');
    const resultado = formatearError(
      {
        message: interno.message,
        extensions: { code: 'INTERNAL_SERVER_ERROR', stacktrace: ['Error: ...', '  at consulta (db.ts:10)'] },
      },
      interno
    );
    expect(resultado.message).toBe('Error interno del servidor.');
    expect(resultado.extensions).toEqual({ code: 'INTERNAL_SERVER_ERROR' });
    expect(JSON.stringify(resultado)).not.toMatch(/usuarios|stacktrace|db\.ts/);
  });

  it('CA-4: el detalle del error inesperado queda en el log del servidor', () => {
    const interno = new Error('connection refused db:5432');
    formatearError({ message: interno.message, extensions: { code: 'INTERNAL_SERVER_ERROR' } }, interno);
    expect(console.error).toHaveBeenCalledOnce();
  });

  it.each(CODIGOS_ESPERADOS)('CA-5: un error esperado %s conserva su mensaje y su código', (codigo) => {
    const error = new GraphQLError('Mensaje para el cliente.', { extensions: { code: codigo } });
    const resultado = formatearError(
      { message: error.message, extensions: { code: codigo, stacktrace: ['x'] } },
      error
    );
    expect(resultado.message).toBe('Mensaje para el cliente.');
    expect(resultado.extensions).toEqual({ code: codigo });
    expect(console.error).not.toHaveBeenCalled();
  });

  it('CA-6: un ZodError que se escapa del resolver es BAD_USER_INPUT con mensaje legible', () => {
    const falla = z.object({ cantidad: z.number().min(1, 'La cantidad debe ser mayor a cero.') }).safeParse({ cantidad: 0 });
    if (falla.success) throw new Error('el caso de prueba debía fallar');
    const resultado = formatearError({ message: 'zod', extensions: { code: 'INTERNAL_SERVER_ERROR' } }, falla.error);
    expect(resultado.message).toBe('La cantidad debe ser mayor a cero.');
    expect(resultado.extensions).toEqual({ code: 'BAD_USER_INPUT' });
  });

  it.each(['GRAPHQL_VALIDATION_FAILED', 'GRAPHQL_PARSE_FAILED', 'BAD_REQUEST'])(
    'CA-7: %s se informa como BAD_USER_INPUT',
    (codigo) => {
      const resultado = formatearError(
        { message: 'Syntax Error: Expected Name.', extensions: { code: codigo } },
        new GraphQLError('Syntax Error: Expected Name.')
      );
      expect(resultado.extensions).toEqual({ code: 'BAD_USER_INPUT' });
      expect(resultado.message).toBe('Syntax Error: Expected Name.');
    }
  );

  it('CA-7: el rechazo de la introspección se explica en castellano', () => {
    const mensaje = 'GraphQL introspection is not allowed by Apollo Server, but the query contained __schema or __type.';
    const resultado = formatearError(
      { message: mensaje, extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } },
      new GraphQLError(mensaje)
    );
    expect(resultado.message).toBe('La introspección del esquema no está habilitada.');
  });

  it('CA-1 (spec 041): el rechazo de un lote de operaciones se explica en castellano', () => {
    const mensaje = 'Operation batching disabled.';
    const resultado = formatearError(
      { message: mensaje, extensions: { code: 'BAD_REQUEST' } },
      new GraphQLError(mensaje, { extensions: { code: 'BAD_REQUEST' } })
    );
    expect(resultado.extensions).toEqual({ code: 'BAD_USER_INPUT' });
    expect(resultado.message).toBe('No se aceptan varias operaciones en una misma petición.');
  });

  it('CA-1 (spec 041): otro BAD_REQUEST conserva su mensaje', () => {
    const mensaje = 'POST body missing, invalid Content-Type, or JSON object has no keys.';
    const resultado = formatearError(
      { message: mensaje, extensions: { code: 'BAD_REQUEST' } },
      new GraphQLError(mensaje, { extensions: { code: 'BAD_REQUEST' } })
    );
    expect(resultado.extensions).toEqual({ code: 'BAD_USER_INPUT' });
    expect(resultado.message).toBe(mensaje);
  });

  it('CA-8: el código propio de una regla de validación gana sobre el que pone Apollo', () => {
    const propio = new GraphQLError('Demasiados alias.', { extensions: { code: 'TOO_MANY_REQUESTS' } });
    const envuelto = new GraphQLError('Demasiados alias.', {
      originalError: propio,
      extensions: { code: 'GRAPHQL_VALIDATION_FAILED' },
    });
    const resultado = formatearError(
      { message: envuelto.message, extensions: { code: 'GRAPHQL_VALIDATION_FAILED' } },
      envuelto
    );
    expect(resultado.extensions).toEqual({ code: 'TOO_MANY_REQUESTS' });
  });

  it('conserva path y locations para que el cliente ubique el error', () => {
    const error = new GraphQLError('No existe.', { extensions: { code: 'NOT_FOUND' } });
    const resultado = formatearError(
      { message: 'No existe.', path: ['producto'], locations: [{ line: 1, column: 3 }], extensions: { code: 'NOT_FOUND' } },
      error
    );
    expect(resultado.path).toEqual(['producto']);
    expect(resultado.locations).toEqual([{ line: 1, column: 3 }]);
  });
});
