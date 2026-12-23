// Calibración del motor v2.0: busca parámetros que metan las stats
// en los rangos objetivo del usuario:
//   goles/partido 2.4-2.9 · disparos/eq 10-16 · a puerta 3-6
//   empates 20-27% · partidos con gol 85-92% · precisión 72-90%
// Uso: node calibrar_motor.js
// v15: cabecera de documentación
// Calibrador del motor: búsqueda dirigida de parámetros CALIB para meter goles/disparos/puerta/empates en rangos objetivo; se autodesactiva con el CALIB v4.1 de fábrica.
const fs = require("fs"), vm = require("vm");
// v1.3: vive en tools/; sus rutas son de raíz → chdir al proyecto
process.chdir(require("path").join(__dirname, ".."));
// v4.1: guarda — el CALIB del motor v4.1 (23 claves) viene calibrado de
// fábrica. Este calibrador legacy parchea solo 8 claves y DESTRUIRÍA el resto.
const _calib_actualo = (() => {
  const m = require("fs").readFileSync(require("path").join(__dirname, "..", "motor_partido.js"), "utf8")
    .match(/const CALIB = \{([^}]*)\}/);
  return m ? (m[1].match(/:/g) || []).length : 0;
})();
if (_calib_actualo > 12) {
  console.error("✋ motor v4.1 detectado (CALIB con " + _calib_actualo + " claves): calibración de fábrica; calibrador legacy DESACTIVADO (parchearía 8 claves y destruiría las 23).");
  process.exit(0);
}


// parámetros a calibrar (se escriben de vuelta en motor_partido.js)
let P = {
  pDisparoCerca: 0.42,   // querer disparar con d<12
  pDisparoMedia: 0.25,   // d<18
  pDisparoLejos: 0.10,   // d<26
  aPuertaBase: 0.30,     // prob. disparo a puerta
  aPuertaXg: 0.85,
  paradaK: 1.2,          // probParada = 1 - xg*(k + (1-skill)*1.2)
  accionesMax: 7,
  convXg: 1.0,           // SUBBUTEO 3: calidad de ocasión (xG por disparo)
};

const ctx = vm.createContext({ console, Math, JSON, Date });
function cargar() {
  const c = vm.createContext({ console, Math, JSON, Date });
  for (const f of ["tactica.js", "data_real.js","plantillas27.js","plantillas_r1r2.js","libres_reales.js","engine.js","engine2.js","desarrollo.js","vestuario_mundo.js","negociacion.js","prensa.js","rumores.js"]) {
    vm.runInContext(fs.readFileSync(f, "utf8"), c, { filename: f });
  }
  // motor con parámetros inyectados
  let t = fs.readFileSync("motor_partido.js", "utf8");
  t = t.replace(/const CALIB = \{[^}]*\};/, "const CALIB = " + JSON.stringify(P) + ";");
  // inyectar convXg como factor global de xG (calidad de las ocasiones)
  t = t.replace("const pAPuerta = clamp(CALIB.aPuertaBase + xgBruto * CALIB.aPuertaXg, 0.22, 0.80);",
                "const pAPuerta = clamp((CALIB.aPuertaBase + xgBruto * CALIB.aPuertaXg) * CALIB.convXg, 0.22, 0.80);");
  vm.runInContext(t, c, { filename: "motor_partido.js" });
  return c;
}

function simular(c, N) {
  return vm.runInContext(`(function(){
    globalThis._SIMULACION_MASIVA = true; nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });
    const clubs = Object.values(JG.clubes).filter(c => c.comp === "L1");
    const tot = { g:0, disp:0, puerta:0, empates:0, sinGoles:0, pases:[], xg:0 };
    for (let i = 0; i < ${N}; i++) {
      const a = clubs[(Math.random()*clubs.length)|0];
      let b = clubs[(Math.random()*clubs.length)|0];
      while (b === a) b = clubs[(Math.random()*clubs.length)|0];
      const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
      tot.g += r.gC + r.gF;
      tot.disp += r.stats.casa.disparos + r.stats.fuera.disparos;
      tot.puerta += r.stats.casa.disparosPuerta + r.stats.fuera.disparosPuerta;
      tot.xg += r.stats.casa.xg + r.stats.fuera.xg;
      tot.pases.push(r.stats.casa.precision, r.stats.fuera.precision);
      if (r.gC === r.gF) tot.empates++;
      if (r.gC + r.gF === 0) tot.sinGoles++;
    }
    return {
      goles: tot.g / ${N},
      disp: tot.disp / (2*${N}),
      puerta: tot.puerta / (2*${N}),
      xg: tot.xg / (2*${N}),
      empates: tot.empates / ${N} * 100,
      sinGoles: tot.sinGoles / ${N} * 100,
      precision: tot.pases.reduce((a,b)=>a+b,0)/tot.pases.length,
    };
  })()`, c);
}

