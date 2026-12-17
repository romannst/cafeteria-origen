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

/** Producto más vendido; con empate en unidades gana el de menor id (CA-18). */
export async function masVendido(): Promise<ProductoMasVendido | null> {
  const { rows } = await db.query<ProductoMasVendido>(
    `SELECT pr.id, pr.nombre, pr.tipo, SUM(pi.cantidad) AS unidades
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      GROUP BY pr.id, pr.nombre, pr.tipo
      ORDER BY unidades DESC, pr.id ASC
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

/** Más vendido del resumen. `productoId` es número; GraphQL lo serializa como `ID`. */
export interface ProductoMasVendidoResumen {
  productoId: number;
  nombre: string;
  unidades: number;
}

/** Indicadores del panel. Todos los números son enteros. */
export interface ResumenVentas {
  facturacion: number;
  pedidos: number;
  ticketPromedio: number;
  masVendido: ProductoMasVendidoResumen | null;
  unidadesPorTipo: { tipo: TipoProducto; unidades: number }[];
}

/** Orígenes del reporte, en el orden en que se muestran. */
const ORIGENES: readonly Variedad[] = ['Brasil', 'Colombia', 'Etiopía'];

/**
 * Unidades y facturado por producto de cada origen. Las fechas viajan como
 * parámetros ($1, $2; `null` = sin límite) y se interpretan como días de la
 * zona de la cafetería: "hasta" cuenta el día completo. Lo facturado usa el
 * precio al que se vendió (`precio_unitario`), no el actual.
 *
 * La zona de la cafetería (America/Argentina/Buenos_Aires) va escrita como
 * literal en el texto SQL: es fija, nunca un valor del cliente (research R1), y
 * así el SQL no tiene ninguna interpolación `${...}` (SQLI-01).
 */
const SQL_VENTAS_POR_ORIGEN = `
  SELECT pr.variedad, pr.nombre,
         SUM(pi.cantidad) AS unidades,
         SUM(pi.cantidad * pi.precio_unitario) AS total
    FROM pedido_items pi
    JOIN pedidos p ON p.id = pi.pedido_id
    JOIN productos pr ON pr.id = pi.producto_id
   WHERE pr.variedad = ANY($3::text[])
     AND ($1::date IS NULL
          OR p.creado_en >= ($1::date)::timestamp AT TIME ZONE 'America/Argentina/Buenos_Aires')
     AND ($2::date IS NULL
          OR p.creado_en < ($2::date + 1)::timestamp AT TIME ZONE 'America/Argentina/Buenos_Aires')
   GROUP BY pr.variedad, pr.id, pr.nombre`;

interface FilaVentaOrigen {
  variedad: Variedad;
  nombre: string;
  unidades: Numerico;
  total: Numerico;
}

/** Ventas por origen dentro del rango (US3): siempre los tres orígenes. */
export async function ventasPorOrigen(rango: RangoFechas): Promise<ReporteOrigen[]> {
  const { rows } = await db.query<FilaVentaOrigen>(SQL_VENTAS_POR_ORIGEN, [
    rango.desde ?? null,
    rango.hasta ?? null,
    ORIGENES,
  ]);

  return ORIGENES.map((origen) => {
    const productos: VentaProductoOrigen[] = rows
      .filter((fila) => fila.variedad === origen)
      .map((fila) => ({
        nombre: fila.nombre,
        unidades: Math.round(Number(fila.unidades)),
        total: Math.round(Number(fila.total)),
      }))
      .sort((a, b) => b.unidades - a.unidades || a.nombre.localeCompare(b.nombre, 'es'));

    // El total del origen es la suma del detalle: coinciden por construcción (CA-31).
    return {
      origen,
      unidades: productos.reduce((suma, p) => suma + p.unidades, 0),
      facturado: productos.reduce((suma, p) => suma + p.total, 0),
      productos,
    };
  });
}

/** Tipos del resumen, siempre los tres y en este orden (CA-17). */
const TIPOS: readonly TipoProducto[] = ['espresso', 'filtrado', 'pasteleria'];

/**
 * Resumen del panel en una sola llamada (US4, research R4): reusa las
 * consultas del TP4 y normaliza todo a enteros.
 */
export async function resumenVentas(): Promise<ResumenVentas> {
  const [fact, ticket, top, porTipo] = await Promise.all([
    facturacion(),
    ticketPromedio(),
    masVendido(),
    cantidadVendidaPorTipo(),
  ]);

  return {
    facturacion: Math.round(Number(fact.facturado)),
    pedidos: Math.round(Number(fact.pedidos)),
    ticketPromedio: Math.round(Number(ticket.promedio)),
    masVendido: top
      ? { productoId: Number(top.id), nombre: top.nombre, unidades: Math.round(Number(top.unidades)) }
      : null,
    unidadesPorTipo: TIPOS.map((tipo) => ({ tipo, unidades: Math.round(porTipo[tipo] ?? 0) })),
  };
}
