/**
 * 042 · US5: el formulario "Subir imagen" del panel usa la ruta nueva (CA-21 a CA-24).
 *
 * Como `admin-panel.test.ts`, lee `src/public/js/admin.js` como texto: Vitest corre sin DOM
 * (research R9). Se extrae el cuerpo de cada función por llaves balanceadas.
 */
import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';

const RAIZ = path.resolve(__dirname, '../../..');
const ADMIN_JS = fs.readFileSync(path.join(RAIZ, 'src/public/js/admin.js'), 'utf8');

/** Cuerpo (entre llaves, inclusive) de `function nombre(...) { ... }` en admin.js. */
function cuerpoDe(nombre: string): string {
  const inicio = new RegExp(`function\\s+${nombre}\\s*\\([^)]*\\)\\s*\\{`).exec(ADMIN_JS);
  if (!inicio) throw new Error(`admin.js no declara la función ${nombre}`);
  const apertura = inicio.index + inicio[0].length - 1;
  let nivel = 0;
  for (let i = apertura; i < ADMIN_JS.length; i++) {
    if (ADMIN_JS[i] === '{') nivel++;
    else if (ADMIN_JS[i] === '}' && --nivel === 0) return ADMIN_JS.slice(apertura, i + 1);
  }
  throw new Error(`la función ${nombre} no cierra sus llaves`);
}

describe('Formulario "Subir imagen"', () => {
  it('CA-21: subirArchivo llama postJSON(\'/admin/imagenes\', …) y admin.js ya no menciona subir-archivo', () => {
    expect(cuerpoDe('subirArchivo')).toMatch(/postJSON\(\s*'\/admin\/imagenes'\s*,/);
    expect(ADMIN_JS).not.toMatch(/subir-archivo/);
  });

  it('CA-21: postJSON pasa por api(), que agrega X-CSRF-Token en los métodos que no son GET', () => {
    expect(cuerpoDe('postJSON')).toMatch(/return\s+api\(\s*url\s*,\s*\{[^}]*method:\s*'POST'/);
    const api = cuerpoDe('api');
    expect(api).toMatch(/\['GET',\s*'HEAD',\s*'OPTIONS'\]\.indexOf\(metodo\)\s*===\s*-1/);
    expect(api).toMatch(/fetch\(API \+ '\/csrf-token'\)/);
    expect(api).toMatch(/'X-CSRF-Token':\s*data\.token/);
  });

  it('CA-21: si la subida sale bien, muestra la url devuelta', () => {
    expect(cuerpoDe('subirArchivo')).toMatch(/feedback\(caja,\s*'Archivo subido a ' \+ resp\.data\.url,\s*true\)/);
  });

  it('CA-22: si !resp.ok, muestra el error del servidor con feedback(…, false)', () => {
    const cuerpo = cuerpoDe('subirArchivo');
    expect(cuerpo).toMatch(
      /if \(!resp\.ok\) \{\s*feedback\(caja,[^;]*resp\.data\.error[^;]*,\s*false\);\s*return;\s*\}/
    );
  });

  it('CA-23: sin archivo, avisa "Elegí un archivo primero." y sale antes de new FileReader()', () => {
    const cuerpo = cuerpoDe('subirArchivo');
    const aviso = /if \(!input\.files \|\| !input\.files\[0\]\) \{\s*feedback\(caja, 'Elegí un archivo primero\.', false\);\s*return;\s*\}/.exec(cuerpo);
    expect(aviso).not.toBeNull();
    expect(aviso!.index).toBeLessThan(cuerpo.indexOf('new FileReader()'));
  });

  it('CA-24: feedback asigna textContent y admin.js no usa innerHTML', () => {
    const cuerpo = cuerpoDe('feedback');
    expect(cuerpo).toMatch(/el\.textContent\s*=\s*mensaje;/);
    expect(ADMIN_JS).not.toMatch(/innerHTML|outerHTML|insertAdjacentHTML|document\.write/);
  });
});
