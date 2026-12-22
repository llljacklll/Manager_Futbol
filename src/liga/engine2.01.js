  else if (ordenados[0]) { ids[0] = ordenados[0].id; usados.add(ordenados[0].id); }
  // 2) cada hueco de campo: el mejor candidato natural/secundario/afín
  for (let i = 1; i < 11; i++) {
    const h = huecos[i];
    const pos = ROL_POS[h.rol];
    const afin = ROL_AFIN[h.rol] || [];
    let cand = ordenados.find(j => !usados.has(j.id) && j.pos === pos)
      || ordenados.find(j => !usados.has(j.id) && (j.posicionesAlt || []).includes(pos))
      || ordenados.find(j => !usados.has(j.id) && afin.includes(j.pos));
    if (!cand) cand = ordenados.find(j => !usados.has(j.id));
    if (cand) { ids[i] = cand.id; usados.add(cand.id); }
  }
  // 3) emergencias: lesionados leves y canteranos
  if (ids.some(x => x == null)) {
    const lesionadosLeves = club.plantilla.map(id => JG.jugadores[id])
      .filter(j => j && j.cedidoA == null && j.lesionDias > 0 && j.lesionDias <= 5 && !usados.has(j.id))
      .sort((a, b) => b.mediaBase - a.mediaBase);
    for (const j of lesionadosLeves) {
      const ix = ids.indexOf(null);
      if (ix < 0) break;
      ids[ix] = j.id; usados.add(j.id);
    }
  }
  if (ids.some(x => x == null) && club.cantera && club.cantera.length) {
    for (const cid of club.cantera) {
      const ix = ids.indexOf(null);
      if (ix < 0) break;
      const j = JG.jugadores[cid];
      if (j && !usados.has(cid)) { ids[ix] = cid; usados.add(cid); }
    }
  }
  // 4) huecos imposibles de cubrir: rellenar con lo que quede (garantía)
  if (ids.some(x => x == null)) {
    for (let i = 0; i < 11; i++) {
      if (ids[i] != null) continue;
      const j = ordenados.find(x => !usados.has(x.id));
      if (!j) break;
      ids[i] = j.id; usados.add(j.id);
    }
  }
  const repos = {};
  ids.forEach((id, i) => {
    if (id == null) return;
    const j = JG.jugadores[id];
    if (j && j.pos !== ROL_POS[huecos[i].rol]) repos[id] = ROL_POS[huecos[i].rol];
  });
  return completarAlineacion(club, ids, huecos, repos, false, disp, ordenados);
}

// banquillo: MEJORES DISPONIBLES no usados (estructura propia, sin
// contadores compartidos con los titulares — AUD-TAC-003)
function completarAlineacion(club, ids, huecos, repos, manual, disp, ordenados) {
  const usados = new Set(ids.filter(x => x != null));
  const resto = ordenados.filter(j => !usados.has(j.id));
  const banquillo = [];
  // v4.1: banquillo que CUBRE cada puesto del once (portero + un suplente natural
  // o secundario de cada puesto distinto) para que los cambios sean siempre
  // entre jugadores del mismo puesto; el resto, los mejores sobrantes.
  const porSup = resto.find(j => j.pos === "POR");
  if (porSup) banquillo.push(porSup.id);
  const posOnce = [];
  for (const h of huecos) { const ps = ROL_POS[h.rol]; if (ps !== "POR" && !posOnce.includes(ps)) posOnce.push(ps); }
  for (const ps of posOnce) {
    const cand = resto.find(j => !banquillo.includes(j.id) && j.pos === ps)
      || resto.find(j => !banquillo.includes(j.id) && (j.posicionesAlt || []).includes(ps));
    if (cand) banquillo.push(cand.id);
  }
  for (const j of resto) {
    if (banquillo.length >= 9) break;
    if (!banquillo.includes(j.id)) banquillo.push(j.id);
  }
  return {
    once: ids, suplentes: banquillo, repos, manual,
    huecos, puestos: huecos.map(h => ROL_POS[h.rol]),
    posiciones: huecos.map(h => ({ x: h.x, y: h.y })),
  };
}

// factor por jugar fuera de posición (más fino con 10 posiciones)
function factorPosicion(j, posJugada) {
  if (!posJugada || posJugada === j.pos) return 1;
  // v3.2 (feedback usuario): la posición SECUNDARIA no penaliza — un
  // jugador rinde igual en sus posiciones naturales alternativas
  if ((j.posicionesAlt || []).includes(posJugada)) return 1;
  if (posJugada === "POR" || j.pos === "POR") return 0.55;
  if ((POS_AFIN[posJugada] || []).includes(j.pos)) return 0.97;   // afin
  const dl = Math.abs(POS_LINEA[j.pos] - POS_LINEA[posJugada]);
  return dl === 1 ? 0.88 : 0.78;
}

