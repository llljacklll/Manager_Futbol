// FASES 3-5 — motor_partido.js (1/8). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 1/8 del motor: árbitros con criterio, penalti, calibración CALIB, atributos por posición y constructor base del jugador del motor.
// Procede del monolítico motor_partido.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - sortearArbitro: sortea árbitro con criterio permisivo/equilibrado/estricto (multiplicadores).
//   - ejecutarPenalti: resuelve un penalti (xG por definición y portero) y registra suceso.
//   - attrsMotor: atributos extendidos por posición (visión, centro, definición, colocación...).
//   - factorEstado: multiplicador 0.78-1.06 por energía, forma, ritmo, confianza y moral.
//   - factorEstadoC: versión cacheada por id de jugador.
//   - crearJugadorMotorBase: estado del jugador en el partido (energía, fe, stats, coordenadas).
//   - feActual: factor de estado en partido (localía +1.8%, lesionado ×0.75).
//   - refrescarFe: recalcula fe de todos los jugadores del equipo.
import { q } from "./equiposYCambios.js";
import { clamp, moralPct, pick } from "../core/index.js";
;

// ============================================================
// MOTOR DE PARTIDOS v2.0 "SUBBUTEO" — simulación por acciones
// El marcador es CONSECUENCIA de las acciones, no un sorteo previo.
//
// · El campo tiene zonas; los jugadores se mueven de forma continua
//   según balón, posesión y formación.
// · Cada posesión es una secuencia de decisiones (pase, conducción,
//   regate, centro, disparo) con probabilidad condicionada por la
//   situación: distancia, ángulo, presión, calidad, fatiga, portero.
// · Las estadísticas (posesión, disparos, xG, pases, entradas...)
//   salen del propio partido, acción a acción.
// · La simulación genera una SECUENCIA de sucesos con tiempos y
//   coordenadas; la animación 2D solo REPRODUCE esa secuencia.
//   Ver el partido o simularlo rápido da el MISMO resultado.
// ============================================================
// ---------- ÁRBITROS v2.1 B1 ----------
// Cada partido tiene un árbitro con criterio: permisivo (deja jugar,
// pocas tarjetas), equilibrado o estricto (más faltas, más tarjetas).
const ARBITROS = [
  "Mateu Feijóo", "Ricardo Vargas", "Javier Iglesias", "César Soto",
  "Aitor Delgado", "Guillermo Cuadra", "Pablo Moreno", "Sergio Ruiz",
  "Ismael Torres", "Adrián Castaño",
];

function sortearArbitro() {
  const r = Math.random();
  const criterio = r < 0.3 ? "permisivo" : r < 0.72 ? "equilibrado" : "estricto";
  return {
    nombre: pick(ARBITROS),
    criterio,
    falta: criterio === "permisivo" ? 0.75 : criterio === "estricto" ? 1.3 : 1,
    amarilla: criterio === "permisivo" ? 0.7 : criterio === "estricto" ? 1.4 : 1,
    penal: criterio === "permisivo" ? 0.5 : criterio === "estricto" ? 1.3 : 1,
  };
}
// v2.1 B1: penalti — xG 0.76 base, definición y portero deciden

function ejecutarPenalti(eqAtk, eqDef, lanzador, min, sucesos, marcador, esCasa) {
  const por = eqDef.jug.find(pl => pl.rol === "por");
  const qd = q(lanzador.attrs, lanzador.fe, "definicion") / 97;
  let xg = 0.76 * (0.85 + qd * 0.3);
  if (por) {
    const qp = (q(por.attrs, por.fe, "reflejos") * 0.6 + q(por.attrs, por.fe, "colocacion") * 0.4) / 97;
    xg *= clamp(1.12 - qp * 0.25, 0.85, 1.05);
  }
  xg = clamp(xg, 0.6, 0.92);
  lanzador.disparos++; eqAtk.disparos++;
  lanzador.disparosPuerta++; eqAtk.disparosPuerta++;
  lanzador.xg += xg; eqAtk.xg += xg;
  if (Math.random() < xg) {
    lanzador.goles++;
    lanzador.notaBase += 1.0;
    if (esCasa) marcador.gC++; else marcador.gF++;
    sucesos.push({ t: "gol", min, x: 50, y: 92, jug: lanzador.id, asist: null, eq: eqAtk.club.id, xg: +xg.toFixed(2), tipo: "penalti" });
  } else {
    if (por) { por.paradas++; eqDef.paradas++; por.notaBase += 0.5; }
    sucesos.push({ t: "penalti_fallado", min, x: 50, y: 92, jug: lanzador.id, eq: eqAtk.club.id, xg: +xg.toFixed(2) });
  }
}

// parámetros calibrados (calibrar_motor.js los ajusta)

