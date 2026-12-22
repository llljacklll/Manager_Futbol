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
function jugarPartidoEquipo(club, alin, partido, gf, gc, eqMotor, sucesosMotor) {
  const ganado = gf > gc, empatado = gf === gc;
  const resPartido = ganado ? "ganado" : empatado ? "empatado" : "perdido";
  // v4: TODO sale del motor — participantes reales (titulares, suplentes que
  // entraron, sustituidos y expulsados), minutos exactos, tarjetas y lesiones
  // ocurridas DENTRO del partido (antes se sorteaban aparte y sin relación).
  const part = [];
  const vistos = new Set();
  if (eqMotor) {
    for (const pl of eqMotor.jug.concat(eqMotor.retirados || [])) {
      if (vistos.has(pl.id)) continue;
      vistos.add(pl.id);
      const ini = pl.minEntra || 0, fin = pl.minSale != null ? pl.minSale : 90;
      part.push({ pl, j: pl.j, min: Math.max(1, fin - ini) });
    }
  } else {
    for (const id of alin.once) { const j = JG.jugadores[id]; if (j) part.push({ pl: null, j, min: 90 }); }
  }
  const lineas = [];
  for (const { pl, j, min } of part) {
    j.pj++;
    j.minutos += min;
    j._ultimoPartidoDia = JG.dia;
    const coste = min * (0.34 + (club.tactica.presion === "alta" ? 0.07 : 0)) * rnd(0.9, 1.1);
    j.energia = clamp(j.energia - coste, 5, 100);
    if (pl) {
      if (pl.amarillas) j.tarjetasA += pl.amarillas;
      if (pl.roja) {
        j.tarjetasR++;
        j.sancionPartidos = Math.max(j.sancionPartidos, pl.rojaDoble ? 1 : rndInt(1, 3));
      } else if (pl.amarillas && j.tarjetasA % 5 === 0) {
        j.sancionPartidos = Math.max(j.sancionPartidos, 1);   // ciclo de 5 amarillas
      }
    }
    let notaFinal;
    if (pl) notaFinal = notaJugadorMotor(pl, gf, gc, min);
    else {
      notaFinal = (ganado ? 6.6 : empatado ? 6.2 : 5.8) + rnd(-0.7, 0.8) + (mediaEfectiva(j) - 75) * 0.012;
    }
    const notaRed = Math.round(clamp(notaFinal, 3, 10) * 10) / 10;
    j.notas.push(notaRed);
    j.notaMedia = j.notas.reduce((a, b) => a + b, 0) / j.notas.length;
    indicadoresTrasPartido(j, notaFinal, gf, gc, min, resPartido);
    if (pl && pl.goles > 0) j._golEstePartido = pl.goles;
    lineas.push({
      id: j.id, rol: pl ? pl.rolIni : null, nota: notaRed, min,
      g: pl ? pl.goles : 0, a: pl ? pl.asist : 0,
      dis: pl ? pl.disparos : 0, dp: pl ? pl.disparosPuerta : 0,
      pases: pl ? pl.pasesTotal : 0, pasesOk: pl ? pl.pasesOk : 0, par: pl ? pl.paradas : 0,
      am: pl ? pl.amarillas : 0, roja: pl ? pl.roja : false, lesion: pl ? pl.lesionado : false,
      entra: pl && pl.minEntra ? pl.minEntra : 0, sale: pl && pl.minSale != null ? pl.minSale : null,
    });
  }
  partido.jugadores = partido.jugadores || {};
  partido.jugadores[club.id] = lineas;
}
// goleador y asistente exactos por gol

// ---------- avanzar UN DÍA ----------
function avanzarDia() {
  // v2.4: efecto de los entrenadores y destituciones IA
  for (const c of Object.values(JG.clubes)) efectoEntrenador(c);
  destitucionesIA();
  // v2.1: ofertas de cesión que LLEGAN al usuario
  iaOfertasCesiones();
  // v2.1 A11: confianza de la directiva DINÁMICA (revisión mensual)
  if (JG.dia % 30 === 0) evaluarConfianzaMensual();
  // v2.1 A14: informes de ojeadores cuando toca
  resolverBusquedaOjeadores();
  if (JG.dia > DIAS_TEMPORADA) return false;
  JG.dia++;
  // 1) jornadas cuyo día coincide
  // v3.2: en simulación masiva (tests/fin de temporada/calibración) TODO se
  // simula; en juego normal MI partido queda pendiente para el usuario
  const esSimulacionMasiva = globalThis._SIMULACION_MASIVA === true;
  for (const comp of COMPETICIONES) {
    const idx = JG.jornadas[comp.id] || 0;
    if (idx >= comp.jornadas) continue;
    const diaJor = JG.plan[comp.id] ? JG.plan[comp.id][idx] : null;
    if (diaJor === JG.dia) {
      const cal = JG.calendarios[comp.id];
      if (cal && cal[idx]) {
        for (const [idC, idF] of cal[idx]) {
          const c = JG.clubes[idC], f = JG.clubes[idF];
          // v3.2 (feedback usuario): MI partido NO se simula aquí — queda
          // pendiente para que el usuario lo juegue con «⚽ Jugar partido»;
          // el resto de la jornada sí avanza
          if (c && f && !((idC === JG.clubUsuario || idF === JG.clubUsuario) && !esSimulacionMasiva)) {
            simularPartido(c, f, comp.id, "J" + (idx + 1), false);
          }
        }
      }
      JG.jornadas[comp.id] = idx + 1;
    }
  }
  // 2) copa y supercopa si toca hoy
  jugarCopaSiToca();
  // v2.3: prensa — mi partido del día alimenta la memoria de prensa
  const cU = JG.clubes[JG.clubUsuario];
  if (cU) {
    const miResHoy = JG.resultados.find(r => r.dia === JG.dia && (r.casa === cU.id || r.fuera === cU.id));
    if (miResHoy && !miResHoy._prensa) { miResHoy._prensa = true; prensaTrasPartido(miResHoy); }
