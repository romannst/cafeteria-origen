import { GraphQLError } from 'graphql';

export const LIMITE_PEDIDOS_DEFAULT = 20;
export const LIMITE_PEDIDOS_MAX = 50;

const TRANSICIONES: Record<string, string[]> = {
  PENDIENTE: ['EN_PREPARACION', 'CANCELADO'],
  EN_PREPARACION: ['LISTO'],
  LISTO: ['ENTREGADO'],
  ENTREGADO: [],
  CANCELADO: [],
};

export function normalizarPaginacion(input: { limite?: number | null; pagina?: number | null }) {
  const limitePedido = input.limite ?? LIMITE_PEDIDOS_DEFAULT;
  const paginaPedida = input.pagina ?? 1;

  const limite = Number.isFinite(limitePedido) && limitePedido >= 1
    ? Math.min(Math.trunc(limitePedido), LIMITE_PEDIDOS_MAX)
    : LIMITE_PEDIDOS_DEFAULT;

  const pagina = Number.isFinite(paginaPedida)
    ? Math.max(Math.trunc(paginaPedida), 1)
    : 1;

  return { limite, pagina };
}

export function validarTransicionEstado(actual: string, siguiente: string): boolean {
  const permitidos = TRANSICIONES[actual];
  if (!permitidos) return false;
  return permitidos.includes(siguiente);
}

export function asegurarTransicionEstado(actual: string, siguiente: string): void {
  if (!validarTransicionEstado(actual, siguiente)) {
    const msg =
      siguiente === 'CANCELADO'
        ? 'Solo se puede cancelar un pedido pendiente.'
        : `Transición de estado inválida: ${actual} -> ${siguiente}.`;
    throw new GraphQLError(msg, { extensions: { code: 'BAD_USER_INPUT' } });
  }
}
