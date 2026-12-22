import * as db from '../../db';
import type { PedidoResolvers } from '../generated/tipos';

export const Pedido: PedidoResolvers = {
  id: (pedido: any) => String(pedido.id),
  estado: (pedido: any) => {
    const raw = String(pedido.estado ?? '').toUpperCase();
    if (raw === 'ABIERTO') return 'PENDIENTE' as any;
    if (raw === 'CERRADO') return 'ENTREGADO' as any;
    return raw as any;
  },
  creadoEn: (pedido: any) => new Date(pedido.creado_en).toISOString(),
  total: (pedido: any) => Math.round(Number(pedido.total)),
  mesa: async (pedido: any, _args, ctx) => {
    // Soporta esquema migrado (mesa_id) y esquema REST viejo (mesa como texto/número)
    const mesaId = pedido.mesa_id ?? (pedido.mesa != null && /^\d+$/.test(String(pedido.mesa)) ? Number(pedido.mesa) : null);
    if (mesaId == null) return null;
    // Si hay loader y tabla mesas, usarlo; si no, resolver sintético.
    try {
      const mesa = await ctx.loaders.mesaPorId.load(Number(mesaId));
      if (mesa) return mesa as any;
    } catch {
      // tabla mesas puede no existir en el esquema viejo
    }
    return { id: Number(mesaId), numero: Number(mesaId) } as any;
  },
  items: async (pedido: any, _args, ctx) => {
    if (pedido.items) return pedido.items as any;
    const items = await ctx.loaders.itemsPorPedidoId.load(Number(pedido.id));
    return items as any;
  },
};
