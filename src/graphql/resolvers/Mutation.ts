import * as catalogo from '../../services/catalogo.service';
import * as usuarios from '../../services/usuarios.service';
import type { UsuarioSesion } from '../../tipos';
import { idValido } from '../../validacion';
import { exigirRol } from '../autorizacion';
import { errorGraphQL } from '../errores';
import type { MutationResolvers } from '../generated/tipos';
import { devolverIntentoDeLogin, reservarIntentoDeLogin } from '../rate-limit-login';
import { aCambios, aEntrada, errorNombreRepetido, esNombreRepetido, validarProducto } from '../validacion-producto';
import { validarLogin } from '../validacion-sesion';

/** Una única respuesta para cualquier credencial que no sirva (falla 17 del TP4). */
export const CREDENCIALES_INVALIDAS = 'Usuario o contraseña incorrectos.';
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
