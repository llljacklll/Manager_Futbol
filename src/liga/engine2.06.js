function ficharCanteranoEncontrado(clubUsuarioId, informeId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[informeId];
  if (!c || !j) return { ok: false, msg: "El informe ha caducado." };
  // v2.1: caduca si el informe tiene más de 30 días o el joven ya fichó
  const inf = JG.informeOjeador;
  if (inf && inf.dia != null && JG.dia - inf.dia > 30) return { ok: false, msg: "El informe ha caducado: han pasado " + (JG.dia - inf.dia) + " días." };
  if (j.clubId != null) return { ok: false, msg: "El informe ha caducado." };
  if (c.cantera.length >= 22) return { ok: false, msg: "La cantera está completa." };
  const coste = +(0.15 + j.potencial * 0.012).toFixed(2);
  if (c.dinero < coste) return { ok: false, msg: "La prima de formación cuesta " + fmtM(coste) + "." };
  registrarMovimiento(c, "Prima de formación: " + j.nombre, -coste, "cantera");
  c.cantera.push(j.id);
  j.clubId = c.id;
  j.canterano = true;
  j.contrato = -1;
  return { ok: true, msg: j.nombre + " se incorpora a la cantera por " + fmtM(coste) + " de prima de formación." };
}

// ============================================================
// CANTERA: generación periódica y promoción
// ============================================================
function eventoCantera() {
  for (const c of Object.values(JG.clubes)) {
    const maxCanteranos = 12 + Math.round(c.instalaciones.cantera.nivel / 2);
    if (c.cantera.length < maxCanteranos && Math.random() < 0.5) {
      const edad = rndInt(14, 16);
      const pos = pick(POSICIONES);
      const media = clamp(c.fuerza - rndInt(10, 20) - (17 - edad) * 2, 35, 66);
      const j = nuevoJugador({
        pos, media: Math.round(media), edad, valor: 0.05, sueldo: 0.01, contrato: -1,
        clubId: c.id, canterano: true,
        potencial: Math.round(clamp(media + rnd(4, 14) + c.instalaciones.cantera.nivel * 0.6, media + 4, 92)),
      });
      c.cantera.push(j.id);
    }
  }
}

