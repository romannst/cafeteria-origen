/** 040 · resolvers de administración con `server.executeOperation` (sin HTTP, sin base de datos). */
import type { ApolloServer } from '@apollo/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Contexto } from '../../src/graphql/contexto';
import { crearServidorApollo } from '../../src/graphql/servidor';
import { destruirSesionesDeUsuario } from '../../src/middleware/sesion';
import * as usuarios from '../../src/services/usuarios.service';
import type { Rol, UsuarioPublico } from '../../src/tipos';
import { codigoDe, crearContextoDePrueba, ejecutar, usuarioDePrueba } from '../helpers-graphql';

vi.mock('../../src/services/usuarios.service');
vi.mock('../../src/services/reportes.service');
vi.mock('../../src/services/conexion.service');
vi.mock('../../src/middleware/sesion');

const USUARIOS = 'query Usuarios { usuarios { id usuario nombre rol } }';
const CAMBIAR_ROL =
  'mutation CambiarRol($usuarioId: ID!, $rol: Rol!) { cambiarRol(usuarioId: $usuarioId, rol: $rol) { id usuario nombre rol } }';

/** Fila como la devuelve `usuarios.listar()`: id numérico y rol en minúscula. */
function filaDeBase(id: number, username: string, rol: Rol, nombre: string): UsuarioPublico {
  return { id, username, rol, nombre, creado_en: new Date('2026-12-01T12:00:00Z') };
}

const FILAS: UsuarioPublico[] = [
  filaDeBase(1, 'admin', 'admin', 'Ana Admin'),
  filaDeBase(2, 'barista', 'barista', 'Bruno Barista'),
  filaDeBase(3, 'mozo', 'mozo', 'Marta Moza'),
  filaDeBase(4, 'cliente', 'cliente', 'Carlos Cliente'),
];

let servidor: ApolloServer<Contexto>;

function contextoAdmin(): Contexto {
  return crearContextoDePrueba(usuarioDePrueba('admin', 1)).contexto;
}

beforeEach(() => {
  servidor = crearServidorApollo({ produccion: false });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

describe('usuarios', () => {
  it('CA-1: el admin recibe todos los usuarios con id texto, usuario, nombre y rol como enum', async () => {
    vi.mocked(usuarios.listar).mockResolvedValue(FILAS);

    const resultado = await ejecutar(servidor, USUARIOS, {}, contextoAdmin());

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data).toEqual({
      usuarios: [
        { id: '1', usuario: 'admin', nombre: 'Ana Admin', rol: 'ADMIN' },
        { id: '2', usuario: 'barista', nombre: 'Bruno Barista', rol: 'BARISTA' },
        { id: '3', usuario: 'mozo', nombre: 'Marta Moza', rol: 'MOZO' },
        { id: '4', usuario: 'cliente', nombre: 'Carlos Cliente', rol: 'CLIENTE' },
      ],
    });
    expect(usuarios.listar).toHaveBeenCalledTimes(1);
  });

  it('CA-2: con sesión admin, pedir password es BAD_USER_INPUT, sin data y sin llamar a listar', async () => {
    const resultado = await ejecutar(servidor, 'query Usuarios { usuarios { id password } }', {}, contextoAdmin());

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.data).toBeUndefined();
    expect(usuarios.listar).not.toHaveBeenCalled();
  });

  it('CA-2: aunque el servicio devolviera el hash, la respuesta no contiene password ni $2a$', async () => {
    const filasConHash = FILAS.map((fila) => ({ ...fila, password: '$2a$12$hash-que-jamas-debe-salir' }));
    vi.mocked(usuarios.listar).mockResolvedValue(filasConHash);

    const resultado = await ejecutar(servidor, USUARIOS, {}, contextoAdmin());

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.usuarios).toHaveLength(FILAS.length);
    const json = JSON.stringify(resultado);
    expect(json).not.toContain('password');
    expect(json).not.toContain('$2a$');
  });
});

