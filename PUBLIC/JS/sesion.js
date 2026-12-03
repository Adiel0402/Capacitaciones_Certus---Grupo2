// ####### SESIÓN Y CONTROL DE ACCESO POR ROL (reemplaza a session_start, exigirRol y cerrar_sesion.php) #######
import { auth, db, onAuthStateChanged, signOut, doc, getDoc } from "./firebase.js";

// Espera a que Firebase diga si hay alguien con la sesión iniciada
export function esperarUsuario() {
  return new Promise(function (resolver) {
    var cancelar = onAuthStateChanged(auth, function (usuario) { cancelar(); resolver(usuario); });
  });
}

// Datos del usuario guardados en Firestore: usuarios/{uid} -> nombres, apellidos, correo, rol
export async function cargarPerfil(uid) {
  var snap = await getDoc(doc(db, "usuarios", uid));
  if (!snap.exists()) { return null; }
  var d = snap.data();
  return { uid: uid, nombres: d.nombres, apellidos: d.apellidos, correo: d.correo, rol: d.rol, nombre: d.nombres + " " + d.apellidos };
}

// ####### CONTROL DE ACCESO POR ROL #######
// Si no hay sesión o el rol no es el correcto ('docente' o 'administrador'), lo manda al inicio de sesión
export async function exigirRol(rol) {
  var usuario = await esperarUsuario();
  if (!usuario) { location.replace("index.html"); return new Promise(function () {}); }
  var perfil = await cargarPerfil(usuario.uid);
  if (!perfil || perfil.rol !== rol) { location.replace("index.html"); return new Promise(function () {}); }
  return perfil;
}

// ####### CERRAR SESIÓN #######
export async function cerrarSesion() {
  await signOut(auth);
  location.href = "index.html";
}

// Conecta el botón "Cerrar sesión" del menú
export function activarSalir() {
  var boton = document.getElementById("btn-salir");
  if (boton) { boton.addEventListener("click", function (e) { e.preventDefault(); cerrarSesion(); }); }
}
