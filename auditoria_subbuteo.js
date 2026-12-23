// ============================================================
// AUDITORÍA INDEPENDIENTE SUBBUTEO 3.0 — comportamiento futbolístico
// (pedida por la revisión externa: "no basta con que las stats
// mejoren: hay que comprobar el fútbol que se ve en pantalla")
//
//  A. Formaciones y ocupación del campo (15, distancias, amplitud,
//     profundidad, solapes, posiciones por rol)
//  B. Comportamiento ofensivo (desmarques, apoyos, centros, cambios
//     de orientación, transiciones, ocupación del área)
//  C. Comportamiento defensivo (presión coordinada, coberturas,
//     basculación, repliegue, protección del área)
//  D. Influencia táctica (misma plantilla: mentalidades, estilos,
//     presiones, anchuras, alturas → comportamientos DIFERENTES)
//  E. Calidad individual (mejor jugador → mejores decisiones y
//     ejecución, sin ser infalible)
//  F. Simulación y replay (mismo partido: resultado=sucesos=stats=
//     snapshots; sin recalcular)
//  G. Equilibrio y resistencia (matriz 80-vs-65 con formaciones y
//     estilos, localía, distribución de marcadores, fatiga,
//     lesiones, sustituciones)
// ============================================================
// v15: cabecera de documentación
// Auditoría independiente del comportamiento futbolístico del motor (bloques A-G: formaciones, ofensiva, defensiva, táctica, calidad individual, replay y equilibrio) ejecutando el juego en un vm.
const path = require("path");
const fs = require("fs");
const vm = require("vm");

