import { describe, expect, it } from 'vitest';
import fs from 'node:fs';
import path from 'node:path';

describe('Seguridad cola (F28/F30)', () => {
  it('CA-8: el esquema no expone contraseña/hash/token en Usuario', () => {
    const schema = fs.readFileSync(path.resolve('src/graphql/schema.graphql'), 'utf8');
    const bloqueUsuario = schema.match(/type Usuario\s*\{([\s\S]*?)\}/)?.[1] ?? '';
    expect(bloqueUsuario).not.toMatch(/password|contrasena|hash|token/i);
    expect(bloqueUsuario).toMatch(/usuario/);
    expect(bloqueUsuario).toMatch(/rol/);
  });

  it('CA-7: la operación pedidos acepta paginación con límite', () => {
    const schema = fs.readFileSync(path.resolve('src/graphql/schema.graphql'), 'utf8');
    expect(schema).toMatch(/pedidos\([^)]*limite:\s*Int/);
    expect(schema).toMatch(/pedidos\([^)]*pagina:\s*Int/);
  });
});
