// ============================================================
// NEGOCIACIONES v2.1 — transferencias y cesiones realistas
//
// Transferencias:
//  · Multi-ronda: club y jugador responden con contraofertas.
//  · Estabilidad de la negociación (0-100%): baja si tus ofertas
//    se alejan de lo que piden o llevas muchas rondas. Si llega a
//    0, el club corta la conversación ("negociación rota") unos
//    días. Paciencia y margen dependen del club y del jugador.
//  · El sueldo y los años también negocian con el jugador y con
//    su moral/ambición (personalidad ambiciosa pide más).
//
// Cesiones:
//  · Al poner un jugador cedible, LLEGAN ofertas de cesión de
//    clubes IA (coste de cesión negociable, aceptar/rechazar).
//  · Al pedir una cesión, el club dueño puede pedir un coste y
//    negociar; también puede rechazar.
// ============================================================
// v15: cabecera de documentación
// Negociaciones v2.2: transferencias en dos fases (club → contrato con jugador) con estabilidad/cooldown de 7 días, agentes libres convergentes y cesiones con ofertas IA.
// Contenido clave:
//   - precioSolicitado: precio de partida del vendedor (valor ×1.25 ajustado por rumor/nivel/estrella).
//   - flexibilidadVendedor: margen máximo de bajada del vendedor (5-45%).
//   - sueldoPide: sueldo que pide el jugador según destino, personalidad y exposición.
//   - negDe: estado persistente de la negociación por jugador (rondas, estabilidad, fase).
//   - negEnCooldown: true si la negociación está en espera (7 días) tras ruptura.
//   - negociarConClub: fase 1 con el vendedor: acepta/contraroferta/rechaza/rompe según estabilidad.
//   - negociarContratoJugador: fase 2: contrato con el jugador (contraofertas convergentes, máx 4 rondas).
//   - negociarLibre: negociación convergente con agente libre por sueldo.
//   - iaOfertasCesiones: oferta de cesión de un club IA por un jugador cedible del usuario.
//   - aceptarOfertaCesion: acepta/negocia oferta de cesión recibida (máx 3 rondas).
//   - cederJugadorNegociado: cede al club elegido si el destino muestra interés.
"use strict";

// ---------- utilidades de negociación ----------
// valor de mercado de referencia para un club vendedor
function precioSolicitado(j, vendedor, comprador) {
  let p = valorReal(j) * 1.25;
  // v2.8: un rumor/filtración viva endurece la posición del vendedor
  if (j._precioEndurecido) p *= j._precioEndurecido;
  if (j.transferible) p *= 0.85;
  // valorReal(j) ya descuenta contrato corto y edad >= 32; solo ajuste leve por situación
  if (j.contrato <= DIAS_ANIO * 0.5) p *= 0.90;
  if (j.edad >= 31) p *= 0.92;
  if (vendedor.nivel > comprador.nivel) p *= 1.3;        // no quiere vender a un rival de arriba
  if (vendedor.nivel < comprador.nivel) p *= 1.1;
  if (j.mediaBase >= vendedor.fuerza + 4) p *= 1.5;      // estrella del equipo
  return +(p).toFixed(1);
}
// margen de flexibilidad del vendedor según su "necesidad" de vender
function flexibilidadVendedor(j, vendedor) {
  let f = 0.10;   // puede bajar hasta un 10% de lo pedido
  if (j.transferible) f += 0.20;
  if (j.contrato <= DIAS_ANIO * 0.5) f += 0.15;
  if (vendedor.dinero < 0) f += 0.15;                     // apuros económicos
  if (j.edad >= 30) f += 0.05;
  if (vendedor.nivel === 1 && j.mediaBase < 78) f += 0.05;
  return clamp(f, 0.05, 0.45);
}
// sueldo que pide el jugador según club destino y su personalidad
function sueldoPide(j, comprador) {
  let s = sueldoDesdeMedia(j.mediaBase, comprador.nivel, j.mediaBase >= 85);
  // v2.8: la exposición mediática (filtración viva) sube sus exigencias
  if (j._extraSalario) s *= (1 + j._extraSalario);
  if (j.contrato <= DIAS_ANIO * 0.5) s *= 1.15;
  if (personalidadDe(j) === "ambicioso" && comprador.nivel > 1) s *= 1.1;
  if (personalidadDe(j) === "leal" && j.clubId != null) s *= 0.95;
  if (j.mediaBase >= 88) s *= 1.12;
  return +s.toFixed(2);
}

// ---------- estado de negociación (persistente) ----------
// JG.negociaciones[idJugador] = { rondas, estabilidad, precioPide, sueldoPide,
//                                 rotaHasta, fase: "club"|"jugador"|"acuerdo" }
function negDe(j) {
  if (!JG.negociaciones) JG.negociaciones = {};
  if (!JG.negociaciones[j.id]) {
    JG.negociaciones[j.id] = { rondas: 0, estabilidad: 100, fase: "club" };
  }
  return JG.negociaciones[j.id];
}
// ¿está en cooldown este jugador? (7 días tras ruptura o no-acuerdo)
function negEnCooldown(j) {
  const neg = JG.negociaciones && JG.negociaciones[j.id];
  if (!neg) return false;
  const hasta = Math.max(neg.cooldownHasta || 0, neg.rotaHasta || 0);
  return hasta > 0 && JG.dia < hasta;
}
function diasCooldown(j) {
  const neg = JG.negociaciones && JG.negociaciones[j.id];
  if (!neg) return 0;
  const hasta = Math.max(neg.cooldownHasta || 0, neg.rotaHasta || 0);
  return hasta > 0 ? Math.max(0, hasta - JG.dia) : 0;
}

