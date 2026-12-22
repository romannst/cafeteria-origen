/**
 * Apollo Server 4 montado sobre el Express del TP4 (`POST /graphql`).
 *
 * Configuración de seguridad:
 *  - introspection: false en producción y sin explorador (falla 25).
 *  - csrfPrevention: exige Content-Type application/json o un header propio (falla 8).
 *  - allowBatchedHttpRequests en false: un array de operaciones se rechaza (falla 29).
 *  - includeStacktraceInErrorResponses: false + formatearError (fallas 21-22).
 *  - validationRules: límites de profundidad y de alias (fallas 26-27).
 *  - Fuera de desarrollo, sin sugerencias ni mensajes de graphql-js que repitan
 *    la entrada (falla 31, `sugerencias.ts`).
 *  - Las mutaciones nunca se aceptan por GET (lo hace Apollo: responde 405).
 */
import fs from 'node:fs';
import path from 'node:path';

import { ApolloServer } from '@apollo/server';
import { expressMiddleware } from '@apollo/server/express4';
import { ApolloServerPluginLandingPageDisabled } from '@apollo/server/plugin/disabled';
import type { RequestHandler } from 'express';
import type { ValidationRule } from 'graphql';

import { crearContexto, type Contexto } from './contexto';
import { resolvers } from './resolvers';
import { formatearError, reglasDeSeguridad } from './seguridad';
import { mensajeSeguro, ocultarDetalles } from './sugerencias';

export interface OpcionesServidor {
  /** Por defecto: NODE_ENV === 'production'. Los tests lo fuerzan. */
  produccion?: boolean;
  /**
   * Sugerencias ("Did you mean") y mensajes completos de graphql-js (falla 31).
   * Por defecto: solo con NODE_ENV === 'development'. Los tests lo fuerzan.
   */
  mostrarDetalles?: boolean;
  /** Reglas de validación extra (por defecto, las de seguridad). */
  reglas?: ValidationRule[];
}

export function cargarEsquema(): string {
  return fs.readFileSync(path.join(__dirname, 'schema.graphql'), 'utf8');
}

export function crearServidorApollo(opciones: OpcionesServidor = {}): ApolloServer<Contexto> {
  const produccion = opciones.produccion ?? process.env.NODE_ENV === 'production';
  // Falla 31: su valor seguro es el de por defecto, por eso no se deriva de `produccion`.
  const mostrarDetalles = opciones.mostrarDetalles ?? !ocultarDetalles(process.env.NODE_ENV);

  return new ApolloServer<Contexto>({
    typeDefs: cargarEsquema(),
    resolvers,
    introspection: !produccion,
    csrfPrevention: true,
    // Falla 29: un array de operaciones se rechaza entero. Es el valor por
    // defecto de Apollo 4, pero se escribe para que no dependa de él (GQL-08).
    allowBatchedHttpRequests: false,
    includeStacktraceInErrorResponses: false,
    hideSchemaDetailsFromClientErrors: !mostrarDetalles,
    validationRules: opciones.reglas ?? reglasDeSeguridad(),
    formatError: (formateado, error) => {
      const resultado = formatearError(formateado, error);
      return mostrarDetalles ? resultado : mensajeSeguro(resultado, formateado, error);
    },
    plugins: produccion ? [ApolloServerPluginLandingPageDisabled()] : [],
  });
}

/**
 * Middleware de Express para `app.use('/graphql', ...)`. Arranca Apollo en
 * segundo plano y espera a que esté listo antes de atender la primera
 * petición, así `app.ts` sigue exportando una `app` síncrona.
 */
export function crearManejadorGraphQL(opciones: OpcionesServidor = {}): RequestHandler {
  const servidor = crearServidorApollo(opciones);
  const listo = servidor.start().then(() => expressMiddleware(servidor, { context: crearContexto }));
  listo.catch((error: unknown) => {
    console.error('[graphql] no se pudo iniciar Apollo Server:', error);
  });

  return (req, res, next) => {
    // Las respuestas dependen de la cookie de sesión: no se guardan en cachés.
    res.setHeader('Cache-Control', 'no-store');
    listo.then((manejador) => manejador(req, res, next)).catch(next);
  };
}
