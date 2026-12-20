/**
 * DOM falso para ejecutar `src/public/js/admin.js` en un contexto `vm` (Vitest corre sin DOM,
 * 042 research R9). Lo usan los tests de la subida de imágenes (042) y de la sección de
 * productos (043, research R5).
 *
 * Cada selector de `querySelector` devuelve siempre el mismo elemento falso, que guarda sus
 * listeners, su `className`, su `textContent`, sus atributos y sus hijos. Asignar `innerHTML`
 * queda registrado: el panel no debe hacerlo.
 */
import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';

export const CODIGO_ADMIN = readFileSync(
  join(__dirname, '..', '..', '..', 'src', 'public', 'js', 'admin.js'),
  'utf8'
);

export type Listener = (evento: { preventDefault: () => void; target?: unknown }) => void;

export interface ArchivoFalso {
  name: string;
  contenidoBase64: string;
}

/** `data-borrar` → `borrar`, `data-mi-dato` → `miDato`. */
function claveDataset(atributo: string): string {
  return atributo.slice(5).replace(/-([a-z])/g, (_m, letra: string) => letra.toUpperCase());
}

export class ElementoFalso {
  className = '';
  textContent = '';
  value = '';
  hidden = false;
  selected = false;
  files: ArchivoFalso[] | null = null;
  usoInnerHTML = false;
  reseteos = 0;
  padre: ElementoFalso | null = null;
  readonly hijos: Array<ElementoFalso | string> = [];
  readonly dataset: Record<string, string> = {};
  readonly atributos: Record<string, string> = {};
  readonly listeners: Record<string, Listener> = {};
  readonly classList = { add() {}, remove() {}, toggle() {}, contains: () => false };

  constructor(readonly tag = '') {}

  set innerHTML(_html: string) {
    this.usoInnerHTML = true;
  }

  addEventListener(tipo: string, listener: Listener): void {
    this.listeners[tipo] = listener;
  }

  setAttribute(nombre: string, valor: string): void {
    if (nombre.startsWith('data-')) this.dataset[claveDataset(nombre)] = String(valor);
    else this.atributos[nombre] = String(valor);
  }

  getAttribute(nombre: string): string | null {
    const valor = nombre.startsWith('data-') ? this.dataset[claveDataset(nombre)] : this.atributos[nombre];
    return valor ?? null;
  }

  append(...nodos: Array<ElementoFalso | string>): void {
    for (const nodo of nodos) {
      if (nodo instanceof ElementoFalso) nodo.padre = this;
      this.hijos.push(nodo);
    }
  }

  replaceChildren(...nodos: Array<ElementoFalso | string>): void {
    this.hijos.length = 0;
    this.append(...nodos);
  }

  /** Solo entiende `[data-algo]`, que es lo que usa el panel. */
  closest(selector: string): ElementoFalso | null {
    const atributo = /^\[(data-[a-z-]+)\]$/.exec(selector);
    if (!atributo) throw new Error(`closest() del DOM falso no entiende "${selector}"`);
    for (let el: ElementoFalso | null = this; el; el = el.padre) {
      if (el.getAttribute(atributo[1]) !== null) return el;
    }
    return null;
  }

  reset(): void {
    this.reseteos++;
  }

  /** Texto visible: el propio o el de sus hijos, en orden. */
  get texto(): string {
    if (this.hijos.length === 0) return this.textContent;
    return this.hijos.map((h) => (typeof h === 'string' ? h : h.texto)).join('');
  }
}

/** Espera a que se resuelvan las promesas pendientes del panel. */
export function vaciarPromesas(): Promise<void> {
  return new Promise((resolver) => setTimeout(resolver, 0));
}

export interface DomFalso {
  /** El elemento de un selector (siempre el mismo). */
  elemento: (selector: string) => ElementoFalso;
  /** Lo que admin.js ve como `window`; se le suman los globales de cada test. */
  global: Record<string, unknown>;
  /** Ejecuta admin.js en el contexto. */
  cargar: () => void;
}

/** Arma el DOM falso. `globales` son los que cada test necesita (consultar, fetch, confirm…). */
export function crearDomFalso(globales: Record<string, unknown>): DomFalso {
  const elementos = new Map<string, ElementoFalso>();
  const elemento = (selector: string): ElementoFalso => {
    let el = elementos.get(selector);
    if (!el) {
      el = new ElementoFalso();
      elementos.set(selector, el);
    }
    return el;
  };

  const global: Record<string, unknown> = {
    document: {
      readyState: 'complete',
      querySelector: elemento,
      querySelectorAll: () => [],
      createElement: (tag: string) => new ElementoFalso(tag),
      addEventListener() {},
    },
    Node: ElementoFalso,
    location: { search: '' },
    URLSearchParams,
    setTimeout,
    Promise,
    JSON,
    Error,
    ...globales,
  };
  global.window = global;

  return {
    elemento,
    global,
    cargar: () => {
      vm.runInContext(CODIGO_ADMIN, vm.createContext(global));
    },
  };
}
