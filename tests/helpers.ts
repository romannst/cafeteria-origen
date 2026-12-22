import { after } from 'node:test';
import request from 'supertest';
import bcrypt from 'bcryptjs';
import app from '../src/app';
import * as db from '../src/db';
import { inicializarBase } from '../src/inicializar';
import type { Rol } from '../src/tipos';

export { app };

/** Agente de supertest (conserva las cookies entre peticiones). */
export type Agente = ReturnType<typeof request.agent>;

/** Cuerpo JSON de una petición. */
type Cuerpo = Record<string, unknown>;

// El pool de PostgreSQL mantiene clientes abiertos: sin cerrarlos, el proceso
// de test queda esperando y la corrida tarda minutos. Se cierra al terminar.
after(async () => {
  await db.pool.end();
});

/**
 * Helpers compartidos por los tests.
 *
 * Los tests son FUNCIONALES: describen el comportamiento esperado del
 * catálogo, los pedidos y el login. Deben quedar en verde ANTES de las
 * correcciones de seguridad y seguir en verde DESPUÉS de ellas.
 *
 * Para que no se rompan al agregar un token anti-CSRF, el helper busca el
 * token si la aplicación ya lo expone y lo manda; si no existe, sigue
 * adelante. Lo mismo con el rate limiting: se hacen pocos intentos fallidos
 * para no chocar con el límite.
 */

/** Prepara la base de datos (crea las tablas y carga los datos iniciales). */
export async function prepararBase(): Promise<void> {
  await inicializarBase();
}

/** Agente que conserva la cookie de sesión entre peticiones. */
export function agente(): Agente {
  return request.agent(app);
}

/**
 * Devuelve el token anti-CSRF si la aplicación lo expone.
 * Antes de las correcciones devuelve null (no hay token).
 *
 * Se prueban varias rutas posibles porque cada grupo puede llamarle distinto
 * al endpoint (por ejemplo /api/csrf-token o /api/auth/csrf-token).
 */
export async function tokenCsrf(agenteHttp: Agente): Promise<string | null> {
  const rutas = ['/api/csrf-token', '/api/auth/csrf-token', '/api/auth/csrf', '/api/csrf'];
  for (const ruta of rutas) {
    try {
      const res = await agenteHttp.get(ruta);
      if (res.status === 200 && res.body) {
        if (res.body.token) return res.body.token;
        if (res.body.csrfToken) return res.body.csrfToken;
      }
    } catch (err) {
      /* esa ruta no existe: la app todavía no expone el token */
    }
  }
  return null;
}

/** POST con token anti-CSRF si existe. */
export async function postConToken(agenteHttp: Agente, url: string, cuerpo?: Cuerpo) {
  const token = await tokenCsrf(agenteHttp);
  const payload: Cuerpo = Object.assign({}, cuerpo || {});
  if (token) payload._csrf = token;
  return agenteHttp.post(url).send(payload);
}

/** PUT con token anti-CSRF si existe. */
export async function putConToken(agenteHttp: Agente, url: string, cuerpo?: Cuerpo) {
  const token = await tokenCsrf(agenteHttp);
  const payload: Cuerpo = Object.assign({}, cuerpo || {});
  if (token) payload._csrf = token;
  return agenteHttp.put(url).send(payload);
}

/** PATCH con token anti-CSRF si existe. */
export async function patchConToken(agenteHttp: Agente, url: string, cuerpo?: Cuerpo) {
  const token = await tokenCsrf(agenteHttp);
  const payload: Cuerpo = Object.assign({}, cuerpo || {});
  if (token) payload._csrf = token;
  return agenteHttp.patch(url).send(payload);
}

/** DELETE con token anti-CSRF si existe. */
export async function deleteConToken(agenteHttp: Agente, url: string) {
  const token = await tokenCsrf(agenteHttp);
  const urlConToken = token ? `${url}?_csrf=${encodeURIComponent(token)}` : url;
  return agenteHttp.delete(urlConToken);
}

/* ------------------------- sesión por GraphQL (TP final) ------------------------- */

/** Algo que sabe hacer `.post(url)`: un agente de supertest o `request(app)`. */
type ClienteHttp = Pick<Agente, 'post'>;

export const MUTACION_LOGIN =
  'mutation Login($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { id usuario rol } }';
export const MUTACION_LOGOUT = 'mutation Logout { logout }';
export const CONSULTA_YO = 'query Yo { yo { id usuario rol } }';

