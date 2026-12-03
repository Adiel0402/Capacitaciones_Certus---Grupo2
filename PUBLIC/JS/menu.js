// ####### MENÚ: CAMBIAR DE SECCIÓN SIN RECARGAR LA PÁGINA #######
// Lo usan el panel del docente, el del gestor y la página de cada capacitación.
// (Es el mismo archivo del proyecto PHP. Solo cambió el final: ahora las páginas llaman a iniciarMenu()
//  cuando ya dibujaron sus datos desde Firebase.)

// Muestra solo la sección pedida (por ejemplo "inicio", "constancias", "asignar")
function mostrarSeccion(nombre) {
  // 1. Oculta todas las secciones
  var secciones = document.querySelectorAll(".seccion");
  for (var i = 0; i < secciones.length; i++) {
    secciones[i].classList.add("oculto");
  }

  // 2. Marca como "activo" el botón del menú que corresponde
  var enlaces = document.querySelectorAll(".menu a[data-seccion]");
  for (var j = 0; j < enlaces.length; j++) {
    enlaces[j].classList.remove("activo");
    if (enlaces[j].getAttribute("data-seccion") === nombre) {
      enlaces[j].classList.add("activo");
    }
  }

  // 3. Muestra la sección elegida
  document.getElementById(nombre).classList.remove("oculto");
}


// =====================================================================
// ####### CAMBIO REDISEÑO · FUNCIONES NUEVAS (no se tocó nada de lo anterior) #######
// =====================================================================

// ####### CAMPANA DE AVISOS: abre y cierra la lista #######
function alternarAvisos(evento) {
  evento.stopPropagation();
  var panel = document.getElementById("panel-avisos");
  if (panel) { panel.classList.toggle("abierto"); }
}
// Al hacer clic en cualquier otro lugar, la lista se cierra
document.addEventListener("click", function (evento) {
  var panel = document.getElementById("panel-avisos");
  if (panel && !panel.contains(evento.target)) { panel.classList.remove("abierto"); }
});

// ####### DOCENTE · "MIS CAPACITACIONES": filtrar por pendientes, en progreso o completadas #######
function filtrarCaps(grupo, boton) {
  var chips = document.querySelectorAll(".chips .chip");
  for (var i = 0; i < chips.length; i++) { chips[i].classList.remove("activo"); }
  boton.classList.add("activo");

  var tarjetas = document.querySelectorAll("#lista-caps .cap-card");
  var visibles = 0;
  for (var j = 0; j < tarjetas.length; j++) {
    var coincide = (grupo === "todas" || tarjetas[j].getAttribute("data-grupo") === grupo);
    tarjetas[j].style.display = coincide ? "" : "none";
    if (coincide) { visibles++; }
  }
  var vacio = document.getElementById("sin-caps");
  if (vacio) { vacio.hidden = (visibles > 0 || tarjetas.length === 0); }
}

// ####### GESTOR · SEGUIMIENTO DE DOCENTES: buscar y filtrar por estado #######
function filtrarSeguimiento() {
  var texto = document.getElementById("buscar").value.toLowerCase().trim();
  var estado = document.getElementById("filtro-estado").value;
  var filas = document.querySelectorAll(".fila-seg");
  var visibles = 0;
  for (var i = 0; i < filas.length; i++) {
    var e = filas[i].getAttribute("data-estado");
    var cumpleEstado = (estado === "todos") || (estado === e) || (estado === "alerta" && (e === "atrasada" || e === "por-vencer"));
    var cumpleTexto = filas[i].getAttribute("data-buscar").indexOf(texto) !== -1;
    var mostrar = cumpleEstado && cumpleTexto;
    filas[i].style.display = mostrar ? "" : "none";
    if (mostrar) { visibles++; }
  }
  var vacio = document.getElementById("sin-resultados");
  if (vacio) { vacio.hidden = (visibles > 0 || filas.length === 0); }
}

// "Ver todas" de las alertas: deja solo las atrasadas y por vencer en el seguimiento
function verAlertas() {
  document.getElementById("buscar").value = "";
  document.getElementById("filtro-estado").value = "alerta";
  filtrarSeguimiento();
  document.getElementById("seguimiento").scrollIntoView({ behavior: "smooth" });
}

// ####### GESTOR · VENTANA "VER DETALLE" #######
function abrirDetalle(fila) {
  var estado = fila.getAttribute("data-estado");
  document.getElementById("m-iniciales").textContent = fila.getAttribute("data-iniciales");
  document.getElementById("m-docente").textContent = fila.getAttribute("data-docente");
  document.getElementById("m-cap").textContent = fila.getAttribute("data-cap");
  document.getElementById("m-avance").textContent = fila.getAttribute("data-avance") + "%";
  var barra = document.getElementById("m-barra");
  barra.style.width = fila.getAttribute("data-avance") + "%";
  barra.className = estado;
  var etiqueta = document.getElementById("m-estado");
  etiqueta.textContent = fila.getAttribute("data-estado-txt");
  etiqueta.className = "pill " + estado;
  document.getElementById("m-horas").textContent = fila.getAttribute("data-horas") + " horas";
  document.getElementById("m-asignada").textContent = fila.getAttribute("data-asignada");
  document.getElementById("m-limite").textContent = fila.getAttribute("data-limite");
  document.getElementById("m-tiempo").textContent = fila.getAttribute("data-tiempo");
  document.getElementById("m-entrega").textContent = fila.getAttribute("data-entrega");
  document.getElementById("modal").classList.add("abierto");
}
function cerrarDetalle() {
  document.getElementById("modal").classList.remove("abierto");
}
document.addEventListener("keydown", function (evento) {
  if (evento.key === "Escape" && document.getElementById("modal")) { cerrarDetalle(); }
});


// ####### AL ABRIR LA PÁGINA #######
// Se muestra la sección indicada en la dirección (por ejemplo #asignar) o, si no existe, la primera.
// Las páginas llaman a esta función cuando ya dibujaron su contenido.
function iniciarMenu() {
  var hash = location.hash.replace("#", "");
  var primera = document.querySelector(".seccion").id;
  mostrarSeccion(document.getElementById(hash) ? hash : primera);
}
// Si el usuario cambia solo el # de la dirección (por ejemplo, desde otra página), se muestra esa sección
window.addEventListener("hashchange", function () {
  var hash = location.hash.replace("#", "");
  if (document.querySelector(".seccion") && document.getElementById(hash) && document.getElementById(hash).classList.contains("seccion")) { mostrarSeccion(hash); }
});
