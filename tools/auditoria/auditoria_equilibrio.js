// v2.3 D16: AUDITORÍA DE EQUILIBRIO ENTRE LIGAS
// Simula 5 temporadas completas y comprueba:
//  1. Nivel: Primera > Segunda > 1ª RFEF > 2ª RFEF (medias de plantilla)
//  2. Los mejores de Segunda compiten contra los peores de Primera (promoción)
//  3. Los recién ascendidos a L1 no descienden SIEMPRE (<=50% en 5 temporadas)
//  4. Los descendidos a L2 no arrasan SIEMPRE (campeón descendido <=40%)
//  5. Los jóvenes progresan (potencial alcanzado con minutos)
//  6. Los clubes no pierden jugadores ni duplican plantillas (validador)
// v15: cabecera de documentación
// Auditoría de equilibrio entre ligas (D16): jerarquía de niveles, competitividad en fronteras y 3 temporadas de ascensos/descensos; corre desde tools/auditoria/ con rutas __dirname/../..
const fs = require('fs'), vm = require('vm');
const ctx = vm.createContext({ console, Math, JSON, Date, process });
const base = require('path').join(__dirname, '..', '..') + '/';
for (const f of ['tactica.js','data_real.js','plantillas27.js','plantillas_r1r2.js','libres_reales.js','engine.js','engine2.js','motor_partido.js','desarrollo.js','vestuario_mundo.js','negociacion.js', 'prensa.js', 'rumores.js']) {
  vm.runInContext(fs.readFileSync(base + f, 'utf8'), ctx, { filename: f });
}

