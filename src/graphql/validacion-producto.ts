/**
 * Validación de entrada (Zod) del ABM de productos · spec 012.
 * Esqueleto: las firmas existen para que los tests compilen y fallen por la
 * conducta pendiente.
 */
import type { DatosProductoValidos } from '../services/catalogo.service';

export const MENSAJES_PRODUCTO = {
  nombre: 'El nombre tiene que tener entre 1 y 80 caracteres.',
  descripcion: 'La descripción puede tener hasta 300 caracteres.',
  origen: 'El origen tiene que ser Brasil, Colombia o Etiopía.',
  tamanio: 'El tamaño tiene que tener entre 1 y 40 caracteres.',
  gramosCafe: 'Los gramos de café tienen que ser un entero entre 1 y 100.',
  precioBase: 'El precio base tiene que ser un entero entre 0 y 1.000.000.',
  precioPorGramo: 'El precio por gramo tiene que ser un entero entre 0 y 1.000.000.',
  cafe: 'Un café necesita origen, tamaño, gramos y precio por gramo.',
  pasteleria: 'Una pastelería no lleva origen, tamaño ni gramos de café.',
  repetido: 'Ya existe un producto con ese nombre.',
} as const;

/** Un producto con los nombres de columna de la base, todavía sin validar. */
export type EntradaProducto = Partial<Record<keyof DatosProductoValidos, unknown>>;

export function validarProducto(entrada: EntradaProducto): DatosProductoValidos {
  void entrada;
  throw new Error('No implementado');
}
