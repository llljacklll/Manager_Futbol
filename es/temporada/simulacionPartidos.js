// FASES 3-5 — engine2.js (3/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Módulo 3/19 de temporada: simulación de partido (motor + volcado a crónica), notas por jugador y minutaje/fatiga/sanciones.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - cumplirSanciones: decae 1 partido de sanción a toda la plantilla tras alinear.
//   - simularPartido: partido completo: motor de acciones + volcado de minutos/fatiga/tarjetas + taquilla + tablas.
//   - aplicarGolesDelMotor: vuelca los sucesos del motor a la crónica clásica ordenada por minuto.
//   - notaJugadorMotor: nota 3-10 del jugador desde su participación real (goles, pases, paradas, faltas).
//   - jugarPartidoEquipo: aplica minutos, desgaste, tarjetas/sanciones, nota e indicadores a cada participante.
import { simularPartidoAcciones } from "../motor/index.js";
import { CONT, JG, clamp, mediaEfectiva, rnd } from "../core/index.js";
;
import { jugarPartidoEquipo } from "./cicloDiario.js";
import { registrarMovimiento } from "./economiaDiariaYEventos.js"
import { alineacion } from "../futbol/index.js";;

function cumplirSanciones(club) {
  // v1.2 SAN-001: decae 1 partido de sanción por partido del club. Solo la
  // plantilla real (los cedidos viven en la plantilla de su club actual y
  // decaen ahí, una única vez por partido).
  for (const id of club.plantilla) {
    const j = JG.jugadores[id];
    if (j && j.sancionPartidos > 0) j.sancionPartidos--;
  }
}

function simularPartido(casa, fuera, compId, etiqueta, esCopa) {
  let alinC, alinF;
  alinC = alineacion(casa); alinF = alineacion(fuera);
  // v1.2 SAN-001: caducidad de sanciones — 1 partido jugado = 1 partido
  // de sanción cumplido. Aquí: DESPUÉS de alinear (el sancionado de hoy ya
  // quedó fuera del once) y ANTES del volcado de tarjetas (la roja de HOY
  // no se consume HOY). k partidos de sanción = k partidos perdidos.
  cumplirSanciones(casa); cumplirSanciones(fuera);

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
      else { rc.pe++; rf.pe++; rc.pts++; rf.pts++; }
    }
  }
  JG.resultados.push(partido);
  return partido;
}

// v2.0: goles y asistencias del motor → crónica clásica (eventos)

function aplicarGolesDelMotor(partido, acc, casa, fuera) {
  for (const s of acc.sucesos) {
    const base = { min: s.min, extra: s.extra, club: s.eq };
    if (s.t === "gol") {
      partido.eventos.push(Object.assign(base, {
        tipo: "gol", jug: s.jug, asist: s.asist, esCasa: s.eq === casa.id,
        x: s.x, y: s.y, xg: s.xg, tipoDisparo: s.tipo,
      }));
    } else if (s.t === "penalti") {
      partido.eventos.push(Object.assign(base, { tipo: "penalti", jug: s.jug, culpable: s.jug2 }));
    } else if (s.t === "penalti_fallado") {
      partido.eventos.push(Object.assign(base, { tipo: "penalti_fallado", jug: s.jug, xg: s.xg }));
    } else if (s.t === "gol_anulado") {
      partido.eventos.push(Object.assign(base, { tipo: "gol_anulado", jug: s.jug, det: s.det }));
    } else if (s.t === "amarilla") {
      partido.eventos.push(Object.assign(base, { tipo: "amarilla", jug: s.jug }));
    } else if (s.t === "roja") {
      partido.eventos.push(Object.assign(base, { tipo: "roja", jug: s.jug, doble: s.doble }));
    } else if (s.t === "lesion") {
      partido.eventos.push(Object.assign(base, { tipo: "lesion", jug: s.jug, detalle: s.detalle, dias: s.dias }));
    } else if (s.t === "cambio") {
      partido.eventos.push(Object.assign(base, { tipo: "cambio", jug: s.jug2, sale: s.jug, det: s.det }));
    }
  }
  partido.eventos.sort((a, b) => (a.min || 0) - (b.min || 0) || (a.extra || 0) - (b.extra || 0));
}

// v2.0: nota del jugador desde su participación real en el partido

function notaJugadorMotor(pl, gf, gc, min) {
  let n = 6.0;
  n += pl.goles * 0.85 + pl.asist * 0.5;
  n += pl.paradas * 0.10;
  n += pl.disparosPuerta * 0.08;
  n += pl.intercepciones * 0.06 + pl.entradas * 0.04;
  n += pl.regatesOk * 0.04 - (pl.regatesTotal - pl.regatesOk) * 0.05;
  if (pl.pasesTotal >= 6) n += (pl.pasesOk / pl.pasesTotal - 0.76) * 2.0;
  n -= pl.balonesPerdidos * 0.02;
  n += (pl.notaBase - 6.0) * 0.25;
  n -= pl.faltas * 0.05 + (pl.fuerasJuego || 0) * 0.05;
  n += (pl.bloqueos || 0) * 0.05 + (pl.despejes || 0) * 0.03;
  if (pl.roja) n -= 1.4;
  if (pl.j.pos === "POR" && gc === 0 && min > 30) n += 0.6;
  n += (gf - gc) * 0.10;
  n += rnd(-0.25, 0.25);
  return clamp(n, 3, 10);
}

// minutos + fatiga + tarjetas + lesiones + cambios (5 sust. en 3 ventanas + descanso)

export { aplicarGolesDelMotor, cumplirSanciones, notaJugadorMotor, simularPartido };
