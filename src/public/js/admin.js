/* =============================================================================
   Cafetería Origen — lógica del panel de administración
   ============================================================================= */
(function () {
  'use strict';

  var API = '/api';
  var usuario = null;

  // Operaciones GraphQL de la sesión: constantes con nombre; los valores del
  // usuario viajan sólo en `variables` (nunca concatenados en el texto).
  var OP_LOGIN =
    'mutation Login($usuario: String!, $contrasena: String!) {' +
    ' login(usuario: $usuario, contrasena: $contrasena) { id usuario rol } }';
  var OP_LOGOUT = 'mutation Logout { logout }';
  var OP_YO = 'query Yo { yo { id usuario rol } }';

  // Operaciones de administración (040). Todas exigen rol admin en el servidor.
  var OP_RESUMEN =
    'query ResumenVentas { resumenVentas { facturacion pedidos ticketPromedio' +
    ' masVendido { nombre unidades } unidadesPorTipo { tipo unidades } } }';
  var OP_USUARIOS = 'query Usuarios { usuarios { id usuario nombre rol } }';
  var OP_CAMBIAR_ROL =
    'mutation CambiarRol($usuarioId: ID!, $rol: Rol!) {' +
    ' cambiarRol(usuarioId: $usuarioId, rol: $rol) { id rol } }';
  var OP_REPORTE_ORIGEN =
    'query ReportePorOrigen($desde: String, $hasta: String) {' +
    ' reportePorOrigen(desde: $desde, hasta: $hasta) {' +
    ' origen unidades facturado productos { nombre unidades total } } }';
  var OP_PROBAR_CONEXION = 'mutation ProbarConexion($host: String!) { probarConexion(host: $host) }';

  // 043: sección de productos (contracts/panel-productos.md). Lista de la 010.
  var OP_PRODUCTOS =
    'query ProductosPanel {' +
    ' productos { id nombre tipo descripcion tamanio gramosCafe variedad { nombre } precio } }';
  // ABM de la 012 (specs/012-abm-productos/quickstart.md).
  var OP_CREAR_PRODUCTO =
    'mutation CrearProducto($datos: ProductoNuevo!) {' +
    ' crearProducto(datos: $datos) { id nombre tipo precio activo } }';
  var OP_ELIMINAR_PRODUCTO = 'mutation EliminarProducto($id: ID!) { eliminarProducto(id: $id) { id activo } }';
  var OP_ACTUALIZAR_PRODUCTO =
    'mutation ActualizarProducto($id: ID!, $cambios: CambiosProducto!) {' +
    ' actualizarProducto(id: $id, cambios: $cambios) { id nombre precio activo } }';

  // El enum TipoProducto se muestra con el nombre de siempre del panel.
  var TIPO_A_TEXTO = { EXPRESO: 'espresso', FILTRADO: 'filtrado', PASTELERIA: 'pasteleria' };
  var TEXTO_A_TIPO = { espresso: 'EXPRESO', filtrado: 'FILTRADO', pasteleria: 'PASTELERIA' };
  var productosCache = {};

  function $(sel) { return document.querySelector(sel); }
  function $$(sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); }

  function money(valor) {
    return Number(valor || 0).toLocaleString('es-AR', { style: 'currency', currency: 'ARS' });
  }

  // Crea un elemento HTML con su clase y su texto. Usa textContent,
  // así que el texto nunca se interpreta como HTML (no hay XSS).
  function crearEl(tag, clase, texto) {
    var nodo = document.createElement(tag);
    if (clase) nodo.className = clase;
    if (texto != null) nodo.textContent = String(texto);
    return nodo;
  }

  // Llena una <table> con encabezado y filas. Cada celda puede ser texto
  // (se inserta con textContent) o un nodo ya armado (un select, un botón).
  function llenarTabla(tabla, columnas, filas) {
    var trHead = crearEl('tr');
    columnas.forEach(function (col) {
      trHead.append(crearEl('th', col.clase, col.titulo));
    });
    var thead = crearEl('thead');
    thead.append(trHead);

    var tbody = crearEl('tbody');
    filas.forEach(function (celdas) {
      var tr = crearEl('tr');
      celdas.forEach(function (celda, i) {
        var td = crearEl('td', columnas[i].clase);
        if (celda instanceof Node) td.append(celda);
        else td.textContent = celda == null ? '' : String(celda);
        tr.append(td);
      });
      tbody.append(tr);
    });

    tabla.replaceChildren(thead, tbody);
  }

  // <select> con opciones fijas; marca como elegida la opción actual.
  function crearSelect(clase, atributo, id, opciones, actual) {
    var sel = crearEl('select', clase);
    sel.setAttribute(atributo, id);
    opciones.forEach(function (op) {
      var o = crearEl('option', null, op);
      o.value = op;
      if (op === actual) o.selected = true;
      sel.append(o);
    });
    return sel;
  }

  // Tarjetas de indicadores (KPI): etiqueta + valor, ambos como texto.
  function renderKpis(contenedor, kpis) {
    contenedor.replaceChildren(...kpis.map(function (k) {
      var div = crearEl('div', 'kpi');
      div.append(crearEl('div', 'kpi-label', k.label), crearEl('div', 'kpi-value', k.value));
      return div;
    }));
  }

  function api(url, opciones) {
    var config = Object.assign({}, opciones || {});
    var metodo = (config.method || 'GET').toUpperCase();
    var preparar = ['GET', 'HEAD', 'OPTIONS'].indexOf(metodo) === -1
      ? fetch(API + '/csrf-token').then(function (res) {
        if (!res.ok) throw new Error('No se pudo obtener el token CSRF.');
        return res.json();
      }).then(function (data) {
        config.headers = Object.assign({}, config.headers || {}, { 'X-CSRF-Token': data.token });
      })
      : Promise.resolve();
    return preparar.then(function () { return fetch(API + url, config); }).then(function (res) {
      return res.json().catch(function () { return {}; }).then(function (data) {
        return { ok: res.ok, status: res.status, data: data };
      });
    });
  }

  function postJSON(url, cuerpo) {
    return api(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo || {}),
    });
  }

  function patchJSON(url, cuerpo) {
    return api(url, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(cuerpo || {}),
    });
  }

  function feedback(el, mensaje, ok) {
    el.className = 'form-feedback ' + (ok ? 'is-ok' : 'is-error');
    el.textContent = mensaje;
  }

  /* ------------------------------------------------------------------ login */
  function iniciarSesion(evento) {
    evento.preventDefault();
    var caja = $('#login-feedback');
    caja.className = 'form-feedback';

    window.consultar(OP_LOGIN, {
      usuario: $('#login-usuario').value,
      contrasena: $('#login-password').value,
    }).then(function (datos) {
      usuario = datos.login;
      mostrarPanel();
    }, function (error) {
      feedback(caja, 'No pudimos iniciar sesión: ' + error.message, false);
    });
  }

  function cerrarSesion() {
    window.consultar(OP_LOGOUT).then(function () {
      usuario = null;
      $('#vista-login').hidden = false;
      $('#vista-panel').hidden = true;
      $('#admin-user').replaceChildren();
    }, function (error) {
      alert('No se pudo cerrar la sesión: ' + error.message);
    });
  }

  function mostrarPanel() {
    $('#vista-login').hidden = true;
    $('#vista-panel').hidden = false;
    $('#admin-user').replaceChildren(
      'Sesión de ',
      crearEl('strong', null, usuario.usuario),
      ' · rol: ',
      crearEl('strong', null, usuario.rol.toLowerCase())
    );
    $('#panel-bienvenida').textContent = 'Hola, ' + usuario.usuario;
    cargarTodo();
  }

  function cargarTodo() {
    cargarResumen();
    cargarPedidos();
    cargarProductos();
    cargarReportes();
    cargarUsuarios();
  }

  /* ---------------------------------------------------------------- resumen */
  function kpisConError(contenedor, error) {
    renderKpis(contenedor, [{ label: 'No se pudo cargar', value: error.message }]);
  }

  function cargarResumen() {
    window.consultar(OP_RESUMEN).then(function (datos) {
      var r = datos.resumenVentas;
      var kpis = [
        { label: 'Facturación total', value: money(r.facturacion) },
        { label: 'Pedidos registrados', value: r.pedidos },
        { label: 'Producto más vendido', value: r.masVendido ? r.masVendido.nombre : '—' },
        {
          label: 'Unidades por tipo',
          value: r.unidadesPorTipo
            .map(function (u) { return (TIPO_A_TEXTO[u.tipo] || u.tipo) + ': ' + u.unidades; })
            .join(' · ') || '—',
        },
      ];
      renderKpis($('#kpis'), kpis);
    }, function (error) {
      kpisConError($('#kpis'), error);
    });
  }

  /* --------------------------------------------------------------- pedidos */
  function tablaPedidos(tabla, filas, conAcciones) {
    if (!filas || filas.length === 0) {
      tabla.replaceChildren(crearEl('caption', 'empty', 'No hay pedidos.'));
      return;
    }

    var columnas = [
      { titulo: '#' }, { titulo: 'Mesa' }, { titulo: 'Cliente' }, { titulo: 'Estado' },
      { titulo: 'Total', clase: 'num' }, { titulo: 'Fecha' },
    ];
    if (conAcciones) columnas.push({ titulo: 'Acciones' });

    llenarTabla(tabla, columnas, filas.map(function (p) {
      var celdas = [
        p.id,
        p.mesa,
        p.cliente,
        crearEl('span', 'badge badge-' + p.estado, p.estado),
        money(p.total),
        new Date(p.creado_en).toLocaleString('es-AR'),
      ];
      if (conAcciones) {
        celdas.push(crearSelect('sel-estado', 'data-pedido', p.id,
          ['abierto', 'preparando', 'listo', 'entregado'], p.estado));
      }
      return celdas;
    }));
  }

  function cargarPedidos() {
    api('/pedidos').then(function (resp) {
      var pedidos = resp.data.pedidos || [];
      tablaPedidos($('#tabla-pedidos'), pedidos, true);
      tablaPedidos($('#tabla-ultimos'), pedidos.slice(0, 5), false);
    });
  }

  function cambiarEstado(evento) {
    var select = evento.target.closest('.sel-estado');
    if (!select) return;
    var id = select.getAttribute('data-pedido');
    patchJSON('/pedidos/' + id + '/estado', { estado: select.value }).then(function (resp) {
      if (!resp.ok) {
        alert('No se pudo cambiar el estado: ' + (resp.data.error || 'error'));
      }
      cargarPedidos();
    });
  }

  /* ------------------------------------------------------------- productos */
  function cargarProductos() {
    window.consultar(OP_PRODUCTOS).then(function (datos) {
      var productos = datos.productos || [];
      productosCache = {};

      var columnas = [
        { titulo: '#' }, { titulo: 'Nombre' }, { titulo: 'Tipo' }, { titulo: 'Origen' },
        { titulo: 'Precio', clase: 'num' }, { titulo: 'Acciones' },
      ];

      llenarTabla($('#tabla-productos'), columnas, productos.map(function (p) {
        productosCache[p.id] = p;
        var editar = crearEl('button', 'link', 'Editar');
        editar.dataset.editar = p.id;
        var borrar = crearEl('button', 'link-danger', 'Borrar');
        borrar.dataset.borrar = p.id;
        var acciones = crearEl('span', 'acciones');
        acciones.append(editar, ' ', borrar);
        return [
          p.id, p.nombre, TIPO_A_TEXTO[p.tipo] || p.tipo,
          p.variedad ? p.variedad.nombre : '—', money(p.precio), acciones,
        ];
      }));
    }, function (error) {
      feedback($('#producto-feedback'), 'No se pudo cargar el catálogo: ' + error.message, false);
    });
  }

  // Lo que hay escrito en el formulario de productos, sin convertir.
  function leerFormularioProducto() {
    return {
      nombre: $('#p-nombre').value,
      tipo: TEXTO_A_TIPO[$('#p-tipo').value] || $('#p-tipo').value,
      descripcion: $('#p-descripcion').value,
      origen: $('#p-variedad').value,
      tamanio: $('#p-tamano').value,
      gramos: $('#p-gramos').value,
      precioBase: $('#p-precio-base').value,
      precioPorGramo: $('#p-precio-gramo').value,
    };
  }

  // Datos de un alta (contracts/panel-productos.md): una pastelería no manda los campos
  // de café (research R3) y un dato vacío no se manda, salvo el precio base, que va en 0.
  function aDatos(f) {
    var datos = {
      nombre: f.nombre,
      tipo: f.tipo,
      descripcion: f.descripcion,
      precioBase: Number(f.precioBase || 0),
    };
    if (f.tipo !== 'PASTELERIA') {
      if (f.origen) datos.origen = f.origen;
      if (f.tamanio) datos.tamanio = f.tamanio;
      if (f.gramos) datos.gramosCafe = Number(f.gramos);
      if (f.precioPorGramo) datos.precioPorGramo = Number(f.precioPorGramo);
    }
    return datos;
  }

  // Cambios de una edición (contracts/panel-productos.md): un precio vacío no se manda y
  // se conserva (research R2); pasar a pastelería borra los campos de café (R3). Nunca
  // manda `activo`: editar no reactiva ni da de baja.
  function aCambios(f) {
    var cambios = { nombre: f.nombre, tipo: f.tipo, descripcion: f.descripcion };
    if (f.precioBase !== '') cambios.precioBase = Number(f.precioBase);
    if (f.tipo === 'PASTELERIA') {
      cambios.origen = null;
      cambios.tamanio = null;
      cambios.gramosCafe = null;
      cambios.precioPorGramo = 0;
    } else {
      if (f.origen) cambios.origen = f.origen;
      if (f.tamanio) cambios.tamanio = f.tamanio;
      if (f.gramos) cambios.gramosCafe = Number(f.gramos);
      if (f.precioPorGramo !== '') cambios.precioPorGramo = Number(f.precioPorGramo);
    }
    return cambios;
  }

  function guardarProducto(evento) {
    evento.preventDefault();
    var caja = $('#producto-feedback');
    var id = $('#producto-id').value;
    var formulario = leerFormularioProducto();

    var peticion = id
      ? window.consultar(OP_ACTUALIZAR_PRODUCTO, { id: id, cambios: aCambios(formulario) })
      : window.consultar(OP_CREAR_PRODUCTO, { datos: aDatos(formulario) });

    peticion.then(function () {
      feedback(caja, 'Producto guardado correctamente.', true);
      $('#form-producto').reset();
      $('#producto-id').value = '';
      cargarProductos();
    }, function (error) {
      feedback(caja, 'No se pudo guardar: ' + error.message, false);
    });
  }

  // "Editar": carga el producto de la lista en el formulario. Los precios quedan vacíos
  // porque el catálogo no expone cómo se compone el precio (research R2).
  function editarProducto(evento) {
    var btn = evento.target.closest('[data-editar]');
    if (!btn) return;
    var p = productosCache[btn.getAttribute('data-editar')];
    if (!p) return;

    $('#producto-id').value = p.id;
    $('#p-nombre').value = p.nombre;
    $('#p-tipo').value = TIPO_A_TEXTO[p.tipo] || p.tipo;
    $('#p-descripcion').value = p.descripcion || '';
    $('#p-variedad').value = p.variedad ? p.variedad.nombre : '';
    $('#p-tamano').value = p.tamanio || '';
    $('#p-gramos').value = p.gramosCafe == null ? '' : String(p.gramosCafe);
    $('#p-precio-base').value = '';
    $('#p-precio-gramo').value = '';
    feedback($('#producto-feedback'), 'Editando #' + p.id + ' · precio actual ' + money(p.precio), true);
  }

  // La tabla de productos escucha un solo click y lo reparte según el botón.
  function clickEnProductos(evento) {
    editarProducto(evento);
    borrarProducto(evento);
  }

  function borrarProducto(evento) {
    var btn = evento.target.closest('[data-borrar]');
    if (!btn) return;
    var id = btn.getAttribute('data-borrar');
    if (!confirm('¿Borrar el producto #' + id + '?')) return;

    window.consultar(OP_ELIMINAR_PRODUCTO, { id: id }).then(function () {
      cargarProductos();
    }, function (error) {
      feedback($('#producto-feedback'), 'No se pudo borrar: ' + error.message, false);
      cargarProductos();
    });
  }

  function limpiarFormularioProducto() {
    $('#form-producto').reset();
    $('#producto-id').value = '';
    // CA-12: sin producto en edición no queda el aviso "Editando #…".
    feedback($('#producto-feedback'), '', true);
  }

  /* ---------------------------------------------------------------- upload */
  function subirArchivo(evento) {
    evento.preventDefault();
    var caja = $('#upload-feedback');
    var input = $('#archivo-subida');
    if (!input.files || !input.files[0]) {
      feedback(caja, 'Elegí un archivo primero.', false);
      return;
    }

    var archivo = input.files[0];
    var lector = new FileReader();

    lector.onload = function () {
      var base64 = String(lector.result).split(',')[1] || '';
      // graphql.js pide el token CSRF y sube (specs/042-imagenes/contracts/cliente-subida.md).
      window.subirImagen(archivo.name, base64)
        .then(function (resultado) { feedback(caja, 'Archivo subido a ' + resultado.url, true); })
        .catch(function (err) { feedback(caja, 'No se pudo subir: ' + err.message, false); });
    };

    lector.readAsDataURL(archivo);
  }

  /* -------------------------------------------------------------- reportes */
  function cargarReportes() {
    window.consultar(OP_RESUMEN).then(function (datos) {
      var r = datos.resumenVentas;
      var mas = r.masVendido;
      var kpis = [
        { label: 'Facturación', value: money(r.facturacion) },
        { label: 'Pedidos', value: r.pedidos },
        { label: 'Ticket promedio', value: money(r.ticketPromedio) },
        { label: 'Más vendido', value: mas ? mas.nombre + ' (' + mas.unidades + ')' : '—' },
      ];
      renderKpis($('#kpis-reportes'), kpis);
    }, function (error) {
      kpisConError($('#kpis-reportes'), error);
    });
  }

  // Una fila por origen (total) y debajo su detalle por producto. Las fechas
  // viajan sólo en `variables`; un campo vacío se manda como null.
  function consultarVentas() {
    var caja = $('#reporte-feedback');
    var variables = {
      desde: $('#reporte-desde').value || null,
      hasta: $('#reporte-hasta').value || null,
    };

    window.consultar(OP_REPORTE_ORIGEN, variables).then(function (datos) {
      var columnas = [
        { titulo: 'Origen' }, { titulo: 'Producto' },
        { titulo: 'Unidades', clase: 'num' }, { titulo: 'Total', clase: 'num' },
      ];
      var filas = [];
      datos.reportePorOrigen.forEach(function (o) {
        filas.push([crearEl('strong', null, o.origen), 'Total del origen', o.unidades, money(o.facturado)]);
        o.productos.forEach(function (p) {
          filas.push(['', p.nombre, p.unidades, money(p.total)]);
        });
      });
      llenarTabla($('#tabla-ventas'), columnas, filas);
      feedback(caja, 'Consulta realizada.', true);
    }, function (error) {
      feedback(caja, error.message, false);
      $('#tabla-ventas').replaceChildren();
    });
  }

  /* -------------------------------------------------------------- usuarios */
  // El rol llega como enum (ADMIN, MOZO…) y se muestra en minúscula, como antes.
  // Todo se inserta con textContent (crearEl/llenarTabla): un nombre con
  // etiquetas HTML se ve como texto.
  function cargarUsuarios() {
    var columnas = [
      { titulo: '#' }, { titulo: 'Usuario' }, { titulo: 'Nombre' }, { titulo: 'Rol' }, { titulo: 'Acciones' },
    ];
    window.consultar(OP_USUARIOS).then(function (datos) {
      llenarTabla($('#tabla-usuarios'), columnas, datos.usuarios.map(function (u) {
        var rol = u.rol.toLowerCase();
        return [
          u.id,
          u.usuario,
          u.nombre,
          crearEl('span', 'badge' + (rol === 'admin' ? ' badge-admin' : ''), rol),
          crearSelect('sel-rol', 'data-usuario', u.id, ['cliente', 'mozo', 'barista', 'admin'], rol),
        ];
      }));
    }, function (error) {
      $('#tabla-usuarios').replaceChildren(crearEl('caption', 'empty', error.message));
    });
  }

  function cambiarRol(evento) {
    var select = evento.target.closest('.sel-rol');
    if (!select) return;
    var variables = {
      usuarioId: select.getAttribute('data-usuario'),
      rol: select.value.toUpperCase(),
    };

    window.consultar(OP_CAMBIAR_ROL, variables).then(function () {
      cargarUsuarios();
    }, function (error) {
      alert('No se pudo actualizar: ' + error.message);
      cargarUsuarios();
    });
  }

  function cambiarPassword(evento) {
    evento.preventDefault();
    var caja = $('#password-feedback');
    postJSON('/admin/cambiar-contrasena', {
      actual: $('#actual-password').value,
      nueva: $('#nueva-password').value,
    }).then(function (resp) {
      if (!resp.ok) {
        feedback(caja, 'No se pudo cambiar: ' + (resp.data.error || 'error desconocido'), false);
        return;
      }
      feedback(caja, 'Contraseña actualizada.', true);
      $('#actual-password').value = '';
      $('#nueva-password').value = '';
    });
  }

  /* ----------------------------------------------------------- herramientas */
  function probarConexion(evento) {
    evento.preventDefault();
    var salida = $('#salida-conexion');
    salida.textContent = 'Probando…';

    // Sólo sí o no: el servidor ya no devuelve la salida del comando (CA-29).
    window.consultar(OP_PROBAR_CONEXION, { host: $('#conexion-host').value }).then(function (datos) {
      salida.textContent = datos.probarConexion ? 'Hay conexión' : 'Sin conexión';
    }, function (error) {
      salida.textContent = 'Error: ' + error.message;
    });
  }

  function verDiagnostico() {
    var salida = $('#salida-diagnostico');
    salida.textContent = 'Cargando…';
    api('/_diagnostico').then(function (resp) {
      salida.textContent = JSON.stringify(resp.data, null, 2);
    });
  }

  /* ------------------------------------------------------------------ tabs */
  function activarTab(evento) {
    var tab = evento.target.closest('.tab');
    if (!tab) return;
    var vista = tab.getAttribute('data-vista');
    $$('.tab').forEach(function (t) { t.classList.remove('is-active'); });
    tab.classList.add('is-active');
    $$('.tab-panel').forEach(function (p) {
      p.classList.toggle('is-active', p.getAttribute('data-panel') === vista);
    });
  }

  /* ------------------------------------------------------------------ init */
  function init() {
    // El parámetro ?vista= de la URL lo controla cualquiera que arme el link:
    // sólo se acepta si está en la lista blanca de vistas y se muestra con
    // textContent. Cualquier otro valor se ignora.
    var VISTAS = ['resumen', 'pedidos', 'productos', 'reportes', 'usuarios', 'herramientas'];
    var objetivo = new URLSearchParams(window.location.search).get('vista');
    if (objetivo && VISTAS.indexOf(objetivo) !== -1) {
      $('#panel-bienvenida').textContent = 'Panel ' + objetivo;
    }

    $('#form-login').addEventListener('submit', iniciarSesion);
    $('#btn-logout').addEventListener('click', cerrarSesion);
    $('#btn-refrescar').addEventListener('click', cargarTodo);
    $('#tabs').addEventListener('click', activarTab);
    $('#tabla-pedidos').addEventListener('change', cambiarEstado);
    $('#tabla-productos').addEventListener('click', clickEnProductos);
    $('#form-producto').addEventListener('submit', guardarProducto);
    $('#btn-limpiar-producto').addEventListener('click', limpiarFormularioProducto);
    $('#form-upload').addEventListener('submit', subirArchivo);
    $('#form-password').addEventListener('submit', cambiarPassword);
    $('#btn-reporte-origen').addEventListener('click', consultarVentas);
    $('#tabla-usuarios').addEventListener('change', cambiarRol);
    $('#form-conexion').addEventListener('submit', probarConexion);
    $('#btn-diagnostico').addEventListener('click', verDiagnostico);

    // ¿Ya hay sesión?
    window.consultar(OP_YO).then(function (datos) {
      if (datos.yo) {
        usuario = datos.yo;
        mostrarPanel();
      }
    }, function () { /* sin servidor: se queda en el login */ });
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();