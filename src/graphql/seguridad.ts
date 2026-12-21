/**
 * Seguridad propia de GraphQL (fallas 25 a 32 del TP final).
 *
 *  - formatearError   : formato de errores; no filtra stack, SQL ni detalle interno (falla 21-22).
 *  - reglaLimiteProfundidad : máximo de niveles por operación (falla 27).
 *  - reglaLimiteAlias : máximo de alias por operación (falla 26).
 *  - MENSAJE_BATCHING : rechazo en castellano de un array de operaciones (falla 29).
 *
 * Los límites de costo y paginación (falla 28) los agrega Persona 4 en este
 * archivo; las sugerencias del esquema (falla 31) las desactiva Persona 2 en
 * `formatearError`.
 */
import {
  GraphQLError,
  Kind,
  type ASTVisitor,
  type FragmentDefinitionNode,
  type GraphQLFormattedError,
  type SelectionSetNode,
  type ValidationContext,
  type ValidationRule,
} from 'graphql';
import { ZodError } from 'zod';

import { errorDesdeZod, esCodigoEsperado, MENSAJE_ERROR_INTERNO } from './errores';

export const MAX_PROFUNDIDAD = 6;
export const MAX_ALIAS = 5;

/* ------------------------------ formatError ------------------------------ */

/** Códigos de Apollo/graphql-js que significan "la petición está mal armada". */
const CODIGOS_DE_ENTRADA_INVALIDA = new Set([
  'GRAPHQL_PARSE_FAILED',
  'GRAPHQL_VALIDATION_FAILED',
  'BAD_REQUEST',
  'PERSISTED_QUERY_NOT_FOUND',
  'PERSISTED_QUERY_NOT_SUPPORTED',
  'OPERATION_RESOLUTION_FAILURE',
]);

const MENSAJE_INTROSPECCION = 'La introspección del esquema no está habilitada.';

/** Falla 29: Apollo rechaza un array de operaciones antes de ejecutar ninguna. */
const MENSAJE_BATCHING_APOLLO = 'Operation batching disabled.';
export const MENSAJE_BATCHING = 'No se aceptan varias operaciones en una misma petición.';

/** Baja por `originalError` hasta el error que realmente se lanzó. */
function errorOriginal(error: unknown): unknown {
  let actual = error;
  while (actual instanceof GraphQLError && actual.originalError) actual = actual.originalError;
  return actual;
}

/**
 * Deja en la respuesta sólo `message`, `locations`, `path` y `extensions.code`.
 * Un error inesperado se reemplaza por un mensaje genérico y su detalle va al
 * log del servidor.
 */
export function formatearError(formateado: GraphQLFormattedError, error: unknown): GraphQLFormattedError {
  const original = errorOriginal(error);
  const base = { locations: formateado.locations, path: formateado.path };

  // Red de seguridad: un ZodError que se escapó del resolver es entrada inválida.
  if (original instanceof ZodError) {
    const e = errorDesdeZod(original);
    return { ...base, message: e.message, extensions: { code: 'BAD_USER_INPUT' } };
  }

  // Apollo reemplaza el código de los errores de validación (también el de
  // nuestras reglas): el código propio, si es uno de la consigna, manda.
  const codigoPropio = original instanceof GraphQLError ? original.extensions.code : undefined;
  const codigo = esCodigoEsperado(codigoPropio) ? codigoPropio : formateado.extensions?.code;

  if (esCodigoEsperado(codigo)) {
    return { ...base, message: formateado.message, extensions: { code: codigo } };
  }

  if (typeof codigo === 'string' && CODIGOS_DE_ENTRADA_INVALIDA.has(codigo)) {
    const message = formateado.message.startsWith('GraphQL introspection is not allowed')
      ? MENSAJE_INTROSPECCION
      : formateado.message === MENSAJE_BATCHING_APOLLO
        ? MENSAJE_BATCHING
        : formateado.message;
    return { ...base, message, extensions: { code: 'BAD_USER_INPUT' } };
  }

  // Cualquier otra cosa es un error no previsto: el detalle sólo va al log.
  console.error('[graphql] error inesperado:', original instanceof Error ? original.stack : original);
  return { ...base, message: MENSAJE_ERROR_INTERNO, extensions: { code: 'INTERNAL_SERVER_ERROR' } };
}

