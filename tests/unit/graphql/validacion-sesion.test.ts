/** F8 · validación de entrada (Zod) del login. */
import { describe, expect, it } from 'vitest';

import { validarLogin } from '../../../src/graphql/validacion-sesion';

function falla(entrada: unknown) {
  try {
    validarLogin(entrada);
  } catch (error) {
    const e = error as Error & { extensions?: { code?: string } };
    return { codigo: e.extensions?.code, mensaje: e.message };
  }
  return null;
}

describe('validarLogin', () => {
  it('CA-4: acepta usuario y contraseña de texto', () => {
    expect(validarLogin({ usuario: 'ana', contrasena: 'clave' })).toEqual({ usuario: 'ana', contrasena: 'clave' });
  });

  it('CA-4: usuario o contraseña vacíos son BAD_USER_INPUT', () => {
    expect(falla({ usuario: '', contrasena: 'x' })).toEqual({ codigo: 'BAD_USER_INPUT', mensaje: 'Falta usuario o contraseña.' });
    expect(falla({ usuario: 'x', contrasena: '' })).toEqual({ codigo: 'BAD_USER_INPUT', mensaje: 'Falta usuario o contraseña.' });
  });

  it('CA-4: tipos que no son texto son BAD_USER_INPUT', () => {
    expect(falla({ usuario: { a: 1 }, contrasena: 'x' })?.codigo).toBe('BAD_USER_INPUT');
    expect(falla({ usuario: 'x', contrasena: ['x'] })?.codigo).toBe('BAD_USER_INPUT');
    expect(falla(undefined)?.codigo).toBe('BAD_USER_INPUT');
  });

  it('CA-4: usuario o contraseña desmesurados se rechazan antes de llegar a bcrypt', () => {
    expect(falla({ usuario: 'u'.repeat(257), contrasena: 'x' })?.mensaje).toBe('El usuario es demasiado largo.');
    expect(falla({ usuario: 'x', contrasena: 'c'.repeat(1025) })?.mensaje).toBe('La contraseña es demasiado larga.');
  });
});
