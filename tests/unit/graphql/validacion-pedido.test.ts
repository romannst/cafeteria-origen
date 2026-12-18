import { describe, it, expect } from "vitest";
import { nuevoPedidoInputSchema } from "../../../src/graphql/validacion-pedido";

describe("Validación Zod de NuevoPedidoInput (F4)", () => {
  it("CA-1: acepta mesaId null u omitido y cantidades entre 1 y 20", () => {
    expect(
      nuevoPedidoInputSchema.safeParse({
        mesaId: null,
        items: [{ productoId: "5", cantidad: 2 }],
      }).success
    ).toBe(true);

    expect(
      nuevoPedidoInputSchema.safeParse({
        items: [{ productoId: "19", cantidad: 1 }],
      }).success
    ).toBe(true);
  });

  it("CA-2: rechaza cantidad 0, decimal o mayor a 20", () => {
    expect(
      nuevoPedidoInputSchema.safeParse({
        items: [{ productoId: "5", cantidad: 0 }],
      }).success
    ).toBe(false);

    expect(
      nuevoPedidoInputSchema.safeParse({
        items: [{ productoId: "5", cantidad: 21 }],
      }).success
    ).toBe(false);

    expect(
      nuevoPedidoInputSchema.safeParse({
        items: [{ productoId: "5", cantidad: 1.5 }],
      }).success
    ).toBe(false);
  });

  it("CA-2: rechaza lista de ítems vacía o mayor a 20", () => {
    expect(
      nuevoPedidoInputSchema.safeParse({
        items: [],
      }).success
    ).toBe(false);

    const muchosItems = Array.from({ length: 21 }, (_, i) => ({
      productoId: String(i + 1),
      cantidad: 1,
    }));

    expect(
      nuevoPedidoInputSchema.safeParse({
        items: muchosItems,
      }).success
    ).toBe(false);
  });
});
