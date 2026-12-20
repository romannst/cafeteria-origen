/**
 * 040 · US7: el panel de administración usa las operaciones GraphQL (CA-26..CA-30).
 *
 * `src/public/js/admin.js` es JavaScript plano que corre en el navegador, así que no lo
 * revisa `tsc`: este test lee el archivo como texto, saca cada operación `OP_*` y la valida
 * contra `src/graphql/schema.graphql`. Si el esquema cambia y el panel no, falla acá y no en
 * el navegador.
 */
import fs from 'node:fs';
import path from 'node:path';
import {
  Kind,
  buildSchema,
  parse,
  validate,
  type DocumentNode,
  type FieldNode,
  type OperationDefinitionNode,
  type SelectionSetNode,
} from 'graphql';
import { describe, expect, it } from 'vitest';

const RAIZ = path.resolve(__dirname, '../../..');
const ADMIN_JS = fs.readFileSync(path.join(RAIZ, 'src/public/js/admin.js'), 'utf8');
const ESQUEMA = buildSchema(fs.readFileSync(path.join(RAIZ, 'src/graphql/schema.graphql'), 'utf8'));

/**
 * Devuelve el texto de `var NOMBRE = '…' + '…';` en admin.js, o `null` si no existe.
 * Solo acepta literales entre comillas simples unidos con `+` (como `OP_LOGIN`): una
 * operación armada con valores del usuario no pasa (AGENTS.md, regla 6).
 */
function textoDeOperacion(nombre: string): string | null {
  const declaracion = new RegExp(`\\bvar\\s+${nombre}\\s*=([^;]*);`).exec(ADMIN_JS);
  if (!declaracion) return null;
  const expresion = declaracion[1];
  const literal = /'((?:[^'\\]|\\.)*)'/g;
  const resto = expresion.replace(literal, '').replace(/[\s+]/g, '');
  if (resto !== '') return null;
  return Array.from(expresion.matchAll(literal), (m) => m[1]).join('');
}

function documento(nombre: string): DocumentNode {
  const texto = textoDeOperacion(nombre);
  if (texto === null) throw new Error(`admin.js no declara ${nombre} como texto literal`);
  return parse(texto);
}

function operacion(doc: DocumentNode): OperationDefinitionNode {
  const [def] = doc.definitions;
  if (doc.definitions.length !== 1 || def.kind !== Kind.OPERATION_DEFINITION) {
    throw new Error('se esperaba una sola operación');
  }
  return def;
}

function campo(seleccion: SelectionSetNode | undefined, nombre: string): FieldNode | undefined {
  return seleccion?.selections.find(
    (s): s is FieldNode => s.kind === Kind.FIELD && s.name.value === nombre
  );
}

function nombresDeCampos(seleccion: SelectionSetNode | undefined): string[] {
  return (seleccion?.selections ?? [])
    .filter((s): s is FieldNode => s.kind === Kind.FIELD)
    .map((s) => s.name.value);
}

const OPERACIONES = [
  { constante: 'OP_RESUMEN', tipo: 'query', nombre: 'ResumenVentas', raiz: 'resumenVentas', ca: 'CA-26' },
  { constante: 'OP_USUARIOS', tipo: 'query', nombre: 'Usuarios', raiz: 'usuarios', ca: 'CA-27' },
  { constante: 'OP_CAMBIAR_ROL', tipo: 'mutation', nombre: 'CambiarRol', raiz: 'cambiarRol', ca: 'CA-27' },
  { constante: 'OP_REPORTE_ORIGEN', tipo: 'query', nombre: 'ReportePorOrigen', raiz: 'reportePorOrigen', ca: 'CA-28' },
  { constante: 'OP_PROBAR_CONEXION', tipo: 'mutation', nombre: 'ProbarConexion', raiz: 'probarConexion', ca: 'CA-29' },
] as const;

