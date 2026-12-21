/**
 * 042 · PNG de prueba armados byte a byte (firma, bloques con su CRC).
 *
 *   crc32(datos)            CRC de un bloque PNG
 *   bloque(tipo, datos)     largo + tipo + datos + CRC
 *   pngDePrueba(opciones)   PNG completo; por defecto 1×1 RGBA de 8 bits, válido
 *   aBase64(buffer)         base64 estricto, como lo manda el panel
 *
 * Cada opción permite romper una regla de data-model.md "Contenido PNG aceptado":
 * ancho/alto (1 a 4096 y hasta 16 MB descomprimido), tipo de color (2 o 6),
 * profundidad (8), entrelazado (0), un bloque extra (lista blanca), bytes después de
 * IEND y un tamaño exacto en bytes (bordes de 2 MB).
 *
 * `crc32` y `bloque` son los de `tests/subidas-regresion.test.ts` (allí `chunk`).
 */
import { randomBytes } from 'node:crypto';
import { deflateSync } from 'node:zlib';

export const FIRMA_PNG = Buffer.from('89504e470d0a1a0a', 'hex');

export type TipoColor = 0 | 2 | 3 | 4 | 6;

export interface OpcionesPng {
  ancho?: number;
  alto?: number;
  /** 0 grises, 2 RGB, 3 paleta, 4 grises con alfa, 6 RGBA. */
  tipoColor?: TipoColor;
  profundidad?: 1 | 2 | 4 | 8 | 16;
  entrelazado?: 0 | 1;
  /** Bloque que se agrega entre IHDR e IDAT. */
  bloqueExtra?: { tipo: string; datos: Buffer };
  /** Bytes que se pegan después de IEND. */
  despuesDeIend?: Buffer;
  /**
   * Tamaño exacto del archivo en bytes. Se logra con píxeles al azar (no comprimen)
   * y un bloque `iCCP` de relleno, que está en la lista blanca.
   */
  tamano?: number;
}

const CANALES: Record<TipoColor, number> = { 0: 1, 2: 3, 3: 1, 4: 2, 6: 4 };

export function crc32(datos: Buffer): number {
  let crc = 0xffffffff;
  for (const byte of datos) {
    crc ^= byte;
    for (let i = 0; i < 8; i++) crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export function bloque(tipo: string, datos: Buffer): Buffer {
  const longitud = Buffer.alloc(4);
  longitud.writeUInt32BE(datos.length);
  const cuerpo = Buffer.concat([Buffer.from(tipo, 'ascii'), datos]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(cuerpo));
  return Buffer.concat([longitud, cuerpo, crc]);
}

export function aBase64(buffer: Buffer): string {
  return buffer.toString('base64');
}

function ihdr(ancho: number, alto: number, profundidad: number, tipoColor: number, entrelazado: number): Buffer {
  const datos = Buffer.alloc(13);
  datos.writeUInt32BE(ancho, 0);
  datos.writeUInt32BE(alto, 4);
  datos[8] = profundidad;
  datos[9] = tipoColor;
  datos[10] = 0; // compresión
  datos[11] = 0; // filtro
  datos[12] = entrelazado;
  return bloque('IHDR', datos);
}

/** Líneas sin entrelazar, cada una con filtro 0; al azar o en cero. */
function pixeles(ancho: number, alto: number, bitsPorPixel: number, azar: boolean): Buffer {
  const linea = 1 + Math.ceil((ancho * bitsPorPixel) / 8);
  const datos = azar ? randomBytes(alto * linea) : Buffer.alloc(alto * linea);
  for (let y = 0; y < alto; y++) datos[y * linea] = 0;
  return datos;
}

type Dimensiones = Required<Pick<OpcionesPng, 'ancho' | 'alto' | 'tipoColor' | 'profundidad' | 'entrelazado'>>;

function armar(o: Dimensiones & OpcionesPng, idat: Buffer, relleno?: number): Buffer {
  const partes = [FIRMA_PNG, ihdr(o.ancho, o.alto, o.profundidad, o.tipoColor, o.entrelazado)];
  if (relleno !== undefined) partes.push(bloque('iCCP', Buffer.alloc(relleno)));
  if (o.tipoColor === 3) partes.push(bloque('PLTE', Buffer.from([0, 0, 0, 255, 255, 255])));
  if (o.bloqueExtra) partes.push(bloque(o.bloqueExtra.tipo, o.bloqueExtra.datos));
  partes.push(bloque('IDAT', idat));
  partes.push(bloque('IEND', Buffer.alloc(0)));
  if (o.despuesDeIend) partes.push(o.despuesDeIend);
  return Buffer.concat(partes);
}

export function pngDePrueba(opciones: OpcionesPng = {}): Buffer {
  const { tamano } = opciones;
  const base: Dimensiones & OpcionesPng = {
    tipoColor: 6 as TipoColor,
    profundidad: 8 as const,
    entrelazado: 0 as const,
    ...opciones,
    ancho: opciones.ancho ?? 1,
    alto: opciones.alto ?? 1,
  };
  const bits = CANALES[base.tipoColor] * base.profundidad;
  if (tamano === undefined) return armar(base, deflateSync(pixeles(base.ancho, base.alto, bits, false)));

  // Con tamaño exacto: si no se fijaron las dimensiones, se elige una imagen RGB de 512 px
  // de ancho cuyos píxeles ocupen casi todo el tamaño pedido; el resto es relleno iCCP.
  const ancho = opciones.ancho ?? 512;
  const lineaBytes = 1 + Math.ceil((ancho * bits) / 8);
  let alto = opciones.alto ?? Math.max(1, Math.min(4096, Math.floor((tamano * 0.98) / lineaBytes)));
  for (;;) {
    const idat = deflateSync(pixeles(ancho, alto, bits, true));
    const faltante = tamano - armar({ ...base, ancho, alto }, idat).length;
    if (faltante >= 12) return armar({ ...base, ancho, alto }, idat, faltante - 12);
    if (opciones.alto !== undefined || alto === 1) {
      throw new Error(`No se puede armar un PNG de exactamente ${tamano} bytes con esas opciones.`);
    }
    alto--;
  }
}
