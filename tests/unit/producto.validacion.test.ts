/** Spec 012 · validación de un producto (research R3, data-model.md). */
import { GraphQLError } from 'graphql';
import { describe, expect, it } from 'vitest';

import {
  aCambios,
  type EntradaProducto,
  MENSAJES_PRODUCTO,
  MENSAJES_VACIO,
  validarProducto,
} from '../../src/graphql/validacion-producto';

const CAFE: EntradaProducto = {
  nombre: 'Filtrado Jarra Colombia', tipo: 'filtrado', variedad: 'Colombia', tamano: 'Jarra',
  gramos: 40, precio_base: 3200, precio_por_gramo: 180, descripcion: 'Para compartir.',
};
const PASTELERIA: EntradaProducto = { nombre: 'Alfajor de maicena', tipo: 'pasteleria', precio_base: 1800 };

function rechazo(entrada: EntradaProducto): { codigo: unknown; mensaje: string } {
  try {
    validarProducto(entrada);
  } catch (error) {
    if (error instanceof GraphQLError) return { codigo: error.extensions.code, mensaje: error.message };
    throw error;
  }
  throw new Error('Se esperaba un rechazo.');
}

const invalido = (mensaje: string) => ({ codigo: 'BAD_USER_INPUT', mensaje });

describe('validarProducto · casos válidos', () => {
  it('un café completo pasa tal cual', () => {
    expect(validarProducto(CAFE)).toEqual(CAFE);
  });

  it('una pastelería queda sin origen, tamaño ni gramos, con precio por gramo 0 y descripción ""', () => {
    expect(validarProducto(PASTELERIA)).toEqual({
      nombre: 'Alfajor de maicena', tipo: 'pasteleria', variedad: null, tamano: null, gramos: null,
      precio_base: 1800, precio_por_gramo: 0, descripcion: '',
    });
  });

  it('el nombre y el tamaño se guardan sin espacios alrededor', () => {
    const valido = validarProducto({ ...CAFE, nombre: '  Filtrado Jarra  ', tamano: ' Jarra ' });
    expect(valido.nombre).toBe('Filtrado Jarra');
    expect(valido.tamano).toBe('Jarra');
  });

  it.each([
    ['nombre de 1 y 80', { nombre: 'x'.repeat(80) }],
    ['precios en 0 y 1.000.000', { precio_base: 0, precio_por_gramo: 1_000_000 }],
    ['gramos 1 y 100', { gramos: 100 }],
    ['descripción de 300', { descripcion: 'd'.repeat(300) }],
    ['tamaño de 40', { tamano: 't'.repeat(40) }],
  ])('acepta los bordes: %s', (_caso, cambio) => {
    expect(() => validarProducto({ ...CAFE, ...cambio })).not.toThrow();
  });

  it('una pastelería acepta precio por gramo 0', () => {
    expect(validarProducto({ ...PASTELERIA, precio_por_gramo: 0 }).precio_por_gramo).toBe(0);
  });
});

