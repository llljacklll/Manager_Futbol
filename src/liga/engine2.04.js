  const nivelAct = tipo === "estadio" ? c.estadio.nivel : c.instalaciones[tipo].nivel;
  if (nivelAct >= INSTALACIONES_DEF[tipo].max) return { ok: false, msg: INSTALACIONES_DEF[tipo].nombre + " ya está al máximo." };
  const coste = costeMejora(c, tipo);
  if (c.dinero < coste) return { ok: false, msg: "No tienes dinero: cuesta " + fmtM(coste) + "." };
  const dias = diasObra(c, tipo);
  registrarMovimiento(c, "Obra: " + INSTALACIONES_DEF[tipo].nombre + " nv." + (nivelAct + 1), -coste, "instalaciones");
  c.obras.push({ tipo, nivelFinal: nivelAct + 1, diasRestantes: dias, diasTotal: dias });
  return { ok: true, msg: "Obra iniciada: " + INSTALACIONES_DEF[tipo].nombre + " al nivel " + (nivelAct + 1) + " en " + dias + " días (" + fmtM(coste) + ")." };
}
function avanzarObras() {
  for (const c of Object.values(JG.clubes)) {
    for (const o of c.obras.slice()) {
      o.diasRestantes--;
      if (o.diasRestantes <= 0) {
        if (o.tipo === "estadio") {
          c.estadio.nivel = o.nivelFinal;
          c.estadio.aforo += 5000;
        } else {
          c.instalaciones[o.tipo].nivel = o.nivelFinal;
        }
        c.obras = c.obras.filter(x => x !== o);
        if (c.esUsuario) {
          JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Obra terminada", texto: INSTALACIONES_DEF[o.tipo].nombre + " ha alcanzado el nivel " + o.nivelFinal + "." });
        }
      }
    }
  }
}

// ============================================================
// MERCADO (paginación, filtros, orden, sin propios ni canteranos)
// ============================================================
function jugadoresLibres() {
  return Object.values(JG.jugadores).filter(j => j.clubId == null && j.edad >= 16 && j.edad <= 38);
}
function valorReal(j) {
  let v = j.valor;
  if (j.contrato <= DIAS_ANIO * 0.5) v *= 0.55;
  else if (j.contrato <= DIAS_ANIO * 1.5) v *= 0.8;
  if (j.edad >= 32) v *= 0.6;
  else if (j.edad <= 21) v *= 1.15;
  return +v.toFixed(2);
}
function presupuestoDisponible(club) { return Math.max(0, Math.min(club.presupuestoFichajes, club.dinero)); }
function enVentanaFichajes() {
  const dia = JG.dia;
  return dia <= 30 || (dia >= 180 && dia <= 225);   // ago y enero
}

// v1.4: agentes libres REALES de inicio de temporada 2026/27 (50 jugadores
// verificados sin equipo en ago-sep 2026). Sin jugadores inventados.
function generarLibresIniciales() {
  const libres = [];
  for (const [nombre, edad, pos, media, valorM, sueldoPide, posAlt] of LIBRES_2026) {
    const j = nuevoJugador({
      nombre, edad, pos, media, valor: valorM,
      sueldo: 0, contrato: 0, clausula: 0, clubId: null,
      posicionesAlt: posAlt || [],
    });
    j.sueldoPide = sueldoPide;
    libres.push(j);
  }
  return libres;
}