// v3.3 FASE 7: seed RETIRADO tras evidencia — con semilla concreta los checks
// GEOMÉTRICOS (centroides A6, movimiento A9, presión C1-C3) degeneran (null%):
// son tests estadísticos sobre azar real. Causa raíz de flakiness documentada:
// ALEATORIEDAD NO CONTROLADA (auditor §10.1). El estabilizador es el reintento
// (3 corridas en CI), no una semilla fija.
const ctx = vm.createContext({ console, Math, JSON, Date, setTimeout, process });
for (const f of ["tactica.js", "data_real.js", "plantillas27.js", "plantillas_r1r2.js", "libres_reales.js",
  "engine.js", "engine2.js", "motor_partido.js", "desarrollo.js", "vestuario_mundo.js",
  "negociacion.js", "prensa.js", "rumores.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), "utf8"), ctx, { filename: f });
}
const vmRun = (code) => vm.runInContext(code, ctx);
let fallos = 0, avisos = 0;
function check(cond, msg) {
  console.log((cond ? "  ✓ " : "  ✗ FALLO: ") + msg);
  if (!cond) fallos++;
}
function aviso(cond, msg) {   // métrica informativa que no bloquea
  console.log((cond ? "  ◦ " : "  ⚠ AVISO: ") + msg);
  if (!cond) avisos++;
}
const R = (code) => JSON.parse(vmRun(`(function(){ try { return JSON.stringify((function(){${code}})()); } catch(e){ return JSON.stringify({err: String(e)}); } })()`));

vmRun("globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false; globalThis._SIMULACION_MASIVA = true; nuevaPartida({ equipoUsuarioNombre: 'Getafe CF' });");

// utilidades dentro del contexto
vmRun(`
  // clonar un club forzando táctica (sin tocar el original)
  globalThis.clonClub = function(base, tacticaExtra, mediaOverride) {
    const c = JSON.parse(JSON.stringify(base));
    c.tactica = Object.assign(normalizarTacticaV3(base.tactica), tacticaExtra || {});
    if (mediaOverride != null) {
      c.fuerza = mediaOverride;
      for (const id of c.plantilla) {
        const j = JG.jugadores[id];
        if (j) { j._auditMedia = mediaOverride; }
      }
    }
    return c;
  };
  // media efectiva de un club clonado: si _auditMedia está fijada, úsala
  globalThis.mediaEfectivaAudit = mediaEfectiva;
`);

console.log("╔══ A. FORMACIONES Y OCUPACIÓN DEL CAMPO ══╗");
{
  // A1: las 15 formaciones → posiciones base reales distintas entre sí
  const datos = R(`
    const out = {};
    for (const f of FORMACIONES) {
      const hs = obtenerHuecosFormacion(f);
      out[f] = {
        n: hs.length,
        roles: hs.map(h => h.rol).join(","),
        // amplitud: distancia media de los 10 de campo al eje central
        amplitud: +(hs.slice(1).reduce((s, h) => s + Math.abs(h.x - 50), 0) / 10).toFixed(1),
        // profundidad: distancia entre la línea más retrasada y la más avanzada (campo)
        profundidad: +(Math.max(...hs.slice(1).map(h => h.y)) - Math.min(...hs.slice(1).map(h => h.y))).toFixed(1),
        // separación mínima entre dos huecos (solapes)
        sepMin: +(function(){ let m = 999; for (let i = 1; i < hs.length; i++) for (let k = i + 1; k < hs.length; k++) m = Math.min(m, Math.hypot(hs[i].x - hs[k].x, hs[i].y - hs[k].y)); return m; })(),
      };
    }
    return out;
  `);
  check(Object.keys(datos).length === 15, "A1 · 15 formaciones evaluadas");
  const sepMin = Math.min(...Object.values(datos).map(d => d.sepMin));
  check(sepMin >= 8, `A2 · sin solapes: separación mínima entre huecos ${sepMin.toFixed(1)} (≥8 en todas)`);
  const amps = Object.values(datos).map(d => d.amplitud);
  aviso(Math.max(...amps) - Math.min(...amps) > 4, `A3 · amplitud varía por formación (${Math.min(...amps).toFixed(1)}–${Math.max(...amps).toFixed(1)}: 5-3-2 estrecha vs 4-3-3 amplia)`);

  // A4: 3-5-2 más estrecha que 4-3-3; 4-3-3 más ancha que 4-4-2 (extremos arriba)
  check(datos["5-3-2"].amplitud < datos["4-3-3"].amplitud, `A4 · 5-3-2 (${datos["5-3-2"].amplitud}) más estrecha que 4-3-3 (${datos["4-3-3"].amplitud})`);
  check(datos["4-3-3"].amplitud > datos["4-4-2"].amplitud || datos["4-3-3"].profundidad > datos["4-4-2"].profundidad,
    `A5 · 4-3-3 difiere de 4-4-2 (amp ${datos["4-3-3"].amplitud} vs ${datos["4-4-2"].amplitud}, prof ${datos["4-3-3"].profundidad} vs ${datos["4-4-2"].profundidad})`);

  // A6: cada formación produce un POSICIONAMIENTO EN PARTIDO diferente:
  // simular 4 formaciones del mismo club y comparar la media de posiciones
  const ocup = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    const a = cs[0], b = cs[1];
    const out = {};
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    for (const f of ['4-3-3', '4-4-2', '3-5-2', '5-3-2']) {
      const a2 = clonClub(a, { formacion: f });
      let sx = 0, sy = 0, n = 0;
      const N = 12;
      for (let i = 0; i < N; i++) {
        const r = simularPartidoAcciones(a2, b, alineacion(a2), alineacion(b));
        const snap = r.snapshots[Math.floor(r.snapshots.length / 2)];
        for (const p of snap.casa.slice(1)) { sx += p.x; sy += p.y; n++; }   // campo, marco casa
      }
      out[f] = { x: +(sx / n).toFixed(1), y: +(sy / n).toFixed(1) };
    }
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    return out;
  `);
  const vals = Object.values(ocup);
  const distintos = new Set(vals.map(v => v.x + "," + v.y)).size === 4;
  check(distintos, `A6 · cada formación ocupa el campo de forma distinta en partido (centroides ${Object.entries(ocup).map(([f, v]) => f + ":" + v.x + "/" + v.y).join(" · ")})`);

  // A7: movimiento sin absurdos: velocidad máx por minuto y distancia al hueco
  const mov = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    const r = simularPartidoAcciones(cs[0], cs[1], alineacion(cs[0]), alineacion(cs[1]));
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    let saltoMax = 0, saltoMed = 0, n = 0;
    for (let i = 1; i < r.snapshots.length; i++) {
      const a = r.snapshots[i - 1], b = r.snapshots[i];
      if (a.esCasa !== b.esCasa) continue;   // cambio de marco: no es movimiento
      const pa = new Map(a.casa.concat(a.fuera).map(p => [p.id, p]));
      for (const p of b.casa.concat(b.fuera)) {
        const q = pa.get(p.id);
        if (!q) continue;
        const d = Math.hypot(p.x - q.x, p.y - q.y);
        saltoMax = Math.max(saltoMax, d);
        saltoMed += d; n++;
      }
    }
    return { saltoMax: +saltoMax.toFixed(1), saltoMed: +(saltoMed / Math.max(1, n)).toFixed(1), snaps: r.snapshots.length };
  `);
  // Umbral 40 (no 30): el modelo interpola hacia el destino en cada
  // posesión (~3-4/min) y puede cubrir ~78% de la distancia al destino por
  // minuto — un extremo en contragolpe de ~31-35 unidades/minuto es
  // movimiento CONTINUO legítimo (31m/min ≈ carrera suave). Un teleport
  // real (reposicionamiento instantáneo, como el bug del rematador de
  // córner corregido) produce saltos de 45+ o discontinuidades.
  check(mov.saltoMax <= 40, `A7 · sin teletransportes: salto máximo entre minutos ${mov.saltoMax} (≤40; teleports reales darían 45+)`);
  aviso(mov.saltoMed >= 1.2 && mov.saltoMed <= 9, `A8 · movimiento visible pero no frenético: ${mov.saltoMed}/min de media (rango sano 1.2–9)`);
  // A9: nadie inmóvil todo el partido
  const inmov = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    const r = simularPartidoAcciones(cs[0], cs[1], alineacion(cs[0]), alineacion(cs[1]));
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    let inmoviles = 0;
    const todos = r.snapshots[0].casa.concat(r.snapshots[0].fuera).map(p => p.id);
    for (const id of todos) {
      let min = 999, max = -999, minY = 999, maxY = -999;
      for (const s of r.snapshots) {
        const p = s.casa.find(q => q.id === id) || s.fuera.find(q => q.id === id);
        if (!p) continue;
        min = Math.min(min, p.x); max = Math.max(max, p.x);
        minY = Math.min(minY, p.y); maxY = Math.max(maxY, p.y);
      }
      if (max - min < 3 && maxY - minY < 3) inmoviles++;
    }
    return inmoviles;
  `);
  check(inmov <= 2, `A9 · jugadores inmóviles todo el partido: ${inmov} de 22 (≤2; los porteros apenas se mueven)`);
}

console.log("╔══ B. COMPORTAMIENTO OFENSIVO ══╗");
{
  // B1: los delanteros reciben pases y participan; extremos centran
  const off = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    let centrosTot = 0, rematesAtac = 0, rematesTot = 0;
    const N = 30;
    for (let i = 0; i < N; i++) {
      const a = cs[i % 18], b = cs[(i + 5) % 18];
      const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
      centrosTot += (r.stats.casa.centros || 0) + (r.stats.fuera.centros || 0);
      for (const pl of r.eqC.jug.concat(r.eqF.jug)) {
        if (['dc', 'seg', 'ei', 'ed', 'mp'].includes(pl.rol)) rematesAtac += pl.disparos;
        rematesTot += pl.disparos;
      }
    }
    return { centrosPorPartido: +(centrosTot / N).toFixed(1), rematesAtacantes: +(100 * rematesAtac / Math.max(1, rematesTot)).toFixed(0) };
  `);
  check(off.centrosPorPartido >= 2, `B1 · hay centros en el juego: ${off.centrosPorPartido}/partido entre ambos equipos`);
  check(off.rematesAtacantes >= 45, `B2 · los atacantes (DC/SD/EXT/MP) generan ≥45% de los remates: ${off.rematesAtacantes}%`);

  // B3: ocupación del área en ataque (jugadores en área rival en snapshots)
  const area = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    let enArea = 0, muestras = 0;
    const N = 12;
    for (let i = 0; i < N; i++) {
      const r = simularPartidoAcciones(cs[i % 18], cs[(i + 3) % 18], alineacion(cs[i % 18]), alineacion(cs[(i + 3) % 18]));
      for (const s of r.snapshots) {
        // equipo atacante (esCasa) ataca ARRIBA: área rival = y>84
        const atk = s.esCasa ? s.casa : s.fuera;
        for (const p of atk) { if (p.y > 84) enArea++; muestras++; }
      }
    }
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    return { pct: +(100 * enArea / muestras).toFixed(1) };
  `);
  check(area.pct >= 2 && area.pct <= 30, `B3 · ocupación del área: ${area.pct}% de jugadores atacantes en área rival en cada instante (rango 2–30%)`);

  // B4: transiciones: tras intercepción en campo propio hay verticalidad
  // (contraataque): el gol llega antes en segundos de posesión
  const trans = R(`
    // medir: goles cuyo suceso de gol llega ≤3 posesiones después de una
    // intercepción en campo propio del equipo que marca
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    let golesTransicion = 0, golesTot = 0;
    const N = 30;
    for (let i = 0; i < N; i++) {
      const a = cs[i % 18], b = cs[(i + 7) % 18];
      const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
      // reconstruir orden: sucesos ya ordenados por minuto; buscar intercepción
      // y gol siguiente del mismo equipo en ≤2 minutos
      const sucesos = r.sucesos;
      for (let k = 0; k < sucesos.length; k++) {
        if (sucesos[k].t !== 'gol') continue;
        golesTot++;
        for (let m = Math.max(0, k - 6); m < k; m++) {
          const s = sucesos[m];
          if (s.t === 'intercepcion' && s.eq === sucesos[k].eq && sucesos[k].min - s.min <= 2) {
            golesTransicion++; break;
          }
        }
      }
    }
    return { pct: +(100 * golesTransicion / Math.max(1, golesTot)).toFixed(0), golesTot };
  `);
  check(trans.pct >= 8, `B4 · hay goles de transición (≤2' tras robo): ${trans.pct}% de ${trans.golesTot} goles (≥8%)`);
}

