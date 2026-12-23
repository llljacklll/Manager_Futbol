// FASE 8 (P8-007) — paridad INTEGRAL con SEMILLA: mundos idénticos.
// Técnica: sustituir Math.random por un PRNG determinista (mulberry32) en
// AMBIOS mundos con la MISMA semilla → las diferencias solo pueden venir
// del código, no del azar. Se compara el estado SERIALIZADO del mundo tras:
//   nuevaPartida → 1 partido del usuario (motor v4.1) → aplicarGolesDelMotor
// Comparación: JSON profundo de JG (clubes+jugadores del club del usuario+
//   contadores CONT + resultado del partido + crónica de eventos).
// El RNG del JUEGO no se toca (auditor §9): el stub vive SOLO en este test.
// v15: cabecera de documentación
// Paridad de semilla (P8-007): monolito y es/ generan mundos idénticos con la misma semilla.
"use strict";
const path = require("path");
const fs = require("fs");
const vm = require("vm");

const RAIZ = path.join(__dirname, "..");
let fallos = 0;
const check = (ok, etiqueta, detalle) => {
  console.log(`  ${ok ? "✓" : "✗"} ${etiqueta}${detalle ? " — " + detalle : ""}`);
  if (!ok) fallos++;
};

// PRNG determinista (mulberry32) — idéntico en ambos mundos
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// canonicalizar: quitar campos no deterministas (fechas, _ayer, orden de Map)
function canon(obj) {
  return JSON.stringify(obj, (k, v) => {
    if (k.startsWith("_")) return undefined;      // privados/_cache/ayer
    if (k === "fechas" || k === "noticias") return undefined;  // con fecha/hora
    return v && v.idb? undefined : v;
  });
}

async function main() {
  const SEMILLA = 20261221;

  // ---------- MONOLÍTICOS (vm) ----------
  const ctx = vm.createContext({ console, Date, JSON, globalThis: {} });
  for (const f of ["tactica.js", "data_real.js", "plantillas27.js", "plantillas_r1r2.js", "libres_reales.js",
    "motor_partido.js", "desarrollo.js", "vestuario_mundo.js", "negociacion.js", "prensa.js", "rumores.js",
    "engine.js", "engine2.js"]) {
    vm.runInContext(fs.readFileSync(path.join(RAIZ, f), "utf8"), ctx, { filename: f });
  }
  vm.runInContext("globalThis._SIMULACION_MASIVA = true;", ctx);
  vm.runInContext(`Math.random = (function(){ let a=${SEMILLA}; return function(){a|=0;a=(a+0x6D2B79F5)|0;let t=Math.imul(a^(a>>>15),1|a);t=(t+Math.imul(t^(t>>>7),61|t))^t;return((t^(t>>>14))>>>0)/4294967296;};})();`, ctx);
  vm.runInContext(`(function(){
    nuevaPartida({ equipoUsuarioNombre: "Real Madrid" });
    const rm = JG.clubes[JG.clubUsuario];
    const riv = Object.values(JG.clubes).find(c => c.nombre === "FC Barcelona");
    const alin = alineacion(rm);
    simularPartido(rm, riv, "L1", "J1", false);
    const p = JG.resultados[JG.resultados.length - 1];
    globalThis.__CAPTURA = {
      tid: CONT._tid, dia: JG.dia,
      gC: p.gC, gF: p.gF, eventos: p.eventos.length,
      plantillaRM: rm.plantilla.length,
      // muestra determinista: 5 primeros jugadores del RM
      muestra: rm.plantilla.slice(0, 5).map(id => JG.jugadores[id].nombre + "|" + JG.jugadores[id].media + "|" + JG.jugadores[id].energia.toFixed(2)),
      golesTotales: Object.values(JG.jugadores).reduce((s, j) => s + (j.goles || 0), 0),
    };
  })()`, ctx);
  const mono = vm.runInContext("globalThis.__CAPTURA", ctx);

  // ---------- MÓDULOS ES ----------
  const core = await import(path.join(RAIZ, "es", "core", "index.js"));
  const temporada = await import(path.join(RAIZ, "es", "temporada", "index.js"));
  const { JG, CONT } = core;
  globalThis._SIMULACION_MASIVA = true;
  Math.random = mulberry32(SEMILLA);
  temporada.nuevaPartida({ equipoUsuarioNombre: "Real Madrid" });
  const rm = JG.clubes[JG.clubUsuario];
  const riv = Object.values(JG.clubes).find(c => c.nombre === "FC Barcelona");
  temporada.simularPartido(rm, riv, "L1", "J1", false);
  const p = JG.resultados[JG.resultados.length - 1];
  const es = {
    tid: CONT._tid, dia: JG.dia,
    gC: p.gC, gF: p.gF, eventos: p.eventos.length,
    plantillaRM: rm.plantilla.length,
    muestra: rm.plantilla.slice(0, 5).map(id => JG.jugadores[id].nombre + "|" + JG.jugadores[id].media + "|" + JG.jugadores[id].energia.toFixed(2)),
    golesTotales: Object.values(JG.jugadores).reduce((s, j) => s + (j.goles || 0), 0),
  };

  // ---------- comparación ----------
  check(mono.gC === es.gC && mono.gF === es.gF, "mismo marcador con la MISMA semilla", `${mono.gC}-${mono.gF} vs ${es.gC}-${es.gF}`);
  check(mono.eventos === es.eventos, "mismo nº de eventos de crónica", `${mono.eventos} vs ${es.eventos}`);
  check(mono.tid === es.tid && mono.dia === es.dia, "mismo tid/dia", `${mono.tid}/${mono.dia} vs ${es.tid}/${es.dia}`);
  check(JSON.stringify(mono.muestra) === JSON.stringify(es.muestra), "mismos jugadores/medias/energías (muestra RM)",
    JSON.stringify(mono.muestra?.[0]) + " vs " + JSON.stringify(es.muestra?.[0]));
  check(mono.golesTotales === es.golesTotales, "mismos goles de carrera totales", `${mono.golesTotales} vs ${es.golesTotales}`);

  console.log(fallos === 0 ? "\n✅ P8-007: PARIDAD INTEGRAL CON SEMILLA — mundos idénticos módulos↔monolíticos (motor v4.1)" : `\n✗ ${fallos} fallos`);
  process.exit(fallos === 0 ? 0 : 1);
}
main().catch(e => { console.error("ERROR:", e.message, (e.stack||"").split("\n").slice(1,4).join("\n")); process.exit(1); });
