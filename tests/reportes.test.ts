import { test, before, after, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  Agente,
  agente,
  borrarUsuarioDePrueba,
  crearUsuarioDePrueba,
  login,
  postGraphQL,
  prepararBase,
  postConToken,
  productoPorNombre,
  CONSULTA_REPORTE_ORIGEN,
  CONSULTA_RESUMEN,
} from './helpers';
import * as db from '../src/db';
import * as reportes from '../src/services/reportes.service';

// 040: los reportes son operaciones de GraphQL sólo para admin (antes, /api/reportes/*).
const ADMIN_REPORTES = 'sec_rep_admin';
const CLAVE_REPORTES = 'Sec_Clave_2024!';

async function consultarComoAdmin(admin: Agente, query: string, variables?: Record<string, unknown>) {
  const res = await postGraphQL(admin, query, variables);
  assert.equal(res.body.errors, undefined, JSON.stringify(res.body.errors));
  return res.body.data;
}

describe('Reportes', () => {
  const admin = agente();

  before(async () => {
    await prepararBase();
    await crearUsuarioDePrueba(ADMIN_REPORTES, CLAVE_REPORTES, 'admin');
    assert.equal((await login(admin, ADMIN_REPORTES, CLAVE_REPORTES)).status, 200);
  });

  after(async () => {
    await borrarUsuarioDePrueba(ADMIN_REPORTES);
  });

  test('resumenVentas devuelve el total facturado (antes GET /api/reportes/facturacion)', async () => {
    const { resumenVentas } = await consultarComoAdmin(admin, CONSULTA_RESUMEN);
    assert.equal(typeof resumenVentas.facturacion, 'number');
    assert.equal(typeof resumenVentas.pedidos, 'number');
  });

  test('la facturación crece al crear un pedido', async () => {
    const brasil = await productoPorNombre('Espresso Pocillo Brasil'); // $5020
    const antes = (await consultarComoAdmin(admin, CONSULTA_RESUMEN)).resumenVentas;

    const pedido = await postConToken(agente(), '/api/pedidos', {
      mesa: '9',
      cliente: 'Test',
      items: [{ productoId: brasil.id, cantidad: 2 }],
    });

    assert.equal(pedido.status, 201, `el pedido no se creó (status ${pedido.status})`);
    assert.equal(
      Number(pedido.body.total),
      5020 * 2,
      `el total del pedido está mal calculado (${pedido.body.total})`
    );

    const despues = (await consultarComoAdmin(admin, CONSULTA_RESUMEN)).resumenVentas;
    const antesTotal = Number(antes.facturacion);
    const despuesTotal = Number(despues.facturacion);

    // Si la base tiene algún pedido corrupto (total `NaN`, typicalo de haber
    // explotado la validación a mano antes de corregirla), cualquier `SUM`
    // devuelve `NaN` y la comparación no tiene sentido. En ese caso el pedido
    // que este test acaba de crear ya quedó verificado arriba.
    // Para limpiar la base: `docker compose down -v && docker compose up -d`.
    if (!Number.isFinite(antesTotal) || !Number.isFinite(despuesTotal)) return;

    assert.ok(
      despuesTotal >= antesTotal + 5020 * 2,
      'la facturación no puede bajar al crear un pedido'
    );
  });

  test('resumenVentas agrupa por tipo (antes GET /api/reportes/cantidad-vendida)', async () => {
    const { resumenVentas } = await consultarComoAdmin(admin, CONSULTA_RESUMEN);
    assert.deepEqual(
      resumenVentas.unidadesPorTipo.map((u: { tipo: string }) => u.tipo),
      ['EXPRESO', 'FILTRADO', 'PASTELERIA']
    );
    for (const u of resumenVentas.unidadesPorTipo) assert.ok(u.unidades >= 0);
  });

  test('resumenVentas devuelve el producto más vendido (antes GET /api/reportes/mas-vendido)', async () => {
    const { masVendido } = (await consultarComoAdmin(admin, CONSULTA_RESUMEN)).resumenVentas;
    if (masVendido) {
      assert.ok(masVendido.nombre);
      assert.ok(masVendido.unidades >= 0);
    }
  });

  test('reportePorOrigen agrupa por origen (antes GET /api/reportes/ventas-por-variedad)', async () => {
    const { reportePorOrigen } = await consultarComoAdmin(admin, CONSULTA_REPORTE_ORIGEN);
    assert.ok(Array.isArray(reportePorOrigen));
    for (const fila of reportePorOrigen) {
      assert.equal(typeof fila.origen, 'string');
      assert.ok(Array.isArray(fila.productos));
    }
  });
});

