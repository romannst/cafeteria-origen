import * as db from '../db';
import { calcularPrecio } from '../catalogo';
import type { Pedido, PedidoConItems, PedidoItem, Producto } from '../tipos';
import { asegurarTransicionEstado } from '../graphql/validacion-cola';

/** Un renglÃ³n del pedido, tal como llega en el cuerpo de la peticiÃ³n. */
export interface ItemPedido {
  productoId: number;
  cantidad: number;
}

/** Pedido nuevo, tal como llega en el cuerpo de la peticiÃ³n. */
export interface NuevoPedido {
  mesa: string;
  cliente: string;
  items: ItemPedido[];
  /** Sale de la sesiÃ³n del servidor, nunca del cuerpo de la peticiÃ³n. */
  usuarioId?: number | null;
}

/** Id tal como llega en la URL (texto) o ya convertido. */
type Id = number | string;

/**
 * Servicio de pedidos.
 *
 * -----------------------------------------------------------------------------
 * LÃ­nea de base: validaciÃ³n insuficiente (OWASP A04:2021)
 * -----------------------------------------------------------------------------
 * Anteriormente no se validaba lo que llegaba en el cuerpo de la peticiÃ³n:
 *  - `cantidad` puede ser negativa (el total del pedido queda negativo),
 *    cero, un nÃºmero decimal o un texto.
 *  - No hay un mÃ¡ximo de items ni de cantidad (DoS / facturas absurdas).
 *  - `mesa` y `cliente` no se validan ni se acotan en longitud.
 *  - Si el productoId no existe, la excepciÃ³n sube y se filtra el stack.
 *
 * Las peticiones HTTP ahora se validan en pedidos.routes.ts antes de llamar a
 * este servicio. Coordinar cualquier cambio de consultas con el bloque SQLi.
 * -----------------------------------------------------------------------------
 */

/**
 * Crea un pedido a partir de una lista de items { productoId, cantidad }.
 * Total = suma de calcularPrecio(producto) x cantidad
 */
export async function crear({ mesa, cliente, items, usuarioId = null }: NuevoPedido): Promise<PedidoConItems | null> {
  // La ruta valida el cuerpo antes de llamar al servicio; los tipos de
  // TypeScript por sÃ­ solos no validan entradas HTTP.
  const filas: { productoId: number; cantidad: number; precioUnitario: number }[] = [];

  for (const item of items) {
    // Un producto inexistente se rechaza antes de insertar el pedido.
    const producto = await buscarProducto(item.productoId);
    if (!producto) {
      const error = new Error('Producto no encontrado.') as Error & { status: number };
      error.status = 400;
      throw error;
    }
    const precioUnitario = calcularPrecio(producto);
    filas.push({
      productoId: producto.id,
      cantidad: item.cantidad,
      precioUnitario,
    });
  }

  const total = filas.reduce(
    (acc, f) => acc + f.precioUnitario * f.cantidad,
    0
  );

  const { rows } = await db.query<Pedido>(
    `INSERT INTO pedidos (mesa, cliente, estado, total, usuario_id)
     VALUES ($1, $2, 'abierto', $3, $4)
     RETURNING *`,
    [mesa, cliente, total, usuarioId]
  );
  const pedido = rows[0];

  for (const fila of filas) {
    await db.query(
      `INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario)
       VALUES ($1, $2, $3, $4)`,
      [pedido.id, fila.productoId, fila.cantidad, fila.precioUnitario]
    );
  }

  return obtenerConItems(pedido.id);
}

/** Busca un producto por id (helper interno). */
async function buscarProducto(productoId: number): Promise<Producto> {
  const { rows } = await db.query<Producto>('SELECT * FROM productos WHERE id = $1', [productoId]);
  return rows[0];
}

/** Lista pedidos (con filtro opcional por mesa). */
export async function listar(mesa?: string): Promise<Pedido[]> {
  // La mesa viaja como parÃ¡metro ($1): nunca forma parte del texto SQL.
  const { rows } = await db.query<Pedido>(
    `SELECT * FROM pedidos
      WHERE ($1::text IS NULL OR mesa = $1)
      ORDER BY id DESC`,
    [mesa || null]
  );
  return rows;
}

