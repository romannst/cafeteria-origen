/** Falla 27 · límite de profundidad (regla de validación, sin servidor). */
import { buildSchema, parse, validate } from 'graphql';
import { describe, expect, it } from 'vitest';

import { MAX_PROFUNDIDAD, reglaLimiteProfundidad } from '../../../src/graphql/seguridad';
import { cargarEsquema } from '../../../src/graphql/servidor';

const esquema = buildSchema(cargarEsquema());
const revisar = (query: string, max?: number) => validate(esquema, parse(query), [reglaLimiteProfundidad(max)]);

/** Anida `pedidos { mesa { pedidos ... } }` hasta lograr exactamente `niveles` de profundidad. */
function consultaDeProfundidad(niveles: number): string {
  const campos = ['pedidos', 'mesa'];
  let cuerpo = 'id';
  for (let nivel = niveles - 1; nivel >= 1; nivel--) cuerpo = `${campos[(nivel - 1) % 2]} { ${cuerpo} }`;
  return `{ ${cuerpo} }`;
}

describe('reglaLimiteProfundidad', () => {
  it('CA-1: el máximo configurado es 6', () => {
    expect(MAX_PROFUNDIDAD).toBe(6);
  });

  it('CA-1: una operación de exactamente 6 niveles se acepta', () => {
    expect(revisar('{ pedidos { mesa { pedidos { mesa { pedidos { id } } } } } }')).toEqual([]);
  });

  it('CA-1: una operación de 7 niveles se rechaza con TOO_MANY_REQUESTS', () => {
    const errores = revisar('{ pedidos { mesa { pedidos { mesa { pedidos { mesa { id } } } } } } }');
    expect(errores).toHaveLength(1);
    expect(errores[0]?.extensions.code).toBe('TOO_MANY_REQUESTS');
    expect(errores[0]?.message).toBe('La consulta tiene 7 niveles de profundidad y el máximo es 6.');
  });

  it('CA-1: el ataque de la falla (pedidos → mesa → pedidos → ...) a 30 niveles se rechaza', () => {
    const errores = revisar(consultaDeProfundidad(30));
    expect(errores[0]?.extensions.code).toBe('TOO_MANY_REQUESTS');
  });

  it('CA-2: los fragmentos con nombre cuentan para la profundidad', () => {
    const query = `
      query { pedidos { ...A } }
      fragment A on Pedido { mesa { ...B } }
      fragment B on Mesa { pedidos { mesa { pedidos { mesa { id } } } } }`;
    expect(revisar(query)[0]?.extensions.code).toBe('TOO_MANY_REQUESTS');
  });

  it('CA-2: los fragmentos en línea cuentan para la profundidad', () => {
    const query = '{ pedidos { ... on Pedido { mesa { ... on Mesa { pedidos { mesa { pedidos { mesa { id } } } } } } } } }';
    expect(revisar(query)[0]?.extensions.code).toBe('TOO_MANY_REQUESTS');
  });

  it('CA-2: usar un fragmento dentro del límite no se rechaza', () => {
    const query = 'query { pedidos { ...A } } fragment A on Pedido { mesa { numero } }';
    expect(revisar(query)).toEqual([]);
  });

  it('CA-2: una cadena de fragmentos que se duplican se mide rápido (no explota)', () => {
    const niveles = 40;
    const fragmentos = Array.from({ length: niveles }, (_, i) =>
      `fragment F${i} on Pedido { id ...F${i + 1} ...F${i + 1} }`
    ).join('\n');
    const query = `query { pedidos { ...F0 } }\n${fragmentos}\nfragment F${niveles} on Pedido { id }`;
    const inicio = Date.now();
    revisar(query);
    expect(Date.now() - inicio).toBeLessThan(500);
  });

  it('CA-2: un ciclo de fragmentos no cuelga la regla', () => {
    const query = 'query { pedidos { ...A } } fragment A on Pedido { id ...B } fragment B on Pedido { ...A }';
    expect(() => revisar(query)).not.toThrow();
  });

  it('CA-4: __typename y la introspección no suman niveles', () => {
    expect(revisar('{ pedidos { mesa { pedidos { mesa { pedidos { __typename } } } } } }')).toEqual([]);
    expect(revisar('{ __schema { types { fields { type { ofType { ofType { name } } } } } } }')).toEqual([]);
  });

  it('CA-5: el máximo se puede cambiar por parámetro', () => {
    expect(revisar('{ pedidos { mesa { numero } } }', 3)).toEqual([]);
    expect(revisar('{ pedidos { mesa { numero } } }', 2)[0]?.extensions.code).toBe('TOO_MANY_REQUESTS');
  });

  it('cada operación del documento se mide por separado', () => {
    const query = 'query Poca { yo { id } } query Mucha { pedidos { mesa { pedidos { mesa { pedidos { mesa { id } } } } } } }';
    expect(revisar(query)).toHaveLength(1);
  });
});
