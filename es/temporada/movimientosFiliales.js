// FASES 3-5 — engine2.js (18/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Módulo 18/19 de temporada: flujo filial↔primer equipo (subir/bajar/fijar) y confianza mensual de la directiva.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - subirAlPrimerEquipo: sube del filial al primer equipo con marcas delFilial.
//   - bajarAlFilial: baja al filial (solo subidos no fijados).
//   - fijarEnPrimerEquipo: fija para siempre en el primer equipo.
//   - minDesdeUltimoPartido: días desde el último partido del jugador.
import { DIAS_ANIO, JG, clamp, disponible, enVentanaFichajes, fmtM, posicionesDe, rnd, sueldoDesdeMedia, valorReal } from "../core/index.js";
;

function pedirCesion(clubUsuarioId, jugadorId, condiciones) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j || j.clubId == null) return { ok: false, msg: "Datos inválidos." };
  if (j.cedidoA != null) return { ok: false, msg: "Ya está cedido." };
  const dueño = JG.clubes[j.clubId];
  if (!dueño) return { ok: false, msg: "Club propietario no encontrado." };
  if (dueño.nivel < c.nivel - 1) return { ok: false, msg: "Un club de categoría superior no cede hacia abajo." };
  if (!enVentanaFichajes()) return { ok: false, msg: "Fuera de ventana de fichajes." };
  const cond = condiciones || { pctSueldoMio: 100, duracion: "media", opcionCompra: 0 };
  const pct = clamp(cond.pctSueldoMio == null ? 100 : cond.pctSueldoMio, 10, 100);
  const duracion = cond.duracion || "media";
  const opcion = +cond.opcionCompra || 0;

  // 1) ¿el dueño lo considera imprescindible?
  let imprescindible = 0;
  if (j.mediaBase >= dueño.fuerza + 3) imprescindible += 0.45;      // estrella
  if (j.edad <= 23 && j.potencial - j.mediaBase >= 8) imprescindible += 0.25;  // joya
  const mismaPos = dueño.plantilla.filter(id => {
    const x = JG.jugadores[id];
    return x && x.cedidoA == null && x.clubId === dueño.id && posicionesDe(x).includes(j.pos);
  }).length;
  if (mismaPos <= 2) imprescindible += 0.25;
  if (j.transferible) imprescindible -= 0.4;
  if (j.edad >= 29) imprescindible -= 0.15;
  if (Math.random() < clamp(imprescindible, 0, 0.85)) {
    return { ok: false, msg: dueño.nombre + " considera a " + j.nombre + " imprescindible: no lo cederá.", rechazado: true };
  }
  // 2) el dueño evalúa las condiciones
  let puntos = 0;
  puntos += (pct - 50) / 50 * 0.35;                     // % de sueldo que pagas
  if (duracion === "media") puntos += 0.15;              // prefiere cesiones cortas
  else if (duracion === "2") puntos -= 0.1;
  const joya = j.edad <= 22 && j.potencial - j.mediaBase >= 6;
  if (joya) {
    if (opcion > 0 && opcion >= valorReal(j) * 1.4) puntos += 0.3;
    else if (opcion > 0) puntos += 0.1;
    else puntos -= 0.15;                                 // joven sin opción: recela
  } else if (opcion > 0) {
    puntos += 0.1;
  }
  if (dueño.nivel > c.nivel) puntos += 0.1;
  if (j.mediaBase >= c.fuerza) puntos += 0.15;           // le viene bien que juegue aquí
  if (Math.random() > clamp(0.35 + puntos, 0.05, 0.95)) {
    // contraoferta del dueño: pide más % de sueldo (y opción si es joya)
    const pctPide = Math.min(100, Math.round(pct + 25 + rnd(0, 15)));
    const opPide = joya ? Math.max(opcion, +(valorReal(j) * rnd(1.3, 1.8)).toFixed(1)) : opcion;
    return { ok: false, contra: { pctSueldoMio: pctPide, duracion, opcionCompra: opPide },
      msg: dueño.nombre + " aceptaría la cesión si pagas el " + pctPide + "% del sueldo" + (opPide > 0 ? " con opción de compra por " + fmtM(opPide) : "") + "." };
  }
  // 3) cesión ejecutada con las condiciones
  dueño.plantilla = dueño.plantilla.filter(id => id !== j.id);
  c.plantilla.push(j.id);
  j.cedidoA = c.id;
  j.cedidoDe = dueño.id;
  j.clubId = c.id;
  j.cesionPct = pct;                                   // % que pago yo
  j.cesionOpcion = opcion > 0 ? opcion : null;          // opción de compra (M€)
  j.cesionHasta = duracion === "media" ? "fin de temporada" : duracion === "1" ? "1 temporada" : "2 temporadas";
  JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: j.id,
    de: dueño.id, a: c.id, coste: 0, tipo: "cesion",
    detalle: "pago " + pct + "% sueldo" + (opcion > 0 ? " · opción " + fmtM(opcion) : "") + " · " + j.cesionHasta });
  return { ok: true, msg: j.nombre + " llega cedido por " + dueño.nombre + ": pagas el " + pct + "% de su sueldo" +
    (opcion > 0 ? " con opción de compra por " + fmtM(opcion) : "") + " (" + j.cesionHasta + ")." };
}

