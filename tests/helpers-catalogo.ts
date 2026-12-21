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

/** Fila de `pedido_items` (spec 012, CA-13). */
export interface ItemPedidoFalso {
  pedido_id: number;
  producto_id: number;
  cantidad: number;
  precio_unitario: number;
}

/**
 * Tabla `productos` en memoria con escritura, para el ABM (spec 012). Entiende
 * las sentencias del servicio: SELECT de todo o por id, INSERT, UPDATE de todas
 * las columnas y la baja lógica. Un nombre repetido sin distinguir mayúsculas
 * falla con el código 23505, como el índice `productos_nombre_unico`.
 * `sentencias` guarda el SQL recibido, para ver que nunca hay un DELETE.
 */
export function tablaProductos(iniciales: Producto[] = filasIniciales(), items: ItemPedidoFalso[] = []) {
  const filas = iniciales.map((f) => ({ ...f }));
  const sentencias: string[] = [];
  let siguiente = Math.max(0, ...filas.map((f) => f.id)) + 1;

  const resultado = (rows: Producto[]) => ({
    rows: rows.map((f) => ({ ...f })),
    rowCount: rows.length,
    command: '',
    oid: 0,
    fields: [],
  });

  function nombreRepetido(nombre: unknown, salvoId?: number): void {
    const buscado = String(nombre).toLowerCase();
    if (filas.some((f) => f.id !== salvoId && f.nombre.toLowerCase() === buscado)) {
      throw Object.assign(new Error('duplicate key value violates unique constraint'), { code: '23505' });
    }
  }

  async function consulta(sql: string, params: unknown[] = []) {
    const sentencia = sql.replace(/\s+/g, ' ').trim();
    sentencias.push(sentencia);
    if (/^SELECT \* FROM productos WHERE id = \$1/i.test(sentencia)) {
      return resultado(filas.filter((f) => f.id === Number(params[0])));
    }
    if (/^SELECT \* FROM productos/i.test(sentencia)) return resultado(filas);
    if (/^INSERT INTO productos/i.test(sentencia)) {
      const [nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion] = params;
      nombreRepetido(nombre);
      const fila = {
        id: siguiente++, nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion, activo: true,
      } as Producto;
      filas.push(fila);
      return resultado([fila]);
    }
    if (/^UPDATE productos SET activo = false WHERE id = \$1/i.test(sentencia)) {
      const fila = filas.find((f) => f.id === Number(params[0]));
      if (fila) fila.activo = false;
      return resultado(fila ? [fila] : []);
    }
    if (/^UPDATE productos SET nombre = \$1/i.test(sentencia)) {
      const [nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion, activo, id] = params;
      const fila = filas.find((f) => f.id === Number(id));
      if (!fila) return resultado([]);
      nombreRepetido(nombre, fila.id);
      Object.assign(fila, { nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion, activo });
      return resultado([fila]);
    }
    throw new Error(`SQL no previsto en el falso: ${sentencia}`);
  }

  return { filas, items, sentencias, consulta };
}
