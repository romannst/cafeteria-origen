# Quickstart: validar 043-panel-productos

## Requisitos

- 010 (catálogo) y 012 (ABM) en `tp-final`.

## Tests

```bash
npm test -- admin-panel admin-productos panel-productos   # panel y rutas borradas
npm run test:seguridad                                    # sin regresiones (research R6)
npm run check:security                                    # 44/44
npm run test:legacy                                       # heredados sin tests/productos.test.ts
```

## A mano (con sesión de admin en `/admin.html`, pestaña Productos)

1. La lista muestra los mismos productos y precios que el menú del sitio (CA-1).
2. Alta de un filtrado de Colombia, "Mediano", 20 g, $2.500 base y $140 por gramo → aparece
   a $5.300 (CA-5).
3. Alta de una pastelería dejando los valores por defecto de precio por gramo → se crea sin
   error (CA-6).
4. "Editar" en el muffin → el formulario dice "Editando #… · precio actual $2.500"; escribir
   2800 en precio base y guardar → la lista lo muestra a $2.800 (CA-9, CA-10).
5. "Borrar" en la torta y confirmar → sale de la lista y del menú (CA-14).
6. En las herramientas del navegador, pestaña Red: ningún pedido a `/api/productos` ni a
   `/api/admin/productos` (CA-20).
7. `curl -i http://localhost:8080/api/productos` → 404 (CA-17).
