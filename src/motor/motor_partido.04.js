  if (Math.random() < pAm) {
    culpable.amarillas++; eqDef.amarillas++;
    sucesos.push({ t: "amarilla", min, x: portador.x, y: portador.y, jug: culpable.id, eq: eqDef.club.id });
    if (culpable.amarillas >= 2) expulsar(eqDef, culpable, min, sucesos, true);
  }
}

// ---------- falta, golpe franco y penalti ----------
function resolverFalta(eqAtk, eqDef, portador, culpable, min, sucesos, marcador, esCasa, balon) {
  const arb = ARBITRO.actual || { penal: 1 };
  if (!culpable) return { cambio: true, motivo: "robo", seg: 3, muerto: 0 };
  culpable.faltas++; eqDef.faltas++; portador.faltasRec++; eqAtk.faltasRec++;
  const enArea = portador.y > 85 && Math.abs(portador.x - 50) < 22;
  sucesos.push({ t: "falta", min, x: portador.x, y: portador.y, jug: culpable.id, jug2: portador.id, eq: eqDef.club.id });
  tarjetaPorFalta(eqDef, culpable, portador, min, sucesos);
  if (enArea && Math.random() < 0.80 * arb.penal) {
    const lanz = lanzadorPenalti(eqAtk) || portador;
    sucesos.push({ t: "penalti", min, x: 50, y: 92, jug: lanz.id, jug2: culpable.id, jug3: portador.id, eq: eqAtk.club.id });
    ejecutarPenalti(eqAtk, eqDef, lanz, min, sucesos, marcador, esCasa);
    return { cambio: true, motivo: "penalti", seg: 5, muerto: muertoTras("penalti") };
  }
  // golpe franco: conserva el balón el equipo que sufre la falta
  balon.x = portador.x; balon.y = portador.y;
  const d = dist(portador.x, portador.y, 50, 100);
  if (d < 34 && Math.abs(portador.x - 50) < 30) {
    const lanz = mejorLanzador(eqAtk);
    if (lanz) {
      if (d > 15 && d < 30 && Math.random() < 0.48) {
        const qd = q(lanz.attrs, lanz.fe, "definicion") / 97;
        const xgF = clamp((0.135 - d * 0.0028) * (0.62 + qd * 0.75), 0.025, 0.15);
        lanz.x = portador.x; lanz.y = portador.y;
        const r = disparar(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, { xgFijo: xgF, cabeceo: false, tipo: "falta" });
        return { cambio: r.cambio, motivo: r.motivo, seg: 5, muerto: muertoTras("falta") };
      }
      if (Math.random() < 0.55) {
        const r = balonParado(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, "falta", 0);
        return { cambio: r.cambio, motivo: r.motivo, seg: 6, muerto: muertoTras("falta") };
      }
    }
  }
  return { cambio: false, motivo: "falta_a_favor", seg: 3, muerto: muertoTras("falta") };
}

// ---------- balón parado: córner / falta lateral al área ----------
function ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, prof) {
  eqAtk.corners++;
  const lanz = mejorLanzador(eqAtk);
  sucesos.push({ t: "corner", min, x: Math.random() < 0.5 ? 3 : 97, y: 97, jug: lanz ? lanz.id : null, eq: eqAtk.club.id });
  if (!lanz) return { cambio: true, motivo: "corner" };
  return balonParado(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, "corner", prof || 0);
}
function balonParado(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, tipo, prof) {
  const qc = q(lanz.attrs, lanz.fe, "centro") / 97;
  const pRemate = clamp(CALIB.pRemateCorner + (qc - 0.7) * 0.5, 0.08, 0.34);
  if (Math.random() < pRemate) {
    const rem = elegirRematador(eqAtk, lanz);
    if (rem) {
      rem.x = lerpV(rem.x, clamp(50 + rnd(-8, 8), 38, 62), 0.6);
      rem.y = lerpV(rem.y, rnd(89, 96), 0.7);
      _ultimoPasador.set(rem.id, lanz);
      return disparar(eqAtk, eqDef, rem, balon, min, sucesos, marcador, esCasa, { cabeceo: Math.random() < 0.8, prof: (prof || 0) + 1 });
    }
  }
  const desp = elegirPonderado(eqDef.jug.filter(pl => pl.rol !== "por"), pl => Math.pow(q(pl.attrs, pl.fe, "aerial") / 55, 2));
  if (desp) {
    desp.despejes++; desp.notaBase += 0.03;
    sucesos.push({ t: "despeje", min, x: 50, y: 90, jug: desp.id, eq: eqDef.club.id });
    balon.x = desp.x; balon.y = Math.max(8, desp.y - 20);
    if (Math.random() < 0.22) eqDef._contraataque = true;
  }
  if ((prof || 0) < 2 && Math.random() < 0.10) return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, (prof || 0) + 1);
  return { cambio: true, motivo: "despeje" };
}

