/* global consultar */
(function () {
  'use strict';

  var Q_YO = 'query Yo { yo { id usuario nombre rol } }';
  var Q_COLA = 'query ColaBarra { pendientes: pedidos(estado: PENDIENTE, limite: 50) { id estado total creadoEn mesa { id numero } items { cantidad subtotal producto { id nombre } } } preparacion: pedidos(estado: EN_PREPARACION, limite: 50) { id estado total creadoEn mesa { id numero } items { cantidad subtotal producto { id nombre } } } }';
  var M_LOGIN = 'mutation Login($usuario: String!, $contrasena: String!) { login(usuario: $usuario, contrasena: $contrasena) { id usuario nombre rol } }';
  var M_LOGOUT = 'mutation Logout { logout }';
  var M_CAMBIAR = 'mutation CambiarEstadoPedido($id: ID!, $estado: EstadoPedido!) { cambiarEstadoPedido(id: $id, estado: $estado) { id estado } }';

  var usuario = null;
  var timer = null;

  function $(id) { return document.getElementById(id); }

  function mostrarFeedback(el, msg, tipo) {
    el.textContent = msg || '';
    el.className = 'form-feedback ' + (tipo || '');
  }

  function textoSeguro(valor) {
    return String(valor == null ? '' : valor);
  }

  function puedeOperar() {
    return usuario && (usuario.rol === 'ADMIN' || usuario.rol === 'BARISTA' || usuario.rol === 'MOZO');
  }

  function puedeCambiarEstado() {
    return usuario && (usuario.rol === 'ADMIN' || usuario.rol === 'BARISTA');
  }

  function mostrarVista() {
    $('vista-login').hidden = !!usuario;
    $('vista-barra').hidden = !usuario;
    $('barra-user').textContent = usuario ? (usuario.nombre + ' (' + usuario.rol + ')') : '';
  }

  function siguienteEstado(estado) {
    if (estado === 'PENDIENTE') return 'EN_PREPARACION';
    if (estado === 'EN_PREPARACION') return 'LISTO';
    if (estado === 'LISTO') return 'ENTREGADO';
    return null;
  }

  function etiquetaEstado(estado) {
    var mapa = {
      PENDIENTE: 'Pendiente',
      EN_PREPARACION: 'En preparación',
      LISTO: 'Listo',
      ENTREGADO: 'Entregado',
      CANCELADO: 'Cancelado'
    };
    return mapa[estado] || estado;
  }

  function renderPedido(pedido) {
    var card = document.createElement('div');
    card.className = 'pedido-card';

    var titulo = document.createElement('h3');
    titulo.textContent = 'Pedido #' + textoSeguro(pedido.id) + ' — ' + etiquetaEstado(pedido.estado);
    card.appendChild(titulo);

    var meta = document.createElement('p');
    meta.className = 'muted';
    var mesa = pedido.mesa ? ('Mesa ' + textoSeguro(pedido.mesa.numero)) : 'Para retirar';
    meta.textContent = mesa + ' · Total $' + textoSeguro(pedido.total);
    card.appendChild(meta);

    var ul = document.createElement('ul');
    (pedido.items || []).forEach(function (item) {
      var li = document.createElement('li');
      var nombre = item.producto && item.producto.nombre ? item.producto.nombre : 'Producto';
      li.textContent = textoSeguro(item.cantidad) + ' x ' + textoSeguro(nombre);
      ul.appendChild(li);
    });
    card.appendChild(ul);

    if (puedeCambiarEstado()) {
      var acciones = document.createElement('div');
      acciones.className = 'acciones';

      var sig = siguienteEstado(pedido.estado);
      if (sig) {
        var btn = document.createElement('button');
        btn.className = 'btn btn-primary';
        btn.textContent = 'Marcar como ' + etiquetaEstado(sig).toLowerCase();
        btn.addEventListener('click', function () { cambiarEstado(pedido.id, sig); });
        acciones.appendChild(btn);
      }

      if (pedido.estado === 'PENDIENTE') {
        var btnCancelar = document.createElement('button');
        btnCancelar.className = 'btn btn-ghost';
        btnCancelar.textContent = 'Cancelar';
        btnCancelar.addEventListener('click', function () { cambiarEstado(pedido.id, 'CANCELADO'); });
        acciones.appendChild(btnCancelar);
      }

      card.appendChild(acciones);
    }

    return card;
  }

  function renderLista(contenedor, pedidos) {
    while (contenedor.firstChild) {
      contenedor.removeChild(contenedor.firstChild);
    }
    if (!pedidos || pedidos.length === 0) {
      var vacio = document.createElement('p');
      vacio.className = 'muted';
      vacio.textContent = 'No hay pedidos.';
      contenedor.appendChild(vacio);
      return;
    }
    pedidos.forEach(function (p) { contenedor.appendChild(renderPedido(p)); });
  }

  function cargarCola() {
    if (!puedeOperar()) return;
    consultar(Q_COLA, {}).then(function (data) {
      renderLista($('lista-pendientes'), data.pendientes || []);
      renderLista($('lista-preparacion'), data.preparacion || []);
      mostrarFeedback($('barra-feedback'), 'Actualizado ' + new Date().toLocaleTimeString('es-AR') + '.', 'ok');
    }).catch(function (err) {
      mostrarFeedback($('barra-feedback'), err.message || 'No se pudo cargar la cola.', 'error');
    });
  }

  function cambiarEstado(id, estado) {
    mostrarFeedback($('barra-feedback'), 'Actualizando pedido...', '');
    consultar(M_CAMBIAR, { id: String(id), estado: estado }).then(function () {
      cargarCola();
    }).catch(function (err) {
      mostrarFeedback($('barra-feedback'), err.message || 'No se pudo cambiar el estado.', 'error');
    });
  }

  function iniciarRefresco() {
    detenerRefresco();
    timer = setInterval(cargarCola, 10000);
  }

  function detenerRefresco() {
    if (timer) clearInterval(timer);
    timer = null;
  }

  function iniciarSesion(ev) {
    ev.preventDefault();
    mostrarFeedback($('login-feedback'), 'Ingresando...', '');
    consultar(M_LOGIN, {
      usuario: $('login-usuario').value,
      contrasena: $('login-password').value
    }).then(function (data) {
      usuario = data.login;
      mostrarVista();
      if (!puedeOperar()) {
        mostrarFeedback($('barra-feedback'), 'Tu rol no tiene acceso a la cola.', 'error');
        return;
      }
      cargarCola();
      iniciarRefresco();
    }).catch(function (err) {
      mostrarFeedback($('login-feedback'), err.message || 'No se pudo iniciar sesión.', 'error');
    });
  }

  function cerrarSesion() {
    consultar(M_LOGOUT, {}).catch(function () {}).then(function () {
      usuario = null;
      detenerRefresco();
      mostrarVista();
      mostrarFeedback($('login-feedback'), '', '');
      mostrarFeedback($('barra-feedback'), '', '');
    });
  }

  function restaurarSesion() {
    consultar(Q_YO, {}).then(function (data) {
      usuario = data.yo;
      mostrarVista();
      if (puedeOperar()) {
        cargarCola();
        iniciarRefresco();
      } else if (usuario) {
        mostrarFeedback($('barra-feedback'), 'Tu rol no tiene acceso a la cola.', 'error');
      }
    }).catch(function () {
      usuario = null;
      mostrarVista();
    });
  }

  $('form-login').addEventListener('submit', iniciarSesion);
  $('btn-logout').addEventListener('click', cerrarSesion);
  $('btn-refrescar').addEventListener('click', cargarCola);
  restaurarSesion();
})();