describe('admin.js · operaciones GraphQL del panel', () => {
  it.each(OPERACIONES)(
    '$ca: $constante existe y es la $tipo con nombre $nombre sobre $raiz',
    ({ constante, tipo, nombre, raiz }) => {
      expect(textoDeOperacion(constante), `${constante} no está declarada como texto literal`).not.toBeNull();
      const op = operacion(documento(constante));

      expect(op.operation).toBe(tipo);
      expect(op.name?.value).toBe(nombre);
      expect(nombresDeCampos(op.selectionSet)).toEqual([raiz]);
    }
  );

  it.each(OPERACIONES)('$ca: $constante valida contra schema.graphql', ({ constante }) => {
    expect(textoDeOperacion(constante), `${constante} no está declarada como texto literal`).not.toBeNull();

    const errores = validate(ESQUEMA, documento(constante)).map((e) => e.message);

    expect(errores).toEqual([]);
  });

  it('CA-26: OP_RESUMEN pide los indicadores del resumen y de reportes', () => {
    const resumen = campo(operacion(documento('OP_RESUMEN')).selectionSet, 'resumenVentas');

    expect(nombresDeCampos(resumen?.selectionSet)).toEqual(
      expect.arrayContaining(['facturacion', 'pedidos', 'ticketPromedio', 'masVendido', 'unidadesPorTipo'])
    );
  });

  it('CA-27: OP_USUARIOS pide id, usuario, nombre y rol', () => {
    const usuarios = campo(operacion(documento('OP_USUARIOS')).selectionSet, 'usuarios');

    expect(nombresDeCampos(usuarios?.selectionSet)).toEqual(
      expect.arrayContaining(['id', 'usuario', 'nombre', 'rol'])
    );
  });

  it('CA-28: OP_REPORTE_ORIGEN pide el detalle productos { nombre unidades total }', () => {
    const reporte = campo(operacion(documento('OP_REPORTE_ORIGEN')).selectionSet, 'reportePorOrigen');
    const productos = campo(reporte?.selectionSet, 'productos');

    expect(nombresDeCampos(reporte?.selectionSet)).toEqual(
      expect.arrayContaining(['origen', 'unidades', 'facturado', 'productos'])
    );
    expect(nombresDeCampos(productos?.selectionSet)).toEqual(
      expect.arrayContaining(['nombre', 'unidades', 'total'])
    );
  });
});

describe('admin.js · sin rutas REST de administración', () => {
  it.each(['/reportes/', '/admin/usuarios', '/admin/probar-conexion'])(
    'CA-26..CA-29: no llama a %s',
    (ruta) => {
      expect(ADMIN_JS).not.toContain(ruta);
    }
  );

  it('CA-29: no lee la salida del comando (comando, salida)', () => {
    expect(ADMIN_JS).not.toMatch(/\.(comando|salida)\b/);
  });
});

describe('admin.js · sin HTML armado con datos', () => {
  it.each(['innerHTML', 'insertAdjacentHTML'])('CA-30: no usa %s', (api) => {
    expect(ADMIN_JS).not.toContain(api);
  });
});

/**
 * 043: la sección de productos usa las operaciones de la 010 y la 012
 * (contracts/panel-productos.md, "Operaciones"). Cada historia suma la suya.
 */
const OPERACIONES_PRODUCTOS = [
  { constante: 'OP_PRODUCTOS', tipo: 'query', nombre: 'ProductosPanel', raiz: 'productos', ca: 'CA-1' },
  { constante: 'OP_CREAR_PRODUCTO', tipo: 'mutation', nombre: 'CrearProducto', raiz: 'crearProducto', ca: 'CA-5' },
  { constante: 'OP_ELIMINAR_PRODUCTO', tipo: 'mutation', nombre: 'EliminarProducto', raiz: 'eliminarProducto', ca: 'CA-14' },
  { constante: 'OP_ACTUALIZAR_PRODUCTO', tipo: 'mutation', nombre: 'ActualizarProducto', raiz: 'actualizarProducto', ca: 'CA-10' },
] as const;

describe('043 · admin.js · operaciones de la sección de productos', () => {
  it.each(OPERACIONES_PRODUCTOS)(
    '$ca: $constante existe y es la $tipo con nombre $nombre sobre $raiz',
    ({ constante, tipo, nombre, raiz }) => {
      expect(textoDeOperacion(constante), `${constante} no está declarada como texto literal`).not.toBeNull();
      const op = operacion(documento(constante));

      expect(op.operation).toBe(tipo);
      expect(op.name?.value).toBe(nombre);
      expect(nombresDeCampos(op.selectionSet)).toEqual([raiz]);
    }
  );

  it.each(OPERACIONES_PRODUCTOS)('$ca: $constante valida contra schema.graphql', ({ constante }) => {
    expect(textoDeOperacion(constante), `${constante} no está declarada como texto literal`).not.toBeNull();

    expect(validate(ESQUEMA, documento(constante)).map((e) => e.message)).toEqual([]);
  });

  it('CA-1: OP_PRODUCTOS pide lo que muestran la lista y el formulario de edición', () => {
    const productos = campo(operacion(documento('OP_PRODUCTOS')).selectionSet, 'productos');

    expect(nombresDeCampos(productos?.selectionSet)).toEqual(
      expect.arrayContaining(['id', 'nombre', 'tipo', 'descripcion', 'tamanio', 'gramosCafe', 'variedad', 'precio'])
    );
    expect(nombresDeCampos(campo(productos?.selectionSet, 'variedad')?.selectionSet)).toEqual(['nombre']);
  });
});

describe('043 · admin.js · sin rutas REST de productos', () => {
  it.each(["'/productos'", "'/admin/productos"])('CA-20: no llama a %s', (ruta) => {
    expect(ADMIN_JS).not.toContain(ruta);
  });
});
