/**
 * Spec 011 · reseñas de clientes con sesión.
 * `server.executeOperation`, sin HTTP y sin base de datos: `src/db` se
 * reemplaza con una tabla `comentarios` en memoria. El servicio es el real.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { crearServidorApollo } from '../../src/graphql/servidor';
import type { Comentario } from '../../src/tipos';
import { comentario, tablaComentarios } from '../helpers-resenas';
import { ejecutar } from '../helpers-graphql';

vi.mock('../../src/db');

const RESENAS = 'query Resenas { resenas { id autor texto puntaje creadaEn } }';

const servidor = crearServidorApollo();
let tabla: ReturnType<typeof tablaComentarios>;

function usarFilas(filas: Comentario[]): void {
  tabla = tablaComentarios(filas);
  vi.mocked(db.query).mockImplementation(tabla.consulta as typeof db.query);
}

beforeEach(() => {
  vi.mocked(db.query).mockReset();
  usarFilas([]);
});

describe('US1 · leer las reseñas', () => {
  it('CA-1: lista de la más nueva a la más vieja, con autor, texto, puntaje y fecha ISO', async () => {
    usarFilas([
      comentario(1, { autor: 'Ana', texto: 'Rico café', calificacion: 4 }),
      comentario(2, { autor: 'Beto', texto: 'Muy bueno', calificacion: 5 }),
      comentario(3, { autor: 'Carla', texto: 'Normal', calificacion: 3 }),
    ]);

    const resultado = await ejecutar(servidor, RESENAS);

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.resenas).toEqual([
      { id: '3', autor: 'Carla', texto: 'Normal', puntaje: 3, creadaEn: '2026-12-03T12:00:00.000Z' },
      { id: '2', autor: 'Beto', texto: 'Muy bueno', puntaje: 5, creadaEn: '2026-12-02T12:00:00.000Z' },
      { id: '1', autor: 'Ana', texto: 'Rico café', puntaje: 4, creadaEn: '2026-12-01T12:00:00.000Z' },
    ]);
  });

  it('CA-2: sin reseñas devuelve una lista vacía, sin errores', async () => {
    const resultado = await ejecutar(servidor, RESENAS);

    expect(resultado).toEqual({ data: { resenas: [] } });
  });

  it('heredadas (R3): autor nulo o vacío → "Cliente"; texto nulo → ""', async () => {
    usarFilas([
      comentario(1, { autor: null }),
      comentario(2, { autor: '   ' }),
      comentario(3, { texto: null }),
    ]);

    const resultado = await ejecutar(servidor, RESENAS);
    const resenas = resultado.data?.resenas as Array<{ autor: string; texto: string }>;

    expect(resultado.errors).toBeUndefined();
    expect(resenas.map((r) => r.autor)).toEqual(['Cliente', 'Cliente', 'Cliente']);
    expect(resenas[0]?.texto).toBe('');
  });

  it('heredadas (R3): las filas con puntaje nulo o fuera de 1..5 no se listan', async () => {
    usarFilas([
      comentario(1, { calificacion: 0 }),
      comentario(2, { calificacion: 6 }),
      comentario(3, { calificacion: null }),
      comentario(4, { calificacion: 1 }),
      comentario(5, { calificacion: 5 }),
    ]);

    const resultado = await ejecutar(servidor, RESENAS);

    expect(resultado.errors).toBeUndefined();
    expect((resultado.data?.resenas as Array<{ id: string }>).map((r) => r.id)).toEqual(['5', '4']);
  });
});
