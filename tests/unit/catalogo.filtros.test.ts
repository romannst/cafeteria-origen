/** Spec 010 · funciones puras del filtro del catálogo (research R1). */
import { describe, expect, it } from 'vitest';

import { calcularPrecio } from '../../src/catalogo';
import { filtrarCatalogo, normalizarTexto } from '../../src/services/catalogo.service';
import type { ProductoConPrecio } from '../../src/tipos';
import { ID, filasIniciales } from '../helpers-catalogo';

const catalogo = (): ProductoConPrecio[] => filasIniciales().map((p) => ({ ...p, precio: calcularPrecio(p) }));
const ids = (lista: ProductoConPrecio[]) => lista.map((p) => p.id);

describe('normalizarTexto', () => {
  it('quita los acentos y pasa a minúsculas', () => {
    expect(normalizarTexto('Etiopía')).toBe('etiopia');
    expect(normalizarTexto('PORCIÓN')).toBe('porcion');
  });

  it('deja igual un texto sin acentos ni mayúsculas', () => {
    expect(normalizarTexto('muffin')).toBe('muffin');
  });
});

describe('filtrarCatalogo', () => {
  it('sin filtro devuelve los activos', () => {
    const lista = catalogo().map((p) => (p.id === ID.torta ? { ...p, activo: false } : p));
    expect(filtrarCatalogo(lista, {})).toHaveLength(19);
  });

  it('el texto se busca en el nombre', () => {
    expect(ids(filtrarCatalogo(catalogo(), { texto: 'muffin' }))).toEqual([ID.muffin]);
  });

  it('el texto se busca también en la descripción', () => {
    expect(ids(filtrarCatalogo(catalogo(), { texto: 'chips de chocolate' }))).toEqual([ID.muffin]);
  });

  it('el texto ignora mayúsculas y acentos, del lado del filtro y del producto', () => {
    expect(filtrarCatalogo(catalogo(), { texto: 'ETIOPIA' })).toHaveLength(6);
    expect(ids(filtrarCatalogo(catalogo(), { texto: 'porción' }))).toEqual([ID.torta]);
  });

  it('precioMax es inclusivo', () => {
    const lista = filtrarCatalogo(catalogo(), { precioMax: 7360 });
    expect(ids(lista)).toContain(ID.expresoMedianoColombia);
    expect(lista.every((p) => p.precio <= 7360)).toBe(true);
  });

  it('precioMax 0 devuelve una lista vacía', () => {
    expect(filtrarCatalogo(catalogo(), { precioMax: 0 })).toEqual([]);
  });

  it('un texto vacío o un origen vacío no filtran', () => {
    expect(filtrarCatalogo(catalogo(), { texto: '', origen: '' })).toHaveLength(20);
  });
});
