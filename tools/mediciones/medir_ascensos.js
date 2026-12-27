// v15: cabecera de documentación
// Mide en 8 temporadas la tasa de re-descenso inmediato de ascendidos a L1; corre desde tools/mediciones/.
const fs = require('fs'), vm = require('vm'), path = require('path');
const ctx = vm.createContext({ console, Math, JSON, Date, process });
for (const f of ['tactica.js','data_real.js','plantillas27.js','plantillas_r1r2.js','libres_reales.js','engine.js','engine2.js','motor_partido.js','desarrollo.js','vestuario_mundo.js','negociacion.js','prensa.js','rumores.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, "..", "..", f), 'utf8'), ctx, { filename: f });
}
vm.runInContext(`
  globalThis._SIN_SNAPSHOTS = true;
  globalThis._SIMULACION_MASIVA = true; nuevaPartida({ equipoUsuarioNombre: 'Getafe CF' });
  let historia = [], descDeAsc = 0, totalAsc = 0;
  for (let t = 0; t < 8; t++) {
    let guard = 0;
    while (JG.dia < 340 && guard++ < 400) avanzarDia();
    const ordenL1 = clasificacion('L1'), ordenL2 = clasificacion('L2');
    for (const id of historia) {
      const c = JG.clubes[id];
      if (c && c.comp === 'L1') {
        const pos = ordenL1.findIndex(e => e.id === id);
        if (pos >= ordenL1.length - 3) descDeAsc++;
      }
      totalAsc++;
    }
    historia = ordenL2.slice(0, 2).map(e => e.id);
    finDeTemporada();
  }
  console.log('RESULTADO: ' + totalAsc + ' ascendidos, ' + descDeAsc + ' re-descienden = ' + Math.round(100 * descDeAsc / totalAsc) + '%');
`, ctx);
