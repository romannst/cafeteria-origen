/**
 * Falla 31 · mensajes que filtran el esquema (spec 013).
 * "Did you mean cambiarRol?" revela operaciones ocultas aunque la introspección
 * esté apagada; y los mensajes de tipo de graphql-js repiten lo que mandó el
 * cliente. Fuera de desarrollo, los dos se reemplazan por mensajes fijos.
 */
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import * as db from '../../src/db';
import { MAX_PROFUNDIDAD } from '../../src/graphql/seguridad';
import { crearServidorApollo } from '../../src/graphql/servidor';
import { MENSAJE_CONSULTA_INVALIDA, MENSAJE_DATO_INVALIDO } from '../../src/graphql/sugerencias';
import { consultaFalsa, filasIniciales } from '../helpers-catalogo';
import { codigoDe, crearAppDePrueba, ejecutar, type Resultado } from '../helpers-graphql';

vi.mock('../../src/db');

const FILTRADOS = 'query P($f: FiltroProductos) { productos(filtro: $f) { id } }';

beforeEach(() => {
  vi.mocked(db.query).mockReset();
  vi.mocked(db.query).mockImplementation(consultaFalsa(filasIniciales()) as typeof db.query);
});
afterEach(() => vi.unstubAllEnvs());

/** Todos los mensajes de error de la respuesta, juntos. */
function mensajes(resultado: Resultado): string {
  return (resultado.errors ?? []).map((e) => e.message).join('\n');
}

function anidada(niveles: number): string {
  const campos = ['pedidos', 'mesa'];
  let cuerpo = 'id';
  for (let nivel = niveles - 1; nivel >= 1; nivel--) cuerpo = `${campos[(nivel - 1) % 2]} { ${cuerpo} }`;
  return `{ ${cuerpo} }`;
}

describe('Falla 31 · producción: sin sugerencias', () => {
  const servidor = crearServidorApollo({ mostrarDetalles: false });

  it('CA-1: una operación mal escrita no revela "productos" ni sugiere nada', async () => {
    const resultado = await ejecutar(servidor, '{ productoss { id } }');

    expect(resultado.errors).toHaveLength(1);
    expect(mensajes(resultado)).not.toContain('productos');
    expect(mensajes(resultado)).not.toMatch(/Did you mean|Quisiste decir/);
  });

  it('CA-2: una operación de administración mal escrita no revela cambiarRol', async () => {
    const resultado = await ejecutar(servidor, 'mutation { cambiarRo(usuarioId: 1, rol: ADMIN) { id } }');

    expect(mensajes(resultado)).not.toContain('cambiarRo');
  });

  it('CA-3: un campo mal escrito dentro de un producto no sugiere precio', async () => {
    const resultado = await ejecutar(servidor, '{ productos { precioo } }');

    expect(mensajes(resultado)).not.toContain('precio');
  });

  it('CA-4: un valor de tipo mal escrito no sugiere EXPRESO, ni literal ni por variable', async () => {
    const literal = await ejecutar(servidor, '{ productos(filtro: { tipo: EXPRESSO }) { id } }');
    const variable = await ejecutar(servidor, FILTRADOS, { f: { tipo: 'EXPRESSO' } });

    expect(mensajes(literal)).not.toContain('EXPRES');
    expect(mensajes(variable)).not.toContain('EXPRES');
  });

  it('CA-5: un argumento mal escrito en el filtro no sugiere precioMax', async () => {
    const literal = await ejecutar(servidor, '{ productos(filtro: { precioMaximo: 1 }) { id } }');
    const variable = await ejecutar(servidor, FILTRADOS, { f: { precioMaximo: 1 } });

    expect(mensajes(literal)).not.toContain('precioMax');
    expect(mensajes(variable)).not.toContain('precioMax');
  });

  it('CA-6: el rechazo dice que la consulta es inválida, con BAD_USER_INPUT', async () => {
    const validacion = await ejecutar(servidor, '{ productoss { id } }');
    const variable = await ejecutar(servidor, FILTRADOS, { f: { precioMaximo: 1 } });

    expect(validacion.errors?.[0]?.message).toBe(MENSAJE_CONSULTA_INVALIDA);
    expect(variable.errors?.[0]?.message).toBe(MENSAJE_DATO_INVALIDO);
    expect(codigoDe(validacion)).toBe('BAD_USER_INPUT');
    expect(codigoDe(variable)).toBe('BAD_USER_INPUT');
  });

  it('CA-6: por HTTP, 400 en validación y 200 en coerción de variables, los dos con mensaje fijo', async () => {
    const app = crearAppDePrueba({ mostrarDetalles: false });
    const validacion = await request(app).post('/graphql').send({ query: '{ productoss { id } }' });
    const variable = await request(app).post('/graphql').send({ query: FILTRADOS, variables: { f: { precioMaximo: 1 } } });

    expect(validacion.status).toBe(400);
    expect(variable.status).toBe(200);
    expect(validacion.text).not.toMatch(/productos|Did you mean/);
    expect(variable.text).not.toMatch(/precioMax|Did you mean/);
  });

  it('borde: con dos errores en la misma consulta, ninguno sugiere', async () => {
    const resultado = await ejecutar(servidor, '{ productoss { id } yoo { id } }');

    expect(resultado.errors).toHaveLength(2);
    expect(resultado.errors?.every((e) => e.message === MENSAJE_CONSULTA_INVALIDA)).toBe(true);
  });

  it('borde: una consulta con la sintaxis rota recibe el mensaje fijo, sin el fragmento', async () => {
    const resultado = await ejecutar(servidor, '{ productos { <script> ');

    expect(resultado.errors?.[0]?.message).toBe(MENSAJE_CONSULTA_INVALIDA);
    expect(mensajes(resultado)).not.toContain('<script>');
  });

  it('borde: un nombre correcto funciona igual', async () => {
    const resultado = await ejecutar(servidor, '{ productos { id } }');

    expect(resultado.errors).toBeUndefined();
    expect(resultado.data?.productos).toHaveLength(20);
  });
});

