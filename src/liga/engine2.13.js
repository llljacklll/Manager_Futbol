  return { ok: true, msg: j.nombre + " entrena con foco " + f.nombre + (focoId === "posicion" && j.entrenoPos ? " (" + (POS_NOMBRE[j.entrenoPos] || j.entrenoPos) + ", " + Math.max(0, diasAdaptacionPosicion(j, j.entrenoPos) - (j._diasPos || 0)) + " días)" : "") + "." };
}
// v3.2: elegir la posición objetivo del reentrenamiento
function asignarEntrenoPosicion(jugadorId, posObjetivo) {
  const j = JG.jugadores[jugadorId];
  if (!j) return { ok: false, msg: "Jugador no encontrado." };
  const TODAS = Object.keys(POS_LINEA);
  if (!TODAS.includes(posObjetivo)) return { ok: false, msg: "Posición no válida." };
  if (posObjetivo === j.pos) return { ok: false, msg: j.nombre + " ya juega de " + (POS_NOMBRE[j.pos] || j.pos) + "." };
  if ((j.posicionesAlt || []).includes(posObjetivo)) return { ok: false, msg: j.nombre + " ya domina esa posición." };
  if (posObjetivo === "POR" || j.pos === "POR") return { ok: false, msg: "Un portero no se reentrena (y nadie llega a portero)." };
  j.entreno = "posicion"; j.entrenoPos = posObjetivo; j._diasPos = 0;
  const dias = diasAdaptacionPosicion(j, posObjetivo);
  return { ok: true, msg: j.nombre + " empezará a adaptarse a " + (POS_NOMBRE[posObjetivo] || posObjetivo) + ": unos " + dias + " días de entrenamiento específico." };
}

// ============================================================
// v1.4 — RECUPERAR UN CEDIDO pagando penalización
// Coste = parte proporcional del salario que falta pagar al club receptor
//         + indemnización según calidad (media y edad)
// ============================================================
function costeRecuperarCedido(j, miClub) {
  // días que quedan de temporada
  const diasRestantes = Math.max(0, DIAS_TEMPORADA - JG.dia);
  // parte proporcional del salario que el receptor aún paga (la mitad del
  // sueldo diario restante, como penalización administrativa)
  const salarioRestante = j.sueldo / DIAS_ANIO * diasRestantes * 0.5;
  // indemnización por calidad: proporcional a media y valor, inversa a edad
  const factorEdad = j.edad <= 23 ? 1.3 : j.edad <= 27 ? 1.0 : j.edad <= 30 ? 0.7 : 0.45;
  const indemnizacion = j.valor * 0.06 * factorEdad * (j.mediaBase / 80);
  return +(salarioRestante + indemnizacion).toFixed(2);
}
function recuperarCedido(clubUsuarioId, jugadorId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j) return { ok: false, msg: "Datos inválidos." };
  if (j.cedidoDe !== c.id) return { ok: false, msg: "Ese jugador no es tuyo ni está cedido." };
  if (j.cedidoA == null || j.cedidoA <= 0) return { ok: false, msg: "No está cedido a un club del juego." };
  const destino = JG.clubes[j.cedidoA];
  if (!destino) return { ok: false, msg: "Club de cesión no encontrado." };
  const coste = costeRecuperarCedido(j, c);
  if (c.dinero < coste) return { ok: false, msg: "La recuperación cuesta " + fmtM(coste) + " y la caja no llega." };
  // ejecutar: vuelve al club propietario
  destino.plantilla = destino.plantilla.filter(id => id !== j.id);
  c.plantilla.push(j.id);
  j.clubId = c.id;
  j.cedidoA = null; j.cedidoDe = null;
  registrarMovimiento(c, "Penalización por recuperar a " + j.nombre + " (cesión)", -coste, "cesiones");
  j.moral = clamp(j.moral + 0.4, 0, 10);   // vuelve contento
  return { ok: true, msg: j.nombre + " vuelve del " + destino.nombre + " tras pagar " + fmtM(coste) + " de penalización." };
}

// ============================================================
// v1.4 — MERCADO DE CEDIBLES: jugadores que otros clubes
// prestarían a nuestro club (cesión entrante)
// ============================================================
function listarCedibles(miClub) {
  const c = miClub || JG.clubes[JG.clubUsuario];
  const candidatos = [];
  for (const j of Object.values(JG.jugadores)) {
    if (j.clubId == null || j.clubId === c.id || j.canterano) continue;
    if (j.cedidoA != null) continue;                     // ya cedido
    const dueño = JG.clubes[j.clubId];
    if (!dueño || dueño.filialDe) continue;              // no del filial
    // el dueño presta si: sobra en su posición, es joven sin sitio, o es transferible
    const mismaPos = dueño.plantilla.filter(id => {
      const x = JG.jugadores[id];
      return x && x.cedidoA == null && posicionesDe(x).includes(j.pos);
    }).length;
    const cedible = (j.transferible && j.mediaBase <= c.fuerza + 6)
      || (j.edad <= 22 && mismaPos >= 3 && j.mediaBase <= dueño.fuerza)
      || (j.mediaBase <= dueño.fuerza - 6 && dueño.plantilla.length >= 22);
    if (cedible && j.mediaBase <= c.fuerza + 8) candidatos.push(j);
  }
  return candidatos;
}
// v2.2 D8: pedir una cesión NEGOCIANDO con el club dueño.
//  · El dueño evalúa: puede considerarlo imprescindible y rechazar.
//  · Se negocia el % de sueldo que paga cada club, la duración
//    (media temporada / 1 / 2 temporadas) y una opción de compra
//    opcional a precio cerrado.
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
