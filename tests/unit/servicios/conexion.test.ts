/**
 * 040 · `probarConexion` (research R6) con `spawn` simulado: nunca se ejecuta `ping` de verdad.
 * El proceso falso es un `EventEmitter` con `kill`; el tiempo límite se prueba con timers falsos.
 */
import type { ChildProcess } from 'node:child_process';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { HostPermitido } from '../../../src/services/conexion.service';
import { probarConexion, TIEMPO_LIMITE_MS } from '../../../src/services/conexion.service';

vi.mock('node:child_process', () => ({ spawn: vi.fn() }));

/** Lo único de `ChildProcess` que usa el servicio: los eventos y `kill`. */
class ProcesoFalso extends EventEmitter {
  kill = vi.fn<(senal?: NodeJS.Signals | number) => boolean>(() => true);
}

let proceso: ProcesoFalso;

beforeEach(() => {
  proceso = new ProcesoFalso();
  vi.mocked(spawn).mockReturnValue(proceso as unknown as ChildProcess);
});
afterEach(() => {
  vi.useRealTimers();
  vi.clearAllMocks();
});

describe('probarConexion', () => {
  it('CA-19: si ping termina con código 0, resuelve true', async () => {
    const resultado = probarConexion('localhost');
    proceso.emit('close', 0);

    await expect(resultado).resolves.toBe(true);
  });

  it.each<HostPermitido>(['127.0.0.1', 'localhost', 'db'])(
    'CA-22: para "%s" ejecuta siempre el mismo comando fijo, sin shell y sin leer la salida',
    async (host) => {
      const resultado = probarConexion(host);
      proceso.emit('close', 0);
      await resultado;

      expect(spawn).toHaveBeenCalledTimes(1);
      expect(spawn).toHaveBeenCalledWith('ping', ['-c', '1', host], { shell: false, stdio: 'ignore' });
    }
  );

  it('CA-20: si ping termina con código 1, resuelve false', async () => {
    const resultado = probarConexion('db');
    proceso.emit('close', 1);

    await expect(resultado).resolves.toBe(false);
    expect(spawn).toHaveBeenCalledTimes(1);
  });

  it('CA-20: si el proceso no se puede lanzar (ENOENT), resuelve false sin lanzar error', async () => {
    const resultado = probarConexion('db');
    // El proceso se lanza en el acto y el servicio escucha `error` (sin listener, emit lanzaría).
    expect(spawn).toHaveBeenCalledTimes(1);
    proceso.emit('error', Object.assign(new Error('spawn ping ENOENT'), { code: 'ENOENT' }));

    await expect(resultado).resolves.toBe(false);
  });

  it('CA-20: sin respuesta en el tiempo límite, resuelve false y mata el proceso', async () => {
    vi.useFakeTimers();
    let terminado = false;
    const resultado = probarConexion('127.0.0.1').then((valor) => {
      terminado = true;
      return valor;
    });

    await vi.advanceTimersByTimeAsync(TIEMPO_LIMITE_MS - 1);
    expect(terminado).toBe(false);

    await vi.advanceTimersByTimeAsync(1);
    await expect(resultado).resolves.toBe(false);
    expect(spawn).toHaveBeenCalledTimes(1);
    expect(proceso.kill).toHaveBeenCalledTimes(1);
  });

  it('CA-20: resuelve una sola vez: lo que pasa después del primer resultado no lo cambia', async () => {
    vi.useFakeTimers();
    const resultado = probarConexion('localhost');
    expect(spawn).toHaveBeenCalledTimes(1);
    proceso.emit('close', 0);
    proceso.emit('error', new Error('tarde'));
    proceso.emit('close', 1);
    await vi.advanceTimersByTimeAsync(TIEMPO_LIMITE_MS);

    await expect(resultado).resolves.toBe(true);
    // Terminó a tiempo: el tiempo límite no debe matar un proceso que ya cerró.
    expect(proceso.kill).not.toHaveBeenCalled();
  });

  it('CA-21: un host fuera de la lista (forzado con as) resuelve false sin llamar a spawn', async () => {
    const resultado = await probarConexion('db; cat /etc/passwd' as HostPermitido);

    expect(resultado).toBe(false);
    expect(spawn).not.toHaveBeenCalled();
  });
});
