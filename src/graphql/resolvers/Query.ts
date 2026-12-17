import { exigirRol } from '../autorizacion';
import type { QueryResolvers } from '../generated/tipos';

export const Query: QueryResolvers = {
  // --- Persona 1: sesión ---------------------------------------------------
  /** El usuario de la sesión actual o null (nunca error: un visitante es válido). */
  yo: (_padre, _args, ctx) => ctx.usuario,

  // --- 040: administración (solo ADMIN; el rol se controla antes que nada) --
  usuarios: (_padre, _args, ctx) => {
    exigirRol(ctx, 'admin');
    throw new Error('No implementado');
  },

  reportePorOrigen: (_padre, _args, ctx) => {
    exigirRol(ctx, 'admin');
    throw new Error('No implementado');
  },

  resumenVentas: (_padre, _args, ctx) => {
    exigirRol(ctx, 'admin');
    throw new Error('No implementado');
  },
};
