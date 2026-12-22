/** Spec 010 · el catálogo por HTTP: un solo POST /graphql (SC-001), sin base de datos. */
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { consultaFalsa, filasIniciales } from '../helpers-catalogo';
import { crearAppDePrueba } from '../helpers-graphql';

vi.mock('../../src/db');

const PRODUCTOS = 'query Productos($filtro: FiltroProductos) { productos(filtro: $filtro) { id nombre precio } }';

beforeEach(() => {
  vi.mocked(db.query).mockReset();
  vi.mocked(db.query).mockImplementation(consultaFalsa(filasIniciales()) as typeof db.query);
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});

describe('POST /graphql · productos', () => {
  const app = crearAppDePrueba();

  it('CA-1: la query Productos responde HTTP 200 con los 20 productos', async () => {
    const res = await request(app).post('/graphql').send({ query: PRODUCTOS, operationName: 'Productos' });

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data.productos).toHaveLength(20);
  });
});