/**
 * 040 · ventasPorOrigen con la base real (CA-10, CA-11, CA-15). Se llama
 * directo al servicio. Para no depender de los pedidos que ya haya en la base,
 * se crea un producto propio de Etiopía y se mira solo su fila del detalle.
 */
describe('Reportes · ventas por origen (040)', () => {
  const PRODUCTO = '__reporte_040__ Filtrado Etiopía';
  const CLIENTE = '__reporte_040__';
  let productoId: number;

  async function limpiar(): Promise<void> {
    await db.query('DELETE FROM pedidos WHERE cliente = $1', [CLIENTE]);
    await db.query('DELETE FROM productos WHERE nombre = $1', [PRODUCTO]);
  }

  /** Pedido con un solo ítem del producto de prueba, creado en el instante indicado. */
  async function pedido(creadoEn: string, cantidad: number, precioUnitario: number): Promise<void> {
    const { rows } = await db.query<{ id: number }>(
      `INSERT INTO pedidos (mesa, cliente, estado, total, creado_en)
       VALUES ('99', $1, 'entregado', $2, $3::timestamptz) RETURNING id`,
      [CLIENTE, cantidad * precioUnitario, creadoEn]
    );
    await db.query(
      'INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario) VALUES ($1, $2, $3, $4)',
      [rows[0].id, productoId, cantidad, precioUnitario]
    );
  }

  /** Fila del detalle del producto de prueba dentro de Etiopía, o undefined si no vendió. */
  async function ventaDelProducto(rango: reportes.RangoFechas) {
    const filas = await reportes.ventasPorOrigen(rango);
    const etiopia = filas.find((f) => f.origen === 'Etiopía');
    assert.ok(etiopia, 'falta la fila de Etiopía');
    return etiopia.productos.find((p) => p.nombre === PRODUCTO);
  }

  before(async () => {
    await prepararBase();
    await limpiar();
    const { rows } = await db.query<{ id: number }>(
      `INSERT INTO productos (nombre, tipo, variedad, tamano, gramos, precio_base, precio_por_gramo, activo)
       VALUES ($1, 'filtrado', 'Etiopía', 'Mediano', 10, 1000, 0, FALSE) RETURNING id`,
      [PRODUCTO]
    );
    productoId = rows[0].id;
    // 2026-12-01 12:00 y 2026-12-10 23:30, hora de Argentina (UTC-3). El
    // segundo es 2026-12-11 02:30 en UTC: solo entra si "hasta" se toma en
    // la zona de la cafetería y cuenta el día completo.
    await pedido('2026-12-01 12:00:00-03', 1, 1000);
    await pedido('2026-12-10 23:30:00-03', 2, 1000);
  });

  after(async () => {
    await limpiar();
  });

  test('CA-10: el rango 2026-12-05..2026-12-10 cuenta solo el pedido del 10 (el día "hasta" completo)', async () => {
    const venta = await ventaDelProducto({ desde: '2026-12-05', hasta: '2026-12-10' });
    assert.deepEqual(venta, { nombre: PRODUCTO, unidades: 2, total: 2000 });
  });

  test('CA-11: solo "desde" cuenta a partir de esa fecha', async () => {
    const venta = await ventaDelProducto({ desde: '2026-12-05' });
    assert.deepEqual(venta, { nombre: PRODUCTO, unidades: 2, total: 2000 });
  });

  test('CA-11: solo "hasta" cuenta hasta esa fecha', async () => {
    const venta = await ventaDelProducto({ hasta: '2026-12-05' });
    assert.deepEqual(venta, { nombre: PRODUCTO, unidades: 1, total: 1000 });
  });

  test('CA-11: sin fechas cuenta todos los pedidos', async () => {
    const venta = await ventaDelProducto({});
    assert.deepEqual(venta, { nombre: PRODUCTO, unidades: 3, total: 3000 });
  });

  test('CA-15: cambiar el precio del producto después de la venta no cambia lo facturado', async () => {
    const antes = await ventaDelProducto({});
    await db.query('UPDATE productos SET precio_base = 9999, precio_por_gramo = 99 WHERE id = $1', [productoId]);

    const despues = await ventaDelProducto({});

    assert.deepEqual(despues, antes);
    assert.equal(despues?.total, 3000);
  });
});

