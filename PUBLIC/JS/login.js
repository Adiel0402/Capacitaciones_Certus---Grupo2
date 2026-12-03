// ####### PÁGINA DE INICIO DE SESIÓN (reemplaza a index.php y php/iniciar_sesion.php) #######
import { auth, signInWithEmailAndPassword, signOut } from "./firebase.js";
import { esperarUsuario, cargarPerfil } from "./sesion.js";

var mensaje = document.getElementById("mensaje");
var formulario = document.getElementById("form-login");
var boton = document.getElementById("btn-ingresar");

// El gestor va a su panel y el docente al suyo
function irAlPanel(perfil) {
  location.replace(perfil.rol === "administrador" ? "admin.html" : "docente.html");
}

// Si ya inició sesión, lo llevamos directo a su panel
(async function () {
  try {
    var usuario = await esperarUsuario();
    if (!usuario) { return; }
    var perfil = await cargarPerfil(usuario.uid);
    if (perfil) { irAlPanel(perfil); } else { await signOut(auth); }
  } catch (error) { console.error(error); }
})();

formulario.addEventListener("submit", async function (evento) {
  evento.preventDefault();
  var correo = document.getElementById("correo").value.trim().toLowerCase();
  var clave = document.getElementById("clave").value;
  mensaje.textContent = "";

  // ####### PASO 1: solo se permite el correo institucional #######
  // (para cambiar el dominio, cámbialo aquí y en firestore.rules)
  if (!correo.endsWith("@certus.edu.pe")) {
    mensaje.textContent = "Debes usar tu correo institucional.";
    return;
  }

  boton.disabled = true;
  try {
    // ####### PASO 2 y 3: Firebase busca al usuario y compara la contraseña #######
    var credencial = await signInWithEmailAndPassword(auth, correo, clave);
    var perfil = await cargarPerfil(credencial.user.uid);
    if (!perfil) {
      await signOut(auth);
      mensaje.textContent = "Tu cuenta no tiene un perfil creado. Pide al gestor que revise tu registro.";
      boton.disabled = false;
      return;
    }
    irAlPanel(perfil);
  } catch (error) {
    var datosMalos = ["auth/invalid-credential", "auth/wrong-password", "auth/user-not-found", "auth/invalid-email"];
    if (datosMalos.indexOf(error.code) !== -1) { mensaje.textContent = "Correo o contraseña incorrectos."; }
    else if (error.code === "auth/too-many-requests") { mensaje.textContent = "Demasiados intentos. Espera unos minutos e inténtalo otra vez."; }
    else if (error.code === "auth/network-request-failed") { mensaje.textContent = "No hay conexión con Firebase. Revisa tu internet."; }
    else if (error.code === "auth/api-key-not-valid.-please-pass-a-valid-api-key." || error.code === "auth/invalid-api-key") { mensaje.textContent = "Falta configurar js/firebase-config.js con los datos de tu proyecto."; }
    else { mensaje.textContent = "No se pudo ingresar (" + (error.code || "error") + ")."; }
    boton.disabled = false;
  }
});