/* ------------------------- límites de la operación ------------------------ */

/**
 * Altura máxima de un conjunto de selección. Los campos de introspección
 * (`__typename`, `__schema`) no cuentan: la introspección se controla aparte
 * (falla 25). Cada fragmento se mide una sola vez (memo), así un documento
 * con fragmentos encadenados no hace crecer el costo de esta regla.
 */
function crearMedidor(contexto: ValidationContext) {
  const memo = new Map<string, number>();

  function alturaDeFragmento(fragmento: FragmentDefinitionNode): number {
    const conocido = memo.get(fragmento.name.value);
    if (conocido !== undefined) return conocido;
    memo.set(fragmento.name.value, 0); // un ciclo no suma niveles (otra regla lo rechaza)
    const altura = altura_(fragmento.selectionSet);
    memo.set(fragmento.name.value, altura);
    return altura;
  }

  function altura_(seleccion: SelectionSetNode): number {
    let maximo = 0;
    for (const nodo of seleccion.selections) {
      if (nodo.kind === Kind.FIELD) {
        if (nodo.name.value.startsWith('__')) continue;
        const hijos = nodo.selectionSet ? altura_(nodo.selectionSet) : 0;
        maximo = Math.max(maximo, 1 + hijos);
      } else if (nodo.kind === Kind.INLINE_FRAGMENT) {
        maximo = Math.max(maximo, altura_(nodo.selectionSet));
      } else {
        const fragmento = contexto.getFragment(nodo.name.value);
        if (fragmento) maximo = Math.max(maximo, alturaDeFragmento(fragmento));
      }
    }
    return maximo;
  }

  return altura_;
}

/** Falla 27: rechaza operaciones con más de `max` niveles de anidación. */
export function reglaLimiteProfundidad(max: number = MAX_PROFUNDIDAD): ValidationRule {
  return (contexto: ValidationContext): ASTVisitor => {
    const medir = crearMedidor(contexto);
    return {
      OperationDefinition(operacion) {
        const profundidad = medir(operacion.selectionSet);
        if (profundidad > max) {
          contexto.reportError(
            new GraphQLError(
              `La consulta tiene ${profundidad} niveles de profundidad y el máximo es ${max}.`,
              { nodes: [operacion], extensions: { code: 'TOO_MANY_REQUESTS' } }
            )
          );
        }
      },
    };
  };
}

/** Falla 26: rechaza operaciones con más de `max` alias (cada alias repite un campo). */
export function reglaLimiteAlias(max: number = MAX_ALIAS): ValidationRule {
  return (contexto: ValidationContext): ASTVisitor => ({
    OperationDefinition(operacion) {
      const fragmentosContados = new Set<string>();

      const contar = (seleccion: SelectionSetNode): number => {
        let total = 0;
        for (const nodo of seleccion.selections) {
          if (nodo.kind === Kind.FIELD) {
            if (nodo.alias) total += 1;
            if (nodo.selectionSet) total += contar(nodo.selectionSet);
          } else if (nodo.kind === Kind.INLINE_FRAGMENT) {
            total += contar(nodo.selectionSet);
          } else if (!fragmentosContados.has(nodo.name.value)) {
            fragmentosContados.add(nodo.name.value);
            const fragmento = contexto.getFragment(nodo.name.value);
            if (fragmento) total += contar(fragmento.selectionSet);
          }
        }
        return total;
      };

      const alias = contar(operacion.selectionSet);
      if (alias > max) {
        contexto.reportError(
          new GraphQLError(`La operación usa ${alias} alias y el máximo es ${max}.`, {
            nodes: [operacion],
            extensions: { code: 'TOO_MANY_REQUESTS' },
          })
        );
      }
    },
  });
}

/** Reglas de validación que se agregan a las estándar de GraphQL. */
export function reglasDeSeguridad(): ValidationRule[] {
  return [reglaLimiteProfundidad(), reglaLimiteAlias()];
}
