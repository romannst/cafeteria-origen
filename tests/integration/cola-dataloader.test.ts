import { describe, expect, it, vi, beforeEach } from 'vitest';

const queryMock = vi.fn();

vi.mock('../../src/db', () => ({
  query: (...args: any[]) => queryMock(...args),
}));

import { crearLoaders } from '../../src/graphql/loaders';

describe('DataLoaders cola (F10)', () => {
  beforeEach(() => {
    queryMock.mockReset();
  });

  it('CA-5: agrupa items por pedido en una sola consulta (no N+1)', async () => {
    queryMock.mockResolvedValueOnce({
      rows: [
        { id: 1, pedido_id: 1, producto_id: 10, cantidad: 1, precio_unitario: 100, producto_nombre: 'A' },
        { id: 2, pedido_id: 2, producto_id: 11, cantidad: 2, precio_unitario: 200, producto_nombre: 'B' },
        { id: 3, pedido_id: 3, producto_id: 12, cantidad: 1, precio_unitario: 300, producto_nombre: 'C' },
      ],
    });

    const loaders = crearLoaders();
    const ids = Array.from({ length: 20 }, (_, i) => i + 1);

    // Simula 20 resoluciones de Pedido.items en la misma petición.
    await Promise.all(ids.map((id) => loaders.itemsPorPedidoId.load(id)));

    // 1 consulta batch para items, no 20.
    expect(queryMock).toHaveBeenCalledTimes(1);
    const [sql, params] = queryMock.mock.calls[0];
    expect(String(sql)).toContain('ANY($1::int[])');
    expect(params[0]).toHaveLength(20);
  });
});