// ---- oferta del usuario (respeta sueldo/años pactados) ----
function ofertaUsuarioAJugador(jugadorId, importe, sueldoOfrecido, anios, paraFilial) {
  // v2.2 D7: la oferta al club y el contrato con el jugador van POR SEPARADO.
  // 1) Aquí se negocia SOLO con el club. 2) Al aceptar, la negociación del
  // contrato aparece en la pestaña Ofertas. Sin acuerdo: cooldown 7 días.
  const comprador = paraFilial && JG.clubes[JG.clubUsuario].filialId
    ? JG.clubes[JG.clubes[JG.clubUsuario].filialId]
    : JG.clubes[JG.clubUsuario];
  const j = JG.jugadores[jugadorId];
  if (!j || !comprador) return { ok: false, msg: "Datos inválidos." };
  if (j.clubId === comprador.id) return { ok: false, msg: "El jugador ya juega en ese equipo." };
  if (!enVentanaFichajes()) return { ok: false, msg: "El mercado está cerrado (ventanas: agosto y enero)." };
  const vendedor = j.clubId != null && j.clubId > 0 ? JG.clubes[j.clubId] : null;

  // ---- AGENTE LIBRE: negociar el sueldo directamente (convergente) ----
  if (!vendedor) {
    const neg = negDe(j);
    if (negEnCooldown(j)) return { ok: false, msg: negCooldownMsg(j) };
    if (sueldoOfrecido > margenSalarial(comprador)) {
      return { ok: false, msg: "No cabe en el presupuesto salarial: margen " + fmtM(margenSalarial(comprador)) + "/año." };
    }
    const resp = negociarLibre(j, comprador, sueldoOfrecido, anios);
    if (resp.estado === "acepta") {
      traspasoLibre(j, comprador, sueldoOfrecido, anios);
      neg.rondas = 0;
      return { ok: true, msg: j.nombre + " firma como agente libre por " + fmtM(sueldoOfrecido) + "/año durante " + anios + " año(s)." };
    }
    if (resp.estado === "rompe") return { ok: false, msg: resp.msg, roto: true };
    return { ok: false, msg: resp.msg, pide: resp.pide, estabilidad: resp.estabilidad, libre: true };
  }

  // ---- jugador con club: FASE 1, solo el club ----
  if (j.cedidoA != null) return { ok: false, msg: j.nombre + " está cedido: no se puede fichar en vigor de cesión." };
  const neg = negDe(j);
  // cláusula: pago directo (el jugador decide al instante)
  if (j.clausula > 0 && importe >= j.clausula) {
    if (importe > presupuestoDisponible(comprador)) {
      return { ok: false, msg: "La cláusula cuesta " + fmtM(j.clausula) + " y el presupuesto es " + fmtM(presupuestoDisponible(comprador)) + "." };
    }
    if (sueldoOfrecido < sueldoPide(j, comprador) * 0.95) {
      return { ok: false, msg: j.nombre + " escuchará ofertas con " + fmtM(sueldoPide(j, comprador)) + "/año o más." };
    }
    ejecutarTraspaso(vendedor, comprador, j, j.clausula, { sueldo: sueldoOfrecido, anios });
    return { ok: true, msg: "Cláusula de " + fmtM(j.clausula) + " abonada: " + j.nombre + " firma por " + fmtM(sueldoOfrecido) + "/año (" + anios + " años)." };
  }
  if (importe > presupuestoDisponible(comprador)) {
    return { ok: false, msg: "No tienes presupuesto: disponible " + fmtM(presupuestoDisponible(comprador)) + "." };
  }
  const resp = negociarConClub(j, vendedor, comprador, importe);
  if (resp.estado === "cooldown") return { ok: false, msg: resp.msg, cooldown: true };
  if (resp.estado === "ya-club-aceptado") {
    return { ok: false, msg: resp.msg, faseJugador: true };
  }
  if (resp.estado === "rompe") return { ok: false, msg: resp.msg, roto: true };
  if (resp.estado === "acepta") return { ok: true, msg: resp.msg, faseJugador: true };
  // contraoferta del club
  return { ok: false, msg: resp.msg, contra: resp.pide, estabilidad: Math.round(resp.estabilidad) };
}
function negCooldownMsg(j) {
  return "No podrás volver a negociar por " + j.nombre + " hasta dentro de " + diasCooldown(j) + " día(s).";
}

