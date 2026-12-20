/**
 * Falla 29 · batching sin límite: un arreglo de operaciones en un solo POST
 * (la consigna habla de 500) empaqueta intentos de login u otras operaciones.
 * Defensa elegida: batching deshabilitado (spec 041, Assumptions).
 *
 * CA-8: este archivo forma parte de `npm run test:seguridad` (glob
 * `tests/seguridad`). CA-1 a CA-4 y CA-10 fallan si el servidor vuelve a
 * aceptar listas de operaciones o si el rechazo deja de usar el mensaje fijo.
 */
import { spawnSync } from 'node:child_process';
import path from 'node:path';

import request from 'supertest';
import express, { type Express } from 'express';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reiniciarLimitesDeLogin } from '../../src/graphql/rate-limit-login';
import { crearManejadorGraphQL } from '../../src/graphql/servidor';
import * as usuarios from '../../src/services/usuarios.service';
import { LOGIN, codigoDe, crearAppDePrueba, usuarioDePrueba } from '../helpers-graphql';

vi.mock('../../src/services/usuarios.service');

/** Literal a propósito: el contrato es el texto, no una constante de src/. */
const MENSAJE = 'No se aceptan varias operaciones en una misma petición.';
const CLAVE = 'Clave_Correcta_2024!';
const RAIZ = path.resolve(__dirname, '../..');

const app = crearAppDePrueba();

interface Operacion {
  query: string;
  variables?: Record<string, unknown>;
}

const login = (contrasena: string, usuario = 'admin'): Operacion => ({ query: LOGIN, variables: { usuario, contrasena } });
const logins = (cantidad: number): Operacion[] => Array.from({ length: cantidad }, (_, i) => login(`mala${i}`));
const lote = (destino: Express, operaciones: Operacion[]) => request(destino).post('/graphql').send(operaciones);

function esperarRechazo(res: request.Response): void {
  expect(res.status).toBe(400);
  expect(res.body.errors).toHaveLength(1);
  expect(codigoDe(res.body)).toBe('BAD_USER_INPUT');
  expect(res.body.errors[0].message).toBe(MENSAJE);
  expect(res.body.data).toBeUndefined();
}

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

describe('Falla 29 · rechazo de lotes', () => {
  it('CA-1: un lote de 3 login se rechaza sin verificar ninguna contraseña', async () => {
    esperarRechazo(await lote(app, logins(3)));
    expect(usuarios.autenticar).not.toHaveBeenCalled();
  });

  it('CA-2: un lote que mezcla consulta y mutación se rechaza entero', async () => {
    esperarRechazo(await lote(app, [{ query: '{ __typename }' }, login('mala')]));
    expect(usuarios.autenticar).not.toHaveBeenCalled();
  });

  it.each([
    ['una sola operación', logins(1)],
    ['ninguna operación', []],
  ])('CA-3: una lista con %s también se rechaza', async (_caso, operaciones) => {
    esperarRechazo(await lote(app, operaciones));
    expect(usuarios.autenticar).not.toHaveBeenCalled();
  });

  // research.md R4: mostrarDetalles no depende de produccion; con false pasa por mensajeSeguro.
  it.each([
    [true, true],
    [true, false],
    [false, true],
    [false, false],
  ])('CA-4: con produccion=%s y mostrarDetalles=%s el rechazo es el mismo', async (produccion, mostrarDetalles) => {
    const res = await lote(crearAppDePrueba({ produccion, mostrarDetalles }), logins(3));
    esperarRechazo(res);
    if (!mostrarDetalles) expect(res.body.errors[0].message).not.toBe('La consulta no es válida.');
    expect(usuarios.autenticar).not.toHaveBeenCalled();
  });

  it('CA-10: un arreglo de 500 login en un solo POST se rechaza sin verificar ninguna contraseña', async () => {
    // crearAppDePrueba usa el límite por defecto de 100 KB y el lote pesa ~98 KB:
    // acá va el límite real de src/app.ts (1 MB). Si cambia allá, cambia acá.
    const appConLimiteReal = express();
    appConLimiteReal.use(express.json({ limit: '1mb' }));
    appConLimiteReal.use('/graphql', crearManejadorGraphQL());
    esperarRechazo(await lote(appConLimiteReal, logins(500)));
    expect(usuarios.autenticar).not.toHaveBeenCalled();
  });
});

describe('Falla 29 · las operaciones sueltas siguen igual', () => {
  it('CA-5: un login suelto con la contraseña correcta inicia sesión', async () => {
    const res = await request(app).post('/graphql').send(login(CLAVE));
    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data.login).toEqual({ id: '1', usuario: 'admin_prueba', rol: 'ADMIN' });
  });

  it('CA-6: un lote rechazado no consume intentos del límite de login', async () => {
    await lote(app, logins(5));
    const res = await request(app).post('/graphql').send(login(CLAVE));
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data.login.rol).toBe('ADMIN');
    expect(usuarios.autenticar).toHaveBeenCalledTimes(1);
  });
});

describe('Falla 29 · control automático', () => {
  it('CA-7: check:security tiene GQL-08 y lo da por cumplido', () => {
    // spawnSync no lanza si el script sale con código 1: así se ve la línea de GQL-08.
    const corrida = spawnSync(process.execPath, ['--import', 'tsx', 'scripts/check-security.ts'], {
      cwd: RAIZ,
      encoding: 'utf8',
    });
    expect(corrida.stdout).toMatch(/GQL-08/);
    expect(corrida.stdout).toMatch(/✔ GQL-08/);
  }, 30_000);
});
