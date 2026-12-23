// Verificación del fix de sanciones v1.2 (SAN-001): las sanciones caducan.
// 1) decay: 1 partido del club = 1 partido cumplido (3→2→1→0), nunca <0
// 2) el sancionado NO juega mientras cumple (ni once ni banquillo)
// 3) al llegar a 0 vuelve a estar disponible y juega el siguiente partido
// 4) la sanción impuesta EN un partido NO se consume en ese partido
//    (la roja de hoy no te libera hoy)
// 5) masa: por partido del club, la suma decaea exactamente 1 por jugador
//    sancionado del club (nadie decae doble)
// v15: cabecera de documentación
// Verificación del fix SAN-001: decay de 1 sanción por partido del club, sancionado fuera del once y retorno al cumplir.
const fs = require("fs"), vm = require("vm"), path = require("path");
const RAIZ = path.join(__dirname);
const ctx = vm.createContext({ console, Math, JSON, Date, setTimeout });
for (const f of ["tactica.js", "data_real.js", "plantillas27.js", "plantillas_r1r2.js", "libres_reales.js",
  "engine.js", "engine2.js", "desarrollo.js", "vestuario_mundo.js", "negociacion.js", "prensa.js", "rumores.js", "motor_partido.js"]) {
  vm.runInContext(fs.readFileSync(path.join(RAIZ, f), "utf8"), ctx, { filename: f });
}
vm.runInContext("globalThis._SIN_SNAPSHOTS = true; globalThis._SIMULACION_MASIVA = true; nuevaPartida({ equipoUsuarioNombre: 'Getafe CF' });", ctx);

const out = vm.runInContext(`
(() => {
  const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
  const C = cs[0], R = cs[1], R2 = cs[2];
  const disp = C.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null && j.lesionDias === 0);
  disp.sort((a, b) => b.mediaBase - a.mediaBase);
  const A = disp[0], B = disp[1], D = disp[2];
  const antes = { A: A.pj, B: B.pj, D: D.pj };

  A.sancionPartidos = 1; B.sancionPartidos = 2; D.sancionPartidos = 3;
  const masa0 = A.sancionPartidos + B.sancionPartidos + D.sancionPartidos; // 6

  let p1 = simularPartido(C, R, 'L1', 'J1', false);
  const tras1 = [A.sancionPartidos, B.sancionPartidos, D.sancionPartidos];
  const jugoP1 = (A.pj > antes.A) || (B.pj > antes.B) || (D.pj > antes.D);
  const enOnceP1 = p1.alinC.once.includes(A.id) || p1.alinC.once.includes(B.id) || p1.alinC.once.includes(D.id);
  const masa1 = A.sancionPartidos + B.sancionPartidos + D.sancionPartidos;

  let p2 = simularPartido(C, R2, 'L1', 'J2', false);
  const aJugoP2 = A.pj > antes.A;
  const aEnOnceP2 = p2.alinC.once.includes(A.id);
  const masa2 = A.sancionPartidos + B.sancionPartidos + D.sancionPartidos;

  const rojosP2 = (p2.eventos||[]).filter(e => e.t === 'roja');
  let rojaOk = null;
  if (rojosP2.length) {
    const j = JG.jugadores[rojosP2[0].jug];
    if (j) rojaOk = { nombre: j.nombre, sancion: j.sancionPartidos };
  }

  return JSON.stringify({
    tras1: tras1, jugoP1, enOnceP1, masa: [masa0, masa1, masa2],
    aJugoP2, aEnOnceP2, rojaEnP2: rojosP2.length, detalleRoja: rojaOk,
    final: [A.sancionPartidos, B.sancionPartidos, D.sancionPartidos],
  }, null, 1);
})()
`, ctx);
const r = JSON.parse(out);
const fallos = [];
const check = (cond, msg) => { if (!cond) fallos.push(msg); };

check(JSON.stringify(r.tras1) === JSON.stringify([0,1,2]), `decay 1/party: esperado [0,1,2], got ${JSON.stringify(r.tras1)}`);
check(r.jugoP1 === false, "sancionado NO debe jugar mientras cumple (pj estable en partido 1)");
check(r.enOnceP1 === false, "sancionado NO debe estar en el once del partido 1");
check(JSON.stringify(r.masa) === JSON.stringify([6,3,1]), `masa: 6→3→1 (3 sancionados -3; luego B,D -2), got ${JSON.stringify(r.masa)}`);
check(r.aJugoP2 === true, "A (sanción 1) debe volver a JUGAR en el partido 2");
check(r.aEnOnceP2 === true, "A debe estar en el once del partido 2");
check(JSON.stringify(r.final) === JSON.stringify([0,0,1]), `final tras 2 partidos: [0,0,1], got ${JSON.stringify(r.final)}`);

console.log(JSON.stringify(r, null, 1));
if (r.rojaEnP2 > 0 && r.detalleRoja && r.detalleRoja.sancion != null) {
  check(r.detalleRoja.sancion >= 1, "la roja impuesta EN el partido 2 NO se consume en el partido 2 (sanción >= 1 al final)");
}
if (fallos.length) { console.log("❌ FALLOS:", fallos); process.exit(1); }
console.log("✓ SANCIONES OK: decay 1/partido, sancionado fuera del once, retorno al cumplir, roja de hoy no se consume hoy");
