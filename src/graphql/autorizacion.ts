/** ESQUELETO: todavía no controla nada (ciclo 1). */
import type { Rol, UsuarioSesion } from '../tipos';
import type { Contexto } from './contexto';

export const MENSAJE_SIN_SESION = 'Necesitás iniciar sesión.';
export const MENSAJE_SIN_PERMISOS = 'No tenés permisos para esta operación.';

export function exigirSesion(ctx: Pick<Contexto, 'usuario'>): UsuarioSesion {
  return ctx.usuario as UsuarioSesion;
}

export function exigirRol(ctx: Pick<Contexto, 'usuario'>, ..._roles: Rol[]): UsuarioSesion {
  return ctx.usuario as UsuarioSesion;
}
