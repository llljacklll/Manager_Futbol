    const js = club.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.pos === pos && j.cedidoA == null);
    let gapPos = ideal[pos] - js.length;
    const mejor = js.sort((a, b) => b.mediaBase - a.mediaBase)[0];
    if (mejor && mejor.mediaBase < club.fuerza - 7) gapPos += 0.6;
    if (js.filter(x => x.edad >= 33).length >= 2) gapPos += 0.3;
    if (js.filter(x => x.contrato <= 60).length >= 2) gapPos += 0.3;
    if (gapPos > gap) { gap = gapPos; peor = pos; }
  }
  return peor ? { pos: peor } : null;
}
function iaRefuerzo(club) {
  const necesidad = analizarNecesidades(club);
  if (!necesidad) return;
  const pos = necesidad.pos;
  const libres = jugadoresLibres().filter(j => j.pos === pos && j.mediaBase <= club.fuerza + 3);
  if (libres.length && Math.random() < 0.6) {
    const cand = libres.sort((a, b) => b.mediaBase - a.mediaBase)[0];
    const sueldoPide = cand.sueldoPide || sueldoDesdeMedia(cand.mediaBase, club.nivel, false);
    if (sueldoPide * 1.1 < margenSalarial(club) + cand.sueldo) {
      traspasoLibre(cand, club, sueldoPide, rndInt(1, 3));
      return;
    }
  }
  const objetivo = Object.values(JG.jugadores).filter(j =>
    j.clubId != null && j.clubId > 0 && j.clubId !== club.id && j.pos === pos &&
    j.cedidoA == null && !j.canterano &&
    (j.transferible || j.contrato <= DIAS_ANIO * 0.5) &&
    j.mediaBase <= club.fuerza + 4 && j.mediaBase >= club.fuerza - 8 &&
    valorReal(j) <= presupuestoDisponible(club)
  ).sort((a, b) => b.mediaBase - a.mediaBase)[0];
  if (!objetivo) return;
  const vendedor = JG.clubes[objetivo.clubId];
  if (!vendedor) return;
  const oferta = +(valorReal(objetivo) * rnd(0.85, 1.1)).toFixed(2);
  if (oferta > presupuestoDisponible(club)) return;
  if (vendedor.esUsuario) {
    registrarOfertaRecibida(vendedor, club, objetivo, oferta);
    return;
  }
  if (vendedor.plantilla.length <= 16 && !vendedor.esUsuario) return;  // no vaciar plantillas
  if (decisionVendedor(vendedor, club, objetivo, oferta)) {
    ejecutarTraspaso(vendedor, club, objetivo, oferta, { sueldo: null, anios: null });
  }
}
function decisionVendedor(vendedor, comprador, jugador, oferta) {
  const valor = valorReal(jugador);
  let umbral = valor * 1.05;
  if (jugador.transferible) umbral *= 0.85;
  if (vendedor.nivel > comprador.nivel) umbral = Infinity;
  if (vendedor.nivel < comprador.nivel) umbral *= 1.25;
  if (jugador.mediaBase >= vendedor.fuerza + 4) umbral *= 1.6;
  if (jugador.contrato <= DIAS_ANIO * 0.5) umbral *= 0.6;
  return oferta >= umbral;
}

