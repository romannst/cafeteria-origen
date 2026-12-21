import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ApolloServer } from "@apollo/server";
import { GraphQLError } from "graphql";
import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { crearResolversPedido } from "../../src/graphql/resolvers/pedido.resolver";
import { exigirEntornoTest } from "../../src/graphql/entorno-test";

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

const SEGUIMIENTO_PEDIDO_QUERY = `
  query SeguimientoPedido($id: ID!) {
    pedido(id: $id) {
      id
      estado
      total
      mesa {
        numero
      }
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
  const originalNodeEnv = process.env.NODE_ENV;

  const pedidosServiceMock = {
    crearPedido: vi.fn(),
    obtenerPedidoPorId: vi.fn(),
    resetearDatosTest: vi.fn(),
    sembrarDatosTest: vi.fn(),
  };

  let server: ApolloServer | null = null;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.NODE_ENV = "test";
  });

  afterEach(async () => {
    if (server) {
      await server.stop();
      server = null;
    }
    process.env.NODE_ENV = originalNodeEnv;
  });

  async function ejecutarOperacion(
    query: string,
    variables?: Record<string, unknown>,
    nodeEnv = "test"
  ) {
    process.env.NODE_ENV = nodeEnv;
    server = new ApolloServer({
      typeDefs,
      resolvers: crearResolversPedido(pedidosServiceMock),
    });

    const response = await server.executeOperation({ query, variables });
    expect(response.body.kind).toBe("single");
    if (response.body.kind !== "single") {
      throw new Error("Se esperaba una respuesta GraphQL única");
    }
    return response.body.singleResult;
  }

  it("CA-1: crea pedido en PENDIENTE con total $17.220 y mesa asociada", async () => {
    pedidosServiceMock.crearPedido.mockResolvedValue({
      id: "31",
      estado: "PENDIENTE",
      total: 17220,
      mesa: { numero: 4 },
    });

    const result = await ejecutarOperacion(CREAR_PEDIDO_MUTATION, {
      input: {
        mesaId: 4,
        items: [
          { productoId: "5", cantidad: 2 },
          { productoId: "19", cantidad: 1 },
        ],
      },
    });

    expect(result.errors).toBeUndefined();
    expect(result.data).toEqual({
      crearPedido: {
        id: "31",
        estado: "PENDIENTE",
        total: 17220,
        mesa: { numero: 4 },
      },
    });
    expect(pedidosServiceMock.crearPedido).toHaveBeenCalledTimes(1);
  });

  it("CA-1: permite crear pedido sin mesa (retiro en barra)", async () => {
    pedidosServiceMock.crearPedido.mockResolvedValue({
      id: "32",
      estado: "PENDIENTE",
      total: 7360,
      mesa: null,
    });

    const result = await ejecutarOperacion(CREAR_PEDIDO_MUTATION, {
      input: {
        mesaId: null,
        items: [{ productoId: "5", cantidad: 1 }],
      },
    });

    expect(result.errors).toBeUndefined();
    expect(result.data).toEqual({
      crearPedido: {
        id: "32",
        estado: "PENDIENTE",
        total: 7360,
        mesa: null,
      },
    });
  });

  it("CA-2: rechaza cantidad inválida con BAD_USER_INPUT sin llamar al servicio", async () => {
    const result = await ejecutarOperacion(CREAR_PEDIDO_MUTATION, {
      input: {
        mesaId: null,
        items: [{ productoId: "5", cantidad: 0 }],
      },
    });

    expect(result.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
    expect(result.data?.crearPedido ?? null).toBeNull();
    expect(pedidosServiceMock.crearPedido).not.toHaveBeenCalled();
  });

  it("CA-3: consulta pedido(id) sin sesión y devuelve datos si existe", async () => {
    pedidosServiceMock.obtenerPedidoPorId.mockResolvedValue({
      id: "31",
      estado: "PENDIENTE",
      total: 17220,
      mesa: { numero: 4 },
      items: [
        {
          cantidad: 2,
          subtotal: 14720,
          producto: { nombre: "Expreso Colombia" },
        },
      ],
    });

    const result = await ejecutarOperacion(SEGUIMIENTO_PEDIDO_QUERY, {
      id: "31",
    });

    expect(result.errors).toBeUndefined();
    expect(result.data).toEqual({
      pedido: {
        id: "31",
        estado: "PENDIENTE",
        total: 17220,
        mesa: { numero: 4 },
        items: [
          {
            cantidad: 2,
            subtotal: 14720,
            producto: { nombre: "Expreso Colombia" },
          },
        ],
      },
    });
  });

  it("CA-3: devuelve NOT_FOUND si el pedido no existe", async () => {
    pedidosServiceMock.obtenerPedidoPorId.mockResolvedValue(null);

    const result = await ejecutarOperacion(SEGUIMIENTO_PEDIDO_QUERY, {
      id: "9999",
    });

    expect(result.errors?.[0]?.extensions?.code).toBe("NOT_FOUND");
    expect(result.data?.pedido).toBeNull();
  });

  it("CA-5: exige NODE_ENV=test y bloquea fuera de test con FORBIDDEN", () => {
    process.env.NODE_ENV = "test";
    expect(() => exigirEntornoTest()).not.toThrow();

    process.env.NODE_ENV = "production";
    let errorCapturado: unknown;
    try {
      exigirEntornoTest();
    } catch (error) {
      errorCapturado = error;
    }

    expect(errorCapturado).toBeInstanceOf(GraphQLError);
    expect((errorCapturado as GraphQLError).extensions?.code).toBe("FORBIDDEN");
  });
});