const CALIB = {"pDisparoCerca":0.17,"pDisparoMedia":0.04,"pDisparoLejos":0.006,"aPuertaBase":0.1771,"aPuertaXg":0.85,"paradaK":1.9,"convXg":1.62,"accionesMax":22,"pAmarilla":0.125,"pRemateCorner":0.2,"pBloqueo":0.34,"pCornerBloqueo":0.55,"pCornerParada":0.32,"pFalta":0.0125,"fAreaFalta":0.01,"pFaltaAtk":0.003,"pCentro":0.06,"pRegate":0.09,"pFueraJuego":0.04,"pPerdidaFuera":0.3,"pPerdidaInterc":0.15,"pPerdidaEntrada":0.1,"paseBase":0.5,"paseK":0.55,"pasePres":0.16,"avance":0.2,"tiroPortador":1.0,"tiroRadio":42};

// ---------- atributos extendidos por posición ----------
// Los attrs base dependen de la posición (un LD no tiene "tiro" en
// PESOS_MEDIA): usar valores por defecto para lo que falte.

function attrsMotor(j) {
  const a = j.attrs || {};
  const g = (k, d) => (a[k] != null ? a[k] : d);
  const por = j.pos === "POR";
  const ritmo = g("ritmo", 55), pase = g("pase", 45), regate = g("regate", 45),
        tiro = g("tiro", 45), defensa = g("defensa", 45), fisico = g("fisico", 60),
        reflejos = g("reflejos", 45);
  return {
    ritmo, pase, regate, tiro, defensa, fisico, reflejos,
    vision: clamp((pase * 2 + regate) / 3, 20, 97),
    centro: clamp((pase + regate) / 2 + (por ? -30 : 0), 20, 97),
    definicion: clamp(tiro * 0.7 + regate * 0.3, 20, 97),
    colocacion: por ? clamp(reflejos * 0.6 + defensa * 0.4, 20, 97) : 40,
    reflejos: por ? reflejos : 40,
    entrada: clamp(defensa * 0.75 + fisico * 0.25, 20, 97),
    intercepcion: clamp(defensa * 0.6 + pase * 0.4, 20, 97),
    aerial: clamp(fisico * 0.7 + tiro * 0.3, 20, 97),
  };
}

// efecto del estado (energía, forma, ritmo, confianza, moral) sobre
// el rendimiento: multiplicador 0.78-1.06

function factorEstado(j, en) {
  const E = en != null ? en : j.energia;
  const cansancio = 1 - (100 - E) / 100 * 0.16;
  const forma = 0.94 + (j.forma != null ? j.forma : 50) / 100 * 0.12;
  const ritmox = 0.95 + (j.ritmoComp != null ? j.ritmoComp : 50) / 100 * 0.10;
  const conf = 0.95 + (j.confianza != null ? j.confianza : 50) / 100 * 0.10;
  const moralPct = j.moralPct != null ? j.moralPct : (j.moral || 5) * 10;
  const mor = 0.97 + moralPct / 100 * 0.06;
  return clamp(cansancio * forma * ritmox * conf * mor, 0.78, 1.06);
}

const _cacheFactor = new Map();

const ARBITRO = { actual: null };   // v3.3: contenedor (migración ES); árbitro del partido en curso (v2.1)

function factorEstadoC(j) {
  let f = _cacheFactor.get(j.id);
  if (f == null) { f = factorEstado(j); _cacheFactor.set(j.id, f); }
  return f;
}

// ---------- zonas ----------

const ZONA = {
  AREA_PROP: "área propia", DEFENSA: "zona defensiva",
  MEDIO_PRO: "medio campo propio", MEDIO_RIV: "medio campo rival",
  CREACION: "zona de creación", AREA_RIV: "área rival",
};
// ============================================================
// SUBBUTEO 3.0 — el motor usa los HUECOS de FORMACIONES_DATA
// (tactica.js): posición, rol y coordenadas de cada jugador son los
// mismos que dibuja la pantalla táctica. Las variantes por contador
// (MC2, DFC_ext...) desaparecen: cada hueco YA tiene sus coords.
// ============================================================
// ---------- estado de un equipo en el partido ----------
// v4: cada jugador del motor lleva su PROPIA energía (en) para no tocar la
// del jugador real durante el partido (antes se descontaba dos veces) y su
// factor de estado (fe) se REFRESCA cada pocos minutos (antes quedaba
// congelado con la energía del minuto 0 y el cansancio no influía).

function crearJugadorMotorBase(j, rol, hueco) {
  const bx = hueco ? hueco.x : 50, by = hueco ? hueco.y : 45;
  return {
  id: j.id, j,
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

export { ARBITRO, ARBITROS, CALIB, ZONA, _cacheFactor, attrsMotor, crearJugadorMotorBase, ejecutarPenalti, factorEstado, factorEstadoC, feActual, refrescarFe, sortearArbitro };
