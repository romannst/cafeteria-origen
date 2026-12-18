/** 040 · cambio de rol por HTTP con sesiones reales: el usuario modificado pierde su sesión. */
import request from 'supertest';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { reiniciarLimitesDeLogin } from '../../src/graphql/rate-limit-login';
import * as usuarios from '../../src/services/usuarios.service';
import type { Rol, UsuarioPublico } from '../../src/tipos';
import { LOGIN, codigoDe, crearAppDePrueba } from '../helpers-graphql';

vi.mock('../../src/services/usuarios.service');

const servidor = crearAppDePrueba();
const CLAVE = 'Clave_Correcta_2024!';
const USUARIOS = 'query Usuarios { usuarios { id usuario rol } }';
const CAMBIAR_ROL =
  'mutation CambiarRol($usuarioId: ID!, $rol: Rol!) { cambiarRol(usuarioId: $usuarioId, rol: $rol) { id rol } }';

function fila(id: number, username: string, rol: Rol): UsuarioPublico {
  return { id, username, rol, nombre: `Usuario ${username}`, creado_en: new Date() };
}

const CUENTAS: Record<string, UsuarioPublico> = {
  admin: fila(1, 'admin', 'admin'),
  mozo: fila(3, 'mozo', 'mozo'),
};

async function iniciarSesion(usuario: string) {
  const agente = request.agent(servidor);
  const res = await agente.post('/graphql').send({ query: LOGIN, variables: { usuario, contrasena: CLAVE } });
  expect(res.body.errors).toBeUndefined();
  return agente;
}

beforeEach(() => {
  reiniciarLimitesDeLogin();
  vi.mocked(usuarios.autenticar).mockImplementation(async (usuario, contrasena) =>
    contrasena === CLAVE ? (CUENTAS[usuario] ?? null) : null
  );
  vi.mocked(usuarios.actualizar).mockResolvedValue(fila(3, 'mozo', 'barista'));
});
afterEach(() => vi.resetAllMocks());

describe('cambiarRol por HTTP', () => {
  it('CA-4: después de que el admin le cambia el rol, la siguiente operación de mozo es UNAUTHENTICATED', async () => {
    const mozo = await iniciarSesion('mozo');
    const admin = await iniciarSesion('admin');

    // Antes del cambio, mozo tiene sesión pero no permiso.
    const antes = await mozo.post('/graphql').send({ query: USUARIOS });
    expect(codigoDe(antes.body)).toBe('FORBIDDEN');

    const cambio = await admin.post('/graphql').send({ query: CAMBIAR_ROL, variables: { usuarioId: '3', rol: 'BARISTA' } });
    expect(cambio.body.errors).toBeUndefined();
    expect(cambio.body.data.cambiarRol).toEqual({ id: '3', rol: 'BARISTA' });

    const despues = await mozo.post('/graphql').send({ query: USUARIOS });
    expect(despues.status).toBe(200);
    expect(codigoDe(despues.body)).toBe('UNAUTHENTICATED');
  });
});
