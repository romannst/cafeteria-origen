import type { Resolvers } from '../generated/tipos';
import { Mutation } from './Mutation';
import { Query } from './Query';
import { TipoProducto } from './TipoProducto';
import { Usuario } from './Usuario';
import { Pedido } from './Pedido';
import { Mesa } from './Mesa';
import { ItemPedido } from './ItemPedido';

export const resolvers: Resolvers = {
  Query,
  Mutation,
  TipoProducto,
  Usuario,
  Pedido,
  Mesa,
  ItemPedido,
};
