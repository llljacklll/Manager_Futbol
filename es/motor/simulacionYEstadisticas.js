// FASES 3-5 — motor_partido.js (8/8). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 8/8 del motor: bucle principal del partido (90'+descuento), snapshots para replay y estadísticas/notas finales.
// Procede del monolítico motor_partido.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - simularPartidoAcciones: bucle principal del partido (90'+descuento): posesiones, snapshots, stats.
//   - resumenStats: stats de equipo (posesión, disparos, xG, pases, tarjetas) desde el motor.
//   - notasDelPartido: nota por jugador desde su participación real.
import { ARBITRO, _cacheFactor, refrescarFe, sortearArbitro } from "./arbitrajeYBaseJugador.js";
import { equipoMotor, ventanaCambios } from "./equiposYCambios.js";
import { _mco } from "./probabilidadesYModeloXG.js";
import { _ultimoPasador, moverJugadores, voltearMarco } from "./movimientoYSeleccionAcciones.js";
import { desgaste, gestionLesiones, simularPosesion } from "./posesionDesgasteYLesiones.js";
import { clamp, rnd, rndInt } from "../core/index.js";

function simularPartidoAcciones(casa, fuera, alinC, alinF) {
  _cacheFactor.clear();
  _ultimoPasador.clear();
  _mco.ruptura.clear(); _mco.apoyo.clear();
  const eqC = equipoMotor(casa, alinC, true);
  const eqF = equipoMotor(fuera, alinF, false);
  eqC._rival = eqF; eqF._rival = eqC;
  const marcador = { gC: 0, gF: 0 };
  const sucesos = [];
  const balon = { x: 50, y: 50 };
  const arbitro = sortearArbitro();
  ARBITRO.actual = arbitro;
  const snapshots = [];
  const SNAP_ON = !globalThis._SIN_SNAPSHOTS && !!(casa.esUsuario || fuera.esUsuario);   // el replay solo existe para los partidos del usuario
  const snap = (min, esCasa) => {
    if (!SNAP_ON) return;
    const vol = (x, y) => esCasa ? { x, y } : { x: 100 - x, y: 100 - y };
    const s = { min, esCasa, balon: vol(balon.x, balon.y), casa: [], fuera: [] };
    for (const pl of eqC.jug) {
      const p = vol(pl.x, pl.y);
      s.casa.push({ id: pl.id, x: p.x, y: p.y });
    }
    for (const pl of eqF.jug) {
      const p = vol(pl.x, pl.y);
      s.fuera.push({ id: pl.id, x: p.x, y: p.y });
    }
    snapshots.push(s);
  };
  // saque inicial: sorteo real
  let poseedor = Math.random() < 0.5 ? eqC : eqF;
  let segundos = 0;
  eqC.tiempoPos = 0; eqF.tiempoPos = 0;
  const DURACION = 90 * 60 + rndInt(150, 330);   // + descuento
  let ultimoMin = -1, ultimoFe = 0, guard = 0;
  while (segundos < DURACION && guard++ < 4000) {
    const minRaw = 1 + Math.floor(segundos / 60);
    const min = Math.min(90, minRaw);
    const esCasa = poseedor === eqC;
    const eqAtk = esCasa ? eqC : eqF;
    const eqDef = esCasa ? eqF : eqC;
    const n0 = sucesos.length;
    // lesiones y cambios (descanso + 3 ventanas, o por lesión)
    for (const [eq, ec] of [[eqC, true], [eqF, false]]) {
      gestionLesiones(eq, minRaw, min, sucesos);
      while (eq._ventIx < eq._vent.length && minRaw >= eq._vent[eq._ventIx]) {
        eq._ventIx++;
        ventanaCambios(eq, min, sucesos, marcador, ec);
      }
    }
    moverJugadores(eqAtk, eqDef, balon, rnd(0.8, 1.2));
    const res = simularPosesion(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa);
    eqAtk.posesiones++;
    const seg = Math.max(2, res.seg || 5);
    const total = seg + (res.muerto || 0);
    eqAtk.tiempoPos += seg;               // posesión = tiempo con el balón en juego
    segundos += total;
    desgaste(eqC, seg); desgaste(eqF, seg);
    if (minRaw > 90) for (let i = n0; i < sucesos.length; i++) if (sucesos[i].extra == null) sucesos[i].extra = minRaw - 90;
    if (minRaw - ultimoFe >= 4) { refrescarFe(eqC); refrescarFe(eqF); ultimoFe = minRaw; }
    if (min !== ultimoMin) { snap(min, esCasa); ultimoMin = min; }
    if (res.cambio) {
      poseedor = esCasa ? eqF : eqC;
      voltearMarco(eqC, eqF, balon);
    }
  }
  if (snapshots.length) snapshots.push(snapshots[snapshots.length - 1]);
  sucesos.sort((a, b) => a.min - b.min || (a.extra || 0) - (b.extra || 0));
  const totPos = eqC.posesiones + eqF.posesiones || 1;
  const stats = {
    casa: resumenStats(eqC, totPos),
    fuera: resumenStats(eqF, totPos),
  };
  ARBITRO.actual = null;
  return { gC: marcador.gC, gF: marcador.gF, sucesos, stats, eqC, eqF, snapshots, arbitro };
}


function resumenStats(eq, totPos) {
  const tt = (eq.tiempoPos || 0) + (eq._rival && eq._rival.tiempoPos || 0);
  return {
    posesion: tt > 0 ? Math.round((eq.tiempoPos || 0) / tt * 100) : Math.round(eq.posesiones / totPos * 100),
    disparos: eq.disparos, disparosPuerta: eq.disparosPuerta, bloqueados: eq.bloqueados,
    xg: +eq.xg.toFixed(2), corners: eq.corners, faltas: eq.faltas,
    pases: eq.pasesTotal, pasesOk: eq.pasesOk, centros: eq.centros,
    precision: eq.pasesTotal ? Math.round(eq.pasesOk / eq.pasesTotal * 100) : 0,
    regates: eq.regatesTotal, regatesOk: eq.regatesOk,
    entradas: eq.entradas, intercepciones: eq.intercepciones,
    paradas: eq.paradas, amarillas: eq.amarillas, rojas: eq.rojas, fuerasJuego: eq.fuerasJuego,
  };
}
// exporta las notas por jugador calculadas desde su participación

function notasDelPartido(eq, gf, gc) {
  const notas = {};
  for (const pl of eq.jug) {
    let n = pl.notaBase;
    n += pl.goles * 0.85 + pl.asist * 0.5;
    n += pl.paradas * 0.08;
    n += pl.disparosPuerta * 0.10;
    n += pl.intercepciones * 0.05 + pl.entradas * 0.03;
    if (pl.pasesTotal >= 6) n += (pl.pasesOk / pl.pasesTotal - 0.78) * 2.2;
    n += pl.balonesPerdidos * -0.06;
    if (pl.rol === "por" && gc === 0) n += 0.5;
    n += (gf - gc) * 0.12;
    n += rnd(-0.35, 0.35);
    notas[pl.id] = Math.round(clamp(n, 3, 10) * 10) / 10;
  }
  return notas;
}

export { notasDelPartido, resumenStats, simularPartidoAcciones };
