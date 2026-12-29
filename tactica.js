// ============================================================
// SUBBUTEO 3.0 — SISTEMA TÁCTICO v3 (auditoría AUD-TAC)
// Fuente ÚNICA de formaciones: cada hueco tiene posición, coordenadas
// (x%, y% atacando hacia y=100), rol táctico, carril y línea.
// La pantalla táctica (vistaTactica) y el motor (equipoMotor) leen
// ESTA estructura: lo que ves es lo que juega (AUD-TAC-001).
//
// Coordenadas: x=0 izquierda · y=0 portería propia · y=100 portería
// rival. Coherente con PUESTO_XY/motor anterior, pero por HUECO, no
// por puesto: dos MC de un 4-4-2 ya no se solapan (AUD-TAC-002).
// ============================================================
// v15: cabecera de documentación
// Sistema táctico v3: fuente única de las 15 formaciones con 11 huecos (x%, y%, rol), escalas de mentalidad/presión/línea/anchura/ritmo/estilo y normalización de tácticas v3.
// Contenido clave:
//   - obtenerHuecosFormacion: devuelve los 11 huecos {indice, rol, x, y, lado} de una formación.
//   - huecosFormacionValidos: valida 11 huecos, coordenadas únicas y exactamente 1 portero.
//   - posDeHueco: posición natural que cubre cada rol.
//   - nivelDe: índice 0-4 de un selector táctico (default 2, equilibrada).
//   - normalizarTacticaV3: normaliza tácticas antiguas a los 5 niveles v3 (incluye onceV3/onceManual).
"use strict";

// roles tácticos de cada hueco (determinan movimiento y decisiones)
const ROLES_TACTICOS = {
  por: "Portero", lib: "Portero-líbero", ld: "Lateral derecho", li: "Lateral izquierdo",
  dfc: "Central", dfcLib: "Central-líbero", carr: "Carrilero", mcd: "Pivote",
  mc: "Mediocentro", box: "Interior-box to box", org: "Organizador",
  mp: "Mediapunta", ei: "Extremo izquierdo", ed: "Extremo derecho",
  dc: "Delantero centro", seg: "Segundo delantero",
};
// posición natural que mejor cubre cada rol (para alineación automática)
const ROL_POS = {
  por: "POR", lib: "POR", ld: "LD", li: "LI", dfc: "DFC", dfcLib: "DFC",
  carr: "LD", mcd: "MCD", mc: "MC", box: "MC", org: "MP", mp: "MP",
  ei: "EI", ed: "ED", dc: "DC", seg: "DC",
};
// afinidad de rol→posiciones aceptables (para el relleno del once)
const ROL_AFIN = {
  lib: ["POR", "DFC"], dfcLib: ["DFC", "MCD"], carr: ["LD", "MC", "LI"],
  mcd: ["MC", "DFC"], mc: ["MCD", "MP", "EI", "ED"], box: ["MC", "MCD"],
  org: ["MP", "MC"], mp: ["MC", "EI", "ED", "DC"], ei: ["ED", "MP", "DC"],
  ed: ["EI", "MP", "DC"], dc: ["MP", "EI", "ED"], seg: ["MP", "EI", "ED"],
};

