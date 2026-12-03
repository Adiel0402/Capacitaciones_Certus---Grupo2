// ####### FUNCIONES QUE USAN TODAS LAS PÁGINAS (equivale a config/sesion.php) #######
// Aquí están los estados, las fechas, los avisos y los iconos. Es la misma lógica que tenía el PHP.

// ####### MOSTRAR TEXTO DE FORMA SEGURA (equivale a e() de PHP) #######
export function esc(texto) {
  return String(texto === null || texto === undefined ? "" : texto)
    .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;").replace(/'/g, "&#039;");
}

// ####### CAMBIO REDISEÑO · CUÁNTO SUBE CADA VEZ QUE EL DOCENTE PRESIONA "CONTINUAR" #######
export const PASO_AVANCE = 25;
// ####### CAMBIO REDISEÑO · ESPERA ENTRE AVANCES (segundos, de la MISMA capacitación) #######
export const ESPERA_AVANCE = 10;
// ####### CAMBIO SC-01 · RF11 · DÍAS ANTES PARA AVISAR "POR VENCER" #######
export const DIAS_AVISO = 7;

// ####### CAMBIO SC-01 · RF11 · "HOY" SIEMPRE ES LA FECHA DE LIMA (formato 2026-12-04) #######
export function hoy() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Lima", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
}
function aMs(fecha) {
  var p = fecha.split("-").map(Number);
  return Date.UTC(p[0], p[1] - 1, p[2]);
}
// Suma días a una fecha 2026-12-04 y devuelve otra fecha del mismo formato
export function sumarDias(fecha, dias) {
  return new Date(aMs(fecha) + dias * 86400000).toISOString().slice(0, 10);
}

// 2026-11-30 -> "30/11/2026"
export function fechaCorta(fecha) {
  var p = fecha.split("-");
  return p[2] + "/" + p[1] + "/" + p[0];
}
// 2026-12-04 -> "04 dic. 2026"
export function fechaBonita(fecha) {
  var meses = ["ene.", "feb.", "mar.", "abr.", "may.", "jun.", "jul.", "ago.", "sep.", "oct.", "nov.", "dic."];
  var p = fecha.split("-");
  return p[2] + " " + meses[parseInt(p[1], 10) - 1] + " " + p[0];
}

// Cuántos días faltan para la fecha límite (0 = hoy, negativo = ya venció). Los avisos NO se guardan: se calculan con la fecha de hoy.
export function diasHasta(fechaLimite) {
  return Math.round((aMs(fechaLimite) - aMs(hoy())) / 86400000);
}

// ####### IMAGEN DE CADA CAPACITACIÓN #######
// Busca imagenes/cap1.svg, cap2.svg, etc. Si no existe, usa imagenes/cap0.svg
export function imagenDe(id) {
  return "imagenes/cap" + id + ".svg";
}
export function imgCap(id, clase) {
  return '<img class="' + clase + '" src="' + imagenDe(id) + '" alt="" onerror="this.onerror=null;this.src=\'imagenes/cap0.svg\'">';
}

// ####### CAMBIO SC-01 · RF11 · TEXTO DEL AVISO DE CADA CAPACITACIÓN #######
// Devuelve { clase, texto } o null si no hay nada que avisar.
export function avisoDe(avance, fechaLimite) {
  if (avance >= 100 || !fechaLimite) { return null; }
  var dias = diasHasta(fechaLimite);
  if (dias < 0) {
    var pasados = -dias;
    return { clase: "vencida", texto: "Venció hace " + pasados + (pasados === 1 ? " día" : " días") };
  }
  if (dias === 0) { return { clase: "alerta", texto: "Vence hoy" }; }
  if (dias === 1) { return { clase: "alerta", texto: "Vence mañana" }; }
  if (dias <= DIAS_AVISO) { return { clase: "alerta", texto: "Vence en " + dias + " días" }; }
  return null;
}

