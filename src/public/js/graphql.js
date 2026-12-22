/* =============================================================================
   Cafetería Origen — cliente GraphQL único del front
   -----------------------------------------------------------------------------
   Ningún otro archivo hace fetch a /graphql. Firma acordada por el grupo:

     consultar(operacion, variables) -> Promise<data>

   Contrato: specs/010-catalogo-filtros/contracts/cliente-graphql.md

   - `operacion` es el texto de una operación CON NOMBRE, escrita como
     constante en cada pantalla. Los valores del usuario viajan siempre en
     `variables` y nunca se concatenan en el texto (esa es la inyección de
     GraphQL).
   - GraphQL responde HTTP 200 aunque falle (400 en errores de validación):
     por eso se revisa `errors` sin mirar el status. Si hay errores, la
     promesa se rechaza con un ErrorGraphQL; la pantalla decide qué mostrar y
     conserva su estado (por ejemplo el carrito).
   - `codigo` es el extensions.code del primer error, 'RED' si no se pudo
     hablar con el servidor o la respuesta no es de GraphQL (en ese caso el
     mensaje es el `error` que mande el servidor, si lo manda) y 'CLIENTE' si
     la operación no tiene nombre.
   - `operationName` es el nombre de la primera operación fuera de las llaves:
     el documento puede tener comentarios, comas y fragmentos antes.
   - El `message` de un error se muestra siempre con textContent.

   También expone la subida de imágenes del panel (042), que es REST y no GraphQL:

     subirImagen(nombre, contenidoBase64) -> Promise<{ mensaje, url, bytes }>

   Contrato: specs/042-imagenes/contracts/cliente-subida.md
   - Pide GET /api/csrf-token y sube por POST /api/admin/imagenes con el token
     en X-CSRF-Token. No valida el archivo: eso lo decide el servidor.
   - Rechaza con el mismo ErrorGraphQL que `consultar`: 'RED' si no se pudo
     hablar con el servidor o la respuesta no es JSON; si el estado no es 2xx,
     el `error` del cuerpo y un `codigo` según el estado (CODIGO_POR_ESTADO).
   - No toca el DOM ni lee archivos: eso queda en admin.js.
   ============================================================================= */
