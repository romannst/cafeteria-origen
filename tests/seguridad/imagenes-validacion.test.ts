/**
 * 042 · US2: solo se aceptan PNG válidos (CA-5 a CA-12). Test de conservación: fija la
 * validación que ya existe (FR-004, research R6). Cada rechazo verifica 400, el mensaje de
 * `contracts/imagenes.http.md` y que la carpeta de imágenes no cambió.
 */
import fs from 'node:fs';
import { afterAll, beforeEach, describe, expect, it, vi } from 'vitest';

const { UPLOADS } = vi.hoisted(() => {
  // Sin top-level await (tsconfig usa commonjs): módulos de Node por getBuiltinModule.
  const fs = process.getBuiltinModule('node:fs');
  const os = process.getBuiltinModule('node:os');
  const path = process.getBuiltinModule('node:path');
  const UPLOADS = fs.mkdtempSync(path.join(os.tmpdir(), 'origen-imagenes-validacion-'));
  process.env.UPLOADS_DIR = UPLOADS;
  return { UPLOADS };
});

vi.mock('../../src/services/usuarios.service');

import { reiniciarLimitesDeLogin } from '../../src/graphql/rate-limit-login';
import * as usuarios from '../../src/services/usuarios.service';
import { agenteCon, archivosEn, cuentaDePrueba, subir, type Agente } from '../helpers-imagenes';
import { FIRMA_PNG, aBase64, pngDePrueba } from '../helpers-png';

const FALTA = 'Falta el archivo.';
const NOMBRE_O_LARGO = 'Sólo se aceptan PNG de hasta 2 MB.';
const PNG_INVALIDO = 'Sólo se aceptan PNG válidos de hasta 2 MB.';
const MENSAJES_FIJOS = [FALTA, NOMBRE_O_LARGO, PNG_INVALIDO];
const DOS_MB = 2 * 1024 * 1024;
const VALIDO = aBase64(pngDePrueba());

let admin: Agente;

beforeEach(async () => {
  reiniciarLimitesDeLogin();
  vi.mocked(usuarios.autenticar).mockImplementation(cuentaDePrueba);
  admin = await agenteCon('admin');
});
afterAll(() => fs.rmSync(UPLOADS, { recursive: true, force: true }));

async function rechaza(cuerpo: Record<string, unknown>, mensaje: string, caso: string) {
  const antes = archivosEn(UPLOADS);
  const res = await subir(admin, cuerpo);
  expect(res.status, caso).toBe(400);
  expect(res.body, caso).toEqual({ error: mensaje });
  expect(archivosEn(UPLOADS), caso).toEqual(antes);
  return res;
}

async function acepta(cuerpo: Record<string, unknown>, caso: string) {
  const res = await subir(admin, cuerpo);
  expect(res.status, caso).toBe(200);
  expect(res.body.url, caso).toMatch(/^\/uploads\/[0-9a-f-]{36}\.png$/);
}

function conByteAlterado(png: Buffer): Buffer {
  const copia = Buffer.from(png);
  copia[copia.length - 1] ^= 1;
  return copia;
}

describe('Pedido incompleto', () => {
  it('CA-5: sin nombre, sin contenidoBase64 o con los dos vacíos responde "Falta el archivo."', async () => {
    await rechaza({ contenidoBase64: VALIDO }, FALTA, 'sin nombre');
    await rechaza({ nombre: 'foto.png' }, FALTA, 'sin contenido');
    await rechaza({ nombre: '', contenidoBase64: '' }, FALTA, 'vacíos');
  });
});

describe('Nombre', () => {
  it('CA-6: un nombre que no termina en .png se rechaza', async () => {
    await rechaza({ nombre: 'prueba.html', contenidoBase64: VALIDO }, NOMBRE_O_LARGO, 'prueba.html');
    await rechaza({ nombre: 'foto.jpg', contenidoBase64: VALIDO }, NOMBRE_O_LARGO, 'foto.jpg');
  });

  it('CA-7: un nombre con ruta o de más de 120 caracteres se rechaza; 120 se acepta', async () => {
    await rechaza({ nombre: '../../foto.png', contenidoBase64: VALIDO }, NOMBRE_O_LARGO, '../../foto.png');
    await rechaza({ nombre: '..\\fuera.png', contenidoBase64: VALIDO }, NOMBRE_O_LARGO, '..\\fuera.png');
    await rechaza({ nombre: '/tmp/foto.png', contenidoBase64: VALIDO }, NOMBRE_O_LARGO, '/tmp/foto.png');
    await rechaza({ nombre: `${'x'.repeat(117)}.png`, contenidoBase64: VALIDO }, PNG_INVALIDO, '121 caracteres');
    await acepta({ nombre: `${'x'.repeat(116)}.png`, contenidoBase64: VALIDO }, '120 caracteres');
  });
});

