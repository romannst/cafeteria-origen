/**
 * Spec 012 · ABM de productos. `server.executeOperation`, sin HTTP y sin base:
 * `src/db` se reemplaza con la tabla `productos` en memoria. El servicio y
 * `calcularPrecio()` son los reales.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { crearServidorApollo } from '../../src/graphql/servidor';
import { MENSAJES_PRODUCTO, MENSAJES_VACIO } from '../../src/graphql/validacion-producto';
import { ID, filasIniciales, tablaProductos } from '../helpers-catalogo';
import { codigoDe, crearContextoDePrueba, ejecutar, type Resultado, usuarioDePrueba } from '../helpers-graphql';

vi.mock('../../src/db');

const servidor = crearServidorApollo();
const admin = () => crearContextoDePrueba(usuarioDePrueba('admin')).contexto;

const CAMPOS = 'id nombre tipo descripcion tamanio gramosCafe precio activo variedad { nombre }';
const CREAR = `mutation Crear($datos: ProductoNuevo!) { crearProducto(datos: $datos) { ${CAMPOS} } }`;
const PRODUCTOS = '{ productos { id nombre precio } }';

interface ProductoGraphQL {
  id: string;
  nombre: string;
  tipo: string;
  descripcion: string;
  tamanio: string | null;
  gramosCafe: number | null;
  precio: number;
  activo: boolean;
  variedad: { nombre: string } | null;
}

let tabla: ReturnType<typeof tablaProductos>;

beforeEach(() => {
  vi.mocked(db.query).mockReset();
  tabla = tablaProductos();
  vi.mocked(db.query).mockImplementation(tabla.consulta as typeof db.query);
});

function mensajes(resultado: Resultado): string {
  return (resultado.errors ?? []).map((e) => e.message).join('\n');
}

async function crear(datos: Record<string, unknown>) {
  return ejecutar(servidor, CREAR, { datos }, admin());
}

const ALFAJOR = { nombre: 'Alfajor de maicena', tipo: 'PASTELERIA', precioBase: 1800 };
const JARRA = {
  nombre: 'Filtrado Jarra Colombia', tipo: 'FILTRADO', origen: 'Colombia', tamanio: 'Jarra',
  gramosCafe: 40, precioBase: 3200, precioPorGramo: 180,
};

describe('US1 · dar de alta un producto', () => {
  it('CA-1: el alfajor de maicena se crea a $1.800, activo, y aparece en el menú', async () => {
    const resultado = await crear(ALFAJOR);
    const creado = resultado.data?.crearProducto as ProductoGraphQL;
    const menu = await ejecutar(servidor, PRODUCTOS);

    expect(resultado.errors).toBeUndefined();
    expect(creado).toEqual({
      id: '21', nombre: 'Alfajor de maicena', tipo: 'PASTELERIA', descripcion: '', tamanio: null,
      gramosCafe: null, precio: 1800, activo: true, variedad: null,
    });
    expect(menu.data?.productos).toContainEqual({ id: '21', nombre: 'Alfajor de maicena', precio: 1800 });
  });

  it('CA-2: un filtrado Jarra de 40 g de Colombia cuesta 40 × 180 + 3.200 = $10.400', async () => {
    const resultado = await crear(JARRA);

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.crearProducto).toMatchObject({ precio: 10400, tamanio: 'Jarra', gramosCafe: 40, variedad: { nombre: 'Colombia' } });
  });

  it.each(['Muffin de chocolate', 'muffin de chocolate', '  Muffin de chocolate  '])(
    'CA-3: el nombre %j ya existe → BAD_USER_INPUT y no se crea',
    async (nombre) => {
      const resultado = await crear({ ...ALFAJOR, nombre });

      expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
      expect(resultado.errors?.[0]?.message).toBe(MENSAJES_PRODUCTO.repetido);
      expect(tabla.filas).toHaveLength(20);
    },
  );

  it.each([
    ['sin nombre', { nombre: '' }, MENSAJES_PRODUCTO.nombre],
    ['con precio negativo', { precioBase: -100 }, MENSAJES_PRODUCTO.precioBase],
  ])('CA-4: %s → BAD_USER_INPUT, nombra el campo y no repite el valor', async (_caso, cambio, mensaje) => {
    const resultado = await crear({ ...ALFAJOR, ...cambio });

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toBe(mensaje);
    expect(mensajes(resultado)).not.toContain('-100');
    expect(tabla.filas).toHaveLength(20);
  });

  it('CA-4: un tipo fuera de la lista → BAD_USER_INPUT', async () => {
    const resultado = await crear({ ...ALFAJOR, tipo: 'BEBIDA' });

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(tabla.filas).toHaveLength(20);
  });

  it.each(['origen', 'tamanio', 'gramosCafe', 'precioPorGramo'])('CA-5: un café sin %s → BAD_USER_INPUT', async (campo) => {
    const datos: Record<string, unknown> = { ...JARRA };
    delete datos[campo];

    const resultado = await crear(datos);

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toBe(MENSAJES_PRODUCTO.cafe);
    expect(tabla.filas).toHaveLength(20);
  });

  it.each([
    ['origen', { origen: 'Brasil' }],
    ['gramos', { gramosCafe: 10 }],
    ['precio por gramo', { precioPorGramo: 50 }],
  ])('CA-6: una pastelería con %s → BAD_USER_INPUT', async (_caso, cambio) => {
    const resultado = await crear({ ...ALFAJOR, ...cambio });

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toBe(MENSAJES_PRODUCTO.pasteleria);
    expect(tabla.filas).toHaveLength(20);
  });

  it('el catálogo inicial sigue intacto después de un alta', async () => {
    await crear(ALFAJOR);

    expect(tabla.filas.slice(0, 20)).toEqual(filasIniciales());
    expect(tabla.filas[ID.muffin - 1]?.nombre).toBe('Muffin de chocolate');
  });
});

const ACTUALIZAR = `mutation Actualizar($id: ID!, $cambios: CambiosProducto!) {
  actualizarProducto(id: $id, cambios: $cambios) { ${CAMPOS} }
}`;

async function actualizar(id: string, cambios: Record<string, unknown>) {
  return ejecutar(servidor, ACTUALIZAR, { id, cambios }, admin());
}

describe('US2 · modificar un producto', () => {
  it('CA-7: el muffin a $2.800 conserva nombre, descripción y tipo', async () => {
    const original = filasIniciales()[ID.muffin - 1];

    const resultado = await actualizar(String(ID.muffin), { precioBase: 2800 });

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.actualizarProducto).toMatchObject({
      nombre: original?.nombre, descripcion: original?.descripcion, tipo: 'PASTELERIA', precio: 2800,
    });
    const menu = await ejecutar(servidor, PRODUCTOS);
    expect(menu.data?.productos).toContainEqual({ id: '19', nombre: 'Muffin de chocolate', precio: 2800 });
  });

  it('CA-8: cambiar solo la descripción del expreso mediano Colombia deja el precio en $7.360', async () => {
    const resultado = await actualizar(String(ID.expresoMedianoColombia), { descripcion: 'Nuevo texto.' });

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.actualizarProducto).toMatchObject({ descripcion: 'Nuevo texto.', precio: 7360, gramosCafe: 27 });
  });

  it('CA-8: también con los precios como los devuelve PostgreSQL (NUMERIC como texto)', async () => {
    tabla = tablaProductos(filasIniciales().map((f) => ({ ...f, precio_base: `${f.precio_base}.00`, precio_por_gramo: `${f.precio_por_gramo}.00` })));
    vi.mocked(db.query).mockImplementation(tabla.consulta as typeof db.query);

    const resultado = await actualizar(String(ID.expresoMedianoColombia), { descripcion: 'Nuevo texto.' });

    expect(resultado.errors).toBeUndefined();
    expect((resultado.data?.actualizarProducto as ProductoGraphQL).precio).toBe(7360);
  });

  it.each(['9999', 'abc', '0'])('CA-9: el id %s → NOT_FOUND', async (id) => {
    const resultado = await actualizar(id, { precioBase: 1 });

    expect(codigoDe(resultado)).toBe('NOT_FOUND');
  });

  it.each([
    ['precio negativo', { precioBase: -1 }, MENSAJES_PRODUCTO.precioBase],
    ['nombre vacío', { nombre: '  ' }, MENSAJES_PRODUCTO.nombre],
    ['nombre de otro producto', { nombre: 'muffin de chocolate' }, MENSAJES_PRODUCTO.repetido],
    ['nombre en null', { nombre: null }, MENSAJES_VACIO.nombre],
  ])('CA-10: %s → BAD_USER_INPUT y la fila no cambió', async (_caso, cambios, mensaje) => {
    const resultado = await actualizar(String(ID.torta), cambios);

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toBe(mensaje);
    expect(tabla.filas).toEqual(filasIniciales());
  });

  it('CA-10: con un café, borrar los gramos es incoherente y la fila no cambia', async () => {
    const resultado = await actualizar(String(ID.expresoMedianoColombia), { gramosCafe: null });

    expect(resultado.errors?.[0]?.message).toBe(MENSAJES_PRODUCTO.cafe);
    expect(tabla.filas).toEqual(filasIniciales());
  });

  it('renombrarse a sí mismo con otras mayúsculas no es un nombre repetido', async () => {
    const resultado = await actualizar(String(ID.muffin), { nombre: 'Muffin De Chocolate' });

    expect(resultado.errors).toBeUndefined();
  });

  it('CA-11: un producto dado de baja vuelve al menú con activo: true', async () => {
    tabla = tablaProductos(filasIniciales().map((f) => (f.id === ID.torta ? { ...f, activo: false } : f)));
    vi.mocked(db.query).mockImplementation(tabla.consulta as typeof db.query);

    const resultado = await actualizar(String(ID.torta), { activo: true });
    const menu = await ejecutar(servidor, PRODUCTOS);

    expect(resultado.data?.actualizarProducto).toMatchObject({ activo: true, precio: 4200 });
    expect((menu.data?.productos as ProductoGraphQL[]).map((p) => p.id)).toContain('20');
  });

  it('un café pasa a pastelería mandando null en origen, tamaño y gramos', async () => {
    const resultado = await actualizar(String(ID.filtradoPocilloEtiopia), {
      tipo: 'PASTELERIA', origen: null, tamanio: null, gramosCafe: null, precioBase: 3000,
    });

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.actualizarProducto).toMatchObject({ tipo: 'PASTELERIA', variedad: null, gramosCafe: null, precio: 3000 });
  });
});

const ELIMINAR = `mutation Eliminar($id: ID!) { eliminarProducto(id: $id) { ${CAMPOS} } }`;

async function eliminar(id: string) {
  return ejecutar(servidor, ELIMINAR, { id }, admin());
}

describe('US3 · dar de baja un producto', () => {
  it('CA-12: la torta deja el menú y producto(20) la devuelve con activo: false', async () => {
    const resultado = await eliminar(String(ID.torta));
    const menu = await ejecutar(servidor, PRODUCTOS);
    const directo = await ejecutar(servidor, '{ producto(id: "20") { id activo precio } }');

    expect(resultado.data?.eliminarProducto).toMatchObject({ id: '20', activo: false, precio: 4200 });
    expect((menu.data?.productos as ProductoGraphQL[]).map((p) => p.id)).not.toContain('20');
    expect(directo.data?.producto).toEqual({ id: '20', activo: false, precio: 4200 });
  });

  it('CA-13: un pedido viejo con la torta conserva su total y el ítem sigue nombrando el producto', async () => {
    const items = [
      { pedido_id: 1, producto_id: ID.torta, cantidad: 2, precio_unitario: 4200 },
      { pedido_id: 1, producto_id: ID.muffin, cantidad: 1, precio_unitario: 2500 },
    ];
    tabla = tablaProductos(filasIniciales(), items.map((i) => ({ ...i })));
    vi.mocked(db.query).mockImplementation(tabla.consulta as typeof db.query);
    const total = () => tabla.items.reduce((suma, i) => suma + i.cantidad * i.precio_unitario, 0);

    await eliminar(String(ID.torta));

    expect(total()).toBe(10900);
    expect(tabla.items).toEqual(items);
    expect(tabla.filas.find((f) => f.id === ID.torta)).toMatchObject({ nombre: 'Porción de torta selva negra', activo: false });
    expect(tabla.sentencias.some((s) => /^DELETE/i.test(s))).toBe(false);
  });

  it.each(['9999', 'abc', '-1'])('CA-14: el id %s → NOT_FOUND', async (id) => {
    const resultado = await eliminar(id);

    expect(codigoDe(resultado)).toBe('NOT_FOUND');
  });

  it('CA-15: una segunda baja no da error y sigue activo: false', async () => {
    await eliminar(String(ID.torta));
    const segunda = await eliminar(String(ID.torta));

    expect(segunda.errors).toBeUndefined();
    expect(segunda.data?.eliminarProducto).toMatchObject({ id: '20', activo: false });
  });
});