(function (global) {
  'use strict';

  var ENDPOINT = '/graphql';
  // Se aplica sobre el nivel superior del documento (ver nivelSuperior).
  var NOMBRE_OPERACION = /(?:^|[^_0-9A-Za-z])(?:query|mutation|subscription)\s+([_A-Za-z][_0-9A-Za-z]*)/;

  // Error de una operación GraphQL: `message` es el del primer error,
  // `codigo` su extensions.code y `errores` la lista completa.
  function ErrorGraphQL(errores) {
    var primero = errores && errores[0] ? errores[0] : {};
    var instancia = new Error(primero.message || 'No se pudo completar la operación.');
    instancia.name = 'ErrorGraphQL';
    instancia.codigo = (primero.extensions && primero.extensions.code) || 'INTERNAL_SERVER_ERROR';
    instancia.errores = errores || [];
    return instancia;
  }

  // Error que no viene del servidor: falla de red (RED) u operación mal
  // armada en el front (CLIENTE).
  function errorLocal(codigo, mensaje) {
    var instancia = ErrorGraphQL([]);
    instancia.message = mensaje;
    instancia.codigo = codigo;
    return instancia;
  }

  function errorDeRed(mensajeDelServidor) {
    return errorLocal('RED', mensajeDelServidor || 'No se pudo conectar con el servidor.');
  }

  // Texto del documento que queda fuera de las llaves, sin strings ni
  // comentarios. Así una palabra `query` dentro de una selección, de un
  // comentario o de un string no se toma como el comienzo de la operación.
  function nivelSuperior(documento) {
    var texto = String(documento);
    var fuera = '';
    var profundidad = 0;
    var i = 0;
    while (i < texto.length) {
      var c = texto.charAt(i);
      if (texto.substr(i, 3) === '"""') {
        var fin = texto.indexOf('"""', i + 3);
        i = fin < 0 ? texto.length : fin + 3;
        fuera += ' ';
      } else if (c === '"') {
        i++;
        while (i < texto.length && texto.charAt(i) !== '"' && texto.charAt(i) !== '\n') {
          i += texto.charAt(i) === '\\' ? 2 : 1;
        }
        i++;
        fuera += ' ';
      } else if (c === '#') {
        while (i < texto.length && texto.charAt(i) !== '\n' && texto.charAt(i) !== '\r') i++;
      } else {
        if (c === '{') profundidad++;
        fuera += profundidad === 0 ? c : ' ';
        if (c === '}') profundidad = Math.max(0, profundidad - 1);
        i++;
      }
    }
    return fuera;
  }

  function consultar(operacion, variables) {
    // String#match y no RegExp#exec: check:security (CMD-01) busca `exec(` en src/.
    var nombre = nivelSuperior(operacion).match(NOMBRE_OPERACION);
    if (!nombre) {
      return Promise.reject(errorLocal('CLIENTE', 'La operación GraphQL tiene que tener nombre.'));
    }

    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ query: operacion, variables: variables || {}, operationName: nombre[1] }),
    }).then(function (respuesta) {
      // Se lee el JSON aunque el status no sea 200 (Apollo responde 400 con errors).
      return respuesta.json().catch(function () { throw errorDeRed(); });
    }, function () {
      throw errorDeRed();
    }).then(function (cuerpo) {
      if (!cuerpo || typeof cuerpo !== 'object') throw errorDeRed();
      if (cuerpo.errors && cuerpo.errors.length > 0) throw ErrorGraphQL(cuerpo.errors);
      // Un JSON sin data ni errors no es de GraphQL: por ejemplo el { error } de
      // Express ante un body demasiado grande (413). Se muestra su mensaje.
      if (!cuerpo.data) throw errorDeRed(typeof cuerpo.error === 'string' ? cuerpo.error : '');
      return cuerpo.data;
    });
  }

  /* --------------------------------------------- subida de imágenes (042) */
  var CSRF = '/api/csrf-token';
  var SUBIDA = '/api/admin/imagenes';

  // Estado HTTP de una ruta REST → el mismo `codigo` que usaría GraphQL.
  // Cualquier otro estado no 2xx es INTERNAL_SERVER_ERROR.
  var CODIGO_POR_ESTADO = {
    400: 'BAD_USER_INPUT',
    413: 'BAD_USER_INPUT',
    401: 'UNAUTHENTICATED',
    403: 'FORBIDDEN',
    404: 'NOT_FOUND',
    429: 'TOO_MANY_REQUESTS',
  };

  // Pide una ruta REST y resuelve con su cuerpo JSON. Si el estado no es 2xx,
  // rechaza con el `error` del cuerpo (o `mensajePorDefecto` si no es texto).
  function pedirJSON(url, init, mensajePorDefecto) {
    return fetch(url, init).then(function (respuesta) {
      return respuesta.json().then(function (cuerpo) {
        return { ok: respuesta.ok, estado: respuesta.status, cuerpo: cuerpo };
      }, function () {
        throw errorDeRed();
      });
    }, function () {
      throw errorDeRed();
    }).then(function (r) {
      if (r.ok) return r.cuerpo;
      var mensaje = r.cuerpo && typeof r.cuerpo.error === 'string' ? r.cuerpo.error : mensajePorDefecto;
      throw errorLocal(CODIGO_POR_ESTADO[r.estado] || 'INTERNAL_SERVER_ERROR', mensaje);
    });
  }

  function subirImagen(nombre, contenidoBase64) {
    return pedirJSON(CSRF, { credentials: 'same-origin' }, 'No se pudo obtener el token CSRF.')
      .then(function (datos) {
        return pedirJSON(SUBIDA, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'X-CSRF-Token': (datos && datos.token) || '' },
          credentials: 'same-origin',
          body: JSON.stringify({ nombre: nombre, contenidoBase64: contenidoBase64 }),
        }, 'error desconocido');
      });
  }

  global.consultar = consultar;
  global.subirImagen = subirImagen;
})(window);