// ---------- regate ----------
function regatear(eqAtk, eqDef, portador, defensor, min, sucesos) {
  portador.regatesTotal++; eqAtk.regatesTotal++;
  const p = probRegate(portador, defensor);
  if (Math.random() < p) {
    portador.regatesOk++; eqAtk.regatesOk++;
    portador.notaBase += 0.05;
    return "ok";
  }
  defensor.entradas++; eqDef.entradas++;
  defensor.notaBase += 0.04;
  portador.balonesPerdidos++;
  if (Math.random() < 0.20 * (ARBITRO.actual ? ARBITRO.actual.falta : 1) * (eqDef.local ? 0.92 : 1.04)) return "falta";
  sucesos.push({ t: "robo", min, x: portador.x, y: portador.y, jug: defensor.id, jug2: portador.id, eq: eqDef.club.id });
  return "robo";
}

// ---------- disparo ----------
// v4: devuelve SIEMPRE un resultado (antes podía devolver undefined si no
// había portero y rompía el bucle); admite xG fijo (golpe franco), cabeceo
// forzado y disparos bloqueados con córner posterior.
function disparar(eqAtk, eqDef, disparador, balon, min, sucesos, marcador, esCasa, opts) {
  opts = opts || {};
  const presion = presionEn(eqDef, disparador.x, disparador.y);
  const cabeceo = opts.cabeceo != null ? opts.cabeceo : Math.random() < 0.14;
  const xgBruto = opts.xgFijo != null ? opts.xgFijo : xgDisparo(disparador.x, disparador.y, presion, disparador, cabeceo, eqDef);
  disparador.disparos++; eqAtk.disparos++;
  const por = eqDef.jug.find(pl => pl.rol === "por");
  const pParada = por ? probParada(por, xgBruto) : 0;
  const pAPuerta = clamp((CALIB.aPuertaBase + xgBruto * CALIB.aPuertaXg) * CALIB.convXg, 0.22, 0.80);
  const xg = clamp(pAPuerta * (1 - pParada), 0.004, 0.70);
  disparador.xg += xg; eqAtk.xg += xg;
  const tipoTxt = opts.tipo || (cabeceo ? "cabeceo" : "disparo");
  if (Math.random() >= pAPuerta) {
    if (!cabeceo && Math.random() < CALIB.pBloqueo) {
      const blk = jugadorMasCercanoExcepto(eqDef, disparador.x, disparador.y, "por");
      if (blk) { blk.bloqueos++; blk.notaBase += 0.04; }
      eqDef.bloqueados++;
      sucesos.push({ t: "disparo_bloqueado", min, x: disparador.x, y: disparador.y, jug: disparador.id, jug2: blk ? blk.id : null, eq: eqAtk.club.id, xg: +xg.toFixed(3) });
      if ((opts.prof || 0) < 2 && Math.random() < CALIB.pCornerBloqueo) return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, (opts.prof || 0) + 1);
      return { cambio: true, motivo: "bloqueado" };
    }
    sucesos.push({ t: "disparo_fuera", min, x: disparador.x, y: disparador.y, jug: disparador.id, eq: eqAtk.club.id, xg: +xg.toFixed(3), tipo: tipoTxt });
    return { cambio: true, motivo: "disparo_fuera" };
  }
  disparador.disparosPuerta++; eqAtk.disparosPuerta++;
  if (por && Math.random() < pParada) {
    por.paradas++; eqDef.paradas++;
    por.notaBase += 0.10 + xg * 0.4;
    sucesos.push({ t: "parada", min, x: disparador.x, y: disparador.y, jug: por.id, jug2: disparador.id, eq: eqDef.club.id, xg: +xg.toFixed(3) });
    if ((opts.prof || 0) < 2 && Math.random() < CALIB.pCornerParada) return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, (opts.prof || 0) + 1);
    return { cambio: true, motivo: "parada" };
  }
  // GOL — el VAR puede anularlo por fuera de juego (~7%)
  if (Math.random() < 0.07) {
    sucesos.push({ t: "gol_anulado", min, x: disparador.x, y: disparador.y, jug: disparador.id, eq: eqAtk.club.id, det: "fuera de juego (VAR)" });
    return { cambio: true, motivo: "gol_anulado" };
  }
  disparador.goles++;
  disparador.notaBase += 1.1;
  if (esCasa) marcador.gC++; else marcador.gF++;
  const asistente = _ultimoPasador.get(disparador.id);
  if (asistente && asistente !== disparador) { asistente.asist++; asistente.notaBase += 0.55; }
  if (por) por.notaBase -= 0.15;
  sucesos.push({ t: "gol", min, x: disparador.x, y: disparador.y, jug: disparador.id, asist: asistente && asistente !== disparador ? asistente.id : null, eq: eqAtk.club.id, xg: +xg.toFixed(3), tipo: tipoTxt });
  return { cambio: true, motivo: "gol" };
}
function rematadorAereo(eqAtk) { return elegirRematador(eqAtk, null); }