describe('validarProducto · cada regla con su mensaje', () => {
  it.each<[string, EntradaProducto, string]>([
    ['nombre vacío', { nombre: '' }, MENSAJES_PRODUCTO.nombre],
    ['nombre solo espacios', { nombre: '   ' }, MENSAJES_PRODUCTO.nombre],
    ['nombre de 81', { nombre: 'x'.repeat(81) }, MENSAJES_PRODUCTO.nombre],
    ['descripción de 301', { descripcion: 'd'.repeat(301) }, MENSAJES_PRODUCTO.descripcion],
    ['origen desconocido', { variedad: 'Kenia' }, MENSAJES_PRODUCTO.origen],
    ['tamaño vacío', { tamano: ' ' }, MENSAJES_PRODUCTO.tamanio],
    ['tamaño de 41', { tamano: 't'.repeat(41) }, MENSAJES_PRODUCTO.tamanio],
    ['gramos 0', { gramos: 0 }, MENSAJES_PRODUCTO.gramosCafe],
    ['gramos 101', { gramos: 101 }, MENSAJES_PRODUCTO.gramosCafe],
    ['gramos 1.5', { gramos: 1.5 }, MENSAJES_PRODUCTO.gramosCafe],
    ['precio base negativo', { precio_base: -1 }, MENSAJES_PRODUCTO.precioBase],
    ['precio base de 1.000.001', { precio_base: 1_000_001 }, MENSAJES_PRODUCTO.precioBase],
    ['precio por gramo negativo', { precio_por_gramo: -5 }, MENSAJES_PRODUCTO.precioPorGramo],
  ])('rechaza %s', (_caso, cambio, mensaje) => {
    expect(rechazo({ ...CAFE, ...cambio })).toEqual(invalido(mensaje));
  });

  it.each(['variedad', 'tamano', 'gramos', 'precio_por_gramo'] as const)('un café sin %s se rechaza', (campo) => {
    expect(rechazo({ ...CAFE, [campo]: null })).toEqual(invalido(MENSAJES_PRODUCTO.cafe));
  });

  it.each<[string, EntradaProducto]>([
    ['origen', { variedad: 'Brasil' }],
    ['tamaño', { tamano: 'Porción' }],
    ['gramos', { gramos: 10 }],
    ['precio por gramo > 0', { precio_por_gramo: 50 }],
  ])('una pastelería con %s se rechaza', (_caso, cambio) => {
    expect(rechazo({ ...PASTELERIA, ...cambio })).toEqual(invalido(MENSAJES_PRODUCTO.pasteleria));
  });

  it('los mensajes no repiten el valor enviado', () => {
    expect(rechazo({ ...CAFE, nombre: `<b>${'x'.repeat(90)}</b>` }).mensaje).not.toContain('<b>');
    expect(rechazo({ ...CAFE, variedad: 'Marte' }).mensaje).not.toContain('Marte');
  });
});

describe('aCambios · ausente vs null (research R2)', () => {
  it('lo ausente no aparece: se conserva al fusionar', () => {
    expect(aCambios({})).toEqual({});
    expect(aCambios({ precioBase: 2800 })).toEqual({ precio_base: 2800 });
  });

  it('traduce los nombres de GraphQL a los de la base', () => {
    expect(aCambios({ nombre: 'X', origen: 'Brasil', tamanio: 'Jarra', gramosCafe: 30, precioPorGramo: 140, activo: true })).toEqual({
      nombre: 'X', variedad: 'Brasil', tamano: 'Jarra', gramos: 30, precio_por_gramo: 140, activo: true,
    });
  });

  it('null en origen, tamaño y gramos los borra; null en descripción la deja en ""', () => {
    expect(aCambios({ origen: null, tamanio: null, gramosCafe: null, descripcion: null })).toEqual({
      variedad: null, tamano: null, gramos: null, descripcion: '',
    });
  });

  it.each([
    ['nombre', MENSAJES_VACIO.nombre],
    ['tipo', MENSAJES_VACIO.tipo],
    ['precioBase', MENSAJES_VACIO.precioBase],
    ['precioPorGramo', MENSAJES_VACIO.precioPorGramo],
    ['activo', MENSAJES_VACIO.activo],
  ])('null en %s → BAD_USER_INPUT', (campo, mensaje) => {
    expect(() => aCambios({ [campo]: null })).toThrow(mensaje);
    try {
      aCambios({ [campo]: null });
    } catch (error) {
      expect((error as GraphQLError).extensions.code).toBe('BAD_USER_INPUT');
    }
  });

  it('pasar a pastelería sin mandar precioPorGramo lo deja en 0', () => {
    expect(aCambios({ tipo: 'pasteleria' })).toEqual({ tipo: 'pasteleria', precio_por_gramo: 0 });
  });

  it('un café pasa a pastelería con null en origen, tamaño y gramos', () => {
    const fusionado = { ...CAFE, ...aCambios({ tipo: 'pasteleria', origen: null, tamanio: null, gramosCafe: null }) };

    expect(validarProducto(fusionado)).toMatchObject({ tipo: 'pasteleria', variedad: null, gramos: null, precio_por_gramo: 0 });
  });

  it('sin los null, el mismo cambio es incoherente', () => {
    const fusionado = { ...CAFE, ...aCambios({ tipo: 'pasteleria' }) };

    expect(rechazo(fusionado)).toEqual(invalido(MENSAJES_PRODUCTO.pasteleria));
  });
});
