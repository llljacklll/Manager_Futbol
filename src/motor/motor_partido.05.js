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
