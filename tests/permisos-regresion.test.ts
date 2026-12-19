/** Roles, escalada de privilegios, cambio de contraseña e IDOR (Integrante 4). */
import assert from 'node:assert/strict';
import { after, before, describe, it } from 'node:test';
import * as db from '../src/db';
import {
  Agente,
  MARCA_PRUEBA,
  agente,
  crearUsuarioDePrueba,
  deleteConToken,
  limpiarDatosDePrueba,
  login,
  patchConToken,
  postConToken,
  postGraphQL,
  prepararBase,
  productoPorNombre,
  putConToken,
  yo,
  CONSULTA_RESUMEN,
  CONSULTA_USUARIOS,
  MUTACION_CAMBIAR_ROL,
} from './helpers';
import type { Pedido, Rol } from '../src/tipos';

const CLAVE = 'Sec_Clave_2024!';
const NUEVA = 'Otra_Clave_2025!';
const MUTACION_PROBAR_CONEXION = 'mutation ProbarConexion($host: String!) { probarConexion(host: $host) }';

async function entrar(username: string, rol: Rol): Promise<{ http: Agente; id: number }> {
  const { id } = await crearUsuarioDePrueba(username, CLAVE, rol);
  const http = agente();
  assert.equal((await login(http, username, CLAVE)).status, 200);
  return { http, id: id! };
}

/** Código `extensions.code` del primer error de una respuesta de /graphql. */
const codigo = (res: { body: { errors?: { extensions?: { code?: string } }[] } }) =>
  res.body.errors?.[0]?.extensions?.code;

const rolDe = async (id: number) =>
  (await db.query('SELECT rol FROM usuarios WHERE id = $1', [id])).rows[0].rol as string;

