import { destruirSesionesDeUsuario } from '../../middleware/sesion';
import * as conexion from '../../services/conexion.service';
import * as usuarios from '../../services/usuarios.service';
import * as pedidos from '../../services/pedidos.service';
import type { UsuarioSesion } from '../../tipos';
import { exigirRol } from '../autorizacion';
import { errorGraphQL } from '../errores';
import type { MutationResolvers } from '../generated/tipos';
import { devolverIntentoDeLogin, reservarIntentoDeLogin } from '../rate-limit-login';
import { validarHost, validarIdUsuario } from '../validacion-admin';
import { validarLogin } from '../validacion-sesion';
import { ENUM_A_ROL } from './Usuario';

/** Una única respuesta para cualquier credencial que no sirva (falla 17 del TP4). */
export const CREDENCIALES_INVALIDAS = 'Usuario o contraseña incorrectos.';
export const DEMASIADOS_INTENTOS = 'Demasiados intentos. Probá de nuevo en unos minutos.';

export const Mutation: MutationResolvers = {
  // --- Persona 1: sesión ---------------------------------------------------
  login: async (_padre, args, ctx) => {
    const { usuario, contrasena } = validarLogin(args);

    // El intento se reserva ANTES de verificar la contraseña (falla 26).
    if (!reservarIntentoDeLogin(ctx.ip, usuario)) {
      throw errorGraphQL('TOO_MANY_REQUESTS', DEMASIADOS_INTENTOS);
    }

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
    devolverIntentoDeLogin(ctx.ip, usuario);
    return datos;
  },

  logout: (_padre, _args, ctx) => {
    ctx.sesion.cerrar();
    ctx.usuario = null;
    return true;
  },

  // --- Persona 4: cola de barra -------------------------------------------
  cambiarEstadoPedido: async (_padre, { id, estado }, ctx) => {
    exigirRol(ctx, 'admin', 'barista');
    try {
      return (await pedidos.cambiarEstadoConReglas(Number(id), String(estado))) as any;
    } catch (e: any) {
      if (e?.extensions?.code) throw e;
      if (e?.status === 404) throw errorGraphQL('NOT_FOUND', 'Pedido no encontrado.');
      throw e;
    }
  },

  // --- 040: administración (solo ADMIN; el rol se controla antes que nada) --
  /**
   * Cambia el rol de OTRO usuario (nunca el propio) y cierra todas sus
   * sesiones, para que la próxima operación use el rol nuevo.
   */
  cambiarRol: async (_padre, { usuarioId, rol }, ctx) => {
    const yo = exigirRol(ctx, 'admin');
    const id = validarIdUsuario(usuarioId);
    if (id === yo.id) throw errorGraphQL('FORBIDDEN', 'No podés cambiar tu propio rol.');

    const usuario = await usuarios.actualizar(id, { rol: ENUM_A_ROL[rol] });
    if (!usuario) throw errorGraphQL('NOT_FOUND', 'Usuario no encontrado.');

    destruirSesionesDeUsuario(id);
    return usuario;
  },

  /** Solo dice si hubo conexión: nunca devuelve la salida del comando. */
  probarConexion: async (_padre, { host }, ctx) => {
    exigirRol(ctx, 'admin');
    return conexion.probarConexion(validarHost(host));
  },
};
