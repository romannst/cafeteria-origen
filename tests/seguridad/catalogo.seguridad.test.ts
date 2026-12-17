/**
 * Spec 010 · US4: los filtros del catálogo no sirven para atacar.
 * Sin regresiones de las fallas 1 a 7 del TP4 en la puerta GraphQL.
 * `src/db` se reemplaza con las filas de la carga inicial (research R8): además
 * del resultado, se verifica que ningún texto de un filtro llega al SQL.
 */
import type { ApolloServer } from '@apollo/server';
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import type { Contexto } from '../../src/graphql/contexto';
import { crearServidorApollo } from '../../src/graphql/servidor';
import { consultaFalsa, filasIniciales } from '../helpers-catalogo';
import { codigoDe, crearAppDePrueba, ejecutar } from '../helpers-graphql';

vi.mock('../../src/db');

const PRODUCTOS =
  'query Productos($filtro: FiltroProductos) { productos(filtro: $filtro) { id nombre descripcion variedad { nombre } } }';

interface ProductoGraphQL {
  id: string;
  nombre: string;
  descripcion: string;
  variedad: { nombre: string } | null;
}

let servidor: ApolloServer<Contexto>;

beforeEach(() => {
  servidor = crearServidorApollo({ produccion: true });
  vi.spyOn(console, 'error').mockImplementation(() => undefined);
  vi.mocked(db.query).mockReset();
  vi.mocked(db.query).mockImplementation(consultaFalsa(filasIniciales()) as typeof db.query);
});
afterEach(() => vi.restoreAllMocks());

/** Todo lo que recibió db.query (SQL y parámetros), como un solo texto. */
function loQueLlegoAlSql(): string {
  return JSON.stringify(vi.mocked(db.query).mock.calls);
}

async function productos(filtro: Record<string, unknown>): Promise<ProductoGraphQL[]> {
  const resultado = await ejecutar(servidor, PRODUCTOS, { filtro });
  expect(resultado.errors).toBeUndefined();
  return (resultado.data as { productos: ProductoGraphQL[] }).productos;
}

describe('Inyección SQL por los filtros (fallas 1 a 4 del TP4)', () => {
  it("CA-17: el texto ' OR '1'='1 devuelve una lista vacía y no llega al SQL", async () => {
    const ataque = "' OR '1'='1";

    expect(await productos({ texto: ataque })).toEqual([]);
    expect(loQueLlegoAlSql()).not.toContain("'1'='1");
  });

  it("TP4: la búsqueda ' or '1'='1 no devuelve productos que no contengan el texto", async () => {
    const ataque = "' or '1'='1";
    const lista = await productos({ texto: ataque });

    const escaparon = lista.filter((p) => !`${p.nombre} ${p.descripcion}`.toLowerCase().includes(ataque));
    expect(escaparon).toEqual([]);
  });

  it("CA-18: el origen Colombia' OR '1'='1 no devuelve productos de otro origen y no llega al SQL", async () => {
    const lista = await productos({ origen: "Colombia' OR '1'='1" });

    expect(lista.filter((p) => p.variedad?.nombre !== 'Colombia')).toEqual([]);
    expect(loQueLlegoAlSql()).not.toContain("'1'='1");
  });

  it("CA-18: '; DROP TABLE productos;-- devuelve una lista vacía y no llega al SQL", async () => {
    expect(await productos({ texto: "'; DROP TABLE productos;--" })).toEqual([]);
    expect(await productos({ origen: "'; DROP TABLE productos;--" })).toEqual([]);
    expect(loQueLlegoAlSql()).not.toMatch(/DROP/i);
  });
});

describe('XSS y mensajes de error (fallas 5 a 7 del TP4)', () => {
  it('CA-19: un texto con <script> no vuelve en la respuesta', async () => {
    const ataque = '<script>alert(1)</script>';
    const resultado = await ejecutar(servidor, PRODUCTOS, { filtro: { texto: ataque } });

    expect(resultado.data).toEqual({ productos: [] });
    expect(JSON.stringify(resultado)).not.toContain('<script>');
  });

  it('CA-20: un precio máximo negativo es BAD_USER_INPUT con un mensaje en castellano que no repite la entrada', async () => {
    const resultado = await ejecutar(servidor, PRODUCTOS, { filtro: { precioMax: -1 } });

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toBe('El precio máximo tiene que ser un entero mayor o igual a 0.');
    expect(resultado.errors?.[0]?.message).not.toContain('-1');
  });

  it('CA-21: un texto de 101 caracteres es BAD_USER_INPUT y el mensaje no lo repite', async () => {
    const largo = 'a'.repeat(101);
    const resultado = await ejecutar(servidor, PRODUCTOS, { filtro: { texto: largo } });

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toBe('El texto de búsqueda puede tener hasta 100 caracteres.');
    expect(JSON.stringify(resultado)).not.toContain(largo);
  });

  it('borde: un texto de exactamente 100 caracteres se acepta', async () => {
    expect(await productos({ texto: 'a'.repeat(100) })).toEqual([]);
  });

  it('CA-26: un origen de más de 40 caracteres es BAD_USER_INPUT', async () => {
    const resultado = await ejecutar(servidor, PRODUCTOS, { filtro: { origen: 'x'.repeat(41) } });

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toBe('El origen puede tener hasta 40 caracteres.');
  });

  it('CA-24: un tipo fuera del enum, enviado como variable, es BAD_USER_INPUT y no consulta la base', async () => {
    const resultado = await ejecutar(servidor, PRODUCTOS, { filtro: { tipo: 'espresso' } });

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(db.query).not.toHaveBeenCalled();
  });

  it('CA-25: un precio máximo no entero es BAD_USER_INPUT y no consulta la base', async () => {
    const resultado = await ejecutar(servidor, PRODUCTOS, { filtro: { precioMax: 3000.5 } });

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(db.query).not.toHaveBeenCalled();
  });

  it('HTTP: un filtro inválido responde con errors y BAD_USER_INPUT, sin stack ni SQL', async () => {
    const res = await request(crearAppDePrueba({ produccion: true }))
      .post('/graphql')
      .send({ query: PRODUCTOS, variables: { filtro: { precioMax: -5 } } });

    expect(res.body.errors?.[0]?.extensions).toEqual({ code: 'BAD_USER_INPUT' });
    expect(JSON.stringify(res.body)).not.toMatch(/stack|SELECT|productos WHERE/i);
  });
});
