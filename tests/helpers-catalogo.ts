/**
 * Helpers de los tests del catálogo (spec 010). Sin base de datos: research R8.
 *
 *   filasIniciales()     las 20 filas de la carga inicial, con sus ids
 *   PRECIOS              los 20 precios de la tabla del parcial (data-model.md)
 *   consultaFalsa(filas) reemplazo de db.query que devuelve esas filas
 *
 * Uso en un test:
 *   vi.mock('../../src/db');
 *   vi.mocked(db.query).mockImplementation(consultaFalsa(filasIniciales()));
 */
import { CATALOGO } from '../src/catalogo';
import type { Producto } from '../src/tipos';

/** Las filas de `productos` tal como quedan después de `inicializar.ts`. */
export function filasIniciales(): Producto[] {
  return CATALOGO.map((datos, i) => ({ ...datos, id: i + 1, activo: true }));
}

/** Precio final de cada id según la tabla del parcial (SC-002). */
export const PRECIOS: Record<number, number> = {
  1: 5020, 2: 6280, 3: 7540,
  4: 5740, 5: 7360, 6: 8980,
  7: 6820, 8: 8980, 9: 11140,
  10: 4040, 11: 5300, 12: 6700,
  13: 4280, 14: 5900, 15: 7700,
  16: 4640, 17: 6800, 18: 9200,
  19: 2500, 20: 4200,
};

export const ID = {
  expresoMedianoColombia: 5,
  expresoPocilloBrasil: 1,
  filtradoPocilloEtiopia: 16,
  filtradoMedianoEtiopia: 17,
  filtradoGrandeEtiopia: 18,
  muffin: 19,
  torta: 20,
} as const;

/**
 * Falso `db.query`: con `WHERE id = $1` devuelve la fila de ese id; con
 * cualquier otro SELECT de productos, todas las filas. Copia las filas para
 * que un test no pueda modificar las de otro.
 */
export function consultaFalsa(filas: Producto[]) {
  return async (sql: string, params: unknown[] = []) => {
    const copia = filas.map((f) => ({ ...f }));
    const rows = /WHERE\s+id\s*=\s*\$1/i.test(sql)
      ? copia.filter((f) => f.id === Number(params[0]))
      : copia;
    return { rows, rowCount: rows.length, command: 'SELECT', oid: 0, fields: [] };
  };
}
