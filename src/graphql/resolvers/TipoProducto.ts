import type { TipoProductoResolvers } from '../generated/tipos';

/**
 * Valor interno (el de la base) de cada valor del enum. Apollo traduce en los
 * dos sentidos: `'espresso'` sale como `EXPRESO` y `EXPRESO` entra como
 * `'espresso'`. Coincide con `enumValues` de `codegen.ts` (research R5).
 */
export const TipoProducto: TipoProductoResolvers = {
  EXPRESO: 'espresso',
  FILTRADO: 'filtrado',
  PASTELERIA: 'pasteleria',
};
