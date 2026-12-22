import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import request from 'supertest';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import app from '../src/app';

describe('CSRF: visitantes y operaciones del panel', () => {
  it('rechaza escrituras sin token y con token de otro visitante', async () => {
    const visitante = request.agent(app);
    const ajeno = request.agent(app);
    const token = (await visitante.get('/api/csrf-token')).body.token;
    const otroToken = (await ajeno.get('/api/csrf-token')).body.token;
    assert.match(token, /^[a-f0-9]{64}$/);
    assert.notEqual(token, otroToken);

    const cuerpo = { mesa: '1', cliente: 'Prueba', items: [] };
    assert.equal((await visitante.post('/api/pedidos').send(cuerpo)).status, 403);
    assert.equal(
      (await visitante.post('/api/pedidos').set('X-CSRF-Token', otroToken).send(cuerpo)).status,
      403
    );
    assert.equal(
      (await visitante.post('/api/pedidos')
        .set('X-CSRF-Token', token).set('Origin', 'http://sitio-ajeno.test').send(cuerpo)).status,
      403
    );
  });

  it('rechaza el cambio de contraseña sin token antes de llegar a la ruta', async () => {
    const res = await request(app).post('/api/admin/cambiar-contrasena').send({ nueva: 'ficticia' });
    assert.equal(res.status, 403);
    assert.match(res.body.error, /CSRF/);
  });

  it('el formulario de login del panel envía la operación Login a /graphql con variables', async () => {
    const nodos = new Map<string, any>();
    const nodo = (selector: string) => {
      if (!nodos.has(selector)) nodos.set(selector, {
        value: 'dato-ficticio',
        addEventListener(this: any, evento: string, callback: unknown) { this[evento] = callback; },
      });
      return nodos.get(selector);
    };
    const llamadas: { url: string; config: any }[] = [];
    let terminar!: (config: any) => void;
    const envio = new Promise<any>(resolve => { terminar = resolve; });
    const contexto = vm.createContext({
      document: { readyState: 'complete', querySelector: nodo },
      window: { location: { search: '' } } as any,
      URLSearchParams,
      fetch: async (url: string, config: any) => {
        llamadas.push({ url, config });
        const esLogin = JSON.parse(config.body).query.includes('mutation Login');
        if (esLogin) terminar(config);
        const cuerpo = esLogin
          ? { errors: [{ message: 'Usuario o contraseña incorrectos.', extensions: { code: 'UNAUTHENTICATED' } }] }
          : { data: { yo: null } };
        return { ok: true, status: 200, json: async () => cuerpo };
      },
    });
    // graphql.js define window.consultar; admin.js la usa para iniciar sesión.
    for (const archivo of ['graphql.js', 'admin.js']) {
      vm.runInContext(fs.readFileSync(path.join(__dirname, '../src/public/js', archivo), 'utf8'), contexto);
    }
    nodo('#form-login').submit({ preventDefault() {} });
    const config = await envio;
    const cuerpo = JSON.parse(config.body);
    assert.equal(config.method, 'POST');
    assert.equal(config.headers['Content-Type'], 'application/json');
    assert.deepEqual(cuerpo.variables, { usuario: 'dato-ficticio', contrasena: 'dato-ficticio' });
    // Los valores del usuario viajan en variables, nunca dentro del texto de la operación.
    assert.ok(!cuerpo.query.includes('dato-ficticio'));
    assert.ok(llamadas.every((llamada) => llamada.url === '/graphql'));
  });
});
