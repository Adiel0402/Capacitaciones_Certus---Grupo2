// ####### PANEL DEL DOCENTE (reemplaza a paginas/docente.php) #######
import { exigirRol, activarSalir } from "./sesion.js";
import { obtenerCapacitacionesDocente } from "./datos.js";
import {
  esc, icono, imgCap, estadoReal, textoEstado, prioridadEstado, tiempoRestante, avisoDe,
  fechaBonita, fechaCorta, iniciales, zonaUsuario, pintarError
} from "./comun.js";

try {
  var perfil = await exigirRol("docente"); // Solo entra un docente
  var lista = await obtenerCapacitacionesDocente(perfil.uid);

  // ####### CONTADORES, TARJETAS Y AVISOS (todo sale de Firebase y de la fecha de hoy) #######
  var completadas = 0, enProceso = 0, pendientes = 0, atrasadas = 0, sumaAvance = 0;
  var constancias = []; // Solo las capacitaciones terminadas, que ya tienen constancia
  var tarjetas = [];    // Datos listos para dibujar cada tarjeta
  var avisos = [];      // Textos de "por vencer" y "vencida" (las completadas no avisan)
  lista.forEach(function (fila) {
    var avance = fila.avance, grupo;
    sumaAvance += avance;
    if (avance >= 100) {
      completadas++; grupo = "completada";
      if (fila.codigo) {
        constancias.push({ id: fila.idInscripcion, nombre: fila.nombre, codigo: fila.codigo, idCap: fila.idCapacitacion, entrega: fila.fechaEmision ? fechaBonita(fila.fechaEmision) : "" });
      }
    } else if (avance === 0) { pendientes++; grupo = "pendiente"; }
    else { enProceso++; grupo = "proceso"; }

    var estado = estadoReal(avance, fila.fechaLimite);
    if (estado === "atrasada") { atrasadas++; }
    var tiempo = tiempoRestante(avance, fila.fechaLimite);

    // ####### CAMBIO SC-01 · RF11 · AVISOS DE FECHA LÍMITE (por vencer / vencida) #######
    var av = avisoDe(avance, fila.fechaLimite);
    if (av) {
      var detalle = (av.clase === "vencida") ? "Tu plazo terminó el " : "Tu plazo termina el ";
      avisos.push({ clase: av.clase, icono: (av.clase === "vencida") ? "alerta" : "reloj", texto: av.texto + ": " + fila.nombre + ". " + detalle + fechaCorta(fila.fechaLimite) + "." });
    }

    tarjetas.push({
      id: fila.idInscripcion, nombre: fila.nombre, horas: fila.horas, avance: avance, grupo: grupo, estado: estado,
      estado_txt: textoEstado(estado), idCap: fila.idCapacitacion,
      limite: fila.fechaLimite ? fechaBonita(fila.fechaLimite) : "Sin fecha",
      tiempo_txt: tiempo ? tiempo.texto : "Sin plazo", tiempo_clase: tiempo ? tiempo.clase : "normal",
      completada: avance >= 100, entrega: fila.fechaEmision ? fechaBonita(fila.fechaEmision) : "Completada",
      rank: prioridadEstado(estado), limite_orden: fila.fechaLimite ? fila.fechaLimite : "9999-12-31"
    });
  });

  // Orden del inicio: primero lo más urgente (atrasadas, por vencer...) y, si empatan, la fecha límite más cercana. Se muestran 4.
  var destacadas = tarjetas.slice().sort(function (a, b) {
    if (a.rank !== b.rank) { return a.rank - b.rank; }
    return a.limite_orden < b.limite_orden ? -1 : (a.limite_orden > b.limite_orden ? 1 : 0);
  }).slice(0, 4);

  // ####### DATOS DEL ENCABEZADO Y DEL BANNER DE PROGRESO #######
  var total = lista.length;
  var progreso = total > 0 ? Math.round(sumaAvance / total) : 0;   // promedio de avance de todas sus capacitaciones
  var textoProgreso = completadas + " de " + total + " completadas · " + enProceso + " en proceso · " + atrasadas + (atrasadas === 1 ? " atrasada" : " atrasadas");
  var primerNombre = perfil.nombre.split(" ")[0]; // Para el saludo "¡Hola, ...!"
  var inic = iniciales(perfil.nombre);
  var terminada = new URLSearchParams(location.search).has("terminada");

  // ####### DIBUJO DE CADA TARJETA (se usa en "Inicio" y en "Mis capacitaciones") #######
  function tarjetaHtml(t) {
    var pie;
    if (t.completada) {
      pie = '<div class="dato-pie normal">' + icono('check') + '<span>Completada el:<b>' + esc(t.entrega) + '</b></span></div>' +
            '<a class="boton-borde" href="capacitacion.html?id=' + encodeURIComponent(t.id) + '">' + icono('ojo') + 'Ver detalles</a>';
    } else {
      pie = '<div class="dato-pie ' + t.tiempo_clase + '">' + icono('reloj') + '<span>Tiempo restante:<b>' + esc(t.tiempo_txt) + '</b></span></div>' +
            '<a class="boton-grande" href="capacitacion.html?id=' + encodeURIComponent(t.id) + '">' + icono('play') + 'Continuar</a>';
    }
    return '<article class="cap-card ' + t.estado + '" data-grupo="' + t.grupo + '">' +
      '<div class="cap-main">' + imgCap(t.idCap, 'cap-img') +
        '<div class="cap-info">' +
          '<span class="pill ' + t.estado + '">' + esc(t.estado_txt) + '</span>' +
          '<h3>' + esc(t.nombre) + '</h3>' +
          '<p class="cap-horas">' + icono('reloj') + '<span>' + t.horas + ' horas de capacitación</span></p>' +
        '</div>' +
      '</div>' +
      '<div class="cap-prog">' +
        '<div class="barra"><div class="' + t.estado + '" style="width:' + t.avance + '%"></div></div>' +
        '<strong class="cap-pct">' + t.avance + '%</strong>' +
      '</div>' +
      '<div class="cap-pie">' +
        // ####### CAMBIO SC-01 · RF10 · FECHA LÍMITE (siempre visible, también en las completadas) #######
        '<div class="dato-pie">' + icono('calendario') + '<span>Fecha límite:<b>' + esc(t.limite) + '</b></span></div>' +
        pie +
      '</div>' +
    '</article>';
  }

  var vacio = '<p class="vacio">Todavía no tienes capacitaciones asignadas.</p>';

  var htmlRecordatorios = avisos.length > 0
    ? '<div class="recordatorios"><h2 class="titulo-seccion">' + icono('campana') + 'Recordatorios de fechas límite</h2>' +
      avisos.map(function (a) { return '<p class="aviso-fila ' + a.clase + '">' + icono(a.icono) + '<span>' + esc(a.texto) + '</span></p>'; }).join("") + '</div>'
    : '';

  var htmlConstancias = '';
  if (constancias.length > 0) {
    htmlConstancias = '<section id="constancias" class="seccion oculto">' +
      '<h1>Constancias</h1>' +
      '<p class="subtitulo">Descarga las constancias de las capacitaciones que completaste.</p>' +
      '<div class="grid-caps">' + constancias.map(function (c) {
        return '<article class="cap-card completada">' +
          '<div class="cap-main">' + imgCap(c.idCap, 'cap-img') +
            '<div class="cap-info"><span class="pill completada">Completada</span><h3>' + esc(c.nombre) + '</h3>' +
            '<p class="cap-horas">' + icono('check') + '<span>Código: ' + esc(c.codigo) + '</span></p></div>' +
          '</div>' +
          '<div class="cap-pie">' +
            (c.entrega !== "" ? '<div class="dato-pie">' + icono('calendario') + '<span>Emitida el:<b>' + esc(c.entrega) + '</b></span></div>' : '') +
            // Botón para descargar la constancia
            '<a class="boton-grande" target="_blank" href="constancia.html?id=' + encodeURIComponent(c.id) + '">' + icono('descargar') + 'Descargar constancia</a>' +
          '</div>' +
        '</article>';
      }).join("") + '</div></section>';
  }

  document.getElementById("app").innerHTML =
    // ####### MENÚ LATERAL AZUL #######
    '<nav class="menu">' +
      '<span class="logo">CERTUS</span>' +
      '<a href="#inicio" data-seccion="inicio" onclick="mostrarSeccion(\'inicio\')">' + icono('inicio') + '<span>Inicio</span></a>' +
      '<a href="#capacitaciones" data-seccion="capacitaciones" onclick="mostrarSeccion(\'capacitaciones\')">' + icono('libro') + '<span>Mis capacitaciones</span></a>' +
      // El apartado "Constancias" SOLO aparece cuando el docente ya terminó una capacitación
      (constancias.length > 0 ? '<a href="#constancias" data-seccion="constancias" onclick="mostrarSeccion(\'constancias\')">' + icono('birrete') + '<span>Constancias</span></a>' : '') +
      '<a class="salir" href="#" id="btn-salir">' + icono('salir') + '<span>Cerrar sesión</span></a>' +
      '<p class="lema">Aprende hoy,<br>crece mañana</p>' +
    '</nav>' +
    '<main class="principal">' +
      // ####### CAMPANA DE AVISOS Y USUARIO (arriba a la derecha) #######
      zonaUsuario(avisos, avisos.length, inic, perfil.nombre, "Docente") +

      // ####### SECCIÓN: INICIO #######
      '<section id="inicio" class="seccion">' +
        '<h1>¡Hola, ' + esc(primerNombre) + '! <span class="mano">👋</span></h1>' +
        '<p class="subtitulo">Aquí tienes tus capacitaciones asignadas.</p>' +

        // Banner azul: progreso general (promedio de todas sus capacitaciones)
        '<div class="banner-progreso">' +
          '<div class="bp-izq">' +
            '<span class="bp-icono">' + icono('objetivo') + '</span>' +
            '<div class="bp-centro">' +
              '<p class="bp-titulo">Tu progreso en capacitaciones</p>' +
              '<div class="bp-fila"><strong class="bp-pct">' + progreso + '%</strong><div class="bp-barra"><div style="width:' + progreso + '%"></div></div></div>' +
              '<p class="bp-detalle">' + esc(textoProgreso) + '</p>' +
            '</div>' +
          '</div>' +
          '<div class="bp-der">' +
            '<div><p class="bp-frase">¡Sigue avanzando!</p><p class="bp-sub">Tu esfuerzo hace la diferencia.</p></div>' +
            '<img src="imagenes/ilustracion-progreso.svg" alt="">' +
          '</div>' +
        '</div>' +

        // ####### CAMBIO SC-01 · RF11 · RECORDATORIOS (amarillo = por vencer, rojo = vencida) #######
        htmlRecordatorios +

        // Tarjetas de las capacitaciones más urgentes
        '<div class="titulo-fila"><h2 class="titulo-seccion">' + icono('libro') + 'Mis capacitaciones</h2>' +
          '<a class="ver-todas" href="#capacitaciones" onclick="mostrarSeccion(\'capacitaciones\')">Ver todas' + icono('flecha') + '</a></div>' +
        (tarjetas.length === 0 ? vacio : '<div class="grid-caps">' + destacadas.map(tarjetaHtml).join("") + '</div>') +

        // Recordatorio fijo
        '<div class="recuerda"><span class="recuerda-icono">' + icono('megafono') + '</span>' +
          '<div><strong>¡Recuerda!</strong><p>Completa tus capacitaciones dentro del plazo para mantener tu registro actualizado.</p></div>' +
          '<span class="recuerda-estrella">' + icono('estrella') + '</span></div>' +
      '</section>' +

      // ####### SECCIÓN: MIS CAPACITACIONES (pendientes, en progreso y completadas) #######
      '<section id="capacitaciones" class="seccion oculto">' +
        '<h1>Mis capacitaciones</h1>' +
        '<p class="subtitulo">Revisa tu avance y tus fechas límite, y continúa donde te quedaste.</p>' +
        // Aviso verde que sale SOLO cuando acabas de terminar una capacitación
        (terminada ? '<p class="aviso">¡Felicitaciones, terminaste una capacitación! Tu constancia ya está disponible en <a href="#constancias" onclick="mostrarSeccion(\'constancias\')">Constancias</a>.</p>' : '') +
        // Filtros por estado de avance
        '<div class="chips">' +
          '<button type="button" class="chip activo" onclick="filtrarCaps(\'todas\', this)">Todas <span>' + tarjetas.length + '</span></button>' +
          '<button type="button" class="chip" onclick="filtrarCaps(\'pendiente\', this)">Pendientes <span>' + pendientes + '</span></button>' +
          '<button type="button" class="chip" onclick="filtrarCaps(\'proceso\', this)">En progreso <span>' + enProceso + '</span></button>' +
          '<button type="button" class="chip" onclick="filtrarCaps(\'completada\', this)">Completadas <span>' + completadas + '</span></button>' +
        '</div>' +
        (tarjetas.length === 0 ? vacio : '') +
        '<div class="grid-caps" id="lista-caps">' + tarjetas.map(tarjetaHtml).join("") + '</div>' +
        '<p class="vacio" id="sin-caps" hidden>No hay capacitaciones en este grupo.</p>' +
      '</section>' +

      // ####### SECCIÓN: CONSTANCIAS (solo existe si ya terminó alguna capacitación) #######
      htmlConstancias +
    '</main>';

  activarSalir();
  iniciarMenu();
} catch (error) { pintarError(error); }
