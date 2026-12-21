/** F1 · un único endpoint POST /graphql: CSRF, GET, errores y caché. */
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import app from '../../src/app';
import * as catalogo from '../../src/services/catalogo.service';
import { codigoDe, crearAppDePrueba } from '../helpers-graphql';

beforeEach(() => {
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

afterEach(() => {
  vi.restoreAllMocks();
});

describe('POST /graphql', () => {
  const graphql = crearAppDePrueba();

  it('CA-1: responde una consulta simple con data', async () => {
    const res = await request(graphql).post('/graphql').send({ query: '{ __typename }' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { __typename: 'Query' } });
  });

  it('CA-1: la aplicación real monta /graphql', async () => {
    const res = await request(app).post('/graphql').send({ query: '{ yo { id } }' });
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { yo: null } });
  });

  it('CA-9: la respuesta no se guarda en cachés (depende de la cookie)', async () => {
    const res = await request(graphql).post('/graphql').send({ query: '{ __typename }' });
    expect(res.headers['cache-control']).toBe('no-store');
  });
});

describe('Mutaciones nunca por GET', () => {
  const graphql = crearAppDePrueba();

  it('CA-2: una mutación por GET responde 405 y no se ejecuta', async () => {
    const res = await request(graphql)
      .get('/graphql')
      .query({ query: 'mutation { logout }' })
      .set('apollo-require-preflight', 'true');
    expect(res.status).toBe(405);
    expect(res.headers.allow).toBe('POST');
    expect(res.body.data).toBeUndefined();
  });

  it('CA-2: una consulta por GET exige un header que el navegador no puede mandar entre sitios', async () => {
    const sin = await request(graphql).get('/graphql').query({ query: '{ __typename }' });
    expect(sin.status).toBe(400);
    const con = await request(graphql)
      .get('/graphql')
      .query({ query: '{ __typename }' })
      .set('apollo-require-preflight', 'true');
    expect(con.status).toBe(200);
  });
});

describe('Protección CSRF de Apollo', () => {
  const graphql = crearAppDePrueba();
  const cuerpo = '{"query":"{ __typename }"}';

  it.each(['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x'])(
    'CA-3: un POST con Content-Type %s (formulario entre sitios) se rechaza',
    async (tipo) => {
      const res = await request(graphql).post('/graphql').set('Content-Type', tipo).send(cuerpo);
      expect(res.status).toBe(400);
      expect(res.body.data).toBeUndefined();
      expect(JSON.stringify(res.body)).toMatch(/CSRF/);
    }
  );

  it('CA-3: un POST application/json se acepta', async () => {
    const res = await request(graphql).post('/graphql').set('Content-Type', 'application/json').send(cuerpo);
    expect(res.status).toBe(200);
  });
});

describe('Errores por HTTP', () => {
  const graphql = crearAppDePrueba();

  it('CA-4: un error inesperado llega genérico, sin stack ni detalle interno', async () => {
    // Forzamos un fallo inesperado en un resolver real para verificar el formateo seguro.
    vi.spyOn(catalogo, 'listar').mockRejectedValueOnce(new Error('SELECT password FROM usuarios'));
    const res = await request(graphql).post('/graphql').send({ query: '{ productos { id } }' });
    expect(res.status).toBe(200);
    expect(codigoDe(res.body)).toBe('INTERNAL_SERVER_ERROR');
    expect(res.body.errors[0].message).toBe('Error interno del servidor.');
    expect(JSON.stringify(res.body)).not.toMatch(/stacktrace|SELECT password|node_modules/);
  });

  it('CA-6: una operación inválida es BAD_USER_INPUT', async () => {
    const res = await request(graphql).post('/graphql').send({ query: '{ campoInexistente }' });
    expect(res.status).toBe(400);
    expect(codigoDe(res.body)).toBe('BAD_USER_INPUT');
  });

  it('CA-6: una consulta con error de sintaxis es BAD_USER_INPUT', async () => {
    const res = await request(graphql).post('/graphql').send({ query: '{ yo { ' });
    expect(res.status).toBe(400);
    expect(codigoDe(res.body)).toBe('BAD_USER_INPUT');
  });
});
