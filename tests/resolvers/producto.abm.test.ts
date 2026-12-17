/**
 * Spec 012 · ABM de productos. `server.executeOperation`, sin HTTP y sin base:
 * `src/db` se reemplaza con la tabla `productos` en memoria. El servicio y
 * `calcularPrecio()` son los reales.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { crearServidorApollo } from '../../src/graphql/servidor';
import { MENSAJES_PRODUCTO } from '../../src/graphql/validacion-producto';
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
