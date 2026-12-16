/* =============================================================================
   Cafetería Origen — cliente GraphQL único del front
   -----------------------------------------------------------------------------
   Ningún otro archivo hace fetch a /graphql. Firma acordada con Persona 2:

     consultar(operacion, variables) -> Promise<data>

   - `operacion` es el texto de una operación CON NOMBRE, escrita como
     constante en cada pantalla. Los valores del usuario viajan siempre en
     `variables` y nunca se concatenan en el texto (esa es la inyección de
     GraphQL).
   - GraphQL responde HTTP 200 aunque falle: por eso se revisa `errors`. Si
     hay errores, la promesa se rechaza con un ErrorGraphQL; la pantalla
     decide qué mostrar y conserva su estado (por ejemplo el carrito).
   - El `message` de un error se muestra siempre con textContent.
   ============================================================================= */
(function (global) {
  'use strict';

  var ENDPOINT = '/graphql';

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

  function consultar(operacion, variables) {
    return fetch(ENDPOINT, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      credentials: 'same-origin',
      body: JSON.stringify({ query: operacion, variables: variables || {} }),
    }).then(function (respuesta) {
      return respuesta.json().then(
        function (cuerpo) { return cuerpo; },
        function () { return { errors: [{ message: 'La respuesta del servidor no es válida.' }] }; }
      );
    }).then(function (cuerpo) {
      if (cuerpo.errors && cuerpo.errors.length > 0) throw ErrorGraphQL(cuerpo.errors);
      return cuerpo.data;
    });
  }

  global.consultar = consultar;
})(window);
