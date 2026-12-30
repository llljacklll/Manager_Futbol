  rol: rol || "mc", posBase: { x: bx, y: by },
  x: bx, y: by,
  attrs: attrsMotor(j), en: j.energia, fe: factorEstado(j, j.energia),
  personalidad: j.personalidad || null,
  pasesOk: 0, pasesTotal: 0, regatesOk: 0, regatesTotal: 0,
  entradas: 0, intercepciones: 0, disparos: 0, disparosPuerta: 0,
  paradas: 0, goles: 0, asist: 0, xg: 0, centros: 0, faltas: 0, faltasRec: 0,
  balonesPerdidos: 0, notaBase: 6.0,
  rolIni: rol || null, amarillas: 0, roja: false, rojaDoble: false, lesionado: false, lesionEn: null,
  minEntra: 0, minSale: null, fuerasJuego: 0, bloqueos: 0, despejes: 0,
  };
}
// ¿está el jugador naturalmente capacitado para el rol? (para la IA de
// cambios: el suplente entra al hueco del que sale)
// factor de estado EN el partido (energía local + ventaja de campo)
function feActual(eq, pl) {
  let f = factorEstado(pl.j, pl.en) * (eq.local ? 1.018 : 0.99);
  if (pl.lesionado) f *= 0.75;
  return clamp(f, 0.62, 1.1);
}
function refrescarFe(eq) { for (const pl of eq.jug) pl.fe = feActual(eq, pl); }

// lesión EN el partido: se sortea el minuto al empezar (o al entrar el
// suplente) con el mismo riesgo que antes, pero ahora el jugador se lesiona
// de verdad en ese minuto: puede ser sustituido, juega mermado, etc.
function rollLesion(eq, pl, desdeMin) {
  if (eq._yaLesionados >= 3) { pl.lesionEn = null; return; }
  const restante = Math.max(0, 90 - desdeMin) / 90;
  const med = eq.club.instalaciones && eq.club.instalaciones.medico ? eq.club.instalaciones.medico.nivel : 1;
  const riesgo = 0.020 * (1 + (100 - pl.en) / 160) * (1 - (med - 1) * 0.03) * restante;
  pl.lesionEn = (restante > 0.05 && Math.random() < riesgo) ? rndInt(Math.max(12, desdeMin + 3), 89) : null;
}

function equipoMotor(club, alin, esLocal) {
  const t3 = normalizarTacticaV3(club.tactica);
  const huecos = obtenerHuecosFormacion(t3.formacion);
  const jug = [];
  const enOnce = new Set(alin.once);
  // 1) ONCE: cada titular al hueco i con su ROL (la misma correspondencia
  //    que muestra la pantalla táctica — AUD-TAC-001 resuelto)
  for (let i = 0; i < alin.once.length && i < 11; i++) {
    const id = alin.once[i];
    if (id == null) continue;
    const j = JG.jugadores[id];
    if (!j) continue;
    jug.push(crearJugadorMotorBase(j, huecos[i].rol, huecos[i]));
  }
  // 2) BANQUILLO: después y SIN contadores de titulares (AUD-TAC-003)
  const banquillo = [];
  if (alin.suplentes && alin.suplentes.length) {
    for (const id of alin.suplentes.slice(0, 9)) {
      const j = JG.jugadores[id];
      if (!j || enOnce.has(id)) continue;
      banquillo.push(crearJugadorMotorBase(j, null, null));
    }
  } else {
    const disp = (club.plantilla || []).map(id => JG.jugadores[id])
      .filter(j => j && !enOnce.has(j.id) && j.cedidoA == null && j.lesionDias === 0)
      .sort((a, b) => b.mediaBase - a.mediaBase).slice(0, 9);
    for (const j of disp) banquillo.push(crearJugadorMotorBase(j, null, null));
  }
  const eq = {
    club, formacion: t3.formacion, huecos, jug, banquillo, retirados: [],
    local: !!esLocal,
    cambiosHechos: 0, maxCambios: 5,           // 5 cambios (reglamento actual)
    _vent: [46, rndInt(58, 64), rndInt(69, 74), rndInt(79, 84)], _ventIx: 0,   // descanso + 3 ventanas
    mentalidad: nivelDe(t3.mentalidad, MENTALIDADES_V3),      // 0..4
    presion: nivelDe(t3.presion, PRESIONES_V3),               // 0..4
    lineaDefensiva: nivelDe(t3.lineaDefensiva, LINEAS_DEF),   // 0..4
    anchura: nivelDe(t3.anchura, ANCHURAS),                   // 0..4
    ritmo: nivelDe(t3.ritmo, RITMOS),                         // 0..4
    estilo: ESTILOS_JUEGO.includes(t3.estilo) ? t3.estilo : "equilibrado",
    posesiones: 0, tiempoPos: 0,
    xg: 0, disparos: 0, disparosPuerta: 0, bloqueados: 0, corners: 0, faltas: 0, faltasRec: 0,
    amarillas: 0, rojas: 0, fuerasJuego: 0,
    pasesOk: 0, pasesTotal: 0, centros: 0, regatesOk: 0, regatesTotal: 0,
    entradas: 0, intercepciones: 0, paradas: 0,
  };
  eq._yaLesionados = (club.plantilla || []).filter(id => JG.jugadores[id] && JG.jugadores[id].lesionDias > 0).length;
  for (const pl of eq.jug) { pl.fe = feActual(eq, pl); rollLesion(eq, pl, 0); }
  for (const pl of eq.banquillo) pl.fe = feActual(eq, pl);
  return eq;
}

