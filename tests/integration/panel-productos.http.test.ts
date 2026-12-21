/**
 * 043 · US5: las rutas REST de productos ya no existen (CA-17, CA-18). Supertest sobre la app
 * real (`src/app.ts`), sin base de datos: el catálogo y la base son mocks, así que si una
 * ruta llegara a ejecutarse se vería en sus llamadas. Sigue los pasos de
 * `tests/helpers-imagenes.ts` para la sesión y el token CSRF.
 */
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { UPLOADS } = vi.hoisted(() => {
  const fs = process.getBuiltinModule('node:fs');
  const os = process.getBuiltinModule('node:os');
  const path = process.getBuiltinModule('node:path');
  const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'origen-panel-productos-'));
  process.env.UPLOADS_DIR = UPLOADS;
  return { UPLOADS };
});

vi.mock('../../src/db');
vi.mock('../../src/services/usuarios.service');
vi.mock('../../src/services/catalogo.service');

import fs from 'node:fs';

import * as db from '../../src/db';
import { reiniciarLimitesDeLogin } from '../../src/graphql/rate-limit-login';
import * as catalogo from '../../src/services/catalogo.service';
import * as usuarios from '../../src/services/usuarios.service';
import { agenteCon, cuentaDePrueba, tokenCsrf } from '../helpers-imagenes';

beforeEach(() => {
  reiniciarLimitesDeLogin();
  vi.clearAllMocks();
  vi.mocked(usuarios.autenticar).mockImplementation(cuentaDePrueba);
});

afterAll(() => {
  fs.rmSync(UPLOADS, { recursive: true, force: true });
});

/** Ninguna función del catálogo ni de la base se llamó. */
function nadaLlegoAlCatalogo(): void {
  for (const funcion of Object.values(catalogo)) {
    if (vi.isMockFunction(funcion)) expect(funcion).not.toHaveBeenCalled();
  }
  expect(db.query).not.toHaveBeenCalled();
}

describe('043 · US5: sin rutas REST de productos', () => {
  it.each(['/api/productos', '/api/productos/5', '/api/productos/variedades'])(
    'CA-17: GET %s responde 404',
    async (ruta) => {
      const agente = await agenteCon(null);

      const res = await agente.get(ruta);

      expect(res.status).toBe(404);
      nadaLlegoAlCatalogo();
    }
  );

  it.each([
    ['get', '/api/admin/productos'],
    ['post', '/api/admin/productos'],
    ['put', '/api/admin/productos/1'],
    ['delete', '/api/admin/productos/1'],
  ] as const)('CA-18: con sesión de admin y token CSRF, %s %s responde 404', async (metodo, ruta) => {
    const agente = await agenteCon('admin');
    const token = await tokenCsrf(agente);

    const res = await agente[metodo](ruta)
      .set('X-CSRF-Token', token)
      .send({ nombre: 'Alfajor de maicena', tipo: 'pasteleria', precio_base: 1800 });

    expect(res.status).toBe(404);
    nadaLlegoAlCatalogo();
  });
});
