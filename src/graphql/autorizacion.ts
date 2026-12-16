/**
 * Helpers de autorización para los resolvers (falla 18–19 del TP4: el rol se
 * controla en cada resolver, no sólo en el front ni en la ruta).
 *
 *   exigirSesion(ctx)            -> UNAUTHENTICATED si no hay sesión
 *   exigirRol(ctx, 'admin', ...) -> UNAUTHENTICATED sin sesión, FORBIDDEN si el rol no alcanza
 */
import type { Rol, UsuarioSesion } from '../tipos';
import type { Contexto } from './contexto';
import { errorGraphQL } from './errores';

export const MENSAJE_SIN_SESION = 'Necesitás iniciar sesión.';
export const MENSAJE_SIN_PERMISOS = 'No tenés permisos para esta operación.';

export function exigirSesion(ctx: Pick<Contexto, 'usuario'>): UsuarioSesion {
  if (!ctx.usuario) throw errorGraphQL('UNAUTHENTICATED', MENSAJE_SIN_SESION);
  return ctx.usuario;
}

export function exigirRol(ctx: Pick<Contexto, 'usuario'>, ...roles: Rol[]): UsuarioSesion {
  const usuario = exigirSesion(ctx);
  if (!roles.includes(usuario.rol)) {
    throw errorGraphQL('FORBIDDEN', MENSAJE_SIN_PERMISOS);
  }
  return usuario;
}
