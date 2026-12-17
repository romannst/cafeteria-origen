/**
 * Falla 31 · mensajes que filtran el esquema (spec 013).
 *
 * Esqueleto: las firmas existen para que los tests compilen y fallen por la
 * conducta pendiente, no por un import roto.
 */
import type { GraphQLFormattedError } from 'graphql';

export const MENSAJE_CONSULTA_INVALIDA = 'La consulta no es válida.';
export const MENSAJE_DATO_INVALIDO = 'Algún dato enviado no tiene el formato esperado.';

/** true si hay que ocultar sugerencias y mensajes de graphql-js. */
export function ocultarDetalles(entorno: string | undefined): boolean {
  void entorno;
  throw new Error('No implementado');
}

/** Reemplaza los mensajes de graphql-js por uno fijo y conserva los propios. */
export function mensajeSeguro(
  resultado: GraphQLFormattedError,
  formateado: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  void formateado;
  void error;
  return resultado;
}
