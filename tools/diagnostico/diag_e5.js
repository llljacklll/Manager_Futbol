// Diagnóstico E5: ¿el ED medido está en eqC.jug o fue sustituido?
// v15: cabecera de documentación
// Diagnóstico del check E5: regate de un extremo clavado a media 95 vs 30 y control de sustituciones; corre desde tools/diagnostico/.
const fs = require("fs"), vm = require("vm");
const ctx = vm.createContext({ console, Math, JSON, Date, setTimeout });
for (const f of ["tactica.js", "data_real.js", "plantillas27.js", "plantillas_r1r2.js", "libres_reales.js",
  "engine.js", "engine2.js", "desarrollo.js", "vestuario_mundo.js", "negociacion.js", "prensa.js", "rumores.js", "motor_partido.js"]) {
  vm.runInContext(fs.readFileSync(require("path").join(__dirname, "..", "..", f), "utf8"), ctx, { filename: f });
}
vm.runInContext("globalThis._SIN_SNAPSHOTS = true; nuevaPartida({ equipoUsuarioNombre: 'Getafe CF' });", ctx);
const code = [
  "(function(){",
  "const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');",
  "const a = cs[0], b = cs[1];",
  "const alin = alineacion(a);",
  "const huecos = alin.huecos || obtenerHuecosFormacion(a.tactica.formacion);",
  "let ixED = -1;",
  "for (let i = 0; i < alin.once.length; i++) { const h = huecos[i]; if (h && (h.rol === 'ed' || h.rol === 'ei')) { ixED = i; break; } }",
  "const idED = alin.once[ixED];",
  "const ed = JG.jugadores[idED];",
  "const attrsOrig = JSON.parse(JSON.stringify(ed.attrs));",
  "const medir = (media) => {",
  "  for (const k in ed.attrs) ed.attrs[k] = media;",
  "  let ok = 0, tot = 0, susti = 0; const N = 40;",
  "  for (let i = 0; i < N; i++) {",
  "    const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));",
  "    let pl = r.eqC.jug.find(p => p.id === idED);",
  "    if (!pl) { pl = r.eqC.banquillo.find(p => p.id === idED); if (pl) susti++; }",
  "    if (pl) { ok += pl.regatesOk; tot += pl.regatesTotal; }",
  "  }",
  "  ed.attrs = attrsOrig;",
  "  return { pct: +(100 * ok / Math.max(1, tot)).toFixed(0), n: tot, susti: susti };",
  "};",
  "return JSON.stringify({ crack: medir(95), malo: medir(30) });",
  "})()",
].join("\n");
console.log(vm.runInContext(code, ctx));
