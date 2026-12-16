/** F8 · sesión real por HTTP: cookie, ciclo login → yo → logout y fijación de sesión. */
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import app from '../../src/app';

import { reiniciarLimitesDeLogin } from '../../src/graphql/rate-limit-login';
import * as usuarios from '../../src/services/usuarios.service';
import { LOGIN, LOGOUT, YO, codigoDe, crearAppDePrueba, usuarioDePrueba } from '../helpers-graphql';

vi.mock('../../src/services/usuarios.service');

const servidor = crearAppDePrueba();
const CREDENCIALES = { usuario: 'admin_prueba', contrasena: 'Clave_2024!' };
const sidDe = (res: request.Response) => /sid=([^;]+)/.exec(String(res.headers['set-cookie']))?.[1] ?? '';
const gql = (query: string, variables?: Record<string, unknown>) => request(servidor).post('/graphql').send({ query, variables });

beforeEach(() => {
  reiniciarLimitesDeLogin();
  vi.mocked(usuarios.autenticar).mockReset();
  vi.mocked(usuarios.autenticar).mockImplementation(async (usuario, contrasena) =>
    usuario === CREDENCIALES.usuario && contrasena === CREDENCIALES.contrasena
      ? { ...usuarioDePrueba('admin', 7), password: '$2b$12$hash-secreto', creado_en: new Date() }
      : null
  );
});
afterEach(() => vi.unstubAllEnvs());

describe('Cookie de sesión', () => {
  it('CA-1: el login emite sid aleatorio con HttpOnly, SameSite=Lax y vida acotada', async () => {
    const res = await gql(LOGIN, CREDENCIALES);
    const cookie = String(res.headers['set-cookie']);
    expect(res.body.data.login).toEqual({ id: '7', usuario: 'admin_prueba', rol: 'ADMIN' });
    expect(cookie).toMatch(/^sid=[a-f0-9]{64};/);
    expect(cookie).toMatch(/HttpOnly/);
    expect(cookie).toMatch(/SameSite=Lax/);
    expect(cookie).toMatch(/Max-Age=28800/);
    expect(cookie).not.toMatch(/Secure/);
  });

  it('CA-1: en producción la cookie agrega Secure', async () => {
    vi.stubEnv('NODE_ENV', 'production');
    const res = await gql(LOGIN, CREDENCIALES);
    expect(String(res.headers['set-cookie'])).toMatch(/; Secure/);
  });

  it('CA-3: un login fallido no emite cookie', async () => {
    const res = await gql(LOGIN, { ...CREDENCIALES, contrasena: 'mala' });
    expect(codigoDe(res.body)).toBe('UNAUTHENTICATED');
    expect(res.headers['set-cookie']).toBeUndefined();
  });

  it('CA-7: la respuesta del login nunca contiene el hash de la contraseña', async () => {
    const res = await gql(LOGIN, CREDENCIALES);
    expect(res.text).not.toMatch(/\$2b\$|password|hash/i);
  });
});

describe('Migración de REST a GraphQL', () => {
  it('CA-9: los endpoints REST de autenticación ya no existen', async () => {
    for (const ruta of ['/api/auth/login', '/api/auth/logout', '/api/auth/yo']) {
      const res = await request(app).get(ruta);
      expect(res.status, ruta).toBe(404);
    }
  });
});

describe('Ciclo de sesión', () => {
  it('CA-2: sin cookie, yo es null', async () => {
    expect((await gql(YO)).body).toEqual({ data: { yo: null } });
  });

  it('CA-2: una cookie inventada o malformada no da sesión', async () => {
    for (const sid of ['a'.repeat(64), '%', '']) {
      const res = await request(servidor).post('/graphql').set('Cookie', `sid=${sid}`).send({ query: YO });
      expect(res.body).toEqual({ data: { yo: null } });
    }
  });

  it('CA-2/CA-5: login → yo → logout → yo', async () => {
    const agente = request.agent(servidor);
    await agente.post('/graphql').send({ query: LOGIN, variables: CREDENCIALES });

    const dentro = await agente.post('/graphql').send({ query: YO });
    expect(dentro.body.data.yo).toEqual({ id: '7', usuario: 'admin_prueba', rol: 'ADMIN' });

    const salida = await agente.post('/graphql').send({ query: LOGOUT });
    expect(salida.body).toEqual({ data: { logout: true } });
    expect(String(salida.headers['set-cookie'])).toMatch(/sid=;/);

    expect((await agente.post('/graphql').send({ query: YO })).body).toEqual({ data: { yo: null } });
  });

  it('CA-5: el logout invalida la sesión en el servidor aunque el cliente conserve la cookie', async () => {
    const sid = sidDe(await gql(LOGIN, CREDENCIALES));
    const conCookie = (query: string) => request(servidor).post('/graphql').set('Cookie', `sid=${sid}`).send({ query });

    expect((await conCookie(YO)).body.data.yo).not.toBeNull();
    await conCookie(LOGOUT);
    expect((await conCookie(YO)).body.data.yo).toBeNull();
  });

  it('CA-6: cada login emite un id nuevo y el anterior deja de servir', async () => {
    const agente = request.agent(servidor);
    const primero = sidDe(await agente.post('/graphql').send({ query: LOGIN, variables: CREDENCIALES }));
    const segundo = sidDe(await agente.post('/graphql').send({ query: LOGIN, variables: CREDENCIALES }));
    expect(primero).not.toBe(segundo);

    const conPrimero = await request(servidor).post('/graphql').set('Cookie', `sid=${primero}`).send({ query: YO });
    expect(conPrimero.body.data.yo).toBeNull();
  });

  it('CA-6: el cliente no puede elegir su id de sesión', async () => {
    const elegido = 'b'.repeat(64);
    const res = await request(servidor)
      .post('/graphql')
      .set('Cookie', `sid=${elegido}`)
      .send({ query: LOGIN, variables: CREDENCIALES });
    expect(sidDe(res)).not.toBe(elegido);
  });
});
