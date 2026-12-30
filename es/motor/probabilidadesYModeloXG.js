// FASES 3-5 — motor_partido.js (3/8). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 3/8 del motor: probabilidades núcleo (presión, pase, regate, xG, parada) y movimiento ofensivo con desmarques.
// Procede del monolítico motor_partido.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - presionEn: presión de los 3 defensores más cercanos escalada por intensidad táctica.
//   - probPase: probabilidad de acierto de pase según calidad, distancia, presión y estilo.
//   - probRegate: probabilidad de superar al defensor (regate vs entrada + ritmo).
//   - xgDisparo: xG condicionado por distancia, ángulo, presión, definición y organización rival.
//   - probParada: probabilidad de parada del portero desde xG y habilidad.
//   - lerpV: interpolación lineal entre dos puntos.
//   - limitarCampo: confinamiento al campo 3-97.
//   - avanceRol: avance de línea por rol según mentalidad.
//   - destinoAtacante: destino del jugador con balón: basculación, anchura, desmarque, apoyo.
import { CALIB } from "./arbitrajeYBaseJugador.js";
import { dist, q } from "./equiposYCambios.js";
import { clamp, rnd } from "../core/index.js";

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
  const nivelPresion = eqDef.presion == null ? 2 : eqDef.presion;
  const mult = 0.8 + nivelPresion * 0.14;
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

export { _mco, avanceRol, destinoAtacante, lerpV, limitarCampo, presionEn, probParada, probPase, probRegate, xgDisparo };
