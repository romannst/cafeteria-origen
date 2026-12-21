/**
 * Spec 011 · seguridad de las reseñas: XSS almacenado, mensajes que no repiten
 * la entrada, orden de los controles y moderación solo para admin.
 * Reemplaza a los tests heredados de /api/comentarios (research R7).
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { crearServidorApollo } from '../../src/graphql/servidor';
import type { Rol } from '../../src/tipos';
import { comentario, tablaComentarios } from '../helpers-resenas';
import { codigoDe, crearContextoDePrueba, ejecutar, type Resultado, usuarioDePrueba } from '../helpers-graphql';

vi.mock('../../src/db');

const servidor = crearServidorApollo();
const CREAR = 'mutation Crear($texto: String!, $puntaje: Int!) { crearResena(texto: $texto, puntaje: $puntaje) { id texto } }';
const RESENAS = '{ resenas { id texto } }';

let tabla: ReturnType<typeof tablaComentarios>;

beforeEach(() => {
  vi.mocked(db.query).mockReset();
  tabla = tablaComentarios([comentario(1)]);
  vi.mocked(db.query).mockImplementation(tabla.consulta as typeof db.query);
});

const cliente = () => crearContextoDePrueba(usuarioDePrueba('cliente')).contexto;
const anonimo = () => crearContextoDePrueba(null).contexto;

function mensajes(resultado: Resultado): string {
  return (resultado.errors ?? []).map((e) => e.message).join('\n');
}

describe('Reseñas · XSS almacenado (CA-3)', () => {
  it('CA-3: <script>alert(1)</script> se guarda y vuelve literal, sin escapar ni ejecutar', async () => {
    const texto = '<script>alert(1)</script>';

    const creada = await ejecutar(servidor, CREAR, { texto, puntaje: 5 }, cliente());
    const lista = await ejecutar(servidor, RESENAS);

    expect(creada.errors).toBeUndefined();
    expect((lista.data?.resenas as Array<{ texto: string }>)[0]?.texto).toBe(texto);
    // La defensa es la salida: el front la pinta con textContent (research, plan).
  });
});

describe('Reseñas · mensajes de error (CA-14)', () => {
  it.each([
    ['texto largo', { texto: `<img src=x onerror=alert(1)>${'a'.repeat(600)}`, puntaje: 5 }],
    ['puntaje fuera de rango', { texto: 'texto-secreto-123', puntaje: 9 }],
    ['texto vacío', { texto: '   ', puntaje: 2 }],
  ])('CA-14: el rechazo por %s no repite lo enviado', async (_caso, variables) => {
    const resultado = await ejecutar(servidor, CREAR, variables, cliente());

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(mensajes(resultado)).not.toContain('<img');
    expect(mensajes(resultado)).not.toContain('texto-secreto-123');
    expect(mensajes(resultado)).toMatch(/[áéíóúñ]|reseña|puntaje/i);
  });

  it('heredado (seguridad.test.ts): una reseña de 5000 caracteres no se acepta', async () => {
    const resultado = await ejecutar(servidor, CREAR, { texto: 'A'.repeat(5000), puntaje: 5 }, cliente());

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(tabla.filas).toHaveLength(1);
  });
});

describe('Reseñas · orden de los controles (R2)', () => {
  it('sin sesión y con un texto inválido → UNAUTHENTICATED, no BAD_USER_INPUT', async () => {
    const resultado = await ejecutar(servidor, CREAR, { texto: 'A'.repeat(900), puntaje: 9 }, anonimo());

    expect(codigoDe(resultado)).toBe('UNAUTHENTICATED');
    expect(db.query).not.toHaveBeenCalled();
  });
});

const ELIMINAR = 'mutation Eliminar($id: ID!) { eliminarResena(id: $id) { id } }';

describe('Reseñas · moderación solo para admin (migra permisos-regresion.test.ts)', () => {
  it('CA-17: sin sesión → UNAUTHENTICATED, la base no se toca y la reseña sigue', async () => {
    const resultado = await ejecutar(servidor, ELIMINAR, { id: '1' }, anonimo());

    expect(codigoDe(resultado)).toBe('UNAUTHENTICATED');
    expect(db.query).not.toHaveBeenCalled();
    expect(tabla.filas).toHaveLength(1);
  });

  it.each<Rol>(['cliente', 'mozo', 'barista'])('CA-18: %s → FORBIDDEN y la reseña sigue', async (rol) => {
    const resultado = await ejecutar(servidor, ELIMINAR, { id: '1' }, crearContextoDePrueba(usuarioDePrueba(rol)).contexto);

    expect(codigoDe(resultado)).toBe('FORBIDDEN');
    expect(db.query).not.toHaveBeenCalled();
    expect(tabla.filas).toHaveLength(1);
  });

  it.each(['999', 'abc'])('CA-18: un cliente con el id %s también recibe FORBIDDEN, no NOT_FOUND', async (id) => {
    const resultado = await ejecutar(servidor, ELIMINAR, { id }, cliente());

    expect(codigoDe(resultado)).toBe('FORBIDDEN');
  });
});
