// MEDICIONES EXIGIDAS POR LA 3ª REVISIÓN EXTERNA (auditor preliminar)
// M1 centros por categoría · M2 transiciones estrictas · M3 bloque bajo
// con semillas emparejadas · M4 identidad xG/VAR · M5 doble fatiga
// M6 goles fantasma de sustituidos · M7 determinismo en producción
// Los hooks SOLO observan: no consumen random ni mutan → mediciones
// válidas sobre el motor real v2.9.1.
// v15: cabecera de documentación
// Mediciones M1-M7 de la revisión externa (centros, transiciones, bloque bajo, xG/VAR, doble fatiga, goles fantasma, determinismo) con hooks observadores; corre desde tools/mediciones/.
const fs = require("fs"), path = require("path"), vm = require("vm");

// ---------- cargar contexto (patrón auditoria_subbuteo.js) ----------
const ctx = vm.createContext({ console, Math, JSON, Date, setTimeout, process });
for (const f of ["tactica.js", "data_real.js", "plantillas27.js", "plantillas_r1r2.js", "libres_reales.js",
  "engine.js", "engine2.js", "desarrollo.js", "vestuario_mundo.js", "negociacion.js", "prensa.js", "rumores.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "..", f), "utf8"), ctx, { filename: f });
}
// motor con hooks de observación (strings únicos verificados)
let MT = fs.readFileSync(path.join(__dirname, "..", "..", "motor_partido.js"), "utf8");
MT = MT.replace("const r = centrar(eqAtk, eqDef, portador, balon, min, sucesos, marcador, esCasa);",
  "const r = centrar(eqAtk, eqDef, portador, balon, min, sucesos, marcador, esCasa);\n      if (globalThis._AUD) globalThis._AUD.centro(r && r.motivo);");
MT = MT.replace("const res = simularPosesion(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa);",
  "const res = simularPosesion(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa);\n    if (globalThis._AUD) globalThis._AUD.pos(esCasa, res && res.motivo, min);");
if (MT.indexOf("_AUD") < 0) { console.error("FALLO DE PARCHEO"); process.exit(1); }
vm.runInContext(MT, ctx, { filename: "motor_partido.js" });
const R = (code) => JSON.parse(vm.runInContext("(function(){ try { const fmt=(x,d)=>+(x).toFixed(d==null?2:d); return JSON.stringify((function(){" + code + "})()); } catch(e){ return JSON.stringify({err:String(e)}); } })()", ctx));
vm.runInContext("globalThis.fmt = (x,d)=>+(x).toFixed(d==null?2:d); globalThis.clonClub = function(base, t){ const c = JSON.parse(JSON.stringify(base)); c.tactica = Object.assign(normalizarTacticaV3(base.tactica), t||{}); return c; };", ctx);

vm.runInContext("globalThis._SIN_SNAPSHOTS = true; globalThis._SIMULACION_MASIVA = true; nuevaPartida({ equipoUsuarioNombre: 'Getafe CF' });", ctx);

const fmt = (x, d) => +(x).toFixed(d == null ? 2 : d);
console.log("MEDICIONES MOTOR v2.9.1 — 3ª revisión externa (N y semillas emparejadas)");
console.log("Referencias reales: 24.36 centros/partido top-5 2020-21 (ResearchGate);");
console.log("Opta 'fast break' = recuperación en campo propio + verticalidad inmediata.\n");

// ---------- M1 + M2 + M4 + M6: liga real, N=300 ----------
console.log("== M1/M2/M4/M6: 300 partidos L1 reales (motor con observadores) ==");
const m1m2 = R(`
  const AUD = { centros: {intento:0, remate:0, corner:0, despeje:0, gol:0},
                pos: [] };
  globalThis._AUD = {
    centro: (motivo) => {
      const c = AUD.centros; c.intento++;
      if (motivo === "corner_mismo_equipo") c.corner++;
      else if (motivo === "despeje") c.despeje++;
      else { c.remate++; if (motivo === "gol") c.gol++; }
    },
    pos: (esCasa, motivo, min) => AUD.pos.push({ esCasa, motivo, min })
  };
  const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
  const N = 300;
  const agg = { goles:0, xgStats:0, xgSuc:0, anulados:0, disparosSuc:0,
                partDiscord:0, golesPerdidos:0, partidosConCambio:0,
                t1:0, t2:0, b4:0, golesTot:0, zonaPropia:0, zonaT1:0 };
  for (let i = 0; i < N; i++) {
    const a = cs[i % 18], b = cs[(i + 7) % 18];
    AUD.pos.length = 0;
    const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
    agg.goles += r.gC + r.gF;
    agg.xgStats += r.stats.casa.xg + r.stats.fuera.xg;
    let xgS = 0, dis = 0, anul = 0;
    for (const s of r.sucesos) {
      if (s.xg != null && ["gol","parada","disparo_fuera","penalti_fallado"].includes(s.t)) { xgS += s.xg; dis++; }
      if (s.t === "gol_anulado") anul++;
    }
    agg.xgSuc += xgS; agg.disparosSuc += dis; agg.anulados += anul;
    // M6 (v3.2): goles por sucesos vs REGISTRO de participantes — el
    // invariante real tras P0.1: TODOS los goles de los sucesos deben
    // constar en el registro (titulares, sustituidos y expulsados)
    const huboCambio = r.sucesos.some(s => s.t === "cambio");
    if (huboCambio) agg.partidosConCambio++;
    for (const [eq, idCasa] of [[r.eqC, a.id], [r.eqF, b.id]]) {
      const enJug = eq.jug.reduce((s, pl) => s + pl.goles, 0);   // en campo al final
      const enReg = Object.values(r.registro || {}).filter(x => x.eq === idCasa).reduce((s, x) => s + x.goles, 0);
      const enSuc = r.sucesos.filter(s => s.t === "gol" && s.eq === idCasa).length;
      if (enReg !== enSuc) { agg.partDiscord++; agg.golesPerdidos += (enSuc - enReg); }
    }
    // M2: transiciones por CADENA de posesión (log AUD.pos)
    const log = AUD.pos, idA = a.id, idB = b.id;
    for (let k = 0; k < log.length; k++) {
      if (log[k].motivo !== "gol") continue;
      agg.golesTot++;
      // B4 clásica: intercepción del mismo equipo ≤2' antes (por sucesos)
      for (let m = 0; m < r.sucesos.length; m++) {
        const s = r.sucesos[m];
        if (s.t === "gol" && s.min >= 0) break;
      }
      // cadena hacia atrás del anotador
      const anota = log[k].esCasa;
      let j = k - 1, propias = 1, rivalTerm = null;
      while (j >= 0 && log[j].esCasa === anota) { propias++; j--; }
      if (j >= 0) rivalTerm = log[j].motivo;
      const RECUP = ["intercepcion","robo","perdida","despeje"];
      if (rivalTerm && RECUP.includes(rivalTerm)) {
        if (propias === 1) agg.t1++;
        if (propias <= 2) agg.t2++;
        // B4: ¿hay intercepcion del anotador ≤2' antes en sucesos?
      }
      // B4 clásica sobre sucesos (misma fórmula del auditor)
      const eqGol = anota ? a.id : b.id;
      const sucs = r.sucesos;
      let idxGol = -1;
      for (let m = 0; m < sucs.length; m++) if (sucs[m].t === "gol" && sucs[m].min === log[k].min) { idxGol = m; break; }
      if (idxGol >= 0) {
        for (let m = Math.max(0, idxGol - 6); m < idxGol; m++) {
          const s = sucs[m];
          if (s.t === "intercepcion" && s.eq === eqGol && sucs[idxGol].min - s.min <= 2) {
            agg.b4++; if (s.y < 50) { agg.zonaPropia++; }
            break;
          }
        }
      }
      if (rivalTerm === "intercepcion" && propias === 1) agg.zonaT1++;
    }
  }
  globalThis._AUD = null;
  return {
    centrosPorPartido: fmt(AUD.centros.intento / N),
    c: AUD.centros,
    pctRemate: fmt(100 * AUD.centros.remate / AUD.centros.intento, 1),
    pctCorner: fmt(100 * AUD.centros.corner / AUD.centros.intento, 1),
    pctDespeje: fmt(100 * AUD.centros.despeje / AUD.centros.intento, 1),
    pctGolDeCentro: fmt(100 * AUD.centros.gol / AUD.centros.intento, 1),
    golesPorPartido: fmt(agg.goles / N),
    xgStatsPorPartido: fmt(agg.xgStats / N),
    xgSucesosPorPartido: fmt(agg.xgSuc / N),
    brechaAnulados: fmt((agg.xgStats - agg.xgSuc) / N, 3),
    anuladosPorPartido: fmt(agg.anulados / N),
    disparosSucPorPartido: fmt(agg.disparosSuc / N),
    t1_pura: fmt(100 * agg.t1 / agg.golesTot, 1),
    t2_cadena: fmt(100 * agg.t2 / agg.golesTot, 1),
    b4_clasica: fmt(100 * agg.b4 / agg.golesTot, 1),
    b4_zonaPropia: fmt(100 * agg.zonaPropia / Math.max(1, agg.b4), 1),
    partidosConCambio: agg.partidosConCambio,
    partDiscord: agg.partDiscord,
    golesPerdidos: agg.golesPerdidos,
    nota: "invariante P0.1: goles(sucesos) == goles(registro); eq.jug solo son los 11 en campo al final"
  };
`);
console.log(JSON.stringify(m1m2, null, 1));

// ---------- M5: doble fatiga ----------
console.log("\n== M5: fatiga — coste del motor (por rol) vs 2º coste engine2.js:416 ==");
const m5 = R(`
  const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
  const a = cs[2], b = cs[5];
  const antes = {};
  for (const c of [a, b]) for (const id of c.plantilla) {
    const j = JG.jugadores[id]; if (j) antes[id] = j.energia;
  }
  const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
  const porRol = {};
  for (const eq of [r.eqC, r.eqF]) for (const pl of eq.jug) {
    const d = antes[pl.id] - pl.j.energia;
    (porRol[pl.rol] = porRol[pl.rol] || []).push(d);
  }
  const out = {};
  for (const rol in porRol) out[rol] = fmt(porRol[rol].reduce((s,x)=>s+x,0) / porRol[rol].length, 1);
  return { costeMotorPorRol: out,
    costeEngine2Nominal: "v3.2 P0.4: ELIMINADO el 2º coste plano de engine2 (antes ~27.5-33.7 por titular); ahora solo coste suave 90×0.06≈5.4 + el desgaste por rol del motor en el bucle. Los suplentes que entran ya no arrancan a 90 desde cualquier energía (iaSustituciones conserva energía real si es mayor)." };
`);
console.log(JSON.stringify(m5, null, 1));

// ---------- M7: determinismo en producción (sin semilla) ----------
console.log("\n== M7: producción sin semilla — mismo estado restaurado, 2 ejecuciones ==");
const m7 = R(`
  const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
  const a = cs[3], b = cs[8];
  const congelar = (c) => c.plantilla.map(id => JG.jugadores[id] ? JSON.stringify(JG.jugadores[id]) : null);
  const s0 = congelar(a), s1 = congelar(b);
  const restaurar = (c, snap) => c.plantilla.forEach((id, i) => {
    if (snap[i]) JG.jugadores[id] = JSON.parse(snap[i]);
  });
  const run = () => {
    restaurar(a, s0); restaurar(b, s1);
    const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
    return r.gC + "-" + r.gF + ":" + r.sucesos.length;
  };
  const x = run(), y = run();
  return { run1: x, run2: y, iguales: x === y,
    nota: "S17 solo pasa porque el TEST parchea Math.random (test_subbuteo.js:454-461); producción no tiene semilla por partido" };
`);
console.log(JSON.stringify(m7, null, 1));

// ---------- M3: bloque bajo con SEMILLAS EMPAREJADAS ----------
console.log("\n== M3: bloque bajo — mismo rival, mismos jugadores, semillas emparejadas ==");
console.log("   (fuerte 80 LOCAL vs débil 65; 50 semillas mulberry32; restauración completa entre runs)\n");
const m3 = R(`
  const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
  const hacer = (base, media) => {
    const c = JSON.parse(JSON.stringify(base));
    c.tactica = normalizarTacticaV3(base.tactica);
    const ids = [];
    for (let i = 0; i < 18; i++) {
      const src = JG.jugadores[base.plantilla[i]];
      if (!src) continue;
      const clon = JSON.parse(JSON.stringify(src));
      clon.id = 910000 + base.id * 100 + i;
      clon.mediaBase = media;
      clon.attrs = {};
      for (const k in src.attrs) clon.attrs[k] = Math.round(clamp(media + rnd(-5, 5), 30, 96));
      JG.jugadores[clon.id] = clon;
      ids.push(clon.id);
    }
    c.plantilla = ids; c.fuerza = media;
    return c;
  };
  const fuerteBase = hacer(cs[0], 80), debilBase = hacer(cs[1], 65);
  const configs = [
    ["5-4-1+CA+repliegue", { formacion:"5-4-1", estilo:"contraataque", mentalidad:"muy_defensiva", lineaDefensiva:"muy_baja" }],
    ["5-4-1+CA",           { formacion:"5-4-1", estilo:"contraataque", mentalidad:"defensiva", lineaDefensiva:"baja" }],
    ["5-4-1+equilibrado",  { formacion:"5-4-1", estilo:"equilibrado", mentalidad:"defensiva", lineaDefensiva:"baja" }],
    ["5-3-2+CA",           { formacion:"5-3-2", estilo:"contraataque", mentalidad:"defensiva", lineaDefensiva:"muy_baja" }],
    ["4-5-1+CA",           { formacion:"4-5-1", estilo:"contraataque", mentalidad:"defensiva", lineaDefensiva:"baja" }],
    ["4-3-3 control",      { formacion:"4-3-3", estilo:"equilibrado", mentalidad:"equilibrada", lineaDefensiva:"media" }]
  ];
  const fuerteEstilo = { posesion: clonClub(fuerteBase, { estilo: "posesion" }),
                         directo: clonClub(fuerteBase, { estilo: "directo" }) };
  const debiles = configs.map(([n, t]) => [n, clonClub(debilBase, t)]);
  const congelar = (c) => c.plantilla.map(id => JSON.stringify(JG.jugadores[id]));
  const restaurar = (c, snap) => c.plantilla.forEach((id, i) => {
    if (snap[i]) JG.jugadores[id] = JSON.parse(snap[i]);
  });
  const snapsF = { posesion: congelar(fuerteEstilo.posesion), directo: congelar(fuerteEstilo.directo) };
  const snapsD = debiles.map(([n, c]) => congelar(c));
  const mulberry = (a) => function() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const NS = 50;
  const out = {};
  for (const nombreF of ["posesion", "directo"]) {
    for (let ci = 0; ci < debiles.length; ci++) {
      const [nombD, debil] = debiles[ci];
      const agg = { pts:0, gf:0, gc:0, xgF:0, xgD:0, v:0, e:0, d:0 };
      for (let s = 1; s <= NS; s++) {
        restaurar(fuerteEstilo[nombreF], snapsF[nombreF]);
        restaurar(debil, snapsD[ci]);
        const rnd0 = Math.random;
        Math.random = mulberry(s * 7919 + ci);
        try {
          const r = simularPartidoAcciones(fuerteEstilo[nombreF], debil,
            alineacion(fuerteEstilo[nombreF]), alineacion(debil));
          agg.gf += r.gC; agg.gc += r.gF;
          agg.xgF += r.stats.casa.xg; agg.xgD += r.stats.fuera.xg;
          if (r.gF > r.gC) { agg.pts += 3; agg.v++; }
          else if (r.gF === r.gC) { agg.pts += 1; agg.e++; }
          else agg.d++;
        } finally { Math.random = rnd0; }
      }
      out[nombreF + " vs " + nombD] = {
        ptsDebil: fmt(agg.pts / NS), VED: agg.v + "-" + agg.e + "-" + agg.d,
        golesF: fmt(agg.gf / NS), golesD: fmt(agg.gc / NS),
        xgRival: fmt(agg.xgF / NS), xgPropio: fmt(agg.xgD / NS)
      };
    }
  }
  return out;
`);
console.log(JSON.stringify(m3, null, 1));
console.log("\n(lector: si una config defensiva rinde sistemáticamente más puntos que el 4-3-3");
console.log("control con semillas emparejadas, existe estrategia dominante; si no, está equilibrado)");
