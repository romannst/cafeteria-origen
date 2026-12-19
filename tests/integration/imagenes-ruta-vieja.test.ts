/** 042 · US4: la ruta vieja deja de existir y el tope ampliado vale solo para la nueva (CA-19, CA-20). */
import fs from 'node:fs';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { UPLOADS } = vi.hoisted(() => {
  // Sin top-level await (tsconfig usa commonjs): módulos de Node por getBuiltinModule.
  const fs = process.getBuiltinModule('node:fs');
  const os = process.getBuiltinModule('node:os');
  const path = process.getBuiltinModule('node:path');
  const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'origen-imagenes-ruta-vieja-'));
  process.env.UPLOADS_DIR = UPLOADS;
  return { UPLOADS };
});

vi.mock('../../src/services/usuarios.service');

import { reiniciarLimitesDeLogin } from '../../src/graphql/rate-limit-login';
import * as usuarios from '../../src/services/usuarios.service';
import { RUTA_VIEJA, agenteCon, archivosEn, cuentaDePrueba, subir } from '../helpers-imagenes';
import { aBase64, pngDePrueba } from '../helpers-png';

const MB = 1024 * 1024;

beforeEach(() => {
  reiniciarLimitesDeLogin();
  vi.mocked(usuarios.autenticar).mockImplementation(cuentaDePrueba);
});
afterAll(() => fs.rmSync(UPLOADS, { recursive: true, force: true }));

describe('Ruta vieja', () => {
  it('CA-19: con sesión admin, POST /api/admin/subir-archivo con un PNG válido responde 404 y no guarda nada', async () => {
    const antes = archivosEn(UPLOADS);
    const res = await subir(
      await agenteCon('admin'),
      { nombre: 'foto.png', contenidoBase64: aBase64(pngDePrueba()) },
      { ruta: RUTA_VIEJA }
    );

    expect(res.status).toBe(404);
    expect(res.body).toEqual({ error: 'Ruta no encontrada.' });
    expect(archivosEn(UPLOADS)).toEqual(antes);
  });
});

describe('Tope del cuerpo', () => {
  it('CA-20: un PNG válido de 1,5 MB se acepta en /api/admin/imagenes', async () => {
    const png = pngDePrueba({ tamano: 1.5 * MB });
    const res = await subir(await agenteCon('admin'), { nombre: 'grande.png', contenidoBase64: aBase64(png) });

    expect(res.status).toBe(200);
    expect(res.body.bytes).toBe(png.length);
  });

  it('CA-20: un cuerpo de más de 1 MB a /api/admin/subir-archivo y a /api/pedidos responde 413', async () => {
    const admin = await agenteCon('admin');
    const cuerpo = { nombre: 'grande.png', contenidoBase64: 'A'.repeat(1.1 * MB) };
    const antes = archivosEn(UPLOADS);

    for (const ruta of [RUTA_VIEJA, '/api/pedidos']) {
      const res = await subir(admin, cuerpo, { ruta });
      expect(res.status, ruta).toBe(413);
      expect(res.body, ruta).toEqual({ error: 'La solicitud es demasiado grande.' });
    }
    expect(archivosEn(UPLOADS)).toEqual(antes);
  });
});