// ---------- centro ----------
function centrar(eqAtk, eqDef, centrador, balon, min, sucesos, marcador, esCasa) {
  centrador.centros++; eqAtk.centros++;
  const qc = q(centrador.attrs, centrador.fe, "centro") / 97;
  const rematador = elegirPonderado(eqAtk.jug.filter(pl => pl.rol !== "por" && pl !== centrador),
    pl => Math.pow(Math.max(1, pl.y) / 60, 1) * Math.pow(q(pl.attrs, pl.fe, "aerial") / 55, 1.5) * Math.pow(PESO_TIRO_ROL[pl.rol] || 0.3, 0.8));
  if (!rematador) return { cambio: false, motivo: "sin_rematador" };
  const pLlega = clamp(0.58 + qc * 0.3 - presionEn(eqDef, rematador.x, rematador.y) * 0.2, 0.22, 0.86);
  if (Math.random() < pLlega) {
    const objX = clamp(rematador.x + rnd(-3, 3), 35, 65), objY = clamp(rematador.y + 6, 88, 97);
    rematador.x = lerpV(rematador.x, objX, 0.55);
    rematador.y = lerpV(rematador.y, objY, Math.min(0.6, 14 / Math.max(6, objY - rematador.y)));
    _ultimoPasador.set(rematador.id, centrador);
    return disparar(eqAtk, eqDef, rematador, balon, min, sucesos, marcador, esCasa, {});
  } else if (Math.random() < 0.34) {
    return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, 0);
  }
  const despejador = jugadorMasCercanoExcepto(eqDef, rematador.x, rematador.y, "por");
  if (despejador) {
    despejador.despejes++; despejador.notaBase += 0.03;
    sucesos.push({ t: "despeje", min, x: rematador.x, y: rematador.y, jug: despejador.id, eq: eqDef.club.id });
    balon.x = despejador.x; balon.y = Math.max(8, despejador.y - 22);
  }
  return { cambio: true, motivo: "despeje" };
}

// ---------- UNA JUGADA (cadena de acciones hasta que acaba la posesión) ----------
// Devuelve { cambio, motivo, seg (tiempo con balón), muerto (balón parado) }
