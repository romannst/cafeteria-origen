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

describe('US2 · filtrar el menú', () => {
  const idsDe = (lista: ProductoGraphQL[]) => lista.map((p) => Number(p.id)).sort((a, b) => a - b);

  it('CA-5: por tipo expreso recibe los 9 expresos y ningún otro', async () => {
    const lista = await productos({ tipo: 'EXPRESO' });

    expect(lista).toHaveLength(9);
    expect(lista.every((p) => p.tipo === 'EXPRESO')).toBe(true);
  });

  it('CA-6: por tipo pastelería recibe 2 productos', async () => {
    expect(idsDe(await productos({ tipo: 'PASTELERIA' }))).toEqual([ID.muffin, ID.torta]);
  });

  it('CA-7: por origen Colombia recibe 6 productos, todos de Colombia', async () => {
    const lista = await productos({ origen: 'Colombia' });

    expect(lista).toHaveLength(6);
    expect(lista.every((p) => p.variedad?.nombre === 'Colombia')).toBe(true);
    expect(lista.filter((p) => p.tipo === 'EXPRESO')).toHaveLength(3);
  });

  it('CA-8: el texto "muffin" encuentra el muffin de chocolate', async () => {
    expect((await productos({ texto: 'muffin' })).map((p) => p.nombre)).toEqual(['Muffin de chocolate']);
  });

  it('CA-9: un texto que sólo está en la descripción ("avellana") encuentra esos productos', async () => {
    const lista = await productos({ texto: 'avellana' });

    expect(idsDe(lista)).toEqual([1, 2, 3, 10, 11, 12]);
    expect(lista.every((p) => p.descripcion.includes('avellana') && !p.nombre.includes('avellana'))).toBe(true);
  });

  it('CA-10: con precio máximo $3.000 recibe el muffin y no el expreso mediano de Colombia', async () => {
    const ids = idsDe(await productos({ precioMax: 3000 }));

    expect(ids).toContain(ID.muffin);
    expect(ids).not.toContain(ID.expresoMedianoColombia);
  });

  it('CA-11: el precio máximo es inclusivo ($7.360 incluye el expreso mediano de Colombia)', async () => {
    const lista = await productos({ precioMax: 7360 });

    expect(idsDe(lista)).toContain(ID.expresoMedianoColombia);
    expect(lista.every((p) => p.precio <= 7360)).toBe(true);
  });

  it('CA-12: filtrado + Etiopía + hasta $7.000 → sólo el pocillo ($4.640) y el mediano ($6.800)', async () => {
    const lista = await productos({ tipo: 'FILTRADO', origen: 'Etiopía', precioMax: 7000 });

    expect(idsDe(lista)).toEqual([ID.filtradoPocilloEtiopia, ID.filtradoMedianoEtiopia]);
    expect(lista.map((p) => p.precio).sort((a, b) => a - b)).toEqual([4640, 6800]);
  });

  it('CA-13: un texto que no coincide con nada devuelve una lista vacía, sin error', async () => {
    expect(await productos({ texto: 'submarino' })).toEqual([]);
  });

  it('CA-22: "etiopia" (sin tilde, en minúsculas) encuentra los 6 productos de Etiopía', async () => {
    const lista = await productos({ texto: 'etiopia' });

    expect(lista).toHaveLength(6);
    expect(lista.every((p) => p.variedad?.nombre === 'Etiopía')).toBe(true);
  });

  it('borde: "MUFFIN" encuentra el muffin', async () => {
    expect(idsDe(await productos({ texto: 'MUFFIN' }))).toEqual([ID.muffin]);
  });

  it('borde: precio máximo $0 devuelve una lista vacía, sin error', async () => {
    expect(await productos({ precioMax: 0 })).toEqual([]);
  });

  it('borde: un origen que no existe ("Perú") devuelve una lista vacía, sin error', async () => {
    expect(await productos({ origen: 'Perú' })).toEqual([]);
  });

  it('borde: un texto de sólo espacios y un origen vacío se comportan como si no estuvieran', async () => {
    expect(await productos({ texto: '   ', origen: '' })).toHaveLength(20);
  });
});

describe('US3 · consultar un producto puntual', () => {
  const PRODUCTO = 'query Producto($id: ID!) { producto(id: $id) { id tipo nombre precio activo } }';

  it('CA-14: el id 5 devuelve el expreso mediano de Colombia a $7.360', async () => {
    const resultado = await ejecutar(servidor, PRODUCTO, { id: '5' });

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data).toEqual({
      producto: { id: '5', tipo: 'EXPRESO', nombre: 'Espresso Mediano Colombia', precio: 7360, activo: true },
    });
  });

  it('CA-15: un id que no existe (99999) devuelve null, sin errors', async () => {
    const resultado = await ejecutar(servidor, PRODUCTO, { id: '99999' });

    expect(resultado).toEqual({ data: { producto: null } });
  });

  it.each(['abc', '1 OR 1=1', '0', '-3', '5.5'])(
    'CA-16: el id inválido %j devuelve null, sin errors, y la respuesta no lo repite',
    async (id) => {
      const resultado = await ejecutar(servidor, PRODUCTO, { id });

      expect(resultado).toEqual({ data: { producto: null } });
      expect(db.query).not.toHaveBeenCalled();
    }
  );

  it('CA-23: un producto dado de baja se devuelve, marcado como inactivo', async () => {
    usarFilas(filasIniciales().map((f) => (f.id === ID.torta ? { ...f, activo: false } : f)));

    const resultado = await ejecutar(servidor, PRODUCTO, { id: String(ID.torta) });

    expect(resultado.data).toEqual({
      producto: { id: '20', tipo: 'PASTELERIA', nombre: 'Porción de torta selva negra', precio: 4200, activo: false },
    });
  });

  // Migrado de tests/productos.test.ts (TP4): detalle y 404 → null.
  it('TP4: el id del pocillo de Brasil devuelve ese producto con tipo expreso', async () => {
    const resultado = await ejecutar(servidor, PRODUCTO, { id: String(ID.expresoPocilloBrasil) });

    expect(resultado.data).toMatchObject({ producto: { id: '1', tipo: 'EXPRESO' } });
  });
});
