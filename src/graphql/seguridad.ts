/** ESQUELETO de seguridad.ts: nada de esto protege todavía. Lo completan los ciclos 1, 4 y 5. */
import type { ASTVisitor, GraphQLFormattedError, ValidationRule } from 'graphql';

export const MAX_PROFUNDIDAD = 6;
export const MAX_ALIAS = 5;

export function formatearError(formateado: GraphQLFormattedError, _error: unknown): GraphQLFormattedError {
  return formateado;
}

/** Falla 27: PENDIENTE (esqueleto, ciclo 5). Todavía no rechaza nada. */
export function reglaLimiteProfundidad(_max: number = MAX_PROFUNDIDAD): ValidationRule {
  return (): ASTVisitor => ({});
}

/** Falla 26: PENDIENTE (esqueleto, ciclo 4). Todavía no rechaza nada. */
export function reglaLimiteAlias(_max: number = MAX_ALIAS): ValidationRule {
  return (): ASTVisitor => ({});
}

/** Reglas de validación que se agregan a las estándar de GraphQL. */
export function reglasDeSeguridad(): ValidationRule[] {
  return [reglaLimiteProfundidad(), reglaLimiteAlias()];
}
