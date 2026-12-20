/**
 * DataLoaders por petición.
 *
 * Contrato: `crearLoaders()` se llama UNA vez por petición HTTP (desde
 * `crearContexto`), así el caché de un loader nunca se comparte entre
 * usuarios.
 */
import * as db from '../db';

export interface MesaRow {
  id: number;
  numero: number;
}

export interface PedidoRow {
  id: number;
  mesa?: string | null;
  mesa_id?: number | null;
  estado: string;
  total: number;
  creado_en: string;
}

export interface ItemRow {
  id: number;
  pedido_id: number;
  producto_id: number;
  cantidad: number;
  precio_unitario: number;
  producto_nombre?: string;
}

function agruparPor<T, K extends string | number>(items: T[], key: (item: T) => K): Map<K, T[]> {
  const map = new Map<K, T[]>();
  for (const item of items) {
    const k = key(item);
    const arr = map.get(k) ?? [];
    arr.push(item);
    map.set(k, arr);
  }
  return map;
}

export interface Loaders {
  mesaPorId: { load: (id: number) => Promise<MesaRow | null>; loadMany: (ids: number[]) => Promise<(MesaRow | null)[]> };
  itemsPorPedidoId: { load: (id: number) => Promise<ItemRow[]>; loadMany: (ids: number[]) => Promise<ItemRow[][]> };
  pedidosPorMesaId: { load: (id: number) => Promise<PedidoRow[]>; loadMany: (ids: number[]) => Promise<PedidoRow[][]> };
}

function crearLoaderBatch<K, V>(batchFn: (keys: readonly K[]) => Promise<(V | Error)[]>) {
  // Loader mínimo sin dependencia externa: batch por tick.
  let cola: { key: K; resolve: (v: V) => void; reject: (e: unknown) => void }[] = [];
  let programado = false;

  async function flush() {
    const lote = cola;
    cola = [];
    programado = false;
    try {
      const valores = await batchFn(lote.map((x) => x.key));
      lote.forEach((entry, i) => {
        const v = valores[i];
        if (v instanceof Error) entry.reject(v);
        else entry.resolve(v);
      });
    } catch (e) {
      lote.forEach((entry) => entry.reject(e));
    }
  }

  return {
    load(key: K): Promise<V> {
      return new Promise<V>((resolve, reject) => {
        cola.push({ key, resolve, reject });
        if (!programado) {
          programado = true;
          queueMicrotask(flush);
        }
      });
    },
    loadMany(keys: K[]): Promise<V[]> {
      return Promise.all(keys.map((k) => this.load(k)));
    },
  };
}

export function crearLoaders(): Loaders {
  const mesaPorId = crearLoaderBatch<number, MesaRow | null>(async (ids) => {
    const unicos = [...new Set(ids)];
    const { rows } = await db.query<MesaRow>(
      'SELECT id, numero FROM mesas WHERE id = ANY($1::int[])',
      [unicos]
    );
    const porId = new Map(rows.map((r) => [Number(r.id), r]));
    return ids.map((id) => porId.get(Number(id)) ?? null);
  });

  const itemsPorPedidoId = crearLoaderBatch<number, ItemRow[]>(async (ids) => {
    const unicos = [...new Set(ids)];
    const { rows } = await db.query<ItemRow>(
      `SELECT pi.*, pr.nombre AS producto_nombre
         FROM pedido_items pi
         JOIN productos pr ON pr.id = pi.producto_id
        WHERE pi.pedido_id = ANY($1::int[])`,
      [unicos]
    );
    const agrupados = agruparPor(rows, (r) => Number(r.pedido_id));
    return ids.map((id) => agrupados.get(Number(id)) ?? []);
  });

  const pedidosPorMesaId = crearLoaderBatch<number, PedidoRow[]>(async (ids) => {
    const unicos = [...new Set(ids)];
    try {
      const { rows } = await db.query<PedidoRow>(
        `SELECT * FROM pedidos WHERE mesa_id = ANY($1::int[]) ORDER BY id DESC`,
        [unicos]
      );
      const agrupados = agruparPor(rows, (r) => Number((r as any).mesa_id));
      return ids.map((id) => agrupados.get(Number(id)) ?? []);
    } catch {
      const { rows } = await db.query<PedidoRow>(
        `SELECT * FROM pedidos WHERE mesa = ANY($1::text[]) ORDER BY id DESC`,
        [unicos.map(String)]
      );
      const agrupados = agruparPor(rows, (r) => Number((r as any).mesa));
      return ids.map((id) => agrupados.get(Number(id)) ?? []);
    }
  });

  return { mesaPorId, itemsPorPedidoId, pedidosPorMesaId };
}
