import { describe, expect, it, vi, beforeEach } from 'vitest';
import { GraphQLError } from 'graphql';

vi.mock('../../src/services/pedidos.service', () => ({
  listarParaBarra: vi.fn(),
  obtenerConItems: vi.fn(),
  cambiarEstado: vi.fn(),
  cambiarEstadoConReglas: vi.fn(),
}));

import * as pedidosService from '../../src/services/pedidos.service';
import { Query } from '../../src/graphql/resolvers/Query';
import { Mutation } from '../../src/graphql/resolvers/Mutation';

function ctx(usuario: { id: number; username: string; rol: 'admin' | 'barista' | 'mozo' | 'cliente'; nombre: string } | null) {
  return {
    usuario,
    ip: '127.0.0.1',
    loaders: {},
    sesion: { iniciar: vi.fn(), cerrar: vi.fn() },
  } as any;
}

const pedidoPendiente = { id: 1, estado: 'PENDIENTE', mesa_id: 4, total: 17220, creado_en: '2026-12-20T10:00:00Z' };

describe('Cola de barra (F6)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('CA-1: mozo/barista/admin pueden listar pedidos de la cola', async () => {
    (pedidosService.listarParaBarra as any).mockResolvedValue([pedidoPendiente]);

    const resBarista = await (Query as any).pedidos(null, { estado: 'PENDIENTE' }, ctx({ id: 2, username: 'barista', rol: 'barista', nombre: 'B' }));
    expect(resBarista).toHaveLength(1);

    const resMozo = await (Query as any).pedidos(null, { estado: 'PENDIENTE' }, ctx({ id: 3, username: 'mozo', rol: 'mozo', nombre: 'M' }));
    expect(resMozo).toHaveLength(1);

    const resAdmin = await (Query as any).pedidos(null, { estado: 'PENDIENTE' }, ctx({ id: 1, username: 'admin', rol: 'admin', nombre: 'A' }));
    expect(resAdmin).toHaveLength(1);
  });

  it('CA-1/CA-4: cliente o visitante no puede listar pedidos', async () => {
    await expect((Query as any).pedidos(null, {}, ctx({ id: 9, username: 'cli', rol: 'cliente', nombre: 'C' })))
      .rejects.toMatchObject({ extensions: { code: 'FORBIDDEN' } });

    await expect((Query as any).pedidos(null, {}, ctx(null)))
      .rejects.toMatchObject({ extensions: { code: 'UNAUTHENTICATED' } });
  });

  it('CA-2: barista avanza PENDIENTE -> EN_PREPARACION y EN_PREPARACION -> LISTO', async () => {
    (pedidosService.cambiarEstadoConReglas as any).mockResolvedValueOnce({ ...pedidoPendiente, estado: 'EN_PREPARACION' });
    const r1 = await (Mutation as any).cambiarEstadoPedido(null, { id: '1', estado: 'EN_PREPARACION' }, ctx({ id: 2, username: 'barista', rol: 'barista', nombre: 'B' }));
    expect(r1.estado).toBe('EN_PREPARACION');

    (pedidosService.cambiarEstadoConReglas as any).mockResolvedValueOnce({ ...pedidoPendiente, estado: 'LISTO' });
    const r2 = await (Mutation as any).cambiarEstadoPedido(null, { id: '1', estado: 'LISTO' }, ctx({ id: 2, username: 'barista', rol: 'barista', nombre: 'B' }));
    expect(r2.estado).toBe('LISTO');
  });

  it('CA-2: rechaza transición inválida (salto de estado)', async () => {
    (pedidosService.cambiarEstadoConReglas as any).mockImplementation(async () => {
      throw new GraphQLError('Transición de estado inválida.', { extensions: { code: 'BAD_USER_INPUT' } });
    });

    await expect((Mutation as any).cambiarEstadoPedido(null, { id: '1', estado: 'ENTREGADO' }, ctx({ id: 2, username: 'barista', rol: 'barista', nombre: 'B' })))
      .rejects.toMatchObject({ extensions: { code: 'BAD_USER_INPUT' } });
  });

  it('CA-3: solo se cancela desde PENDIENTE', async () => {
    (pedidosService.cambiarEstadoConReglas as any).mockImplementation(async (_id: string, estado: string) => {
      if (estado === 'CANCELADO') {
        throw new GraphQLError('Solo se puede cancelar un pedido pendiente.', { extensions: { code: 'BAD_USER_INPUT' } });
      }
      return { ...pedidoPendiente, estado };
    });

    await expect((Mutation as any).cambiarEstadoPedido(null, { id: '1', estado: 'CANCELADO' }, ctx({ id: 2, username: 'barista', rol: 'barista', nombre: 'B' })))
      .rejects.toMatchObject({ extensions: { code: 'BAD_USER_INPUT' } });
  });

  it('CA-2/CA-3: mozo no puede cambiar estado', async () => {
    await expect((Mutation as any).cambiarEstadoPedido(null, { id: '1', estado: 'EN_PREPARACION' }, ctx({ id: 3, username: 'mozo', rol: 'mozo', nombre: 'M' })))
      .rejects.toMatchObject({ extensions: { code: 'FORBIDDEN' } });
  });
});
