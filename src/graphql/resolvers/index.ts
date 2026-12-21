import type { Resolvers } from '../generated/tipos';
import * as pedidosService from '../../services/pedidos.service';
import { Mutation } from './Mutation';
import { Producto } from './Producto';
import { Query } from './Query';
import { Resena } from './Resena';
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
  Producto,
  Resena,
  Pedido,
  Mesa,
  ItemPedido,
};