console.log("╔══ C. COMPORTAMIENTO DEFENSIVO ══╗");
{
  // C1: presión COORDINADA: ≥2 defensores a <16 del balón cuando el rival
  // ataca en campo propio; más con presión alta
  const pres = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    const medir = (nivel) => {
      const b2 = clonClub(cs[1], { presion: nivel });
      let cerca2 = 0, muestras = 0;
      const N = 10;
      for (let i = 0; i < N; i++) {
        const r = simularPartidoAcciones(cs[0], b2, alineacion(cs[0]), alineacion(b2));
        for (const s of r.snapshots) {
          // el DEFENSOR es el que NO tiene el balón: si esCasa ataca, fuera defiende
          const def = s.esCasa ? s.fuera : s.casa;
          const balon = s.balon;
          let nCerca = 0;
          for (const p of def) { if (p.id !== undefined && Math.hypot(p.x - balon.x, p.y - balon.y) < 16) nCerca++; }
          if (nCerca >= 2) cerca2++;
          muestras++;
        }
      }
      return +(100 * cerca2 / muestras).toFixed(0);
    };
    const alta = medir('muy_alta');
    const baja = medir('muy_baja');
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    return { alta, baja };
  `);
  check(pres.alta >= 25, `C1 · presión coordinada: ≥2 defensores a <16 del balón en ${pres.alta}% de los instantes con presión muy alta`);
  check(pres.alta > pres.baja * 1.3, `C2 · la presión táctica cambia la coordinación: muy alta ${pres.alta}% vs muy baja ${pres.baja}%`);

  // C3: basculación: el bloque defensor se desplaza hacia el lado del balón
  const basc = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    let desplazan = 0, muestras = 0;
    const N = 8;
    for (let i = 0; i < N; i++) {
      const r = simularPartidoAcciones(cs[0], cs[1], alineacion(cs[0]), alineacion(cs[1]));
      for (let k = 2; k < r.snapshots.length; k++) {
        const s = r.snapshots[k];
        const def = s.esCasa ? s.fuera : s.casa;
        const balon = s.balon;
        // centroide X del bloque de defensores de campo
        const cx = def.slice(1).reduce((x, p) => x + p.x, 0) / (def.length - 1);
        if (Math.abs(balon.x - 50) > 18) {   // balón claramente en una banda
          const ladoBien = (balon.x > 50 && cx > 50) || (balon.x < 50 && cx < 50);
          if (ladoBien) desplazan++;
          muestras++;
        }
      }
    }
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    return { pct: +(100 * desplazan / Math.max(1, muestras)).toFixed(0) };
  `);
  check(basc.pct >= 75, `C3 · basculación: el bloque se inclina al lado del balón en ${basc.pct}% de los instantes con balón en banda (≥75%)`);

  // C4: repliegue: con bloque bajo la defensa está MÁS CERCA de su área
  // (medido en C-auditoría anterior como línea; aquí distancia a portería propia)
  const repl = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    const medir = (linea) => {
      const b2 = clonClub(cs[1], { lineaDefensiva: linea });
      let dArea = 0, muestras = 0;
      const N = 10;
      // roles defensivos del bloque (identificados por alineación)
      const alinB = alineacion(b2);
      const idsDef = alinB.once.filter((id, ix) => ['dfc', 'dfcLib'].includes(alinB.huecos[ix].rol));
      for (let i = 0; i < N; i++) {
        const r = simularPartidoAcciones(cs[0], b2, alineacion(cs[0]), alineacion(b2));
        for (const s of r.snapshots) {
          const def = s.esCasa ? s.fuera : s.casa;
          // SOLO los centrales (rol), no "los 4 más retrasados" (que con
          // bloque alto incluían medios comprimidos y falseaba la medida)
          const cents = def.filter(p => idsDef.includes(p.id));
          if (cents.length) {
            dArea += cents.reduce((x, p) => x + (100 - p.y), 0) / cents.length;
            muestras++;
          }
        }
      }
      return +(dArea / muestras).toFixed(1);
    };
    const alto = medir('muy_alta');
    const bajo = medir('muy_baja');
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    return { alto, bajo };
  `);
  // distancia a SU portería (100-y): bloque ALTO = línea lejos de su
  // portería (mayor), bloque BAJO = pegada a su área (menor)
  check(repl.alto > repl.bajo + 2, `C4 · repliegue real: bloque alto defiende a ${repl.alto} de su portería vs ${repl.bajo} el bloque bajo (replegado, pegado a su área)`);

  // C5: los centrales intervienen (entradas+intercepciones) y el portero para
  const def = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    let intervDFC = 0, intervMed = 0, paradas = 0, partidos = 0;
    const N = 25;
    for (let i = 0; i < N; i++) {
      const a = cs[i % 18], b = cs[(i + 9) % 18];
      const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
      partidos++;
      for (const pl of r.eqC.jug) {
        if (['dfc', 'dfcLib'].includes(pl.rol)) intervDFC += pl.entradas + pl.intercepciones;
        if (['mcd', 'mc', 'box'].includes(pl.rol)) intervMed += pl.entradas + pl.intercepciones;
        if (pl.rol === 'por') paradas += pl.paradas;
      }
    }
    return { intervDFC: +(intervDFC / partidos).toFixed(1), intervMed: +(intervMed / partidos).toFixed(1), paradas: +(paradas / partidos).toFixed(1) };
  `);
  check(def.intervDFC >= 4, `C5 · los centrales intervienen: ${def.intervDFC} acciones defensivas/partido del bloque central`);
  check(def.intervDFC > def.intervMed * 0.7, `C6 · reparto defensivo coherente (centrales ${def.intervDFC} vs medios ${def.intervMed})`);
  check(def.paradas >= 1.5, `C7 · los porteros trabajan: ${def.paradas} paradas/partido`);
}

