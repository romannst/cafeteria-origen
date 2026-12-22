import type { ResenaResolvers } from '../generated/tipos';

/**
 * Reseña (spec 011). El padre es la fila de `comentarios`. Las filas heredadas
 * pueden traer autor o texto nulos (research R3).
 */
export const Resena: ResenaResolvers = {
  id: (fila) => String(fila.id),
  autor: (fila) => fila.autor?.trim() || 'Cliente',
  texto: (fila) => fila.texto ?? '',
  puntaje: (fila) => fila.calificacion ?? 0, // listar() ya descarta los nulos
  creadaEn: (fila) => new Date(fila.creado_en).toISOString(),
};
