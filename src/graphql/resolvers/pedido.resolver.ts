import {
  lanzarPedidoNoEncontrado,
  validarNuevoPedidoInput,
} from "../pedido-errores";

export interface PedidoServiceContrato {
  crearPedido: (input: {
    mesaId?: number | null;
    items: Array<{ productoId: string; cantidad: number }>;
  }) => Promise<unknown>;
  obtenerPedidoPorId: (id: string) => Promise<unknown>;
}

export function crearResolversPedido(service: PedidoServiceContrato) {
  return {
    Query: {
      pedido: async (_parent: unknown, args: { id: string }) => {
        const pedido = await service.obtenerPedidoPorId(args.id);
        if (!pedido) {
          lanzarPedidoNoEncontrado(args.id);
        }
        return pedido;
      },
    },
    Mutation: {
      crearPedido: async (_parent: unknown, args: { input: unknown }) => {
        const inputValidado = validarNuevoPedidoInput(args.input);
        return service.crearPedido(inputValidado);
      },
    },
  };
}