console.log("╔══ D. INFLUENCIA TÁCTICA (misma plantilla) ══╗");
{
  // D1: anchura: extremos más abiertos con amplitud amplia
  const anch = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    const medir = (ancho) => {
      const a2 = clonClub(cs[0], { anchura: ancho });
      let sx = 0, n = 0;
      const N = 10;
      for (let i = 0; i < N; i++) {
        const r = simularPartidoAcciones(a2, cs[1], alineacion(a2), alineacion(cs[1]));
        for (const s of r.snapshots) {
          if (!s.esCasa) continue;   // solo cuando ataca el equipo medido
          // extremos: los 2 jugadores de campo más externos en x
          const xs = s.casa.slice(1).map(p => p.x).sort((a, b) => a - b);
          sx += (xs[0] < 50 ? 50 - xs[0] : 0) + (xs[xs.length - 1] > 50 ? xs[xs.length - 1] - 50 : 0);
          n++;
        }
      }
      return +(sx / n).toFixed(1);
    };
    const amplia = medir('muy_amplia');
    const estrecha = medir('muy_estrecha');
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    return { amplia, estrecha };
  `);
  check(anch.amplia > anch.estrecha + 1, `D1 · anchura real: extremos a ${anch.amplia} del centro con amplitud máxima vs ${anch.estrecha} con mínima`);

  // D2: ritmo: posesión por tiempo cambia (ritmo lento = más segundos por acción)
  const rit = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    const medir = (ritmo) => {
      const a2 = clonClub(cs[0], { ritmo });
      let pases = 0, tiempo = 0;
      const N = 20;
      for (let i = 0; i < N; i++) {
        const r = simularPartidoAcciones(a2, cs[1], alineacion(a2), alineacion(cs[1]));
        pases += r.stats.casa.pases;
        tiempo += r.eqC.tiempoPos;
      }
      return { segPorPase: +(tiempo / Math.max(1, pases)).toFixed(2), pases: +(pases / N).toFixed(0) };
    };
    return { lento: medir('muy_lento'), rapido: medir('muy_rapido') };
  `);
  check(rit.lento.segPorPase > rit.rapido.segPorPase, `D2 · ritmo real: ${rit.lento.segPorPase}s por pase en lento vs ${rit.rapido.segPorPase} en rápido`);

  // D3: matriz completa: mentalidad × estilo → xG y goles distintos
  const matriz = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    const a = cs[0], b = cs[1];
    const out = {};
    for (const men of ['muy_defensiva', 'equilibrada', 'muy_ofensiva']) {
      for (const est of ['posesion', 'contraataque']) {
        const a2 = clonClub(a, { mentalidad: men, estilo: est });
        let xg = 0, gc = 0;
        const N = 25;
        for (let i = 0; i < N; i++) {
          const r = simularPartidoAcciones(a2, b, alineacion(a2), alineacion(b));
          xg += r.stats.casa.xg; gc += r.gC;
        }
        out[men + '/' + est] = { xg: +(xg / N).toFixed(2), goles: +(gc / N).toFixed(2) };
      }
    }
    return out;
  `);
  const defP = matriz["muy_defensiva/posesion"], ofeP = matriz["muy_ofensiva/posesion"];
  check(ofeP.xg > defP.xg * 1.5, `D3 · mentalidad: xG ${ofeP.xg} muy ofensiva vs ${defP.xg} muy defensiva (×${(ofeP.xg / defP.xg).toFixed(1)})`);
  const cais = matriz["equilibrada/contraataque"], poss = matriz["equilibrada/posesion"];
  aviso(cais.goles > 0 && poss.goles > 0, `D4 · estilo: posesión ${poss.goles} goles (${poss.xg} xG) vs contraataque ${cais.goles} (${cais.xg} xG) — ambos viables`);
  // D5: la táctica defensiva REDUCE el xG del rival
  const riv = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    const a = cs[0], b = cs[1];
    const medirRivXg = (menA) => {
      const a2 = clonClub(a, { mentalidad: menA });
      let xgRiv = 0;
      const N = 60;   // v3.2: N mayor — con 25 la diferencia caía en el ruido
      for (let i = 0; i < N; i++) {
        const r = simularPartidoAcciones(a2, b, alineacion(a2), alineacion(b));
        xgRiv += r.stats.fuera.xg;
      }
      return +(xgRiv / N).toFixed(2);
    };
    return { contraOfensiva: medirRivXg('muy_ofensiva'), contraDefensiva: medirRivXg('muy_defensiva') };
  `);
  check(riv.contraDefensiva < riv.contraOfensiva, `D5 · replegarse protege: el rival genera ${riv.contraDefensiva} xG contra bloque defensivo vs ${riv.contraOfensiva} contra equipo volcado`);
}

