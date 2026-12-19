/** 040 · validación de entrada (Zod) de las operaciones de administración. */
import { describe, expect, it } from 'vitest';

import { validarHost, validarIdUsuario, validarRango } from '../../../src/graphql/validacion-admin';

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

describe('validarRango', () => {
  it.each<[string, { desde?: string | null; hasta?: string | null }, { desde?: string; hasta?: string }]>([
    ['solo desde', { desde: '2026-12-05' }, { desde: '2026-12-05', hasta: undefined }],
    ['solo hasta', { hasta: '2026-12-10' }, { desde: undefined, hasta: '2026-12-10' }],
    ['ninguna', {}, { desde: undefined, hasta: undefined }],
    ['ninguna (null)', { desde: null, hasta: null }, { desde: undefined, hasta: undefined }],
    ['desde = hasta', { desde: '2026-12-10', hasta: '2026-12-10' }, { desde: '2026-12-10', hasta: '2026-12-10' }],
    ['desde < hasta', { desde: '2026-12-05', hasta: '2026-12-10' }, { desde: '2026-12-05', hasta: '2026-12-10' }],
  ])('CA-11: %s es un rango válido', (_caso, entrada, esperado) => {
    expect(validarRango(entrada)).toEqual(esperado);
  });

  const FECHAS_INVALIDAS = ['2026-2-3', '2026-02-30', '2026-13-01', '', "2026-12-01'; DROP TABLE pedidos;--"];

  it.each(FECHAS_INVALIDAS)(
    'CA-13: "desde" = "%s" es BAD_USER_INPUT, nombra "desde" y no repite el valor',
    (fecha) => {
      const error = falla(() => validarRango({ desde: fecha }));

      expect(error?.codigo).toBe('BAD_USER_INPUT');
      expect(error?.mensaje).toContain('"desde"');
      if (fecha) expect(error?.mensaje).not.toContain(fecha);
    }
  );

  it.each(FECHAS_INVALIDAS)(
    'CA-13: "hasta" = "%s" es BAD_USER_INPUT, nombra "hasta" y no repite el valor',
    (fecha) => {
      const error = falla(() => validarRango({ hasta: fecha }));

      expect(error?.codigo).toBe('BAD_USER_INPUT');
      expect(error?.mensaje).toContain('"hasta"');
      if (fecha) expect(error?.mensaje).not.toContain(fecha);
    }
  );

  it('CA-14: "desde" posterior a "hasta" es BAD_USER_INPUT con el mensaje del rango', () => {
    const error = falla(() => validarRango({ desde: '2026-12-10', hasta: '2026-12-01' }));

    expect(error?.codigo).toBe('BAD_USER_INPUT');
    expect(error?.mensaje).toBe('"desde" no puede ser posterior a "hasta".');
  });
});

describe('validarHost', () => {
  it.each(['127.0.0.1', 'localhost', 'db'])('CA-21: acepta "%s" y lo devuelve tal cual', (host) => {
    expect(validarHost(host)).toBe(host);
  });

  it.each(['8.8.8.8', 'db; cat /etc/passwd', 'localhost && ls', 'DB', ' localhost', ''])(
    'CA-21: rechaza "%s" con BAD_USER_INPUT y un mensaje que no repite el valor',
    (host) => {
      const error = falla(() => validarHost(host));

      expect(error?.codigo).toBe('BAD_USER_INPUT');
      expect(error?.mensaje).toBeTruthy();
      // Se revisa el valor recibido salvo que, sin espacios, sea un host permitido: el
      // mensaje puede nombrar la lista ("127.0.0.1, localhost o db").
      if (host.trim() && !['127.0.0.1', 'localhost', 'db'].includes(host.trim())) {
        expect(error?.mensaje).not.toContain(host);
      }
    }
  );
});
