import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import type { DatosProducto, Producto, ProductoConPrecio } from '../tipos';

/**
 * Filtros del menú (spec 010). Llegan ya validados: por GraphQL los valida
 * `validacion-catalogo.ts`. Todos son opcionales y se cumplen todos a la vez.
 */
export interface FiltrosCatalogo {
  /** Valor interno del tipo: 'espresso', 'filtrado' o 'pasteleria'. */
  tipo?: string | null;
  /** Nombre de la variedad: Brasil, Colombia o Etiopía. */
  origen?: string | null;
  /** Se busca en nombre y descripción, sin mayúsculas ni acentos. */
  texto?: string | null;
  /** Inclusivo; se compara contra el precio final. */
  precioMax?: number | null;
}

/** Datos que manda el panel de administración al crear o editar. */
export type DatosProductoEntrada = Partial<DatosProducto> & { activo?: boolean };

/** Un producto ya validado (spec 012, `validacion-producto.ts`). */
export type DatosProductoValidos = DatosProducto & { activo?: boolean };

/** Id tal como llega en la URL (texto) o ya convertido. */
type Id = number | string;

/**
 * Servicio de catálogo.
 *
 * Inyección SQL (fallas 1 a 4 del TP4): ningún filtro del menú llega al SQL.
 * `listar` lee la tabla completa (unas decenas de filas) y filtra en memoria
 * con `filtrarCatalogo`, después de `calcularPrecio()` (spec 010, research R1).
 * Las demás consultas van parametrizadas con $1, $2, ...
 */

/** Minúsculas y sin acentos: "Etiopía" → "etiopia". */
export function normalizarTexto(texto: string): string {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase();
}

/** Aplica los filtros del menú sobre productos con precio. Sólo deja los activos. */
export function filtrarCatalogo(productos: ProductoConPrecio[], filtros: FiltrosCatalogo): ProductoConPrecio[] {
  const texto = filtros.texto ? normalizarTexto(filtros.texto.trim()) : '';
  const origen = filtros.origen ? filtros.origen.trim() : '';
  const { tipo, precioMax } = filtros;

  return productos.filter(
    (p) =>
      p.activo &&
      (!tipo || p.tipo === tipo) &&
      (!origen || p.variedad === origen) &&
      (!texto || normalizarTexto(`${p.nombre} ${p.descripcion ?? ''}`).includes(texto)) &&
      (precioMax == null || p.precio <= precioMax)
  );
}

/** Lista los productos activos que cumplen los filtros del menú. */
export async function listar(filtros: FiltrosCatalogo = {}): Promise<ProductoConPrecio[]> {
  const { rows } = await db.query<Producto>(
    'SELECT * FROM productos ORDER BY tipo, variedad NULLS FIRST, id'
  );
  const conPrecio = rows.map((p) => ({ ...p, precio: calcularPrecio(p) }));
  return filtrarCatalogo(conPrecio, filtros);
}

/** Obtiene un producto por id. */
export async function obtener(id: Id): Promise<ProductoConPrecio | null> {
  const idNumerico = Number(id);
  if (!Number.isInteger(idNumerico) || idNumerico <= 0) {
    return null;
  }

  const { rows } = await db.query<Producto>(
    'SELECT * FROM productos WHERE id = $1',
    [idNumerico]
  );
  if (!rows[0]) return null;
  return { ...rows[0], precio: calcularPrecio(rows[0]) };
}

/** Fila → producto con el precio de `calcularPrecio()` (spec 012, research R6). */
function conPrecio(fila: Producto): ProductoConPrecio {
  return { ...fila, precio: calcularPrecio(fila) };
}

/**
 * Crea un producto. Por GraphQL llega validado; el panel REST todavía lo usa
 * con su propio cuerpo hasta que se migre (research R7). Un nombre repetido
 * falla con 23505.
 */
export async function crear(datos: DatosProductoValidos | DatosProductoEntrada): Promise<ProductoConPrecio> {
  const { rows } = await db.query<Producto>(
    `INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, descripcion)
     VALUES ($1, $2, $3, $4, $5, $6, $7, $8)
     RETURNING *`,
    [
      datos.nombre,
      datos.tipo,
      datos.variedad || null,
      datos.tamano || null,
      datos.gramos ?? null,
      datos.precio_base ?? 0,
      datos.precio_por_gramo ?? 0,
      datos.descripcion || '',
    ]
  );
  return conPrecio(rows[0]);
}

/** Actualiza un producto. */
export async function actualizar(id: Id, datos: DatosProductoEntrada): Promise<Producto | null> {
  const { rows } = await db.query<Producto>(
    `UPDATE productos
        SET nombre = $1, tipo = $2, variedad = $3, tamano = $4, gramos = $5,
            precio_base = $6, precio_por_gramo = $7, descripcion = $8, activo = $9
      WHERE id = $10
      RETURNING *`,
    [
      datos.nombre,
      datos.tipo,
      datos.variedad || null,
      datos.tamano || null,
      datos.gramos ?? null,
      datos.precio_base ?? 0,
      datos.precio_por_gramo ?? 0,
      datos.descripcion || '',
      datos.activo !== false,
      id,
    ]
  );
  return rows[0] || null;
}

/** Elimina (desactiva) un producto. */
export async function eliminar(id: Id): Promise<Producto | null> {
  const { rows } = await db.query<Producto>(
    'UPDATE productos SET activo = false WHERE id = $1 RETURNING *',
    [id]
  );
  return rows[0] || null;
}

/** Lista las variedades disponibles en el catálogo. */
export async function variedades(): Promise<string[]> {
  const { rows } = await db.query<{ variedad: string }>(
    "SELECT DISTINCT variedad FROM productos WHERE variedad IS NOT NULL ORDER BY variedad"
  );
  return rows.map((r) => r.variedad);
}
