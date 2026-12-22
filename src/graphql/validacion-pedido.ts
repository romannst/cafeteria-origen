import { z } from "zod";

export const itemPedidoInputSchema = z.object({
  productoId: z.string().trim().min(1, "El producto es obligatorio"),
  cantidad: z
    .number()
    .int("La cantidad debe ser un número entero")
    .min(1, "La cantidad debe estar entre 1 y 20")
    .max(20, "La cantidad debe estar entre 1 y 20"),
});

export const nuevoPedidoInputSchema = z.object({
  mesaId: z.number().int().positive().nullable().optional(),
  items: z
    .array(itemPedidoInputSchema)
    .min(1, "El pedido debe tener al menos 1 ítem")
    .max(20, "El pedido no puede tener más de 20 ítems"),
});

export type ItemPedidoInput = z.infer<typeof itemPedidoInputSchema>;
export type NuevoPedidoInput = z.infer<typeof nuevoPedidoInputSchema>;

