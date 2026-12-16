import { errorGraphQL } from '../errores';
import type { MutationResolvers } from '../generated/tipos';

/** Una única respuesta para cualquier credencial que no sirva (falla 17 del TP4). */
export const CREDENCIALES_INVALIDAS = 'Usuario o contraseña incorrectos.';

/** ESQUELETO: el ciclo 2 implementa login y logout. */
export const Mutation: MutationResolvers = {
  login: async () => {
    throw errorGraphQL('UNAUTHENTICATED', CREDENCIALES_INVALIDAS);
  },
  logout: () => false,
};
