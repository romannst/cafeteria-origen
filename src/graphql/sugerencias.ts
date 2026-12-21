/**
 * Falla 31 · mensajes que filtran el esquema (spec 013).
 *
 * Fuera de desarrollo, los mensajes que arma graphql-js al leer, validar o
 * convertir las variables de una consulta se reemplazan por uno fijo: traen
 * sugerencias ("Did you mean cambiarRol?") y repiten lo que mandó el cliente.
 * Los mensajes propios (resolvers, Zod, reglas de límite) se conservan.
 */
import { GraphQLError, type GraphQLFormattedError } from 'graphql';

import { esCodigoEsperado } from './errores';

export const MENSAJE_CONSULTA_INVALIDA = 'La consulta no es válida.';
export const MENSAJE_DATO_INVALIDO = 'Algún dato enviado no tiene el formato esperado.';

/**
 * Códigos que Apollo pone a los errores de graphql-js. Los demás rechazos de
 * Apollo (BAD_REQUEST: CSRF, body inválido) tienen mensajes fijos y se conservan.
 */
const CODIGOS_DE_GRAPHQL_JS = new Set(['GRAPHQL_PARSE_FAILED', 'GRAPHQL_VALIDATION_FAILED', 'BAD_USER_INPUT']);

/** Ante la duda se oculta: solo `development` muestra los detalles (FR-004). */
export function ocultarDetalles(entorno: string | undefined): boolean {
  return entorno !== 'development';
}

/** El error que realmente se lanzó, debajo de los envoltorios de Apollo. */
function errorMasProfundo(error: unknown): unknown {
  let actual = error;
  while (actual instanceof GraphQLError && actual.originalError) actual = actual.originalError;
  return actual;
}

/**
 * Propio es lo que no armó graphql-js: un error con `path` (salió de un
 * resolver), uno con otro código de Apollo, uno cuyo original trae un código de la consigna (las reglas de
 * límite) o uno que `formatearError` ya tradujo (la introspección de la falla 25).
 */
function esErrorPropio(resultado: GraphQLFormattedError, formateado: GraphQLFormattedError, error: unknown): boolean {
  if (resultado.path) return true;
  if (!CODIGOS_DE_GRAPHQL_JS.has(String(formateado.extensions?.code))) return true;
  if (resultado.message !== formateado.message) return true;
  const original = errorMasProfundo(error);
  return original instanceof GraphQLError && esCodigoEsperado(original.extensions.code);
}

/**
 * Recibe lo que devolvió `formatearError` (`resultado`) y el error tal como lo
 * armó Apollo (`formateado`). Va después de `formatearError` para no perder el
 * mensaje de la falla 25 (spec 013, plan).
 */
export function mensajeSeguro(
  resultado: GraphQLFormattedError,
  formateado: GraphQLFormattedError,
  error: unknown,
): GraphQLFormattedError {
  if (esErrorPropio(resultado, formateado, error)) return resultado;
  const enVariable = formateado.message.startsWith('Variable "$');
  return { ...resultado, message: enVariable ? MENSAJE_DATO_INVALIDO : MENSAJE_CONSULTA_INVALIDA };
}
