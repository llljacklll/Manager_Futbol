// Diagnóstico del balance de energía: ¿por qué los onces acaban a 30
// tras una temporada? Mide por jugador: energía antes/después de un
// partido (motor + coste suave), recuperación diaria y ritmo de partidos.
// v15: cabecera de documentación
// Diagnóstico del balance energético: coste por partido, recuperación diaria y días entre jornadas; corre desde tools/diagnostico/.
const fs = require("fs"), vm = require("vm");
const ctx = vm.createContext({ console, Math, JSON, Date, setTimeout });
for (const f of ["tactica.js", "data_real.js", "plantillas27.js", "plantillas_r1r2.js", "libres_reales.js",
  "engine.js", "engine2.js", "desarrollo.js", "vestuario_mundo.js", "negociacion.js", "prensa.js", "rumores.js", "motor_partido.js"]) {
  vm.runInContext(fs.readFileSync(require("path").join(__dirname, "..", "..", f), "utf8"), ctx, { filename: f });
}
vm.runInContext("globalThis._SIN_SNAPSHOTS = true; globalThis._SIMULACION_MASIVA = true; nuevaPartida({ equipoUsuarioNombre: 'FC Barcelona' });", ctx);
const code = [
  "(function(){",
  "let g2 = 0; while (JG.dia <= 300) { avanzarDia(); }",
  "const l1 = Object.values(JG.clubes).filter(c => c.comp === 'L1');",
  "// jornada tipo: 10 partidos seguidos, midiendo energía de titulares",
  "const a = l1[0];",
  "const alin = alineacion(a);",
  "const antes = alin.once.map(id => JG.jugadores[id].energia);",
  "const r = simularPartido(a, l1[1], 'L1', 'JX', false);",
  "const alin2 = alineacion(a);",
  "const despues = alin2.once.map(id => JG.jugadores[id].energia);",
  "// recuperarEnergia de un titular medio",
  "const jx = JG.jugadores[alin2.once[3]];",
  "const eAntes = jx.energia;",
  "recuperarEnergia(jx, a);",
  "return JSON.stringify({",
  "  energiaTitularesAntes: +(antes.reduce((x, y) => x + y, 0) / antes.length).toFixed(1),",
  "  energiaTitularesDespues: +(despues.reduce((x, y) => x + y, 0) / despues.length).toFixed(1),",
  "  costePartido: +(antes.reduce((x, y) => x + y, 0) / antes.length - despues.reduce((x, y) => x + y, 0) / despues.length).toFixed(1),",
  "  recuperacionDia: +(jx.energia - eAntes).toFixed(1),",
  "  diasEntrePartidos: 'plan L1: ' + (JG.plan.L1[5] - JG.plan.L1[4]) + ' días',",
  "});",
  "})()",
].join("\n");
console.log(vm.runInContext(code, ctx));
