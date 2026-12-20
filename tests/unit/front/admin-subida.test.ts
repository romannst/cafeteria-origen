/**
 * 042 · US5: el formulario "Subir imagen" del panel sube con `subirImagen` (CA-21 a CA-24).
 * Contrato: specs/042-imagenes/contracts/cliente-subida.md ("Uso en el panel").
 *
 * Vitest corre sin DOM (research R9), así que `src/public/js/admin.js` se ejecuta en un
 * contexto `vm` con un `document` mínimo: cada selector devuelve un elemento falso que
 * guarda sus listeners, su `className` y su `textContent`. `FileReader`, `subirImagen`,
 * `consultar` y `fetch` son falsos y registran sus llamadas. Los tests disparan el `submit`
 * de `#form-upload` y miran lo que hace el panel: a quién le pasa el archivo y qué muestra.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

import { describe, expect, it } from 'vitest';

const CODIGO = readFileSync(join(__dirname, '..', '..', '..', 'src', 'public', 'js', 'admin.js'), 'utf8');

type Listener = (evento: { preventDefault: () => void; target?: unknown }) => void;

interface ArchivoFalso {
  name: string;
  contenidoBase64: string;
}

/** Elemento del DOM falso. Asignar `innerHTML` queda registrado: el panel no debe hacerlo. */
class ElementoFalso {
  className = '';
  textContent = '';
  value = '';
  files: ArchivoFalso[] | null = null;
  usoInnerHTML = false;
  readonly listeners: Record<string, Listener> = {};
  readonly classList = { add() {}, remove() {}, toggle() {}, contains: () => false };

  set innerHTML(_html: string) {
    this.usoInnerHTML = true;
  }

  addEventListener(tipo: string, listener: Listener): void {
    this.listeners[tipo] = listener;
  }

  setAttribute(): void {}
  getAttribute(): null {
    return null;
  }
  reset(): void {}
}

interface Panel {
  elemento: (selector: string) => ElementoFalso;
  enviarFormulario: () => Promise<void>;
  subidas: Array<[string, string]>;
  fetchs: string[];
  lectores: number;
}

/** Espera a que se resuelvan las promesas pendientes del panel. */
function vaciarPromesas(): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, 0));
}

/**
 * Carga admin.js con el DOM falso. `archivo` es lo que el usuario eligió (o `null`) y
 * `respuesta` lo que devuelve `subirImagen`.
 */
function cargarPanel(archivo: ArchivoFalso | null, respuesta: () => Promise<unknown>): Panel {
  const elementos = new Map<string, ElementoFalso>();
  const elemento = (selector: string): ElementoFalso => {
    let el = elementos.get(selector);
    if (!el) {
      el = new ElementoFalso();
      elementos.set(selector, el);
    }
    return el;
  };

  const panel: Panel = {
    elemento,
    subidas: [],
    fetchs: [],
    lectores: 0,
    enviarFormulario: async () => {
      const enviar = elemento('#form-upload').listeners.submit;
      if (!enviar) throw new Error('admin.js no escucha el submit de #form-upload');
      enviar({ preventDefault() {} });
      await vaciarPromesas();
    },
  };

  class FileReaderFalso {
    result: string | null = null;
    onload: (() => void) | null = null;
    constructor() {
      panel.lectores++;
    }
    readAsDataURL(leido: ArchivoFalso): void {
      this.result = 'data:image/png;base64,' + leido.contenidoBase64;
      setTimeout(() => this.onload?.(), 0);
    }
  }

  const global: Record<string, unknown> = {
    document: {
      readyState: 'complete',
      querySelector: elemento,
      querySelectorAll: () => [],
      createElement: () => new ElementoFalso(),
      addEventListener() {},
    },
    location: { search: '' },
    URLSearchParams,
    FileReader: FileReaderFalso,
    // Sin sesión al cargar: el panel se queda en el login hasta que el test envía el formulario.
    consultar: () => Promise.resolve({ yo: null }),
    subirImagen: (nombre: string, contenidoBase64: string) => {
      panel.subidas.push([nombre, contenidoBase64]);
      return respuesta();
    },
    // La subida no debe hacer fetch desde admin.js: queda pendiente para no responder nada.
    fetch: (url: string) => {
      panel.fetchs.push(url);
      return new Promise(() => {});
    },
    setTimeout,
    Promise,
    JSON,
    Error,
  };
  global.window = global;

  if (archivo) elemento('#archivo-subida').files = [archivo];
  vm.runInContext(CODIGO, vm.createContext(global));
  return panel;
}

