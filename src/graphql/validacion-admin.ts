/**
 * Validación de entrada (Zod) de las operaciones de administración (040,
 * research R2). Un error de Zod se convierte en BAD_USER_INPUT con un mensaje
 * que nombra el dato y nunca repite el valor recibido.
 *
 * `validarIdUsuario` ya valida (US2). `validarRango` y `validarHost` siguen
 * siendo esqueletos que devuelven la entrada; se implementan en US3 y US5 con
 * su test en rojo antes.
 */
import { z } from 'zod';

import type { HostPermitido } from '../services/conexion.service';
import type { RangoFechas } from '../services/reportes.service';
import { errorDesdeZod } from './errores';

export interface EntradaRango {
  desde?: string | null;
  hasta?: string | null;
}

/** Rango de `reportePorOrigen`: `null` y ausente valen lo mismo (sin límite). */
export function validarRango(entrada: EntradaRango): RangoFechas {
  return { desde: entrada.desde ?? undefined, hasta: entrada.hasta ?? undefined };
}

/** Máximo de un `INTEGER` de PostgreSQL. */
const MAX_ENTERO_PG = 2_147_483_647;
const MENSAJE_ID_USUARIO = 'El identificador de usuario no es válido.';

/** Entero positivo sin signo, espacios, ceros a la izquierda ni decimales. */
export const IdUsuarioSchema = z
  .string()
  .regex(/^[1-9]\d{0,9}$/, MENSAJE_ID_USUARIO)
  .transform(Number)
  .refine((id) => id <= MAX_ENTERO_PG, MENSAJE_ID_USUARIO);

/** Id de usuario de `cambiarRol`: entero positivo de PostgreSQL. */
export function validarIdUsuario(entrada: string): number {
  const resultado = IdUsuarioSchema.safeParse(entrada);
  if (!resultado.success) throw errorDesdeZod(resultado.error);
  return resultado.data;
}

/** Host de `probarConexion`: uno de la lista blanca, comparación exacta. */
export function validarHost(entrada: string): HostPermitido {
  return entrada as HostPermitido;
}
