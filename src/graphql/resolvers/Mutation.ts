import * as usuarios from '../../services/usuarios.service';
import type { UsuarioSesion } from '../../tipos';
import { errorGraphQL } from '../errores';
import type { MutationResolvers } from '../generated/tipos';
import { validarLogin } from '../validacion-sesion';

/** Una única respuesta para cualquier credencial que no sirva (falla 17 del TP4). */
export const CREDENCIALES_INVALIDAS = 'Usuario o contraseña incorrectos.';

export const Mutation: MutationResolvers = {
  // --- Persona 1: sesión ---------------------------------------------------
  login: async (_padre, args, ctx) => {
    const { usuario, contrasena } = validarLogin(args);

    const encontrado = await usuarios.autenticar(usuario, contrasena);
    if (!encontrado) throw errorGraphQL('UNAUTHENTICATED', CREDENCIALES_INVALIDAS);

    // Copia explícita: nunca se guarda el hash ni otros campos del usuario.
    const datos: UsuarioSesion = {
      id: encontrado.id,
      username: encontrado.username,
      rol: encontrado.rol,
      nombre: encontrado.nombre,
    };
    ctx.sesion.iniciar(datos);
    ctx.usuario = datos;
    return datos;
  },

  logout: (_padre, _args, ctx) => {
    ctx.sesion.cerrar();
    ctx.usuario = null;
    return true;
  },
};
