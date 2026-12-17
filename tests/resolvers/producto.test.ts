/**
 * Spec 010 · catálogo con filtros y precio del dominio.
 * `server.executeOperation`, sin HTTP y sin base de datos: `src/db` se reemplaza
 * con las 20 filas de la carga inicial (research R8). El servicio y
 * `calcularPrecio()` son los reales.
 */
import type { ApolloServer } from '@apollo/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import type { Contexto } from '../../src/graphql/contexto';
import { crearServidorApollo } from '../../src/graphql/servidor';
import type { Producto } from '../../src/tipos';
import { ID, PRECIOS, consultaFalsa, filasIniciales } from '../helpers-catalogo';
import { ejecutar } from '../helpers-graphql';

vi.mock('../../src/db');

const PRODUCTOS = `query Productos($filtro: FiltroProductos) {
  productos(filtro: $filtro) {
    id tipo nombre descripcion tamanio gramosCafe precio activo
    variedad { nombre descripcion }
  }
}`;

interface ProductoGraphQL {
  id: string;
  tipo: string;
  nombre: string;
  descripcion: string;
  tamanio: string | null;
  gramosCafe: number | null;
  precio: number;
  activo: boolean;
  variedad: { nombre: string; descripcion: string } | null;
}

let servidor: ApolloServer<Contexto>;

function usarFilas(filas: Producto[]): void {
  vi.mocked(db.query).mockImplementation(consultaFalsa(filas) as typeof db.query);
}

async function productos(filtro?: Record<string, unknown>): Promise<ProductoGraphQL[]> {
  const resultado = await ejecutar(servidor, PRODUCTOS, { filtro });
  expect(resultado.errors).toBeUndefined();
  return (resultado.data as { productos: ProductoGraphQL[] }).productos;
}

beforeEach(() => {
  servidor = crearServidorApollo({ produccion: false });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.mocked(db.query).mockReset();
  usarFilas(filasIniciales());
});
afterEach(() => vi.restoreAllMocks());

describe('US1 · ver el menú con sus precios', () => {
  it('CA-1: sin filtros devuelve los 20 productos activos: 9 expresos, 9 filtrados y 2 de pastelería', async () => {
    const lista = await productos();

    expect(lista).toHaveLength(20);
    expect(lista.filter((p) => p.tipo === 'EXPRESO')).toHaveLength(9);
    expect(lista.filter((p) => p.tipo === 'FILTRADO')).toHaveLength(9);
    expect(lista.filter((p) => p.tipo === 'PASTELERIA')).toHaveLength(2);
  });

  it('CA-2: el expreso mediano de Colombia a $7.360, el pocillo de Brasil a $5.020, el filtrado grande de Etiopía a $9.200 y el muffin a $2.500', async () => {
    const porId = new Map((await productos()).map((p) => [Number(p.id), p.precio]));

    expect(porId.get(ID.expresoMedianoColombia)).toBe(7360);
    expect(porId.get(ID.expresoPocilloBrasil)).toBe(5020);
    expect(porId.get(ID.filtradoGrandeEtiopia)).toBe(9200);
    expect(porId.get(ID.muffin)).toBe(2500);
  });

  it('SC-002: los 20 precios coinciden con la tabla del parcial', async () => {
    const lista = await productos();

    const precios = Object.fromEntries(lista.map((p) => [Number(p.id), p.precio]));
    expect(precios).toEqual(PRECIOS);
  });

  it('CA-3: un café muestra su origen con la descripción, su tamaño y sus gramos', async () => {
    const expreso = (await productos()).find((p) => Number(p.id) === ID.expresoMedianoColombia);

    expect(expreso).toEqual({
      id: '5',
      tipo: 'EXPRESO',
      nombre: 'Espresso Mediano Colombia',
      descripcion: '27 g de café Colombia. Acidez media, cuerpo equilibrado, notas cítricas y florales.',
      tamanio: 'Mediano',
      gramosCafe: 27,
      precio: 7360,
      activo: true,
      variedad: { nombre: 'Colombia', descripcion: 'Acidez media, cuerpo equilibrado, notas cítricas y florales.' },
    });
  });

  it('CA-3: un producto de pastelería no muestra origen, tamaño ni gramos', async () => {
    const muffin = (await productos()).find((p) => Number(p.id) === ID.muffin);

    expect(muffin).toMatchObject({ tipo: 'PASTELERIA', variedad: null, tamanio: null, gramosCafe: null });
  });

  it('CA-4: un producto dado de baja no aparece en el menú', async () => {
    usarFilas(filasIniciales().map((f) => (f.id === ID.torta ? { ...f, activo: false } : f)));

    const lista = await productos();

    expect(lista).toHaveLength(19);
    expect(lista.some((p) => Number(p.id) === ID.torta)).toBe(false);
  });

  // Aserciones de listado migradas de tests/productos.test.ts (TP4, REST).
  it('TP4: el catálogo incluye café de los tres orígenes y pastelería', async () => {
    const nombres = (await productos()).map((p) => p.nombre);

    expect(nombres).toEqual(
      expect.arrayContaining([
        'Espresso Pocillo Colombia',
        'Filtrado Taza grande Etiopía',
        'Muffin de chocolate',
        'Porción de torta selva negra',
      ])
    );
  });

  it('TP4: los precios del parcial se respetan en todo el catálogo', async () => {
    const porNombre = Object.fromEntries((await productos()).map((p) => [p.nombre, p.precio]));

    expect(porNombre['Espresso Pocillo Brasil']).toBe(5020);
    expect(porNombre['Espresso Taza grande Etiopía']).toBe(11140);
    expect(porNombre['Filtrado Pocillo Brasil']).toBe(4040);
    expect(porNombre['Filtrado Taza grande Etiopía']).toBe(9200);
    expect(porNombre['Muffin de chocolate']).toBe(2500);
    expect(porNombre['Porción de torta selva negra']).toBe(4200);
  });
});
