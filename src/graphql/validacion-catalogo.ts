/**
 * Validación de entrada (Zod) del catálogo · Persona 2, spec 010.
 * Los mensajes son fijos: nunca repiten lo que escribió el usuario (FR-008).
 * `tipo` no se valida acá: lo valida el enum del esquema.
 */
import { z } from 'zod';

import type { FiltrosCatalogo } from '../services/catalogo.service';
import { errorDesdeZod } from './errores';

export const MENSAJES_FILTRO = {
  texto: 'El texto de búsqueda puede tener hasta 100 caracteres.',
  origen: 'El origen puede tener hasta 40 caracteres.',
  precioMax: 'El precio máximo tiene que ser un entero mayor o igual a 0.',
} as const;

export const esquemaFiltroProductos = z.object({
  tipo: z.string().nullish(),
  origen: z.string().trim().max(40, MENSAJES_FILTRO.origen).nullish(),
  texto: z.string().trim().max(100, MENSAJES_FILTRO.texto).nullish(),
  precioMax: z
    .number({ error: MENSAJES_FILTRO.precioMax })
    .int(MENSAJES_FILTRO.precioMax)
    .min(0, MENSAJES_FILTRO.precioMax)
    .nullish(),
});

export function validarFiltroProductos(entrada: unknown): FiltrosCatalogo {
  const resultado = esquemaFiltroProductos.safeParse(entrada);
  if (!resultado.success) throw errorDesdeZod(resultado.error);
  return resultado.data;
}
