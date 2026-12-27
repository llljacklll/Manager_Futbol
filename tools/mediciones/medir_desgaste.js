// Medir pasos (posesiones) por partido y energía media de titulares,
// para calibrar el desgaste del motor tras eliminar el 2º coste (P0.4).
// v15: cabecera de documentación
// Mide posesiones por partido y energía de titulares/suplentes para calibrar el desgaste tras el fix del coste único (P0.4); corre desde tools/mediciones/.
const fs = require("fs"), vm = require("vm");
const ctx = vm.createContext({ console, Math, JSON, Date, setTimeout });
for (const f of ["tactica.js", "data_real.js", "plantillas27.js", "plantillas_r1r2.js", "libres_reales.js",
  "engine.js", "engine2.js", "desarrollo.js", "vestuario_mundo.js", "negociacion.js", "prensa.js", "rumores.js", "motor_partido.js"]) {
  vm.runInContext(fs.readFileSync(require("path").join(__dirname, "..", "..", f), "utf8"), ctx, { filename: f });
}
vm.runInContext("globalThis._SIN_SNAPSHOTS = true; nuevaPartida({ equipoUsuarioNombre: 'Getafe CF' });", ctx);
const code = `(function(){
  try {
    const l1 = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    const a = l1[0], b = l1[1];
    let poses = 0, ene = 0, eneSup = 0, N = 20;
    for (let i = 0; i < N; i++) {
      const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
      poses += r.eqC.posesiones + r.eqF.posesiones;
      const tit = r.eqC.jug.filter(p => !p._entro);
      const sali = r.eqC.banquillo.filter(p => p._salioEn != null && !p._entro);
      ene += (tit.concat(sali)).reduce((s, p) => s + p.j.energia, 0) / (tit.length + sali.length);
      const sup = r.eqC.banquillo.filter(p => p._entro);
      if (sup.length) eneSup += sup.reduce((s, p) => s + p.j.energia, 0) / sup.length;
    }
    return JSON.stringify({ posesionesPorPartido: +(poses / N).toFixed(1), energiaMediaTitulares: +(ene / N).toFixed(1), energiaEntrados: +(eneSup / N).toFixed(1) });
  } catch (e) { return JSON.stringify({ err: String(e) }); }
})()`;
console.log(vm.runInContext(code, ctx));
