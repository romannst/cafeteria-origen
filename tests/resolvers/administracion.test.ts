/** 040 · resolvers de administración con `server.executeOperation` (sin HTTP, sin base de datos). */
import type { ApolloServer } from '@apollo/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import type { Contexto } from '../../src/graphql/contexto';
import { crearServidorApollo } from '../../src/graphql/servidor';
import { destruirSesionesDeUsuario } from '../../src/middleware/sesion';
import * as conexion from '../../src/services/conexion.service';
import * as reportes from '../../src/services/reportes.service';
import type { ReporteOrigen, ResumenVentas } from '../../src/services/reportes.service';
import * as usuarios from '../../src/services/usuarios.service';
import type { Rol, UsuarioPublico } from '../../src/tipos';
import { codigoDe, crearContextoDePrueba, ejecutar, usuarioDePrueba } from '../helpers-graphql';

vi.mock('../../src/services/usuarios.service');
vi.mock('../../src/services/reportes.service');
vi.mock('../../src/services/conexion.service');
vi.mock('../../src/middleware/sesion');

const USUARIOS = 'query Usuarios { usuarios { id usuario nombre rol } }';
const REPORTE_POR_ORIGEN =
  'query ReportePorOrigen($desde: String, $hasta: String) { reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado productos { nombre unidades total } } }';
const RESUMEN_VENTAS =
  'query ResumenVentas { resumenVentas { facturacion pedidos ticketPromedio masVendido { productoId nombre unidades } unidadesPorTipo { tipo unidades } } }';
const CAMBIAR_ROL =
  'mutation CambiarRol($usuarioId: ID!, $rol: Rol!) { cambiarRol(usuarioId: $usuarioId, rol: $rol) { id usuario nombre rol } }';
const PROBAR_CONEXION = 'mutation ProbarConexion($host: String!) { probarConexion(host: $host) }';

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

  it("CA-32: un usuario con nombre NULL en la base llega con nombre '' sin errors, y los demás completos", async () => {
    const filas: UsuarioPublico[] = FILAS.map((fila) => (fila.id === 3 ? { ...fila, nombre: null } : fila));
    vi.mocked(usuarios.listar).mockResolvedValue(filas);

    const resultado = await ejecutar(servidor, USUARIOS, {}, contextoAdmin());

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data).toEqual({
      usuarios: [
        { id: '1', usuario: 'admin', nombre: 'Ana Admin', rol: 'ADMIN' },
        { id: '2', usuario: 'barista', nombre: 'Bruno Barista', rol: 'BARISTA' },
        { id: '3', usuario: 'mozo', nombre: '', rol: 'MOZO' },
        { id: '4', usuario: 'cliente', nombre: 'Carlos Cliente', rol: 'CLIENTE' },
      ],
    });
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

describe('reportePorOrigen', () => {
  const REPORTE: ReporteOrigen[] = [
    {
      origen: 'Brasil',
      unidades: 3,
      facturado: 15060,
      productos: [{ nombre: 'Espresso Pocillo Brasil', unidades: 3, total: 15060 }],
    },
    { origen: 'Colombia', unidades: 0, facturado: 0, productos: [] },
    {
      origen: 'Etiopía',
      unidades: 3,
      facturado: 14400,
      productos: [
        { nombre: 'Filtrado Mediano Etiopía', unidades: 2, total: 9600 },
        { nombre: 'Espresso Pocillo Etiopía', unidades: 1, total: 4800 },
      ],
    },
  ];

  it('CA-9 y CA-31: el admin recibe las tres filas del servicio con su detalle por producto', async () => {
    vi.mocked(reportes.ventasPorOrigen).mockResolvedValue(REPORTE);

    const resultado = await ejecutar(servidor, REPORTE_POR_ORIGEN, {}, contextoAdmin());

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data).toEqual({ reportePorOrigen: REPORTE });
    expect(reportes.ventasPorOrigen).toHaveBeenCalledTimes(1);
    expect(reportes.ventasPorOrigen).toHaveBeenCalledWith({ desde: undefined, hasta: undefined });
  });

  it('CA-11: con solo "desde", el servicio recibe { desde, hasta: undefined }', async () => {
    vi.mocked(reportes.ventasPorOrigen).mockResolvedValue(REPORTE);

    const resultado = await ejecutar(servidor, REPORTE_POR_ORIGEN, { desde: '2026-12-05' }, contextoAdmin());

    expect(resultado.errors).toBeUndefined();
    expect(reportes.ventasPorOrigen).toHaveBeenCalledWith({ desde: '2026-12-05', hasta: undefined });
  });

  it.each<[string, Record<string, string>]>([
    ['CA-13: "desde" con un día que no existe', { desde: '2026-02-30' }],
    ['CA-13: "hasta" sin el formato AAAA-MM-DD', { hasta: '2026-2-3' }],
    ['CA-13: "desde" con texto de inyección', { desde: "2026-12-01'; DROP TABLE pedidos;--" }],
    ['CA-14: "desde" posterior a "hasta"', { desde: '2026-12-10', hasta: '2026-12-01' }],
  ])('%s es BAD_USER_INPUT y el servicio no se llama', async (_caso, variables) => {
    const resultado = await ejecutar(servidor, REPORTE_POR_ORIGEN, variables, contextoAdmin());

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.data ?? null).toBeNull();
    expect(reportes.ventasPorOrigen).not.toHaveBeenCalled();
  });
});

