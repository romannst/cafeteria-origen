import * as catalogo from '../../services/catalogo.service';
import * as comentarios from '../../services/comentarios.service';
import { idValido } from '../../validacion';
import type { QueryResolvers } from '../generated/tipos';
import { validarFiltroProductos } from '../validacion-catalogo';

export const Query: QueryResolvers = {
  // --- Persona 1: sesión ---------------------------------------------------
  /** El usuario de la sesión actual o null (nunca error: un visitante es válido). */
  yo: (_padre, _args, ctx) => ctx.usuario,

  // --- Catálogo (spec 010) -------------------------------------------------
  /** Menú público: sólo productos activos, con el precio de calcularPrecio(). */
  productos: (_padre, { filtro }) => catalogo.listar(validarFiltroProductos(filtro ?? {})),
  /**
   * Un producto, activo o no (el carrito y los pedidos viejos lo nombran).
   * Inexistente o id inválido → null, sin error y sin consultar la base.
   */
  producto: (_padre, { id }) => (idValido(id) ? catalogo.obtener(Number(id)) : null),

  // --- Reseñas (spec 011) --------------------------------------------------
  /** Públicas, de la más nueva a la más vieja. */
  resenas: () => comentarios.listar(),
};
