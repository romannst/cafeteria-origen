import * as db from '../db';
import type { Numerico, TipoProducto, Variedad } from '../tipos';

export interface Facturacion {
  facturado: Numerico;
  pedidos: Numerico;
}

export interface ProductoMasVendido {
  id: number;
  nombre: string;
  tipo: string;
  unidades: Numerico;
}

export interface VentaPorVariedad {
  variedad: string | null;
  nombre: string;
  unidades: Numerico;
  total: Numerico;
}

/**
 * Servicio de reportes.
 *
 * -----------------------------------------------------------------------------
 * FALLA — Inyección SQL (OWASP A03:2021)
 * -----------------------------------------------------------------------------
 * El reporte de ventas por origen concatena el origen recibido en la consulta.
 * Es el punto ideal para observar un UNION: el atacante puede elegir qué
 * columnas devuelve la consulta y terminar leyendo tablas que la app
 * nunca debería exponer (por ejemplo, la tabla de usuarios).
 *
 * Corrección: parametrizar la consulta y validar el origen contra una lista
 * blanca (Brasil / Colombia / Etiopía).
 * -----------------------------------------------------------------------------
 */

/** Facturación total: suma de los totales de todos los pedidos. */
export async function facturacion(): Promise<Facturacion> {
  const { rows } = await db.query<Facturacion>(
    'SELECT COALESCE(SUM(total), 0) AS facturado, COUNT(*) AS pedidos FROM pedidos'
  );
  return rows[0];
}

/** Cantidad vendida por producto, agrupada por tipo. */
export async function cantidadVendidaPorTipo(): Promise<Record<string, number>> {
  const { rows } = await db.query<{ tipo: string; unidades: Numerico }>(
    `SELECT pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.tipo
      ORDER BY unidades DESC`
  );
  const resultado: Record<string, number> = {};
  for (const fila of rows) {
    resultado[fila.tipo] = Number(fila.unidades);
  }
  return resultado;
}

/** Producto más vendido. */
export async function masVendido(): Promise<ProductoMasVendido | null> {
  const { rows } = await db.query<ProductoMasVendido>(
    `SELECT pr.id, pr.nombre, pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.id, pr.nombre, pr.tipo
      ORDER BY unidades DESC
      LIMIT 1`
  );
  return rows[0] || null;
}

const VARIEDADES_VALIDAS = new Set(['Brasil', 'Colombia', 'Etiopía']);

/** Ventas por origen (variedad). */
export async function ventasPorVariedad(variedad: string): Promise<VentaPorVariedad[]> {
  if (!VARIEDADES_VALIDAS.has(variedad)) {
    return [];
  }

  const sql = `
    SELECT pr.variedad, pr.nombre, SUM(pi.cantidad) AS unidades,
           SUM(pi.cantidad * pi.precio_unitario) AS total
      FROM pedido_items pi
      JOIN productos pr ON pr.id = pi.producto_id
     GROUP BY pr.variedad, pr.nombre
    HAVING pr.variedad = $1`;

  const { rows } = await db.query<VentaPorVariedad>(sql, [variedad]);
  return rows;
}

/** Ticket promedio por pedido. */
export async function ticketPromedio(): Promise<{ promedio: Numerico }> {
  const { rows } = await db.query<{ promedio: Numerico }>(
    'SELECT COALESCE(AVG(total), 0) AS promedio FROM pedidos'
  );
  return rows[0];
}

// -----------------------------------------------------------------------------
// 040-administracion: reporte por origen y resumen del panel.
// Esqueletos: la conducta se implementa en US3 y US4 con su test en rojo antes.
// -----------------------------------------------------------------------------

/** Rango de fechas `AAAA-MM-DD` (hora de Argentina); sin límite si falta. */
export interface RangoFechas {
  desde?: string;
  hasta?: string;
}

/** Una fila del detalle por producto de un origen. Montos en pesos enteros. */
export interface VentaProductoOrigen {
  nombre: string;
  unidades: number;
  total: number;
}

/** Ventas de un origen: siempre Brasil, Colombia y Etiopía, en ese orden. */
export interface ReporteOrigen {
  origen: Variedad;
  unidades: number;
  facturado: number;
  productos: VentaProductoOrigen[];
}

/** Indicadores del panel. Todos los números son enteros. */
export interface ResumenVentas {
  facturacion: number;
  pedidos: number;
  ticketPromedio: number;
  masVendido: { productoId: number; nombre: string; unidades: number } | null;
  unidadesPorTipo: { tipo: TipoProducto; unidades: number }[];
}

/** Ventas por origen dentro del rango (US3). */
export async function ventasPorOrigen(_rango: RangoFechas): Promise<ReporteOrigen[]> {
  throw new Error('No implementado');
}

/** Resumen del panel en una sola llamada (US4). */
export async function resumenVentas(): Promise<ResumenVentas> {
  throw new Error('No implementado');
}
