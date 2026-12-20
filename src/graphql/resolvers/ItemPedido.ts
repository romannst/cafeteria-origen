import type { ItemPedidoResolvers } from '../generated/tipos';

export const ItemPedido: ItemPedidoResolvers = {
  cantidad: (item: any) => Number(item.cantidad),
  subtotal: (item: any) => Math.round(Number(item.precio_unitario) * Number(item.cantidad)),
  producto: (item: any) => {
    // Si ya viene embebido, lo devolvemos; el resolver de Producto/Query puede completarlo.
    if (item.producto) return item.producto;
    return {
      id: item.producto_id,
      nombre: item.producto_nombre ?? 'Producto',
      tipo: item.producto_tipo ?? 'PASTELERIA',
      precio: Math.round(Number(item.precio_unitario)),
    } as any;
  },
};
