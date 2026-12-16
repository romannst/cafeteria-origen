/**
 * Falla 26 · fuerza bruta de login con alias: una sola petición HTTP trae
 * muchos `login`. El límite de intentos tiene que contarse POR INTENTO.
 */
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MAX_INTENTOS_POR_CUENTA, MAX_INTENTOS_POR_IP, reiniciarLimitesDeLogin } from '../../src/graphql/rate-limit-login';
import * as usuarios from '../../src/services/usuarios.service';
import { LOGIN, codigoDe, crearAppDePrueba, usuarioDePrueba } from '../helpers-graphql';

vi.mock('../../src/services/usuarios.service');

const app = crearAppDePrueba();
const CLAVE = 'Clave_Correcta_2024!';

const gql = (query: string, variables?: Record<string, unknown>) => request(app).post('/graphql').send({ query, variables });
const intentos = (cantidad: number, usuario = 'admin') =>
  `mutation { ${Array.from({ length: cantidad }, (_, i) => `a${i}: login(usuario: "${usuario}", contrasena: "mala${i}") { id }`).join(' ')} }`;

beforeEach(() => {
  reiniciarLimitesDeLogin();
  vi.mocked(usuarios.autenticar).mockReset();
  vi.mocked(usuarios.autenticar).mockImplementation(async (usuario, contrasena) =>
    usuario === 'admin' && contrasena === CLAVE
      ? { ...usuarioDePrueba('admin', 1), password: '$2b$12$x', creado_en: new Date() }
      : null
  );
});
afterEach(() => vi.restoreAllMocks());

describe('Falla 26 · alias', () => {
  it('CA-1: 6 logins con alias en una petición se rechazan sin probar ninguna contraseña', async () => {
    const res = await gql(intentos(6));
    expect(res.status).toBe(400);
    expect(codigoDe(res.body)).toBe('TOO_MANY_REQUESTS');
    expect(usuarios.autenticar).not.toHaveBeenCalled();
  });

  it('CA-1: 100 logins con alias tampoco prueban ninguna contraseña', async () => {
    await gql(intentos(100));
    expect(usuarios.autenticar).not.toHaveBeenCalled();
  });
});

describe('Falla 26 · límite por intento, no por petición', () => {
  it('CA-2: sin importar cómo se empaqueten, nunca se verifican más de 5 contraseñas por cuenta', async () => {
    // Cada petición trae 5 alias; el límite se cuenta por intento, no por petición.
    for (let i = 0; i < 4; i++) await gql(intentos(5));
    expect(vi.mocked(usuarios.autenticar).mock.calls.length).toBeLessThanOrEqual(MAX_INTENTOS_POR_CUENTA);

    // Con la contraseña CORRECTA la cuenta ya está bloqueada: ni se verifica.
    const llamadasAntes = vi.mocked(usuarios.autenticar).mock.calls.length;
    for (let i = llamadasAntes; i < MAX_INTENTOS_POR_CUENTA; i++) await gql(LOGIN, { usuario: 'admin', contrasena: 'mala' });
    const bloqueada = await gql(LOGIN, { usuario: 'admin', contrasena: CLAVE });
    expect(codigoDe(bloqueada.body)).toBe('TOO_MANY_REQUESTS');
    expect(bloqueada.body.errors[0].message).toBe('Demasiados intentos. Probá de nuevo en unos minutos.');
    expect(vi.mocked(usuarios.autenticar)).toHaveBeenCalledTimes(MAX_INTENTOS_POR_CUENTA);
  });

  it('CA-2: el sexto intento de una misma cuenta se bloquea aunque llegue en otra petición', async () => {
    for (let i = 0; i < MAX_INTENTOS_POR_CUENTA; i++) {
      expect(codigoDe((await gql(LOGIN, { usuario: 'admin', contrasena: `mala${i}` })).body)).toBe('UNAUTHENTICATED');
    }
    expect(codigoDe((await gql(LOGIN, { usuario: 'admin', contrasena: 'mala5' })).body)).toBe('TOO_MANY_REQUESTS');
  });

  it('CA-2: las peticiones en paralelo tampoco esquivan el límite', async () => {
    const respuestas = await Promise.all(Array.from({ length: 12 }, () => gql(LOGIN, { usuario: 'admin', contrasena: 'mala' })));
    expect(usuarios.autenticar).toHaveBeenCalledTimes(MAX_INTENTOS_POR_CUENTA);
    expect(respuestas.filter((r) => codigoDe(r.body) === 'TOO_MANY_REQUESTS')).toHaveLength(12 - MAX_INTENTOS_POR_CUENTA);
  });

  it('CA-3: el bloqueo vale igual para una cuenta que no existe y no distingue mayúsculas', async () => {
    for (let i = 0; i < MAX_INTENTOS_POR_CUENTA; i++) await gql(LOGIN, { usuario: 'fantasma', contrasena: `x${i}` });
    const res = await gql(LOGIN, { usuario: 'FANTASMA ', contrasena: 'x' });
    expect(codigoDe(res.body)).toBe('TOO_MANY_REQUESTS');
  });

  it('CA-4: los logins correctos no consumen intentos', async () => {
    for (let i = 0; i < MAX_INTENTOS_POR_CUENTA * 3; i++) {
      const res = await gql(LOGIN, { usuario: 'admin', contrasena: CLAVE });
      expect(res.body.errors).toBeUndefined();
    }
    const mala = await gql(LOGIN, { usuario: 'admin', contrasena: 'mala' });
    expect(codigoDe(mala.body)).toBe('UNAUTHENTICATED');
  });

  it('CA-5: una IP que prueba cuentas distintas se bloquea aunque cada cuenta tenga cupo', async () => {
    for (let i = 0; i < MAX_INTENTOS_POR_IP; i++) await gql(LOGIN, { usuario: `cuenta${i}`, contrasena: 'x' });
    const res = await gql(LOGIN, { usuario: 'cuenta-nueva', contrasena: 'x' });
    expect(codigoDe(res.body)).toBe('TOO_MANY_REQUESTS');
  });

  it('CA-6: una entrada inválida (vacía) no gasta intentos', async () => {
    for (let i = 0; i < 10; i++) await gql(LOGIN, { usuario: '', contrasena: '' });
    const res = await gql(LOGIN, { usuario: 'admin', contrasena: CLAVE });
    expect(res.body.errors).toBeUndefined();
  });
});
