/** 040 · armado de filas del servicio de reportes con `src/db` simulado (sin base de datos). */
import type { QueryResult, QueryResultRow } from 'pg';
import { afterEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../../src/db';
import { ventasPorOrigen } from '../../../src/services/reportes.service';

vi.mock('../../../src/db', () => ({ query: vi.fn(), pool: {} }));

/** Fila como la devuelve PostgreSQL: los agregados llegan como texto (`NUMERIC`/`BIGINT`). */
interface FilaOrigen {
  variedad: string;
  nombre: string;
  unidades: string;
  total: string;
}

function resultado(filas: FilaOrigen[]): QueryResult<QueryResultRow> {
  return { rows: filas, rowCount: filas.length, command: 'SELECT', oid: 0, fields: [] };
}

function simularFilas(filas: FilaOrigen[]) {
  vi.mocked(db.query).mockResolvedValue(resultado(filas));
}

/** Texto SQL y parámetros de la única llamada a `db.query`. */
function consultaHecha(): { sql: string; params: unknown[] } {
  expect(db.query).toHaveBeenCalledTimes(1);
  const [sql, params] = vi.mocked(db.query).mock.calls[0];
  return { sql, params: params ?? [] };
}

afterEach(() => {
  vi.clearAllMocks();
});

describe('ventasPorOrigen', () => {
  it('CA-9: siempre tres filas, en orden Brasil, Colombia, Etiopía, con unidades y facturado enteros', async () => {
    simularFilas([
      { variedad: 'Etiopía', nombre: 'Filtrado Mediano Etiopía', unidades: '2', total: '9600.00' },
      { variedad: 'Brasil', nombre: 'Espresso Pocillo Brasil', unidades: '3', total: '15060.00' },
      { variedad: 'Colombia', nombre: 'Espresso Pocillo Colombia', unidades: '1', total: '5860.00' },
    ]);

    const filas = await ventasPorOrigen({});

    expect(filas.map((f) => f.origen)).toEqual(['Brasil', 'Colombia', 'Etiopía']);
    expect(filas.map((f) => [f.unidades, f.facturado])).toEqual([
      [3, 15060],
      [1, 5860],
      [2, 9600],
    ]);
    for (const fila of filas) {
      expect(Number.isInteger(fila.unidades)).toBe(true);
      expect(Number.isInteger(fila.facturado)).toBe(true);
    }
  });

  it('CA-12: un origen sin ventas aparece igual, con 0 unidades, $0 y sin productos', async () => {
    simularFilas([{ variedad: 'Brasil', nombre: 'Espresso Pocillo Brasil', unidades: '1', total: '5020.00' }]);

    const filas = await ventasPorOrigen({});

    expect(filas).toHaveLength(3);
    expect(filas[1]).toEqual({ origen: 'Colombia', unidades: 0, facturado: 0, productos: [] });
    expect(filas[2]).toEqual({ origen: 'Etiopía', unidades: 0, facturado: 0, productos: [] });
  });

  it('CA-12: sin ninguna venta, los tres orígenes en 0 y sin productos', async () => {
    simularFilas([]);

    const filas = await ventasPorOrigen({});

    expect(filas).toEqual([
      { origen: 'Brasil', unidades: 0, facturado: 0, productos: [] },
      { origen: 'Colombia', unidades: 0, facturado: 0, productos: [] },
      { origen: 'Etiopía', unidades: 0, facturado: 0, productos: [] },
    ]);
  });

  it('CA-15: la consulta suma cantidad × precio_unitario (precio de la venta) y redondea NUMERIC a pesos', async () => {
    simularFilas([{ variedad: 'Brasil', nombre: 'Espresso Pocillo Brasil', unidades: '2', total: '10040.40' }]);

    const [brasil] = await ventasPorOrigen({});

    const { sql } = consultaHecha();
    expect(sql).toMatch(/SUM\(\s*pi\.cantidad\s*\*\s*pi\.precio_unitario\s*\)/);
    expect(sql).not.toMatch(/precio_base|precio_por_gramo/);
    expect(brasil.productos).toEqual([{ nombre: 'Espresso Pocillo Brasil', unidades: 2, total: 10040 }]);
    expect(brasil.facturado).toBe(10040);
  });

  it('CA-31: productos ordenados por unidades desc y por nombre si empatan; la suma coincide con el origen', async () => {
    simularFilas([
      { variedad: 'Colombia', nombre: 'Filtrado Mediano Colombia', unidades: '2', total: '7200.00' },
      { variedad: 'Colombia', nombre: 'Espresso Pocillo Colombia', unidades: '5', total: '29300.00' },
      { variedad: 'Colombia', nombre: 'Espresso Doble Colombia', unidades: '2', total: '11720.60' },
      { variedad: 'Brasil', nombre: 'Espresso Pocillo Brasil', unidades: '1', total: '5020.00' },
    ]);

    const filas = await ventasPorOrigen({});
    const colombia = filas[1];

    expect(colombia.productos).toEqual([
      { nombre: 'Espresso Pocillo Colombia', unidades: 5, total: 29300 },
      { nombre: 'Espresso Doble Colombia', unidades: 2, total: 11721 },
      { nombre: 'Filtrado Mediano Colombia', unidades: 2, total: 7200 },
    ]);
    for (const fila of filas) {
      expect(fila.unidades).toBe(fila.productos.reduce((s, p) => s + p.unidades, 0));
      expect(fila.facturado).toBe(fila.productos.reduce((s, p) => s + p.total, 0));
    }
  });

  it('desde y hasta viajan como parámetros $n, nunca en el texto SQL', async () => {
    simularFilas([]);

    await ventasPorOrigen({ desde: '2026-12-05', hasta: '2026-12-10' });

    const { sql, params } = consultaHecha();
    expect(sql).not.toContain('2026-12-05');
    expect(sql).not.toContain('2026-12-10');
    expect(sql).toMatch(/\$1/);
    expect(sql).toMatch(/\$2/);
    expect(params).toContain('2026-12-05');
    expect(params).toContain('2026-12-10');
  });

  it('sin fechas, los límites viajan como null y el texto SQL es el mismo que con fechas', async () => {
    simularFilas([]);
    await ventasPorOrigen({ desde: '2026-12-05', hasta: '2026-12-10' });
    const conFechas = consultaHecha();
    vi.mocked(db.query).mockClear();

    await ventasPorOrigen({});
    const sinFechas = consultaHecha();

    expect(sinFechas.sql).toBe(conFechas.sql);
    expect(sinFechas.params.slice(0, 2)).toEqual([null, null]);
  });

  it('la zona America/Argentina/Buenos_Aires es una constante del texto SQL, no un parámetro', async () => {
    simularFilas([]);

    await ventasPorOrigen({ desde: '2026-12-05' });

    const { sql, params } = consultaHecha();
    expect(sql).toContain("'America/Argentina/Buenos_Aires'");
    expect(params).not.toContain('America/Argentina/Buenos_Aires');
  });
});
