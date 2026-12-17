/**
 * Validación de entrada (Zod) de las reseñas · spec 011.
 * Los mensajes son fijos: nunca repiten lo que escribió el usuario (CA-14).
 * El texto se guarda tal cual: `trim` solo se usa para decidir si está vacío.
 */
import { z } from 'zod';

import { errorDesdeZod } from './errores';

export const MENSAJES_RESENA = {
  vacia: 'La reseña no puede estar vacía.',
  larga: 'La reseña puede tener hasta 500 caracteres.',
  puntaje: 'El puntaje tiene que ser un número entero del 1 al 5.',
} as const;

export const MAX_CARACTERES_RESENA = 500;

export const esquemaResena = z.object({
  texto: z
    .string({ error: MENSAJES_RESENA.vacia })
    .refine((texto) => texto.trim().length >= 1, MENSAJES_RESENA.vacia)
    // Caracteres Unicode (code points), no unidades UTF-16: 500 emojis valen.
    .refine((texto) => [...texto].length <= MAX_CARACTERES_RESENA, MENSAJES_RESENA.larga),
  puntaje: z
    .number({ error: MENSAJES_RESENA.puntaje })
    .int(MENSAJES_RESENA.puntaje)
    .min(1, MENSAJES_RESENA.puntaje)
    .max(5, MENSAJES_RESENA.puntaje),
});

export type DatosResena = z.infer<typeof esquemaResena>;

export function validarResena(entrada: unknown): DatosResena {
  const resultado = esquemaResena.safeParse(entrada);
  if (!resultado.success) throw errorDesdeZod(resultado.error);
  return resultado.data;
}
