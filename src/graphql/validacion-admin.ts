/**
 * Validación de entrada (Zod) de las operaciones de administración (040,
 * research R2). Un error de Zod se convierte en BAD_USER_INPUT con un mensaje
 * que nombra el dato y nunca repite el valor recibido.
 *
 * Acá vive también la lista blanca de hosts de `probarConexion`: el servicio la
 * importa de este módulo para volver a comprobarla (defensa en profundidad).
 */
import { z } from 'zod';

import type { RangoFechas } from '../services/reportes.service';
import { errorDesdeZod } from './errores';

export interface EntradaRango {
  desde?: string | null;
  hasta?: string | null;
}

/** `true` si `AAAA-MM-DD` es un día que existe (rechaza 2026-02-30 y 2026-13-01). */
function esDiaReal(texto: string): boolean {
  const [anio, mes, dia] = texto.split('-').map(Number);
  const fecha = new Date(Date.UTC(anio, mes - 1, dia));
  return fecha.getUTCFullYear() === anio && fecha.getUTCMonth() === mes - 1 && fecha.getUTCDate() === dia;
}

/** Fecha `AAAA-MM-DD` real; el mensaje nombra el campo y nunca repite el valor. */
function FechaSchema(campo: 'desde' | 'hasta') {
  const mensaje = `La fecha "${campo}" no es válida (usá AAAA-MM-DD).`;
  return z
    .string()
    .regex(/^\d{4}-\d{2}-\d{2}$/, mensaje)
    .refine(esDiaReal, mensaje);
}

/** `null` y ausente valen lo mismo (sin límite); si están las dos, `desde <= hasta`. */
export const RangoSchema = z
  .object({
    desde: FechaSchema('desde').nullish().transform((v) => v ?? undefined),
    hasta: FechaSchema('hasta').nullish().transform((v) => v ?? undefined),
  })
  .refine(
    // En formato ISO la comparación de texto ordena igual que las fechas.
    ({ desde, hasta }) => desde === undefined || hasta === undefined || desde <= hasta,
    '"desde" no puede ser posterior a "hasta".'
  );

/** Rango de `reportePorOrigen` (fechas en hora de Argentina). */
export function validarRango(entrada: EntradaRango): RangoFechas {
  const resultado = RangoSchema.safeParse(entrada);
  if (!resultado.success) throw errorDesdeZod(resultado.error);
  return { desde: resultado.data.desde, hasta: resultado.data.hasta };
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

/** Únicos destinos que se pueden probar. Comparación exacta: sin `trim` ni mayúsculas. */
export const HOSTS_PERMITIDOS = ['127.0.0.1', 'localhost', 'db'] as const;

export type HostPermitido = (typeof HOSTS_PERMITIDOS)[number];

/** `true` si el texto es exactamente uno de los hosts permitidos. */
export function esHostPermitido(host: string): host is HostPermitido {
  return (HOSTS_PERMITIDOS as readonly string[]).includes(host);
}

/** El mensaje nunca repite el valor recibido. */
export const HostSchema = z.string().refine(esHostPermitido, 'El servidor no está en la lista permitida.');

/** Host de `probarConexion`: uno de la lista blanca, comparación exacta. */
export function validarHost(entrada: string): HostPermitido {
  const resultado = HostSchema.safeParse(entrada);
  if (!resultado.success) throw errorDesdeZod(resultado.error);
  return resultado.data as HostPermitido;
}
