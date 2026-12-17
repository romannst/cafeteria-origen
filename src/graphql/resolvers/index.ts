import type { Resolvers } from '../generated/tipos';
import { Mutation } from './Mutation';
import { Producto } from './Producto';
import { Query } from './Query';
import { Resena } from './Resena';
import { TipoProducto } from './TipoProducto';
import { Usuario } from './Usuario';

/** Un archivo por tipo. Cada integrante agrega los suyos acá. */
export const resolvers: Resolvers = {
  Query,
  Mutation,
  Usuario,
  TipoProducto,
  Producto,
  Resena,
};
