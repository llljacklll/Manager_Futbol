// FASES 3-5 — motor_partido.js (4/8). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 4/8 del motor: movimiento defensivo, volteo de marco, selección de receptor/tirador y tiempos de acciones.
// Procede del monolítico motor_partido.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - destinoDefensor: forma defensiva espejo: línea, compactidad, presión y cobertura.
//   - moverJugadores: interpola posiciones de los 22 hacia sus destinos y baja cooldowns.
//   - voltearMarco: espeja todas las posiciones y el balón al cambiar la posesión.
//   - jugadorMasCercanoExcepto: jugador más cercano a un punto excluyendo un rol.
//   - lineaPaseBloqueada: muestrea el segmento de pase buscando interceptadores a <7.
//   - elegirReceptor: puntúa receptores: avance, sesgo por rol, presión, línea cortada y visión.
//   - segAccion: segundos que consume una acción según ritmo y contraataque.
//   - muertoTras: tiempo muerto tras cada final de jugada.
//   - elegirPonderado: elección aleatoria ponderada por función de peso.
//   - mejorLanzador: mejor lanzador de balón parado (centro/definición/visión).
//   - lanzadorPenalti: top-3 definidores ponderado al cuadrado.
//   - elegirTirador: quién dispara: ponderación por rol y definición; el portador pasa a asistente.
import { CALIB } from "./arbitrajeYBaseJugador.js";
import { dist, q } from "./equiposYCambios.js";
import { _mco, destinoAtacante, lerpV, limitarCampo, presionEn } from "./probabilidadesYModeloXG.js";
import { clamp, rnd } from "../core/index.js";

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

export { CAB_ATAQUE, PESO_TIRO_ROL, ROL_BIAS_PASE, _ultimoPasador, destinoDefensor, elegirPonderado, elegirReceptor, elegirTirador, jugadorMasCercanoExcepto, lanzadorPenalti, lineaPaseBloqueada, mejorLanzador, moverJugadores, muertoTras, segAccion, voltearMarco };