// ---------- LAS 15 FORMACIONES: 11 huecos con coordenadas ----------
// [rol, x, y] — posiciones reales de cada sistema, sin solapes.
const FORMACIONES_DATA = {
  "4-3-3": [
    ["por", 50, 5], ["ld", 84, 22], ["dfc", 64, 19], ["dfc", 36, 19], ["li", 16, 22],
    ["mcd", 50, 38], ["mc", 70, 48], ["mc", 30, 48],
    ["ed", 85, 66], ["dc", 50, 79], ["ei", 15, 66],
  ],
  "4-2-3-1": [
    ["por", 50, 5], ["ld", 84, 22], ["dfc", 64, 19], ["dfc", 36, 19], ["li", 16, 22],
    ["mcd", 62, 37], ["mcd", 38, 37],
    ["ed", 84, 60], ["mp", 50, 57], ["ei", 16, 60], ["dc", 50, 79],
  ],
  "4-4-2": [
    ["por", 50, 5], ["ld", 84, 22], ["dfc", 64, 19], ["dfc", 36, 19], ["li", 16, 22],
    ["ed", 85, 48], ["mc", 63, 47], ["mc", 37, 47], ["ei", 15, 48],
    ["dc", 61, 78], ["dc", 39, 78],
  ],
  "4-1-4-1": [
    ["por", 50, 5], ["ld", 84, 22], ["dfc", 64, 19], ["dfc", 36, 19], ["li", 16, 22],
    ["mcd", 50, 35], ["ed", 84, 52], ["mc", 62, 50], ["mc", 38, 50], ["ei", 16, 52],
    ["dc", 50, 78],
  ],
  "4-2-1-3": [
    ["por", 50, 5], ["ld", 84, 22], ["dfc", 64, 19], ["dfc", 36, 19], ["li", 16, 22],
    ["mcd", 62, 37], ["mcd", 38, 37], ["mp", 50, 55],
    ["ed", 85, 67], ["ei", 15, 67], ["dc", 50, 80],
  ],
  "4-3-1-2": [
    ["por", 50, 5], ["ld", 84, 22], ["dfc", 64, 19], ["dfc", 36, 19], ["li", 16, 22],
    ["mcd", 50, 37], ["mc", 68, 46], ["mc", 32, 46], ["mp", 50, 58],
    ["dc", 61, 78], ["dc", 39, 78],
  ],
  "4-3-2-1": [
    ["por", 50, 5], ["ld", 84, 22], ["dfc", 64, 19], ["dfc", 36, 19], ["li", 16, 22],
    ["mcd", 50, 36], ["mc", 70, 46], ["mc", 30, 46], ["mp", 64, 58], ["mp", 36, 58],
    ["dc", 50, 79],
  ],
  "4-2-2-2": [
    ["por", 50, 5], ["ld", 84, 22], ["dfc", 64, 19], ["dfc", 36, 19], ["li", 16, 22],
    ["mcd", 62, 37], ["mcd", 38, 37], ["mp", 65, 57], ["mp", 35, 57],
    ["dc", 61, 78], ["dc", 39, 78],
  ],
  "3-5-2": [
    ["por", 50, 5], ["dfc", 68, 19], ["dfc", 50, 17], ["dfc", 32, 19],
    ["carr", 88, 43], ["mc", 68, 45], ["mcd", 50, 39], ["mc", 32, 45], ["carr", 12, 43],
    ["dc", 61, 79], ["dc", 39, 79],
  ],
  "3-4-3": [
    ["por", 50, 5], ["dfc", 68, 19], ["dfc", 50, 17], ["dfc", 32, 19],
    ["carr", 88, 43], ["mc", 62, 45], ["mc", 38, 45], ["carr", 12, 43],
    ["ed", 84, 67], ["dc", 50, 80], ["ei", 16, 67],
  ],
  "3-4-2-1": [
    ["por", 50, 5], ["dfc", 68, 19], ["dfc", 50, 17], ["dfc", 32, 19],
    ["carr", 88, 43], ["mc", 62, 45], ["mc", 38, 45], ["carr", 12, 43],
    ["mp", 63, 60], ["mp", 37, 60], ["dc", 50, 80],
  ],
  "3-4-1-2": [
    ["por", 50, 5], ["dfc", 68, 19], ["dfc", 50, 17], ["dfc", 32, 19],
    ["carr", 88, 43], ["mc", 62, 45], ["mc", 38, 45], ["carr", 12, 43],
    ["mp", 50, 58], ["dc", 61, 79], ["dc", 39, 79],
  ],
  "5-3-2": [
    ["por", 50, 5], ["ld", 88, 26], ["dfc", 66, 17], ["dfc", 50, 15], ["dfc", 34, 17], ["li", 12, 26],
    ["mc", 68, 44], ["mcd", 50, 39], ["mc", 32, 44],
    ["dc", 61, 78], ["dc", 39, 78],
  ],
  "4-5-1": [
    ["por", 50, 5], ["ld", 84, 22], ["dfc", 64, 19], ["dfc", 36, 19], ["li", 16, 22],
    ["mc", 70, 46], ["mc", 50, 43], ["mc", 30, 46], ["ed", 85, 58], ["ei", 15, 58],
    ["dc", 50, 78],
  ],
  "5-4-1": [
    ["por", 50, 5], ["ld", 88, 26], ["dfc", 66, 17], ["dfc", 50, 15], ["dfc", 34, 17], ["li", 12, 26],
    ["mc", 68, 45], ["mc", 38, 45], ["ed", 84, 55], ["ei", 16, 55],
    ["dc", 50, 78],
  ],
};

// huecos de una formación: {indice, rol, x, y, lado}
function obtenerHuecosFormacion(nombre) {
  const datos = FORMACIONES_DATA[nombre] || FORMACIONES_DATA["4-3-3"];
  return datos.map(([rol, x, y], indice) => ({
    indice, rol, x, y,
    lado: x > 62 ? "d" : x < 38 ? "i" : "c",   // carril del hueco
  }));
}
// ¿duplica el mismo rol en el mismo carril? (solo informativo: las coords ya son únicas)
function huecosFormacionValidos(nombre) {
  const hs = obtenerHuecosFormacion(nombre);
  if (hs.length !== 11) return false;
  const claves = new Set();
  for (const h of hs) {
    const k = Math.round(h.x) + "," + Math.round(h.y);
    if (claves.has(k)) return false;   // dos huecos en las mismas coordenadas
    claves.add(k);
  }
  return hs.filter(h => h.rol === "por").length === 1;
}