describe('Contenido', () => {
  it('CA-8: un contenido que no es base64 estricto se rechaza', async () => {
    await rechaza({ nombre: 'foto.png', contenidoBase64: '%%%=' }, PNG_INVALIDO, '%%%=');
    await rechaza({ nombre: 'foto.png', contenidoBase64: `${VALIDO.slice(0, 8)} ${VALIDO.slice(8)}` }, PNG_INVALIDO, 'con espacios');
    await rechaza({ nombre: 'foto.png', contenidoBase64: `data:image/png;base64,${VALIDO}` }, PNG_INVALIDO, 'prefijo data:');
  });

  it('CA-9: texto, HTML, solo la firma o un PNG con un byte alterado se rechazan', async () => {
    const casos: Record<string, Buffer> = {
      texto: Buffer.from('esto no es una imagen'),
      html: Buffer.from('<p>No es una imagen</p><script>alert(1)</script>'),
      'solo la firma': FIRMA_PNG,
      'byte alterado': conByteAlterado(pngDePrueba()),
    };
    for (const [caso, datos] of Object.entries(casos)) {
      await rechaza({ nombre: 'foto.png', contenidoBase64: aBase64(datos) }, PNG_INVALIDO, caso);
    }
  });

  it('CA-10: un PNG de 2 MB + 1 byte se rechaza; uno de exactamente 2 MB se acepta', async () => {
    await rechaza({ nombre: 'foto.png', contenidoBase64: aBase64(pngDePrueba({ tamano: DOS_MB + 1 })) }, PNG_INVALIDO, '2 MB + 1');
    await acepta({ nombre: 'foto.png', contenidoBase64: aBase64(pngDePrueba({ tamano: DOS_MB })) }, '2 MB');
  });

  it('CA-11: cada regla de "Contenido PNG aceptado" rechaza su caso; 4096×1 y 1×4096 se aceptan', async () => {
    const casos: Record<string, Buffer> = {
      '4097 de ancho': pngDePrueba({ ancho: 4097 }),
      '4097 de alto': pngDePrueba({ alto: 4097 }),
      '4096×4096 RGB (más de 16 MB descomprimido)': pngDePrueba({ ancho: 4096, alto: 4096, tipoColor: 2 }),
      grises: pngDePrueba({ tipoColor: 0 }),
      paleta: pngDePrueba({ tipoColor: 3 }),
      '16 bits': pngDePrueba({ profundidad: 16 }),
      entrelazado: pngDePrueba({ entrelazado: 1 }),
      'bytes después de IEND': pngDePrueba({ despuesDeIend: Buffer.from('<script>') }),
      'bloque tEXt': pngDePrueba({ bloqueExtra: { tipo: 'tEXt', datos: Buffer.from('Comment\0hola') } }),
    };
    for (const [caso, datos] of Object.entries(casos)) {
      await rechaza({ nombre: 'foto.png', contenidoBase64: aBase64(datos) }, PNG_INVALIDO, caso);
    }
    await acepta({ nombre: 'ancho.png', contenidoBase64: aBase64(pngDePrueba({ ancho: 4096, alto: 1 })) }, '4096×1');
    await acepta({ nombre: 'alto.png', contenidoBase64: aBase64(pngDePrueba({ ancho: 1, alto: 4096 })) }, '1×4096');
  });
});

describe('Mensajes de error', () => {
  it('CA-12: ningún error repite el nombre ni el contenido enviados', async () => {
    const html = aBase64(Buffer.from('<img src=x onerror=alert(1)>'));
    const casos: Record<string, unknown>[] = [
      { nombre: '<b>marca-nombre</b>.html', contenidoBase64: VALIDO },
      { nombre: '../marca-ruta.png', contenidoBase64: VALIDO },
      { nombre: 'marca-contenido.png', contenidoBase64: html },
      { nombre: 'marca-base64.png', contenidoBase64: '%%%marca%%%=' },
      { nombre: 'marca-vacio.png', contenidoBase64: '' },
    ];
    for (const cuerpo of casos) {
      const antes = archivosEn(UPLOADS);
      const res = await subir(admin, cuerpo);
      const caso = String(cuerpo.nombre);
      expect(res.status, caso).toBe(400);
      expect(MENSAJES_FIJOS, caso).toContain(res.body.error);
      expect(res.text, caso).not.toMatch(/marca|<|onerror/);
      if (cuerpo.contenidoBase64) expect(res.text, caso).not.toContain(String(cuerpo.contenidoBase64));
      expect(archivosEn(UPLOADS), caso).toEqual(antes);
    }
  });
});
