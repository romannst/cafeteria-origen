import { NOTAS_ORIGEN } from '../../catalogo';
import type { ProductoResolvers } from '../generated/tipos';

/**
 * Persona 2 · spec 010. El padre es la fila `ProductoConPrecio` del servicio
 * (mapper de codegen); acá sólo se traducen los nombres de columna a los del
 * esquema. El precio ya viene de `calcularPrecio()`: nadie lo recalcula.
 */
export const Producto: ProductoResolvers = {
  id: (producto) => String(producto.id),
  descripcion: (producto) => producto.descripcion ?? '',
  tamanio: (producto) => producto.tamano,
  gramosCafe: (producto) => producto.gramos,
  variedad: (producto) =>
    producto.variedad ? { nombre: producto.variedad, descripcion: NOTAS_ORIGEN[producto.variedad] } : null,
};
