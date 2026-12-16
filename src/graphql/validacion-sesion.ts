/**
 * Validación de entrada (Zod) de las operaciones de sesión. Un error de Zod
 * se convierte en BAD_USER_INPUT con un mensaje legible.
 */
import { z } from 'zod';

import { errorDesdeZod } from './errores';

export const esquemaLogin = z.object({
  usuario: z
    .string()
    .min(1, 'Falta usuario o contraseña.')
    .max(256, 'El usuario es demasiado largo.'),
  contrasena: z
    .string()
    .min(1, 'Falta usuario o contraseña.')
    .max(1024, 'La contraseña es demasiado larga.'),
});

export type EntradaLogin = z.infer<typeof esquemaLogin>;

export function validarLogin(entrada: unknown): EntradaLogin {
  const resultado = esquemaLogin.safeParse(entrada);
  if (!resultado.success) throw errorDesdeZod(resultado.error);
  return resultado.data;
}
