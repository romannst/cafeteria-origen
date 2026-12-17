/**
 * Validación de entrada (Zod) de las operaciones de administración (040,
 * research R2). Un error de Zod se convierte en BAD_USER_INPUT con un mensaje
 * que nombra el dato y nunca repite el valor recibido.
 *
 * Esqueleto: por ahora devuelve la entrada sin validar. Cada función se
 * implementa en su historia (US2, US3, US5) con su test en rojo antes.
 */
import type { HostPermitido } from '../services/conexion.service';
import type { RangoFechas } from '../services/reportes.service';

export interface EntradaRango {
  desde?: string | null;
  hasta?: string | null;
}

/** Rango de `reportePorOrigen`: `null` y ausente valen lo mismo (sin límite). */
export function validarRango(entrada: EntradaRango): RangoFechas {
  return { desde: entrada.desde ?? undefined, hasta: entrada.hasta ?? undefined };
}

/** Id de usuario de `cambiarRol`: entero positivo de PostgreSQL. */
export function validarIdUsuario(entrada: string): number {
  return Number(entrada);
}

/** Host de `probarConexion`: uno de la lista blanca, comparación exacta. */
export function validarHost(entrada: string): HostPermitido {
  return entrada as HostPermitido;
}
