import { destruirSesionesDeUsuario } from '../../middleware/sesion';
import * as catalogo from '../../services/catalogo.service';
import * as comentarios from '../../services/comentarios.service';
import * as conexion from '../../services/conexion.service';
import * as usuarios from '../../services/usuarios.service';
import * as pedidos from '../../services/pedidos.service';
import type { UsuarioSesion } from '../../tipos';
import { idValido } from '../../validacion';
import { exigirRol } from '../autorizacion';
import { errorGraphQL } from '../errores';
import type { MutationResolvers } from '../generated/tipos';
import { devolverIntentoDeLogin, reservarIntentoDeLogin } from '../rate-limit-login';
import { validarHost, validarIdUsuario } from '../validacion-admin';
import { aCambios, aEntrada, errorNombreRepetido, esNombreRepetido, validarProducto } from '../validacion-producto';
import { validarResena } from '../validacion-resena';
import { validarLogin } from '../validacion-sesion';
import { ENUM_A_ROL } from './Usuario';

/** Una única respuesta para cualquier credencial que no sirva (falla 17 del TP4). */
export const CREDENCIALES_INVALIDAS = 'Usuario o contraseña incorrectos.';
export const SIN_SESION_RESENA = 'Tenés que iniciar sesión para publicar una reseña.';
export const RESENA_INEXISTENTE = 'No existe esa reseña.';
export const PRODUCTO_INEXISTENTE = 'Producto no encontrado.';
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

  // --- Reseñas (spec 011) --------------------------------------------------
  /**
   * Primero la sesión y después los datos (research R2): un anónimo recibe
   * siempre UNAUTHENTICATED, mande lo que mande. El autor sale de la sesión.
   */
  crearResena: async (_padre, args, ctx) => {
    if (!ctx.usuario) throw errorGraphQL('UNAUTHENTICATED', SIN_SESION_RESENA);
    const { texto, puntaje } = validarResena(args);
    const autor = ctx.usuario.nombre?.trim() || 'Cliente';
    return comentarios.crear({ autor, texto, calificacion: puntaje });
  },

  /**
   * Baja definitiva, como en el TP4. Orden: sesión → rol → id → existencia
   * (research R8): quien no es admin no puede averiguar qué reseñas existen.
   */
  eliminarResena: async (_padre, { id }, ctx) => {
    exigirRol(ctx, 'admin');
    if (!idValido(id)) throw errorGraphQL('NOT_FOUND', RESENA_INEXISTENTE);
    const eliminada = await comentarios.eliminar(Number(id));
    if (!eliminada) throw errorGraphQL('NOT_FOUND', RESENA_INEXISTENTE);
    return eliminada;
  },

  // --- ABM de productos (spec 012) ------------------------------------------
  // El rol se controla antes que nada (fallas 18/19): quien no es admin no
  // llega a la base ni puede averiguar qué productos existen (CA-18).
  crearProducto: async (_padre, { datos }, ctx) => {
    exigirRol(ctx, 'admin');
    const valido = validarProducto(aEntrada(datos));
    try {
      return await catalogo.crear(valido);
    } catch (error) {
      if (esNombreRepetido(error)) throw errorNombreRepetido();
      throw error;
    }
  },

  actualizarProducto: async (_padre, { id, cambios }, ctx) => {
    exigirRol(ctx, 'admin');
    if (!idValido(id)) throw errorGraphQL('NOT_FOUND', PRODUCTO_INEXISTENTE);
    const entrada = aCambios(cambios);
    try {
      const actualizado = await catalogo.actualizar(Number(id), entrada, validarProducto);
      if (!actualizado) throw errorGraphQL('NOT_FOUND', PRODUCTO_INEXISTENTE);
      return actualizado;
    } catch (error) {
      if (esNombreRepetido(error)) throw errorNombreRepetido();
      throw error;
    }
  },

  eliminarProducto: async (_padre, { id }, ctx) => {
    exigirRol(ctx, 'admin');
    if (!idValido(id)) throw errorGraphQL('NOT_FOUND', PRODUCTO_INEXISTENTE);
    const eliminado = await catalogo.eliminar(Number(id));
    if (!eliminado) throw errorGraphQL('NOT_FOUND', PRODUCTO_INEXISTENTE);
    return eliminado;
  },
};