// ============================================================
// COPA DEL REY (días fijos por ronda, con byes)
// ============================================================
const COPA_FASES = [
  { nombre: "1ª eliminatoria", dia: 40 },
  { nombre: "2ª eliminatoria", dia: 62 },
  { nombre: "Dieciseisavos", dia: 92 },
  { nombre: "Octavos de final", dia: 130 },
  { nombre: "Cuartos de final", dia: 175 },
  { nombre: "Semifinales", dia: 215 },
  { nombre: "Final", dia: 260 },
];
function iniciarCopa() {
  const l1 = Object.values(JG.clubes).filter(c => c.comp === "L1" && !c.filialDe);
  const l2 = Object.values(JG.clubes).filter(c => c.comp === "L2" && !c.filialDe);
  const r1 = Object.values(JG.clubes).filter(c => (c.comp === "R1G1" || c.comp === "R1G2") && !c.filialDe)
    .sort((a, b) => b.fuerza - a.fuerza).slice(0, 14);
  const participantes = [...l1, ...l2, ...r1];
  for (let i = participantes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [participantes[i], participantes[j]] = [participantes[j], participantes[i]];
  }
  const cruces = [];
  for (let i = 0; i + 1 < participantes.length; i += 2) cruces.push([participantes[i].id, participantes[i + 1].id]);
  JG.copa = { temporada: JG.temporada, fase: 0, cruces, historial: [] };
}
// v2.3: goleador plausible para los goles de prórroga de copa
function goleadorDe(partido, clubId) {
  const golPrev = partido.eventos.find(e => e.tipo === "gol" && e.club === clubId && e.jug != null);
  if (golPrev) return golPrev.jug;
  const c = JG.clubes[clubId];
  if (!c) return null;
  const dels = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null && (j.pos === "DC" || j.pos === "EI" || j.pos === "ED"));
  return dels.length ? pick(dels).id : c.plantilla[0];
}
function jugarCopaSiToca() {
  if (!JG.copa) return;
  const fase = COPA_FASES[JG.copa.fase];
  if (!fase || JG.dia !== fase.dia) return;
  const resultados = [];
  for (const cruce of JG.copa.cruces) {
    const c = JG.clubes[cruce[0]], f = cruce[1] != null ? JG.clubes[cruce[1]] : null;
    if (!f) { resultados.push({ casa: c.id, fuera: null, gC: null, gF: null, ganador: c.id, det: " (bye)" }); continue; }
    const partido = simularPartido(c, f, "COPA", fase.nombre, true);
    let ganador = partido.gC > partido.gF ? c.id : partido.gF > partido.gC ? f.id : null;
    let det = "";
    if (ganador === null) {
      const gPrC = poisson(0.35), gPrF = poisson(0.35);
      if (gPrC !== gPrF) {
        ganador = gPrC > gPrF ? c.id : f.id; det = " (prórroga)";
        partido.gC += gPrC; partido.gF += gPrF;
        // v2.3: los goles de prórroga también van a la crónica (min 91-120)
        for (let g = 0; g < gPrC; g++) partido.eventos.push({ tipo: "gol", min: rndInt(91, 120), jug: goleadorDe(partido, c.id), asist: null, club: c.id, esCasa: true, xg: 0.15, tipoDisparo: "cabeza", prorroga: true });
        for (let g = 0; g < gPrF; g++) partido.eventos.push({ tipo: "gol", min: rndInt(91, 120), jug: goleadorDe(partido, f.id), asist: null, club: f.id, esCasa: false, xg: 0.15, tipoDisparo: "cabeza", prorroga: true });
      }
      else {
        ganador = Math.random() < (0.5 + (fuerzaOnce(c, null, true) - fuerzaOnce(f, null, false)) * 0.005) ? c.id : f.id;
        det = " (penaltis)";
      }
    }
    resultados.push({ casa: c.id, fuera: f.id, gC: partido.gC, gF: partido.gF, ganador, det });
  }
  JG.copa.historial.push({ fase: fase.nombre, resultados });
  const clasificados = resultados.map(r => r.ganador);
  if (clasificados.length === 1) {
    const campeon = JG.clubes[clasificados[0]];
    campeon.palmares.push({ temporada: JG.temporada, titulo: "Copa del Rey" });
    JG.copa.campeon = campeon.id;
    registrarMovimiento(campeon, "Premio: campeón de Copa", 12, "copa");
    JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🏆 " + campeon.nombre + ", campeón de Copa",
      texto: campeon.nombre + " ha ganado la Copa del Rey de la temporada " + nombreTemporada(JG.temporada) + "." });
    JG.supercopaPendiente = true;
  } else {
    const nuevosCruces = [];
    for (let i = 0; i + 1 < clasificados.length; i += 2) nuevosCruces.push([clasificados[i], clasificados[i + 1]]);
    if (clasificados.length % 2 === 1) nuevosCruces.push([clasificados[clasificados.length - 1], null]);
    JG.copa.cruces = nuevosCruces;
    JG.copa.fase++;
  }
  for (const id of clasificados) {
    if (id != null && JG.clubes[id]) registrarMovimiento(JG.clubes[id], "Premio ronda de Copa", 0.8, "copa");
  }
}
function jugarSupercopaSiToca() {
  if (!JG.supercopaPendiente || JG.dia !== 285) return;
  const campeonLiga = JG.campeonLiga ? JG.clubes[JG.campeonLiga] : null;
  const campeonCopa = JG.copa && JG.copa.campeon ? JG.clubes[JG.copa.campeon] : null;
  let A = campeonLiga, B = campeonCopa;
  if (!A || !B) { JG.supercopaPendiente = false; return; }
  if (A.id === B.id) {
    B = JG.clubes[JG.subcampeonLiga];
    if (!B) { JG.supercopaPendiente = false; return; }
  }
  const p = simularPartido(A, B, "SUPERCOPA", "Supercopa", true);
  let ganador = p.gC > p.gF ? A : p.gF > p.gC ? B : null;
  if (!ganador) {
    const gPr = [poisson(0.35), poisson(0.35)];
    ganador = gPr[0] !== gPr[1] ? (gPr[0] > gPr[1] ? A : B) : (Math.random() < 0.5 ? A : B);
  }
  ganador.palmares.push({ temporada: JG.temporada, titulo: "Supercopa de España" });
  registrarMovimiento(ganador, "Premio Supercopa", 8, "copa");
  JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🏆 " + ganador.nombre + ", campeón de la Supercopa", texto: ganador.nombre + " gana la Supercopa de España " + nombreTemporada(JG.temporada) + "." });
  JG.supercopaPendiente = false;
  JG.supercopa = { a: A.id, b: B.id, ganador: ganador.id };
}

