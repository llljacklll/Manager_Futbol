"use strict";

const path = require("path");
const RAIZ = path.join(__dirname, "..");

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
  const simular = motor.simularPartidoAcciones;
  const alineacion = futbol.alineacion;

  Math.random = crearAleatorio(20261230);
  globalThis._SIMULACION_MASIVA = true;
  globalThis._SIN_SNAPSHOTS = true;

  temporada.nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });

  const clubes = Object.values(JG.clubes)
    .filter(c => c.comp === "L1");

  if (clubes.length !== 20) {
    throw new Error("Se esperaban 20 clubes L1; encontrados: " + clubes.length);
  }

  function guardarEstado() {
    const estado = {};
    for (const c of clubes) {
      for (const id of c.plantilla) {
        const j = JG.jugadores[id];
        if (!j) continue;
        estado[id] = {
          energia: j.energia,
          forma: j.forma,
          lesionDias: j.lesionDias,
          lesionTipo: j.lesionTipo,
          lesionTotal: j.lesionTotal
        };
      }
    }
    return estado;
  }

  function restaurarEstado(estado) {
    for (const id in estado) {
      if (JG.jugadores[id]) {
        Object.assign(JG.jugadores[id], estado[id]);
      }
    }
  }

  const N = 1000;
  const total = {
    goles: 0,
    xg: 0,
    disparos: 0,
    puerta: 0,
    anulados: 0,
    penaltis: 0,
    penaltisGol: 0,
    penaltisFallados: 0,
    golesEventos: 0
  };

  console.log("Diagnóstico de calibración: " + N + " partidos");
  console.log("Semilla: 20261230");

  for (let i = 0; i < N; i++) {
    const estado = guardarEstado();

    const a = clubes[(Math.random() * clubes.length) | 0];
    let b;
    do {
      b = clubes[(Math.random() * clubes.length) | 0];
    } while (b === a);

    const r = simular(a, b, alineacion(a), alineacion(b));

    total.goles += r.gC + r.gF;
    total.xg += r.stats.casa.xg + r.stats.fuera.xg;
    total.disparos += r.stats.casa.disparos + r.stats.fuera.disparos;
    total.puerta += r.stats.casa.disparosPuerta + r.stats.fuera.disparosPuerta;

    for (const s of r.sucesos) {
      if (s.t === "gol") {
        total.golesEventos++;
        if (s.tipo === "penalti") {
          total.penaltis++;
          total.penaltisGol++;
        }
      } else if (s.t === "gol_anulado") {
        total.anulados++;
      } else if (s.t === "penalti_fallado") {
        total.penaltis++;
        total.penaltisFallados++;
      }
    }

    restaurarEstado(estado);

    if ((i + 1) % 100 === 0) {
      console.log("  " + (i + 1) + "/" + N);
    }
  }

  const media = n => (n / N).toFixed(3);
  const diferencia = total.xg - total.goles;
  const golesPreVAR = total.goles + total.anulados;
  const residualSinVAR = total.xg - golesPreVAR;

  console.log("\n===== RESULTADOS =====");
  console.log("Partidos:             " + N);
  console.log("Goles válidos/partido:" + media(total.goles));
  console.log("xG/partido:           " + media(total.xg));
  console.log("Diferencia xG-goles:  " + media(diferencia));
  console.log("Disparos/partido:     " + media(total.disparos));
  console.log("A puerta/partido:     " + media(total.puerta));

  console.log("\n===== VAR =====");
  console.log("Goles anulados:       " + total.anulados);
  console.log("Goles antes del VAR:  " + golesPreVAR);
  console.log("Anulación observada:  " +
    (golesPreVAR ? (100 * total.anulados / golesPreVAR).toFixed(2) : "0") + "%");

  console.log("\n===== PENALTIS =====");
  console.log("Penaltis:             " + total.penaltis);
  console.log("Marcados:             " + total.penaltisGol);
  console.log("Fallados:             " + total.penaltisFallados);

  console.log("\n===== DESCOMPOSICIÓN =====");
  console.log("xG - goles preVAR:  " + residualSinVAR.toFixed(3));

  console.log("xG - goles válidos:   " + diferencia.toFixed(3));
  console.log("Goles en eventos:     " + total.golesEventos);
  console.log("Goles en marcador:    " + total.goles);

  if (total.golesEventos !== total.goles) {
    throw new Error("Los goles de los eventos no coinciden con el marcador");
  }

  if (total.penaltis !== total.penaltisGol + total.penaltisFallados) {
    throw new Error("El recuento de penaltis no cuadra");
  }

  console.log("\nOK: diagnóstico terminado; no se modificó producción.");
}

main().catch(error => {
  console.error("ERROR:", error.stack || error.message);
  process.exitCode = 1;
});