describe('resumenVentas', () => {
  it('CA-16: el admin recibe los cinco indicadores, con los tipos como EXPRESO, FILTRADO y PASTELERIA', async () => {
    const resumen: ResumenVentas = {
      facturacion: 12400,
      pedidos: 3,
      ticketPromedio: 4133,
      masVendido: { productoId: 7, nombre: 'Espresso Pocillo Brasil', unidades: 5 },
      unidadesPorTipo: [
        { tipo: 'espresso', unidades: 9 },
        { tipo: 'filtrado', unidades: 2 },
        { tipo: 'pasteleria', unidades: 4 },
      ],
    };
    vi.mocked(reportes.resumenVentas).mockResolvedValue(resumen);

    const resultado = await ejecutar(servidor, RESUMEN_VENTAS, {}, contextoAdmin());

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data).toEqual({
      resumenVentas: {
        facturacion: 12400,
        pedidos: 3,
        ticketPromedio: 4133,
        masVendido: { productoId: '7', nombre: 'Espresso Pocillo Brasil', unidades: 5 },
        unidadesPorTipo: [
          { tipo: 'EXPRESO', unidades: 9 },
          { tipo: 'FILTRADO', unidades: 2 },
          { tipo: 'PASTELERIA', unidades: 4 },
        ],
      },
    });
    expect(reportes.resumenVentas).toHaveBeenCalledTimes(1);
  });

  it('CA-17: sin ventas, masVendido es null sin errores', async () => {
    vi.mocked(reportes.resumenVentas).mockResolvedValue({
      facturacion: 0,
      pedidos: 0,
      ticketPromedio: 0,
      masVendido: null,
      unidadesPorTipo: [
        { tipo: 'espresso', unidades: 0 },
        { tipo: 'filtrado', unidades: 0 },
        { tipo: 'pasteleria', unidades: 0 },
      ],
    });

    const resultado = await ejecutar(servidor, RESUMEN_VENTAS, {}, contextoAdmin());

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data).toEqual({
      resumenVentas: {
        facturacion: 0,
        pedidos: 0,
        ticketPromedio: 0,
        masVendido: null,
        unidadesPorTipo: [
          { tipo: 'EXPRESO', unidades: 0 },
          { tipo: 'FILTRADO', unidades: 0 },
          { tipo: 'PASTELERIA', unidades: 0 },
        ],
      },
    });
  });
});

describe('probarConexion', () => {
  it('CA-19: si el servicio da true, el admin recibe true y el servicio recibe el host tal cual', async () => {
    vi.mocked(conexion.probarConexion).mockResolvedValue(true);

    const resultado = await ejecutar(servidor, PROBAR_CONEXION, { host: 'localhost' }, contextoAdmin());

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data).toEqual({ probarConexion: true });
    expect(conexion.probarConexion).toHaveBeenCalledTimes(1);
    expect(conexion.probarConexion).toHaveBeenCalledWith('localhost');
  });

  it('CA-20: si el servicio da false, el admin recibe false sin errors', async () => {
    vi.mocked(conexion.probarConexion).mockResolvedValue(false);

    const resultado = await ejecutar(servidor, PROBAR_CONEXION, { host: 'db' }, contextoAdmin());

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data).toEqual({ probarConexion: false });
    expect(conexion.probarConexion).toHaveBeenCalledWith('db');
  });

  it('CA-21: host "db; ls" es BAD_USER_INPUT, no repite el valor y el servicio no se llama', async () => {
    const resultado = await ejecutar(servidor, PROBAR_CONEXION, { host: 'db; ls' }, contextoAdmin());

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.data ?? null).toBeNull();
    expect(JSON.stringify(resultado)).not.toContain('db; ls');
    expect(conexion.probarConexion).not.toHaveBeenCalled();
  });
});