// ---- bandeja de ofertas recibidas ----
function registrarOfertaRecibida(vendedorUsuario, compradorIA, jugador, importe) {
  // evitar spam: máx 1 oferta por jugador mientras haya una pendiente
  if (JG.ofertasRecibidas.some(o => o.jugador === jugador.id && o.estado === "pendiente")) return;
  JG.ofertasRecibidas.push({
    id: CONT._tid++, dia: JG.dia, temporada: JG.temporada,
    clubComprador: compradorIA.id, jugador: jugador.id, importe,
    estado: "pendiente", expira: JG.dia + 30,
  });
  JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Oferta por " + jugador.nombre,
    texto: compradorIA.nombre + " ofrece " + fmtM(importe) + " por " + jugador.nombre + ". Revisa la bandeja de ofertas." });
}
function iaOfertasAUsuario() {
  const c = JG.clubes[JG.clubUsuario];
  if (!c || !enVentanaFichajes()) return;
  const candidatos = c.plantilla.map(id => JG.jugadores[id]).filter(j =>
    j && j.cedidoA == null && (j.transferible || j.contrato <= DIAS_ANIO * 0.75));
  if (!candidatos.length) return;
  const interesados = Object.values(JG.clubes).filter(x =>
    !x.esUsuario && x.id !== c.id && Math.abs(x.nivel - c.nivel) <= 1 && !x.filialDe);
  if (!interesados.length) return;
  const comprador = pick(interesados);
  const objetivo = pick(candidatos);
  const oferta = +(valorReal(objetivo) * rnd(0.9, 1.5)).toFixed(2);
  if (oferta > presupuestoDisponible(comprador)) return;
  registrarOfertaRecibida(c, comprador, objetivo, oferta);
}
function responderOferta(idOferta, aceptar) {
  const of = JG.ofertasRecibidas.find(o => o.id === idOferta);
  if (!of || of.estado !== "pendiente") return { ok: false, msg: "La oferta ya no está disponible." };
  const jugador = JG.jugadores[of.jugador];
  const vendedor = JG.clubes[JG.clubUsuario];
  const comprador = JG.clubes[of.clubComprador];
  if (!jugador || !comprador || jugador.clubId !== vendedor.id) {
    of.estado = "caducada";
    return { ok: false, msg: "La oferta ha caducado." };
  }
  if (aceptar) {
    of.estado = "aceptada";
    ejecutarTraspaso(vendedor, comprador, jugador, of.importe, { sueldo: null, anios: null });
    return { ok: true, msg: jugador.nombre + " vendido a " + comprador.nombre + " por " + fmtM(of.importe) + "." };
  }
  of.estado = "rechazada";
  // efecto moral leve
  jugador.moral = clamp(jugador.moral - 0.3, 0, 10);
  return { ok: true, msg: "Oferta rechazada. " + jugador.nombre + " sigue en el club." };
}
function iaCesiones() {
  const clubes = Object.values(JG.clubes).filter(c => !c.esUsuario);
  for (const c of clubes) {
    if (Math.random() > 0.12 || c.plantilla.length <= 18) continue;
    const cedibles = c.plantilla.map(id => JG.jugadores[id]).filter(j =>
      j && j.edad <= 21 && j.pj < 3 && j.mediaBase < c.fuerza && j.cedidoA == null);
    if (!cedibles.length) continue;
    const j = pick(cedibles);
    const destinos = Object.values(JG.clubes).filter(x =>
      !x.esUsuario && x.id !== c.id && x.nivel >= c.nivel - 1 && x.nivel <= c.nivel && x.plantilla.length < 24);
    if (!destinos.length) continue;
    const d = pick(destinos);
    c.plantilla = c.plantilla.filter(id => id !== j.id);
    d.plantilla.push(j.id);
    j.cedidoA = d.id; j.cedidoDe = c.id; j.clubId = d.id;
    JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: j.id,
      de: c.id, a: d.id, coste: 0, tipo: "cesion" });
  }
}

