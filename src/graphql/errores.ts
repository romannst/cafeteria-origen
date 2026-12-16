/**
 * Errores de la API. Todo error esperado lleva `extensions.code` con uno de
 * los códigos de la consigna y un mensaje en castellano apto para el cliente.
 *
 *   BAD_USER_INPUT      entrada inválida (REST 400)
 *   NOT_FOUND           producto o pedido inexistente (404)
 *   UNAUTHENTICATED     requiere sesión y no hay (401)
 *   FORBIDDEN           hay sesión pero el rol no alcanza (403)
 *   TOO_MANY_REQUESTS   se superó un límite de intentos o de costo (429)
 *   INTERNAL_SERVER_ERROR  error no previsto: mensaje genérico, sin stack ni SQL
 */
import { GraphQLError } from 'graphql';
import type { ZodError } from 'zod';

export const CODIGOS_ESPERADOS = [
  'BAD_USER_INPUT',
  'NOT_FOUND',
  'UNAUTHENTICATED',
  'FORBIDDEN',
  'TOO_MANY_REQUESTS',
] as const;

export type CodigoEsperado = (typeof CODIGOS_ESPERADOS)[number];
export type CodigoError = CodigoEsperado | 'INTERNAL_SERVER_ERROR';

export const MENSAJE_ERROR_INTERNO = 'Error interno del servidor.';

export function esCodigoEsperado(codigo: unknown): codigo is CodigoEsperado {
  return CODIGOS_ESPERADOS.some((esperado) => esperado === codigo);
}

export function errorGraphQL(codigo: CodigoEsperado, mensaje: string): GraphQLError {
  return new GraphQLError(mensaje, { extensions: { code: codigo } });
}

/** Convierte un error de Zod en BAD_USER_INPUT con el primer mensaje legible. */
export function errorDesdeZod(error: ZodError): GraphQLError {
  const mensaje = error.issues[0]?.message ?? 'La entrada no es válida.';
  return errorGraphQL('BAD_USER_INPUT', mensaje);
}