// ---------- CAMBIOS (v4): 5 cambios en 3 ventanas + descanso ----------
function aplicarCambio(eq, sale, entra, min, sucesos, det) {
  entra._usado = true;
  eq.cambiosHechos++;
  entra.rol = sale.rol; entra.posBase = { x: sale.posBase.x, y: sale.posBase.y };
  entra.x = sale.x; entra.y = sale.y;
  entra.en = Math.max(entra.j.energia, 85);
  entra.minEntra = min; sale.minSale = min; entra.rolIni = sale.rol;
  entra.fe = feActual(eq, entra);
  const ix = eq.jug.indexOf(sale);
  if (ix >= 0) eq.jug[ix] = entra;
  eq.retirados.push(sale);          // sus estadísticas y goles se conservan
  rollLesion(eq, entra, min);
  sucesos.push({ t: "cambio", min, x: sale.x, y: sale.y, jug: sale.id, jug2: entra.id, eq: eq.club.id, det: det || "táctico", rol: sale.rol });
}
// v4.1: un cambio es SIEMPRE entre jugadores del mismo puesto (el que entra
// juega de lo mismo —natural o secundario— que el que sale). Solo en caso de
// lesión/expulsión de portero y si no hay nadie de ese puesto se admite un afín.
function mismoPuesto(j, pos) { return j.pos === pos || (j.posicionesAlt || []).includes(pos); }
function elegirEntrante(eq, sale, permitirAfin) {
  const posNec = ROL_POS[sale.rol];
  const buscar = (estricto) => {
    let mejor = null, ms = -1e9;
    for (const s of eq.banquillo) {
      if (s._usado) continue;
      if ((sale.rol === "por") !== (s.j.pos === "POR")) continue;      // porteros solo por porteros
      if (estricto) { if (!mismoPuesto(s.j, posNec) && !mismoPuesto(s.j, sale.j.pos)) continue; }
      else if (factorPosicion(s.j, posNec) < 0.85) continue;
      const sc = mediaEfectiva(s.j) * factorPosicion(s.j, posNec) + rnd(-1.5, 1.5);
      if (sc > ms) { ms = sc; mejor = s; }
    }
    return mejor;
  };
  return buscar(true) || (permitirAfin ? buscar(false) : null);
}
function cambioPorLesion(eq, pl, min, sucesos) {
  if (eq.cambiosHechos >= eq.maxCambios) return;
  const ent = elegirEntrante(eq, pl, true);
  if (ent) aplicarCambio(eq, pl, ent, min, sucesos, "lesión");
}
function ventanaCambios(eq, min, sucesos, marcador, esCasa) {
  const dif = esCasa ? marcador.gC - marcador.gF : marcador.gF - marcador.gC;
  const ofensivos = ["dc", "seg", "ei", "ed", "mp"], defensivos = ["dfc", "dfcLib", "mcd", "ld", "li"];
  const tarde = min >= 55;
  let hechos = 0;
  while (eq.cambiosHechos < eq.maxCambios && hechos < 3) {
    let peor = null, ps = 0;
    for (const pl of eq.jug) {
      if (pl.rol === "por" || pl._sinRelevo) continue;
      let s = (84 - pl.en) * 0.9;                                    // cansancio
      if (tarde) s += 3.5;                                           // rotación habitual desde la hora de juego
      if (pl.amarillas) s += 7;                                      // amonestado: riesgo de roja
      if (pl.lesionado) s += 40;
      if (dif < 0 && tarde && defensivos.includes(pl.rol)) s += 5;   // perdiendo: más ataque
      if (dif > 0 && min >= 72 && ofensivos.includes(pl.rol)) s += 5; // ganando: cerrar el partido
      s += (74 - mediaEfectiva(pl.j)) * 0.15 + rnd(-3, 3);           // rendimiento flojo
      if (s > ps) { ps = s; peor = pl; }
    }
    if (!peor || ps < 9) break;
    const ent = elegirEntrante(eq, peor, false);
    if (!ent) { peor._sinRelevo = true; continue; }
    aplicarCambio(eq, peor, ent, min, sucesos, peor.lesionado ? "lesión" : (peor.en < 70 ? "cansancio" : "táctico"));
    hechos++;
  }
}
// ¿pueden cubrirse mutuamente? (misma posición natural o secundaria)
function esPosicionCompatible(a, b) {
  const posA = [a.pos].concat(a.posicionesAlt || []);
  return posA.includes(b.pos) || [b.pos].concat(b.posicionesAlt || []).includes(a.pos);
}