// ####### CAMBIO REDISEÑO · ESTADO REAL DE UNA CAPACITACIÓN (se calcula con la fecha de hoy, NO se guarda) #######
// completada = 100 % | atrasada = no completa y la fecha límite ya pasó | por-vencer = faltan DIAS_AVISO días o menos
// proceso = 1 % a 99 % con tiempo | pendiente = 0 % con tiempo
export function estadoReal(avance, fechaLimite) {
  if (avance >= 100) { return "completada"; }
  if (fechaLimite) {
    var dias = diasHasta(fechaLimite);
    if (dias < 0) { return "atrasada"; }
    if (dias <= DIAS_AVISO) { return "por-vencer"; }
  }
  if (avance === 0) { return "pendiente"; }
  return "proceso";
}
export function textoEstado(estado) {
  var textos = { "completada": "Completada", "atrasada": "Atrasada", "por-vencer": "Por vencer", "proceso": "En proceso", "pendiente": "Pendiente" };
  return textos[estado] || "";
}
// Orden de urgencia (0 = lo más urgente)
export function prioridadEstado(estado) {
  var orden = { "atrasada": 0, "por-vencer": 1, "proceso": 2, "pendiente": 3, "completada": 4 };
  return estado in orden ? orden[estado] : 5;
}
// "Tiempo restante" de una capacitación. Devuelve { clase, texto } o null si ya está completada o no tiene fecha.
export function tiempoRestante(avance, fechaLimite) {
  if (avance >= 100 || !fechaLimite) { return null; }
  var dias = diasHasta(fechaLimite);
  if (dias < 0) {
    var pasados = -dias;
    return { clase: "vencida", texto: "Venció hace " + pasados + (pasados === 1 ? " día" : " días") };
  }
  if (dias === 0) { return { clase: "alerta", texto: "Vence hoy" }; }
  return { clase: (dias <= DIAS_AVISO ? "alerta" : "normal"), texto: dias + (dias === 1 ? " día" : " días") };
}

// "Jayden Chunga" -> "JC" (para el círculo del usuario)
export function iniciales(nombre) {
  return nombre.trim().split(/\s+/).slice(0, 2).map(function (p) { return p.charAt(0).toUpperCase(); }).join("");
}

// ####### CAMBIO REDISEÑO · ICONOS (dibujos SVG que usan los dos paneles) #######
var DIBUJOS = {
  'inicio': '<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>',
  'panel': '<rect x="3" y="3" width="7" height="7" rx="1.5"/><rect x="14" y="3" width="7" height="7" rx="1.5"/><rect x="3" y="14" width="7" height="7" rx="1.5"/><rect x="14" y="14" width="7" height="7" rx="1.5"/>',
  'libro': '<path d="M2 4h7a3 3 0 0 1 3 3v13a2 2 0 0 0-2-2H2z"/><path d="M22 4h-7a3 3 0 0 0-3 3v13a2 2 0 0 1 2-2h8z"/>',
  'perfil': '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
  'asignar': '<circle cx="9" cy="8" r="4"/><path d="M1.5 21a7.5 7.5 0 0 1 15 0"/><path d="M19 8v6M16 11h6"/>',
  'salir': '<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>',
  'campana': '<path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9"/><path d="M13.7 21a2 2 0 0 1-3.4 0"/>',
  'reloj': '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  'calendario': '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 10h18"/>',
  'objetivo': '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="5"/><circle cx="12" cy="12" r="1.5"/>',
  'play': '<path d="M7 4.5v15l13-7.5z" fill="currentColor"/>',
  'ojo': '<path d="M1.5 12S5.5 5 12 5s10.5 7 10.5 7-4 7-10.5 7S1.5 12 1.5 12z"/><circle cx="12" cy="12" r="3"/>',
  'buscar': '<circle cx="11" cy="11" r="7"/><path d="m21 21-4.3-4.3"/>',
  'check': '<circle cx="12" cy="12" r="9"/><path d="m8 12.5 2.8 2.8L16 9.5"/>',
  'alerta': '<path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
  'birrete': '<path d="M22 9 12 4 2 9l10 5z"/><path d="M6 11.2V16c0 1.7 2.7 3 6 3s6-1.3 6-3v-4.8"/><path d="M22 9v6"/>',
  'megafono': '<path d="M3 11v3a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1z"/><path d="M15 9a4 4 0 0 1 0 6M18 6.5a8 8 0 0 1 0 11"/>',
  'grafico': '<path d="M5 21V11M12 21V4M19 21v-7"/>',
  'estrella': '<path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/>',
  'flecha': '<path d="M5 12h14M13 6l6 6-6 6"/>',
  'atras': '<path d="M19 12H5M11 6l-6 6 6 6"/>',
  'info': '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
  'cerrar': '<path d="M6 6l12 12M18 6 6 18"/>',
  'lista': '<path d="M8 6h13M8 12h13M8 18h13M3 6h.01M3 12h.01M3 18h.01"/>',
  'descargar': '<path d="M12 3v12M7 11l5 5 5-5M4 21h16"/>'
};
// Uso: icono('reloj')   El color del icono es el color del texto donde se coloca.
export function icono(nombre) {
  var dibujo = DIBUJOS[nombre] || "";
  return '<svg class="icono" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + dibujo + '</svg>';
}

