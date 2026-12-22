/**
 * Falla 25 · introspección y explorador abiertos en producción.
 * Quien puede preguntar "qué operaciones existen" recibe el mapa del ataque.
 */
import request from 'supertest';
import { afterEach, describe, expect, it, vi } from 'vitest';

import { crearServidorApollo } from '../../src/graphql/servidor';
import { codigoDe, crearAppDePrueba, ejecutar } from '../helpers-graphql';

const INTROSPECCION = '{ __schema { queryType { name } types { name } } }';
const TIPO = '{ __type(name: "Mutation") { fields { name } } }';

afterEach(() => vi.unstubAllEnvs());

describe('Falla 25 · producción', () => {
  const produccion = crearAppDePrueba({ produccion: true });

  it.each([INTROSPECCION, TIPO])('rechaza la consulta de introspección %s', async (query) => {
    const res = await request(produccion).post('/graphql').send({ query });
    expect(res.status).toBe(400);
    expect(codigoDe(res.body)).toBe('BAD_USER_INPUT');
    expect(res.body.errors[0].message).toBe('La introspección del esquema no está habilitada.');
    expect(res.body.data).toBeUndefined();
    expect(res.text).not.toMatch(/probarConexion|cambiarRol|queryType/);
  });

  it('no sirve el explorador (Sandbox/Playground) al abrir /graphql en un navegador', async () => {
    const res = await request(produccion).get('/graphql').set('Accept', 'text/html');
    expect(res.headers['content-type']).not.toMatch(/html/);
    expect(res.text).not.toMatch(/apollo-server-landing-page|embeddable-sandbox|<html/i);
  });

  it('las operaciones normales siguen funcionando', async () => {
    const res = await request(produccion).post('/graphql').send({ query: '{ yo { id } }' });
    expect(res.body).toEqual({ data: { yo: null } });
  });

  it('con NODE_ENV=production el servidor se configura solo, sin pasar opciones', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const resultado = await ejecutar(crearServidorApollo(), INTROSPECCION);
    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
  });
});

describe('Falla 25 · desarrollo', () => {
  it('la introspección sigue disponible para trabajar en local', async () => {
    const res = await request(crearAppDePrueba({ produccion: false })).post('/graphql').send({ query: INTROSPECCION });
    expect(res.body.data.__schema.queryType.name).toBe('Query');
  });
});