// ============================================================
// OJEADORE (feedback usuario): buscar jugadores para la cantera
// ============================================================
// Cada club tiene un equipo de ojeo (nivel 1-5). El usuario puede
// lanzar búsquedas por zona y posición; el ojeador encuentra
// jóvenes "año cero" (14-16 años) con potencial estimado según su
// nivel. Contratarlos cuesta una prima de formación.
function nivelOjeadores(club) {
  if (club._ojeadores == null) {
    club._ojeadores = clamp(Math.round(club.instalaciones.cantera.nivel / 2), 1, 5);
  }
  return club._ojeadores;
}
function buscarCanterano(clubUsuarioId, zona, posicion) {
  const c = JG.clubes[clubUsuarioId];
  if (!c) return { ok: false, msg: "Club no encontrado." };
  if (c.cantera.length >= 22) return { ok: false, msg: "La cantera está completa (máx. 22)." };
  // v2.1 A14: solo UNA búsqueda en curso; el informe tarda días
  if (c._busquedaEnCurso && c._busquedaEnCurso.hasta > JG.dia) {
    return { ok: false, msg: "Los ojeadores ya están rastreando " + c._busquedaEnCurso.zona + ": informe el " + fechaTexto(c._busquedaEnCurso.hasta) + "." };
  }
  const nivelOjo = nivelOjeadores(c);
  const coste = +(0.1 + nivelOjo * 0.08).toFixed(2);
  if (c.dinero < coste) return { ok: false, msg: "La búsqueda cuesta " + fmtM(coste) + " y no hay caja." };
  registrarMovimiento(c, "Ojeadores: búsqueda en " + zona, -coste, "ojeadores");
  // v2.1: la búsqueda tarda 3-6 días; el resultado llega como noticia
  c._busquedaEnCurso = { zona, posicion, hasta: JG.dia + rndInt(3, 6), nivelOjo };
  return { ok: true, pendiente: true, msg: "Los ojeadores se dispersan por " + zona + ". Volverán con el informe dentro de unos días." };
}
// resolver la búsqueda pendiente cuando llega el día (llamado desde avanzarDia)
function resolverBusquedaOjeadores() {
  const c = JG.clubes[JG.clubUsuario];
  if (!c || !c._busquedaEnCurso) return;
  const b = c._busquedaEnCurso;
  if (JG.dia < b.hasta) return;
  c._busquedaEnCurso = null;
  const nivelOjo = b.nivelOjo;
  // probabilidad de éxito según nivel
  if (Math.random() > 0.35 + nivelOjo * 0.11) {
    JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🔎 Informe de ojeadores", texto: "No han encontrado nada interesante en " + b.zona + " esta vez." });
    JG.informeOjeador = { msg: "Los ojeadores no han encontrado nada interesante en " + b.zona + " esta vez.", datos: null };
    if (typeof UI !== "undefined") UI.informeOjeador = JG.informeOjeador;
    return;
  }
  const zona = b.zona, posicion = b.posicion;
  const edad = rndInt(14, 16);
  const zonasBonus = {
    "Cataluña": 1, "Madrid": 1, "Andalucía": 1, "País Vasco": 1.2, "Galicia": 0.9,
    "C. Valenciana": 1, "Canarias": 1.1, "Extranjero": 1.3,
  };
  const bonusZona = zonasBonus[zona] || 1;
  const pos = posicion === "CUALQUIERA" ? pick(POSICIONES) : posicion;
  const media = clamp(c.fuerza - rndInt(12, 22) - (16 - edad) * 2, 34, 62);
  // potencial real oculto; el informe lo ESTIMA con margen de error
  const potencialReal = Math.round(clamp(media + rnd(6, 20) * bonusZona + nivelOjo * 0.8, media + 5, 92));
  const error = Math.max(2, 14 - nivelOjo * 2);
  const potencialEstimado = Math.round(clamp(potencialReal + rnd(-error, error), 55, 92));
  // v2.1: el joven NO pertenece al club hasta pagar la prima de formación
  const j = nuevoJugador({
    nombre: nombreAleatorio(), pos, media: Math.round(media), edad,
    valor: 0.05, sueldo: 0.01, contrato: -1, clubId: null, canterano: true,
    potencial: potencialReal,
  });
  // informe del ojeador (no se añade aún: el usuario decide)
  const encontrado = {
    id: j.id, nombre: j.nombre, pos, edad, media: j.mediaBase,
    potencialEstimado, zona, costeFichaje: +(0.15 + potencialEstimado * 0.012).toFixed(2),
  };
  const msg = "Los ojeadores han visto a un joven en " + zona + ": " + j.nombre + " (" + edad + " años, " + POS_NOMBRE[pos] + ").";
  JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🔎 ¡Hallazgo de los ojeadores!", texto: msg + " Puedes ficharlo desde la pestaña Cantera." });
  JG.informeOjeador = { msg, datos: encontrado, dia: JG.dia };
  if (typeof UI !== "undefined") UI.informeOjeador = JG.informeOjeador;
}
