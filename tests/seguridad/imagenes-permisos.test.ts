/**
 * 042 · US3: solo un admin, y solo desde el propio sitio (CA-13 a CA-18). Test de
 * conservación (research R6): orden real de los controles, tope del cuerpo → CSRF →
 * sesión → rol → validación del archivo. En ningún caso se guarda nada.
 */
import fs from 'node:fs';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { UPLOADS } = vi.hoisted(() => {
  // Sin top-level await (tsconfig usa commonjs): módulos de Node por getBuiltinModule.
  const fs = process.getBuiltinModule('node:fs');
  const os = process.getBuiltinModule('node:os');
  const path = process.getBuiltinModule('node:path');
  const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'origen-imagenes-permisos-'));
  process.env.UPLOADS_DIR = UPLOADS;
  return { UPLOADS };
});

vi.mock('../../src/services/usuarios.service');

import { reiniciarLimitesDeLogin } from '../../src/graphql/rate-limit-login';
import * as usuarios from '../../src/services/usuarios.service';
import type { Rol } from '../../src/tipos';
import {
  agenteCon,
  archivosEn,
  cuentaDePrueba,
  iniciarSesion,
  subir,
  tokenCsrf,
  type Agente,
  type OpcionesSubida,
} from '../helpers-imagenes';
import { aBase64, pngDePrueba } from '../helpers-png';

const SIN_SESION = { estado: 401, error: 'Necesitás iniciar sesión.' };
const SIN_PERMISO = { estado: 403, error: 'No tenés permisos para esta operación.' };
const TOKEN_INVALIDO = { estado: 403, error: 'Token CSRF inválido o ausente.' };
const OTRO_ORIGEN = { estado: 403, error: 'Origen de petición no permitido.' };

const PNG_VALIDO = { nombre: 'foto.png', contenidoBase64: aBase64(pngDePrueba()) };
const ARCHIVO_INVALIDO = {
  nombre: 'prueba.html',
  contenidoBase64: aBase64(Buffer.from('<script>alert(1)</script>')),
};

beforeEach(() => {
  reiniciarLimitesDeLogin();
  vi.mocked(usuarios.autenticar).mockImplementation(cuentaDePrueba);
});
afterAll(() => fs.rmSync(UPLOADS, { recursive: true, force: true }));

async function rechazada(
  agente: Agente,
  cuerpo: object,
  esperado: { estado: number; error: string },
  opciones: OpcionesSubida = {},
  caso = ''
) {
  const antes = archivosEn(UPLOADS);
  const res = await subir(agente, cuerpo, opciones);
  expect(res.status, caso).toBe(esperado.estado);
  expect(res.body, caso).toEqual({ error: esperado.error });
  expect(archivosEn(UPLOADS), caso).toEqual(antes);
}

/** Los rechazos de CA-13 a CA-17, para repetirlos con un archivo inválido en CA-18. */
async function rechazosDePermisoYToken(cuerpo: object) {
  const visitante = await agenteCon(null);
  await rechazada(visitante, cuerpo, SIN_SESION, { token: await tokenCsrf(visitante) }, 'sin sesión');

  for (const rol of ['cliente', 'mozo', 'barista'] satisfies Rol[]) {
    await rechazada(await agenteCon(rol), cuerpo, SIN_PERMISO, {}, rol);
  }

  const admin = await agenteCon('admin');
  await rechazada(admin, cuerpo, TOKEN_INVALIDO, { token: null }, 'admin sin token');
  await rechazada(admin, cuerpo, TOKEN_INVALIDO, { token: 'zz' }, 'admin con token zz');

  const previo = await agenteCon(null);
  const tokenDeVisitante = await tokenCsrf(previo);
  await iniciarSesion(previo, 'admin');
  await rechazada(previo, cuerpo, TOKEN_INVALIDO, { token: tokenDeVisitante }, 'token previo al login');

  await rechazada(admin, cuerpo, OTRO_ORIGEN, { origen: 'https://otro.example' }, 'otro origen');
}

describe('Sesión y rol', () => {
  it('CA-13: sin sesión y con token de visitante responde 401', async () => {
    const visitante = await agenteCon(null);
    await rechazada(visitante, PNG_VALIDO, SIN_SESION, { token: await tokenCsrf(visitante) });
  });

  it('CA-14: cliente, mozo y barista reciben 403 "No tenés permisos para esta operación."', async () => {
    for (const rol of ['cliente', 'mozo', 'barista'] satisfies Rol[]) {
      await rechazada(await agenteCon(rol), PNG_VALIDO, SIN_PERMISO, {}, rol);
    }
  });
});

describe('Token anti-CSRF y origen', () => {
  it('CA-15: admin sin token o con token "zz" recibe 403 "Token CSRF inválido o ausente."', async () => {
    const admin = await agenteCon('admin');
    await rechazada(admin, PNG_VALIDO, TOKEN_INVALIDO, { token: null }, 'sin token');
    await rechazada(admin, PNG_VALIDO, TOKEN_INVALIDO, { token: 'zz' }, 'token zz');
  });

  it('CA-16: el token pedido antes del login da 403; el pedido después llega a la validación', async () => {
    const agente = await agenteCon(null);
    const antesDelLogin = await tokenCsrf(agente);
    await iniciarSesion(agente, 'admin');

    await rechazada(agente, PNG_VALIDO, TOKEN_INVALIDO, { token: antesDelLogin });

    const despuesDelLogin = await tokenCsrf(agente);
    expect(despuesDelLogin).not.toBe(antesDelLogin);
    await rechazada(
      agente,
      ARCHIVO_INVALIDO,
      { estado: 400, error: 'Sólo se aceptan PNG de hasta 2 MB.' },
      { token: despuesDelLogin }
    );
  });

  it('CA-17: con Origin de otro sitio responde 403 "Origen de petición no permitido."', async () => {
    await rechazada(await agenteCon('admin'), PNG_VALIDO, OTRO_ORIGEN, { origen: 'https://otro.example' });
  });
});

describe('Orden de los controles', () => {
  it('CA-18: con un archivo inválido, los casos de CA-13 a CA-17 siguen dando 401/403, nunca 400', async () => {
    await rechazosDePermisoYToken(ARCHIVO_INVALIDO);
  });
});
