/** 042 · US1: la subida funciona en POST /api/admin/imagenes (CA-1 a CA-4). */
import fs from 'node:fs';
import path from 'node:path';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { UPLOADS, uuid } = vi.hoisted(() => {
  // Sin top-level await (tsconfig usa commonjs): módulos de Node por getBuiltinModule.
  const fs = process.getBuiltinModule('node:fs');
  const os = process.getBuiltinModule('node:os');
  const path = process.getBuiltinModule('node:path');
  const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'origen-imagenes-subida-'));
  process.env.UPLOADS_DIR = UPLOADS;
  // CA-3: si `fijo` tiene valor, `randomUUID` devuelve siempre ese.
  return { UPLOADS, uuid: { fijo: null as string | null } };
});

vi.mock('crypto', async (original) => {
  const real = await original<typeof import('crypto')>();
  const randomUUID = () => uuid.fijo ?? real.randomUUID();
  return { ...real, default: { ...real, randomUUID }, randomUUID };
});
vi.mock('../../src/services/usuarios.service');

import { reiniciarLimitesDeLogin } from '../../src/graphql/rate-limit-login';
import * as usuarios from '../../src/services/usuarios.service';
import { agenteCon, archivosEn, cuentaDePrueba, subir } from '../helpers-imagenes';
import { aBase64, pngDePrueba } from '../helpers-png';

const UUID_PNG = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}\.png$/;

beforeEach(() => {
  reiniciarLimitesDeLogin();
  uuid.fijo = null;
  vi.mocked(usuarios.autenticar).mockImplementation(cuentaDePrueba);
});
afterAll(() => fs.rmSync(UPLOADS, { recursive: true, force: true }));

describe('POST /api/admin/imagenes con sesión admin y token válido', () => {
  it('CA-1: un PNG válido responde 200 con mensaje, url y bytes igual al largo del PNG', async () => {
    const png = pngDePrueba();
    const res = await subir(await agenteCon('admin'), { nombre: 'foto.png', contenidoBase64: aBase64(png) });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ mensaje: 'Archivo subido.', url: expect.stringMatching(/^\/uploads\//), bytes: png.length });
  });

  it('CA-2: el nombre en disco es un UUID .png generado por el servidor, sin nada del nombre enviado', async () => {
    const antes = archivosEn(UPLOADS);
    const res = await subir(await agenteCon('admin'), {
      nombre: 'vacaciones-en-la-playa.png',
      contenidoBase64: aBase64(pngDePrueba()),
    });

    expect(res.status).toBe(200);
    const nombre = path.posix.basename(res.body.url);
    expect(res.body.url).toBe(`/uploads/${nombre}`);
    expect(nombre).toMatch(UUID_PNG);
    expect(res.body.url).not.toMatch(/vacaciones|playa/);
    expect(archivosEn(UPLOADS)).toEqual([...antes, nombre].sort());
  });

  it('CA-3: dos subidas iguales dan dos url distintas y dos archivos', async () => {
    const admin = await agenteCon('admin');
    const cuerpo = { nombre: 'foto.png', contenidoBase64: aBase64(pngDePrueba()) };
    const antes = archivosEn(UPLOADS);

    const primera = await subir(admin, cuerpo);
    const segunda = await subir(admin, cuerpo);

    expect(primera.status).toBe(200);
    expect(segunda.status).toBe(200);
    expect(primera.body.url).not.toBe(segunda.body.url);
    expect(archivosEn(UPLOADS)).toHaveLength(antes.length + 2);
  });

  it('CA-3: con el mismo UUID, la segunda subida responde 500 genérico y no reemplaza el primer archivo', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const admin = await agenteCon('admin');
    uuid.fijo = '00000000-0000-4000-8000-000000000042';
    const original = pngDePrueba({ tipoColor: 6 });
    const otra = pngDePrueba({ tipoColor: 2 });

    const primera = await subir(admin, { nombre: 'foto.png', contenidoBase64: aBase64(original) });
    expect(primera.status).toBe(200);
    expect(primera.body.url).toBe(`/uploads/${uuid.fijo}.png`);

    const segunda = await subir(admin, { nombre: 'foto.png', contenidoBase64: aBase64(otra) });
    expect(segunda.status).toBe(500);
    expect(segunda.body).toEqual({ error: 'Error interno del servidor.' });
    expect(fs.readFileSync(path.join(UPLOADS, `${uuid.fijo}.png`)).equals(original)).toBe(true);
    vi.mocked(console.error).mockRestore();
  });

  it('CA-4: cualquier visitante, sin sesión, recibe la imagen con nosniff y CSP sandbox', async () => {
    const png = pngDePrueba();
    const subida = await subir(await agenteCon('admin'), { nombre: 'foto.png', contenidoBase64: aBase64(png) });
    expect(subida.status).toBe(200);

    const res = await (await agenteCon(null)).get(subida.body.url).buffer(true);
    expect(res.status).toBe(200);
    expect(res.headers['content-type']).toBe('image/png');
    expect(res.headers['x-content-type-options']).toBe('nosniff');
    expect(res.headers['content-security-policy']).toBe('sandbox');
    expect(Buffer.from(res.body).equals(png)).toBe(true);
  });
});
