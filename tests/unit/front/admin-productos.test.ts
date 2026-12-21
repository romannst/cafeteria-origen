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

interface Formulario {
  nombre?: string;
  tipo?: string;
  origen?: string;
  tamanio?: string;
  gramos?: string;
  precioBase?: string;
  precioPorGramo?: string;
  descripcion?: string;
}

const CAMPOS: Record<keyof Formulario, string> = {
  nombre: '#p-nombre',
  tipo: '#p-tipo',
  origen: '#p-variedad',
  tamanio: '#p-tamano',
  gramos: '#p-gramos',
  precioBase: '#p-precio-base',
  precioPorGramo: '#p-precio-gramo',
  descripcion: '#p-descripcion',
};

/** Completa el formulario como lo haría la administradora (lo que no se da queda vacío). */
function completar(panel: Panel, valores: Formulario): void {
  for (const [campo, selector] of Object.entries(CAMPOS)) {
    panel.elemento(selector).value = valores[campo as keyof Formulario] ?? '';
  }
}

/** Lo que hay escrito en el formulario. */
function leer(panel: Panel): Formulario {
  const valores: Formulario = {};
  for (const [campo, selector] of Object.entries(CAMPOS)) {
    valores[campo as keyof Formulario] = panel.elemento(selector).value;
  }
  return valores;
}

async function guardar(panel: Panel): Promise<void> {
  const enviar = panel.elemento('#form-producto').listeners.submit;
  if (!enviar) throw new Error('admin.js no escucha el submit de #form-producto');
  enviar({ preventDefault() {} });
  await panel.esperar();
}

/** El botón de una fila de la tabla con ese atributo `data-*` (`borrar`, `editar`). */
function botonDeFila(panel: Panel, accion: string, id: string): ElementoFalso {
  const buscar = (nodo: ElementoFalso | string): ElementoFalso | null => {
    if (typeof nodo === 'string') return null;
    if (nodo.dataset[accion] === id) return nodo;
    for (const hijo of nodo.hijos) {
      const encontrado = buscar(hijo);
      if (encontrado) return encontrado;
    }
    return null;
  };
  const boton = buscar(panel.elemento('#tabla-productos'));
  if (!boton) throw new Error(`no hay botón data-${accion}="${id}" en la tabla`);
  return boton;
}