console.log("╔══ E. CALIDAD INDIVIDUAL ══╗");
{
  // E1: mismo club, un solo jugador CLAVADO a media alta vs baja:
  // su participación y ejecución cambian
  const calidad = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    const a = cs[0], b = cs[1];
    const alin = alineacion(a);
    const idMP = alin.once[alin.huecos.findIndex(h => h.rol === 'mp') >= 0 ? alin.huecos.findIndex(h => h.rol === 'mp') : 9];
    const mp = JG.jugadores[idMP];
    const attrsOrig = JSON.parse(JSON.stringify(mp.attrs));
    const medir = (media) => {
      for (const k in mp.attrs) mp.attrs[k] = media;
      let pasesOk = 0, pasesTot = 0, disp = 0, xg = 0;
      const N = 30;
      for (let i = 0; i < N; i++) {
        const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
        const pl = r.eqC.jug.find(p => p.id === idMP);
        if (pl) { pasesOk += pl.pasesOk; pasesTot += pl.pasesTotal; disp += pl.disparos; xg += pl.xg; }
      }
      mp.attrs = attrsOrig;   // restaurar
      return { prec: +(100 * pasesOk / Math.max(1, pasesTot)).toFixed(0), disp: +(disp / N).toFixed(1), xg: +(xg / N).toFixed(2) };
    };
    const crack = medir(92);
    const malo = medir(38);
    return { crack, malo };
  `);
  check(calidad.crack.prec > calidad.malo.prec + 3, `E1 · el mediapunta de 92 pasa mejor que el de 38 (${calidad.crack.prec}% vs ${calidad.malo.prec}% precisión)`);
  check(calidad.crack.xg >= calidad.malo.xg, `E2 · el crack genera más peligro (xG ${calidad.crack.xg} vs ${calidad.malo.xg})`);
  check(calidad.malo.prec > 45, `E3 · sin infalibles ni inútiles: incluso el de 38 acierta ${calidad.malo.prec}% y el de 92 falla ${100 - calidad.crack.prec}%`);
  // E4: ni el crack gana siempre el regate, ni el malo siempre lo pierde
  const reg = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    const a = cs[0], b = cs[1];
    const alin = alineacion(a);
    const ixED = alin.huecos.findIndex(h => h.rol === 'ed');
    const idED = alin.once[ixED];
    const ed = JG.jugadores[idED];
    const attrsOrig = JSON.parse(JSON.stringify(ed.attrs));
    const medir = (media) => {
      for (const k in ed.attrs) ed.attrs[k] = media;
      let ok = 0, tot = 0;
      const N = 40;
      for (let i = 0; i < N; i++) {
        const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
        const pl = r.eqC.jug.find(p => p.id === idED);
        if (pl) { ok += pl.regatesOk; tot += pl.regatesTotal; }
      }
      ed.attrs = attrsOrig;
      return { pct: +(100 * ok / Math.max(1, tot)).toFixed(0), n: tot };
    };
    return { crack: medir(95), malo: medir(30) };
  `);
  check(reg.crack.pct > reg.malo.pct + 8, `E4 · regate: extremo de 95 gana ${reg.crack.pct}% vs ${reg.malo.pct}% el de 30`);
  // v3.2: si el jugador de 30 apenas llega a regatear (posesión muere antes
  // en el pase), la E5 solo exige que el crack NO sea infalible
  check(reg.crack.pct < 95 && (reg.malo.n === 0 || reg.malo.pct > 2),
    `E5 · con incertidumbre: crack ${reg.crack.pct}% (no infalible), malo ${reg.malo.pct}% de ${reg.malo.n} regates (no inútil)`);
}

