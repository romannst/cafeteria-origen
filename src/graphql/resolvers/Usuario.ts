import type { Rol as RolGraphQL, UsuarioResolvers } from '../generated/tipos';
import type { Rol } from '../../tipos';

/** La base guarda el rol en minúscula; el esquema lo expone como enum. */
const ROL_A_ENUM: Record<Rol, RolGraphQL> = {
  admin: 'ADMIN',
  barista: 'BARISTA',
  mozo: 'MOZO',
  cliente: 'CLIENTE',
};

/** Inverso de `ROL_A_ENUM`: el rol que llega del cliente, como se guarda en la base. */
export const ENUM_A_ROL: Record<RolGraphQL, Rol> = {
  ADMIN: 'admin',
  BARISTA: 'barista',
  MOZO: 'mozo',
  CLIENTE: 'cliente',
};

export const Usuario: UsuarioResolvers = {
  id: (usuario) => String(usuario.id),
  usuario: (usuario) => usuario.username,
  /** La columna admite NULL pero el esquema dice `String!`: sin nombre, texto vacío. */
  nombre: (usuario) => usuario.nombre ?? '',
  rol: (usuario) => ROL_A_ENUM[usuario.rol],
};
