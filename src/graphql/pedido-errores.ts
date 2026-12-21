import { GraphQLError } from "graphql";
import {
  nuevoPedidoInputSchema,
  type NuevoPedidoInput,
} from "./validacion-pedido";

export function validarNuevoPedidoInput(input: unknown): NuevoPedidoInput {
  const resultado = nuevoPedidoInputSchema.safeParse(input);
  if (!resultado.success) {
    const primerMensaje =
      resultado.error.issues[0]?.message ?? "Datos del pedido inválidos";
    throw new GraphQLError(primerMensaje, {
      extensions: { code: "BAD_USER_INPUT" },
    });
  }
  return resultado.data;
}

export function lanzarPedidoNoEncontrado(id: string): never {
  throw new GraphQLError(`No se encontró el pedido ${id}`, {
    extensions: { code: "NOT_FOUND" },
  });
}