/** Hace click en un botón de la tabla (el panel escucha el click en la tabla). */
async function clickEnTabla(panel: Panel, boton: ElementoFalso): Promise<void> {
  const click = panel.elemento('#tabla-productos').listeners.click;
  if (!click) throw new Error('admin.js no escucha el click de #tabla-productos');
  click({ preventDefault() {}, target: boton });
  await panel.esperar();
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

const FILTRADO: Formulario = {
  nombre: 'Filtrado Mediano Colombia',
  tipo: 'filtrado',
  origen: 'Colombia',
  tamanio: 'Mediano',
  gramos: '20',
  precioBase: '2500',
  precioPorGramo: '140',
  descripcion: 'En V60',
};

describe('043 · US2: alta de productos desde el panel', () => {
  it('CA-5: un café se da de alta con crearProducto y los nombres del esquema', async () => {
    const panel = await cargarPanel([]);
    panel.responder('CrearProducto', () => Promise.resolve({ crearProducto: { id: '30' } }));
    completar(panel, FILTRADO);

    await guardar(panel);

    expect(panel.llamadasA('CrearProducto').map((l) => l.variables)).toEqual([
      {
        datos: {
          nombre: 'Filtrado Mediano Colombia',
          tipo: 'FILTRADO',
          descripcion: 'En V60',
          origen: 'Colombia',
          tamanio: 'Mediano',
          gramosCafe: 20,
          precioBase: 2500,
          precioPorGramo: 140,
        },
      },
    ]);
    // Pedidos (020) sigue con REST al cargar: acá solo importa que productos no use fetch.
    expect(panel.fetchs.filter((url) => url.includes('/productos'))).toEqual([]);
  });

  it('CA-5: si sale bien, avisa, limpia el formulario y recarga la lista', async () => {
    const panel = await cargarPanel([]);
    panel.responder('CrearProducto', () => Promise.resolve({ crearProducto: { id: '30' } }));
    completar(panel, FILTRADO);

    await guardar(panel);

    const caja = panel.elemento('#producto-feedback');
    expect(caja.textContent).toBe('Producto guardado correctamente.');
    expect(caja.className).toContain('is-ok');
    expect(panel.elemento('#form-producto').reseteos).toBe(1);
    expect(panel.llamadasA('ProductosPanel')).toHaveLength(2);
  });

  it('CA-6: una pastelería no manda origen, tamaño, gramos ni precio por gramo', async () => {
    const panel = await cargarPanel([]);
    panel.responder('CrearProducto', () => Promise.resolve({ crearProducto: { id: '31' } }));
    completar(panel, { ...FILTRADO, nombre: 'Alfajor de maicena', tipo: 'pasteleria', precioBase: '1800' });

    await guardar(panel);

    expect(panel.llamadasA('CrearProducto')[0].variables).toEqual({
      datos: { nombre: 'Alfajor de maicena', tipo: 'PASTELERIA', descripcion: 'En V60', precioBase: 1800 },
    });
  });

  it('CA-5: un dato vacío de café no se manda, y el precio base vacío va como 0', async () => {
    const panel = await cargarPanel([]);
    panel.responder('CrearProducto', () => Promise.resolve({ crearProducto: { id: '32' } }));
    completar(panel, { ...FILTRADO, origen: '', gramos: '', precioBase: '' });

    await guardar(panel);

    const { datos } = panel.llamadasA('CrearProducto')[0].variables as { datos: Record<string, unknown> };
    expect(datos).not.toHaveProperty('origen');
    expect(datos).not.toHaveProperty('gramosCafe');
    expect(datos.precioBase).toBe(0);
  });

  it.each([
    ['CA-7', 'Ya existe un producto con ese nombre.'],
    ['CA-8', 'Falta el origen del café.'],
  ])('%s: si el servidor rechaza, muestra "No se pudo guardar: <mensaje>" y conserva lo escrito', async (_ca, mensaje) => {
    const panel = await cargarPanel([]);
    panel.responder('CrearProducto', () => Promise.reject(errorGraphQL('BAD_USER_INPUT', mensaje)));
    completar(panel, FILTRADO);

    await guardar(panel);

    const caja = panel.elemento('#producto-feedback');
    expect(caja.textContent).toBe('No se pudo guardar: ' + mensaje);
    expect(caja.className).toContain('is-error');
    expect(leer(panel)).toEqual(FILTRADO);
    expect(panel.elemento('#form-producto').reseteos).toBe(0);
    expect(panel.llamadasA('ProductosPanel')).toHaveLength(1);
  });
});

describe('043 · US4: baja de productos desde el panel', () => {
  it('CA-14: "Borrar" y confirmar da de baja con eliminarProducto y recarga la lista', async () => {
    const panel = await cargarPanel([EXPRESO, MUFFIN]);
    panel.responder('EliminarProducto', () => Promise.resolve({ eliminarProducto: { id: '19', activo: false } }));

    await clickEnTabla(panel, botonDeFila(panel, 'borrar', '19'));

    expect(panel.confirmaciones).toHaveLength(1);
    expect(panel.llamadasA('EliminarProducto').map((l) => l.variables)).toEqual([{ id: '19' }]);
    expect(panel.llamadasA('ProductosPanel')).toHaveLength(2);
    expect(panel.fetchs.filter((url) => url.includes('/productos'))).toEqual([]);
  });

  it('CA-15: si cancela la confirmación, no borra nada', async () => {
    const panel = await cargarPanel([EXPRESO, MUFFIN], { confirmar: false });

    await clickEnTabla(panel, botonDeFila(panel, 'borrar', '19'));

    expect(panel.llamadasA('EliminarProducto')).toEqual([]);
    expect(panel.fetchs.filter((url) => url.includes('/productos'))).toEqual([]);
  });

  it('CA-16: si el servidor rechaza, muestra "No se pudo borrar: <mensaje>" y recarga la lista', async () => {
    const panel = await cargarPanel([EXPRESO, MUFFIN]);
    panel.responder('EliminarProducto', () => Promise.reject(errorGraphQL('NOT_FOUND', 'Producto no encontrado.')));

    await clickEnTabla(panel, botonDeFila(panel, 'borrar', '19'));

    const caja = panel.elemento('#producto-feedback');
    expect(caja.textContent).toBe('No se pudo borrar: Producto no encontrado.');
    expect(caja.className).toContain('is-error');
    expect(panel.llamadasA('ProductosPanel')).toHaveLength(2);
  });
});

describe('043 · US3: edición de productos desde el panel', () => {
  it('CA-9: cada fila tiene un botón "Editar"', async () => {
    const panel = await cargarPanel([EXPRESO, MUFFIN]);

    expect(botonDeFila(panel, 'editar', '5').textContent).toBe('Editar');
    expect(botonDeFila(panel, 'editar', '19').textContent).toBe('Editar');
  });

  it('CA-9: "Editar" completa el formulario sin los precios y muestra el precio actual', async () => {
    const panel = await cargarPanel([EXPRESO, MUFFIN]);
    completar(panel, { precioBase: '2500', precioPorGramo: '140' });

    await clickEnTabla(panel, botonDeFila(panel, 'editar', '5'));

    expect(leer(panel)).toEqual({
      nombre: 'Espresso Mediano Colombia',
      tipo: 'espresso',
      origen: 'Colombia',
      tamanio: 'Mediano',
      gramos: '14',
      precioBase: '',
      precioPorGramo: '',
      descripcion: 'Doble, en taza mediana',
    });
    expect(panel.elemento('#producto-id').value).toBe('5');
    expect(panel.elemento('#producto-feedback').textContent).toBe('Editando #5 · precio actual ' + pesos(7360));
    expect(panel.llamadasA('EliminarProducto')).toEqual([]);
  });

  it('CA-9: en una pastelería, origen, tamaño y gramos quedan vacíos', async () => {
    const panel = await cargarPanel([MUFFIN]);
    completar(panel, FILTRADO);

    await clickEnTabla(panel, botonDeFila(panel, 'editar', '19'));

    expect(leer(panel)).toMatchObject({ tipo: 'pasteleria', origen: '', tamanio: '', gramos: '' });
  });

  it('CA-10: guardar usa actualizarProducto, sin los precios vacíos, y no crea otro producto', async () => {
    const panel = await cargarPanel([EXPRESO, MUFFIN]);
    panel.responder('ActualizarProducto', () => Promise.resolve({ actualizarProducto: { id: '5' } }));
    await clickEnTabla(panel, botonDeFila(panel, 'editar', '5'));
    panel.elemento('#p-precio-base').value = '3000';

    await guardar(panel);

    expect(panel.llamadasA('ActualizarProducto').map((l) => l.variables)).toEqual([
      {
        id: '5',
        cambios: {
          nombre: 'Espresso Mediano Colombia',
          tipo: 'EXPRESO',
          descripcion: 'Doble, en taza mediana',
          origen: 'Colombia',
          tamanio: 'Mediano',
          gramosCafe: 14,
          precioBase: 3000,
        },
      },
    ]);
    expect(panel.llamadasA('CrearProducto')).toEqual([]);
    expect(panel.fetchs.filter((url) => url.includes('/productos'))).toEqual([]);
  });

  it('CA-10: si sale bien, avisa, sale del modo edición y recarga la lista', async () => {
    const panel = await cargarPanel([EXPRESO, MUFFIN]);
    panel.responder('ActualizarProducto', () => Promise.resolve({ actualizarProducto: { id: '19' } }));
    await clickEnTabla(panel, botonDeFila(panel, 'editar', '19'));
    panel.elemento('#p-precio-base').value = '2800';

    await guardar(panel);

    expect(panel.elemento('#producto-feedback').textContent).toBe('Producto guardado correctamente.');
    expect(panel.elemento('#producto-id').value).toBe('');
    expect(panel.llamadasA('ProductosPanel')).toHaveLength(2);
  });

  it('CA-11: un café pasado a pastelería borra origen, tamaño y gramos y pone 0 por gramo', async () => {
    const panel = await cargarPanel([EXPRESO]);
    panel.responder('ActualizarProducto', () => Promise.resolve({ actualizarProducto: { id: '5' } }));
    await clickEnTabla(panel, botonDeFila(panel, 'editar', '5'));
    panel.elemento('#p-tipo').value = 'pasteleria';

    await guardar(panel);

    const { cambios } = panel.llamadasA('ActualizarProducto')[0].variables as { cambios: Record<string, unknown> };
    expect(cambios).toMatchObject({ tipo: 'PASTELERIA', origen: null, tamanio: null, gramosCafe: null, precioPorGramo: 0 });
    expect(cambios).not.toHaveProperty('precioBase');
  });

  it('CA-12: "Limpiar" sale del modo edición: el próximo guardado es un alta', async () => {
    const panel = await cargarPanel([EXPRESO]);
    panel.responder('CrearProducto', () => Promise.resolve({ crearProducto: { id: '30' } }));
    await clickEnTabla(panel, botonDeFila(panel, 'editar', '5'));

    panel.elemento('#btn-limpiar-producto').listeners.click?.({ preventDefault() {} });
    completar(panel, FILTRADO);
    await guardar(panel);

    expect(panel.elemento('#producto-id').value).toBe('');
    expect(panel.llamadasA('CrearProducto')).toHaveLength(1);
    expect(panel.llamadasA('ActualizarProducto')).toEqual([]);
  });

  it('CA-12: "Limpiar" borra el aviso de edición', async () => {
    const panel = await cargarPanel([EXPRESO]);
    await clickEnTabla(panel, botonDeFila(panel, 'editar', '5'));

    panel.elemento('#btn-limpiar-producto').listeners.click?.({ preventDefault() {} });

    expect(panel.elemento('#producto-feedback').textContent).toBe('');
  });

  it('CA-13: la edición nunca manda activo (no reactiva ni da de baja)', async () => {
    const panel = await cargarPanel([EXPRESO]);
    panel.responder('ActualizarProducto', () => Promise.resolve({ actualizarProducto: { id: '5' } }));
    await clickEnTabla(panel, botonDeFila(panel, 'editar', '5'));

    await guardar(panel);

    const { cambios } = panel.llamadasA('ActualizarProducto')[0].variables as { cambios: Record<string, unknown> };
    expect(cambios).not.toHaveProperty('activo');
  });

  it('CA-10: si el servidor rechaza, conserva lo escrito y sigue en modo edición', async () => {
    const panel = await cargarPanel([EXPRESO]);
    panel.responder('ActualizarProducto', () => Promise.reject(errorGraphQL('BAD_USER_INPUT', 'El precio base no puede ser negativo.')));
    await clickEnTabla(panel, botonDeFila(panel, 'editar', '5'));
    panel.elemento('#p-precio-base').value = '-1';
    const escrito = leer(panel);

    await guardar(panel);

    expect(panel.elemento('#producto-feedback').textContent).toBe('No se pudo guardar: El precio base no puede ser negativo.');
    expect(leer(panel)).toEqual(escrito);
    expect(panel.elemento('#producto-id').value).toBe('5');
  });
});
