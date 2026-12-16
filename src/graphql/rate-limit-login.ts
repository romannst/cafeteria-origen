/**
 * Límite de intentos de login contado POR INTENTO, no por petición HTTP
 * (falla 12 del TP4 en el mundo GraphQL, y falla 26).
 *
 * Con `express-rate-limit` el contador sube una vez por petición. En GraphQL
 * una sola petición puede traer muchos `login` con alias, así que el conteo
 * vive en el resolver: cada llamada a `login` reserva un intento ANTES de
 * verificar la contraseña (así tampoco lo esquiva una ráfaga en paralelo) y,
 * si el login resulta correcto, lo devuelve (los éxitos no cuentan).
 *
 *  - Por IP: frena a un origen que prueba muchas cuentas.
 *  - Por cuenta: frena los intentos contra un usuario aunque cambie la IP. Se
 *    aplica igual si la cuenta no existe, para no revelar cuáles existen.
 *
 * Costo asumido: quien conozca un usuario puede bloquearlo 15 minutos
 * fallando a propósito. Los contadores viven en memoria (se pierden al
 * reiniciar y no se comparten entre instancias; en un proyecto real irían en
 * Redis).
 */

export const VENTANA_LOGIN_MS = 15 * 60 * 1000;
export const MAX_INTENTOS_POR_IP = 20;
export const MAX_INTENTOS_POR_CUENTA = 5;
const MAX_ENTRADAS = 10_000;

interface Entrada {
  cuenta: number;
  vence: number;
}

export interface OpcionesLimitador {
  max: number;
  ventanaMs: number;
  /** Reloj inyectable para los tests. */
  ahora?: () => number;
  maxEntradas?: number;
}

export class LimitadorIntentos {
  private readonly entradas = new Map<string, Entrada>();
  private readonly ahora: () => number;
  private readonly maxEntradas: number;

  constructor(private readonly opciones: OpcionesLimitador) {
    this.ahora = opciones.ahora ?? Date.now;
    this.maxEntradas = opciones.maxEntradas ?? MAX_ENTRADAS;
  }

  /** Reserva un intento para `clave`. Devuelve false si ya superó el máximo. */
  reservar(clave: string): boolean {
    const ahora = this.ahora();
    const actual = this.entradas.get(clave);
    if (actual && actual.vence > ahora) {
      actual.cuenta += 1;
      return actual.cuenta <= this.opciones.max;
    }
    this.liberarLugar(ahora);
    this.entradas.set(clave, { cuenta: 1, vence: ahora + this.opciones.ventanaMs });
    return 1 <= this.opciones.max;
  }

  /** Devuelve un intento reservado (el login fue correcto). */
  devolver(clave: string): void {
    const actual = this.entradas.get(clave);
    if (!actual || actual.vence <= this.ahora()) return;
    actual.cuenta = Math.max(0, actual.cuenta - 1);
  }

  reiniciar(): void {
    this.entradas.clear();
  }

  /** Barre las entradas vencidas y, si sigue lleno, descarta la más antigua. */
  private liberarLugar(ahora: number): void {
    if (this.entradas.size < this.maxEntradas) return;
    for (const [clave, entrada] of this.entradas) {
      if (entrada.vence <= ahora) this.entradas.delete(clave);
    }
    if (this.entradas.size >= this.maxEntradas) {
      const masAntigua = this.entradas.keys().next();
      if (!masAntigua.done) this.entradas.delete(masAntigua.value);
    }
  }
}

const porIp = new LimitadorIntentos({ max: MAX_INTENTOS_POR_IP, ventanaMs: VENTANA_LOGIN_MS });
const porCuenta = new LimitadorIntentos({ max: MAX_INTENTOS_POR_CUENTA, ventanaMs: VENTANA_LOGIN_MS });

/** Normaliza el usuario para que "Admin" y "admin " cuenten como la misma cuenta. */
export function claveDeCuenta(usuario: string): string {
  return usuario.trim().toLowerCase().slice(0, 64);
}

/** Reserva un intento de login. Devuelve false si hay que responder TOO_MANY_REQUESTS. */
export function reservarIntentoDeLogin(ip: string, usuario: string): boolean {
  if (!porIp.reservar(ip)) return false;
  return porCuenta.reservar(claveDeCuenta(usuario));
}

/** Login correcto: ese intento no cuenta. */
export function devolverIntentoDeLogin(ip: string, usuario: string): void {
  porIp.devolver(ip);
  porCuenta.devolver(claveDeCuenta(usuario));
}

/** Sólo para tests: vuelve los contadores a cero. */
export function reiniciarLimitesDeLogin(): void {
  porIp.reiniciar();
  porCuenta.reiniciar();
}
