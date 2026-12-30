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
function evaluarConfianzaMensual() {
  for (const c of Object.values(JG.clubes)) {
    if (!c.esUsuario || !c.directiva || !c.directiva.objetivo) continue;
    const orden = clasificacion(c.comp);
    const pos = orden.findIndex(e => e.id === c.id) + 1;
    if (!pos) continue;
    const obj = c.directiva.objetivo;
    const tam = orden.length;
    // puntos mensuales: comparar posición con objetivo
    let delta = 0;
    if (pos <= obj.umbral) {
      delta = 3 + (obj.umbral - pos) * 1.2;         // cumpliendo o mejor
      if (pos === 1) delta += 3;                     // líder
    } else {
      delta = -(2 + (pos - obj.umbral) * 0.9);       // por debajo
    }
    // tendencia de últimos 5 partidos
    const mios = JG.resultados.filter(r => r.comp === c.comp && (r.casa === c.id || r.fuera === c.id)).slice(-5);
    if (mios.length >= 3) {
      let pts = 0;
      for (const r of mios) {
        const esCasa = r.casa === c.id;
        const gf = esCasa ? r.gC : r.gF, gc = esCasa ? r.gF : r.gC;
        pts += gf > gc ? 3 : gf === gc ? 1 : 0;
      }
      delta += (pts / (mios.length * 3) - 0.45) * 8;   // racha reciente
    }
    const antes = c.directiva.confianza;
    c.directiva.confianza = clamp(c.directiva.confianza + delta, 0, 100);
    if (antes < 100 && c.directiva.confianza >= 100) {
      JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🎉 Plena confianza", texto: "El presidente " + c.directiva.presidente + " está encantado con el trabajo." });
    }
    if (c.directiva.confianza <= 20 && antes > 20) {
      JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "⚠️ La directiva está muy molesta",
        texto: "El presidente " + c.directiva.presidente + " amenaza con destituirte si no mejoran los resultados." });
    }
  }
}
