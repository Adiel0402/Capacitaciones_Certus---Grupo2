// ####### DATOS EN FIREBASE (reemplaza a MySQL y a todos los archivos de la carpeta php/) #######
// Colecciones de Firestore:
//   usuarios/{uid}              nombres, apellidos, correo, rol ('docente' o 'administrador')
//   capacitaciones/{id}         nombre, descripcion, horas, activa (true/false)
//   inscripciones/{uid_idCap}   uidUsuario, idCapacitacion, avance, fechaAsignacion, fechaLimite, ultimoAvance
//   constancias/{uid_idCap}     idInscripcion, uidUsuario, idCapacitacion, codigo, fechaEmision
//   config/contador             constancias (número de la última constancia emitida)
// El id de la inscripción es "uid_idCap": así no se puede asignar dos veces lo mismo (como el UNIQUE de MySQL).
import {
  db, doc, collection, getDoc, getDocs, setDoc, updateDoc, runTransaction, query, where, serverTimestamp
} from "./firebase.js";
import { PASO_AVANCE, ESPERA_AVANCE, hoy } from "./comun.js";

// ####### CAPACITACIONES (las activas y las desactivadas) #######
export async function obtenerCapacitaciones() {
  var snap = await getDocs(collection(db, "capacitaciones"));
  return snap.docs.map(function (d) { return Object.assign({ id: d.id }, d.data()); })
    .sort(function (a, b) { return Number(a.id) - Number(b.id); });
}

// ####### DOCENTE: sus capacitaciones con avance, fecha límite y constancia (si ya la tiene) #######
export async function obtenerCapacitacionesDocente(uid) {
  var r = await Promise.all([
    obtenerCapacitaciones(),
    getDocs(query(collection(db, "inscripciones"), where("uidUsuario", "==", uid))),
    getDocs(query(collection(db, "constancias"), where("uidUsuario", "==", uid)))
  ]);
  var caps = {}; r[0].forEach(function (c) { caps[c.id] = c; });
  var consts = {}; r[2].forEach(function (k) { consts[k.id] = k.data(); });
  var lista = [];
  r[1].forEach(function (i) {
    var d = i.data(); var c = caps[d.idCapacitacion];
    if (!c || !c.activa) { return; }                       // solo capacitaciones activas
    var k = consts[i.id];
    lista.push({
      idInscripcion: i.id, idCapacitacion: c.id, nombre: c.nombre, descripcion: c.descripcion, horas: c.horas,
      avance: d.avance, fechaAsignacion: d.fechaAsignacion, fechaLimite: d.fechaLimite,
      codigo: k ? k.codigo : null, fechaEmision: k ? k.fechaEmision : null
    });
  });
  return lista.sort(function (a, b) { return Number(a.idCapacitacion) - Number(b.idCapacitacion); });
}

// ####### DOCENTE: una sola capacitación (solo si es SUYA y está activa) #######
export async function obtenerCapacitacionDocente(idInscripcion, uid) {
  var si = await getDoc(doc(db, "inscripciones", idInscripcion));
  if (!si.exists() || si.data().uidUsuario !== uid) { return null; }
  var d = si.data();
  var sc = await getDoc(doc(db, "capacitaciones", d.idCapacitacion));
  if (!sc.exists() || !sc.data().activa) { return null; }
  var sk = await getDoc(doc(db, "constancias", idInscripcion));
  var c = sc.data(); var k = sk.exists() ? sk.data() : null;
  return {
    idInscripcion: idInscripcion, idCapacitacion: sc.id, nombre: c.nombre, descripcion: c.descripcion, horas: c.horas,
    avance: d.avance, fechaAsignacion: d.fechaAsignacion, fechaLimite: d.fechaLimite,
    codigo: k ? k.codigo : null, fechaEmision: k ? k.fechaEmision : null
  };
}

// ####### DOCENTE: CONSTANCIA (solo si es suya, ya existe y está al 100 %) #######
export async function obtenerConstancia(idInscripcion, perfil) {
  var si = await getDoc(doc(db, "inscripciones", idInscripcion));
  if (!si.exists() || si.data().uidUsuario !== perfil.uid || si.data().avance !== 100) { return null; }
  var sk = await getDoc(doc(db, "constancias", idInscripcion));
  if (!sk.exists()) { return null; }
  var sc = await getDoc(doc(db, "capacitaciones", si.data().idCapacitacion));
  if (!sc.exists()) { return null; }
  return { nombres: perfil.nombres, apellidos: perfil.apellidos, nombre: sc.data().nombre, horas: sc.data().horas, codigo: sk.data().codigo, fechaEmision: sk.data().fechaEmision };
}