function enRango(m) {
  // v3.2.1: objetivo 2.5-2.85 (punto medio del rango del usuario, no la
  // banda baja): el test motor mide en estado post-temporada (sancionados
  // y lesionados en plantilla) que resta ~0.25 goles respecto al estado
  // limpio donde calibra este script; calibrar a 2.4-2.45 dejaría el test
  // al borde del ruido muestral (±0.15 con N=300)
  return m.goles >= 2.5 && m.goles <= 2.85 && m.disp >= 10 && m.disp <= 15
    && m.puerta >= 3 && m.puerta <= 6 && m.empates >= 20 && m.empates <= 27;
}

let mejor = null;
const c = cargar();
console.log("Iteración 0 (parámetros iniciales):");
let m = simular(c, 300);
console.log(" ", JSON.stringify(m, (k, v) => typeof v === "number" ? +v.toFixed(2) : v));

// búsqueda dirigida: si goles altos → bajar pDisparo/aPuerta; etc.
for (let it = 1; it <= 18 && !enRango(m); it++) {
  if (m.disp > 16) {                       // demasiados disparos
    P.pDisparoCerca *= 0.85; P.pDisparoMedia *= 0.85; P.pDisparoLejos *= 0.8;
  } else if (m.disp < 10) {
    P.pDisparoCerca *= 1.15; P.pDisparoMedia *= 1.15; P.pDisparoLejos *= 1.2;
  }
  if (m.puerta > 6) P.aPuertaBase *= 0.9;
  else if (m.puerta < 3) P.aPuertaBase *= 1.1;
  if (m.goles > 2.9 && m.disp <= 16) { P.paradaK *= 0.94; P.convXg *= 0.96; }
  // v3.2.1: con lesiones en el bucle el once pierde pegada — si faltan
  // goles y quedan disparos de margen (disp<15), subir la INTENCIÓN de
  // disparo, no solo la conversión (antes solo tocaba paradaK/convXg y
  // se estancaba en ~2.3 con disp topado)
  if (m.goles < 2.4 && m.disp >= 10) {
    P.paradaK *= 1.06; P.convXg *= 1.05;
    if (m.disp < 15) { P.pDisparoCerca *= 1.06; P.pDisparoMedia *= 1.06; P.pDisparoLejos *= 1.05; }
  }
  if (m.empates < 20 && m.goles > 2.9) { /* ya cubierto */ }
  const cc = cargar();
  m = simular(cc, 300);
  console.log("Iteración", it, "→", JSON.stringify(m, (k, v) => typeof v === "number" ? +v.toFixed(2) : v));
  // v3.2.1: conservar la MEJOR métrica (distancia al centro del rango),
  // no la última — la búsqueda oscila con ruido N=300 y la última iteración
  // podía ser la peor (2.4 tras varias de 2.6)
  const score = (x) => Math.abs(x.goles - 2.67) + (x.disp > 15 ? 1 : 0) + (x.puerta > 6 ? 1 : 0);
  if (!mejor || score(m) < score(mejor.m)) mejor = { P: { ...P }, m };
}
// si la mejor supera a la última, restaurarla antes de escribir
if (mejor && mejor.m !== m) {
  console.log("(se conserva la mejor iteración:", JSON.stringify(mejor.m, (k, v) => typeof v === "number" ? +v.toFixed(2) : v), ")");
  Object.keys(P).forEach(k => P[k] = mejor.P[k]);
  m = mejor.m;
}
if (enRango(m)) {
  console.log("\n✅ EN RANGO. Parámetros finales:");
} else {
  console.log("\n⚠ No converge del todo; mejores parámetros:");
}
console.log(JSON.stringify(P, null, 2));
// escribir CALIB de vuelta en motor_partido.js (redondeado a 4 decimales)
let mt = fs.readFileSync("motor_partido.js", "utf8");
const P2 = {};
for (const k in P) P2[k] = +P[k].toFixed(4);
mt = mt.replace(/const CALIB = \{[^}]*\};/, "const CALIB = " + JSON.stringify(P2) + ";");
fs.writeFileSync("motor_partido.js", mt);
console.log("CALIB escrito en motor_partido.js");