// ============================================================
// v1.4 — FILIAL: sin duplicados, subida temporal y definitiva
// Reglas:
//  · Un jugador pertenece a UNA sola plantilla (filial o primer equipo).
//  · "subirPartido": juega el próximo partido con el primer equipo y
//    vuelve automáticamente al filial después (flag temporal).
//  · "subirDefinitivo": pasa al primer equipo (no puede volver al filial
//    salvo que el usuario lo baje con "bajarFilial").
//  · "fijarPrimerEquipo": jugador del filial con ficha del primer equipo
//    para siempre (no puede volver a bajar).
// ============================================================
// v2.1 A3 — flujo único de filial:
//  · subirAlPrimerEquipo: el jugador SALE de la plantilla del filial y
//    ENTRA en la del primer equipo (marcado delFilial=true).
//  · Solo los marcados delFilial pueden "Bajar al filial" o "Fijar en
//    el primer equipo". Fijado = no puede volver a bajar jamás.
//  · Los veteranos/fichajes del primer equipo (Szczęsny y cia.) NUNCA
//    pueden bajar: no vienen del filial.

function subirAlPrimerEquipo(clubUsuarioId, jugadorId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j || !c.filialId) return { ok: false, msg: "Sin filial disponible." };
  const fil = JG.clubes[c.filialId];
  if (j.clubId !== fil.id) return { ok: false, msg: "Ese jugador no está en el filial." };
  fil.plantilla = fil.plantilla.filter(id => id !== j.id);
  c.plantilla.push(j.id);
  j.clubId = c.id;
  j.delFilial = true;          // subido desde el filial: puede bajar o fijarse
  j.fijoPrimero = false;
  j.sueldo = sueldoDesdeMedia(j.mediaBase, c.nivel, false);
  j.contrato = Math.max(j.contrato, 2 * DIAS_ANIO);
  return { ok: true, msg: j.nombre + " sube al primer equipo. Podrás bajarlo al filial o fijarlo." };
}

function bajarAlFilial(clubUsuarioId, jugadorId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j || !c.filialId) return { ok: false, msg: "Sin filial disponible." };
  const fil = JG.clubes[c.filialId];
  if (j.clubId !== c.id) return { ok: false, msg: "Ese jugador no está en tu plantilla." };
  if (!j.delFilial) return { ok: false, msg: j.nombre + " es jugador del primer equipo: solo pueden bajar al filial los subidos desde allí." };
  if (j.fijoPrimero) return { ok: false, msg: j.nombre + " quedó fijado en el primer equipo: no puede volver al filial." };
  if (j.cedidoA != null || j.cedidoDe != null) return { ok: false, msg: "Gestiona primero su cesión." };
  c.plantilla = c.plantilla.filter(id => id !== j.id);
  fil.plantilla.push(j.id);
  j.clubId = fil.id;
  j.delFilial = false;
  j.sueldo = sueldoDesdeMedia(j.mediaBase, fil.nivel, false);
  return { ok: true, msg: j.nombre + " baja al filial (" + fil.nombre + ")." };
}

function fijarEnPrimerEquipo(clubUsuarioId, jugadorId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j) return { ok: false, msg: "Datos inválidos." };
  if (j.clubId !== c.id) return { ok: false, msg: "No está en el primer equipo." };
  if (!j.delFilial) return { ok: false, msg: "Solo se fijan los jugadores subidos desde el filial." };
  j.fijoPrimero = true;      // para siempre en el primer equipo
  j.delFilial = false;
  return { ok: true, msg: j.nombre + " queda fijado en el primer equipo: ya no podrá bajar al filial." };
}

// v2.1: días desde el último partido del jugador

function minDesdeUltimoPartido(j) {
  if (j._ultimoPartidoDia == null) return 99;
  return JG.dia - j._ultimoPartidoDia;
}

// v2.1 A11: la confianza del presidente cambia CADA MES según la
// posición real en la tabla frente al objetivo, no solo al fin de
// temporada. Líder con ventaja = confianza alta; hundido = cae.

export { bajarAlFilial, fijarEnPrimerEquipo, minDesdeUltimoPartido, pedirCesion, subirAlPrimerEquipo };