// ####### ACCIÓN: AVANZAR EN UNA CAPACITACIÓN (botón "Continuar" del docente) #######
// Devuelve "avanzo", "terminada", "espera" o "nada". Todo ocurre en una sola transacción:
//  - PROTECCIÓN 1: hay que esperar ESPERA_AVANCE segundos entre un avance y el siguiente.
//  - PROTECCIÓN 2: solo sube si el avance guardado sigue siendo el que el docente tenía en pantalla ("esperado").
//  - PASO 3: SOLO si llega al 100 % se crea la constancia (una sola vez).
export async function avanzar(idInscripcion, esperado, perfil) {
  var refI = doc(db, "inscripciones", idInscripcion);
  var refK = doc(db, "constancias", idInscripcion);
  var refN = doc(db, "config", "contador");
  try {
    return await runTransaction(db, async function (tx) {
      var sI = await tx.get(refI);
      if (!sI.exists() || sI.data().uidUsuario !== perfil.uid) { return "nada"; }
      var d = sI.data();
      var ultimo = d.ultimoAvance && d.ultimoAvance.toMillis ? d.ultimoAvance.toMillis() : 0;
      if (ultimo && (Date.now() - ultimo) < ESPERA_AVANCE * 1000) { return "espera"; }
      if (d.avance >= 100 || d.avance !== esperado) { return "nada"; }
      var nuevo = Math.min(d.avance + PASO_AVANCE, 100);
      var sK = null, sN = null;
      if (nuevo >= 100) { sK = await tx.get(refK); sN = await tx.get(refN); }
      tx.update(refI, { avance: nuevo, ultimoAvance: serverTimestamp() });
      if (nuevo >= 100 && !sK.exists()) {
        var n = (sN.exists() ? sN.data().constancias : 0) + 1;
        tx.set(refN, { constancias: n });
        tx.set(refK, {
          idInscripcion: idInscripcion, uidUsuario: perfil.uid, idCapacitacion: d.idCapacitacion,
          codigo: "CERT-" + hoy().slice(0, 4) + "-" + String(n).padStart(5, "0"), fechaEmision: hoy()
        });
        return "terminada";
      }
      return "avanzo";
    });
  } catch (error) {
    if (error && error.code === "permission-denied") { return "espera"; }  // las reglas de Firestore también exigen la espera
    throw error;
  }
}

// ####### GESTOR: TODO LO QUE NECESITA EL PANEL (capacitaciones, docentes, asignaciones y constancias) #######
export async function obtenerDatosGestor() {
  var r = await Promise.all([
    obtenerCapacitaciones(),
    getDocs(query(collection(db, "usuarios"), where("rol", "==", "docente"))),
    getDocs(collection(db, "inscripciones")),
    getDocs(collection(db, "constancias"))
  ]);
  var docentes = r[1].docs.map(function (d) { return Object.assign({ uid: d.id }, d.data()); })
    .sort(function (a, b) { return a.apellidos.localeCompare(b.apellidos, "es"); });
  var porUid = {}; docentes.forEach(function (d) { porUid[d.uid] = d; });
  var porCap = {}; r[0].forEach(function (c) { porCap[c.id] = c; });
  var consts = {}; r[3].forEach(function (k) { consts[k.id] = k.data(); });
  var filas = [];
  r[2].forEach(function (i) {
    var d = i.data(); var u = porUid[d.uidUsuario]; var c = porCap[d.idCapacitacion];
    if (!u || !c || !c.activa) { return; }                  // solo capacitaciones activas
    var k = consts[i.id];
    filas.push({
      idInscripcion: i.id, nombres: u.nombres, apellidos: u.apellidos, idCapacitacion: c.id, capacitacion: c.nombre, horas: c.horas,
      avance: d.avance, fechaAsignacion: d.fechaAsignacion, fechaLimite: d.fechaLimite, fechaEmision: k ? k.fechaEmision : null
    });
  });
  filas.sort(function (a, b) {
    var x = a.apellidos.localeCompare(b.apellidos, "es");
    return x !== 0 ? x : Number(a.idCapacitacion) - Number(b.idCapacitacion);
  });
  return { todas: r[0], docentes: docentes, filas: filas };
}

// ####### ACCIÓN: ASIGNAR UNA CAPACITACIÓN A UN DOCENTE (la usa el gestor) #######
// ####### CAMBIO SC-01 · RF10 · FECHA LÍMITE (la pone el gestor al asignar) #######
// Devuelve "ok" o "fecha" (fecha no válida o pasada). La capacitación empieza SIEMPRE en 0 %.
// Si el docente ya la tenía, no se duplica ni se borra su avance: solo se cambia la fecha límite.
export async function asignar(uidDocente, idCapacitacion, fechaLimite) {
  var valida = /^\d{4}-\d{2}-\d{2}$/.test(fechaLimite) && !isNaN(new Date(fechaLimite + "T00:00:00Z").getTime());
  if (!valida || fechaLimite < hoy()) { return "fecha"; }
  var ref = doc(db, "inscripciones", uidDocente + "_" + idCapacitacion);
  await runTransaction(db, async function (tx) {
    var s = await tx.get(ref);
    if (s.exists()) {
      tx.update(ref, { fechaLimite: fechaLimite });
    } else {
      tx.set(ref, { uidUsuario: uidDocente, idCapacitacion: String(idCapacitacion), avance: 0, fechaAsignacion: hoy(), fechaLimite: fechaLimite, ultimoAvance: null });
    }
  });
  return "ok";
}

// ####### ACCIÓN: CREAR O EDITAR UNA CAPACITACIÓN (la usa el gestor) #######
// id vacío = capacitación nueva (se le pone el siguiente número)
export async function guardarCapacitacion(id, nombre, descripcion, horas, todas) {
  if (id) {
    await updateDoc(doc(db, "capacitaciones", String(id)), { nombre: nombre, descripcion: descripcion, horas: horas });
  } else {
    var mayor = todas.reduce(function (m, c) { return Math.max(m, Number(c.id)); }, 0);
    await setDoc(doc(db, "capacitaciones", String(mayor + 1)), { nombre: nombre, descripcion: descripcion, horas: horas, activa: true });
  }
}

// ####### ACCIÓN: ACTIVAR / DESACTIVAR UNA CAPACITACIÓN (la usa el gestor) #######
export async function cambiarEstado(id) {
  var ref = doc(db, "capacitaciones", String(id));
  var s = await getDoc(ref);
  if (s.exists()) { await updateDoc(ref, { activa: !s.data().activa }); }
}
