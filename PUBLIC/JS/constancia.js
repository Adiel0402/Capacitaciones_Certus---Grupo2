// ####### PÁGINA DE LA CONSTANCIA (reemplaza a php/constancia.php) #######
// Se descarga con "Guardar como PDF". Solo se muestra si la inscripción es del docente, ya tiene constancia y está al 100 %.
import { exigirRol } from "./sesion.js";
import { obtenerConstancia } from "./datos.js";
import { esc, fechaCorta, pintarError } from "./comun.js";

try {
  var perfil = await exigirRol("docente");
  var id = new URLSearchParams(location.search).get("id") || "";
  var datos = id ? await obtenerConstancia(id, perfil).catch(function () { return null; }) : null;

  if (!datos) {
    document.getElementById("estado").textContent = "Aún no puedes descargar esta constancia.";
  } else {
    document.title = "Constancia - " + datos.nombre;
    document.body.innerHTML =
      // ####### CONTENIDO DE LA CONSTANCIA #######
      '<span class="logo">CERTUS</span>' +
      '<h1>CONSTANCIA DE CAPACITACIÓN</h1>' +
      '<p>Se otorga a:</p>' +
      '<h2>' + esc(datos.nombres + " " + datos.apellidos) + '</h2>' +
      '<p>Por haber completado la capacitación:</p>' +
      '<h2>' + esc(datos.nombre) + '</h2>' +
      '<p>Duración: ' + datos.horas + ' horas</p>' +
      '<p>Fecha: ' + fechaCorta(datos.fechaEmision) + ' &nbsp;|&nbsp; Código: ' + esc(datos.codigo) + '</p>' +
      '<button onclick="window.print()">Guardar como PDF / Imprimir</button>';
  }
} catch (error) { pintarError(error); }
