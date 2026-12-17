/**
 * Tests del cliente común del front: src/public/js/graphql.js
 * Contrato: specs/010-catalogo-filtros/contracts/cliente-graphql.md
 *
 * El archivo es JS de navegador (sin build). Se carga en un contexto aislado
 * con un `window` y un `fetch` falsos. El contexto no tiene `document`: si el
 * cliente tocara el DOM, el test fallaría.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

import { describe, expect, it } from 'vitest';

const CODIGO = readFileSync(join(__dirname, '..', '..', 'src', 'public', 'js', 'graphql.js'), 'utf8');

interface Llamada {
  url: string;
  init: RequestInit;
}

interface ErrorGraphQL extends Error {
  codigo: string;
  errores: unknown[];
}

type Consultar = (operacion: string, variables?: Record<string, unknown>) => Promise<unknown>;
type FetchFalso = (url: string, init: RequestInit) => Promise<Response>;

/** Carga graphql.js con un fetch falso y devuelve window.consultar y las llamadas hechas. */
function cargar(fetchFalso: FetchFalso): { consultar: Consultar; llamadas: Llamada[] } {
  const llamadas: Llamada[] = [];
  const ventana: { consultar?: Consultar } = {};
  const contexto = vm.createContext({
    window: ventana,
    fetch: (url: string, init: RequestInit) => {
      llamadas.push({ url, init });
      return fetchFalso(url, init);
    },
    Promise,
    JSON,
    Error,
  });
  vm.runInContext(CODIGO, contexto);
  if (typeof ventana.consultar !== 'function') throw new Error('graphql.js tiene que exponer window.consultar');
  return { consultar: ventana.consultar, llamadas };
}

function json(cuerpo: unknown, status = 200): Promise<Response> {
  return Promise.resolve(
    new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
  );
}

/** Espera que la promesa se rechace y devuelve el error. */
async function rechazo(p: Promise<unknown>): Promise<ErrorGraphQL> {
  try {
    await p;
  } catch (err) {
    return err as ErrorGraphQL;
  }
  throw new Error('la promesa tenía que rechazarse');
}

const PRODUCTOS =
  'query Productos($filtro: FiltroProductos) { productos(filtro: $filtro) { id nombre precio } }';

describe('graphql.js: petición', () => {
  it('hace un POST JSON a /graphql con query, variables y operationName', async () => {
    const { consultar, llamadas } = cargar(() => json({ data: { productos: [] } }));

    await consultar(PRODUCTOS, { filtro: { texto: 'muffin' } });

    expect(llamadas).toHaveLength(1);
    const { url, init } = llamadas[0];
    expect(url).toBe('/graphql');
    expect(init.method).toBe('POST');
    expect(init.credentials).toBe('same-origin');
    expect((init.headers as Record<string, string>)['Content-Type']).toBe('application/json');
    expect(JSON.parse(String(init.body))).toEqual({
      query: PRODUCTOS,
      variables: { filtro: { texto: 'muffin' } },
      operationName: 'Productos',
    });
  });

  it('extrae el nombre de mutations y manda {} si no hay variables', async () => {
    const { consultar, llamadas } = cargar(() => json({ data: { logout: true } }));

    await consultar('mutation  Logout { logout }');

    const cuerpo = JSON.parse(String(llamadas[0].init.body));
    expect(cuerpo.operationName).toBe('Logout');
    expect(cuerpo.variables).toEqual({});
  });

  it('rechaza una operación sin nombre con codigo CLIENTE, sin hacer la petición', async () => {
    const { consultar, llamadas } = cargar(() => json({ data: {} }));

    const err = await rechazo(consultar('{ productos { id } }'));

    expect(err.name).toBe('ErrorGraphQL');
    expect(err.codigo).toBe('CLIENTE');
    expect(err.errores).toEqual([]);
    expect(llamadas).toHaveLength(0);
  });
});

describe('graphql.js: respuesta', () => {
  it('resuelve con el objeto data', async () => {
    const data = { productos: [{ id: '5', nombre: 'Espresso Mediano Colombia', precio: 7360 }] };
    const { consultar } = cargar(() => json({ data }));

    await expect(consultar(PRODUCTOS)).resolves.toEqual(data);
  });

  it('rechaza si hay errors aunque el HTTP sea 200, con message, codigo y errores', async () => {
    const errors = [
      { message: 'El precio máximo tiene que ser un entero mayor o igual a 0.', extensions: { code: 'BAD_USER_INPUT' } },
    ];
    const { consultar } = cargar(() => json({ data: null, errors }, 200));

    const err = await rechazo(consultar(PRODUCTOS, { filtro: { precioMax: -1 } }));

    expect(err).toBeInstanceOf(Error);
    expect(err.name).toBe('ErrorGraphQL');
    expect(err.message).toBe(errors[0].message);
    expect(err.codigo).toBe('BAD_USER_INPUT');
    expect(err.errores).toEqual(errors);
  });

  it('rechaza también si vienen data parcial y errors', async () => {
    const { consultar } = cargar(() =>
      json({ data: { productos: [] }, errors: [{ message: 'No tenés permiso.', extensions: { code: 'FORBIDDEN' } }] })
    );

    const err = await rechazo(consultar(PRODUCTOS));
    expect(err.codigo).toBe('FORBIDDEN');
  });

  it('usa INTERNAL_SERVER_ERROR si el error no trae código', async () => {
    const { consultar } = cargar(() => json({ errors: [{ message: 'Algo salió mal.' }] }));

    const err = await rechazo(consultar(PRODUCTOS));
    expect(err.codigo).toBe('INTERNAL_SERVER_ERROR');
  });

  it('lee los errors aunque el HTTP sea 400 (error de validación de Apollo)', async () => {
    const { consultar } = cargar(() =>
      json({ errors: [{ message: 'Cannot query field "productoss" on type "Query".', extensions: { code: 'BAD_USER_INPUT' } }] }, 400)
    );

    const err = await rechazo(consultar(PRODUCTOS));
    expect(err.codigo).toBe('BAD_USER_INPUT');
    expect(err.message).toBe('Cannot query field "productoss" on type "Query".');
  });
});

describe('graphql.js: fallas de red', () => {
  it('rechaza con codigo RED y mensaje en castellano si fetch falla', async () => {
    const { consultar } = cargar(() => Promise.reject(new TypeError('Failed to fetch')));

    const err = await rechazo(consultar(PRODUCTOS));

    expect(err.name).toBe('ErrorGraphQL');
    expect(err.codigo).toBe('RED');
    expect(err.message).toBe('No se pudo conectar con el servidor.');
    expect(err.errores).toEqual([]);
  });

  it('rechaza con codigo RED si la respuesta no es JSON', async () => {
    const { consultar } = cargar(() => Promise.resolve(new Response('<html>502 Bad Gateway</html>', { status: 502 })));

    const err = await rechazo(consultar(PRODUCTOS));
    expect(err.codigo).toBe('RED');
  });

  it('rechaza con codigo RED si el JSON no tiene data ni errors', async () => {
    const { consultar } = cargar(() => json({ hola: 'mundo' }));

    const err = await rechazo(consultar(PRODUCTOS));
    expect(err.codigo).toBe('RED');
  });
});
