/** Spec 011 · validación de una reseña nueva (data-model.md, research R4). */
import { GraphQLError } from 'graphql';
import { describe, expect, it } from 'vitest';

import { MENSAJES_RESENA, validarResena } from '../../src/graphql/validacion-resena';

function rechazo(entrada: unknown): { codigo: unknown; mensaje: string } {
  try {
    validarResena(entrada);
  } catch (error) {
    if (error instanceof GraphQLError) return { codigo: error.extensions.code, mensaje: error.message };
    throw error;
  }
  throw new Error('Se esperaba un rechazo.');
}

describe('validarResena · texto', () => {
  it.each([
    ['1 carácter', 'a'],
    ['500 caracteres', 'a'.repeat(500)],
    ['500 emojis (1000 unidades UTF-16)', '😀'.repeat(500)],
  ])('acepta %s', (_caso, texto) => {
    expect(validarResena({ texto, puntaje: 3 })).toEqual({ texto, puntaje: 3 });
  });

  it('guarda el texto sin recortar los espacios', () => {
    expect(validarResena({ texto: '  hola  ', puntaje: 3 }).texto).toBe('  hola  ');
  });

  it.each([
    ['vacío', ''],
    ['solo espacios', '   \n\t '],
  ])('rechaza un texto %s', (_caso, texto) => {
    expect(rechazo({ texto, puntaje: 3 })).toEqual({ codigo: 'BAD_USER_INPUT', mensaje: MENSAJES_RESENA.vacia });
  });

  it.each([
    ['501 caracteres', 'a'.repeat(501)],
    ['501 emojis', '😀'.repeat(501)],
  ])('rechaza %s', (_caso, texto) => {
    expect(rechazo({ texto, puntaje: 3 })).toEqual({ codigo: 'BAD_USER_INPUT', mensaje: MENSAJES_RESENA.larga });
  });
});

describe('validarResena · puntaje', () => {
  it.each([1, 5])('acepta %s', (puntaje) => {
    expect(validarResena({ texto: 'ok', puntaje }).puntaje).toBe(puntaje);
  });

  it.each([0, 6, -1, 3.5])('rechaza %s con el mensaje "del 1 al 5"', (puntaje) => {
    expect(rechazo({ texto: 'ok', puntaje })).toEqual({ codigo: 'BAD_USER_INPUT', mensaje: MENSAJES_RESENA.puntaje });
  });
});
