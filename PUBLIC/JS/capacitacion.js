// ####### PÁGINA DE UNA CAPACITACIÓN (reemplaza a paginas/capacitacion.php y php/avanzar.php) #######
// El docente entra aquí desde su tarjeta y continúa su aprendizaje.
import { exigirRol, activarSalir } from "./sesion.js";
import { obtenerCapacitacionDocente, avanzar } from "./datos.js";
import {
  esc, icono, imgCap, estadoReal, textoEstado, tiempoRestante, avisoDe, fechaBonita, fechaCorta,
  iniciales, zonaUsuario, pintarError, irA, PASO_AVANCE, ESPERA_AVANCE
} from "./comun.js";

try {
  var perfil = await exigirRol("docente"); // Solo entra un docente
  var params = new URLSearchParams(location.search);
  var idInscripcion = params.get("id") || "";

  // ####### SEGURIDAD: solo se muestra si la inscripción es de ESTE docente y la capacitación está activa #######
  var fila = idInscripcion ? await obtenerCapacitacionDocente(idInscripcion, perfil.uid).catch(function () { return null; }) : null;
  if (!fila) { location.replace("docente.html#capacitaciones"); await new Promise(function () {}); }

  // ####### DATOS DE LA CAPACITACIÓN (todo sale de Firebase y de la fecha de hoy) #######
  var avance = fila.avance;
  var estado = estadoReal(avance, fila.fechaLimite);
  var tiempo = tiempoRestante(avance, fila.fechaLimite);
  var cap = {
    id: fila.idInscripcion, nombre: fila.nombre, descripcion: fila.descripcion || "", horas: fila.horas, avance: avance,
    estado: estado, estado_txt: textoEstado(estado), idCap: fila.idCapacitacion, completada: avance >= 100,
    limite: fila.fechaLimite ? fechaBonita(fila.fechaLimite) : "Sin fecha",
    tiempo_txt: tiempo ? tiempo.texto : "", tiempo_clase: tiempo ? tiempo.clase : "normal",
    asignada: fila.fechaAsignacion ? fechaBonita(fila.fechaAsignacion) : "—",
    completada_el: (avance >= 100) ? (fila.fechaEmision ? fechaBonita(fila.fechaEmision) : "Completada") : "Aún no",
    codigo: fila.codigo, siguiente: Math.min(100, avance + PASO_AVANCE)
  };

  // ####### ETAPAS DE AVANCE (una por cada PASO_AVANCE %: 25 %, 50 %, 75 % y 100 %) #######
  var etapas = [], hayActual = false;
  var cantidad = Math.ceil(100 / PASO_AVANCE);
  for (var n = 1; n <= cantidad; n++) {
    var meta = Math.min(100, n * PASO_AVANCE), marca, texto, ico;
    if (avance >= meta) { marca = "hecha"; texto = "Lograda"; ico = "check"; }
    else if (!hayActual) { marca = "actual"; texto = "Es tu siguiente paso"; ico = "play"; hayActual = true; }
    else { marca = "pendiente"; texto = "Por hacer"; ico = "reloj"; }
    etapas.push({ n: n, meta: meta, marca: marca, texto: texto, icono: ico });
  }

  // ####### CAMBIO SC-01 · RF11 · AVISO DE FECHA LÍMITE (por vencer / vencida) #######
  var avisos = [];
  var av = avisoDe(avance, fila.fechaLimite);
  if (av) {
    var detalle = (av.clase === "vencida") ? "Tu plazo terminó el " : "Tu plazo termina el ";
    avisos.push({ clase: av.clase, icono: (av.clase === "vencida") ? "alerta" : "reloj", texto: av.texto + ": " + fila.nombre + ". " + detalle + fechaCorta(fila.fechaLimite) + "." });
  }
  var huboAvance = params.has("avanzo"), terminada = params.has("terminada"), espera = params.has("espera");

  var avisosFilas = avisos.map(function (a) { return '<p class="aviso-fila ' + a.clase + '">' + icono(a.icono) + '<span>' + esc(a.texto) + '</span></p>'; }).join("");

  var continuar;
  if (cap.completada) {
    continuar = '<span class="continuar-icono ok">' + icono('check') + '</span>' +
      '<h2>¡Capacitación completada!</h2>' +
      '<p>Terminaste todas las etapas. Puedes descargar tu constancia cuando quieras.</p>' +
      (cap.codigo ? '<a class="boton-grande" target="_blank" href="constancia.html?id=' + encodeURIComponent(cap.id) + '">' + icono('descargar') + 'Descargar constancia</a>' : '');
  } else {
    continuar = '<span class="continuar-icono">' + icono('play') + '</span>' +
      '<h2>Continúa donde te quedaste</h2>' +
      '<p>Llevas el ' + cap.avance + '%. Al continuar, tu avance subirá a ' + cap.siguiente + '%.</p>' +
      // Botón Continuar: manda el avance que ves en pantalla para que un doble clic no lo suba dos veces
      '<form class="form-avanzar" id="form-avanzar"><button class="boton-grande" type="submit">' + icono('play') + 'Continuar</button></form>';
  }

  document.title = cap.nombre + " - CERTUS";
  document.getElementById("app").innerHTML =
    // ####### MENÚ LATERAL AZUL #######
    '<nav class="menu">' +
      '<span class="logo">CERTUS</span>' +
      '<a href="docente.html#inicio">' + icono('inicio') + '<span>Inicio</span></a>' +
      '<a href="docente.html#capacitaciones" class="activo">' + icono('libro') + '<span>Mis capacitaciones</span></a>' +
      '<a class="salir" href="#" id="btn-salir">' + icono('salir') + '<span>Cerrar sesión</span></a>' +
      '<p class="lema">Aprende hoy,<br>crece mañana</p>' +
    '</nav>' +
    '<main class="principal">' +
      zonaUsuario(avisos, avisos.length, iniciales(perfil.nombre), perfil.nombre, "Docente") +
      '<section id="detalle" class="seccion">' +
        '<a class="volver" href="docente.html#capacitaciones">' + icono('atras') + 'Volver a mis capacitaciones</a>' +

        // Mensajes de lo que pasó al presionar "Continuar"
        (terminada ? '<p class="aviso">¡Felicitaciones, terminaste esta capacitación! Tu constancia ya está disponible en <a href="docente.html#constancias">Constancias</a>.</p>'
          : (huboAvance ? '<p class="aviso">¡Muy bien! Tu avance se actualizó.</p>' : '')) +
        (espera ? '<p class="aviso alerta">Espera unos ' + ESPERA_AVANCE + ' segundos antes de continuar otra vez con esta capacitación.</p>' : '') +

        // Encabezado de la capacitación
        '<div class="hero-cap ' + cap.estado + '">' + imgCap(cap.idCap, 'hero-img') +
          '<div class="hero-info">' +
            '<span class="pill ' + cap.estado + '">' + esc(cap.estado_txt) + '</span>' +
            '<h1>' + esc(cap.nombre) + '</h1>' +
            '<p class="cap-horas">' + icono('reloj') + '<span>' + cap.horas + ' horas de capacitación</span></p>' +
            '<p class="hero-desc">' + esc(cap.descripcion) + '</p>' +
          '</div>' +
        '</div>' +

        // Datos clave: avance y fechas (la fecha límite se conserva aunque ya esté completada)
        '<div class="datos-cap">' +
          '<div class="dato-caja">' + icono('objetivo') + '<span>Avance</span><strong>' + cap.avance + '%</strong>' +
            '<div class="barra"><div class="' + cap.estado + '" style="width:' + cap.avance + '%"></div></div></div>' +
          '<div class="dato-caja">' + icono('calendario') + '<span>Fecha límite</span><strong>' + esc(cap.limite) + '</strong>' +
            (!cap.completada ? '<small class="plazo ' + cap.tiempo_clase + '">' + esc(cap.tiempo_txt) + '</small>' : '') + '</div>' +
          '<div class="dato-caja">' + icono('libro') + '<span>Asignada el</span><strong>' + esc(cap.asignada) + '</strong></div>' +
          '<div class="dato-caja">' + icono('check') + '<span>Completada el</span><strong>' + esc(cap.completada_el) + '</strong></div>' +
        '</div>' +

        avisosFilas +

        '<div class="cols-cap">' +
          // Etapas de avance, en orden
          '<div class="tarjeta-blanca"><h2 class="titulo-seccion">' + icono('lista') + 'Etapas de avance</h2><ol class="etapas">' +
            etapas.map(function (et) {
              return '<li class="etapa ' + et.marca + '"><span class="etapa-icono">' + icono(et.icono) + '</span>' +
                '<div><strong>Etapa ' + et.n + ' · ' + et.meta + '%</strong><small>' + esc(et.texto) + '</small></div></li>';
            }).join("") +
          '</ol></div>' +
          // Botón para continuar
          '<div class="tarjeta-blanca continuar-caja">' + continuar + '</div>' +
        '</div>' +
      '</section>' +
    '</main>';

  activarSalir();

  // ####### BOTÓN "CONTINUAR": se desactiva al presionarlo para que un doble clic no lo envíe dos veces #######
  var formulario = document.getElementById("form-avanzar");
  if (formulario) {
    formulario.addEventListener("submit", async function (evento) {
      evento.preventDefault();
      if (formulario.getAttribute("data-enviado") === "1") { return; }
      formulario.setAttribute("data-enviado", "1");
      formulario.querySelector("button[type=submit]").disabled = true;
      try {
        var resultado = await avanzar(cap.id, cap.avance, perfil);
        var marcaUrl = resultado === "terminada" ? "terminada" : (resultado === "avanzo" ? "avanzo" : (resultado === "espera" ? "espera" : ""));
        irA("capacitacion.html?id=" + encodeURIComponent(cap.id) + (marcaUrl ? "&" + marcaUrl + "=1" : ""));
      } catch (error) { pintarError(error); }
    });
  }
  iniciarMenu();
} catch (error) { pintarError(error); }
