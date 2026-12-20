import * as reportes from '../../services/reportes.service';
import * as usuarios from '../../services/usuarios.service';
import * as pedidos from '../../services/pedidos.service';
import { exigirRol } from '../autorizacion';
import { errorGraphQL } from '../errores';
import type { QueryResolvers } from '../generated/tipos';
import { validarRango } from '../validacion-admin';
import { normalizarPaginacion } from '../validacion-cola';

export const Query: QueryResolvers = {
  // --- Persona 1: sesión ---------------------------------------------------
  /** El usuario de la sesión actual o null (nunca error: un visitante es válido). */
  yo: (_padre, _args, ctx) => ctx.usuario,

  // --- Persona 4: cola de barra -------------------------------------------
  pedido: async (_padre, { id }) => {
    const pedido = await pedidos.obtenerConItems(Number(id));
    if (!pedido) return null;
    return pedido as any;
  },

  pedidos: async (_padre, args, ctx) => {
    exigirRol(ctx, 'admin', 'barista', 'mozo');
    const { limite, pagina } = normalizarPaginacion({
      limite: args.limite ?? undefined,
      pagina: args.pagina ?? undefined,
    });
    return (await pedidos.listarParaBarra({
      mesaId: args.mesaId ?? undefined,
      estado: args.estado ?? undefined,
      limite,
      pagina,
    })) as any;
  },

  // --- 040: administración (solo ADMIN; el rol se controla antes que nada) --
  /** Todos los usuarios; `listar()` no selecciona la contraseña. */
  usuarios: (_padre, _args, ctx) => {
    exigirRol(ctx, 'admin');
    return usuarios.listar();
  },

  /** Ventas por origen con detalle por producto; fechas opcionales (AAAA-MM-DD). */
  reportePorOrigen: (_padre, args, ctx) => {
    exigirRol(ctx, 'admin');
    return reportes.ventasPorOrigen(validarRango(args));
  },

  /** Indicadores del panel; `masVendido` es null si todavía no hay ventas. */
  resumenVentas: (_padre, _args, ctx) => {
    exigirRol(ctx, 'admin');
    return reportes.resumenVentas();
  },
};
