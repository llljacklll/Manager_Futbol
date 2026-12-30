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
function simularPosesion(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa) {
  _ultimoPasador.clear();
  eqAtk._anterior = null;
  const arb = ARBITRO.actual || { falta: 1, penal: 1, amarilla: 1 };
  let portador = jugadorMasCercanoExcepto(eqAtk, balon.x, balon.y, "por");
  if (!portador) return { cambio: false, motivo: "sin_portador", seg: 5, muerto: 0 };
  balon.x = portador.x; balon.y = portador.y;
  let seg = 0;
  const vertical = eqAtk.estilo === "contraataque" || eqAtk.estilo === "directo";
  const MAXACC = 22;
  const fin = (r, motivo) => { r.seg = seg; r.muerto = r.muerto != null ? r.muerto : muertoTras(motivo || r.motivo); return r; };
  for (let a = 0; a < MAXACC; a++) {
    if (a > 0 && a % 3 === 0) moverJugadores(eqAtk, eqDef, balon, 0.6);
    const presion = presionEn(eqDef, portador.x, portador.y);
    const dPorteria = dist(portador.x, portador.y, 50, 100);

    // ---- falta del rival sobre el portador (genérica) ----
    const pFalta = CALIB.pFalta * arb.falta * (eqDef.local ? 0.92 : 1.04) * (0.85 + eqDef.presion * 0.08) * (1 + presion * 0.9)
                   * (portador.y > 86 && Math.abs(portador.x - 50) < 22 ? CALIB.fAreaFalta : 1);
    if (Math.random() < pFalta) {
      const cul = elegirCulpable(eqDef, portador);
      seg += 2;
      const r = resolverFalta(eqAtk, eqDef, portador, cul, min, sucesos, marcador, esCasa, balon);
      seg += r.seg || 0;
      return { cambio: r.cambio, motivo: r.motivo, seg, muerto: r.muerto };
    }
    // falta del atacante (carga, mano...)
    if (Math.random() < CALIB.pFaltaAtk * arb.falta) {
      const cul = portador;
      cul.faltas++; eqAtk.faltas++;
      sucesos.push({ t: "falta", min, x: portador.x, y: portador.y, jug: cul.id, eq: eqAtk.club.id });
      tarjetaPorFalta(eqAtk, cul, jugadorMasCercanoExcepto(eqDef, portador.x, portador.y, "por") || portador, min, sucesos);
      cul.balonesPerdidos++;
      return fin({ cambio: true, motivo: "falta" }, "falta");
    }

    // ---- decisión DISPARO por distancia ----
    if (portador.rol !== "por" && dPorteria < 27) {
      let pDisp = dPorteria < 12 ? CALIB.pDisparoCerca : dPorteria < 18 ? CALIB.pDisparoMedia : CALIB.pDisparoLejos;
      if (portador.personalidad === "ambicioso" || portador.personalidad === "competitivo") pDisp *= 1.25;
      if (portador.personalidad === "profesional" && dPorteria > 16) pDisp *= 0.8;
      if (eqAtk.mentalidad >= 3) pDisp *= 1.15;
      if (Math.random() < pDisp * (1 + presion * 0.3)) {
        seg += segAccion(eqAtk, 4);
        const tirador = elegirTirador(eqAtk, portador);
        if (tirador !== portador) _ultimoPasador.set(tirador.id, portador);
        const r = disparar(eqAtk, eqDef, tirador, balon, min, sucesos, marcador, esCasa, {});
        return fin(r);
      }
    }
    // ---- CENTRO desde banda ----
    const enBanda = ["ei", "ed"].includes(portador.rol) || Math.abs(portador.x - 50) > 32;
    if (enBanda && portador.y > 60 && Math.random() < (eqAtk.estilo === "directo" ? CALIB.pCentro * 1.3 : CALIB.pCentro)) {
      seg += segAccion(eqAtk, 5);
      const r = centrar(eqAtk, eqDef, portador, balon, min, sucesos, marcador, esCasa);
      return fin(r);
    }
    // ---- REGATE si el defensa está encima ----
    const defensorCercano = jugadorMasCercanoExcepto(eqDef, portador.x, portador.y, "por");
    const dDef = defensorCercano ? dist(portador.x, portador.y, defensorCercano.x, defensorCercano.y) : 99;
    if (dDef < 10) {
      let pReg = CALIB.pRegate;
      if (portador.personalidad === "ambicioso") pReg *= 1.3;
      if (portador.rol === "mcd" || portador.rol === "org") pReg *= 0.65;
      if (Math.random() < pReg) {
        seg += segAccion(eqAtk, 4.5);
        const res = regatear(eqAtk, eqDef, portador, defensorCercano, min, sucesos);
        if (res === "falta") {
          const r = resolverFalta(eqAtk, eqDef, portador, defensorCercano, min, sucesos, marcador, esCasa, balon);
          seg += r.seg || 0;
          return { cambio: r.cambio, motivo: r.motivo, seg, muerto: r.muerto };
        }
        if (res === "robo") return fin({ cambio: true, motivo: "robo" }, "robo");
        portador.y += rnd(1, 4); portador.x += rnd(-2, 2);
        continue;
      }
    }
    // ---- PASE ----
    const receptor = elegirReceptor(eqAtk, portador, eqDef);
    if (!receptor) return fin({ cambio: false, motivo: "sin_receptor" }, "robo");
    portador.pasesTotal++; eqAtk.pasesTotal++;
    seg += segAccion(eqAtk, 3.9);
    // fuera de juego (pase al hueco)
    if (receptor.y > 80 && CAB_ATAQUE.includes(receptor.rol) && receptor.y - portador.y > 10) {
      const pOff = CALIB.pFueraJuego * (1 + (eqDef.lineaDefensiva - 2) * 0.18);
      if (Math.random() < pOff) {
        receptor.fuerasJuego++; eqAtk.fuerasJuego++;
        portador.balonesPerdidos++;
        sucesos.push({ t: "fuera_juego", min, x: receptor.x, y: receptor.y, jug: receptor.id, jug2: portador.id, eq: eqAtk.club.id });
        return fin({ cambio: true, motivo: "fuera_juego" }, "fuera_juego");
      }
    }
    if (Math.random() < probPase(portador, receptor, presion, eqAtk)) {
      portador.pasesOk++; eqAtk.pasesOk++;
