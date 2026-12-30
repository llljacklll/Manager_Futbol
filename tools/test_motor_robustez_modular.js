"use strict";

// Prueba modular F16: robustez configurable de una o tres temporadas.
// Solo utiliza es/. No carga monolitos, src/ ni vm.

const path = require("path");
const RAIZ = path.resolve(__dirname, "..");

let total = 0;
let fallos = 0;

function check(nombre, condicion, detalle) {
  total++;
  if (condicion) {
    console.log("  ✓ " + nombre + (detalle ? " (" + detalle + ")" : ""));
  } else {
    fallos++;
    console.error("  ✗ " + nombre + (detalle ? " (" + detalle + ")" : ""));
  }
}

function seededRandom(seed) {
  let a = seed >>> 0;
  return function () {
    a += 0x6D2B79F5;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

async function main() {
  const NUM_TEMPORADAS = process.env.MOTOR_ROBUSTEZ_RAPIDA === "1" ? 1 : 3;
  const randomOriginal = Math.random;
  const simulacionOriginal = globalThis._SIMULACION_MASIVA;

  Math.random = seededRandom(20261230);
  globalThis._SIMULACION_MASIVA = true;

  try {
    const [core, temporada] = await Promise.all([
      import(path.join(RAIZ, "es/core/index.js")),
      import(path.join(RAIZ, "es/temporada/index.js"))
    ]);

    const { JG, nombreTemporada } = core;
    const {
      nuevaPartida,
      avanzarDia,
      finDeTemporada,
      validarEstado
    } = temporada;

    console.log("\n=== INICIALIZACIÓN F16 MODULAR ===");

    nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });

    const temporadaInicial = JG.temporada;
    const diaInicial = JG.dia;

    check("partida modular inicializada",
      JG.clubUsuario != null && JG.clubes[JG.clubUsuario] != null);

    check("funciones del ciclo disponibles",
      typeof avanzarDia === "function" &&
      typeof finDeTemporada === "function" &&
      typeof validarEstado === "function");

    console.log("\n=== F16. ROBUSTEZ: " + NUM_TEMPORADAS + " TEMPORADA(S) ===");

    let errorLargo = null;
    let temporadasCompletadas = 0;

    try {
      for (let t = 0; t < NUM_TEMPORADAS; t++) {
        let guard = 0;

        while (JG.dia <= 300 && guard++ < 400) {
          avanzarDia();
        }

        if (JG.dia <= 300) {
          throw new Error(
            "No se alcanzó el día 301. Día actual: " + JG.dia
          );
        }

        finDeTemporada();
        temporadasCompletadas++;

        console.log(
          "  Temporada " + (t + 1) + "/" + NUM_TEMPORADAS + " cerrada: " +
          nombreTemporada(JG.temporada) +
          " | día " + JG.dia
        );
      }
    } catch (error) {
      errorLargo = error;
    }

    check(NUM_TEMPORADAS + " temporada(s) sin excepciones",
      !errorLargo,
      errorLargo ? errorLargo.message : temporadasCompletadas + " completadas");

    check("cierres de temporada ejecutados",
      temporadasCompletadas === NUM_TEMPORADAS,
      temporadasCompletadas + "/" + NUM_TEMPORADAS);

    check("contador de temporadas coherente",
      JG.temporada === temporadaInicial + NUM_TEMPORADAS,
      String(temporadaInicial) + " → " + String(JG.temporada));

    console.log("\n=== VALIDACIÓN FINAL ===");

    let errores = [];

    try {
      errores = validarEstado();
      check("validador global limpio",
        errores.length === 0,
        errores.length ? errores.slice(0, 3).join(" | ") : "0 errores");
    } catch (error) {
      check("validador global ejecutado", false, error.message);
    }

    const barcelona = JG.clubes[JG.clubUsuario];

    check("Barcelona conserva plantilla",
      !!barcelona && barcelona.plantilla.length >= 15,
      barcelona ? barcelona.plantilla.length + " jugadores" : "no encontrado");

    console.log("\n======================================");
    console.log("RESULTADO F16: " + (total - fallos) + "/" +
      total + " comprobaciones superadas");
    console.log("Día inicial: " + diaInicial);
    console.log("Temporada final: " + nombreTemporada(JG.temporada));
    console.log("======================================");

    if (fallos) {
      console.error("F16 MODULAR: " + fallos + " FALLOS");
      process.exitCode = 1;
    } else {
      console.log("OK: F16 robustez modular superada");
    }
  } finally {
    Math.random = randomOriginal;

    if (simulacionOriginal === undefined) {
      delete globalThis._SIMULACION_MASIVA;
    } else {
      globalThis._SIMULACION_MASIVA = simulacionOriginal;
    }
  }
}

main().catch(error => {
  console.error("\nERROR FATAL F16:");
  console.error(error && error.stack ? error.stack : error);
  process.exitCode = 1;
});
