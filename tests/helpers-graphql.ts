/**
 * Helpers de los tests de GraphQL (Vitest). NO importan `helpers.ts`, que es
 * el de los tests heredados (node:test + base de datos).
 *
 *   crearContextoDePrueba(usuario)  contexto falso para `executeOperation`
 *   ejecutar(servidor, query, ...)  corre una operación y devuelve data/errors
 *   crearAppDePrueba(opciones)      Express mínimo con POST /graphql
 *   usuarioDePrueba(rol)            usuario de sesión para cada rol
 */
import type { ApolloServer } from '@apollo/server';
import express, { type Express } from 'express';
import type { GraphQLFormattedError } from 'graphql';
import { vi } from 'vitest';

import type { Contexto } from '../src/graphql/contexto';
import { crearLoaders } from '../src/graphql/loaders';
import { crearManejadorGraphQL, type OpcionesServidor } from '../src/graphql/servidor';
import type { Rol, UsuarioSesion } from '../src/tipos';

export function usuarioDePrueba(rol: Rol, id = 1): UsuarioSesion {
  return { id, username: `${rol}_prueba`, rol, nombre: `Usuario ${rol}` };
}

export function crearContextoDePrueba(usuario: UsuarioSesion | null = null, ip = '10.0.0.1') {
  const sesion = { iniciar: vi.fn<(u: UsuarioSesion) => void>(), cerrar: vi.fn<() => void>() };
  const contexto: Contexto = { usuario, ip, loaders: crearLoaders(), sesion };
  return { contexto, sesion };
}

export interface Resultado {
  data?: Record<string, unknown> | null;
  errors?: readonly GraphQLFormattedError[];
}

export async function ejecutar(
  servidor: ApolloServer<Contexto>,
  query: string,
  variables?: Record<string, unknown>,
  contexto: Contexto = crearContextoDePrueba().contexto
): Promise<Resultado> {
  const respuesta = await servidor.executeOperation({ query, variables }, { contextValue: contexto });
  if (respuesta.body.kind !== 'single') throw new Error('Se esperaba una respuesta simple.');
  return respuesta.body.singleResult;
}

/** Express mínimo con sólo /graphql, sin base de datos ni REST. */
export function crearAppDePrueba(opciones: OpcionesServidor = {}): Express {
  const app = express();
  app.use(express.json());
  app.use('/graphql', crearManejadorGraphQL(opciones));
  return app;
}

export const LOGIN = 'mutation Login($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { id usuario rol } }';
export const LOGOUT = 'mutation Logout { logout }';
export const YO = 'query Yo { yo { id usuario rol } }';

/** Código `extensions.code` del primer error de una respuesta. */
export function codigoDe(resultado: Resultado | { errors?: readonly GraphQLFormattedError[] }): unknown {
  return resultado.errors?.[0]?.extensions?.code;
}
