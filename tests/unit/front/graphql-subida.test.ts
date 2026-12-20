/**
 * 042 · US5: `window.subirImagen` de `src/public/js/graphql.js` (CA-21, CA-22 y CA-24).
 * Contrato: specs/042-imagenes/contracts/cliente-subida.md
 *
 * Como `tests/unit/graphql-cliente.test.ts` (PR #14), carga graphql.js en un contexto `vm`
 * con un `window` y un `fetch` falsos y prueba lo que hace la función: qué pide, con qué
 * cabeceras y cuerpo, y con qué resuelve o rechaza. El contexto no tiene `document`: si
 * `subirImagen` tocara el DOM, los tests fallarían (CA-24).
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

import { describe, expect, it } from 'vitest';

const CODIGO = readFileSync(join(__dirname, '..', '..', '..', 'src', 'public', 'js', 'graphql.js'), 'utf8');

interface Llamada {
  url: string;
  init: RequestInit | undefined;
}

interface ErrorGraphQL extends Error {
  codigo: string;
  errores: unknown[];
}

type SubirImagen = (nombre: string, contenidoBase64: string) => Promise<unknown>;
type Respuestas = Record<string, () => Promise<Response>>;

const TOKEN = 'token-de-prueba';
const NOMBRE = 'foto.png';
const BASE64 = 'iVBORw0KGgoAAAANSUhEUg==';
const SUBIDA_OK = { mensaje: 'Archivo subido correctamente.', url: '/uploads/3f2b.png', bytes: 68 };

function json(cuerpo: unknown, status = 200): Promise<Response> {
  return Promise.resolve(
    new Response(JSON.stringify(cuerpo), { status, headers: { 'content-type': 'application/json' } })
  );
}

function noJson(status = 502): Promise<Response> {
  return Promise.resolve(new Response('<html>502 Bad Gateway</html>', { status }));
}

function sinConexion(): Promise<Response> {
  return Promise.reject(new TypeError('Failed to fetch'));
}

/**
 * Carga graphql.js con un fetch falso que responde según la URL, y devuelve una función que
 * llama a `window.subirImagen` y las llamadas hechas a fetch.
 */
function cargar(respuestas: Respuestas): { subirImagen: SubirImagen; llamadas: Llamada[] } {
  const llamadas: Llamada[] = [];
  const ventana: { subirImagen?: unknown } = {};
  const contexto = vm.createContext({
    window: ventana,
    fetch: (url: string, init?: RequestInit) => {
      llamadas.push({ url, init });
      const responder = respuestas[url];
      return responder ? responder() : json({ error: 'Ruta no encontrada.' }, 404);
    },
    Promise,
    JSON,
    Error,
  });
  vm.runInContext(CODIGO, contexto);
  const subirImagen: SubirImagen = (nombre, contenido) => {
    if (typeof ventana.subirImagen !== 'function') {
      return Promise.reject(new Error('graphql.js no expone window.subirImagen'));
    }
    return (ventana.subirImagen as SubirImagen)(nombre, contenido);
  };
  return { subirImagen, llamadas };
}