// ---------- posición jugada de un jugador en su hueco ----------
// El hueco manda: un MC reubicado a extremo juega de extremo (con
// penalización factorPosicion). Devuelve la POSICIÓN de juego.
function posDeHueco(hueco) { return ROL_POS[hueco.rol]; }

// ---------- tácticas avanzadas (SUBBUTEO 3.3) ----------
// Mentalidad 5 niveles + presión 5 + línea defensiva + anchura + ritmo.
const MENTALIDADES_V3 = ["muy_defensiva", "defensiva", "equilibrada", "ofensiva", "muy_ofensiva"];
const PRESIONES_V3 = ["muy_baja", "baja", "media", "alta", "muy_alta"];
const LINEAS_DEF = ["muy_baja", "baja", "media", "alta", "muy_alta"];
const ANCHURAS = ["muy_estrecha", "estrecha", "equilibrada", "amplia", "muy_amplia"];
const RITMOS = ["muy_lento", "lento", "normal", "rapido", "muy_rapido"];
const ESTILOS_JUEGO = ["posesion", "equilibrado", "contraataque", "directo"];
const NIVEL_TXT = { muy_defensiva: "Muy defensiva", defensiva: "Defensiva", equilibrada: "Equilibrada", ofensiva: "Ofensiva", muy_ofensiva: "Muy ofensiva", muy_baja: "Muy baja", baja: "Baja", media: "Media", alta: "Alta", muy_alta: "Muy alta", muy_estrecha: "Muy estrecha", estrecha: "Estrecha", amplia: "Amplia", muy_amplia: "Muy amplia", muy_lento: "Muy lento", lento: "Lento", rapido: "Rápido", muy_rapido: "Muy rápido", posesion: "Posesión", contraataque: "Contraataque", directo: "Directo" };
// índice 0..4 de cada selector táctico
function nivelDe(valor, lista) {
  const ix = lista.indexOf(valor);
  return ix < 0 ? 2 : ix;   // default "equilibrada/media"
}
// normaliza tácticas de partidas antiguas (v2.x: 3 niveles) a v3 (5 niveles)
function normalizarTacticaV3(t) {
  if (!t) return null;
  const n = (viejo, lista, mapaViejo) => {
    if (lista.includes(t[viejo])) return t[viejo];
    const m = mapaViejo[t[viejo]];
    return m != null ? m : lista[2];
  };
  return {
    formacion: FORMACIONES_DATA[t.formacion] ? t.formacion : "4-3-3",
    mentalidad: n("mentalidad", MENTALIDADES_V3, { defensiva: "defensiva", equilibrada: "equilibrada", ofensiva: "ofensiva" }),
    presion: n("presion", PRESIONES_V3, { baja: "baja", media: "media", alta: "alta" }),
    lineaDefensiva: t.lineaDefensiva != null && LINEAS_DEF.includes(t.lineaDefensiva) ? t.lineaDefensiva
      : (t.mentalidad === "defensiva" ? "baja" : t.mentalidad === "ofensiva" ? "alta" : "media"),
    anchura: t.anchura != null && ANCHURAS.includes(t.anchura) ? t.anchura : "equilibrada",
    ritmo: t.ritmo != null && RITMOS.includes(t.ritmo) ? t.ritmo : "normal",
    estilo: t.estilo != null && ESTILOS_JUEGO.includes(t.estilo) ? t.estilo : "equilibrado",
    onceManual: t.onceManual != null ? t.onceManual : null,
    // v3: once con posición táctica por jugador [{id, hueco}]
    onceV3: t.onceV3 != null ? t.onceV3 : null,
    huecosCustom: Array.isArray(t.huecosCustom) && t.huecosCustom.length === 11 ? t.huecosCustom : null,
  };
}
// exporta para Node (tests)
if (typeof module !== "undefined") {
  module.exports = { FORMACIONES_DATA, obtenerHuecosFormacion, huecosFormacionValidos, ROLES_TACTICOS, ROL_POS, ROL_AFIN, MENTALIDADES_V3, PRESIONES_V3, LINEAS_DEF, ANCHURAS, RITMOS, ESTILOS_JUEGO, NIVEL_TXT, nivelDe, normalizarTacticaV3, posDeHueco };
}
