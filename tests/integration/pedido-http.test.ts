import { beforeEach, describe, expect, it, vi } from "vitest";
import request from "supertest";

// `npm test` no necesita Docker ni PostgreSQL (AGENTS.md, regla 7): la base es un
// mock que responde con las filas del catálogo. El servicio de pedidos corre de
// verdad, así que el total sigue saliendo de `calcularPrecio` y no de un valor
// escrito a mano en el test.
vi.mock("../../src/db");

import * as db from "../../src/db";
import app from "../../src/app";

/** Filas de `productos` que usa este archivo (ids 5 y 19 del catálogo inicial). */
const PRODUCTOS: Record<number, object> = {
  5: { id: 5, nombre: "Espresso Mediano Colombia", tipo: "espresso", gramos: 27, precio_por_gramo: 180, precio_base: 2500 },
  19: { id: 19, nombre: "Muffin de chocolate", tipo: "pasteleria", gramos: null, precio_por_gramo: 0, precio_base: 2500 },
};
const ID_PEDIDO = 77;

function simularBase() {
  let pedido: Record<string, unknown> | null = null;
  vi.mocked(db.query).mockImplementation((async (texto: string, params: unknown[] = []) => {
    if (/FROM productos WHERE id/.test(texto)) {
      const fila = PRODUCTOS[Number(params[0])];
      return { rows: fila ? [fila] : [], rowCount: fila ? 1 : 0 };
    }
    if (/INSERT INTO pedidos/.test(texto)) {
      pedido = { id: ID_PEDIDO, mesa: params[0], cliente: params[1], estado: "abierto", total: params[2], usuario_id: null, creado_en: new Date("2026-01-01T12:00:00Z") };
      return { rows: [pedido], rowCount: 1 };
    }
    if (/SELECT \* FROM pedidos WHERE id/.test(texto)) {
      const hay = pedido && Number(params[0]) === ID_PEDIDO;
      return { rows: hay ? [pedido] : [], rowCount: hay ? 1 : 0 };
    }
    if (/FROM mesas/.test(texto)) {
      const ids = (params[0] as number[]) ?? [];
      return { rows: ids.map((id) => ({ id, numero: id })), rowCount: ids.length };
    }
    return { rows: [], rowCount: 0 };
  }) as unknown as typeof db.query);
}

beforeEach(() => {
  vi.clearAllMocks();
  simularBase();
});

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
