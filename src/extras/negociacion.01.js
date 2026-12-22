  neg.rondasJug++;
  if (neg.sueldoPide == null) neg.sueldoPide = sueldoPide(j, comprador);
  if (sueldo >= neg.sueldoPide * 0.97) {
    // ¡acuerdo total! ejecutar traspaso
    const precio = neg.precioAcordado || 0;
    if (vendedor && precio > presupuestoDisponible(comprador)) {
      return { ok: false, msg: "El presupuesto ya no cubre el traspaso (" + fmtM(precio) + ")." };
    }
    if (vendedor) ejecutarTraspaso(vendedor, comprador, j, precio, { sueldo, anios });
    else traspasoLibre(j, comprador, sueldo, anios);
    // limpiar negociación y oferta
    JG.negociaciones[j.id] = { rondas: 0, estabilidad: 100, fase: "club" };
    const of = JG.ofertasRecibidas.find(o => o.jugador === j.id && o.tipo === "miFichaje" && !o.resuelta);
    if (of) of.resuelta = true;
    return { ok: true, msg: "¡Fichaje cerrado! " + j.nombre + (precio > 0 ? " por " + fmtM(precio) : "") + " · " + fmtM(sueldo) + "/año · " + anios + " año(s)." };
  }
  // contraoferta convergente del jugador
  const atractivo = comprador.nivel === 1 ? 0.5 : comprador.nivel === 2 ? 0.55 : 0.6;
  let nuevoPide = neg.sueldoPide * (1 - atractivo) + sueldo * atractivo;
  nuevoPide = Math.min(neg.sueldoPide, Math.max(nuevoPide, sueldo * 1.03, neg.sueldoPide * 0.9));
  neg.sueldoPide = +nuevoPide.toFixed(2);
  // paciencia del jugador: 3-5 rondas
  if (neg.rondasJug >= 4) {
    JG.negociaciones[j.id] = { rondas: 0, estabilidad: 100, fase: "club", cooldownHasta: JG.dia + 7 };
    const of = JG.ofertasRecibidas.find(o => o.jugador === j.id && o.tipo === "miFichaje" && !o.resuelta);
    if (of) of.resuelta = true;
    return { ok: false, msg: j.nombre + " se marcha sin acuerdo: no ha aceptado el contrato. Espera 7 días para volver a intentarlo.", roto: true };
  }
  return { ok: false, msg: j.nombre + " quiere más: pide unos " + fmtM(neg.sueldoPide) + "/año.", pideSueldo: neg.sueldoPide, rondas: neg.rondasJug };
}

// ===== AGENTE LIBRE: negociación convergente con estabilidad =====
function negociarLibre(j, comprador, sueldo, anios) {
  const neg = negDe(j);
  if (negEnCooldown(j)) {
    return { estado: "cooldown", msg: j.nombre + " no quiere hablar contigo todavía (" + diasCooldown(j) + " día(s) más)." };
  }
  if (neg.rondas === 0 || neg.sueldoPide == null) {
    neg.sueldoPide = j.sueldoPide || sueldoDesdeMedia(j.mediaBase, comprador.nivel, j.mediaBase >= 85);
  }
  neg.rondas++;
  if (sueldo >= neg.sueldoPide * 0.97) {
    neg.rondas = 0;
    return { estado: "acepta", msg: j.nombre + " acepta " + fmtM(sueldo) + "/año." };
  }
  // estabilidad baja si ofreces muy poco
  if (sueldo < neg.sueldoPide * 0.7) neg.estabilidad -= 25;
  else neg.estabilidad -= 8;
  neg.estabilidad = clamp(neg.estabilidad, 0, 100);
  if (neg.estabilidad <= 0 || neg.rondas > 4) {
    neg.cooldownHasta = JG.dia + 7;
    neg.rondas = 0; neg.estabilidad = 60;
    return { estado: "rompe", msg: j.nombre + " pierde la paciencia y corta la negociación. Espera 7 días." };
  }
  // contraoferta CONVERGENTE: se acerca a tu oferta, nunca sube
  const atractivo = comprador.nivel === 1 ? 0.5 : 0.55;
  let nuevoPide = neg.sueldoPide * (1 - atractivo) + sueldo * atractivo;
  nuevoPide = Math.min(neg.sueldoPide, Math.max(nuevoPide, sueldo * 1.04));
  neg.sueldoPide = +nuevoPide.toFixed(2);
  return { estado: "contraoferta", pide: neg.sueldoPide, estabilidad: neg.estabilidad,
    msg: j.nombre + " pide " + fmtM(neg.sueldoPide) + "/año." };
}

// ============================================================
// CESIONES v2.2 — ofertas de la IA y ejecución
// ============================================================
// IA: clubes interesados en ceder a jugadores del club del usuario.
function iaOfertasCesiones() {
  const c = JG.clubes[JG.clubUsuario];
  if (!c || !enVentanaFichajes()) return;
  if (Math.random() > 0.12) return;    // ~cada 8 días una oferta
  const candidatos = c.plantilla.map(id => JG.jugadores[id]).filter(j =>
    j && j.cedidoA == null && j.lesionDias === 0 && j.clubId === c.id &&
    (j.transferible || (j.pj <= 2 && j.edad <= 24) || (j.mediaBase < c.fuerza - 6 && j.edad <= 26))
  );
  if (!candidatos.length) return;
  const j = pick(candidatos);
  const posibles = Object.values(JG.clubes).filter(x =>
    x.id !== c.id && !x.esUsuario && !x.soloGestion && x.nivel >= c.nivel - 1 && x.nivel <= c.nivel + 1 &&
    x.plantilla.length < 24);
  if (!posibles.length) return;
  const destino = pick(posibles);
  const coste = +(valorReal(j) * rnd(0.05, 0.15)).toFixed(2);
  const idOferta = "ces" + JG.dia + "_" + j.id;
  if (JG.ofertasRecibidas.some(o => o.jugador === j.id && o.tipo === "cesion" && !o.resuelta)) return;
  JG.ofertasRecibidas.push({
    id: idOferta, tipo: "cesion", jugador: j.id, de: destino.id,
    coste, dia: JG.dia, resuelta: false, rondas: 0,
    msg: destino.nombre + " quiere llevarse a " + j.nombre + " cedido hasta final de temporada y paga " + fmtM(coste) + ".",
  });
}

