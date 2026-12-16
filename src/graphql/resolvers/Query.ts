import type { QueryResolvers } from '../generated/tipos';

export const Query: QueryResolvers = {
  // --- Persona 1: sesión ---------------------------------------------------
  /** El usuario de la sesión actual o null (nunca error: un visitante es válido). */
  yo: (_padre, _args, ctx) => ctx.usuario,
};