// 040: operaciones de administración que reemplazan a /api/admin/usuarios y /api/reportes/*.
export const CONSULTA_USUARIOS = 'query Usuarios { usuarios { id usuario nombre rol } }';
export const MUTACION_CAMBIAR_ROL =
  'mutation CambiarRol($usuarioId: ID!, $rol: Rol!) { cambiarRol(usuarioId: $usuarioId, rol: $rol) { id rol } }';
export const CONSULTA_RESUMEN =
  'query ResumenVentas { resumenVentas { facturacion pedidos ticketPromedio masVendido { productoId nombre unidades } unidadesPorTipo { tipo unidades } } }';
export const CONSULTA_REPORTE_ORIGEN =
  'query ReportePorOrigen($desde: String, $hasta: String) { reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado productos { nombre unidades total } } }';

/** Código de error de GraphQL -> estado HTTP equivalente en el TP4 (tabla de la consigna). */
const ESTADO_REST: Record<string, number> = {
  BAD_USER_INPUT: 400,
  UNAUTHENTICATED: 401,
  FORBIDDEN: 403,
  NOT_FOUND: 404,
  TOO_MANY_REQUESTS: 429,
  INTERNAL_SERVER_ERROR: 500,
};

/** Forma de respuesta que usaban los tests REST del TP4. */
export interface RespuestaRest {
  status: number;
  // Igual que `res.body` de supertest en los tests heredados (sin tipo fijo).
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  body: any;
  headers: request.Response['headers'];
  text: string;
}

interface CuerpoGraphQL {
  data?: { login?: { id: string; usuario: string; rol: string } | null; yo?: { id: string; usuario: string; rol: string } | null; logout?: boolean } | null;
  errors?: { message: string; extensions?: { code?: string } }[];
}

/**
 * Traduce una respuesta de /graphql a la forma REST de antes (status, body.usuario,
 * body.error) para que los tests heredados sigan verificando lo mismo sin
 * reescribirse. Los tests NUEVOS miran la respuesta GraphQL real.
 */
export function comoRest(res: request.Response): RespuestaRest {
  const cuerpo = res.body as CuerpoGraphQL;
  const error = cuerpo.errors?.[0];
  const base = { headers: res.headers, text: res.text };
  if (error) {
    const codigo = error.extensions?.code ?? '';
    return { ...base, status: ESTADO_REST[codigo] ?? res.status, body: { error: error.message } };
  }
  const u = cuerpo.data?.login ?? cuerpo.data?.yo;
  if (u) {
    return { ...base, status: 200, body: { usuario: { id: Number(u.id), username: u.usuario, rol: u.rol.toLowerCase() } } };
  }
  if (cuerpo.data && 'yo' in cuerpo.data) return { ...base, status: 401, body: { error: 'Necesitás iniciar sesión.' } };
  return { ...base, status: res.status, body: { ok: cuerpo.data?.logout } };
}

/** Envía una operación a /graphql (sin token CSRF: Apollo se protege con Content-Type JSON). */
export function postGraphQL(http: ClienteHttp, query: string, variables?: Cuerpo) {
  return http.post('/graphql').send({ query, variables });
}

/** Inicia sesión con un usuario de prueba (respuesta traducida a la forma REST). */
export async function login(agenteHttp: ClienteHttp, username: string, password: string): Promise<RespuestaRest> {
  return comoRest(await postGraphQL(agenteHttp, MUTACION_LOGIN, { usuario: username, contrasena: password }));
}

/** Consulta `yo` con la sesión del agente. */
export async function yo(agenteHttp: ClienteHttp): Promise<RespuestaRest> {
  return comoRest(await postGraphQL(agenteHttp, CONSULTA_YO));
}

/** Consulta `yo` mandando a mano la cookie `sid` indicada. */
export async function yoConSid(sid: string): Promise<RespuestaRest> {
  return comoRest(await postGraphQL(request(app), CONSULTA_YO).set('Cookie', `sid=${sid}`));
}

/** Cierra la sesión del agente. */
export async function logout(agenteHttp: ClienteHttp): Promise<RespuestaRest> {
  return comoRest(await postGraphQL(agenteHttp, MUTACION_LOGOUT));
}

/** Producto del catálogo como lo usan los tests: id numérico, nombre y precio final. */
export interface ProductoDePrueba {
  id: number;
  nombre: string;
  precio: number;
}

