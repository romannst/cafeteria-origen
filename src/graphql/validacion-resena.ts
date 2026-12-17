/**
 * Validación de entrada (Zod) de las reseñas · spec 011.
 * Esqueleto: las firmas existen para que los tests compilen y fallen por la
 * conducta pendiente.
 */
export const MENSAJES_RESENA = {
  vacia: 'La reseña no puede estar vacía.',
  larga: 'La reseña puede tener hasta 500 caracteres.',
  puntaje: 'El puntaje tiene que ser un número entero del 1 al 5.',
} as const;

export interface DatosResena {
  texto: string;
  puntaje: number;
}

export function validarResena(entrada: unknown): DatosResena {
  void entrada;
  throw new Error('No implementado');
}