function fuerzaOnce(club, alin, esLocal) {
  if (!alin) alin = alineacion(club);
  const vals = alin.once.map(id => {
    const j = JG.jugadores[id];
    return mediaEfectiva(j) * factorPosicion(j, alin.repos[id]);
  });
  const media = vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : 40;
  const bonusInstal = (club.instalaciones.ciudadDeportiva.nivel - 5) * 0.3;
  return media + bonusInstal + (esLocal ? 2.2 : 0);
}
// v3: ajusteTactico() eliminado — era código muerto; la mentalidad y la
// presión actúan ahora DIRECTAMENTE en el motor (avanceRol, presionEn,
// destinoDefensor, desgaste).

// ---------- simulación de partido ----------
function poisson(lambda) {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= Math.random(); } while (p > L);
  return k - 1;
}

function simularPartido(casa, fuera, compId, etiqueta, esCopa) {
  let alinC, alinF;
  alinC = alineacion(casa); alinF = alineacion(fuera);
  // v2.0: MOTOR DE ACCIONES — el marcador es consecuencia de las jugadas.
  // Se simula UNA vez; goles, asistencias, notas y estadísticas salen de
  // las acciones. Tarjetas/lesiones/cambios se aplican luego con ritmo real.
  const acc = simularPartidoAcciones(casa, fuera, alinC, alinF);
  const gC = acc.gC, gF = acc.gF;

  const partido = {
    id: CONT._tid++, comp: compId, etiqueta, dia: JG.dia, temporada: JG.temporada,
    casa: casa.id, fuera: fuera.id, gC, gF,
    eventos: [],
    alinC, alinF,
    // v2.0: estadísticas reales del partido
    stats: acc.stats,
    // v2.0: goles con coordenadas y xG (para la crónica y el replay 2D)
    sucesos: acc.sucesos,
    // v2.1: posiciones reales por minuto para el replay realista
    snapshots: acc.snapshots,
    // v2.1: árbitro del partido
    arbitro: acc.arbitro,
  };
  if (esCopa) partido.copa = true;

  // minutajes, fatiga, tarjetas, lesiones, SUSTITUCIONES (5 en 3 ventanas)
  // v3.2 P0.1/P0.4: TODO el volcado usa el REGISTRO COMPLETO de
  // participantes del motor (titulares + entrados + sustituidos +
  // expulsados). Nada se reconstruye desde eq.jug post-cambios.
  cumplirSanciones(casa); cumplirSanciones(fuera);   // v4.2
  jugarPartidoEquipo(casa, alinC, partido, gC, gF, acc.eqC, acc.sucesos);   // v4.1: 7 args (sin registro)
  jugarPartidoEquipo(fuera, alinF, partido, gF, gC, acc.eqF, acc.sucesos);   // v4.1: 7 args (sin registro)

  // goles y asistencias ya asignados por el motor de acciones; volcar
  // los sucesos de gol a la crónica clásica con minuto coherente
  aplicarGolesDelMotor(partido, acc, casa, fuera);

  // v4.1: el motor ya no devuelve acc.registro. Los goles/asistencias de
  // carrera se vuelcan UNA sola vez desde los equipos del motor (en campo
  // + retirados: sustituidos y expulsados conservan sus stats). Las
  // tarjetas de carrera las aplica jugarPartidoEquipo v4.1 (pl.amarillas /
  // pl.roja + sanciones), así que aquí NO se duplican.
  const volcarGolesCarrera = (eq) => {
    for (const pl of (eq.jug || []).concat(eq.retirados || [])) {
      const j = JG.jugadores[pl.id];
      if (!j) continue;
      j.goles += pl.goles || 0;
      j.asist += pl.asist || 0;
      if (pl.disparos) j._dispPartido = pl.disparos;   // informativo
    }
  };
  volcarGolesCarrera(acc.eqC); volcarGolesCarrera(acc.eqF);

  // taquilla (a la caja, concepto Taquilla)
  const aforo = casa.estadio.aforo;
  // v2.0: asistencia estimada desde la fuerza del club (estrellas del once)
  const fC2 = alinC.once.length === 11
    ? alinC.once.reduce((s, id) => s + mediaEfectiva(JG.jugadores[id]), 0) / 11
    : 65;
  const asist = Math.round(aforo * clamp(0.55 + (fC2 - 60) / 100, 0.3, 0.99) * rnd(0.92, 1.0));
  const precio = [0, 45, 28, 15, 9, 6][casa.nivel] || 8;
  const taquilla = +(asist * precio / 1e6).toFixed(3);
  registrarMovimiento(casa, "Taquilla vs " + fuera.nombre, taquilla, "taquilla", true);
  partido.asistencia = asist;

  if (!esCopa && JG.tablas[compId]) {
    const rc = JG.tablas[compId][casa.id], rf = JG.tablas[compId][fuera.id];
    if (rc && rf) {
      rc.pj++; rf.pj++;
      rc.gf += gC; rc.gc += gF; rf.gf += gF; rf.gc += gC;
      if (gC > gF) { rc.pts += 3; rc.pg++; rf.pp++; }
      else if (gC < gF) { rf.pts += 3; rf.pg++; rc.pp++; }
