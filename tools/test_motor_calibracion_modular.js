// Pruebas modulares de calibración del motor: F13 y F20.
// Ejecuta es/ directamente; no carga monolitos ni utiliza vm.
"use strict";

const path = require("path");
const RAIZ = path.join(__dirname, "..");

let fallos = 0;

function check(ok, mensaje) {
  console.log("  " + (ok ? "✓ " : "✗ ") + mensaje);
  if (!ok) fallos++;
}

function crearAleatorio(seed) {
  let a = seed;
  return function () {
    a |= 0;
    a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const [core, temporada, motor, futbol] = await Promise.all([
    import(path.join(RAIZ, "es/core/index.js")),
    import(path.join(RAIZ, "es/temporada/index.js")),
    import(path.join(RAIZ, "es/motor/index.js")),
    import(path.join(RAIZ, "es/futbol/index.js"))
  ]);

  const JG = core.JG;
  const simularPartidoAcciones = motor.simularPartidoAcciones;
  const alineacion = futbol.alineacion;

  check(typeof temporada.nuevaPartida === "function",
    "nuevaPartida disponible");
  check(typeof simularPartidoAcciones === "function",
    "simularPartidoAcciones disponible");
  check(typeof alineacion === "function",
    "alineacion disponible");

  if (
    typeof temporada.nuevaPartida !== "function" ||
    typeof simularPartidoAcciones !== "function" ||
    typeof alineacion !== "function"
  ) {
    throw new Error("Faltan funciones necesarias para la calibración");
  }

  // Misma semilla Mulberry32 del test legacy.
  Math.random = crearAleatorio(20261221);
  globalThis._SIMULACION_MASIVA = true;
  globalThis._SIN_SNAPSHOTS = true;

  console.log("\n=== INICIALIZACIÓN MODULAR ===");
  temporada.nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });

  const l1 = Object.values(JG.clubes).filter(c => c.comp === "L1");
  check(l1.length === 20, "L1 contiene 20 clubes (" + l1.length + ")");

  if (l1.length !== 20) {
    throw new Error("La prueba requiere exactamente 20 clubes L1");
  }

  // ==========================================================
  // F13. CALIBRACIÓN ESTADÍSTICA DEL MOTOR
  // ==========================================================

  console.log("\n=== F13. Calibración estadística del motor ===");

  const snapEstado = () => {
    const s = {};
    for (const c of l1) {
      for (const id of c.plantilla) {
        const j = JG.jugadores[id];
        if (j) {
          s[id] = {
            energia: j.energia,
            forma: j.forma,
            lesionDias: j.lesionDias,
            lesionTipo: j.lesionTipo,
            lesionTotal: j.lesionTotal
          };
        }
      }
    }
    return s;
  };

  const restoreEstado = s => {
    for (const id in s) {
      if (JG.jugadores[id]) Object.assign(JG.jugadores[id], s[id]);
    }
  };

  let g = 0;
  let disp = 0;
  let puerta = 0;
  let empates = 0;
  let xg = 0;
  const N = 300;

  for (let i = 0; i < N; i++) {
    const estado = snapEstado();
    const a = l1[(Math.random() * l1.length) | 0];
    let b = l1[(Math.random() * l1.length) | 0];

    while (b === a) {
      b = l1[(Math.random() * l1.length) | 0];
    }

    const r = simularPartidoAcciones(
      a, b, alineacion(a), alineacion(b)
    );

    restoreEstado(estado);

    g += r.gC + r.gF;
    disp += r.stats.casa.disparos + r.stats.fuera.disparos;
    puerta += r.stats.casa.disparosPuerta + r.stats.fuera.disparosPuerta;
    xg += r.stats.casa.xg + r.stats.fuera.xg;

    if (r.gC === r.gF) empates++;
  }

  check(
    g / N >= 2.4 && g / N <= 3.05,
    "goles/partido " + (g / N).toFixed(2) +
      " (objetivo 2.4-3.05)"
  );

  check(
    disp / (2 * N) >= 10 && disp / (2 * N) <= 16,
    "disparos/equipo " + (disp / (2 * N)).toFixed(1)
  );

  check(
    puerta / (2 * N) >= 3 && puerta / (2 * N) <= 6.4,
    "a puerta " + (puerta / (2 * N)).toFixed(1) +
      " (rango 3-6.4)"
  );

  check(
    empates / N >= 0.16 && empates / N <= 0.32,
    "empates " + (empates / N * 100).toFixed(1) + "%"
  );

  check(
    Math.abs(xg / (2 * N) - g / (2 * N)) < 0.25,
    "xG ≈ goles (" + (xg / (2 * N)).toFixed(2) +
      " vs " + (g / (2 * N)).toFixed(2) + ")"
  );

  const top = l1.slice()
    .sort((a, b) => b.fuerza - a.fuerza)
    .slice(0, 3);

  const bot = l1.slice()
      .sort((a, b) => a.fuerza - b.fuerza)
    .slice(0, 3);

  let vTop = 0;
  let vBot = 0;

  for (let i = 0; i < 60; i++) {
    const estado = snapEstado();
    const a = top[i % 3];
    const b = bot[i % 3];

    const r = simularPartidoAcciones(
      a, b, alineacion(a), alineacion(b)
    );

    restoreEstado(estado);

    if (r.gC > r.gF) vTop++;
    else if (r.gC < r.gF) vBot++;
  }

  check(
    vTop > vBot * 2,
    "top3 gana claramente a bottom3 (" + vTop + "-" + vBot + ")"
  );

  // ==========================================================
  // F20. ÁRBITROS Y VAR
  // ==========================================================

  console.log("\n=== F20. Árbitros y VAR ===");

  let pen = 0;
  let anulados = 0;
  const arbs = new Set();
  const N20 = 150;

  for (let i = 0; i < N20; i++) {
    const a = l1[i % 20];
    const b = l1[(i + 5) % 20];

    const r = simularPartidoAcciones(
      a, b, alineacion(a), alineacion(b)
    );

    if (r.arbitro) arbs.add(r.arbitro.criterio);

    for (const s of r.sucesos) {
      if (s.t === "penalti" || s.t === "penalti_fallado") pen++;
      if (s.t === "gol_anulado") anulados++;
    }
  }

  check(
    pen / N20 < 0.5,
    "penaltis razonables: " + (pen / N20).toFixed(2) + "/partido"
  );

  check(
    anulados / N20 < 0.4,
    "VAR no abusa: " + (anulados / N20).toFixed(2) +
      " goles anulados/partido"
  );

  check(
    arbs.size >= 2,
    "árbitros con criterios variados: " + [...arbs].join(",")
  );

  console.log(
    fallos === 0
      ? "\nOK: F13 y F20 modulares superados"
      : "\nERROR: " + fallos + " prueba(s) fallida(s)"
  );

  process.exitCode = fallos === 0 ? 0 : 1;
}

main().catch(error => {
  console.error("ERROR:", error.stack || error.message);
  process.exitCode = 1;
});
