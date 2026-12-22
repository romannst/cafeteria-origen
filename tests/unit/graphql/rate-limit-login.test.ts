/** Falla 26 · contador de intentos de login (unidad, con reloj controlado). */
import { beforeEach, describe, expect, it } from 'vitest';

import {
  LimitadorIntentos,
  MAX_INTENTOS_POR_CUENTA,
  MAX_INTENTOS_POR_IP,
  claveDeCuenta,
  devolverIntentoDeLogin,
  reiniciarLimitesDeLogin,
  reservarIntentoDeLogin,
} from '../../../src/graphql/rate-limit-login';

describe('LimitadorIntentos', () => {
  let ahora = 0;
  const crear = (max = 3, extra = {}) => new LimitadorIntentos({ max, ventanaMs: 1000, ahora: () => ahora, ...extra });
  beforeEach(() => {
    ahora = 1_000_000;
  });

  it('CA-2: permite hasta `max` intentos y bloquea el siguiente', () => {
    const limitador = crear(3);
    expect([1, 2, 3, 4].map(() => limitador.reservar('k'))).toEqual([true, true, true, false]);
  });

  it('CA-3: cada clave tiene su propio contador', () => {
    const limitador = crear(1);
    expect(limitador.reservar('a')).toBe(true);
    expect(limitador.reservar('b')).toBe(true);
    expect(limitador.reservar('a')).toBe(false);
  });

  it('CA-4: devolver un intento (login correcto) libera un lugar', () => {
    const limitador = crear(2);
    limitador.reservar('k');
    limitador.reservar('k');
    limitador.devolver('k');
    expect(limitador.reservar('k')).toBe(true);
    expect(limitador.reservar('k')).toBe(false);
  });

  it('CA-4: devolver nunca deja el contador en negativo', () => {
    const limitador = crear(1);
    limitador.devolver('nunca-reservada');
    limitador.reservar('k');
    limitador.devolver('k');
    limitador.devolver('k');
    expect(limitador.reservar('k')).toBe(true);
    expect(limitador.reservar('k')).toBe(false);
  });

  it('CA-5: pasada la ventana el contador vuelve a cero', () => {
    const limitador = crear(1);
    limitador.reservar('k');
    expect(limitador.reservar('k')).toBe(false);
    ahora += 1001;
    expect(limitador.reservar('k')).toBe(true);
  });

  it('CA-6: no crece sin límite: con la memoria llena descarta las entradas viejas', () => {
    const limitador = crear(1, { maxEntradas: 3 });
    for (const clave of ['a', 'b', 'c', 'd']) limitador.reservar(clave);
    // `a` fue la más antigua y se descartó: vuelve a tener lugar.
    expect(limitador.reservar('a')).toBe(true);
  });
});

describe('límites de login', () => {
  beforeEach(reiniciarLimitesDeLogin);

  it('los máximos son los del TP4: 5 por cuenta y 20 por IP', () => {
    expect(MAX_INTENTOS_POR_CUENTA).toBe(5);
    expect(MAX_INTENTOS_POR_IP).toBe(20);
  });

  it('CA-3: "Admin " y "admin" son la misma cuenta', () => {
    expect(claveDeCuenta('  Admin ')).toBe('admin');
    for (let i = 0; i < MAX_INTENTOS_POR_CUENTA; i++) expect(reservarIntentoDeLogin('1.1.1.1', 'admin')).toBe(true);
    expect(reservarIntentoDeLogin('2.2.2.2', ' ADMIN')).toBe(false);
  });

  it('CA-4: los logins correctos se devuelven y no cuentan', () => {
    for (let i = 0; i < 20; i++) {
      expect(reservarIntentoDeLogin('1.1.1.1', 'ana')).toBe(true);
      devolverIntentoDeLogin('1.1.1.1', 'ana');
    }
  });

  it('CA-3: una IP que prueba muchas cuentas distintas se bloquea', () => {
    for (let i = 0; i < MAX_INTENTOS_POR_IP; i++) expect(reservarIntentoDeLogin('9.9.9.9', `cuenta${i}`)).toBe(true);
    expect(reservarIntentoDeLogin('9.9.9.9', 'otra-cuenta-nueva')).toBe(false);
    expect(reservarIntentoDeLogin('8.8.8.8', 'otra-cuenta-nueva')).toBe(true);
  });
});
