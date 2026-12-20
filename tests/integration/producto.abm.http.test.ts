/** Spec 012 · el ABM por HTTP, con la cookie de sesión real y sin base de datos. */
import request from 'supertest';
import { beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { reiniciarLimitesDeLogin } from '../../src/graphql/rate-limit-login';
import * as usuarios from '../../src/services/usuarios.service';
import type { Rol } from '../../src/tipos';
import { tablaProductos } from '../helpers-catalogo';
import { LOGIN, crearAppDePrueba, usuarioDePrueba } from '../helpers-graphql';

vi.mock('../../src/db');
vi.mock('../../src/services/usuarios.service');

const CLAVE = 'Clave_de_prueba_2024!';
const app = crearAppDePrueba();

const OPERACIONES = [
  ['crearProducto', 'mutation Crear($datos: ProductoNuevo!) { crearProducto(datos: $datos) { id precio } }',
    { datos: { nombre: 'Alfajor de maicena', tipo: 'PASTELERIA', precioBase: 1800 } }],
  ['actualizarProducto', 'mutation Actualizar($id: ID!, $cambios: CambiosProducto!) { actualizarProducto(id: $id, cambios: $cambios) { id precio } }',
    { id: '19', cambios: { precioBase: 2800 } }],
  ['eliminarProducto', 'mutation Eliminar($id: ID!) { eliminarProducto(id: $id) { id activo } }', { id: '20' }],
] as const;

beforeEach(() => {
  reiniciarLimitesDeLogin();
  vi.mocked(db.query).mockReset();
  vi.mocked(db.query).mockImplementation(tablaProductos().consulta as typeof db.query);
  vi.mocked(usuarios.autenticar).mockReset();
  vi.mocked(usuarios.autenticar).mockImplementation(async (usuario, contrasena) =>
    contrasena === CLAVE
      ? { ...usuarioDePrueba(usuario as Rol), password: '$2b$12$hash', creado_en: new Date() }
      : null
  );
});

async function conSesion(rol: Rol) {
  const agente = request.agent(app);
  const login = await agente.post('/graphql').send({ query: LOGIN, variables: { usuario: rol, contrasena: CLAVE } });
  expect(login.body.errors).toBeUndefined();
  return agente;
}

describe('POST /graphql · ABM de productos', () => {
  it.each(OPERACIONES)('%s con cookie de admin → HTTP 200 con data', async (nombre, query, variables) => {
    const agente = await conSesion('admin');

    const res = await agente.post('/graphql').send({ query, variables });

    expect(res.status).toBe(200);
    expect(res.body.errors).toBeUndefined();
    expect(res.body.data[nombre]).toBeTruthy();
  });

  it.each(OPERACIONES)('%s con cookie de mozo → HTTP 200 con FORBIDDEN y sin data', async (_nombre, query, variables) => {
    const agente = await conSesion('mozo');

    const res = await agente.post('/graphql').send({ query, variables });

    expect(res.status).toBe(200);
    expect(res.body.errors[0].extensions.code).toBe('FORBIDDEN');
    expect(res.body.data).toBeNull();
  });
});
