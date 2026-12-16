/**
 * DataLoaders por petición.
 *
 * Contrato: `crearLoaders()` se llama UNA vez por petición HTTP (desde
 * `crearContexto`), así el caché de un loader nunca se comparte entre
 * usuarios. Persona 4 agrega acá los loaders (productos por id, mesas por id,
 * ítems por pedido) y sus campos en `Loaders`.
 */
// eslint-disable-next-line @typescript-eslint/no-empty-object-type
export interface Loaders {}

export function crearLoaders(): Loaders {
  return {};
}
