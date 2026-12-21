import * as db from '../../db';
import type { MesaResolvers } from '../generated/tipos';

export const Mesa: MesaResolvers = {
  id: (mesa: any) => String(mesa.id),
  numero: (mesa: any) => Number(mesa.numero ?? mesa.id),
  pedidos: async (mesa: any, args, ctx) => {
    const estado = args.estado ? String(args.estado).toUpperCase() : null;
    const id = Number(mesa.id ?? mesa.numero);
    if (!estado) {
      return (await ctx.loaders.pedidosPorMesaId.load(id)) as any;
    }
    // Con filtro por estado: consulta directa (caso menos frecuente).
    try {
      const { rows } = await db.query(
        `SELECT * FROM pedidos
          WHERE (mesa = $1 OR mesa_id = $2)
            AND ($3::text IS NULL OR UPPER(estado) = $3 OR ($3 = 'PENDIENTE' AND estado = 'abierto'))
          ORDER BY id DESC`,
        [String(mesa.numero ?? mesa.id), Number(mesa.id), estado]
      );
      return rows as any;
    } catch {
      const { rows } = await db.query(
        `SELECT * FROM pedidos
          WHERE mesa = $1
            AND ($2::text IS NULL OR UPPER(estado) = $2 OR ($2 = 'PENDIENTE' AND estado = 'abierto'))
          ORDER BY id DESC`,
        [String(mesa.numero ?? mesa.id), estado]
      );
      return rows as any;
    }
  },
};
