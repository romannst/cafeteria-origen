/**
 * Spec 011 · reseñas de clientes con sesión.
 * `server.executeOperation`, sin HTTP y sin base de datos: `src/db` se
 * reemplaza con una tabla `comentarios` en memoria. El servicio es el real.
 */
import { buildSchema } from 'graphql';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { cargarEsquema, crearServidorApollo } from '../../src/graphql/servidor';
import { MENSAJES_RESENA } from '../../src/graphql/validacion-resena';
import type { Comentario, Rol, UsuarioSesion } from '../../src/tipos';
import { comentario, tablaComentarios } from '../helpers-resenas';
import { codigoDe, crearContextoDePrueba, ejecutar, usuarioDePrueba } from '../helpers-graphql';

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

const CREAR = `mutation Crear($texto: String!, $puntaje: Int!) {
  crearResena(texto: $texto, puntaje: $puntaje) { id autor texto puntaje creadaEn }
}`;

interface ResenaGraphQL {
  id: string;
  autor: string;
  texto: string;
  puntaje: number;
  creadaEn: string;
}

function sesion(rol: Rol, datos: Partial<UsuarioSesion> = {}) {
  return crearContextoDePrueba({ ...usuarioDePrueba(rol), ...datos }).contexto;
}

async function publicar(texto: string, puntaje: number, contexto = sesion('cliente')) {
  return ejecutar(servidor, CREAR, { texto, puntaje }, contexto);
}

describe('US2 · publicar una reseña', () => {
  it('CA-4: un cliente publica con su nombre, el texto, el puntaje y la fecha actual, y queda primera', async () => {
    usarFilas([comentario(1), comentario(2)]);
    const antes = Date.now();

    const resultado = await publicar('Muy rico el expreso', 5);
    const creada = resultado.data?.crearResena as ResenaGraphQL;

    expect(resultado.errors).toBeUndefined();
    expect(creada).toMatchObject({ id: '3', autor: 'Usuario cliente', texto: 'Muy rico el expreso', puntaje: 5 });
    expect(Date.parse(creada.creadaEn)).toBeGreaterThanOrEqual(antes - 1000);
    const lista = await ejecutar(servidor, RESENAS);
    expect((lista.data?.resenas as ResenaGraphQL[])[0]).toEqual(creada);
  });

  it.each([
    ['1 carácter', 'a'],
    ['500 caracteres', 'a'.repeat(500)],
  ])('CA-5: un texto de %s se publica', async (_caso, texto) => {
    const resultado = await publicar(texto, 4);

    expect(resultado.errors).toBeUndefined();
    expect(tabla.filas).toHaveLength(1);
    expect(tabla.filas[0]?.texto).toBe(texto);
  });

  it('CA-6: <b>, comillas, emojis y acentos se guardan y vuelven exactamente igual, sin recortar', async () => {
    const texto = '  <b>"Muy" rico</b> el café 😀☕ ¡ñandú!  ';

    const resultado = await publicar(texto, 5);

    expect((resultado.data?.crearResena as ResenaGraphQL).texto).toBe(texto);
    expect(tabla.filas[0]?.texto).toBe(texto);
  });

  it('CA-7: crearResena no tiene argumento autor; mandarlo es un error y no se guarda nada', async () => {
    const esquema = buildSchema(cargarEsquema());
    const argumentos = esquema.getMutationType()?.getFields().crearResena?.args.map((a) => a.name);

    const resultado = await ejecutar(
      servidor,
      'mutation { crearResena(texto: "hola", puntaje: 5, autor: "Admin") { id } }',
      undefined,
      sesion('cliente'),
    );

    expect(argumentos).toEqual(['texto', 'puntaje']);
    expect(resultado.errors).toHaveLength(1);
    expect(tabla.filas).toHaveLength(0);
  });

  it('CA-7: la reseña guardada tiene el autor de la sesión', async () => {
    await publicar('hola', 5, sesion('cliente', { nombre: 'Lucía' }));

    expect(tabla.filas[0]?.autor).toBe('Lucía');
  });

  it.each<Rol>(['mozo', 'barista', 'admin'])('CA-8: %s publica igual que un cliente', async (rol) => {
    const resultado = await publicar('Buen lugar', 4, sesion(rol));

    expect(resultado.errors).toBeUndefined();
    expect((resultado.data?.crearResena as ResenaGraphQL).autor).toBe(`Usuario ${rol}`);
  });

  it('CA-15: el autor es el nombre visible, nunca el login', async () => {
    const resultado = await publicar('hola', 5, sesion('cliente', { username: 'vale', nombre: 'Valentina' }));
    const lista = await ejecutar(servidor, RESENAS);

    expect((resultado.data?.crearResena as ResenaGraphQL).autor).toBe('Valentina');
    expect(JSON.stringify(resultado)).not.toContain('vale');
    expect(JSON.stringify(lista)).not.toContain('vale');
  });

  it.each(['', '   '])('CA-15: sin nombre visible (%j), el autor es "Cliente"', async (nombre) => {
    const resultado = await publicar('hola', 5, sesion('cliente', { username: 'vale', nombre }));

    expect((resultado.data?.crearResena as ResenaGraphQL).autor).toBe('Cliente');
    expect(tabla.filas[0]?.autor).toBe('Cliente');
  });
});