const PNG: ArchivoFalso = { name: 'foto.png', contenidoBase64: 'iVBORw0KGgoAAAANSUhEUg==' };

/** Error como el que rechaza `subirImagen` (contracts/cliente-subida.md, "Errores"). */
function errorDeSubida(codigo: string, mensaje: string): Error {
  const err = new Error(mensaje) as Error & { codigo: string; errores: unknown[] };
  err.name = 'ErrorGraphQL';
  err.codigo = codigo;
  err.errores = [];
  return err;
}

describe('Formulario "Subir imagen"', () => {
  it('CA-21: le pasa a subirImagen el nombre del archivo y el base64 sin el prefijo data:', async () => {
    const panel = cargarPanel(PNG, () => Promise.resolve({ url: '/uploads/3f2b.png' }));

    await panel.enviarFormulario();

    expect(panel.subidas).toEqual([[PNG.name, PNG.contenidoBase64]]);
  });

  it('CA-21: la subida no hace fetch desde admin.js (lo hace graphql.js)', async () => {
    const panel = cargarPanel(PNG, () => Promise.resolve({ url: '/uploads/3f2b.png' }));

    await panel.enviarFormulario();

    expect(panel.fetchs).toEqual([]);
  });

  it('CA-21: si la subida sale bien, muestra la dirección devuelta como mensaje de éxito', async () => {
    const panel = cargarPanel(PNG, () => Promise.resolve({ mensaje: 'ok', url: '/uploads/3f2b.png', bytes: 68 }));

    await panel.enviarFormulario();

    const caja = panel.elemento('#upload-feedback');
    expect(caja.textContent).toBe('Archivo subido a /uploads/3f2b.png');
    expect(caja.className).toContain('is-ok');
  });

  it.each([
    ['BAD_USER_INPUT', 'Solo se aceptan imágenes PNG.'],
    ['FORBIDDEN', 'No tenés permisos para esta operación.'],
    ['RED', 'No se pudo conectar con el servidor.'],
    ['BAD_USER_INPUT', 'error desconocido'],
  ])('CA-22: si subirImagen rechaza con %s, muestra "No se pudo subir: <mensaje>" como error', async (codigo, mensaje) => {
    const panel = cargarPanel(PNG, () => Promise.reject(errorDeSubida(codigo, mensaje)));

    await panel.enviarFormulario();

    const caja = panel.elemento('#upload-feedback');
    expect(caja.textContent).toBe('No se pudo subir: ' + mensaje);
    expect(caja.className).toContain('is-error');
  });

  it('CA-23: sin archivo, pide que elija uno y no lee ni envía nada', async () => {
    const panel = cargarPanel(null, () => Promise.resolve({ url: '/uploads/3f2b.png' }));

    await panel.enviarFormulario();

    const caja = panel.elemento('#upload-feedback');
    expect(caja.textContent).toBe('Elegí un archivo primero.');
    expect(caja.className).toContain('is-error');
    expect(panel.lectores).toBe(0);
    expect(panel.subidas).toEqual([]);
    expect(panel.fetchs).toEqual([]);
  });

  it.each([
    ['el error', () => Promise.reject(errorDeSubida('BAD_USER_INPUT', '<img src=x onerror=alert(1)>')), 'No se pudo subir: '],
    ['la dirección', () => Promise.resolve({ url: '<img src=x onerror=alert(1)>' }), 'Archivo subido a '],
  ])('CA-24: %s con HTML se muestra como texto, sin innerHTML', async (_caso, respuesta, prefijo) => {
    const panel = cargarPanel(PNG, respuesta);

    await panel.enviarFormulario();

    const caja = panel.elemento('#upload-feedback');
    expect(caja.textContent).toBe(prefijo + '<img src=x onerror=alert(1)>');
    expect(caja.usoInnerHTML).toBe(false);
  });
});
