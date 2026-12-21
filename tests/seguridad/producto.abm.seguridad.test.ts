/**
 * Spec 012 · solo un administrador cambia el catálogo (fallas 18/19 del TP4).
 * Matriz: 3 operaciones × {anónimo, cliente, mozo, barista}. En todos los casos
 * el catálogo no cambia y la base no se consulta.
 */
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { crearServidorApollo } from '../../src/graphql/servidor';
import type { Rol } from '../../src/tipos';
import { filasIniciales, tablaProductos } from '../helpers-catalogo';
import { codigoDe, crearContextoDePrueba, ejecutar, usuarioDePrueba } from '../helpers-graphql';

vi.mock('../../src/db');

const servidor = crearServidorApollo();

const OPERACIONES = {
  crearProducto: {
    query: 'mutation Crear($datos: ProductoNuevo!) { crearProducto(datos: $datos) { id } }',
    variables: { datos: { nombre: 'Alfajor de maicena', tipo: 'PASTELERIA', precioBase: 1800 } },
  },
  actualizarProducto: {
    query: 'mutation Actualizar($id: ID!, $cambios: CambiosProducto!) { actualizarProducto(id: $id, cambios: $cambios) { id } }',
    variables: { id: '19', cambios: { precioBase: 1 } },
  },
  eliminarProducto: {
    query: 'mutation Eliminar($id: ID!) { eliminarProducto(id: $id) { id } }',
    variables: { id: '20' },
  },
} as const;

let tabla: ReturnType<typeof tablaProductos>;

beforeEach(() => {
  vi.mocked(db.query).mockReset();
  tabla = tablaProductos();
  vi.mocked(db.query).mockImplementation(tabla.consulta as typeof db.query);
});

const casos = Object.entries(OPERACIONES);

describe('ABM de productos · permisos', () => {
  it.each(casos)('CA-16: %s sin sesión → UNAUTHENTICATED y el catálogo no cambia', async (_nombre, op) => {
    const resultado = await ejecutar(servidor, op.query, op.variables, crearContextoDePrueba(null).contexto);

    expect(codigoDe(resultado)).toBe('UNAUTHENTICATED');
    expect(db.query).not.toHaveBeenCalled();
    expect(tabla.filas).toEqual(filasIniciales());
  });

  const roles: Rol[] = ['cliente', 'mozo', 'barista'];
  it.each(casos.flatMap(([nombre, op]) => roles.map((rol) => [nombre, rol, op] as const)))(
    'CA-17: %s con %s → FORBIDDEN y el catálogo no cambia',
    async (_nombre, rol, op) => {
      const resultado = await ejecutar(servidor, op.query, op.variables, crearContextoDePrueba(usuarioDePrueba(rol)).contexto);

      expect(codigoDe(resultado)).toBe('FORBIDDEN');
      expect(db.query).not.toHaveBeenCalled();
      expect(tabla.filas).toEqual(filasIniciales());
    },
  );

  it.each(['9999', 'abc'])('CA-18: un mozo que actualiza el id %s recibe FORBIDDEN, no NOT_FOUND', async (id) => {
    const resultado = await ejecutar(
      servidor,
      OPERACIONES.actualizarProducto.query,
      { id, cambios: { precioBase: 1 } },
      crearContextoDePrueba(usuarioDePrueba('mozo')).contexto,
    );

    expect(codigoDe(resultado)).toBe('FORBIDDEN');
  });
});

describe('ABM de productos · inyección y XSS (plan, riesgos)', () => {
  const admin = () => crearContextoDePrueba(usuarioDePrueba('admin')).contexto;

  it("un nombre '); DROP TABLE productos;-- se guarda literal y viaja como parámetro", async () => {
    const nombre = "'); DROP TABLE productos;--";

    const resultado = await ejecutar(
      servidor,
      OPERACIONES.crearProducto.query,
      { datos: { nombre, tipo: 'PASTELERIA', precioBase: 100 } },
      admin(),
    );

    expect(resultado.errors).toBeUndefined();
    expect(tabla.filas.at(-1)?.nombre).toBe(nombre);
    expect(tabla.sentencias.some((s) => s.includes('DROP'))).toBe(false);
  });

  it('un nombre con <script> vuelve literal en el menú', async () => {
    const nombre = '<script>alert(1)</script>';
    await ejecutar(servidor, OPERACIONES.crearProducto.query, { datos: { nombre, tipo: 'PASTELERIA', precioBase: 100 } }, admin());

    const menu = await ejecutar(servidor, '{ productos { nombre } }');

    expect(menu.data?.productos).toContainEqual({ nombre });
  });
});
