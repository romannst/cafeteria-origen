/** ESQUELETO: no limita nada todavía (ciclo 4). */
export const VENTANA_LOGIN_MS = 15 * 60 * 1000;
export const MAX_INTENTOS_POR_IP = 20;
export const MAX_INTENTOS_POR_CUENTA = 5;

export interface OpcionesLimitador {
  max: number;
  ventanaMs: number;
  ahora?: () => number;
  maxEntradas?: number;
}

export class LimitadorIntentos {
  constructor(_opciones: OpcionesLimitador) {}
  reservar(_clave: string): boolean {
    return true;
  }
  devolver(_clave: string): void {}
  reiniciar(): void {}
}

export function claveDeCuenta(usuario: string): string {
  return usuario;
}
export function reservarIntentoDeLogin(_ip: string, _usuario: string): boolean {
  return true;
}
export function devolverIntentoDeLogin(_ip: string, _usuario: string): void {}
export function reiniciarLimitesDeLogin(): void {}
