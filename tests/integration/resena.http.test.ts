/** Spec 011 · las reseñas por HTTP, sin base de datos. */
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { comentario, tablaComentarios } from '../helpers-resenas';
import { crearAppDePrueba } from '../helpers-graphql';

vi.mock('../../src/db');

beforeEach(() => {
  vi.mocked(db.query).mockReset();
  vi.mocked(db.query).mockImplementation(tablaComentarios([comentario(1)]).consulta as typeof db.query);
});

describe('POST /graphql · reseñas', () => {
  const app = crearAppDePrueba();

  it('CA-1: la query Resenas sin cookie responde HTTP 200 con las reseñas', async () => {
    const res = await request(app)
      .post('/graphql')
      .send({ query: 'query Resenas { resenas { id autor } }', operationName: 'Resenas' });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ data: { resenas: [{ id: '1', autor: 'Cliente' }] } });
  });
});

describe('POST /graphql · publicar sin sesión', () => {
  const app = crearAppDePrueba();

  it('CA-9: sin cookie, crearResena responde HTTP 200 con UNAUTHENTICATED y sin data', async () => {
    const res = await request(app)
      .post('/graphql')
      .send({ query: 'mutation { crearResena(texto: "Muy rico", puntaje: 5) { id } }' });

    expect(res.status).toBe(200);
    expect(res.body.errors[0].extensions.code).toBe('UNAUTHENTICATED');
    expect(res.body.data).toBeNull();
    expect(db.query).not.toHaveBeenCalled();
  });
});
