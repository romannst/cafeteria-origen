/** F1 · contrato de autorización: contextos de anónimo, cliente, barista y admin. */
import { describe, expect, it } from 'vitest';

import { exigirRol, exigirSesion } from '../../../src/graphql/autorizacion';
import type { Rol } from '../../../src/tipos';
import { crearContextoDePrueba, usuarioDePrueba } from '../../helpers-graphql';

function codigoAlLlamar(fn: () => unknown): unknown {
  try {
    fn();
  } catch (error) {
    return (error as { extensions?: { code?: string } }).extensions?.code;
  }
  return 'NO_LANZO';
}

describe('exigirSesion', () => {
  it('sin sesión lanza UNAUTHENTICATED', () => {
    const { contexto } = crearContextoDePrueba(null);
    expect(codigoAlLlamar(() => exigirSesion(contexto))).toBe('UNAUTHENTICATED');
  });

  it.each<Rol>(['cliente', 'mozo', 'barista', 'admin'])('con sesión de %s devuelve el usuario', (rol) => {
    const usuario = usuarioDePrueba(rol);
    const { contexto } = crearContextoDePrueba(usuario);
    expect(exigirSesion(contexto)).toBe(usuario);
  });
});

describe('exigirRol', () => {
  it('sin sesión lanza UNAUTHENTICATED (no FORBIDDEN)', () => {
    const { contexto } = crearContextoDePrueba(null);
    expect(codigoAlLlamar(() => exigirRol(contexto, 'admin'))).toBe('UNAUTHENTICATED');
  });

  it.each<[Rol, Rol[]]>([
    ['cliente', ['admin']],
    ['cliente', ['barista', 'admin']],
    ['mozo', ['admin']],
    ['barista', ['admin']],
  ])('un %s no alcanza para %j: FORBIDDEN', (rol, permitidos) => {
    const { contexto } = crearContextoDePrueba(usuarioDePrueba(rol));
    expect(codigoAlLlamar(() => exigirRol(contexto, ...permitidos))).toBe('FORBIDDEN');
  });

  it.each<[Rol, Rol[]]>([
    ['admin', ['admin']],
    ['barista', ['barista', 'admin']],
    ['mozo', ['barista', 'mozo', 'admin']],
  ])('un %s sí alcanza para %j', (rol, permitidos) => {
    const usuario = usuarioDePrueba(rol);
    const { contexto } = crearContextoDePrueba(usuario);
    expect(exigirRol(contexto, ...permitidos)).toBe(usuario);
  });

  it('el mensaje de FORBIDDEN no revela qué roles se necesitaban', () => {
    const { contexto } = crearContextoDePrueba(usuarioDePrueba('cliente'));
    try {
      exigirRol(contexto, 'admin');
    } catch (error) {
      expect((error as Error).message).toBe('No tenés permisos para esta operación.');
    }
  });
});