describe('Permisos', () => {
  before(prepararBase);
  after(async () => {
    delete process.env.ACCESO_ESTRICTO;
    await limpiarDatosDePrueba();
  });

  it('sólo un admin usa el panel', async () => {
    for (const rol of ['cliente', 'mozo', 'barista'] as const) {
      const { http, id } = await entrar(`sec_p_${rol}`, rol);
      // 040: la lista y el cambio de rol son `usuarios` y `cambiarRol`.
      assert.equal(codigo(await postGraphQL(http, CONSULTA_USUARIOS)), 'FORBIDDEN', `rol ${rol}`);
      const escalada = await postGraphQL(http, MUTACION_CAMBIAR_ROL, { usuarioId: String(id), rol: 'ADMIN' });
      assert.equal(codigo(escalada), 'FORBIDDEN', `rol ${rol}`);
      // 040 (CA-24): la prueba de conexión es la mutación probarConexion, con un host válido.
      const conexion = await postGraphQL(http, MUTACION_PROBAR_CONEXION, { host: '127.0.0.1' });
      assert.equal(conexion.body.errors?.[0]?.extensions?.code, 'FORBIDDEN', `rol ${rol}`);
      assert.equal(conexion.body.data ?? null, null, `rol ${rol}`);
      assert.equal(await rolDe(id), rol);
    }
    assert.equal(codigo(await postGraphQL(agente(), CONSULTA_USUARIOS)), 'UNAUTHENTICATED');
  });

  it('el admin no recibe hashes, valida los cambios y no cambia su propio rol', async () => {
    const admin = await entrar('sec_p_admin', 'admin');
    const otro = await entrar('sec_p_otro', 'cliente');
    // 040: `usuarios` y `cambiarRol`. Los casos que editaban contraseña o nombre de
    // usuario ajenos, o mandaban un objeto de cambios arbitrario, se eliminaron
    // (research R8, opción B): ver evidencia/administracion/migracion-rest.md.
    const lista = await postGraphQL(admin.http, CONSULTA_USUARIOS);
    assert.equal(lista.body.errors, undefined);
    assert.ok(Array.isArray(lista.body.data?.usuarios));
    assert.doesNotMatch(JSON.stringify(lista.body), /password|\$2[aby]\$/);

    const invalido = await postGraphQL(admin.http, MUTACION_CAMBIAR_ROL, { usuarioId: String(otro.id), rol: 'ROOT' });
    assert.equal(codigo(invalido), 'BAD_USER_INPUT');
    const propio = await postGraphQL(admin.http, MUTACION_CAMBIAR_ROL, { usuarioId: String(admin.id), rol: 'CLIENTE' });
    assert.equal(codigo(propio), 'FORBIDDEN');
    assert.equal(await rolDe(admin.id), 'admin');
    assert.equal(await rolDe(otro.id), 'cliente');

    const cambio = await postGraphQL(admin.http, MUTACION_CAMBIAR_ROL, { usuarioId: String(otro.id), rol: 'BARISTA' });
    assert.equal(cambio.body.errors, undefined);
    assert.deepEqual(cambio.body.data.cambiarRol, { id: String(otro.id), rol: 'BARISTA' });
    assert.doesNotMatch(JSON.stringify(cambio.body), /password|\$2[aby]\$/);
    assert.equal(await rolDe(otro.id), 'barista');
    // La sesión anterior del usuario modificado ya no vale.
    assert.equal((await yo(otro.http)).status, 401);
  });

  it('cambiar la contraseña exige la actual y cierra las otras sesiones', async () => {
    const { http } = await entrar('sec_p_clave', 'mozo');
    const otra = agente();
    await login(otra, 'sec_p_clave', CLAVE);
    const url = '/api/admin/cambiar-contrasena';

    assert.equal((await postConToken(http, url, { nueva: NUEVA })).status, 400);
    assert.equal((await postConToken(http, url, { actual: 'mala', nueva: NUEVA })).status, 403);
    assert.equal((await postConToken(http, url, { actual: CLAVE, nueva: 'corta' })).status, 400);

    const res = await postConToken(http, url, { actual: CLAVE, nueva: NUEVA });
    assert.equal(res.status, 200);
    assert.doesNotMatch(JSON.stringify(res.body), /password|\$2[aby]\$/);
    assert.equal((await yo(http)).status, 200);
    assert.equal((await yo(otra)).status, 401);
    assert.equal((await login(agente(), 'sec_p_clave', CLAVE)).status, 401);
    assert.equal((await login(agente(), 'sec_p_clave', NUEVA)).status, 200);
  });

  it('borrar reseñas exige rol admin', async () => {
    const { rows } = await db.query(
      'INSERT INTO comentarios (autor, texto, calificacion) VALUES ($1, $2, 5) RETURNING id',
      [MARCA_PRUEBA, 'reseña de prueba']
    );
    const url = `/api/comentarios/${rows[0].id}`;
    assert.equal((await deleteConToken(agente(), url)).status, 401);
    const cliente = await entrar('sec_p_res_c', 'cliente');
    assert.equal((await deleteConToken(cliente.http, url)).status, 403);
    const admin = await entrar('sec_p_res_a', 'admin');
    assert.equal((await deleteConToken(admin.http, url)).status, 200);
  });

  it('con acceso estricto impide ver y modificar pedidos ajenos (IDOR)', async () => {
    process.env.ACCESO_ESTRICTO = 'true';
    const ana = await entrar('sec_p_ana', 'cliente');
    const beto = await entrar('sec_p_beto', 'cliente');
    const mozo = await entrar('sec_p_sala', 'mozo');
    const admin = await entrar('sec_p_jefa', 'admin');
    const { id: productoId } = await productoPorNombre('Muffin de chocolate');

    const creado = await postConToken(ana.http, '/api/pedidos', {
      mesa: '4', cliente: MARCA_PRUEBA, items: [{ productoId, cantidad: 1 }],
      // El dueño sale de la sesión: este campo se ignora.
      usuarioId: beto.id, usuario_id: beto.id,
    });
    assert.equal(creado.status, 201);
    assert.equal(creado.body.usuario_id, ana.id);
    const url = `/api/pedidos/${creado.body.id}`;
    const ids = async (http: Agente, ruta = '/api/pedidos') =>
      (await http.get(ruta)).body.pedidos.map((p: Pedido) => p.id);

    assert.equal((await agente().get(url)).status, 401);
    assert.equal((await agente().get('/api/pedidos')).status, 401);
    assert.equal((await ana.http.get(url)).status, 200);
    assert.equal((await beto.http.get(url)).status, 404);
    assert.deepEqual(await ids(ana.http), [creado.body.id]);
    assert.deepEqual(await ids(beto.http), []);
    assert.deepEqual(await ids(beto.http, "/api/pedidos?mesa=' OR '1'='1"), []);
    assert.equal((await mozo.http.get(url)).status, 200);
    assert.ok((await ids(mozo.http)).includes(creado.body.id));

    const estado = { estado: 'listo' };
    assert.equal((await patchConToken(agente(), `${url}/estado`, estado)).status, 401);
    assert.equal((await patchConToken(ana.http, `${url}/estado`, estado)).status, 403);
    assert.equal((await patchConToken(mozo.http, `${url}/estado`, estado)).status, 200);

    // 040: la facturación es `resumenVentas`.
    assert.equal(codigo(await postGraphQL(agente(), CONSULTA_RESUMEN)), 'UNAUTHENTICATED');
    assert.equal(codigo(await postGraphQL(mozo.http, CONSULTA_RESUMEN)), 'FORBIDDEN');
    const resumen = await postGraphQL(admin.http, CONSULTA_RESUMEN);
    assert.equal(resumen.body.errors, undefined);
    assert.equal(typeof resumen.body.data.resumenVentas.facturacion, 'number');
  });

  it('las rutas REST de administración ya no existen (404)', async () => {
    // 040 (T066): GraphQL las reemplaza; con sesión admin y token CSRF responden 404.
    const { http, id } = await entrar('sec_p_rest', 'admin');
    const rutas = [
      '/api/admin/usuarios',
      '/api/reportes/facturacion',
      '/api/reportes/cantidad-vendida',
      '/api/reportes/mas-vendido',
      '/api/reportes/ticket-promedio',
      '/api/reportes/ventas-por-variedad?variedad=Brasil',
    ];
    for (const ruta of rutas) {
      assert.equal((await http.get(ruta)).status, 404, `GET ${ruta}`);
    }
    const put = await putConToken(http, `/api/admin/usuarios/${id}`, { rol: 'admin' });
    assert.equal(put.status, 404, 'PUT /api/admin/usuarios/:id');
  });
});
