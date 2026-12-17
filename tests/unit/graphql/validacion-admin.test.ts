/** 040 · validación de entrada (Zod) de las operaciones de administración. */
import { describe, expect, it } from 'vitest';

import { validarIdUsuario } from '../../../src/graphql/validacion-admin';

function falla(validar: () => unknown) {
  try {
    validar();
  } catch (error) {
    const e = error as Error & { extensions?: { code?: string } };
    return { codigo: e.extensions?.code, mensaje: e.message };
  }
  return null;
}

describe('validarIdUsuario', () => {
  it.each<[string, number]>([
    ['1', 1],
    ['2147483647', 2147483647],
  ])('CA-7: acepta "%s" y devuelve el número %i', (entrada, esperado) => {
    expect(validarIdUsuario(entrada)).toBe(esperado);
  });

  it.each(['0', '-1', 'abc', '1.5', ' 1', '', '2147483648'])(
    'CA-7: rechaza "%s" con BAD_USER_INPUT y un mensaje que no repite el valor',
    (entrada) => {
      const error = falla(() => validarIdUsuario(entrada));

      expect(error?.codigo).toBe('BAD_USER_INPUT');
      expect(error?.mensaje).toBeTruthy();
      // Un texto vacío está contenido en cualquier mensaje: solo se revisan los no vacíos.
      if (entrada.trim()) expect(error?.mensaje).not.toContain(entrada.trim());
    }
  );
});
