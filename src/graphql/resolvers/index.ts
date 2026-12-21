import { Resena } from './Resena';
import { TipoProducto } from './TipoProducto';
import { Usuario } from './Usuario';
import { crearResolversPedido } from './pedido.resolver';
import { Pedido } from './Pedido';
import { Mesa } from './Mesa';
import { ItemPedido } from './ItemPedido';

const pedidoResolvers = crearResolversPedido({
  crearPedido: (input) =>
    pedidosService.crear({
      mesa: input.mesaId != null ? String(input.mesaId) : '',
      cliente: '',
      items: input.items.map((item) => ({
        productoId: Number(item.productoId),
        cantidad: item.cantidad,
      })),
    }),
  obtenerPedidoPorId: (id) => pedidosService.obtenerConItems(Number(id)),
});

/** Un archivo por tipo. Cada integrante agrega los suyos acá. */
export const resolvers: Resolvers = {
  Query: {
    ...Query,
    ...(pedidoResolvers.Query as unknown as Partial<Resolvers['Query']>),
  },
  Mutation: {
    ...Mutation,
    ...(pedidoResolvers.Mutation as unknown as Partial<Resolvers['Mutation']>),
  },
  Usuario,
  Query,
  Mutation,
  TipoProducto,
  Usuario,
  Producto,
  Resena,
  Pedido,
  Mesa,
  ItemPedido,
};
