/** F8 · login, logout y yo con `server.executeOperation` (sin HTTP, sin base de datos). */
import type { ApolloServer } from '@apollo/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Contexto } from '../../src/graphql/contexto';
import { reiniciarLimitesDeLogin } from '../../src/graphql/rate-limit-login';
import { crearServidorApollo } from '../../src/graphql/servidor';
import * as usuarios from '../../src/services/usuarios.service';
import type { Rol } from '../../src/tipos';
import {
  LOGIN,
  LOGOUT,
  YO,
  codigoDe,
  crearContextoDePrueba,
  ejecutar,
  usuarioDePrueba,
} from '../helpers-graphql';

vi.mock('../../src/services/usuarios.service');

const filaDeBase = (rol: Rol = 'admin') => ({
  ...usuarioDePrueba(rol, 7),
  password: '$2b$12$hash-que-jamas-debe-salir',
  creado_en: new Date(),
});

let servidor: ApolloServer<Contexto>;

beforeEach(() => {
  servidor = crearServidorApollo({ produccion: false });
  reiniciarLimitesDeLogin();
  vi.mocked(usuarios.autenticar).mockReset();
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => vi.restoreAllMocks());

describe('Query.yo', () => {
  it('CA-2: sin sesión devuelve null, no un error', async () => {
    const resultado = await ejecutar(servidor, YO, {}, crearContextoDePrueba(null).contexto);
    expect(resultado).toEqual({ data: { yo: null } });
  });

  it.each<[Rol, string]>([
    ['cliente', 'CLIENTE'],
    ['mozo', 'MOZO'],
    ['barista', 'BARISTA'],
    ['admin', 'ADMIN'],
  ])('CA-2: con sesión de %s devuelve el usuario con el rol como enum %s', async (rol, enumerado) => {
    const { contexto } = crearContextoDePrueba(usuarioDePrueba(rol, 3));
    const resultado = await ejecutar(servidor, YO, {}, contexto);
    expect(resultado.data).toEqual({ yo: { id: '3', usuario: `${rol}_prueba`, rol: enumerado } });
  });

  it('CA-7: el tipo Usuario no expone la contraseña ni su hash', async () => {
    const resultado = await ejecutar(servidor, '{ yo { password } }');
    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.data).toBeUndefined();
  });
});

describe('Mutation.login', () => {
  it('CA-1: con credenciales válidas abre la sesión y devuelve el usuario', async () => {
    vi.mocked(usuarios.autenticar).mockResolvedValue(filaDeBase('admin'));
    const { contexto, sesion } = crearContextoDePrueba(null);

    const resultado = await ejecutar(servidor, LOGIN, { usuario: 'admin_prueba', contrasena: 'ok' }, contexto);

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data).toEqual({ login: { id: '7', usuario: 'admin_prueba', rol: 'ADMIN' } });
    expect(sesion.iniciar).toHaveBeenCalledOnce();
  });

  it('CA-7: a la sesión sólo se guardan id, username, rol y nombre (nunca el hash)', async () => {
    vi.mocked(usuarios.autenticar).mockResolvedValue(filaDeBase('mozo'));
    const { contexto, sesion } = crearContextoDePrueba(null);
    await ejecutar(servidor, LOGIN, { usuario: 'mozo_prueba', contrasena: 'ok' }, contexto);

    const guardado = sesion.iniciar.mock.calls[0]?.[0];
    expect(Object.keys(guardado ?? {}).sort()).toEqual(['id', 'nombre', 'rol', 'username']);
  });

  it('CA-3: usuario inexistente y contraseña incorrecta dan exactamente la misma respuesta', async () => {
    vi.mocked(usuarios.autenticar).mockResolvedValue(null);
    const a = await ejecutar(servidor, LOGIN, { usuario: 'fantasma', contrasena: 'x' });
    const b = await ejecutar(servidor, LOGIN, { usuario: 'admin', contrasena: 'mala' });

    expect(codigoDe(a)).toBe('UNAUTHENTICATED');
    expect(a.errors?.[0]?.message).toBe('Usuario o contraseña incorrectos.');
    expect(a.errors?.[0]?.message).toBe(b.errors?.[0]?.message);
    expect(a.data).toBeNull();
  });

  it('CA-3: un login fallido no abre sesión', async () => {
    vi.mocked(usuarios.autenticar).mockResolvedValue(null);
    const { contexto, sesion } = crearContextoDePrueba(null);
    await ejecutar(servidor, LOGIN, { usuario: 'admin', contrasena: 'mala' }, contexto);
    expect(sesion.iniciar).not.toHaveBeenCalled();
  });

  it.each([
    [{ usuario: '', contrasena: 'x' }],
    [{ usuario: 'x', contrasena: '' }],
    [{ usuario: 'u'.repeat(300), contrasena: 'x' }],
  ])('CA-4: entrada inválida %j es BAD_USER_INPUT y no llega al servicio', async (variables) => {
    const resultado = await ejecutar(servidor, LOGIN, variables);
    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(usuarios.autenticar).not.toHaveBeenCalled();
  });

  it('CA-4: variables de tipo equivocado las rechaza GraphQL antes del resolver', async () => {
    const resultado = await ejecutar(servidor, LOGIN, { usuario: { a: 1 }, contrasena: ['x'] });
    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(usuarios.autenticar).not.toHaveBeenCalled();
  });

  it('CA-8: si la base falla, el error es genérico y no revela el detalle', async () => {
    vi.mocked(usuarios.autenticar).mockRejectedValue(new Error('connect ECONNREFUSED db:5432'));
    const resultado = await ejecutar(servidor, LOGIN, { usuario: 'admin', contrasena: 'x' });
    expect(codigoDe(resultado)).toBe('INTERNAL_SERVER_ERROR');
    expect(JSON.stringify(resultado)).not.toMatch(/ECONNREFUSED|5432/);
  });
});

describe('Mutation.logout', () => {
  it('CA-5: cierra la sesión en el servidor', async () => {
    const { contexto, sesion } = crearContextoDePrueba(usuarioDePrueba('barista'));
    const resultado = await ejecutar(servidor, LOGOUT, {}, contexto);
    expect(resultado).toEqual({ data: { logout: true } });
    expect(sesion.cerrar).toHaveBeenCalledOnce();
  });

  it('CA-5: sin sesión también responde true (es idempotente)', async () => {
    const resultado = await ejecutar(servidor, LOGOUT, {}, crearContextoDePrueba(null).contexto);
    expect(resultado).toEqual({ data: { logout: true } });
  });
});