/** 043: la lista sale de la consulta `productos` de GraphQL (antes, GET /api/productos). */
export const CONSULTA_PRODUCTOS = 'query Productos { productos { id nombre precio } }';

/**
 * Busca un producto del catálogo por nombre y devuelve su id y su precio.
 * Se usa en los tests para no depender de los ids concretos.
 */
export async function productoPorNombre(nombre: string): Promise<ProductoDePrueba> {
  const res = await postGraphQL(agente(), CONSULTA_PRODUCTOS);
  const productos: Array<{ id: string; nombre: string; precio: number }> = res.body.data?.productos || [];
  const encontrado = productos.find((p) => p.nombre === nombre);
  if (!encontrado) throw new Error(`El producto "${nombre}" no está en el catálogo`);
  return { id: Number(encontrado.id), nombre: encontrado.nombre, precio: encontrado.precio };
}

/**
 * Crea un usuario de prueba con una contraseña conocida y verifica que se
 * pueda iniciar sesión con él.
 *
 * NO depende de las contraseñas de la carga inicial (que los alumnos pueden
 * cambiar) y, sobre todo, NO provoca un login fallido: el rate limiting
 * cuenta los intentos fallidos y bloquearía el resto de la suite.
 *
 * Para saber en qué formato guarda la app las contraseñas se mira la propia
 * tabla: si algún hash de bcrypt ($2a$ / $2b$ / $2y$) está guardado, la app
 * hashea y se inserta el hash; si no, se inserta el texto plano.
 *
 * En el resultado, `hash` indica si la aplicación guarda las contraseñas hasheadas.
 */
export async function crearUsuarioDePrueba(username: string, password: string, rol: Rol = 'barista') {
  const { rows: muestra } = await db.query(
    "SELECT password FROM usuarios WHERE password LIKE '$2%' LIMIT 1"
  );
  const usaHash = muestra.length > 0;

  let valor = password;
  if (usaHash) {
    valor = await bcrypt.hash(password, 12);
  }

  await db.query(
    `INSERT INTO usuarios (username, password, rol, nombre)
     VALUES ($1, $2, $3, $4)
     ON CONFLICT (username) DO UPDATE SET password = EXCLUDED.password, rol = EXCLUDED.rol`,
    [username, valor, rol, 'Usuario de prueba']
  );

  const res = await login(agente(), username, password);
  const { rows } = await db.query('SELECT id FROM usuarios WHERE username = $1', [username]);

  const id: number | null = rows[0] ? rows[0].id : null;
  return { res, id, hash: usaHash };
}

/** Elimina un usuario de prueba de la base. */
export async function borrarUsuarioDePrueba(username: string): Promise<void> {
  await db.query('DELETE FROM usuarios WHERE username = $1', [username]);
}

/**
 * Devuelve la cabecera Set-Cookie cruda de una respuesta, tal cual la manda
 * el servidor (sirve para verificar las banderas de la cookie de sesión).
 */
export function cookieCruda(res: Pick<request.Response, 'headers'>): string {
  const setCookie = res.headers['set-cookie'] as unknown as string[] | undefined;
  if (!setCookie || !setCookie.length) return '';
  return setCookie[0];
}

/**
 * Marca con la que la batería de seguridad identifica los datos que crea
 * (pedidos, reseñas). Permite borrarlos al terminar.
 */
export const MARCA_PRUEBA = '__seguridad__';

/**
 * Borra los datos que creó la batería de seguridad: los pedidos y las reseñas
 * marcados, y los usuarios de prueba (`sec_*`).
 *
 * Esto NO es opcional: sobre la versión vulnerable, la batería deja pedidos con
 * total negativo y con total `NaN` (el `NaN` arruina cualquier `SUM` de la
 * base y hace fallar los tests funcionales de facturación). La batería tiene
 * que dejar la base como la encontró, así que los tests funcionales siguen
 * dando verde después de correr la de seguridad.
 */
export async function limpiarDatosDePrueba(): Promise<void> {
  await db.query('DELETE FROM pedidos WHERE cliente = $1', [MARCA_PRUEBA]);
  await db.query('DELETE FROM comentarios WHERE autor = $1', [MARCA_PRUEBA]);
  await db.query("DELETE FROM usuarios WHERE username LIKE 'sec\\_%'");
}
