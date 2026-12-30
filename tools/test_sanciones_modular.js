"use strict";

// Pruebas modulares de sanciones: cumplimiento, disponibilidad y expulsiones.
// Ejecuta exclusivamente módulos de es/.

const path = require("path");
const RAIZ = path.resolve(__dirname, "..");

async function main() {
  const [core, temporada, futbol, motor] = await Promise.all([
    import(path.join(RAIZ, "es/core/index.js")),
    import(path.join(RAIZ, "es/temporada/index.js")),
    import(path.join(RAIZ, "es/futbol/index.js")),
    import(path.join(RAIZ, "es/motor/index.js")),
  ]);

  const JG = core.JG;
  const fallos = [];
  let comprobaciones = 0;

  function check(condicion, mensaje) {
    comprobaciones++;
    if (condicion) console.log("  ✓ " + mensaje);
    else {
      console.error("  ✗ " + mensaje);
      fallos.push(mensaje);
    }
  }

  temporada.nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });

  const clubes = Object.values(JG.clubes).filter(c => c.comp === "L1");
  const club = clubes[0];
  const rival1 = clubes[1];
  const rival2 = clubes[2];

  if (!club || !rival1 || !rival2) {
    throw new Error("No se encontraron tres clubes de L1 para las pruebas.");
  }

  // A, B y D son los tres jugadores disponibles de mayor media.
  const candidatos = club.plantilla
    .map(id => JG.jugadores[id])
    .filter(j => j && j.cedidoA == null && j.lesionDias === 0)
    .sort((a, b) => b.mediaBase - a.mediaBase);

  if (candidatos.length < 3) {
    throw new Error("No hay tres jugadores disponibles para probar sanciones.");
  }

  const A = candidatos[0];
  const B = candidatos[1];
  const D = candidatos[2];

  const antes = { A: A.pj, B: B.pj, D: D.pj };

  A.sancionPartidos = 1;
  B.sancionPartidos = 2;
  D.sancionPartidos = 3;

  check(core.disponible(A) === false, "una sanción de un partido impide jugar");
  check(core.disponible(B) === false, "una sanción de dos partidos impide jugar");
  check(core.disponible(D) === false, "una sanción de tres partidos impide jugar");

  const masa0 = A.sancionPartidos + B.sancionPartidos + D.sancionPartidos;

  // Partido 1: los tres deben quedar fuera del once.
  const p1 = temporada.simularPartido(club, rival1, "L1", "TEST-SANCIONES-1", false);

  const tras1 = [A.sancionPartidos, B.sancionPartidos, D.sancionPartidos];
  const jugoP1 = A.pj > antes.A || B.pj > antes.B || D.pj > antes.D;
  const enOnceP1 = p1.alinC.once.includes(A.id)
    || p1.alinC.once.includes(B.id)
    || p1.alinC.once.includes(D.id);
  const masa1 = A.sancionPartidos + B.sancionPartidos + D.sancionPartidos;

  check(!jugoP1, "ninguno de los tres sancionados participa en el primer partido");
  check(!enOnceP1, "ninguno de los tres sancionados aparece en el once inicial");
  check(JSON.stringify(tras1) === JSON.stringify([0, 1, 2]),
    "tras el primer partido las sanciones pasan de [1,2,3] a [0,1,2]");
  check(masa1 === 3, "la suma de sanciones pasa de 6 a 3");

  // Partido 2: A ya cumplió su sanción y puede volver.
  const p2 = temporada.simularPartido(club, rival2, "L1", "TEST-SANCIONES-2", false);

  check(p2.alinC.once.includes(A.id),
    "el jugador con sanción cumplida vuelve al once disponible");
  check(A.pj > antes.A,
    "el jugador que cumplió un partido vuelve a participar");
  check(B.sancionPartidos === 0 && D.sancionPartidos === 1,
    "las sanciones restantes siguen reduciéndose correctamente");
  check(A.sancionPartidos === 0 && core.disponible(A),
    "el jugador queda disponible después de cumplir su sanción");

  // Prueba adicional: expulsión directa genera sanción al cerrar el partido.
  const alinRoja = futbol.alineacion(club);
  const eqRoja = motor.equipoMotor(club, alinRoja, true);
  const expulsado = eqRoja.jug.find(pl => pl.rol !== "por");

  if (!expulsado) throw new Error("No se encontró un jugador de campo para la prueba de roja.");

  expulsado.j.sancionPartidos = 0;
  expulsado.amarillas = 0;

  const eventosRoja = [];
  motor.expulsar(eqRoja, expulsado, 70, eventosRoja, false);

  const originalRandom = Math.random;
  try {
    // rndInt(1,3) queda fijado en 1 para hacer reproducible la prueba.
    Math.random = () => 0;

    temporada.jugarPartidoEquipo(
      club,
      alinRoja,
      { jugadores: {} },
      1,
      0,
      eqRoja,
      eventosRoja
    );
  } finally {
    Math.random = originalRandom;
  }

  check(eventosRoja.some(e => e.t === "roja" && e.jug === expulsado.id),
    "la expulsión directa registra el evento de roja");
  check(expulsado.j.sancionPartidos === 1,
    "la roja directa genera una sanción de un partido en este caso determinista");
  check(core.disponible(expulsado.j) === false,
    "el expulsado queda indisponible al terminar el encuentro");

  // Prueba adicional: doble amarilla genera una sanción de un partido.
  const alinDoble = futbol.alineacion(rival1);
  const eqDoble = motor.equipoMotor(rival1, alinDoble, false);
  const expulsadoDoble = eqDoble.jug.find(pl => pl.rol !== "por");

  if (!expulsadoDoble) throw new Error("No se encontró jugador para probar la doble amarilla.");

  expulsadoDoble.j.sancionPartidos = 0;
  expulsadoDoble.amarillas = 2;

  const eventosDoble = [];
  motor.expulsar(eqDoble, expulsadoDoble, 75, eventosDoble, true);
  temporada.jugarPartidoEquipo(
    rival1,
    alinDoble,
    { jugadores: {} },
    0,
    1,
    eqDoble,
    eventosDoble
  );

  check(eventosDoble.some(e => e.t === "roja" && e.jug === expulsadoDoble.id && e.doble),
    "la doble amarilla registra una expulsión por segunda amonestación");
  check(expulsadoDoble.j.sancionPartidos === 1,
    "la doble amarilla genera exactamente un partido de sanción");
  check(core.disponible(expulsadoDoble.j) === false,
    "el expulsado por doble amarilla queda indisponible");

  // El cumplimiento de sanciones se aplica en el siguiente partido,
  // no durante el cierre del encuentro que generó la expulsión.
  check(expulsado.j.sancionPartidos === 1,
    "la sanción nueva no se descuenta en el mismo cierre del partido");

  temporada.cumplirSanciones(club);
  check(expulsado.j.sancionPartidos === 0,
    "la sanción empieza a cumplirse al aplicar el siguiente descuento");
  check(core.disponible(expulsado.j),
    "el jugador vuelve a estar disponible al cumplir su sanción");

  console.log("");
  if (fallos.length) {
    console.error("FALLOS: " + fallos.length + "/" + comprobaciones);
    process.exitCode = 1;
  } else {
    console.log("OK: sanciones modulares superadas (" + comprobaciones + " comprobaciones)");
  }
}

main().catch(error => {
  console.error("ERROR FATAL:", error && error.stack ? error.stack : error);
  process.exitCode = 1;
});
