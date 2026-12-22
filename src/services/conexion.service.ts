/**
 * Prueba de conexión con un servidor interno (040, research R6).
 *
 * Ejecuta siempre el mismo comando fijo, `ping -c 1 <host>`, sin shell y sin
 * leer la salida (`stdio: 'ignore'`), así que nada de lo que imprima puede
 * llegar a la respuesta. Solo se devuelve si hubo conexión o no.
 */
import { spawn } from 'node:child_process';

import { esHostPermitido, type HostPermitido } from '../graphql/validacion-admin';

export type { HostPermitido };

/** Tiempo máximo que se espera la respuesta de `ping`. */
export const TIEMPO_LIMITE_MS = 3000;

/** `true` si el host responde; `false` si no, si falla o si se pasa el tiempo. */
export function probarConexion(host: HostPermitido): Promise<boolean> {
  // Defensa en profundidad: el resolver ya validó, pero acá tampoco se ejecuta nada fuera de la lista.
  if (!esHostPermitido(host)) return Promise.resolve(false);

  return new Promise((resolve) => {
    const proceso = spawn('ping', ['-c', '1', host], { shell: false, stdio: 'ignore' });
    let resuelto = false;

    const terminar = (hayConexion: boolean) => {
      if (resuelto) return;
      resuelto = true;
      clearTimeout(limite);
      resolve(hayConexion);
    };

    const limite = setTimeout(() => {
      proceso.kill();
      terminar(false);
    }, TIEMPO_LIMITE_MS);

    // Por ejemplo ENOENT si la imagen no tiene `ping`.
    proceso.on('error', () => terminar(false));
    proceso.on('close', (codigo) => terminar(codigo === 0));
  });
}
