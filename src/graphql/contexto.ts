/**
 * CONTRATO DEL CONTEXTO (Persona 1) — lo que recibe cada resolver como tercer
 * argumento. Se crea una vez por petición HTTP.
 *
 *   usuario  Usuario de la sesión (cookie `sid`) o null si es un visitante.
 *            Se lee UNA vez al empezar la petición; `login` y `logout` lo
 *            actualizan para que las operaciones siguientes de la misma
 *            petición vean el estado nuevo.
 *   ip       IP del cliente (para el límite de intentos de login).
 *   loaders  DataLoaders de esta petición (los completa Persona 4).
 *   sesion   Única forma de abrir o cerrar una sesión. Los resolvers no tocan
 *            `req` ni `res`: así se pueden probar con `executeOperation`.
 *
 * La autorización se controla en cada resolver con `exigirSesion` y
 * `exigirRol` (ver autorizacion.ts), nunca sólo en el front.
 */
import type { Request, Response } from 'express';

import type { UsuarioSesion } from '../tipos';
import { crearLoaders, type Loaders } from './loaders';

export interface ControlSesion {
  /** Crea una sesión nueva (id regenerado) y envía la cookie. */
  iniciar(usuario: UsuarioSesion): void;
  /** Borra la sesión del servidor y pide al navegador borrar la cookie. */
  cerrar(): void;
}

export interface Contexto {
  usuario: UsuarioSesion | null;
  ip: string;
  loaders: Loaders;
  sesion: ControlSesion;
}

export interface EntornoHttp {
  req: Request;
  res: Response;
}

/** ESQUELETO: todavía no lee la cookie de sesión (ciclo 1) ni abre sesiones (ciclo 2). */
export async function crearContexto(_entorno: EntornoHttp): Promise<Contexto> {
  return {
    usuario: null,
    ip: 'desconocida',
    loaders: crearLoaders(),
    sesion: { iniciar: () => undefined, cerrar: () => undefined },
  };
}
