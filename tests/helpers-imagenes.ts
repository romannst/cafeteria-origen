/**
 * 042 · helpers para probar la subida de imágenes con Supertest sobre la app real
 * (`src/app.ts`), sin base de datos. Siguen a `tests/integration/sesion-http.test.ts`.
 *
 *   agenteCon(rol | null)          agente con sesión del rol (login por POST /graphql) o sin sesión
 *   iniciarSesion(agente, rol)     login en un agente que ya existe (token pedido antes del login)
 *   tokenCsrf(agente)              token de GET /api/csrf-token para la sesión (o visitante) del agente
 *   subir(agente, cuerpo, opc.)    POST a la ruta de subida con X-CSRF-Token y, si se pide, Origin
 *   archivosEn(dir)                archivos de la carpeta, ordenados ([] si no existe)
 *   cuentaDePrueba(usuario, clave) implementación para el mock de `usuarios.autenticar`
 *
 * `vi.hoisted` y `vi.mock` no se pueden compartir desde un helper: cada archivo de test
 * tiene que hacer por su cuenta, en este orden,
 *
 *   1. fijar `process.env.UPLOADS_DIR` a una carpeta de `fs.mkdtempSync` dentro de
 *      `vi.hoisted`, antes de importar la app (`config.uploadsDir` lee la variable al
 *      importarse). `vi.hoisted` corre antes de los `import` y el tsconfig es commonjs (sin
 *      top-level await), así que los módulos de Node se toman con `process.getBuiltinModule`:
 *
 *        const { UPLOADS } = vi.hoisted(() => {
 *          const fs = process.getBuiltinModule('node:fs');
 *          const os = process.getBuiltinModule('node:os');
 *          const path = process.getBuiltinModule('node:path');
 *          const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'origen-imagenes-'));
 *          process.env.UPLOADS_DIR = UPLOADS;
 *          return { UPLOADS };
 *        });
 *
 *   2. `vi.mock('../../src/services/usuarios.service')` y, en `beforeEach`,
 *      `vi.mocked(usuarios.autenticar).mockImplementation(cuentaDePrueba)`;
 *   3. llamar `reiniciarLimitesDeLogin()` en `beforeEach`, para que los logins repetidos no
 *      choquen con el límite de intentos;
 *   4. borrar la carpeta en `afterAll` (`fs.rmSync(UPLOADS, { recursive: true, force: true })`).
 *
 * Este archivo importa la app: se tiene que importar después del paso 1, lo que pasa solo
 * porque Vitest sube `vi.hoisted` y `vi.mock` por encima de los `import`.
 */
import fs from 'node:fs';
import request from 'supertest';

import app from '../src/app';
import type { Rol, UsuarioPublico } from '../src/tipos';
import { LOGIN } from './helpers-graphql';

export type Agente = ReturnType<typeof request.agent>;

export const RUTA_IMAGENES = '/api/admin/imagenes';
export const RUTA_VIEJA = '/api/admin/subir-archivo';
export const CLAVE_PRUEBA = 'Clave_Imagenes_2024!';

const ROLES: readonly Rol[] = ['admin', 'barista', 'mozo', 'cliente'];
const ID_DE: Record<Rol, number> = { admin: 1, barista: 2, mozo: 3, cliente: 4 };

/** Cuenta `<rol>_prueba` con la clave `CLAVE_PRUEBA`, para el mock de `usuarios.autenticar`. */
export async function cuentaDePrueba(usuario: string, contrasena: string): Promise<UsuarioPublico | null> {
  const rol = ROLES.find((r) => usuario === `${r}_prueba`);
  if (!rol || contrasena !== CLAVE_PRUEBA) return null;
  return { id: ID_DE[rol], username: usuario, rol, nombre: `Usuario ${rol}`, creado_en: new Date() };
}

/** Inicia sesión por GraphQL en un agente que ya existe (CA-16) y verifica que entró. */
export async function iniciarSesion(agente: Agente, rol: Rol): Promise<void> {
  const res = await agente
    .post('/graphql')
    .send({ query: LOGIN, variables: { usuario: `${rol}_prueba`, contrasena: CLAVE_PRUEBA } });
  if (res.body?.data?.login?.usuario !== `${rol}_prueba`) {
    throw new Error(`No se pudo iniciar sesión como ${rol}: ${JSON.stringify(res.body)}`);
  }
}

/** Agente sobre la app real; con rol, ya con la sesión iniciada. */
export async function agenteCon(rol: Rol | null): Promise<Agente> {
  const agente = request.agent(app);
  if (rol !== null) await iniciarSesion(agente, rol);
  return agente;
}

export async function tokenCsrf(agente: Agente): Promise<string> {
  const res = await agente.get('/api/csrf-token');
  if (res.status !== 200 || typeof res.body?.token !== 'string') {
    throw new Error(`No se pudo obtener el token CSRF (${res.status}).`);
  }
  return res.body.token;
}

export interface OpcionesSubida {
  /** Por defecto `RUTA_IMAGENES`. */
  ruta?: string;
  /** `undefined`: pide uno nuevo con `tokenCsrf`; `null`: no manda la cabecera. */
  token?: string | null;
  /** Valor de la cabecera `Origin`, si se quiere mandar. */
  origen?: string;
}

export async function subir(agente: Agente, cuerpo: unknown, opciones: OpcionesSubida = {}) {
  const { ruta = RUTA_IMAGENES, origen } = opciones;
  const token = opciones.token === undefined ? await tokenCsrf(agente) : opciones.token;
  let pedido = agente.post(ruta);
  if (token !== null) pedido = pedido.set('X-CSRF-Token', token);
  if (origen !== undefined) pedido = pedido.set('Origin', origen);
  return pedido.send(cuerpo as object);
}

export function archivosEn(dir: string): string[] {
  return fs.existsSync(dir) ? fs.readdirSync(dir).sort() : [];
}
