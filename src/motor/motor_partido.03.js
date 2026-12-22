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
// ============================================================
const _ultimoPasador = new Map();
const CAB_ATAQUE = ["dc", "seg", "ei", "ed", "mp"];
const ROL_BIAS_PASE = { dc: -8, seg: -6, ei: -4, ed: -4, mp: -2, mcd: 1, mc: 2, dfc: 2, ld: 3, li: 3, carr: 3, dfcLib: 3, por: -30 };

// tiempo (s) que consume cada acción y tiempo muerto tras cada final de jugada
function segAccion(eq, base) {
  return base * (1 - (eq.ritmo - 2) * 0.07) * rnd(0.8, 1.25) * (eq._contraataque ? 0.8 : 1);
}
function muertoTras(motivo) {
  switch (motivo) {
    case "gol": return rnd(45, 70);
    case "penalti": return rnd(40, 60);
    case "falta": return rnd(16, 30);
    case "corner": return rnd(18, 28);
    case "disparo_fuera": return rnd(14, 22);
    case "parada": return rnd(8, 16);
    case "fuera_juego": return rnd(10, 18);
    case "perdida": return rnd(7, 13);
    case "despeje": return rnd(5, 11);
    case "bloqueado": return rnd(3, 8);
    default: return rnd(0, 3);
  }
}
function elegirPonderado(lista, fnPeso) {
  let tot = 0; const pesos = lista.map(x => { const p = Math.max(0.0001, fnPeso(x)); tot += p; return p; });
  let r = Math.random() * tot;
  for (let i = 0; i < lista.length; i++) { r -= pesos[i]; if (r <= 0) return lista[i]; }
  return lista[lista.length - 1];
}
function mejorLanzador(eq) {
  const c = eq.jug.filter(pl => pl.rol !== "por");
  if (!c.length) return null;
  return c.slice().sort((a, b) =>
    (q(b.attrs, b.fe, "centro") * 0.5 + q(b.attrs, b.fe, "definicion") * 0.3 + q(b.attrs, b.fe, "vision") * 0.2) -
    (q(a.attrs, a.fe, "centro") * 0.5 + q(a.attrs, a.fe, "definicion") * 0.3 + q(a.attrs, a.fe, "vision") * 0.2))[0];
}
function lanzadorPenalti(eq) {
  const c = eq.jug.filter(pl => pl.rol !== "por");
  if (!c.length) return null;
  const top = c.slice().sort((a, b) => q(b.attrs, b.fe, "definicion") - q(a.attrs, a.fe, "definicion")).slice(0, 3);
  return elegirPonderado(top, pl => Math.pow(q(pl.attrs, pl.fe, "definicion") / 60, 4));
}
// v4.1: quién remata. Antes disparaba siempre el portador (casi siempre el 9);
// ahora tira el jugador mejor situado, ponderado por rol y definición, y el
// portador cuenta como asistente.
const PESO_TIRO_ROL = { dc: 1.45, seg: 1.1, ei: 1.0, ed: 1.0, mp: 1.0, mc: 0.7, box: 0.75, org: 0.55, mcd: 0.25, carr: 0.35, ld: 0.14, li: 0.14, dfc: 0.06, dfcLib: 0.06 };
function elegirTirador(eq, portador) {
  const c = eq.jug.filter(pl => pl.rol !== "por" && pl.rol !== "lib");
  if (c.length < 2) return portador;
  const t = elegirPonderado(c, pl =>
    (PESO_TIRO_ROL[pl.rol] || 0.3) * Math.pow(q(pl.attrs, pl.fe, "definicion") / 60, 1.5) *
    (pl === portador ? CALIB.tiroPortador : 1));
  if (t !== portador) {          // el compañero aparece en la zona del remate (llegada / segunda línea)
    t.x = clamp(portador.x + rnd(-6, 6), 8, 92);
    t.y = clamp(portador.y + rnd(-3, 3), 55, 96);
  }
  return t;
}
function elegirRematador(eq, excl) {
  const c = eq.jug.filter(pl => pl.rol !== "por" && pl !== excl);
  if (!c.length) return null;
  return elegirPonderado(c, pl => Math.pow(q(pl.attrs, pl.fe, "aerial") / 55, 3) * (["dfc", "dfcLib"].includes(pl.rol) ? 1.15 : CAB_ATAQUE.includes(pl.rol) ? 1.25 : 0.8));
}
function elegirCulpable(eqDef, portador) {
  const c = eqDef.jug.filter(pl => pl.rol !== "por")
    .map(pl => ({ pl, d: dist(pl.x, pl.y, portador.x, portador.y) })).sort((a, b) => a.d - b.d).slice(0, 3);
  if (!c.length) return null;
  return elegirPonderado(c, o => (1 / (3 + o.d)) *
    (["dfc", "dfcLib", "mcd", "ld", "li"].includes(o.pl.rol) ? 1.3 : 1) *
    (o.pl.personalidad === "competitivo" ? 1.25 : 1) *
    (1.3 - q(o.pl.attrs, o.pl.fe, "entrada") / 150)).pl;
}

// ---------- tarjetas y expulsiones (v4: DENTRO del partido) ----------
function expulsar(eq, pl, min, sucesos, doble) {
  pl.roja = true; pl.rojaDoble = !!doble; pl.minSale = min;
  const ix = eq.jug.indexOf(pl);
  if (ix >= 0) eq.jug.splice(ix, 1);
  eq.retirados.push(pl); eq.rojas++;
  sucesos.push({ t: "roja", min, x: pl.x, y: pl.y, jug: pl.id, eq: eq.club.id, doble: !!doble });
  if (pl.rol === "por" && eq.jug.length) {
    // portero expulsado: entra el suplente (sacando a un jugador de campo) o improvisa un central
    const ent = eq.banquillo.find(s => !s._usado && s.j.pos === "POR");
    const sac = eq.jug.slice().sort((a, b) => mediaEfectiva(a.j) - mediaEfectiva(b.j))[0];
    if (ent && eq.cambiosHechos < eq.maxCambios && sac) {
      aplicarCambio(eq, sac, ent, min, sucesos, "portero expulsado");
      ent.rol = "por"; ent.posBase = { x: 50, y: 5 }; ent.x = 50; ent.y = 5;
    } else {
      const raro = eq.jug.filter(p => ["dfc", "dfcLib"].includes(p.rol))[0] || sac;
      raro.rol = "por"; raro.posBase = { x: 50, y: 5 };
      raro.attrs = Object.assign({}, raro.attrs, { reflejos: 38, colocacion: 38 });
    }
  }
}
function tarjetaPorFalta(eqDef, culpable, portador, min, sucesos) {
  const arb = ARBITRO.actual || { amarilla: 1 };
  let pAm = CALIB.pAmarilla * arb.amarilla;
  if (portador.y > 70) pAm *= 1.45;                 // falta táctica / ocasión
  if (eqDef.local) pAm *= 0.92;
  if (culpable.personalidad === "competitivo") pAm *= 1.15;
  if (culpable.amarillas) pAm *= 0.40;     // con amarilla, el jugador se frena y el árbitro es más permisivo
  const pRoja = (portador.y > 80 ? 0.005 : 0.0004) * arb.amarilla;
  if (Math.random() < pRoja) { expulsar(eqDef, culpable, min, sucesos, false); return; }
