      receptor.recibidos = (receptor.recibidos || 0) + 1;
      eqAtk._anterior = portador;
      _ultimoPasador.set(receptor.id, portador);
      balon.x = receptor.x; balon.y = receptor.y;
      receptor.y += rnd(0, 1.2);
      portador = receptor;
      if (a === 3) eqAtk._contraataque = false;
    } else {
      portador.balonesPerdidos++;
      const r = Math.random();
      if (r < CALIB.pPerdidaFuera) {            // balón largo / fuera de banda: sin protagonista rival
        sucesos.push({ t: "perdida", min, x: receptor.x, y: receptor.y, jug: portador.id, eq: eqAtk.club.id });
        return fin({ cambio: true, motivo: "perdida" }, "perdida");
      }
      const rival = jugadorMasCercanoExcepto(eqDef, receptor.x, receptor.y, "por");
      if (rival) {
        if (r < CALIB.pPerdidaFuera + CALIB.pPerdidaInterc) {
          rival.intercepciones++; eqDef.intercepciones++; rival.notaBase += 0.03;
          sucesos.push({ t: "intercepcion", min, x: receptor.x, y: receptor.y, jug: rival.id, jug2: portador.id, eq: eqDef.club.id });
        } else if (r < CALIB.pPerdidaFuera + CALIB.pPerdidaInterc + CALIB.pPerdidaEntrada) {
          rival.entradas++; eqDef.entradas++; rival.notaBase += 0.02;
        }
        balon.x = rival.x; balon.y = rival.y;
        if (rival.y < 45) eqDef._contraataque = true;     // recupera en campo propio → transición rápida
      }
      return fin({ cambio: true, motivo: "intercepcion" }, "intercepcion");
    }
  }
  // fin de acciones sin conclusión: conserva el balón (otra fase de construcción)
  return fin({ cambio: false, motivo: "construyendo" }, "construyendo");
}

// ---------- BUCLE PRINCIPAL ----------
function desgaste(eq, seg) {
  const m = seg / 60;
  const base = 0.27 + (eq.presion >= 3 ? 0.06 : eq.presion <= 1 ? -0.04 : 0) +
    (eq.mentalidad >= 3 ? 0.03 : 0) + (eq.ritmo >= 3 ? 0.03 : 0);
  const fRol = pl => pl.rol === "por" ? 0.40
    : ["ei", "ed", "carr"].includes(pl.rol) ? 1.28
    : ["ld", "li"].includes(pl.rol) ? 1.12
    : ["dfc", "dfcLib"].includes(pl.rol) ? 0.88
    : ["box", "mc", "org"].includes(pl.rol) ? 1.08 : 1.0;
  for (const pl of eq.jug) pl.en = clamp(pl.en - base * fRol(pl) * m, 20, 100);
}
function gestionLesiones(eq, minRaw, min, sucesos) {
  for (const pl of eq.jug.slice()) {
    if (pl.lesionEn != null && minRaw >= pl.lesionEn && !pl.lesionado) {
      pl.lesionEn = null;
      const tipo = sortearLesion(pl.j, eq.club);
      pl.lesionado = true; eq._yaLesionados++;
      pl.fe = feActual(eq, pl);
      sucesos.push({ t: "lesion", min, x: pl.x, y: pl.y, jug: pl.id, eq: eq.club.id, detalle: tipo, dias: pl.j.lesionDias });
      cambioPorLesion(eq, pl, min, sucesos);
    }
  }
}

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
  // v4.1: el replay solo existe para los partidos del usuario; la auditoría de
  // equilibrio (A6/A9/C1-C4) mide geometría sobre snapshots de partidos IA y
  // activa _SNAPSHOTS_SIEMPRE (contrato v2.1: snapshots bajo demanda).
  const SNAP_ON = !globalThis._SIN_SNAPSHOTS && (globalThis._SNAPSHOTS_SIEMPRE || !!(casa.esUsuario || fuera.esUsuario));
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