// ---------- utilidades ----------
function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }
function q(attrs, fe, clave) { return attrs[clave] * fe; }

// presión sobre el portador en (x,y) — SUBBUTEO 3.3: los 3 más cercanos
// + INTENSIDAD de la presión táctica (0..4) como multiplicador colectivo
function presionEn(eqDef, x, y) {
  // los 3 defensores más cercanos (sin ordenar el array completo)
  let a1 = null, a2 = null, a3 = null, d1 = 1e9, d2 = 1e9, d3 = 1e9;
  const jg = eqDef.jug;
  for (let i = 0; i < jg.length; i++) {
    const pl = jg[i];
    const d = Math.hypot(pl.x - x, pl.y - y);
    if (d < d1) { a3 = a2; d3 = d2; a2 = a1; d2 = d1; a1 = pl; d1 = d; }
    else if (d < d2) { a3 = a2; d3 = d2; a2 = pl; d2 = d; }
    else if (d < d3) { a3 = pl; d3 = d; }
  }
  let p = 0;
  for (let k = 0; k < 3; k++) {
    const pl = k === 0 ? a1 : k === 1 ? a2 : a3, d = k === 0 ? d1 : k === 1 ? d2 : d3;
    if (!pl) continue;
    const calidad = q(pl.attrs, pl.fe, pl.rol === "por" ? "reflejos" : "entrada") / 97;
    const trab = pl.personalidad === "trabajador" || pl.personalidad === "competitivo" ? 1.15 : 1;
    if (d < 9) p += 0.55 * calidad * trab;
    else if (d < 16) p += 0.30 * calidad * trab;
    else if (d < 26) p += 0.12 * calidad * trab;
  }
  // presión táctica: 0.8 (muy baja) → 1.35 (muy alta)
  const mult = 0.8 + (eqDef.presion || 2) * 0.14;
  return clamp(p * mult, 0, 0.95);
}

function probPase(pasador, receptor, presion, eq) {
  const qp = q(pasador.attrs, pasador.fe, "pase") / 97;
  const d = dist(pasador.x, pasador.y, receptor.x, receptor.y);
  const penalDist = d > 45 ? 0.10 : d > 30 ? 0.05 : 0;
  const est = eq && eq.estilo === "posesion" ? 0.02 : eq && eq.estilo === "directo" ? -0.03 : 0;
  // v4: la calidad del pasador separa mucho más (Barça ~89% vs Getafe ~75% de precisión)
  return clamp(CALIB.paseBase + qp * CALIB.paseK - presion * CALIB.pasePres - penalDist + est, 0.10, 0.985);
}
function probRegate(atacante, defensor) {
  const qa = q(atacante.attrs, atacante.fe, "regate") / 97;
  const qd = q(defensor.attrs, defensor.fe, "entrada") / 97;
  const rit = (atacante.attrs.ritmo - defensor.attrs.ritmo) / 400;
  return clamp(0.44 + (qa - qd) * 0.55 + rit, 0.12, 0.92);
}
// xG condicionado: distancia, ángulo, presión, calidad, tipo
