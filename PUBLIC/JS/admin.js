// ####### PANEL DEL GESTOR (ADMINISTRADOR) (reemplaza a paginas/admin.php y a las acciones asignar, guardar_capacitacion y cambiar_estado) #######
import { exigirRol, activarSalir } from "./sesion.js";
import { obtenerDatosGestor, asignar, guardarCapacitacion, cambiarEstado } from "./datos.js";
import {
  esc, icono, imgCap, estadoReal, textoEstado, prioridadEstado, tiempoRestante, avisoDe,
  fechaBonita, fechaCorta, iniciales, zonaUsuario, pintarError, irA, hoy, DIAS_AVISO
} from "./comun.js";

try {
  var perfil = await exigirRol("administrador"); // Solo entra el gestor
  var params = new URLSearchParams(location.search);

  // $filtro = capacitación elegida en el filtro del detalle de Reportes (0 = todas)
  var filtro = Number(params.get("cap") || 0);
  var datos = await obtenerDatosGestor();
  var todas = datos.todas, docentes = datos.docentes, filas = datos.filas;
  var totalDocentes = docentes.length;

  // ####### CÁLCULOS: todo sale de Firebase y de la fecha de hoy (nada de datos de ejemplo) #######
  var conteo = { "completada": 0, "atrasada": 0, "por-vencer": 0, "proceso": 0, "pendiente": 0 }; // por estado real (Inicio)
  var tot = { completadas: 0, proceso: 0, pendientes: 0 };                                       // por avance (Reportes)
  var sumaAvance = 0;
  var seg = [];      // filas de "Seguimiento de docentes"
  var detalle = [];  // filas de "Detalle por docente" (Reportes, con el filtro de capacitación)
  var porCap = {};   // avance de cada capacitación activa
  todas.forEach(function (c) {
    if (c.activa) { porCap[c.id] = { nombre: c.nombre, completados: 0, proceso: 0, pendientes: 0, total: 0, suma: 0 }; }
  });
  filas.forEach(function (f) {
    var avance = f.avance;
    sumaAvance += avance;
    var estado = estadoReal(avance, f.fechaLimite);
    conteo[estado]++;

    var idc = f.idCapacitacion;
    porCap[idc].total++;
    porCap[idc].suma += avance;
    if (avance >= 100) { tot.completadas++; porCap[idc].completados++; }
    else if (avance === 0) { tot.pendientes++; porCap[idc].pendientes++; }
    else { tot.proceso++; porCap[idc].proceso++; }

    var tiempo = tiempoRestante(avance, f.fechaLimite);
    var nombre = f.nombres + " " + f.apellidos;
    seg.push({
      docente: nombre, iniciales: iniciales(nombre), capacitacion: f.capacitacion, horas: f.horas, avance: avance,
      estado: estado, estado_txt: textoEstado(estado),
      limite: f.fechaLimite ? fechaBonita(f.fechaLimite) : "Sin fecha",
      limite_clase: (estado === "atrasada") ? "vencida" : "",
      tiempo_txt: tiempo ? tiempo.texto : "—",
      asignada: f.fechaAsignacion ? fechaBonita(f.fechaAsignacion) : "—",
      entrega: (avance >= 100) ? (f.fechaEmision ? fechaBonita(f.fechaEmision) : "Completada") : "Aún no",
      rank: prioridadEstado(estado), limite_orden: f.fechaLimite ? f.fechaLimite : "9999-12-31",
      buscar: (nombre + " " + f.capacitacion).toLowerCase()
    });

    // Detalle por docente de Reportes (respeta el filtro por capacitación)
    if (filtro === 0 || String(filtro) === String(idc)) {
      // ####### CAMBIO SC-01 · RF10 y RF11 · FECHA LÍMITE Y AVISO EN EL REPORTE #######
      var av = avisoDe(avance, f.fechaLimite);
      detalle.push({
        docente: f.apellidos + ", " + f.nombres, capacitacion: f.capacitacion, avance: avance, estado: estado, estado_txt: textoEstado(estado),
        limite: f.fechaLimite ? fechaCorta(f.fechaLimite) : "Sin fecha", aviso: av ? av.texto : "", aviso_clase: av ? av.clase : ""
      });
    }
  });

  // En "Seguimiento" salen primero los atrasados, luego los por vencer, y así sucesivamente
  seg.sort(function (a, b) {
    if (a.rank !== b.rank) { return a.rank - b.rank; }
    if (a.limite_orden !== b.limite_orden) { return a.limite_orden < b.limite_orden ? -1 : 1; }
    return a.docente < b.docente ? -1 : (a.docente > b.docente ? 1 : 0);
  });

  // ####### DATOS DE LA PANTALLA DE INICIO #######
  var asignadas = filas.length;
  var avanceGeneral = asignadas > 0 ? Math.round(sumaAvance / asignadas) : 0;
  var requierenAtencion = conteo["atrasada"] + conteo["por-vencer"];

  // Alertas importantes: las 4 más urgentes (atrasadas primero)
  var alertas = [];
  seg.forEach(function (s) {
    if (alertas.length >= 4) { return; }
    if (s.estado === "atrasada") {
      alertas.push({ clase: "roja", icono: "alerta", titulo: s.docente, texto: s.capacitacion + ": atrasada desde el " + s.limite + "." });
    } else if (s.estado === "por-vencer") {
      alertas.push({ clase: "naranja", icono: "reloj", titulo: s.docente, texto: s.capacitacion + ": vence el " + s.limite + " (" + s.tiempo_txt + ")." });
    }
  });
  // Los mismos textos aparecen en la campana de arriba
  var avisos = alertas.map(function (a) {
    return { clase: (a.clase === "roja") ? "vencida" : "alerta", icono: a.icono, texto: a.titulo + " · " + a.texto };
  });
  var numAvisos = requierenAtencion;

  // Barras de avance promedio por capacitación (Inicio) y barras apiladas (Reportes)
  var barras = [], apiladas = [];
  Object.keys(porCap).forEach(function (k) {
    var p = porCap[k];
    barras.push({ nombre: p.nombre, pct: p.total > 0 ? Math.round(p.suma / p.total) : 0, texto: p.completados + " de " + p.total + " completadas" });
    var t = Math.max(p.total, 1);
    apiladas.push({
      nombre: p.nombre, completados: p.completados, proceso: p.proceso, pendientes: p.pendientes, total: p.total,
      w1: Math.round(p.completados * 100 / t), w2: Math.round(p.proceso * 100 / t), w3: Math.round(p.pendientes * 100 / t)
    });
  });

  // Porcentajes de los cuadros de Reportes
  var sumaTot = Math.max(tot.completadas + tot.proceso + tot.pendientes, 1);
  var pctComp = Math.round(tot.completadas * 100 / sumaTot);
  var pctProc = Math.round(tot.proceso * 100 / sumaTot);
  var pctPend = Math.round(tot.pendientes * 100 / sumaTot);

  // ####### SI SE PIDIÓ EDITAR UNA CAPACITACIÓN, SE CARGAN SUS DATOS EN EL FORMULARIO #######
  var editar = null;
  if (params.get("editar")) {
    editar = todas.filter(function (c) { return String(c.id) === params.get("editar"); })[0] || null;
  }
  var hayOk = params.has("ok");
  var hayError = params.has("error");

  // ####### PIEZAS DE HTML #######
  var htmlStat = function (clase, ico, numero, texto) {
    return '<div class="stat ' + clase + '"><span class="stat-icono">' + icono(ico) + '</span><div><strong>' + numero + '</strong><span>' + texto + '</span></div></div>';
  };

  var htmlAlertas = '';
  if (alertas.length === 0) {
    htmlAlertas += '<p class="alerta-item verde">' + icono('check') + '<span><strong>Todo al día</strong>No hay capacitaciones atrasadas ni por vencer.</span></p>';
  }
  alertas.forEach(function (a) {
    htmlAlertas += '<p class="alerta-item ' + a.clase + '">' + icono(a.icono) + '<span><strong>' + esc(a.titulo) + '</strong>' + esc(a.texto) + '</span></p>';
  });
  if (requierenAtencion > 0) {
    htmlAlertas += '<p class="alerta-item azul">' + icono('info') + '<span>' + requierenAtencion + ' ' + esc(requierenAtencion === 1 ? "capacitación requiere atención." : "capacitaciones requieren atención.") + '</span></p>';
  }

  var htmlFilasSeg = seg.map(function (s) {
    return '<tr class="fila-seg" data-estado="' + s.estado + '" data-buscar="' + esc(s.buscar) + '"' +
      ' data-docente="' + esc(s.docente) + '" data-iniciales="' + esc(s.iniciales) + '" data-cap="' + esc(s.capacitacion) + '"' +
      ' data-horas="' + s.horas + '" data-avance="' + s.avance + '" data-estado-txt="' + esc(s.estado_txt) + '"' +
      ' data-asignada="' + esc(s.asignada) + '" data-limite="' + esc(s.limite) + '" data-entrega="' + esc(s.entrega) + '" data-tiempo="' + esc(s.tiempo_txt) + '">' +
      '<td><div class="celda-docente"><span class="avatar peq">' + esc(s.iniciales) + '</span><span>' + esc(s.docente) + '</span></div></td>' +
      '<td>' + esc(s.capacitacion) + '</td>' +
      '<td><div class="celda-prog"><b>' + s.avance + '%</b><div class="barra"><div class="' + s.estado + '" style="width:' + s.avance + '%"></div></div></div></td>' +
      '<td><span class="celda-fecha ' + s.limite_clase + '">' + icono('calendario') + esc(s.limite) + '</span></td>' +
      '<td><span class="pill ' + s.estado + '">' + esc(s.estado_txt) + '</span></td>' +
      '<td><button type="button" class="boton-oscuro" onclick="abrirDetalle(this.closest(\'tr\'))">' + icono('ojo') + 'Ver detalle</button></td>' +
    '</tr>';
  }).join("");

  var htmlCapsGestion = todas.map(function (c) {
    return '<article class="gestion-card">' + imgCap(c.id, '').replace('class=""', '') +
      '<div class="gestion-cuerpo">' +
        '<span class="pill ' + (c.activa ? 'proceso' : 'pendiente') + '">' + esc(c.activa ? "Activa" : "Desactivada") + '</span>' +
        '<h3>' + esc(c.nombre) + '</h3>' +
        '<p class="cap-horas">' + icono('reloj') + '<span>' + c.horas + ' horas</span></p>' +
        '<div class="acciones">' +
          '<a class="boton-borde" href="admin.html?editar=' + c.id + '#capacitaciones">Editar</a>' +
          '<form data-cambiar="' + c.id + '"><button class="boton-borde" type="submit">' + esc(c.activa ? "Desactivar" : "Activar") + '</button></form>' +
        '</div>' +
      '</div>' +
    '</article>';
  }).join("");

  var htmlOpcionesDoc = docentes.map(function (d) { return '<option value="' + esc(d.uid) + '">' + esc(d.apellidos + ", " + d.nombres) + '</option>'; }).join("");
  var htmlOpcionesCap = todas.filter(function (c) { return c.activa; }).map(function (c) { return '<option value="' + c.id + '">' + esc(c.nombre) + '</option>'; }).join("");
  var htmlOpcionesFiltro = todas.filter(function (c) { return c.activa; }).map(function (c) {
    return '<option value="' + c.id + '"' + (String(filtro) === String(c.id) ? ' selected' : '') + '>' + esc(c.nombre) + '</option>';
  }).join("");

  document.getElementById("app").innerHTML =
    // ####### MENÚ LATERAL AZUL #######
    '<nav class="menu">' +
      '<span class="logo">CERTUS</span>' +
      '<a href="#inicio" data-seccion="inicio" onclick="mostrarSeccion(\'inicio\')">' + icono('panel') + '<span>Inicio</span></a>' +
      '<a href="#capacitaciones" data-seccion="capacitaciones" onclick="mostrarSeccion(\'capacitaciones\')">' + icono('libro') + '<span>Capacitaciones</span></a>' +
      '<a href="#asignar" data-seccion="asignar" onclick="mostrarSeccion(\'asignar\')">' + icono('asignar') + '<span>Asignar</span></a>' +
      '<a href="#reportes" data-seccion="reportes" onclick="mostrarSeccion(\'reportes\')">' + icono('grafico') + '<span>Reportes</span></a>' +
      '<a class="salir" href="#" id="btn-salir">' + icono('salir') + '<span>Cerrar sesión</span></a>' +
      '<p class="lema">Impulsando el aprendizaje en CERTUS</p>' +
    '</nav>' +
    '<main class="principal">' +
      // ####### CAMPANA DE ALERTAS Y USUARIO (arriba a la derecha) #######
      zonaUsuario(avisos, numAvisos, iniciales(perfil.nombre), perfil.nombre, "Administrador") +

      // ####### SECCIÓN: INICIO (resumen, gráficos, alertas y seguimiento de docentes) #######
      '<section id="inicio" class="seccion">' +
        '<h1>¡Hola, Gestor! <span class="mano">👋</span></h1>' +
        '<p class="subtitulo">Aquí tienes un resumen del estado de las capacitaciones.</p>' +

        // Cuadros de resumen
        '<div class="stats">' +
          '<div class="stat azul"><span class="stat-icono">' + icono('birrete') + '</span><div><strong>' + asignadas + '</strong><span>Asignadas</span></div></div>' +
          '<div class="stat verde"><span class="stat-icono">' + icono('check') + '</span><div><strong>' + conteo["completada"] + '</strong><span>Completadas</span></div></div>' +
          '<div class="stat naranja"><span class="stat-icono">' + icono('alerta') + '</span><div><strong>' + conteo["atrasada"] + '</strong><span>Atrasadas</span></div></div>' +
          '<div class="stat morado"><span class="stat-icono">' + icono('reloj') + '</span><div><strong>' + conteo["por-vencer"] + '</strong><span>Por vencer</span></div></div>' +
        '</div>' +

        '<div class="dash">' +
          // Estado general: avance general, cantidad por estado y avance de cada capacitación
          '<div class="tarjeta-blanca">' +
            '<h2 class="titulo-seccion">' + icono('grafico') + 'Estado general</h2>' +
            '<div class="eg-cuerpo">' +
              '<div class="eg-izq">' +
                '<div class="donut" style="background:conic-gradient(#2563eb 0 ' + avanceGeneral + '%, #dbe7ff 0)">' +
                  '<div class="donut-centro"><strong>' + avanceGeneral + '%</strong><span>Avance general</span></div>' +
                '</div>' +
                '<ul class="leyenda">' +
                  '<li><i class="punto verde"></i>Completadas<b>' + conteo["completada"] + '</b></li>' +
                  '<li><i class="punto azul"></i>En proceso<b>' + conteo["proceso"] + '</b></li>' +
                  '<li><i class="punto naranja"></i>Por vencer<b>' + conteo["por-vencer"] + '</b></li>' +
                  '<li><i class="punto rojo"></i>Atrasadas<b>' + conteo["atrasada"] + '</b></li>' +
                  '<li><i class="punto gris"></i>Pendientes<b>' + conteo["pendiente"] + '</b></li>' +
                '</ul>' +
              '</div>' +
              '<div class="eg-der">' +
                '<h3>Avance promedio por capacitación</h3>' +
                '<div class="barras-grid">' + barras.map(function (b) {
                  return '<div class="barra-cap"><div class="barra-cap-texto"><span>' + esc(b.nombre) + '</span><b>' + b.pct + '%</b></div>' +
                    '<div class="barra"><div class="proceso" style="width:' + b.pct + '%"></div></div><small>' + esc(b.texto) + '</small></div>';
                }).join("") + '</div>' +
              '</div>' +
            '</div>' +
          '</div>' +

          // Alertas importantes (con las fechas límite reales)
          '<div class="tarjeta-blanca">' +
            '<div class="titulo-fila"><h2 class="titulo-seccion">' + icono('campana') + 'Alertas importantes</h2>' +
              '<a class="ver-todas" href="#seguimiento" onclick="verAlertas()">Ver todas' + icono('flecha') + '</a></div>' +
            htmlAlertas +
          '</div>' +
        '</div>' +

        // Seguimiento de docentes
        '<div class="tarjeta-blanca" id="seguimiento">' +
          '<div class="titulo-fila">' +
            '<h2 class="titulo-seccion">' + icono('libro') + 'Seguimiento de docentes</h2>' +
            '<div class="herramientas">' +
              '<label class="buscador">' + icono('buscar') + '<input type="search" id="buscar" placeholder="Buscar docente o capacitación..." oninput="filtrarSeguimiento()"></label>' +
              '<select id="filtro-estado" onchange="filtrarSeguimiento()">' +
                '<option value="todos">Todos los estados</option>' +
                '<option value="alerta">Con alerta (atrasadas y por vencer)</option>' +
                '<option value="atrasada">Atrasadas</option>' +
                '<option value="por-vencer">Por vencer</option>' +
                '<option value="proceso">En proceso</option>' +
                '<option value="pendiente">Pendientes</option>' +
                '<option value="completada">Completadas</option>' +
              '</select>' +
            '</div>' +
          '</div>' +
          '<div class="tabla-scroll">' +
            '<table class="tabla-seg">' +
              '<tr><th>Docente</th><th>Capacitación</th><th>Progreso</th><th>Fecha límite</th><th>Estado</th><th>Acciones</th></tr>' +
              htmlFilasSeg +
            '</table>' +
            (seg.length === 0 ? '<p class="vacio">Todavía no hay capacitaciones asignadas.</p>' : '') +
            '<p class="vacio" id="sin-resultados" hidden>No hay resultados con ese filtro.</p>' +
          '</div>' +
        '</div>' +
      '</section>' +

      // ####### SECCIÓN: GESTIÓN DE CAPACITACIONES (crear, editar, activar/desactivar) #######
      '<section id="capacitaciones" class="seccion oculto">' +
        '<h1>Gestión de capacitaciones</h1>' +
        '<p class="subtitulo">Crea, edita, activa o desactiva las capacitaciones.</p>' +

        // Formulario para crear o editar una capacitación
        '<form class="formulario" id="form-capacitacion">' +
          '<h3>' + esc(editar ? "Editar capacitación" : "Nueva capacitación") + '</h3>' +
          '<input type="hidden" id="f-id" value="' + (editar ? esc(editar.id) : "") + '">' +
          '<label>Nombre</label>' +
          '<input type="text" id="f-nombre" required maxlength="150" value="' + (editar ? esc(editar.nombre) : "") + '">' +
          '<label>Descripción</label>' +
          '<textarea id="f-descripcion" rows="3">' + (editar ? esc(editar.descripcion || "") : "") + '</textarea>' +
          '<label>Horas</label>' +
          '<input type="number" id="f-horas" min="1" required value="' + (editar ? editar.horas : "") + '">' +
          '<button class="boton" type="submit">' + esc(editar ? "Guardar cambios" : "Crear capacitación") + '</button>' +
        '</form>' +

        // Todas las capacitaciones, con sus botones Editar / Desactivar
        '<div class="grid-gestion">' + htmlCapsGestion + '</div>' +
      '</section>' +

      // ####### SECCIÓN: ASIGNAR CAPACITACIONES A UN DOCENTE (empiezan en 0 %) #######
      '<section id="asignar" class="seccion oculto">' +
        '<h1>Asignar capacitaciones</h1>' +
        '<p class="subtitulo">Elige un docente, la capacitación que debe llevar y su fecha límite.</p>' +
        (hayOk ? '<p class="aviso">La capacitación se asignó correctamente.</p>' : '') +
        // ####### CAMBIO SC-01 · RF10 · MENSAJE SI LA FECHA LÍMITE NO ES VÁLIDA #######
        (hayError ? '<p class="aviso vencida">Elige una fecha límite válida (de hoy en adelante).</p>' : '') +
        '<form class="formulario" id="form-asignar">' +
          '<label>Docente</label>' +
          '<select id="a-docente" required>' + htmlOpcionesDoc + '</select>' +
          '<label>Capacitación</label>' +
          '<select id="a-cap" required>' + htmlOpcionesCap + '</select>' +
          // ####### CAMBIO SC-01 · RF10 · CAMPO: FECHA LÍMITE (la pone el gestor) #######
          '<label>Fecha límite</label>' +
          '<input type="date" id="a-fecha" required min="' + hoy() + '">' +
          '<button class="boton" type="submit">Asignar</button>' +
        '</form>' +
      '</section>' +

      // ####### SECCIÓN: REPORTES (con el botón para guardar en PDF) #######
      '<section id="reportes" class="seccion oculto">' +
        '<h1>Reportes de capacitaciones</h1>' +
        '<p class="subtitulo">Consulta el avance de los docentes en cada capacitación.</p>' +

        // Cuadros con números (docentes, completadas, en proceso, pendientes)
        '<div class="stats">' +
          htmlStat('azul', 'perfil', totalDocentes, 'Total de docentes') +
          htmlStat('verde', 'check', tot.completadas, 'Completadas (' + pctComp + '%)') +
          htmlStat('morado', 'reloj', tot.proceso, 'En proceso (' + pctProc + '%)') +
          htmlStat('naranja', 'lista', tot.pendientes, 'Pendientes (' + pctPend + '%)') +
        '</div>' +

        // Avance por capacitación (completados / en proceso / pendientes)
        '<div class="tarjeta-blanca">' +
          '<h2 class="titulo-seccion">' + icono('grafico') + 'Avance por capacitación</h2>' +
          '<div class="leyenda-fila"><span><i class="punto verde"></i>Completados</span><span><i class="punto azul"></i>En proceso</span><span><i class="punto gris"></i>Pendientes</span></div>' +
          apiladas.map(function (p) {
            return '<div class="apilada-fila"><div class="apilada-texto"><span>' + esc(p.nombre) + '</span><small>' + p.completados + ' · ' + p.proceso + ' · ' + p.pendientes + ' (total ' + p.total + ')</small></div>' +
              '<div class="apilada"><div class="seg verde" style="width:' + p.w1 + '%"></div><div class="seg azul" style="width:' + p.w2 + '%"></div><div class="seg gris" style="width:' + p.w3 + '%"></div></div></div>';
          }).join("") +
        '</div>' +

        // Detalle por docente, con filtro por capacitación
        '<div class="tarjeta-blanca">' +
          '<div class="titulo-fila">' +
            '<h2 class="titulo-seccion">' + icono('libro') + 'Detalle por docente</h2>' +
            '<div class="filtros"><select id="filtro-cap"><option value="0">Todas las capacitaciones</option>' + htmlOpcionesFiltro + '</select></div>' +
          '</div>' +
          '<div class="tabla-scroll"><table class="tabla-seg">' +
            '<tr><th>Docente</th><th>Capacitación</th><th>Avance</th><th>Estado</th><th>Fecha límite</th></tr>' +
            detalle.map(function (f) {
              return '<tr><td>' + esc(f.docente) + '</td><td>' + esc(f.capacitacion) + '</td><td>' + f.avance + '%</td>' +
                '<td><span class="pill ' + f.estado + '">' + esc(f.estado_txt) + '</span></td>' +
                '<td>' + esc(f.limite) + (f.aviso !== "" ? ' <span class="plazo ' + f.aviso_clase + '">· ' + esc(f.aviso) + '</span>' : '') + '</td></tr>';
            }).join("") +
          '</table></div>' +
        '</div>' +
        // Botón para guardar el reporte en PDF (usa la impresión del navegador)
        '<button class="boton-grande no-imprimir" style="margin-top:18px" onclick="window.print()">' + icono('descargar') + 'Generar reporte en PDF</button>' +
      '</section>' +
    '</main>';

  activarSalir();

  // ####### FORMULARIO: CREAR O EDITAR UNA CAPACITACIÓN #######
  document.getElementById("form-capacitacion").addEventListener("submit", async function (e) {
    e.preventDefault();
    var boton = e.target.querySelector("button[type=submit]");
    boton.disabled = true;
    try {
      await guardarCapacitacion(
        document.getElementById("f-id").value,
        document.getElementById("f-nombre").value.trim(),
        document.getElementById("f-descripcion").value.trim(),
        parseInt(document.getElementById("f-horas").value, 10),
        todas
      );
      irA("admin.html#capacitaciones");
    } catch (error) { boton.disabled = false; pintarError(error); }
  });

  // ####### BOTONES ACTIVAR / DESACTIVAR #######
  document.querySelectorAll("form[data-cambiar]").forEach(function (f) {
    f.addEventListener("submit", async function (e) {
      e.preventDefault();
      f.querySelector("button").disabled = true;
      try { await cambiarEstado(f.getAttribute("data-cambiar")); irA("admin.html#capacitaciones"); }
      catch (error) { pintarError(error); }
    });
  });

  // ####### FORMULARIO: ASIGNAR (con fecha límite) #######
  document.getElementById("form-asignar").addEventListener("submit", async function (e) {
    e.preventDefault();
    var boton = e.target.querySelector("button[type=submit]");
    boton.disabled = true;
    try {
      var resultado = await asignar(
        document.getElementById("a-docente").value,
        document.getElementById("a-cap").value,
        document.getElementById("a-fecha").value
      );
      irA(resultado === "ok" ? "admin.html?ok=1#asignar" : "admin.html?error=fecha#asignar");
    } catch (error) { boton.disabled = false; pintarError(error); }
  });

  // ####### FILTRO DEL DETALLE DE REPORTES #######
  document.getElementById("filtro-cap").addEventListener("change", function () {
    irA("admin.html?cap=" + this.value + "#reportes");
  });

  iniciarMenu();
} catch (error) { pintarError(error); }
