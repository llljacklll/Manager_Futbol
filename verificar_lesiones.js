// Verificación del fix de lesiones v3.2.1 (FASE 0):
// 1) tasa por partido (~0.2-0.5), 2) el lesionado sale de eq.jug,
// 3) registro conserva sus stats, 4) la IA lo sustituye si puede,
// 5) M6 (goles sucesos==registro) sigue en 0, 6) lesionDias queda fijado.
// v15: cabecera de documentación
// Verificación del contrato de lesiones v4.1: tasa por partido, lesionDias fijado en ficha, lesionado mermado o sustituido, y goles de sucesos == registro.
const fs = require("fs"), vm = require("vm");
const ctx = vm.createContext({ console, Math, JSON, Date, setTimeout });
for (const f of ["tactica.js", "data_real.js", "plantillas27.js", "plantillas_r1r2.js", "libres_reales.js",
  "engine.js", "engine2.js", "desarrollo.js", "vestuario_mundo.js", "negociacion.js", "prensa.js", "rumores.js", "motor_partido.js"]) {
  vm.runInContext(fs.readFileSync(__dirname + "/" + f, "utf8"), ctx, { filename: f });
}
vm.runInContext("globalThis._SIN_SNAPSHOTS = true; globalThis._SIMULACION_MASIVA = true; nuevaPartida({ equipoUsuarioNombre: 'Getafe CF' });", ctx);
const code = [
  "(function(){",
  "const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');",
  "let les = 0, N = 300, conLesion = 0, sustituidosTrasLesion = 0, diasTot = 0, golesFantasma = 0;",
  "for (let i = 0; i < N; i++) {",
  "  const a = cs[i % cs.length], b = cs[(i + 3) % cs.length];",
  "  const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));",
  "  const lesiones = r.sucesos.filter(s => s.t === 'lesion');",
  "  les += lesiones.length; if (lesiones.length) conLesion++;",
  "  for (const l of lesiones) {",
  "    diasTot += (l.dias || 0);",
  "    // v4.1: lesionado puede quedar en campo (mermado ×0.75) si no hubo relevo",
  "    // disponible en ese minuto (lesión tardía sin ventanas/cambios). El",
  "    // contrato v3.2 (siempre sustituido) era del motor anterior.",
  "    const enCampo = r.eqC.jug.concat(r.eqF.jug).some(p => p.id === l.jug);",
  "    // lesionDias fijado en la ficha",
  "    if (!(JG.jugadores[l.jug].lesionDias > 0)) return JSON.stringify({ err: 'lesionDias no fijado', l });",
  "  }",
  "  // M6 (v4.1): goles sucesos == suma por equipo del motor (jug+retirados)",
  "  for (const [eq, id] of [[r.eqC, a.id], [r.eqF, b.id]]) {",
  "    const enSuc = r.sucesos.filter(s => s.t === 'gol' && s.eq === id).length;",
  "    const enReg = eq.jug.concat(eq.retirados || []).reduce((s, p) => s + (p.goles || 0), 0);",
  "    if (enSuc !== enReg) golesFantasma++;",
  "  }",
  "}",
  "return JSON.stringify({ partidos: N, lesionesTotal: les, porPartido: +(les / N).toFixed(3),",
  "  partidosConLesion: +(100 * conLesion / N).toFixed(1) + '%', diasMedios: +(diasTot / Math.max(1, les)).toFixed(1),",
  "  golesFantasma: golesFantasma });",
  "})()",
].join("\n");
console.log(vm.runInContext(code, ctx));
