/**
 * Spec 012 · nombre de producto único sin distinguir mayúsculas (research R3).
 * Heredado: necesita PostgreSQL con docker/initdb/04-productos-nombre-unico.sql.
 */
import assert from 'node:assert/strict';
import { after, before, describe, test } from 'node:test';

import * as db from '../src/db';
import { prepararBase } from './helpers';

describe('productos · nombre único sin distinguir mayúsculas', () => {
  before(async () => {
    await prepararBase();
  });

  after(async () => {
    await db.query("DELETE FROM productos WHERE nombre = 'muffin de chocolate'");
  });

  test('insertar "muffin de chocolate" falla con 23505', async () => {
    await assert.rejects(
      db.query(
        "INSERT INTO productos (nombre, tipo, precio_base) VALUES ('muffin de chocolate', 'pasteleria', 100)"
      ),
      (err: { code?: string }) => err.code === '23505'
    );
  });
});
