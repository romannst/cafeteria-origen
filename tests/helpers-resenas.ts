/**
 * Helpers de los tests de reseñas (spec 011). Sin base de datos.
 *
 *   tablaComentarios(filas)  tabla `comentarios` en memoria y un falso db.query
 *   comentario(id, datos)    una fila con valores por defecto
 *
 * Uso en un test:
 *   vi.mock('../../src/db');
 *   const tabla = tablaComentarios([comentario(1)]);
 *   vi.mocked(db.query).mockImplementation(tabla.consulta as typeof db.query);
 *
 * El falso entiende las tres sentencias del servicio. El filtro de puntajes
 * heredados (research R3) se aplica solo si el SQL lo pide, así un test puede
 * ver que el servicio lo pide.
 */
import type { Comentario } from '../src/tipos';

export function comentario(id: number, datos: Partial<Comentario> = {}): Comentario {
  return {
    id,
    autor: 'Cliente',
    texto: `Reseña ${id}`,
    calificacion: 5,
    creado_en: new Date(Date.UTC(2026, 11, id, 12, 0, 0)),
    ...datos,
  };
}

export function tablaComentarios(iniciales: Comentario[] = []) {
  const filas = iniciales.map((f) => ({ ...f }));
  let siguiente = Math.max(0, ...filas.map((f) => f.id)) + 1;

  const resultado = (rows: Comentario[]) => ({
    rows: rows.map((f) => ({ ...f })),
    rowCount: rows.length,
    command: '',
    oid: 0,
    fields: [],
  });

  async function consulta(sql: string, params: unknown[] = []) {
    const sentencia = sql.replace(/\s+/g, ' ').trim();
    if (/^SELECT/i.test(sentencia)) {
      let rows = [...filas];
      if (/calificacion BETWEEN 1 AND 5/i.test(sentencia)) {
        rows = rows.filter((f) => f.calificacion !== null && f.calificacion >= 1 && f.calificacion <= 5);
      }
      return resultado(rows.sort((a, b) => b.id - a.id));
    }
    if (/^INSERT INTO comentarios/i.test(sentencia)) {
      const [autor, texto, calificacion] = params as [string, string, number];
      const fila: Comentario = { id: siguiente++, autor, texto, calificacion, creado_en: new Date() };
      filas.push(fila);
      return resultado([fila]);
    }
    if (/^DELETE FROM comentarios/i.test(sentencia)) {
      const indice = filas.findIndex((f) => f.id === Number(params[0]));
      return resultado(indice < 0 ? [] : filas.splice(indice, 1));
    }
    throw new Error(`SQL no previsto en el falso: ${sentencia}`);
  }

  return { filas, consulta };
}
