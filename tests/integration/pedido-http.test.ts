import { describe, expect, it } from "vitest";
import request from "supertest";
import app from "../../src/app";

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

describe("Integración HTTP POST /graphql — Pedidos (T003)", () => {
  it("CA-1: crea pedido con mesa (mesaId: 4) y en estado PENDIENTE", async () => {
    const res = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({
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

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data.crearPedido.estado).toBe("PENDIENTE");
    expect(res.body.data.crearPedido.total).toBe(17220);
    expect(res.body.data.crearPedido.mesa?.numero).toBe(4);
  });

  it("CA-1: crea pedido sin mesa (retiro en barra)", async () => {
    const res = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({
        query: CREAR_PEDIDO_MUTATION,
        variables: {
          input: {
            mesaId: null,
            items: [{ productoId: "5", cantidad: 1 }],
          },
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data.crearPedido.estado).toBe("PENDIENTE");
    expect(res.body.data.crearPedido.mesa).toBeNull();
  });

  it("CA-2: rechaza cantidad inválida con BAD_USER_INPUT", async () => {
    const res = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({
        query: CREAR_PEDIDO_MUTATION,
        variables: {
          input: {
            mesaId: null,
            items: [{ productoId: "5", cantidad: 0 }],
          },
        },
      });

    expect(res.status).toBe(200);
    expect(res.body.errors?.[0]?.extensions?.code).toBe("BAD_USER_INPUT");
  });

  it("CA-3: consulta pedido(id) sin sesión y devuelve NOT_FOUND si no existe", async () => {
    const res = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({
        query: SEGUIMIENTO_PEDIDO_QUERY,
        variables: { id: "999999" },
      });

    expect(res.status).toBe(200);
    expect(res.body.errors?.[0]?.extensions?.code).toBe("NOT_FOUND");
  });

  it("Falla 32: rechaza payload JSON mayor a 1mb con 413", async () => {
    const payloadGigante = "x".repeat(1_200_000);

    const res = await request(app)
      .post("/graphql")
      .set("Content-Type", "application/json")
      .send({ query: payloadGigante });

    expect(res.status).toBe(413);
  });
});
