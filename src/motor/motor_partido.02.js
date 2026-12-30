function xgDisparo(x, y, presion, disparador, cabeceo, eqDef) {
  const d = dist(x, y, 50, 100);
  let xg;
  if (d < 6) xg = 0.38;
  else if (d < 11) xg = 0.24;
  else if (d < 16) xg = 0.13;
  else if (d < 22) xg = 0.075;
  else if (d < 30) xg = 0.035;
  else xg = 0.015;
  if (Math.abs(x - 50) > 30 && y < 90) xg *= 0.72;
  xg *= (1 - presion * 0.42);
  const qd = q(disparador.attrs, disparador.fe, cabeceo ? "aerial" : "definicion") / 97;
  xg *= (0.72 + qd * 0.52);
  if (cabeceo) xg *= 0.72;
  // v3.1 AUD-D5: el bloque del defensor degrada la ocasión — bloque bajo
  // o replegado (mentalidad defensiva) deja disparos más lejanos y con
  // más gente delante: xG hasta -18%. Línea alta concede más, no menos.
  if (eqDef) {
    const org = ((2 - (eqDef.mentalidad ?? 2)) * 0.05) + ((2 - (eqDef.lineaDefensiva ?? 2)) * 0.04);
    xg *= clamp(1 - org, 0.80, 1.08);
  }
  return clamp(xg, 0.008, 0.55);
}
function probParada(por, xg) {
  const qp = q(por.attrs, por.fe, "colocacion") * 0.6 + q(por.attrs, por.fe, "reflejos") * 0.4;
  const skill = qp / 97;
  // parada base: incluso un disparo muy claro no es gol seguro
  const pParada = 1 - xg * (CALIB.paradaK + (1 - skill) * 1.2);
  return clamp(pParada + 0.03, 0.13, 0.975);
}