// aceptar una oferta de cesión recibida (negociación por rondas, D9)
function aceptarOfertaCesion(ofertaId, contraCoste) {
  const c = JG.clubes[JG.clubUsuario];
  const of = JG.ofertasRecibidas.find(o => o.id === ofertaId && !o.resuelta);
  if (!of || of.tipo !== "cesion") return { ok: false, msg: "Oferta no disponible." };
  const j = JG.jugadores[of.jugador];
  const destino = JG.clubes[of.de];
  if (!j || !destino) return { ok: false, msg: "Datos inválidos." };
  if (j.clubId !== c.id || j.cedidoA != null) { of.resuelta = true; return { ok: false, msg: "El jugador ya no está disponible." }; }
  let coste = of.coste;
  // v2.2 D9: negociación por rondas. El club sube su oferta si pides un
  // poco más; se retira si abusas. Máximo 3 rondas.
  if (contraCoste != null && contraCoste > coste) {
    of.rondas = (of.rondas || 0) + 1;
    const margen = coste * 1.9;
    if (contraCoste > margen) {
      of.resuelta = true;
      return { ok: false, msg: destino.nombre + " retira su interés por " + j.nombre + ": " + fmtM(contraCoste) + " es demasiado.", retirada: true };
    }
    if (of.rondas >= 3 && Math.random() < 0.5) {
      of.resuelta = true;
      return { ok: false, msg: destino.nombre + " se cansa de negociar y retira su oferta por " + j.nombre + ".", retirada: true };
    }
    if (Math.random() < 0.45 && contraCoste > coste * 1.35) {
      coste = contraCoste;   // acepta pagar lo que pides
    } else {
      const nuevo = +(coste + (contraCoste - coste) * rnd(0.35, 0.6)).toFixed(2);
      of.coste = nuevo;
      return { ok: false, msg: destino.nombre + " sube su oferta a " + fmtM(nuevo) + " por la cesión de " + j.nombre + " (ronda " + of.rondas + "/3).", contra: nuevo };
    }
  }
  // ejecutar cesión
  c.plantilla = c.plantilla.filter(id => id !== j.id);
  destino.plantilla.push(j.id);
  j.cedidoA = destino.id;
  j.cedidoDe = c.id;
  j.clubId = destino.id;
  j.cesionPct = 100;
  j.cesionOpcion = null;
  j.cesionHasta = "fin de temporada";
  registrarMovimiento(c, "Cesión: " + j.nombre + " (" + destino.nombre + ")", coste, "ventas");
  JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: j.id, de: c.id, a: destino.id, coste, tipo: "cesion" });
  of.resuelta = true;
  return { ok: true, msg: j.nombre + " cedido a " + destino.nombre + " por " + fmtM(coste) + "." };
}

// ceder a un club elegido por el usuario (el destino evalúa y paga coste)
function cederJugadorNegociado(clubUsuarioId, jugadorId, clubDestinoId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  const destino = JG.clubes[clubDestinoId];
  if (!c || !j || !destino) return { ok: false, msg: "Datos inválidos." };
  if (j.clubId !== c.id || j.cedidoA != null) return { ok: false, msg: "El jugador no está disponible en tu plantilla." };
  if (!enVentanaFichajes()) return { ok: false, msg: "Fuera de ventana de fichajes." };
  if (destino.nivel < c.nivel - 1 || destino.nivel > c.nivel) return { ok: false, msg: "Solo cesiones a categoría igual o una inferior." };
  let interes = 0.5;
  if (j.mediaBase >= destino.fuerza + 3) interes += 0.3;
  if (j.edad <= 23) interes += 0.1;
  if (j.transferible) interes += 0.1;
  if (Math.random() > clamp(interes, 0.1, 0.95)) {
    return { ok: false, msg: destino.nombre + " no ve sitio para " + j.nombre + " en su equipo." };
  }
  const coste = +(valorReal(j) * rnd(0.03, 0.12)).toFixed(2);
  c.plantilla = c.plantilla.filter(id => id !== jugadorId);
  destino.plantilla.push(jugadorId);
  j.cedidoA = destino.id;
  j.cedidoDe = c.id;
  j.clubId = destino.id;
  j.cesionPct = 100;
  j.cesionOpcion = null;
  j.cesionHasta = "fin de temporada";
  registrarMovimiento(c, "Cesión: " + j.nombre + " (" + destino.nombre + ")", coste, "ventas");
  JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: jugadorId, de: c.id, a: destino.id, coste, tipo: "cesion" });
  return { ok: true, msg: j.nombre + " cedido a " + destino.nombre + " (ingresas " + fmtM(coste) + " por la cesión)." };
}