describe('US3 · rechazar reseñas inválidas o anónimas', () => {
  it('CA-9: sin sesión → UNAUTHENTICATED y no se toca la base', async () => {
    const resultado = await publicar('Muy rico', 5, crearContextoDePrueba(null).contexto);

    expect(codigoDe(resultado)).toBe('UNAUTHENTICATED');
    expect(resultado.data).toBeNull();
    expect(db.query).not.toHaveBeenCalled();
  });

  it.each(['', '    '])('CA-10: el texto %j → BAD_USER_INPUT y no se guarda nada', async (texto) => {
    const resultado = await publicar(texto, 5);

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toBe(MENSAJES_RESENA.vacia);
    expect(db.query).not.toHaveBeenCalled();
  });

  it.each([501, 50000])('CA-11: un texto de %i caracteres → BAD_USER_INPUT', async (largo) => {
    const resultado = await publicar('A'.repeat(largo), 4);

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toBe(MENSAJES_RESENA.larga);
    expect(db.query).not.toHaveBeenCalled();
  });

  it.each([0, 6])('CA-12: puntaje %i → BAD_USER_INPUT, el mensaje dice "del 1 al 5"', async (puntaje) => {
    const resultado = await publicar('Muy rico', puntaje);

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toContain('del 1 al 5');
    expect(db.query).not.toHaveBeenCalled();
  });

  it('CA-13: puntaje 3.5 por variable → rechazado como dato inválido, no se guarda nada', async () => {
    const resultado = await publicar('Muy rico', 3.5);

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.data).toBeUndefined();
    expect(db.query).not.toHaveBeenCalled();
  });
});

describe('US4 · moderar reseñas', () => {
  const ELIMINAR = 'mutation Eliminar($id: ID!) { eliminarResena(id: $id) { id autor texto puntaje } }';
  const admin = () => sesion('admin');

  it('CA-16: admin elimina una reseña, la recibe y deja de aparecer en la lista', async () => {
    usarFilas([comentario(1, { autor: 'Ana', texto: 'spam', calificacion: 1 }), comentario(2)]);

    const resultado = await ejecutar(servidor, ELIMINAR, { id: '1' }, admin());
    const lista = await ejecutar(servidor, RESENAS);

    expect(resultado).toEqual({ data: { eliminarResena: { id: '1', autor: 'Ana', texto: 'spam', puntaje: 1 } } });
    expect((lista.data?.resenas as ResenaGraphQL[]).map((r) => r.id)).toEqual(['2']);
  });

  it('CA-19: un id que no existe → NOT_FOUND', async () => {
    usarFilas([comentario(1)]);

    const resultado = await ejecutar(servidor, ELIMINAR, { id: '999' }, admin());

    expect(codigoDe(resultado)).toBe('NOT_FOUND');
    expect(tabla.filas).toHaveLength(1);
  });

  it.each(['abc', '0', '-1', '1.5'])('CA-19: el id %s → NOT_FOUND sin consultar la base', async (id) => {
    usarFilas([comentario(1)]);

    const resultado = await ejecutar(servidor, ELIMINAR, { id }, admin());

    expect(codigoDe(resultado)).toBe('NOT_FOUND');
    expect(db.query).not.toHaveBeenCalled();
  });
});

describe('US3 · tipos equivocados (migra validacion-regresion.test.ts)', () => {
  it.each([
    ['texto numérico', { texto: 123, puntaje: 5 }],
    ['puntaje como texto', { texto: 'Muy rico', puntaje: '5' }],
    ['puntaje 2.5', { texto: 'Muy rico', puntaje: 2.5 }],
  ])('%s → BAD_USER_INPUT y no se guarda nada', async (_caso, variables) => {
    const resultado = await ejecutar(servidor, CREAR, variables, sesion('cliente'));

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(db.query).not.toHaveBeenCalled();
  });
});