// ---------- SUBBUTEO 3.1: MOVIMIENTO INTELIGENTE ----------
// MARCO: el equipo en posesión ataca hacia y=100. Cada jugador calcula
// su DESTINO según rol, fase (ataque/defensa/transición), balón,
// mentalidad, anchura, línea defensiva y presión. No hay
// teletransporte: todos se mueven con interpolación hacia el destino.
const _mco = {   // memoria de desmarque por jugador (cooldowns)
  ruptura: new Map(), apoyo: new Map(),
};
function lerpV(a, b, t) { return a + (b - a) * t; }
function limitarCampo(x, y) {
  return { x: clamp(x, 3, 97), y: clamp(y, 3, 97) };
}
// avance de línea por rol según mentalidad (-2..2)
function avanceRol(rol, men) {
  const M = (men - 2) * 0.16;   // men 0..4 → -0.32..+0.32
  switch (rol) {
    case "dfc": case "dfcLib": return -0.34 + M;
    case "ld": case "li": return 0.14 + M * 1.3;
    case "carr": return 0.34 + M;
    case "mcd": return -0.06 + M;
    case "mc": return 0.30 + M;
    case "box": return 0.38 + M;
    case "org": return 0.24 + M;
    case "mp": return 0.46 + M;
    case "ei": case "ed": return 0.56 + M;
    case "dc": return 0.66 + M;
    case "seg": return 0.58 + M;
    default: return M;
  }
}
// destino de un ATACANTE (equipo con balón)
function destinoAtacante(pl, eq, balon) {
  const men = eq.mentalidad;                     // 0..4
  const anch = (eq.anchura - 2) * 0.06;          // -0.12..+0.12
  const rol = pl.rol;
  if (rol === "por") {
    // el portero acompaña el bloque: más alto con mentalidad alta
    return limitarCampo(lerpV(50, balon.x, 0.12), 4 + men * 1.2 + (balon.y > 60 ? 3 : 0));
  }
  let x = pl.posBase.x, y = pl.posBase.y;
  const av = avanceRol(rol, men);
  y += av * 22;
  // el bloque se inclina hacia el balón (basculación ofensiva)
  x += (balon.x - 50) * 0.14;
  y += (balon.y - 50) * 0.20;
  // anchura colectiva: extremos y carrileros abren/cierran
  if (rol === "ei" || rol === "ed" || rol === "carr" || rol === "ld" || rol === "li") {
    const lado = pl.posBase.x < 50 ? -1 : 1;
    x += lado * anch * 42;
  }
  // DESMARQUE DE RUPTURA (dc/seg/ei/ed): el atacante rompe hacia el
  // espacio cuando el balón está cerca del área; cooldown corto
  const cerca = dist(pl.x, pl.y, balon.x, balon.y);
  if ((rol === "dc" || rol === "seg") && balon.y > 60 && cerca < 40) {
    const cd = _mco.ruptura.get(pl.id) || 0;
    if (Math.random() < 0.45 && cd <= 0) {
      // ruptura: diagonal hacia el área, al lado con más espacio
      const ladoLibre = Math.abs(balon.x - 50) < 22 ? (pl.posBase.x < 50 ? -1 : 1) : (balon.x < 50 ? 1 : -1);
      x = clamp(50 + ladoLibre * rnd(8, 20), 8, 92);
      y = clamp(y + 9, 12, 95);
      _mco.ruptura.set(pl.id, 3);   // no repetir cada posesión
    }
  }
  // v4.1: LLEGADA AL ÁREA — con el balón en el último tercio, extremos, segundos
  // delanteros y centrocampistas llegadores atacan el área (antes solo el 9).
  if (balon.y > 66) {
    const prof = { ei: 0.9, ed: 0.9, seg: 0.9, mp: 0.8, box: 0.7, mc: 0.45, org: 0.3 }[rol];
    if (prof) {
      const lado = pl.posBase.x < 50 ? -1 : 1;
      const lejano = (balon.x < 50 ? 1 : -1) === lado;      // lado contrario al balón: segundo palo
      const tx = (rol === "ei" || rol === "ed") ? 50 + lado * (lejano ? 12 : 22) : 50 + lado * 8;
      const ty = (rol === "mp" || rol === "mc" || rol === "box" || rol === "org") ? 80 : 88;
      x = lerpV(x, tx, 0.65 * prof);
      y = lerpV(y, ty, 0.7 * prof);
    }
  }
  // DESMARQUE DE APOYO (mc/org/mcd cerca del portador): ofrecer línea
  if ((rol === "mc" || rol === "org" || rol === "mcd") && cerca < 26) {
    const cd = _mco.apoyo.get(pl.id) || 0;
    if (cd <= 0) {
      // acercarse al portador en ángulo (triángulo de pase)
      const ang = (pl.posBase.x < balon.x ? -1 : 1) * 0.5;
      x = lerpV(x, balon.x + ang * 14, 0.35);
      y = lerpV(y, clamp(balon.y - 7, 10, 92), 0.30);
      _mco.apoyo.set(pl.id, 2);
    }
  }
  return limitarCampo(x, y);
}
// destino de un DEFENSOR (equipo sin balón)
function destinoDefensor(pl, eq, balon) {
  const rol = pl.rol;
  if (rol === "por") {
    return limitarCampo(lerpV(50, balon.x, 0.30), clamp(97 - (100 - balon.y) * 0.05 - eq.lineaDefensiva * 0.4, 90, 98));
  }
  // forma defensiva: espejo de la base, comprimida entre balón y portería
  const defY = 100 - pl.posBase.y, defX = 100 - pl.posBase.x;
  // LÍNEA DEFENSIVA (0..4): bloque alto adelanta la línea
  const linea = (eq.lineaDefensiva - 2) * 5.5;
  // compactidad: el bloque se estrecha hacia el balón (basculación)
  const bascula = 0.24 + (eq.presion >= 3 ? 0.06 : 0);
  let x = defX * (1 - bascula * 0.9) + balon.x * (bascula * 0.9);
  let y = defY * 0.60 + balon.y * 0.40 - 4 - linea;
  // PRESIÓN: el/los más cercanos al balón saltan a presionar
  const d = dist(pl.x, pl.y, balon.x, balon.y);
  const rangoPresion = 12 + eq.presion * 5;      // baja 12, muy alta 32
  if (d < rangoPresion && rol !== "por") {
    const intensidad = 0.35 + eq.presion * 0.10;
    x = lerpV(x, balon.x, intensidad);
    y = lerpV(y, balon.y, intensidad);
  } else if (d < rangoPresion + 14) {
    // COBERTURA: el segundo más cercano cubre el espacio por dentro
    x = lerpV(x, lerpV(x, balon.x, 0.5), 0.25);
    y = lerpV(y, clamp(balon.y - 6, 8, 94), 0.22);
  }
  return limitarCampo(x, y);
}
function moverJugadores(eqAtk, eqDef, balon, dt) {
  for (const pl of eqAtk.jug) {   // v4: los enfriamientos de desmarque ahora SÍ bajan
    const r1 = _mco.ruptura.get(pl.id); if (r1 > 0) _mco.ruptura.set(pl.id, r1 - 1);
    const r2 = _mco.apoyo.get(pl.id); if (r2 > 0) _mco.apoyo.set(pl.id, r2 - 1);
  }
  for (const pl of eqAtk.jug) {
    const d = destinoAtacante(pl, eqAtk, balon);
    pl.x += (d.x - pl.x) * 0.34 * dt;
    pl.y += (d.y - pl.y) * 0.34 * dt;
  }
  for (const pl of eqDef.jug) {
    const d = destinoDefensor(pl, eqDef, balon);
    pl.x += (d.x - pl.x) * 0.30 * dt;
    pl.y += (d.y - pl.y) * 0.30 * dt;
  }
}
// voltear el marco al cambiar la posesión (físicamente nadie se mueve)
function voltearMarco(eqC, eqF, balon) {
  for (const eq of [eqC, eqF]) {
    for (const pl of eq.jug) { pl.x = 100 - pl.x; pl.y = 100 - pl.y; }
  }
  balon.x = 100 - balon.x; balon.y = 100 - balon.y;
}
// ---------- helpers de cercanía ----------
function jugadorMasCercanoExcepto(eq, x, y, excl) {
  let mejor = null, md = 1e9;
  for (const pl of eq.jug) {
    if (pl.rol === excl) continue;
    const d = dist(pl.x, pl.y, x, y);
    if (d < md) { md = d; mejor = pl; }
  }
  return mejor;
}
// receptor preferente — SUBBUTEO 3.2: puntúa LÍNEA DE PASE (¿está
// interceptada?), avance, presión sobre el receptor, distancia y
// desmarque. Pases hacia atrás permitidos para conservar.
function lineaPaseBloqueada(de, a, eqDef) {
  // muestrear el segmento: ¿hay un defensa a <7 del corredor del pase?
  const n = 5;
  for (let s = 1; s < n; s++) {
    const px = lerpV(de.x, a.x, s / n), py = lerpV(de.y, a.y, s / n);
    for (const d of eqDef.jug) {
      if (d.rol === "por") continue;
      if (dist(d.x, d.y, px, py) < 7) return true;
    }
  }
  return false;
}
function elegirReceptor(eqAtk, portador, eqDef) {
  const cands = eqAtk.jug.filter(pl => pl !== portador && pl.rol !== "por");
  if (!cands.length) return null;
  let mejor = null, ms = -1e9;
  const men = eqAtk.mentalidad;
  for (const pl of cands) {
    const d = dist(portador.x, portador.y, pl.x, pl.y);
    if (d > 46) continue;
    const vert = (eqAtk.estilo === "directo" ? 1.5 : eqAtk.estilo === "contraataque" ? 1.2 : eqAtk.estilo === "posesion" ? 0.75 : 1) * (eqAtk._contraataque ? 1.4 : 1);
    let s = (pl.y - portador.y) * CALIB.avance * vert;               // avanzar manda (según estilo)
    s += (ROL_BIAS_PASE[pl.rol] || 0) - (pl.recibidos || 0) * 0.2 - (pl === eqAtk._anterior ? 14 : 0);   // v4: el delantero no recibe 150 pases
    if (men <= 1) s -= (pl.y > 78 ? 8 : 0);                  // defensiva: menos pases al área
    if (men >= 3) s += (pl.y > 70 ? 5 : 0);                  // ofensiva: atacar el área
    if (d > 34) s -= 10;                                     // pase largo arriesgado
    s -= presionEn(eqAtk._rival, pl.x, pl.y) * 9;            // receptor presionado
    if (lineaPaseBloqueada(portador, pl, eqAtk._rival)) s -= 26;   // LÍNEA CORTADA
    s += q(pl.attrs, pl.fe, "vision") * 0.10;
    // personalidad del PASADOR: creativo ve el pase arriesgado
    if (portador.personalidad === "ambicioso" && (pl.y - portador.y) > 18) s += 4;
    s += rnd(-5, 5);
    if (s > ms) { ms = s; mejor = pl; }
  }
  return mejor;
}

// ---------- acciones ----------
// ============================================================
// MOTOR v4 — realismo: una jugada es una cadena de acciones de ~3-5 s
// (pases, regates, centros, disparos), la posesión termina por pérdida,
// falta, fuera de juego, disparo... Hay faltas, tarjetas, penaltis,
// córners con remate, fueras de juego, golpes francos, 5 cambios,
// lesiones y expulsiones DENTRO del partido.
