import express from 'express';
import * as catalogo from '../services/catalogo.service';
import type { FiltrosCatalogo } from '../services/catalogo.service';
import { idValido } from '../validacion';

const router = express.Router();

/**
 * GET /api/productos?tipo=&variedad=&q=
 * Lista el catálogo con filtros opcionales.
 *
 * FALLA — Inyección SQL: los filtros llegan concatenados al texto SQL
 * (ver services/catalogo.service.ts).
 *
 * FALLA — XSS reflejado: la respuesta incluye los filtros que mandó el
 * cliente y el sitio web los pinta con innerHTML. Un `<script>` en `q` se
 * ejecuta en el navegador de quien hizo la búsqueda.
 */
router.get('/', async (req, res, next) => {
  try {
    // La ruta REST sigue viva para el panel hasta la spec 012. Los nombres
    // viejos de la query string se traducen a los del servicio.
    const consulta = req.query;
    const filtros: FiltrosCatalogo = {
      tipo: typeof consulta.tipo === 'string' ? consulta.tipo : undefined,
      origen: typeof consulta.variedad === 'string' ? consulta.variedad : undefined,
      texto: typeof consulta.q === 'string' ? consulta.q : undefined,
    };
    const productos = await catalogo.listar(filtros);
    res.json({
      productos,
      // Se devuelve el eco de los filtros: es el vector del XSS reflejado.
      filtros: {
        tipo: req.query.tipo || '',
        variedad: req.query.variedad || '',
        q: req.query.q || '',
      },
      total: productos.length,
    });
  } catch (err) {
    next(err);
  }
});

/** GET /api/productos/variedades */
router.get('/variedades', async (req, res, next) => {
  try {
    res.json({ variedades: await catalogo.variedades() });
  } catch (err) {
    next(err);
  }
});

/**
 * GET /api/productos/:id
 * Devuelve un producto. 
 * FALLA — Inyección SQL en el id (el id se mete en la consulta entre comillas).
 **/

router.get('/:id', async (req, res, next) => {
  try {
    // Solo se aceptan ids enteros positivos: cualquier otra cosa
    // (por ejemplo un <script>) se rechaza antes de llegar a la base.
    if (!idValido(req.params.id)) {
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    const id = Number(req.params.id);
    const producto = await catalogo.obtener(id);
    if (!producto) {
      // Mensaje genérico: no se devuelve lo que mandó el usuario.
      return res.status(404).json({ error: 'Producto no encontrado.' });
    }
    res.json(producto);
  } catch (err) {
    next(err);
  }
});

export default router;
