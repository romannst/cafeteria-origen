/**
 * Prueba de conexión con un servidor interno (040, research R6).
 *
 * Esqueleto: la conducta (spawn de `ping` sin shell, sin leer la salida y con
 * tiempo límite) se implementa en la US5 con su test en rojo antes.
 */

/** Únicos destinos que se pueden probar. Comparación exacta. */
export const HOSTS_PERMITIDOS = ['127.0.0.1', 'localhost', 'db'] as const;

export type HostPermitido = (typeof HOSTS_PERMITIDOS)[number];

/** Tiempo máximo que se espera la respuesta de `ping`. */
export const TIEMPO_LIMITE_MS = 3000;

/** `true` si el host responde; `false` si no, si falla o si se pasa el tiempo. */
export async function probarConexion(_host: HostPermitido): Promise<boolean> {
  return false;
}
