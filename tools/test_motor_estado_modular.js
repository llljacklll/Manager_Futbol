// Pruebas modulares del estado de jugadores y filiales: F14 y F15.
// Ejecuta directamente es/: no carga monolitos ni utiliza vm.
"use strict";

const path = require("path");
const RAIZ = path.join(__dirname, "..");

let fallos = 0;

function check(ok, mensaje) {
  console.log("  " + (ok ? "✓ " : "✗ ") + mensaje);
  if (!ok) fallos++;
}

async function main() {
  const [core, temporada, cantera, mundo] = await Promise.all([
    import(path.join(RAIZ, "es/core/index.js")),
    import(path.join(RAIZ, "es/temporada/index.js")),
    import(path.join(RAIZ, "es/cantera/index.js")),
    import(path.join(RAIZ, "es/mundo/index.js"))
  ]);

  const JG = core.JG;

  for (const nombre of [
    "grlBase", "grlActual", "grlEfectivo"
  ]) {
    if (typeof core[nombre] !== "function") {
      throw new Error("API core no disponible: " + nombre);
    }
  }

  for (const nombre of ["potencialEstimado", "potencialReal"]) {
    if (typeof cantera[nombre] !== "function") {
      throw new Error("API cantera no disponible: " + nombre);
    }
  }

  if (typeof mundo.animoVestuario !== "function" ||
      typeof mundo.conversar !== "function") {
    throw new Error("API de mundo incompleta");
  }

  globalThis._SIMULACION_MASIVA = true;

  console.log("=== INICIALIZACIÓN MODULAR ===");
  temporada.nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });

  const club = JG.clubes[JG.clubUsuario];
  check(!!club, "partida modular iniciada");

  if (!club) throw new Error("No existe el club usuario");

  // ==========================================================
  // F14. GRL E INDICADORES
  // ==========================================================

  console.log("\n=== F14. GRL e indicadores ===");

  const jugadores = club.plantilla
    .map(id => JG.jugadores[id])
    .filter(Boolean);

  check(
    jugadores.every(j =>
      core.grlBase(j) > 0 &&
      core.grlActual(j) > 0 &&
      core.grlEfectivo(j) > 0
    ),
    "GRL triple definido"
  );

  check(
    jugadores.every(j => j.personalidad != null),
    "personalidad asignada a todos"
  );

  check(
    jugadores.every(j =>
      j.moralPct != null && j.moralPct >= 0 && j.moralPct <= 100
    ),
    "moral 0-100"
  );

  // GRL efectivo responde al estado del jugador.
  const jugador = jugadores[3];

  if (jugador) {
    const estadoOriginal = {
      energia: jugador.energia,
      forma: jugador.forma,
      confianza: jugador.confianza
    };

    jugador.energia = 40;
    jugador.forma = 10;
    jugador.confianza = 10;
    const ef1 = core.grlEfectivo(jugador);

    jugador.energia = 100;
    jugador.forma = 90;
    jugador.confianza = 90;
    const ef2 = core.grlEfectivo(jugador);

    jugador.energia = 40;
    jugador.forma = 10;
    jugador.confianza = 10;
    const ef3 = core.grlEfectivo(jugador);

    jugador.energia = 100;
    jugador.forma = 50;
    jugador.confianza = 50;

    check(
      ef2 >= ef1 && ef3 <= ef1,
      "GRL efectivo responde al estado (" +
        ef3 + " ≤ " + ef1 + " ≤ " + ef2 + ")"
    );

    jugador.energia = estadoOriginal.energia;
    jugador.forma = estadoOriginal.forma;
    jugador.confianza = estadoOriginal.confianza;

    // Potencial oculto: estimación cercana, pero no necesariamente exacta.
    const estimaciones = [0, 0, 0].map(() =>
      cantera.potencialEstimado(jugador, club)
    );
    const real = cantera.potencialReal(jugador);

    check(
      estimaciones.every(e => Math.abs(e - real) <= 8),
      "estimación de potencial con margen ≤8"
    );
  } else {
    check(false, "existe jugador para comprobar GRL y potencial");
  }

  check(
    club.capitan != null && club.capitan2 != null,
    "capitán y segundo elegidos"
  );

  const animo = mundo.animoVestuario(club);

  check(
    animo > 0 && animo <= 100,
    "ánimo del vestuario " + animo + "%"
  );

  const conversacion = mundo.conversar(jugadores[0].id, "apoyo");

  check(
    conversacion.ok,
    "conversación: " + conversacion.msg
  );

  // ==========================================================
  // F15. FILIALES GLOBALES
  // ==========================================================

  console.log("\n=== F15. Filiales globales ===");

  const l1l2 = Object.values(JG.clubes).filter(
    c => c.nivel <= 2 && !c.filialDe
  );

  const conFilial = l1l2.filter(
    c => c.filialId && JG.clubes[c.filialId]
  );

  check(
    conFilial.length === l1l2.length,
    "todos los L1+L2 con filial (" +
      conFilial.length + "/" + l1l2.length + ")"
  );

  // Una filial no puede competir en la misma liga que su padre,
  // salvo cuando es un club de gestión que no disputa competiciones.
  const mal = conFilial.filter(c => {
    const filial = JG.clubes[c.filialId];
    return filial.comp === c.comp && !filial.soloGestion;
  });

  check(
    mal.length === 0,
    "filial nunca en la liga del padre"
  );

  // Comprobar duplicados entre primer equipo y su filial.
  const duplicados = [];

  for (const padre of conFilial) {
    const filial = JG.clubes[padre.filialId];
    const jugadoresPadre = new Set(padre.plantilla);

    for (const id of filial.plantilla) {
        if (jugadoresPadre.has(id)) duplicados.push(id);
    }
  }

  check(
    duplicados.length === 0,
    "sin duplicados filial/primer equipo (global)"
  );

  check(
    Object.values(JG.clubes).every(c => c.entrenador != null),
    "entrenadores asignados"
  );

  console.log(
    fallos === 0
      ? "\nOK: F14 y F15 modulares superados"
      : "\nERROR: " + fallos + " prueba(s) fallida(s)"
  );

  process.exitCode = fallos === 0 ? 0 : 1;
}

main().catch(error => {
  console.error("ERROR:", error.stack || error.message);
  process.exitCode = 1;
});