/** Pedidos de un usuario, con filtro opcional por mesa (parametrizada). */
export async function listarDeUsuario(usuarioId: number, mesa?: string): Promise<Pedido[]> {
  const { rows } = await db.query<Pedido>(
    `SELECT * FROM pedidos
      WHERE usuario_id = $1 AND ($2::text IS NULL OR mesa = $2)
      ORDER BY id DESC`,
    [usuarioId, mesa || null]
  );
  return rows;
}

/** Devuelve un pedido con sus items. */
export async function obtenerConItems(id: Id): Promise<PedidoConItems | null> {
  const { rows: pedidos } = await db.query<Pedido>(
    'SELECT * FROM pedidos WHERE id = $1',
    [id]
  );
  const pedido = pedidos[0];
  if (!pedido) return null;

  const { rows: items } = await db.query<PedidoItem>(
    `SELECT pi.*, pr.nombre AS producto_nombre
       FROM pedido_items pi
       JOIN productos pr ON pr.id = pi.producto_id
      WHERE pi.pedido_id = $1`,
    [id]
  );

  return { ...pedido, items };
}

/** Cambia el estado de un pedido. */
export async function cambiarEstado(id: Id, estado: string): Promise<Pedido | null> {
  const { rows } = await db.query<Pedido>(
    'UPDATE pedidos SET estado = $1 WHERE id = $2 RETURNING *',
    [estado, id]
  );
  return rows[0] || null;
}


export interface FiltroBarra {
  mesaId?: number;
  estado?: string;
  limite?: number;
  pagina?: number;
}

/** Lista pedidos para la cola de barra (staff). Paginado con tope aplicado por el resolver. */

function normalizarEstadoDb(estado: string): string {
  const e = String(estado).toUpperCase();
  if (e === 'ABIERTO') return 'PENDIENTE';
  return e;
}

/** Lista pedidos para la cola de barra (staff). Paginado con tope aplicado por el resolver. */
export async function listarParaBarra(filtro: FiltroBarra = {}): Promise<Pedido[]> {
  const limite = filtro.limite ?? 20;
  const pagina = filtro.pagina ?? 1;
  const offset = (pagina - 1) * limite;
  const estado = filtro.estado ? String(filtro.estado).toUpperCase() : null;
  try {
    const { rows } = await db.query<Pedido>(
      `SELECT * FROM pedidos
        WHERE ($1::int IS NULL OR mesa = $1::text OR mesa_id = $1)
          AND ($2::text IS NULL OR UPPER(estado) = $2 OR ($2 = 'PENDIENTE' AND estado = 'abierto'))
        ORDER BY id DESC
        LIMIT $3 OFFSET $4`,
      [filtro.mesaId ?? null, estado, limite, offset]
    );
    return rows.map((p) => ({ ...p, estado: normalizarEstadoDb(p.estado) as any }));
  } catch {
    const { rows } = await db.query<Pedido>(
      `SELECT * FROM pedidos
        WHERE ($1::int IS NULL OR mesa = $1::text)
          AND ($2::text IS NULL OR UPPER(estado) = $2 OR ($2 = 'PENDIENTE' AND estado = 'abierto'))
        ORDER BY id DESC
        LIMIT $3 OFFSET $4`,
      [filtro.mesaId ?? null, estado, limite, offset]
    );
    return rows.map((p) => ({ ...p, estado: normalizarEstadoDb(p.estado) as any }));
  }
}

/** Cambia estado validando la máquina de estados de la barra. */
export async function cambiarEstadoConReglas(id: Id, estadoNuevo: string): Promise<Pedido> {
  const { rows } = await db.query<Pedido>('SELECT * FROM pedidos WHERE id = $1', [id]);
  const pedido = rows[0];
  if (!pedido) {
    const error = new Error('Pedido no encontrado.') as Error & { status: number };
    error.status = 404;
    throw error;
  }
  const actual = normalizarEstadoDb(String(pedido.estado));
  const siguiente = String(estadoNuevo).toUpperCase();
  asegurarTransicionEstado(actual, siguiente);
  const actualizado = await cambiarEstado(id, siguiente);
  if (!actualizado) {
    const error = new Error('Pedido no encontrado.') as Error & { status: number };
    error.status = 404;
    throw error;
  }
  return { ...actualizado, estado: normalizarEstadoDb(String(actualizado.estado)) as any };
}
