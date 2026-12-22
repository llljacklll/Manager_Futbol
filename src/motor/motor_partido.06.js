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
    desgaste(eqC, total); desgaste(eqF, total);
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
