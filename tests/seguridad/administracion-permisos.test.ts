/**
 * 040 · US6 · Solo un administrador puede administrar (fallas 18/19 del TP4).
 *
 * Matriz 5 operaciones × 4 contextos (anónimo, cliente, mozo, barista) con los
 * servicios simulados: el rol se controla en cada resolver, antes de validar
 * la entrada o buscar nada, y ningún servicio se llama.
 */
import type { ApolloServer } from '@apollo/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { MENSAJE_SIN_PERMISOS, MENSAJE_SIN_SESION } from '../../src/graphql/autorizacion';
import type { Contexto } from '../../src/graphql/contexto';
import { crearServidorApollo } from '../../src/graphql/servidor';
import { destruirSesionesDeUsuario } from '../../src/middleware/sesion';
import * as conexion from '../../src/services/conexion.service';
import * as reportes from '../../src/services/reportes.service';
import * as usuarios from '../../src/services/usuarios.service';
import type { Rol } from '../../src/tipos';
import { codigoDe, crearContextoDePrueba, ejecutar, usuarioDePrueba, type Resultado } from '../helpers-graphql';

vi.mock('../../src/services/usuarios.service');
vi.mock('../../src/services/reportes.service');
vi.mock('../../src/services/conexion.service');
vi.mock('../../src/middleware/sesion');

const USUARIOS = 'query Usuarios { usuarios { id usuario nombre rol } }';
const CAMBIAR_ROL =
  'mutation CambiarRol($usuarioId: ID!, $rol: Rol!) { cambiarRol(usuarioId: $usuarioId, rol: $rol) { id usuario rol } }';
const REPORTE_ORIGEN =
  'query ReportePorOrigen($desde: String, $hasta: String) { reportePorOrigen(desde: $desde, hasta: $hasta) { origen unidades facturado productos { nombre unidades total } } }';
const RESUMEN_VENTAS =
  'query ResumenVentas { resumenVentas { facturacion pedidos ticketPromedio masVendido { productoId nombre unidades } unidadesPorTipo { tipo unidades } } }';
const PROBAR_CONEXION = 'mutation ProbarConexion($host: String!) { probarConexion(host: $host) }';

interface Operacion {
  nombre: string;
  query: string;
  variables: Record<string, unknown>;
}

/** Las cinco operaciones de administración con una entrada válida. */
const OPERACIONES: Operacion[] = [
  { nombre: 'usuarios', query: USUARIOS, variables: {} },
  { nombre: 'cambiarRol', query: CAMBIAR_ROL, variables: { usuarioId: '3', rol: 'BARISTA' } },
  { nombre: 'reportePorOrigen', query: REPORTE_ORIGEN, variables: { desde: '2026-12-01', hasta: '2026-12-10' } },
  { nombre: 'resumenVentas', query: RESUMEN_VENTAS, variables: {} },
  { nombre: 'probarConexion', query: PROBAR_CONEXION, variables: { host: '127.0.0.1' } },
];

const ROLES_NO_ADMIN: Rol[] = ['cliente', 'mozo', 'barista'];

const MATRIZ_NO_ADMIN = ROLES_NO_ADMIN.flatMap((rol) => OPERACIONES.map((op) => ({ rol, ...op })));

/** Entradas inválidas o inexistentes: el rol se controla antes que la entrada. */
const ENTRADAS_INVALIDAS: Operacion[] = [
  { nombre: 'cambiarRol (usuario inexistente)', query: CAMBIAR_ROL, variables: { usuarioId: '9999', rol: 'ADMIN' } },
  { nombre: 'reportePorOrigen (fecha imposible)', query: REPORTE_ORIGEN, variables: { desde: '2026-02-30' } },
  { nombre: 'probarConexion (host fuera de la lista)', query: PROBAR_CONEXION, variables: { host: '8.8.8.8' } },
];

let servidor: ApolloServer<Contexto>;

beforeEach(() => {
  servidor = crearServidorApollo({ produccion: false });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
});
afterEach(() => {
  vi.clearAllMocks();
  vi.restoreAllMocks();
});

function contextoDe(rol: Rol | null): Contexto {
  return crearContextoDePrueba(rol ? usuarioDePrueba(rol, 3) : null).contexto;
}

function esperarQueNingunServicioSeLlamo(): void {
  expect(usuarios.listar).not.toHaveBeenCalled();
  expect(usuarios.actualizar).not.toHaveBeenCalled();
  expect(reportes.ventasPorOrigen).not.toHaveBeenCalled();
  expect(reportes.resumenVentas).not.toHaveBeenCalled();
  expect(conexion.probarConexion).not.toHaveBeenCalled();
  expect(destruirSesionesDeUsuario).not.toHaveBeenCalled();
}

function esperarRechazo(resultado: Resultado, codigo: 'UNAUTHENTICATED' | 'FORBIDDEN', mensaje: string): void {
  expect(codigoDe(resultado)).toBe(codigo);
  expect(resultado.errors).toHaveLength(1);
  expect(resultado.errors?.[0]?.message).toBe(mensaje);
  expect(resultado.data ?? null).toBeNull();
}

describe('administración · sin sesión', () => {
  it.each(OPERACIONES)('CA-23: anónimo en $nombre → UNAUTHENTICATED, sin data y sin llamar a servicios', async (op) => {
    const resultado = await ejecutar(servidor, op.query, op.variables, contextoDe(null));

    esperarRechazo(resultado, 'UNAUTHENTICATED', MENSAJE_SIN_SESION);
    esperarQueNingunServicioSeLlamo();
  });
});

describe('administración · roles que no son admin', () => {
  it.each(MATRIZ_NO_ADMIN)('CA-24: $rol en $nombre → FORBIDDEN, sin data y sin llamar a servicios', async (caso) => {
    const resultado = await ejecutar(servidor, caso.query, caso.variables, contextoDe(caso.rol));

    esperarRechazo(resultado, 'FORBIDDEN', MENSAJE_SIN_PERMISOS);
    esperarQueNingunServicioSeLlamo();
  });
});

describe('administración · el rol se controla antes que la entrada', () => {
  it.each(ENTRADAS_INVALIDAS)('CA-25: mozo en $nombre → FORBIDDEN, no NOT_FOUND ni BAD_USER_INPUT', async (op) => {
    const resultado = await ejecutar(servidor, op.query, op.variables, contextoDe('mozo'));

    expect(codigoDe(resultado)).not.toBe('NOT_FOUND');
    expect(codigoDe(resultado)).not.toBe('BAD_USER_INPUT');
    esperarRechazo(resultado, 'FORBIDDEN', MENSAJE_SIN_PERMISOS);
    esperarQueNingunServicioSeLlamo();
  });
});