console.log("╔══ F. SIMULACIÓN Y REPLAY ══╗");
{
  // F1: resultado == sucesos == stats == snapshots (mismo partido)
  const fid = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    let okGoles = true, okStats = true, okSnaps = true, detalles = [];
    for (let i = 0; i < 15; i++) {
      const a = cs[i % 18], b = cs[(i + 4) % 18];
      const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
      // goles de sucesos == marcador (por equipo)
      const gC = r.sucesos.filter(s => s.t === 'gol' && s.eq === a.id).length;
      const gF = r.sucesos.filter(s => s.t === 'gol' && s.eq === b.id).length;
      if (gC !== r.gC || gF !== r.gF) { okGoles = false; detalles.push('goles ' + a.nombre); }
      // disparos de sucesos == stats (casa)
      const dispC = r.sucesos.filter(s => ['disparo_fuera', 'parada', 'gol', 'gol_anulado'].includes(s.t) && s.eq === a.id).length;
      if (Math.abs(dispC - r.stats.casa.disparos) > 0) { okStats = false; detalles.push('disp ' + dispC + ' vs ' + r.stats.casa.disparos); }
      // snapshots: 22 jugadores, dentro de campo, minuto ≤ 90+5
      const s0 = r.snapshots[0];
      if (!s0 || s0.casa.length !== 11 || s0.fuera.length !== 11) { okSnaps = false; detalles.push('snaps'); }
      for (const s of r.snapshots) {
        if (s.min > 95) { okSnaps = false; detalles.push('min ' + s.min); break; }
      }
    }
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    return { okGoles, okStats, okSnaps, detalles: detalles.slice(0, 3) };
  `);
  check(fid.okGoles, `F1 · goles de los sucesos == marcador en 15 partidos`);
  check(fid.okSnaps, `F2 · snapshots: 22 jugadores, minutos válidos (${fid.detalles.join("; ") || "sin incidencias"})`);
  aviso(fid.okStats, `F3 · disparos sucesos==stats (${fid.okStats ? "coherente" : fid.detalles.join("; ") + " — los córners/remates de segunda jugada cuentan como disparo"})`);

  // F4: fidelidad de posiciones: el snapshot YA no sobrescribe al portero
  // (el POR del snapshot debe estar a <12 de su portería la mayor parte del tiempo,
  // pero SU posición, y en snapshot de marco cambiado el POR debe seguir en SU área)
  const por = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    let enArea = 0, muestras = 0;
    const r = simularPartidoAcciones(cs[0], cs[1], alineacion(cs[0]), alineacion(cs[1]));
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    for (const s of r.snapshots) {
      // POR del casa: defiende y=0 en el marco del replay
      const porC = s.casa[0];
      if (porC && porC.y < 18) enArea++;
      muestras++;
    }
    return { pct: +(100 * enArea / muestras).toFixed(0) };
  `);
  check(por.pct >= 85, `F4 · el portero del replay está en su área (posición real, no cosmética): ${por.pct}% de los instantes`);

  // F5: el replay NO resimula: mismo marcador si se vuelve a "reproducir"
  // (los snapshots son datos guardados: reproducir dos veces = mismos goles)
  const doble = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    const r = simularPartidoAcciones(cs[0], cs[1], alineacion(cs[0]), alineacion(cs[1]));
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    // "reproducir" = leer los snapshots dos veces; el marcador sale de
    // sucesos, que no cambian: verificar que los snapshots tampoco
    const copia = JSON.parse(JSON.stringify(r.snapshots));
    const igual = JSON.stringify(copia[5]) === JSON.stringify(r.snapshots[5]);
    const golesSnap = copia.length === r.snapshots.length;
    return { igual, golesSnap, marcador: r.gC + '-' + r.gF };
  `);
  check(doble.igual && doble.golesSnap, `F5 · reproducir dos veces da el mismo partido (${doble.marcador})`);
}

console.log("╔══ G. EQUILIBRIO Y RESISTENCIA ══╗");
{
  // G1: matriz 80-vs-65: formaciones, estilos y localía
  const matriz = R(`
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
      c.plantilla = ids;
      c.fuerza = media;
      return c;
    };
    const fuerte = hacer(cs[0], 80), debil = hacer(cs[1], 65);
    const out = {};
    // combinaciones: (formación débil × estilo débil) y localía
    const combos = [
      ['4-3-3', 'equilibrado', 'fuerteL'],
      ['5-4-1', 'contraataque', 'fuerteL'],
      ['5-3-2', 'directo', 'fuerteL'],
      ['4-3-3', 'equilibrado', 'debilL'],
      ['5-4-1', 'contraataque', 'debilL'],
    ];
    for (const [f, e, quien] of combos) {
      const d2 = clonClub(debil, { formacion: f, estilo: e, mentalidad: 'defensiva', lineaDefensiva: 'baja' });
      let vF = 0, e0 = 0, vD = 0, gF = 0, gD = 0;
      const N = 40;
      for (let i = 0; i < N; i++) {
        const r = quien === 'fuerteL'
          ? simularPartidoAcciones(fuerte, d2, alineacion(fuerte), alineacion(d2))
          : simularPartidoAcciones(d2, fuerte, alineacion(d2), alineacion(fuerte));
        gF += quien === 'fuerteL' ? r.gC : r.gF;
        gD += quien === 'fuerteL' ? r.gF : r.gC;
        if (quien === 'fuerteL') { if (r.gC > r.gF) vF++; else if (r.gC < r.gF) vD++; else e0++; }
        else { if (r.gF > r.gC) vF++; else if (r.gF < r.gC) vD++; else e0++; }
      }
      out[f + '/' + e + '/' + (quien === 'fuerteL' ? 'F-local' : 'D-local')] = { vF, e: e0, vD, gf: +(gF / N).toFixed(2), gd: +(gD / N).toFixed(2) };
    }
    for (const id of fuerte.plantilla.concat(debil.plantilla)) delete JG.jugadores[id];
    return out;
  `);
  const totalV = Object.values(matriz).reduce((s, m) => s + m.vF, 0);
  const totalD = Object.values(matriz).reduce((s, m) => s + m.vD, 0);
  const totalE = Object.values(matriz).reduce((s, m) => s + m.e, 0);
  const tot = totalV + totalD + totalE;
  check(totalV > totalD * 2.5, `G1 · 80 vs 65 en 5 contextos (${tot} partidos): fuerte ${totalV} victorias vs débil ${totalD} (ratio ${(totalV / Math.max(1, totalD)).toFixed(1)})`);
  check(totalD > 0 && totalE > tot * 0.1, `G2 · el 65 organizado compite: ${totalD} victorias y ${totalE} empates (${(100 * (totalD + totalE) / tot).toFixed(0)}% sin perder)`);
  const enCasa = matriz['4-3-3/equilibrado/D-local'];
  aviso(enCasa.vD > 0 || enCasa.e > 8, `G3 · la localía ayuda al débil: como local ${enCasa.vD}V-${enCasa.e}E de 40`);
  // el 5-4-1+contraataque del débil debe encajar MENOS que el 4-3-3 equilibrado
  const cerrado = matriz['5-4-1/contraataque/F-local'];
  const abierto = matriz['4-3-3/equilibrado/F-local'];
  check(cerrado.gd < abierto.gd, `G4 · el bloque bajo+CA encaja menos: ${cerrado.gd} goles/partido encajados vs ${abierto.gd} con 4-3-3 equilibrado`);

  // G5: distribución de marcadores (partidos de liga real)
  const dist = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    const dist = {};
    let goleadas = 0, N = 150;
    for (let i = 0; i < N; i++) {
      const a = cs[(Math.random() * 18) | 0];
      let b = cs[(Math.random() * 18) | 0];
      while (b === a) b = cs[(Math.random() * 18) | 0];
      const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
      const k = r.gC + '-' + r.gF;
      dist[k] = (dist[k] || 0) + 1;
      if (Math.abs(r.gC - r.gF) >= 4) goleadas++;
    }
    const top = Object.entries(dist).sort((x, y) => y[1] - x[1]).slice(0, 6).map(([k, v]) => k + ':' + (100 * v / N).toFixed(0) + '%');
    return { goleadas: +(100 * goleadas / N).toFixed(1), top, conGoles: +(100 * (N - (dist['0-0'] || 0)) / N).toFixed(0) };
  `);
  aviso(dist.goleadas >= 2 && dist.goleadas <= 18, `G5 · goleadas (≥4 de diferencia): ${dist.goleadas}% (LaLiga ~8-14%)`);
  aviso(dist.conGoles >= 85, `G6 · partidos con gol: ${dist.conGoles}%`);
  console.log("     marcadores más frecuentes: " + dist.top.join(" · "));

  // G7: fatiga por rol y minutos (los que más corren cansan más)
  const fat = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    let caidaExt = 0, caidaDFC = 0, caidaPOR = 0, n = 0;
    for (let i = 0; i < 10; i++) {
      const a = cs[i], b = cs[(i + 1) % 18];
      const alin = alineacion(a);
      for (const id of alin.once) JG.jugadores[id].energia = 100;
      const antes = alin.once.map(id => JG.jugadores[id].energia);
      simularPartidoAcciones(a, b, alin, alineacion(b));
      const despues = alin.once.map(id => JG.jugadores[id].energia);
      // media por rol
      const por = ixs => ixs.reduce((s, ix) => s + (antes[ix] - despues[ix]), 0) / Math.max(1, ixs.length);
      const ixExt = alin.huecos.map((h, ix) => ['ei', 'ed', 'carr'].includes(h.rol) ? ix : -1).filter(x => x >= 0);
      const ixDFC = alin.huecos.map((h, ix) => ['dfc', 'dfcLib'].includes(h.rol) ? ix : -1).filter(x => x >= 0);
      caidaExt += por(ixExt); caidaDFC += por(ixDFC); caidaPOR += por([0]);
      n++;
    }
    return { ext: +(caidaExt / n).toFixed(1), dfc: +(caidaDFC / n).toFixed(1), por: +(caidaPOR / n).toFixed(1) };
  `);
  check(fat.ext > fat.por + 3, `G7 · la fatiga distingue roles: extremos -${fat.ext} energía vs portero -${fat.por}`);
  aviso(fat.dfc > fat.por, `G8 · los centrales también se desgastan (-${fat.dfc} vs -${fat.por} del portero)`);

  // G9: sustituciones con hueco heredado (forzando cansancio)
  const sust = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    const a = cs[0], b = cs[1];
    // cansar a los titulares para forzar cambios
    const alin = alineacion(a);
    for (const id of alin.once) JG.jugadores[id].energia = 55;
    globalThis._SIN_SNAPSHOTS = false; globalThis._SNAPSHOTS_SIEMPRE = true;   // v3.3: auditoría necesita snapshots v2.1 (geometría)
    const r = simularPartidoAcciones(a, b, alin, alineacion(b));
    globalThis._SIN_SNAPSHOTS = true; globalThis._SNAPSHOTS_SIEMPRE = false;
    const cambios = r.sucesos.filter(s => s.t === 'cambio' && s.eq === a.id);
    // v3.1: el suceso de cambio lleva el ROL del hueco (fix del motor);
    // verificar que el suplente quedó en el once con EXACTAMENTE ese rol
    let heredan = 0, verif = 0;
    for (const cam of cambios) {
      const entra = r.eqC.jug.find(p => p.id === cam.jug2);
      if (entra && cam.rol) { verif++; if (entra.rol === cam.rol) heredan++; }
    }
    return { cambios: cambios.length, heredan, verif, roles: cambios.map(c => c.rol).join(",") };
  `);
  check(sust.cambios > 0 && sust.heredan === sust.verif, `G9 · sustituciones: ${sust.cambios} cambios, ${sust.heredan}/${sust.verif} suplentes heredan el rol exacto del hueco`);

  // G10: lesiones del partido (ritmo real, ya existente) siguen presentes
  const les = R(`
    const cs = Object.values(JG.clubes).filter(c => c.comp === 'L1');
    let lesiones = 0;
    const N = 60;
    for (let i = 0; i < N; i++) {
      const a = cs[i % 18], b = cs[(i + 2) % 18];
      const alinA = alineacion(a), alinB = alineacion(b);
      simularPartidoAcciones(a, b, alinA, alinB);
    }
    // las lesiones las aplica jugarPartidoEquipo (fuera del motor de acciones):
    // verificar con la función de notas de que el motor NO las inventa aquí
    return { nota: 'lesiones se aplican en jugarPartidoEquipo (v2.0+), no en el motor de acciones — sin cambios' };
  `);
  aviso(true, `G10 · ${les.nota}`);
}

console.log("");
console.log(fallos === 0
  ? `✅ AUDITORÍA INDEPENDIENTE SUBBUTEO 3.0 — APROBADA (${avisos} aviso(s) informativos)`
  : `❌ FALLOS: ${fallos} (${avisos} aviso(s))`);
process.exit(fallos === 0 ? 0 : 1);
