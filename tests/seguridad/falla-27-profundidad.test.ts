/**
 * Falla 27 · sin límite de profundidad: pedido → mesa → pedidos → mesa → ...
 * obliga al servidor a recorrer relaciones circulares indefinidamente.
 */
import request from 'supertest';
import { describe, expect, it, vi } from 'vitest';

import { codigoDe, crearAppDePrueba } from '../helpers-graphql';

const app = crearAppDePrueba();

function ataque(niveles: number): string {
  const campos = ['pedidos', 'mesa'];
  let cuerpo = 'id';
  for (let nivel = niveles - 1; nivel >= 1; nivel--) cuerpo = `${campos[(nivel - 1) % 2]} { ${cuerpo} }`;
  return `{ ${cuerpo} }`;
}

describe('Falla 27 · por HTTP', () => {
  it('CA-3: la consulta anidada a 7 niveles se rechaza antes de ejecutar ningún resolver', async () => {
    const espiado = vi.spyOn(console, 'error').mockImplementation(() => undefined);
    const res = await request(app).post('/graphql').send({ query: ataque(7) });
    expect(res.status).toBe(400);
    expect(codigoDe(res.body)).toBe('TOO_MANY_REQUESTS');
    expect(res.body.data).toBeUndefined();
    // Si hubiera llegado a ejecutarse, Query.pedidos habría registrado un error interno.
    expect(espiado).not.toHaveBeenCalled();
    espiado.mockRestore();
  });

  it('CA-3: una consulta de 200 niveles también se rechaza y responde rápido', async () => {
    const inicio = Date.now();
    const res = await request(app).post('/graphql').send({ query: ataque(200) });
    expect(codigoDe(res.body)).toBe('TOO_MANY_REQUESTS');
    expect(Date.now() - inicio).toBeLessThan(1000);
  });

  it('CA-1: una consulta dentro del límite no se rechaza por profundidad', async () => {
    const res = await request(app).post('/graphql').send({ query: '{ yo { id usuario rol } }' });
    expect(res.body).toEqual({ data: { yo: null } });
  });
});
