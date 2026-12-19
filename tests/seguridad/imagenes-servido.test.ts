/**
 * 042 · US6: lo que ya estaba en la carpeta de imágenes no se ejecuta (CA-25). Test de
 * conservación: fija cómo se sirve /uploads (FR-005).
 */
import { randomUUID } from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, describe, expect, it, vi } from 'vitest';

const { UPLOADS } = vi.hoisted(() => {
  // Sin top-level await (tsconfig usa commonjs): módulos de Node por getBuiltinModule.
  const fs = process.getBuiltinModule('node:fs');
  const os = process.getBuiltinModule('node:os');
  const path = process.getBuiltinModule('node:path');
  const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'origen-imagenes-servido-'));
  process.env.UPLOADS_DIR = UPLOADS;
  return { UPLOADS };
});

vi.mock('../../src/services/usuarios.service');

import { agenteCon } from '../helpers-imagenes';

afterAll(() => fs.rmSync(UPLOADS, { recursive: true, force: true }));

describe('GET /uploads', () => {
  it('CA-25: un .html que ya estaba en la carpeta se entrega como descarga, aislado y con nosniff', async () => {
    const nombre = `${randomUUID()}.html`;
    fs.writeFileSync(path.join(UPLOADS, nombre), '<script>alert(1)</script>', { flag: 'wx' });

    const res = await (await agenteCon(null)).get(`/uploads/${nombre}`);

    expect(res.status).toBe(200);
    expect(res.headers['content-disposition']).toBe('attachment');
    expect(res.headers['content-security-policy']).toBe('sandbox');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
  });
});