describe('cambiarRol', () => {
  it('CA-3: el admin cambia a mozo (id 3) a BARISTA y recibe el usuario con el rol nuevo', async () => {
    vi.mocked(usuarios.actualizar).mockResolvedValue(filaDeBase(3, 'mozo', 'barista', 'Marta Moza'));

    const resultado = await ejecutar(servidor, CAMBIAR_ROL, { usuarioId: '3', rol: 'BARISTA' }, contextoAdmin());

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data).toEqual({ cambiarRol: { id: '3', usuario: 'mozo', nombre: 'Marta Moza', rol: 'BARISTA' } });
    expect(usuarios.actualizar).toHaveBeenCalledTimes(1);
    expect(usuarios.actualizar).toHaveBeenCalledWith(3, { rol: 'barista' });
  });

  it('CA-4: al cambiar el rol se cierran todas las sesiones del usuario modificado', async () => {
    vi.mocked(usuarios.actualizar).mockResolvedValue(filaDeBase(3, 'mozo', 'barista', 'Marta Moza'));

    await ejecutar(servidor, CAMBIAR_ROL, { usuarioId: '3', rol: 'BARISTA' }, contextoAdmin());

    expect(destruirSesionesDeUsuario).toHaveBeenCalledTimes(1);
    expect(destruirSesionesDeUsuario).toHaveBeenCalledWith(3);
  });

  it.each(['BARISTA', 'ADMIN'])(
    'CA-5: el admin no puede cambiar su propio rol (a %s): FORBIDDEN y nada cambia',
    async (rol) => {
      const resultado = await ejecutar(servidor, CAMBIAR_ROL, { usuarioId: '1', rol }, contextoAdmin());

      expect(codigoDe(resultado)).toBe('FORBIDDEN');
      expect(resultado.errors?.[0]?.message).toBe('No podés cambiar tu propio rol.');
      expect(resultado.data ?? null).toBeNull();
      expect(usuarios.actualizar).not.toHaveBeenCalled();
      expect(destruirSesionesDeUsuario).not.toHaveBeenCalled();
    }
  );

  it('CA-6: un usuario inexistente es NOT_FOUND y no se cierra ninguna sesión', async () => {
    vi.mocked(usuarios.actualizar).mockResolvedValue(null);

    const resultado = await ejecutar(servidor, CAMBIAR_ROL, { usuarioId: '9999', rol: 'MOZO' }, contextoAdmin());

    expect(codigoDe(resultado)).toBe('NOT_FOUND');
    expect(resultado.errors?.[0]?.message).toBe('Usuario no encontrado.');
    expect(resultado.data ?? null).toBeNull();
    expect(destruirSesionesDeUsuario).not.toHaveBeenCalled();
  });

  it.each(['SUPERADMIN', 'admin'])(
    'CA-7: el rol "%s" en variables no está en la lista cerrada: BAD_USER_INPUT sin llamar a actualizar',
    async (rol) => {
      const resultado = await ejecutar(servidor, CAMBIAR_ROL, { usuarioId: '3', rol }, contextoAdmin());

      expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
      expect(usuarios.actualizar).not.toHaveBeenCalled();
      expect(destruirSesionesDeUsuario).not.toHaveBeenCalled();
    }
  );

  it('CA-7: un usuarioId que no es entero positivo es BAD_USER_INPUT sin llamar a actualizar', async () => {
    const resultado = await ejecutar(servidor, CAMBIAR_ROL, { usuarioId: 'abc', rol: 'MOZO' }, contextoAdmin());

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.data ?? null).toBeNull();
    expect(usuarios.actualizar).not.toHaveBeenCalled();
    expect(destruirSesionesDeUsuario).not.toHaveBeenCalled();
  });

  it('CA-8: asignar el rol que ya tiene termina bien y devuelve el usuario', async () => {
    vi.mocked(usuarios.actualizar).mockResolvedValue(filaDeBase(2, 'barista', 'barista', 'Bruno Barista'));

    const resultado = await ejecutar(servidor, CAMBIAR_ROL, { usuarioId: '2', rol: 'BARISTA' }, contextoAdmin());

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data).toEqual({ cambiarRol: { id: '2', usuario: 'barista', nombre: 'Bruno Barista', rol: 'BARISTA' } });
    expect(usuarios.actualizar).toHaveBeenCalledWith(2, { rol: 'barista' });
  });
});
