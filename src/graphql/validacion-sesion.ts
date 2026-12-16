/** ESQUELETO: todavía no valida (ciclo 2). */
import { z } from 'zod';

export const esquemaLogin = z.object({ usuario: z.string(), contrasena: z.string() });
export type EntradaLogin = z.infer<typeof esquemaLogin>;

export function validarLogin(entrada: unknown): EntradaLogin {
  return entrada as EntradaLogin;
}