// ============================================================
// FIN DE TEMPORADA
// ============================================================
const DIAS_TEMPORADA = 300;
function clasificacion(compId) {
  const t = JG.tablas[compId];
  if (!t) return [];
  return Object.values(t).sort((a, b) =>
    b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf || a.nombre.localeCompare(b.nombre));
}
function playoffEliminar(pares) {
  const ganadores = [];
  for (const [aId, bId] of pares) {
    const A = JG.clubes[aId], B = JG.clubes[bId];
    if (!A || !B) { if (A) ganadores.push(aId); else if (B) ganadores.push(bId); continue; }
    const ida = simularPartido(A, B, "PLAYOFF", "Semifinal ida", true);
    const vuelta = simularPartido(B, A, "PLAYOFF", "Semifinal vuelta", true);
    const golA = ida.gC + vuelta.gF, golB = ida.gF + vuelta.gC;
    let ganador = golA > golB ? aId : golB > golA ? bId : null, det = "";
    if (ganador === null) {
      const gPrA = poisson(0.3), gPrB = poisson(0.35);
      if (gPrA !== gPrB) { ganador = gPrA > gPrB ? aId : bId; det = " (prórroga)"; }
      else { ganador = Math.random() < 0.5 ? aId : bId; det = " (penaltis)"; }
    }
    JG.resultadosPlayoff.push({ a: aId, b: bId, ida: [ida.gC, ida.gF], vuelta: [vuelta.gC, vuelta.gF], ganador, det });
    ganadores.push(ganador);
  }
  return ganadores;
}
function playoffTorneo(candidatos, nGanadores) {
  let ronda = candidatos.filter(c => c != null);
  let guard = 0;
  while (ronda.length > nGanadores && guard++ < 10) {
    const pares = [];
    for (let i = 0; i + 1 < ronda.length; i += 2) pares.push([ronda[i], ronda[i + 1]]);
    const gan = playoffEliminar(pares);
    if (ronda.length % 2 === 1) gan.push(ronda[ronda.length - 1]);
    ronda = gan;
  }
  return ronda.slice(0, nGanadores);
}

function finDeTemporada() {
  const resumen = { temporada: JG.temporada, movimientos: [], titulos: [], variaciones: [], premios: null };
  evolucionPeriodistas();   // v2.7: la prensa también vive el verano
  rumoresFinTemporada();    // v2.8: el mercado de rumores se renueva
  // higiene de plantillas: sin duplicados dentro de un mismo club
  for (const c of Object.values(JG.clubes)) {
    const vistos = new Set();
    c.plantilla = c.plantilla.filter(id => {
      if (vistos.has(id)) return false;
      vistos.add(id);
      return true;
    });
  }
  for (const comp of COMPETICIONES) {
    const orden = clasificacion(comp.id);
    if (orden.length) {
