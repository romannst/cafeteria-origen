/**
 * Validación de entrada (Zod) del ABM de productos · spec 012.
 *
 * Trabaja con los nombres de columna de la base (`variedad`, `tamano`,
 * `gramos`, `precio_base`, `precio_por_gramo`): así sirve igual para el alta y
 * para el producto fusionado de una modificación (research R2). Los mensajes
 * nombran el campo y nunca repiten el valor enviado.
 */
import { z } from 'zod';

import { NOTAS_ORIGEN } from '../catalogo';
import type { Variedad } from '../tipos';
import type { CambiosProducto, ProductoNuevo } from './generated/tipos';
import type { DatosProductoValidos } from '../services/catalogo.service';
import { errorDesdeZod, errorGraphQL } from './errores';

export const MENSAJES_PRODUCTO = {
  nombre: 'El nombre tiene que tener entre 1 y 80 caracteres.',
  descripcion: 'La descripción puede tener hasta 300 caracteres.',
  origen: 'El origen tiene que ser Brasil, Colombia o Etiopía.',
  tamanio: 'El tamaño tiene que tener entre 1 y 40 caracteres.',
  gramosCafe: 'Los gramos de café tienen que ser un entero entre 1 y 100.',
  precioBase: 'El precio base tiene que ser un entero entre 0 y 1.000.000.',
  precioPorGramo: 'El precio por gramo tiene que ser un entero entre 0 y 1.000.000.',
  cafe: 'Un café necesita origen, tamaño, gramos y precio por gramo.',
  pasteleria: 'Una pastelería no lleva origen, tamaño ni gramos de café.',
  repetido: 'Ya existe un producto con ese nombre.',
} as const;

/** `null` en estos campos de una modificación es BAD_USER_INPUT (research R2). */
export const MENSAJES_VACIO = {
  nombre: 'El nombre no puede quedar vacío.',
  tipo: 'El tipo no puede quedar vacío.',
  precioBase: 'El precio base no puede quedar vacío.',
  precioPorGramo: 'El precio por gramo no puede quedar vacío.',
  activo: 'El estado activo no puede quedar vacío.',
} as const;

/** Un producto con los nombres de columna de la base, todavía sin validar. */
export type EntradaProducto = Partial<Record<keyof DatosProductoValidos, unknown>>;

const PRECIO_MAXIMO = 1_000_000;
const ORIGENES = Object.keys(NOTAS_ORIGEN) as [Variedad, ...Variedad[]];

const precio = (mensaje: string) =>
  z.number({ error: mensaje }).int(mensaje).min(0, mensaje).max(PRECIO_MAXIMO, mensaje);

const esquemaProducto = z
  .object({
    nombre: z.string({ error: MENSAJES_PRODUCTO.nombre }).trim().min(1, MENSAJES_PRODUCTO.nombre).max(80, MENSAJES_PRODUCTO.nombre),
    tipo: z.enum(['espresso', 'filtrado', 'pasteleria']),
    descripcion: z.string({ error: MENSAJES_PRODUCTO.descripcion }).max(300, MENSAJES_PRODUCTO.descripcion).nullish(),
    variedad: z.enum(ORIGENES, { error: MENSAJES_PRODUCTO.origen }).nullish(),
    tamano: z.string({ error: MENSAJES_PRODUCTO.tamanio }).trim().min(1, MENSAJES_PRODUCTO.tamanio).max(40, MENSAJES_PRODUCTO.tamanio).nullish(),
    gramos: z.number({ error: MENSAJES_PRODUCTO.gramosCafe }).int(MENSAJES_PRODUCTO.gramosCafe).min(1, MENSAJES_PRODUCTO.gramosCafe).max(100, MENSAJES_PRODUCTO.gramosCafe).nullish(),
    precio_base: precio(MENSAJES_PRODUCTO.precioBase),
    precio_por_gramo: precio(MENSAJES_PRODUCTO.precioPorGramo).nullish(),
    activo: z.boolean().optional(),
  })
  .superRefine((p, ctx) => {
    if (p.tipo === 'pasteleria') {
      if (p.variedad != null || p.tamano != null || p.gramos != null || (p.precio_por_gramo ?? 0) > 0) {
        ctx.addIssue({ code: 'custom', message: MENSAJES_PRODUCTO.pasteleria });
      }
    } else if (p.variedad == null || p.tamano == null || p.gramos == null || p.precio_por_gramo == null) {
      ctx.addIssue({ code: 'custom', message: MENSAJES_PRODUCTO.cafe });
    }
  })
  .transform(
    (p): DatosProductoValidos => ({
      nombre: p.nombre,
      tipo: p.tipo,
      variedad: p.variedad ?? null,
      tamano: p.tamano ?? null,
      gramos: p.gramos ?? null,
      precio_base: p.precio_base,
      precio_por_gramo: p.precio_por_gramo ?? 0,
      descripcion: p.descripcion ?? '',
      ...(p.activo === undefined ? {} : { activo: p.activo }),
    }),
  );

/** Valida un producto completo; si no sirve, BAD_USER_INPUT con el primer problema. */
export function validarProducto(entrada: EntradaProducto): DatosProductoValidos {
  const resultado = esquemaProducto.safeParse(entrada);
  if (!resultado.success) throw errorDesdeZod(resultado.error);
  return resultado.data;
}

/** El alta tal como llega por GraphQL, con los nombres de la base. */
export function aEntrada(datos: ProductoNuevo): EntradaProducto {
  return {
    nombre: datos.nombre,
    tipo: datos.tipo,
    descripcion: datos.descripcion,
    variedad: datos.origen,
    tamano: datos.tamanio,
    gramos: datos.gramosCafe,
    precio_base: datos.precioBase,
    precio_por_gramo: datos.precioPorGramo,
  };
}

/**
 * Los cambios de una modificación con los nombres de la base. Lo ausente no
 * aparece (se conserva al fusionar); `null` borra origen, tamaño y gramos, deja
 * la descripción en '' y en los demás campos es BAD_USER_INPUT (research R2).
 */
export function aCambios(cambios: CambiosProducto): EntradaProducto {
  for (const campo of Object.keys(MENSAJES_VACIO) as (keyof typeof MENSAJES_VACIO)[]) {
    if (cambios[campo] === null) throw errorGraphQL('BAD_USER_INPUT', MENSAJES_VACIO[campo]);
  }

  const traduccion: [keyof CambiosProducto, keyof EntradaProducto][] = [
    ['nombre', 'nombre'],
    ['tipo', 'tipo'],
    ['descripcion', 'descripcion'],
    ['origen', 'variedad'],
    ['tamanio', 'tamano'],
    ['gramosCafe', 'gramos'],
    ['precioBase', 'precio_base'],
    ['precioPorGramo', 'precio_por_gramo'],
    ['activo', 'activo'],
  ];
  const entrada: EntradaProducto = {};
  for (const [campo, columna] of traduccion) {
    if (cambios[campo] !== undefined) entrada[columna] = cambios[campo];
  }

  if (cambios.descripcion === null) entrada.descripcion = '';
  // Una pastelería no necesita mandar el precio por gramo: se guarda 0.
  if (cambios.tipo === 'pasteleria' && cambios.precioPorGramo === undefined) entrada.precio_por_gramo = 0;
  return entrada;
}

/** true si un error de la base es un nombre repetido (índice único). */
export function esNombreRepetido(error: unknown): boolean {
  return (error as { code?: unknown } | null)?.code === '23505';
}

export const errorNombreRepetido = () => errorGraphQL('BAD_USER_INPUT', MENSAJES_PRODUCTO.repetido);