/** Respuestas de un servidor que da el token y responde la subida con `subida`. */
function servidor(subida: () => Promise<Response>): Respuestas {
  return {
    '/api/csrf-token': () => json({ token: TOKEN }),
    '/api/admin/imagenes': subida,
  };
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

/** Lo que el contrato pide de todo rechazo: el mismo error que `consultar`. */
function comoConsultar(err: ErrorGraphQL): void {
  expect(err).toBeInstanceOf(Error);
  expect(err.name).toBe('ErrorGraphQL');
  expect(err.errores).toEqual([]);
}

describe('subirImagen: peticiones (CA-21)', () => {
  it('CA-21: pide el token CSRF y después sube por POST /api/admin/imagenes con el token y el JSON', async () => {
    const { subirImagen, llamadas } = cargar(servidor(() => json(SUBIDA_OK)));

    await subirImagen(NOMBRE, BASE64);

    expect(llamadas.map((l) => l.url)).toEqual(['/api/csrf-token', '/api/admin/imagenes']);

    const token = llamadas[0].init ?? {};
    expect(token.method ?? 'GET').toBe('GET');
    expect(token.credentials).toBe('same-origin');

    const subida = llamadas[1].init ?? {};
    expect(subida.method).toBe('POST');
    expect(subida.credentials).toBe('same-origin');
    const cabeceras = subida.headers as Record<string, string>;
    expect(cabeceras['Content-Type']).toBe('application/json');
    expect(cabeceras['X-CSRF-Token']).toBe(TOKEN);
    expect(JSON.parse(String(subida.body))).toEqual({ nombre: NOMBRE, contenidoBase64: BASE64 });
  });

  it('CA-21: resuelve con el cuerpo del 200 (mensaje, url y bytes)', async () => {
    const { subirImagen } = cargar(servidor(() => json(SUBIDA_OK)));

    await expect(subirImagen(NOMBRE, BASE64)).resolves.toEqual(SUBIDA_OK);
  });

  it('CA-21: manda el nombre y el base64 tal cual, sin validarlos en el cliente', async () => {
    const { subirImagen, llamadas } = cargar(servidor(() => json({ error: 'Solo se aceptan imágenes PNG.' }, 400)));

    await rechazo(subirImagen('../../prueba.html', 'no es base64'));

    expect(llamadas).toHaveLength(2);
    expect(JSON.parse(String(llamadas[1].init?.body))).toEqual({
      nombre: '../../prueba.html',
      contenidoBase64: 'no es base64',
    });
  });
});

describe('subirImagen: errores de la subida (CA-22)', () => {
  it.each([
    [400, 'BAD_USER_INPUT', 'Solo se aceptan imágenes PNG.'],
    [413, 'BAD_USER_INPUT', 'La solicitud es demasiado grande.'],
    [401, 'UNAUTHENTICATED', 'Tenés que iniciar sesión.'],
    [403, 'FORBIDDEN', 'No tenés permisos para esta operación.'],
    [404, 'NOT_FOUND', 'Ruta no encontrada.'],
    [429, 'TOO_MANY_REQUESTS', 'Demasiadas solicitudes.'],
    [500, 'INTERNAL_SERVER_ERROR', 'Error interno del servidor.'],
    [503, 'INTERNAL_SERVER_ERROR', 'Servicio no disponible.'],
  ])('CA-22: un %i con { error } rechaza con codigo %s y ese mensaje', async (estado, codigo, mensaje) => {
    const { subirImagen } = cargar(servidor(() => json({ error: mensaje }, estado)));

    const err = await rechazo(subirImagen(NOMBRE, BASE64));

    comoConsultar(err);
    expect(err.codigo).toBe(codigo);
    expect(err.message).toBe(mensaje);
  });

  it.each([
    ['sin error', {}],
    ['con un error que no es texto', { error: { detalle: 'x' } }],
  ])('CA-22: un 400 %s rechaza con "error desconocido"', async (_caso, cuerpo) => {
    const { subirImagen } = cargar(servidor(() => json(cuerpo, 400)));

    const err = await rechazo(subirImagen(NOMBRE, BASE64));

    comoConsultar(err);
    expect(err.codigo).toBe('BAD_USER_INPUT');
    expect(err.message).toBe('error desconocido');
  });

  it('CA-22: si falla la conexión en la subida, rechaza con RED', async () => {
    const { subirImagen } = cargar(servidor(sinConexion));

    const err = await rechazo(subirImagen(NOMBRE, BASE64));

    comoConsultar(err);
    expect(err.codigo).toBe('RED');
    expect(err.message).toBe('No se pudo conectar con el servidor.');
  });

  it.each([200, 502])('CA-22: si la subida responde %i sin JSON, rechaza con RED', async (estado) => {
    const { subirImagen } = cargar(servidor(() => noJson(estado)));

    const err = await rechazo(subirImagen(NOMBRE, BASE64));

    comoConsultar(err);
    expect(err.codigo).toBe('RED');
    expect(err.message).toBe('No se pudo conectar con el servidor.');
  });
});

describe('subirImagen: sin DOM (CA-24)', () => {
  it('CA-24: sube y rechaza en un contexto sin document, y devuelve el mensaje como dato', async () => {
    const html = '<img src=x onerror=alert(1)>';
    const ok = cargar(servidor(() => json({ ...SUBIDA_OK, url: html })));
    await expect(ok.subirImagen(NOMBRE, BASE64)).resolves.toMatchObject({ url: html });

    const mal = cargar(servidor(() => json({ error: html }, 400)));
    const err = await rechazo(mal.subirImagen(NOMBRE, BASE64));
    expect(err.message).toBe(html);
  });
});

describe('subirImagen: errores del token (CA-22)', () => {
  it('CA-22: si el token responde 403 con { error }, rechaza con FORBIDDEN y ese mensaje, sin subir', async () => {
    const { subirImagen, llamadas } = cargar({
      '/api/csrf-token': () => json({ error: 'Origen de petición no permitido.' }, 403),
      '/api/admin/imagenes': () => json(SUBIDA_OK),
    });

    const err = await rechazo(subirImagen(NOMBRE, BASE64));

    comoConsultar(err);
    expect(err.codigo).toBe('FORBIDDEN');
    expect(err.message).toBe('Origen de petición no permitido.');
    expect(llamadas.map((l) => l.url)).toEqual(['/api/csrf-token']);
  });

  it('CA-22: si el token responde 500 sin error, rechaza con "No se pudo obtener el token CSRF."', async () => {
    const { subirImagen, llamadas } = cargar({
      '/api/csrf-token': () => json({}, 500),
      '/api/admin/imagenes': () => json(SUBIDA_OK),
    });

    const err = await rechazo(subirImagen(NOMBRE, BASE64));

    comoConsultar(err);
    expect(err.codigo).toBe('INTERNAL_SERVER_ERROR');
    expect(err.message).toBe('No se pudo obtener el token CSRF.');
    expect(llamadas).toHaveLength(1);
  });

  it.each([
    ['falla la conexión', sinConexion],
    ['la respuesta no es JSON', () => noJson(502)],
  ])('CA-22: si al pedir el token %s, rechaza con RED sin subir', async (_caso, token) => {
    const { subirImagen, llamadas } = cargar({ '/api/csrf-token': token, '/api/admin/imagenes': () => json(SUBIDA_OK) });

    const err = await rechazo(subirImagen(NOMBRE, BASE64));

    comoConsultar(err);
    expect(err.codigo).toBe('RED');
    expect(err.message).toBe('No se pudo conectar con el servidor.');
    expect(llamadas).toHaveLength(1);
  });
});