// ####### ZONA SUPERIOR DERECHA: CAMPANA DE AVISOS Y USUARIO (equivale a config/zona_usuario.php) #######
export function zonaUsuario(avisos, numAvisos, inic, nombre, rolEtiqueta) {
  var filas = avisos.length > 0
    ? avisos.map(function (a) { return '<p class="aviso-fila ' + a.clase + '">' + icono(a.icono) + '<span>' + esc(a.texto) + '</span></p>'; }).join("")
    : '<p class="sin-avisos">No hay avisos pendientes.</p>';
  return '<div class="zona-usuario">' +
    '<div class="campana-caja">' +
      '<button type="button" class="campana" onclick="alternarAvisos(event)" aria-label="Avisos">' + icono('campana') +
        (numAvisos > 0 ? '<span class="insignia">' + numAvisos + '</span>' : '') +
      '</button>' +
      '<div class="panel-avisos" id="panel-avisos"><h4>Avisos</h4>' + filas + '</div>' +
    '</div>' +
    '<span class="separador"></span>' +
    '<div class="usuario-chip">' +
      '<span class="avatar">' + esc(inic) + '</span>' +
      '<span class="usuario-datos"><strong>' + esc(nombre) + '</strong><small>' + esc(rolEtiqueta) + '</small></span>' +
    '</div>' +
  '</div>';
}

// ####### MENSAJE SI ALGO FALLA AL CONECTAR CON FIREBASE #######
export function pintarError(error) {
  console.error(error);
  var texto = "No se pudo conectar con Firebase. Revisa js/firebase-config.js, tu conexión a internet y que las reglas de Firestore estén publicadas.";
  if (error && error.code === "permission-denied") { texto = "Firebase negó el permiso. Revisa que las reglas de Firestore (firestore.rules) estén publicadas y que los datos de ejemplo estén cargados."; }
  document.body.innerHTML = '<div class="fondo-login"><div class="caja-login"><span class="logo">CERTUS</span><h1>Ups…</h1><p class="subtitulo">' + esc(texto) + '</p><p class="mensaje">' + esc(error && error.code ? error.code : "") + '</p><a class="boton" href="index.html" style="display:block;text-align:center;text-decoration:none">Volver al inicio</a></div></div>';
}

// Cambia de página (y recarga aunque la dirección sea la misma, para ver los datos nuevos)
export function irA(url) {
  var destino = new URL(url, location.href);
  if (destino.pathname === location.pathname && destino.search === location.search) {
    location.hash = destino.hash;
    location.reload();
  } else {
    location.assign(destino.href);
  }
}