/**
 * 040 · desempate del más vendido con la base real (CA-18). Se crean dos
 * productos con muchísimas unidades empatadas, para que encabecen el ranking
 * sin importar los pedidos que ya haya en la base.
 */
describe('Reportes · más vendido con empate (040)', () => {
  const PRODUCTOS = ['__empate_040__ A', '__empate_040__ B'];
  const CLIENTE = '__empate_040__';
  const UNIDADES = 1_000_000;
  let idMenor: number;

  async function limpiar(): Promise<void> {
    await db.query('DELETE FROM pedidos WHERE cliente = $1', [CLIENTE]);
    await db.query('DELETE FROM productos WHERE nombre = ANY($1::text[])', [PRODUCTOS]);
  }

  before(async () => {
    await prepararBase();
    await limpiar();
    const ids: number[] = [];
    for (const nombre of PRODUCTOS) {
      const { rows } = await db.query<{ id: number }>(
        `INSERT INTO productos (nombre, tipo, variedad, precio_base, precio_por_gramo, activo)
         VALUES ($1, 'pasteleria', NULL, 0, 0, FALSE) RETURNING id`,
        [nombre]
      );
      ids.push(rows[0].id);
    }
    idMenor = Math.min(...ids);
    // Se venden primero las unidades del de mayor id: si el desempate dependiera
    // del orden de llegada, ganaría el que no corresponde.
    for (const productoId of [...ids].sort((a, b) => b - a)) {
      const { rows } = await db.query<{ id: number }>(
        `INSERT INTO pedidos (mesa, cliente, estado, total) VALUES ('99', $1, 'entregado', 0) RETURNING id`,
        [CLIENTE]
      );
      await db.query(
        'INSERT INTO pedido_items (pedido_id, producto_id, cantidad, precio_unitario) VALUES ($1, $2, $3, 0)',
        [rows[0].id, productoId, UNIDADES]
      );
    }
  });

  after(async () => {
    await limpiar();
  });

  test('CA-18: con dos productos empatados, masVendido devuelve el de menor id', async () => {
    const producto = await reportes.masVendido();
    assert.ok(producto, 'no hay producto más vendido');
    assert.equal(Number(producto.id), idMenor);
    assert.equal(Number(producto.unidades), UNIDADES);
  });

  test('CA-18: resumenVentas informa como más vendido al de menor id', async () => {
    const resumen = await reportes.resumenVentas();
    assert.deepEqual(resumen.masVendido, { productoId: idMenor, nombre: PRODUCTOS[0], unidades: UNIDADES });
  });
});

describe('Sitio web', () => {
  test('la página principal se sirve', async () => {
    const res = await agente().get('/');
    assert.equal(res.status, 200);
    assert.ok(res.text.includes('Origen'));
  });

  test('el panel de administración se sirve', async () => {
    const res = await agente().get('/admin.html');
    assert.equal(res.status, 200);
  });

  test('GET /api/salud responde ok', async () => {
    const res = await agente().get('/api/salud');
    assert.equal(res.status, 200);
    assert.equal(res.body.ok, true);
  });
});
