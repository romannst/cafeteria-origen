/** Falla 26 · límite de alias por operación (regla de validación, sin servidor). */
import { buildSchema, parse, validate } from 'graphql';
import { describe, expect, it } from 'vitest';

import { MAX_ALIAS, reglaLimiteAlias } from '../../../src/graphql/seguridad';
import { cargarEsquema } from '../../../src/graphql/servidor';

const esquema = buildSchema(cargarEsquema());
const revisar = (query: string, max?: number) => validate(esquema, parse(query), [reglaLimiteAlias(max)]);
const logins = (cantidad: number) =>
  Array.from({ length: cantidad }, (_, i) => `a${i}: login(usuario: "u", contrasena: "c${i}") { id }`).join(' ');

describe('reglaLimiteAlias', () => {
  it('CA-1: el máximo configurado es 5', () => {
    expect(MAX_ALIAS).toBe(5);
  });

  it('CA-1: 5 alias se aceptan', () => {
    expect(revisar(`mutation { ${logins(5)} }`)).toEqual([]);
  });

  it('CA-1: 6 alias se rechazan con TOO_MANY_REQUESTS', () => {
    const errores = revisar(`mutation { ${logins(6)} }`);
    expect(errores).toHaveLength(1);
    expect(errores[0]?.extensions.code).toBe('TOO_MANY_REQUESTS');
    expect(errores[0]?.message).toBe('La operación usa 6 alias y el máximo es 5.');
  });

  it('CA-1: 100 alias se rechazan igual', () => {
    expect(revisar(`mutation { ${logins(100)} }`)[0]?.extensions.code).toBe('TOO_MANY_REQUESTS');
  });

  it('CA-2: los campos sin alias no cuentan', () => {
    expect(revisar('{ yo { id usuario rol } }')).toEqual([]);
  });

  it('CA-2: los alias dentro de fragmentos cuentan, con nombre o en línea', () => {
    const conNombre = `mutation { ...L } fragment L on Mutation { ${logins(6)} }`;
    const enLinea = `mutation { ... on Mutation { ${logins(6)} } }`;
    expect(revisar(conNombre)[0]?.extensions.code).toBe('TOO_MANY_REQUESTS');
    expect(revisar(enLinea)[0]?.extensions.code).toBe('TOO_MANY_REQUESTS');
  });

  it('CA-2: los alias anidados en campos hijos cuentan', () => {
    const query = '{ pedidos { x: id y: id z: id mesa { n: numero m: id o: id } } }';
    expect(revisar(query)[0]?.message).toBe('La operación usa 6 alias y el máximo es 5.');
  });

  it('CA-2: un fragmento usado varias veces se cuenta una sola vez', () => {
    const query = `mutation { ...L ...L ...L } fragment L on Mutation { ${logins(5)} }`;
    expect(revisar(query)).toEqual([]);
  });

  it('CA-3: el máximo se puede cambiar por parámetro', () => {
    expect(revisar(`mutation { ${logins(2)} }`, 1)[0]?.extensions.code).toBe('TOO_MANY_REQUESTS');
  });
});
