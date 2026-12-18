import { describe, it, expect, vi, beforeEach } from "vitest";
import { ApolloServer } from "@apollo/server";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";

const typeDefs = readFileSync(
  resolve(process.cwd(), "src/graphql/schema.graphql"),
  "utf8"
);

const CREAR_PEDIDO_MUTATION = `
  mutation CrearPedido($input: NuevoPedidoInput!) {
    crearPedido(input: $input) {
      id
      estado
      total
      mesa {
        numero
      }
    }
  }
`;

const PEDIDO_QUERY = `
  query SeguimientoPedido($id: ID!) {
    pedido(id: $id) {
      id
      estado
      total
      items {
        cantidad
        subtotal
        producto {
          nombre
        }
      }
    }
  }
`;

describe("Resolvers de pedidos (F4, F5)", () => {
  const pedidosServiceMock = {
    crearPedido: vi.fn(),
    obtenerPedidoPorId: vi.fn(),
    resetearDatosTest: vi.fn(),
    sembrarDatosTest: vi.fn(),
  };

  beforeEach(() => {
    vi.clearAllMocks();
  });

  function crearServer(nodeEnv = "test") {
    process.env.NODE_ENV = nodeEnv;
    return new ApolloServer({
      typeDefs,
      resolvers: {
        Query: {
          pedido: async (_parent: unknown, args: { id: string }) =>
            pedidosServiceMock.obtenerPedidoPorId(args.id),
        },
        Mutation: {
          crearPedido: async (
            _parent: unknown,
            args: { input: { mesaId?: number | null; items: Array<{ productoId: string; cantidad: number }> } }
          ) => pedidosServiceMock.crearPedido(args.input),
        },
      },
    });
  }

  it("CA-1: crea pedido en PENDIENTE con total $17.220 y mesa opcional", async () => {
    pedidosServiceMock.crearPedido.mockResolvedValue({
      id: "31",
      estado: "PENDIENTE",
      total: 17220,
      mesa: { numero: 4 },
    });

    const server = crearServer("test");
    const res = await server.executeOperation({
      query: CREAR_PEDIDO_MUTATION,
      variables: {
        input: {
          mesaId: 4,
          items: [
            { productoId: "5", cantidad: 2 },
            { productoId: "19", cantidad: 1 },
          ],
        },
      },
    });

    expect(res.body.kind).toBe("single");
    if (res.body.kind === "single") {
      expect(res.body.singleResult.errors).toBeUndefined();
      expect(res.body.singleResult.data).toEqual({
        crearPedido: {
          id: "31",
          estado: "PENDIENTE",
          total: 17220,
          mesa: { numero: 4 },
        },
      });
    }
  });

  it("CA-2: rechaza cantidad inválida con BAD_USER_INPUT", async () => {
    const server = crearServer("test");
    const res = await server.executeOperation({
      query: CREAR_PEDIDO_MUTATION,
      variables: {
        input: {
          mesaId: null,
          items: [{ productoId: "5", cantidad: 0 }],
        },
      },
    });

    expect(res.body.kind).toBe("single");
    if (res.body.kind === "single") {
      expect(res.body.singleResult.errors?.[0]?.extensions?.code).toBe(
        "BAD_USER_INPUT"
      );
    }
  });

  it("CA-3: consulta pedido(id) sin sesión y devuelve NOT_FOUND si no existe", async () => {
    pedidosServiceMock.obtenerPedidoPorId.mockResolvedValue(null);

    const server = crearServer("test");
    const res = await server.executeOperation({
      query: PEDIDO_QUERY,
      variables: { id: "9999" },
    });

    expect(res.body.kind).toBe("single");
    if (res.body.kind === "single") {
      expect(res.body.singleResult.errors?.[0]?.extensions?.code).toBe(
        "NOT_FOUND"
      );
    }
  });
});
