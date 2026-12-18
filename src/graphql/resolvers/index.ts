import type { Resolvers } from '../generated/tipos';
import * as pedidosService from '../../services/pedidos.service';
import { Mutation } from './Mutation';
import { Query } from './Query';
import { Usuario } from './Usuario';
import { crearResolversPedido } from './pedido.resolver';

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
};