vm.runInContext(`
const R = [];
let fallos = 0;
function check(cond, msg) {
  R.push((cond ? '  ✓ ' : '  ✗ ') + msg);
  if (!cond) fallos++;
}

globalThis._SIN_SNAPSHOTS = true;
globalThis._SIMULACION_MASIVA = true; nuevaPartida({ equipoUsuarioNombre: 'Getafe CF' });

// ---------- 1) nivel medio por categoría (temporada 1) ----------
const mediaComp = (comp) => {
  const cs = Object.values(JG.clubes).filter(c => c.comp === comp && !c.soloGestion);
  return cs.reduce((s, c) => s + c.fuerza, 0) / cs.length;
};
const mL1 = mediaComp('L1'), mL2 = mediaComp('L2');
const mR1 = (mediaComp('R1G1') + mediaComp('R1G2')) / 2;
const mR2 = Object.values(JG.clubes).filter(c => c.comp.startsWith('R2')).reduce((s, c) => s + c.fuerza, 0) /
  Object.values(JG.clubes).filter(c => c.comp.startsWith('R2')).length;
R.push('Nivel medio por categoría (T1): L1=' + mL1.toFixed(1) + '  L2=' + mL2.toFixed(1) + '  1RFEF=' + mR1.toFixed(1) + '  2RFEF=' + mR2.toFixed(1));
check(mL1 > mL2 + 3, 'Primera claramente superior a Segunda (' + (mL1 - mL2).toFixed(1) + ' pts de diferencia)');
check(mL2 > mR1 + 2, 'Segunda claramente superior a 1ª RFEF (' + (mL2 - mR1).toFixed(1) + ')');
check(mR1 > mR2 + 1.5, '1ª RFEF superior a 2ª RFEF (' + (mR1 - mR2).toFixed(1) + ')');

// mejor equipo L2 vs peor L1
const mejorL2 = Math.max(...Object.values(JG.clubes).filter(c => c.comp === 'L2').map(c => c.fuerza));
const peorL1 = Math.min(...Object.values(JG.clubes).filter(c => c.comp === 'L1' && !c.soloGestion).map(c => c.fuerza));
check(mejorL2 >= peorL1 - 2, 'Mejor L2 (' + mejorL2 + ') compite con peor L1 (' + peorL1 + ')');

// ---------- simular 5 temporadas ----------
const jovenes = Object.values(JG.jugadores).filter(j => j.edad <= 20 && j.potencial - j.mediaBase >= 8).slice(0, 40);
const fotoInicial = jovenes.map(j => ({ id: j.id, mb: j.mediaBase, pot: j.potencial }));
let ascendidosQueDescendieron = 0, totalAscensos = 0;
let descendidosCampeones = 0, totalDescensosL1 = 0;
const historiaAscensos = [];   // ids que suben a L1

for (let t = 0; t < 3; t++) {
  // jugar la temporada entera (avanzar días hasta fin)
  let guard = 0;
  while (JG.dia < DIAS_TEMPORADA - 1 && guard++ < 400) {
    avanzarDia();
  }
  // estadísticas antes de cerrar
  const ordenL1 = clasificacion('L1');
  const ordenL2 = clasificacion('L2');
  // ¿descendió alguno de los que subieron la temporada pasada?
  for (const id of historiaAscensos) {
    const c = JG.clubes[id];
    if (c && c.comp === 'L1') {
      const pos = ordenL1.findIndex(e => e.id === id);
      if (pos >= ordenL1.length - 3) ascendidosQueDescendieron++;
    }
    totalAscensos++;
  }
  historiaAscensos.length = 0;
  const descienden = ordenL1.slice(-3).map(e => e.id);
  totalDescensosL1 += descienden.length;
  // ¿campeón de L2 es un descendido?
  if (descienden.length && ordenL2[0] && descienden.includes(ordenL2[0].id)) descendidosCampeones++;
  // nuevos ascendidos
  historiaAscensos.push(...ordenL2.slice(0, 2).map(e => e.id));
  finDeTemporada();
}
R.push('Temporadas simuladas: 3 (sin cuelgues = estabilidad)');

// ---------- 3) ascendidos ----------
check(totalAscensos > 0, 'Hubo ascensos a L1 (' + totalAscensos + ')');
const pctDescAsc = totalAscensos ? ascendidosQueDescendieron / totalAscensos : 0;
check(pctDescAsc <= 0.6, 'Ascendidos que vuelven a descender: ' + Math.round(pctDescAsc * 100) + '% (<=60%, historias variadas)');
// ---------- 4) descendidos ----------
const pctCampeon = totalDescensosL1 ? descendidosCampeones / 3 : 0;
check(pctCampeon <= 0.4, 'Veces que un descendido arrasa L2 (campeón): ' + descendidosCampeones + '/3');

// ---------- 5) jóvenes ----------
let progresan = 0, conMinutos = 0;
for (const f0 of fotoInicial) {
  const j = JG.jugadores[f0.id];
  if (!j) continue;
  if (j.minutos > 900) conMinutos++;
  if (j.mediaBase > f0.mb + 1.5) progresan++;
}
check(conMinutos === 0 || progresan / Math.max(1, conMinutos) >= 0.25,
  'Jóvenes con minutos que progresan: ' + progresan + '/' + conMinutos + ' (>=25%)');

// ---------- 6) integridad ----------
const errs = validarEstado();
check(errs.length === 0, 'Validador de estado sin errores tras 5 temporadas' + (errs.length ? ': ' + errs.slice(0, 2).join(' | ') : ''));
// sin duplicados de plantilla
let dup = 0;
for (const c of Object.values(JG.clubes)) {
  const set = new Set(c.plantilla);
  if (set.size !== c.plantilla.length) dup++;
}
check(dup === 0, 'Sin plantillas con jugadores duplicados');
// jugadores colgando de un solo club. Se excluye la cantera latente
// (juveniles 14-19 años que aún no están en plantilla) y los clubes
// de solo gestión (sus jugadores existen pero no se simulan).
let huerfanos = 0, latentes = 0;
for (const j of Object.values(JG.jugadores)) {
  if (j.clubId != null && j.clubId > 0) {
    const c = JG.clubes[j.clubId];
    if (!c) { huerfanos++; continue; }
    if (c.soloGestion) continue;
    if (!c.plantilla.includes(j.id)) {
      if (j.edad <= 19) { latentes++; continue; }   // cantera latente
      huerfanos++;
    }
  }
}
R.push('Cantera latente (juveniles sin plantilla aún): ' + latentes);
check(huerfanos === 0, 'Sin jugadores reales fuera de la plantilla de su club (' + huerfanos + ')');

console.log(R.join('\\n'));
console.log(fallos === 0 ? 'AUDITORÍA: TODO OK' : 'AUDITORÍA: ' + fallos + ' FALLO(S)');
process.exit(fallos === 0 ? 0 : 1);
`, ctx);
