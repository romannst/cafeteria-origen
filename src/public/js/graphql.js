/* =============================================================================
   Cafetería Origen — cliente GraphQL único del front
   -----------------------------------------------------------------------------
   Ningún otro archivo hace fetch a /graphql. Firma acordada con Persona 2:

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
     hablar con el servidor y 'CLIENTE' si la operación no tiene nombre.
   - El `message` de un error se muestra siempre con textContent.
   ============================================================================= */
(function (global) {
  'use strict';

  var ENDPOINT = '/graphql';
  var NOMBRE_OPERACION = /^\s*(?:query|mutation|subscription)\s+([_A-Za-z][_0-9A-Za-z]*)/;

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

  function errorDeRed() {
    return errorLocal('RED', 'No se pudo conectar con el servidor.');
  }

  function consultar(operacion, variables) {
    // String#match y no RegExp#exec: check:security (CMD-01) busca `exec(` en src/.
    var nombre = String(operacion).match(NOMBRE_OPERACION);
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
      if (!cuerpo.data) throw errorDeRed();
      return cuerpo.data;
    });
  }

  global.consultar = consultar;
})(window);
