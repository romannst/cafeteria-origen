import { describe, expect, it } from 'vitest';
import { normalizarPaginacion, validarTransicionEstado } from '../../../src/graphql/validacion-cola';

describe('Validación cola (F6/F28)', () => {
  it('CA-7: aplica tope máximo de paginación', () => {
    expect(normalizarPaginacion({ limite: 999, pagina: 1 })).toEqual({ limite: 50, pagina: 1 });
    expect(normalizarPaginacion({ limite: 0, pagina: 0 })).toEqual({ limite: 20, pagina: 1 });
    expect(normalizarPaginacion({})).toEqual({ limite: 20, pagina: 1 });
  });

  it('CA-2: permite transiciones válidas', () => {
    expect(validarTransicionEstado('PENDIENTE', 'EN_PREPARACION')).toBe(true);
    expect(validarTransicionEstado('EN_PREPARACION', 'LISTO')).toBe(true);
    expect(validarTransicionEstado('LISTO', 'ENTREGADO')).toBe(true);
    expect(validarTransicionEstado('PENDIENTE', 'CANCELADO')).toBe(true);
  });

  it('CA-2/CA-3: rechaza transiciones inválidas', () => {
    expect(validarTransicionEstado('PENDIENTE', 'LISTO')).toBe(false);
    expect(validarTransicionEstado('EN_PREPARACION', 'CANCELADO')).toBe(false);
    expect(validarTransicionEstado('LISTO', 'CANCELADO')).toBe(false);
    expect(validarTransicionEstado('ENTREGADO', 'PENDIENTE')).toBe(false);
  });
});
