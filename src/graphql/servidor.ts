import fs from 'node:fs';
import path from 'node:path';

import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import type { RequestHandler } from 'express';
import type { ValidationRule } from 'graphql';

import { crearContexto, type Contexto } from './contexto';
import { resolvers } from './resolvers';

/** ESQUELETO: Apollo con la configuración por defecto. Las ciclos 1 y 3 la endurecen. */
export interface OpcionesServidor {
  produccion?: boolean;
  reglas?: ValidationRule[];
}

export function cargarEsquema(): string {
  return fs.readFileSync(path.join(__dirname, 'schema.graphql'), 'utf8');
}

export function crearServidorApollo(_opciones: OpcionesServidor = {}): ApolloServer<Contexto> {
  return new ApolloServer<Contexto>({ typeDefs: cargarEsquema(), resolvers });
}

export function crearManejadorGraphQL(opciones: OpcionesServidor = {}): RequestHandler {
  const servidor = crearServidorApollo(opciones);
  const listo = servidor.start().then(() => expressMiddleware(servidor, { context: crearContexto }));
  listo.catch((error: unknown) => console.error('[graphql] no se pudo iniciar Apollo Server:', error));
  return (req, res, next) => {
    listo.then((manejador) => manejador(req, res, next)).catch(next);
  };
}