function traspasoLibre(j, club, sueldo, anios) {
  prensaFichaje(j, 0, club.esUsuario);   // v2.3: expectación de la afición
  try { rumorFichajeReal(j.id); cerrarFiltracion(j.id, "fichaje"); } catch (e) {}   // v2.8
  j.clubId = club.id;
  j.sueldo = sueldo != null ? sueldo : Math.max(j.sueldo, (j.sueldoPide || 1) * 0.9);
  j.contrato = (anios != null ? anios : rndInt(1, 3)) * DIAS_ANIO;
  club.plantilla.push(j.id);
  JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: j.id,
    de: "Agente libre", a: club.id, coste: 0, tipo: "libre" });
  if (club.esUsuario || (club.filialId != null && JG.clubes[club.filialId] && JG.clubes[club.filialId].esUsuario)) {
    JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Fichaje libre", texto: j.nombre + " (" + POS_NOMBRE[j.pos] + ", media " + j.mediaBase + ") firma por el " + club.nombre + "." });
  }
}

function ejecutarTraspaso(vendedor, comprador, jugador, coste, condiciones) {
  if (vendedor.id === comprador.id) return;   // guard: mismo club
  prensaFichaje(jugador, coste, comprador.esUsuario);   // v2.3: prensa
  try { rumorFichajeReal(jugador.id); cerrarFiltracion(jugador.id, "fichaje"); } catch (e) {}   // v2.8
  vendedor.plantilla = vendedor.plantilla.filter(id => id !== jugador.id);
  comprador.plantilla.push(jugador.id);
  jugador.clubId = comprador.id;
  jugador.sueldo = condiciones && condiciones.sueldo != null ? condiciones.sueldo
    : sueldoDesdeMedia(jugador.mediaBase, comprador.nivel, false) * 1.1;
  jugador.contrato = condiciones && condiciones.anios != null ? condiciones.anios * DIAS_ANIO
    : rndInt(3, 5) * DIAS_ANIO;
  jugador.cedidoA = null; jugador.cedidoDe = null;
  registrarMovimiento(comprador, "Fichaje de " + jugador.nombre, -coste, "fichajes");
  registrarMovimiento(vendedor, "Venta de " + jugador.nombre, coste, "ventas");
  comprador.presupuestoFichajes = Math.max(0, +(comprador.presupuestoFichajes - coste).toFixed(2));
  JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: jugador.id,
    de: vendedor.id, a: comprador.id, coste, tipo: "traspaso" });
  // si el club del usuario compra para el filial, lo notifica
  if (comprador.filialDe && JG.clubes[JG.clubUsuario] && JG.clubes[JG.clubUsuario].nombre === comprador.filialDe) {
    JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Refuerzo para el filial", texto: jugador.nombre + " ficha por el " + comprador.nombre + " por " + fmtM(coste) + "." });
  }
}

// ---- cesiones ----
function cederJugador(clubUsuarioId, jugadorId, clubDestinoId) {
  // v2.1: el destino evalúa la cesión y paga un coste negociable
  return cederJugadorNegociado(clubUsuarioId, jugadorId, clubDestinoId);
}
function listarClubesParaCesion(jugadorId) {
  const c = JG.clubes[JG.clubUsuario];
  const j = JG.jugadores[jugadorId];
  if (!c || !j) return [];
  return Object.values(JG.clubes).filter(x =>
    !x.esUsuario && x.id !== c.id && x.nivel >= c.nivel - 1 && x.nivel <= c.nivel &&
    x.plantilla.length < 26 && x.filialDe !== c.nombre);
}

// ---- IA de mercado ----
function iaFichajes() {
  if (!enVentanaFichajes()) return;
  const clubes = Object.values(JG.clubes).filter(c => !c.esUsuario);
  for (const club of clubes) {
    if (Math.random() > 0.05) continue;
    try { iaRefuerzo(club); } catch (e) { /* robustez */ }
  }
  // relleno de emergencia: clubes IA por debajo de 14 jugadores
  for (const club of clubes) {
    if (club.plantilla.length < 14) {
      try { rellenarPlantilla(club, 16); } catch (e) {}
    }
  }
}
function analizarNecesidades(club) {
  const ideal = { POR: 2, LD: 2.5, DFC: 3, LI: 2.5, MCD: 1.5, MC: 2.5, MP: 1.5, EI: 2, ED: 2, DC: 2 };
  let peor = null, gap = 0.3;
  for (const pos of POSICIONES) {