describe('Falla 31 · producción: no repetir la entrada en los errores de tipo', () => {
  const servidor = crearServidorApollo({ mostrarDetalles: false });

  it.each([3.5, '<script>x</script>'])('CA-10: precioMax %s se rechaza con el mensaje fijo, sin repetir el valor', async (valor) => {
    const resultado = await ejecutar(servidor, FILTRADOS, { f: { precioMax: valor } });

    expect(codigoDe(resultado)).toBe('BAD_USER_INPUT');
    expect(resultado.errors?.[0]?.message).toBe(MENSAJE_DATO_INVALIDO);
    expect(mensajes(resultado)).not.toContain(String(valor));
    expect(db.query).not.toHaveBeenCalled();
  });

  it('CA-11: un tipo fuera de la lista no vuelve en el mensaje, ni por variable ni literal', async () => {
    const variable = await ejecutar(servidor, FILTRADOS, { f: { tipo: '<b>X</b>' } });
    const literal = await ejecutar(servidor, '{ productos(filtro: { tipo: MATE }) { id } }');

    expect(codigoDe(variable)).toBe('BAD_USER_INPUT');
    expect(codigoDe(literal)).toBe('BAD_USER_INPUT');
    expect(mensajes(variable)).not.toContain('<b>X</b>');
    expect(mensajes(literal)).not.toContain('MATE');
  });

  it('CA-12: los mensajes propios se conservan (Zod, resolver y límite de profundidad)', async () => {
    const zod = await ejecutar(servidor, FILTRADOS, { f: { texto: 'a'.repeat(101) } });
    const inexistente = await ejecutar(servidor, '{ producto(id: "999") { id } }');
    const profunda = await ejecutar(servidor, anidada(MAX_PROFUNDIDAD + 1));

    expect(zod.errors?.[0]?.message).toBe('El texto de búsqueda puede tener hasta 100 caracteres.');
    expect(inexistente).toEqual({ data: { producto: null } });
    expect(codigoDe(profunda)).toBe('TOO_MANY_REQUESTS');
    expect(profunda.errors?.[0]?.message).toMatch(/niveles de profundidad/);
  });

  it('CA-12: el mensaje de la introspección (falla 25) se conserva', async () => {
    const resultado = await ejecutar(crearServidorApollo({ produccion: true, mostrarDetalles: false }), '{ __schema { queryType { name } } }');

    expect(resultado.errors?.[0]?.message).toBe('La introspección del esquema no está habilitada.');
  });
});

describe('Falla 31 · modo por defecto (FR-004)', () => {
  it('con NODE_ENV=test, sin pasar opciones, se ocultan', async () => {
    vi.stubEnv('NODE_ENV', 'test');
    const resultado = await ejecutar(crearServidorApollo(), '{ productoss { id } }');

    expect(mensajes(resultado)).not.toContain('Did you mean');
  });

  it('con NODE_ENV sin definir, se ocultan', async () => {
    vi.stubEnv('NODE_ENV', undefined);
    const resultado = await ejecutar(crearServidorApollo(), '{ productoss { id } }');

    expect(mensajes(resultado)).not.toContain('Did you mean');
  });
});

describe('Falla 31 · desarrollo (control de los CA de producción)', () => {
  it('CA-7: en desarrollo, productoss sugiere productos', async () => {
    const resultado = await ejecutar(crearServidorApollo({ mostrarDetalles: true }), '{ productoss { id } }');

    expect(mensajes(resultado)).toContain('Did you mean "productos"');
  });

  it('CA-7: con NODE_ENV=development, sin pasar opciones, se muestran', async () => {
    vi.stubEnv('NODE_ENV', 'development');
    const resultado = await ejecutar(crearServidorApollo(), FILTRADOS, { f: { precioMaximo: 1 } });

    expect(mensajes(resultado)).toContain('Did you mean "precioMax"');
  });
});
