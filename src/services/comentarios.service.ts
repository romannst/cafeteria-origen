import * as db from '../db';
import type { Comentario } from '../tipos';

/** Datos de una reseña nueva, ya validados por el resolver. */
export interface NuevoComentario {
  autor: string;
  texto: string;
  calificacion: number;
}

/**
 * Servicio de reseñas (tabla `comentarios` del TP4). Lo usan los resolvers de
 * la spec 011, que validan la entrada (texto 1..500, puntaje 1..5) y toman el
 * autor de la sesión. Todas las consultas son parametrizadas.
 */

/**
 * Las reseñas, de la más nueva a la más vieja. Las filas heredadas con un
 * puntaje nulo o fuera de 1..5 no se listan: `puntaje: Int!` no puede inventar
 * un valor (spec 011, research R3).
 */
export async function listar(): Promise<Comentario[]> {
  const { rows } = await db.query<Comentario>(
    'SELECT * FROM comentarios WHERE calificacion BETWEEN 1 AND 5 ORDER BY id DESC'
  );
  return rows;
}

/** Crea un comentario. */
export async function crear({ autor, texto, calificacion }: NuevoComentario): Promise<Comentario> {
  const { rows } = await db.query<Comentario>(
    `INSERT INTO comentarios (autor, texto, calificacion)
     VALUES ($1, $2, $3)
     RETURNING *`,
    [autor, texto, calificacion]
  );
  return rows[0];
}

/** Elimina un comentario. */
export async function eliminar(id: number | string): Promise<Comentario | null> {
  const { rows } = await db.query<Comentario>(
    'DELETE FROM comentarios WHERE id = $1 RETURNING *',
    [id]
  );
  return rows[0] || null;
}
