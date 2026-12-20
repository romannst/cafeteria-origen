/**
 * 043: la pestaña Productos del panel con GraphQL.
 * Contrato: specs/043-panel-productos/contracts/panel-productos.md.
 *
 * `admin.js` corre en el DOM falso de `dom-falso.ts` con una sesión de admin. `consultar` es
 * falso: registra cada llamada (nombre de la operación y variables) y responde según la
 * operación; las que el test no conoce quedan pendientes. `fetch` también queda pendiente y
 * registra la URL: la sección no debe usarlo.
 */
import { describe, expect, it } from 'vitest';

import { crearDomFalso, vaciarPromesas, ElementoFalso } from './dom-falso';

interface Llamada {
  operacion: string;
  variables: Record<string, unknown> | undefined;
}

type Respuesta = (variables: Record<string, unknown> | undefined) => Promise<unknown>;

interface ProductoLista {
  id: string;
  nombre: string;
  tipo: 'EXPRESO' | 'FILTRADO' | 'PASTELERIA';
  descripcion: string;
  tamanio: string | null;
  gramosCafe: number | null;
  variedad: { nombre: string } | null;
  precio: number;
}

interface Panel {
  elemento: (selector: string) => ElementoFalso;
  llamadas: Llamada[];
  fetchs: string[];
  confirmaciones: string[];
  /** Responde a una operación por su nombre (`ProductosPanel`, `CrearProducto`…). */
  responder: (nombre: string, respuesta: Respuesta) => void;
  /** Las llamadas a una operación, por su nombre. */
  llamadasA: (nombre: string) => Llamada[];
  esperar: () => Promise<void>;
}

const NOMBRE_OPERACION = /(?:query|mutation)\s+([_A-Za-z]\w*)/;

/** Carga admin.js con una sesión de admin y la lista de productos dada. */
async function cargarPanel(lista: ProductoLista[], opciones: { confirmar?: boolean } = {}): Promise<Panel> {
  const respuestas = new Map<string, Respuesta>();
  const panel: Panel = {
    elemento: (selector) => dom.elemento(selector),
    llamadas: [],
    fetchs: [],
    confirmaciones: [],
    responder: (nombre, respuesta) => {
      respuestas.set(nombre, respuesta);
    },
    llamadasA: (nombre) => panel.llamadas.filter((l) => NOMBRE_OPERACION.exec(l.operacion)?.[1] === nombre),
    esperar: async () => {
      for (let i = 0; i < 5; i++) await vaciarPromesas();
    },
  };

  respuestas.set('Yo', () => Promise.resolve({ yo: { id: '1', usuario: 'admin', rol: 'ADMIN' } }));
  respuestas.set('ProductosPanel', () => Promise.resolve({ productos: lista }));

  const dom = crearDomFalso({
    consultar: (operacion: string, variables?: Record<string, unknown>) => {
      panel.llamadas.push({ operacion, variables });
      const nombre = NOMBRE_OPERACION.exec(operacion)?.[1] ?? '';
      const respuesta = respuestas.get(nombre);
      return respuesta ? respuesta(variables) : new Promise(() => {});
    },
    fetch: (url: string) => {
      panel.fetchs.push(url);
      return new Promise(() => {});
    },
    confirm: (texto: string) => {
      panel.confirmaciones.push(texto);
      return opciones.confirmar ?? true;
    },
    alert: () => {},
  });

  dom.cargar();
  await panel.esperar();
  return panel;
}

/** Error como el que rechaza `consultar` (010 contracts/cliente-graphql.md). */
function errorGraphQL(codigo: string, mensaje: string): Error {
  const err = new Error(mensaje) as Error & { codigo: string; errores: unknown[] };
  err.name = 'ErrorGraphQL';
  err.codigo = codigo;
  err.errores = [];
  return err;
}

function pesos(valor: number): string {
  return valor.toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
}

/** Las filas del cuerpo de la tabla, cada una como la lista de textos de sus celdas. */
function filas(tabla: ElementoFalso): string[][] {
  const tbody = tabla.hijos.find((h): h is ElementoFalso => h instanceof ElementoFalso && h.tag === 'tbody');
  if (!tbody) return [];
  return tbody.hijos.map((tr) => (tr as ElementoFalso).hijos.map((td) => (td as ElementoFalso).texto));
}

const EXPRESO: ProductoLista = {
  id: '5',
  nombre: 'Espresso Mediano Colombia',
  tipo: 'EXPRESO',
  descripcion: 'Doble, en taza mediana',
  tamanio: 'Mediano',
  gramosCafe: 14,
  variedad: { nombre: 'Colombia' },
  precio: 7360,
};

const MUFFIN: ProductoLista = {
  id: '19',
  nombre: 'Muffin de chocolate',
  tipo: 'PASTELERIA',
  descripcion: 'Con chips',
  tamanio: null,
  gramosCafe: null,
  variedad: null,
  precio: 2500,
};

describe('043 · US1: lista de productos del panel', () => {
  it('CA-1: pide los productos con consultar y no con fetch', async () => {
    const panel = await cargarPanel([EXPRESO, MUFFIN]);

    expect(panel.llamadasA('ProductosPanel')).toHaveLength(1);
    expect(panel.fetchs.filter((url) => url.includes('/productos'))).toEqual([]);
  });

  it('CA-1: muestra una fila por producto con número, nombre, tipo, origen y precio', async () => {
    const panel = await cargarPanel([EXPRESO, MUFFIN]);

    const [expreso, muffin] = filas(panel.elemento('#tabla-productos'));
    expect(expreso.slice(0, 5)).toEqual(['5', 'Espresso Mediano Colombia', 'espresso', 'Colombia', pesos(7360)]);
    expect(muffin.slice(0, 3)).toEqual(['19', 'Muffin de chocolate', 'pasteleria']);
  });

  it('CA-2: una pastelería muestra "—" en el origen', async () => {
    const panel = await cargarPanel([MUFFIN]);

    expect(filas(panel.elemento('#tabla-productos'))[0][3]).toBe('—');
  });

  it('CA-3: un nombre con <script> se muestra como texto, sin innerHTML', async () => {
    const malicioso = { ...MUFFIN, nombre: '<script>alert(1)</script>' };
    const panel = await cargarPanel([malicioso]);

    const tabla = panel.elemento('#tabla-productos');
    expect(filas(tabla)[0][1]).toBe('<script>alert(1)</script>');
    expect(tabla.usoInnerHTML).toBe(false);
  });

  it('CA-4: si la lista falla, dice que no se pudo cargar el catálogo', async () => {
    const panel = await cargarPanel([]);
    panel.responder('ProductosPanel', () => Promise.reject(errorGraphQL('RED', 'No se pudo conectar con el servidor.')));

    panel.elemento('#btn-refrescar').listeners.click?.({ preventDefault() {} });
    await panel.esperar();

    const caja = panel.elemento('#producto-feedback');
    expect(caja.textContent).toBe('No se pudo cargar el catálogo: No se pudo conectar con el servidor.');
    expect(caja.className).toContain('is-error');
  });
});