// ===== FASE 1: negociar SOLO con el CLUB vendedor =====
// Devuelve { estado: "acepta"|"contraoferta"|"rechaza"|"rompe"|"cooldown",
//            pide, estabilidad, msg }
function negociarConClub(j, vendedor, comprador, importe) {
  if (typeof enVentanaFichajes === "function" && !enVentanaFichajes()) {
    return { estado: "cooldown", msg: "El mercado está cerrado (ventanas: agosto y enero)." };
  }
  // v2.8: la puja puede filtrarse (club vendedor/representante/periodista)
  if (comprador && comprador.esUsuario && typeof filtrarNegociacion === "function") {
    filtrarNegociacion(j.id, comprador.nombre, "oferta");
  }
  const neg = negDe(j);
  if (negEnCooldown(j)) {
    return { estado: "cooldown", msg: "Tendrás que esperar " + diasCooldown(j) + " día(s) para volver a negociar por " + j.nombre + "." };
  }
  if (neg.fase === "jugador") {
    return { estado: "ya-club-aceptado", msg: vendedor.nombre + " ya aceptó: la oferta pendiente es para el jugador (pestaña Ofertas).", pide: neg.precioAcordado };
  }
  if (neg.rondas === 0) {
    neg.precioPide = precioSolicitado(j, vendedor, comprador);
    neg.precioMin = +(neg.precioPide * (1 - flexibilidadVendedor(j, vendedor))).toFixed(1);
  }
  neg.rondas++;
  const flex = flexibilidadVendedor(j, vendedor);
  const paciencia = 2 + Math.round(flex * 6);
  // ¿acepta?
  if (importe >= neg.precioPide * 0.98) {
    neg.fase = "jugador";
    neg.precioAcordado = +importe.toFixed(1);
    neg.sueldoPide = sueldoPide(j, comprador);
    // crear oferta visible en la pestaña Ofertas (negociación con el jugador)
    if (!JG.ofertasRecibidas.some(o => o.jugador === j.id && o.tipo === "miFichaje" && !o.resuelta)) {
      JG.ofertasRecibidas.push({
        id: "mi" + JG.dia + "_" + j.id, tipo: "miFichaje", jugador: j.id,
        de: vendedor.id, importe: neg.precioAcordado, dia: JG.dia, resuelta: false,
        msg: "Acuerdo con " + vendedor.nombre + " por " + fmtM(neg.precioAcordado) + ": negocia el contrato con " + j.nombre + ".",
      });
    }
    return { estado: "acepta", pide: neg.precioAcordado, estabilidad: neg.estabilidad,
      msg: "¡" + vendedor.nombre + " acepta " + fmtM(importe) + "! Ahora negocia el contrato con " + j.nombre + " desde la pestaña Ofertas." };
  }
  // ¿ofensivamente baja? → enfado
  if (importe < neg.precioMin * 0.75) neg.estabilidad -= 30;
  else if (importe < neg.precioMin) neg.estabilidad -= 12;
  else neg.estabilidad -= 5;
  neg.estabilidad = clamp(neg.estabilidad, 0, 100);
  if (neg.estabilidad <= 0 || neg.rondas > paciencia) {
    neg.rotaHasta = JG.dia + rndInt(10, 25);
    neg.cooldownHasta = Math.max(neg.cooldownHasta || 0, JG.dia + 7);
    neg.rondas = 0; neg.estabilidad = 60; neg.fase = "club";
    if (typeof cerrarFiltracion === "function") cerrarFiltracion(j.id, "rotas");   // v2.8
    return { estado: "rompe", msg: "La negociación con " + vendedor.nombre + " por " + j.nombre + " se ha roto. Podrás volver a intentarlo en 7 días." };
  }
  // contraofuesta: cede según cercanía
  const cercania = importe / neg.precioPide;
  const bajada = clamp((cercania - 0.8) * 0.5 + 0.04, 0.02, flex);
  neg.precioPide = +Math.max(neg.precioMin, neg.precioPide * (1 - bajada)).toFixed(1);
  return { estado: "contraoferta", pide: neg.precioPide, estabilidad: neg.estabilidad,
    msg: vendedor.nombre + " no acepta: pide " + fmtM(neg.precioPide) + " por " + j.nombre + "." };
}

// ===== FASE 2: negociar SOLO con el JUGADOR (contrato) =====
// Se llama desde la pestaña Ofertas (oferta tipo miFichaje).
function negociarContratoJugador(jugadorId, sueldo, anios, paraFilial) {
  const c = JG.clubes[JG.clubUsuario];
  const comprador = paraFilial && c.filialId ? JG.clubes[c.filialId] : c;
  const j = JG.jugadores[jugadorId];
  if (!j) return { ok: false, msg: "Jugador no encontrado." };
  const neg = negDe(j);
  if (neg.fase !== "jugador") return { ok: false, msg: "No hay acuerdo con su club todavía." };
  const vendedor = JG.clubes[j.clubId];
  if (sueldo > margenSalarial(comprador)) {
    return { ok: false, msg: "No cabe en el presupuesto salarial: margen " + fmtM(margenSalarial(comprador)) + "/año." };
  }
  // estabilidad de la negociación con el jugador (su paciencia)
  if (neg.rondasJug == null) { neg.rondasJug = 0; }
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
