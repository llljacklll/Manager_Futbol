"use strict";

// Pruebas modulares de lesiones: evento, sustitución y recuperación.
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

  if (!club) throw new Error("No se encontró un club de L1.");
  const alin = futbol.alineacion(club);
  const eq = motor.equipoMotor(club, alin, true);

  const originalRandom = Math.random;

  try {
    // Elegimos un titular con suplente compatible, si existe.
    let sale = null;
    let suplenteCompatible = null;

    for (const candidato of eq.jug) {
      if (candidato.rol === "por") continue;
      const suplente = motor.elegirEntrante(eq, candidato, true);
      if (suplente) {
        sale = candidato;
        suplenteCompatible = suplente;
        break;
      }
    }

    check(!!sale && !!suplenteCompatible,
      "existe un titular con suplente compatible para una lesión");

    if (!sale) {
      throw new Error("No hay pareja titular/suplente compatible para probar el cambio.");
    }

    // Forzamos la lesión en el minuto 1 y hacemos determinista el sorteo.
    sale.lesionEn = 1;
    sale.lesionado = false;
    eq.maxCambios = 5;

    const sucesos = [];
    Math.random = () => 0;

    motor.gestionLesiones(eq, 1, 1, sucesos);

    Math.random = originalRandom;

    const evento = sucesos.find(e => e.t === "lesion" && e.jug === sale.id);
    const cambio = sucesos.find(
      e => e.t === "cambio" && e.jug === sale.id && e.det === "lesión"
    );

    check(!!evento, "la lesión genera un evento identificable");
    check(!!evento && evento.detalle != null, "el evento incluye el tipo de lesión");
    check(!!evento && evento.dias >= 2, "el evento registra una baja de al menos dos días");
    check(sale.lesionado === true, "el jugador del motor queda marcado como lesionado");
    check(sale.j.lesionDias >= 2, "la ficha del jugador recibe los días de baja");
    check(sale.j.lesionTipo != null, "la ficha conserva el tipo de lesión");
    check(sale.lesionTotal === undefined || sale.j.lesionTotal >= sale.j.lesionDias,
      "la duración total de la lesión queda registrada");

    check(!!cambio, "se produce la sustitución por lesión");
    check(eq.retirados.includes(sale), "el lesionado pasa a la lista de retirados");
    check(!eq.jug.includes(sale), "el lesionado deja de estar entre los jugadores activos");
    check(eq.jug.some(p => p.id === cambio.jug2),
      "el suplente entra en el equipo activo");

    check(core.disponible(sale.j) === false,
      "el jugador lesionado no está disponible para alinearse");

    // Probamos el ciclo real de recuperación diaria.
    const jugador = sale.j;
    jugador.lesionDias = 2;
    jugador.lesionTotal = 2;
    jugador.lesionTipo = jugador.lesionTipo || "lesión de prueba";
    jugador.sancionPartidos = 0;
    jugador.energia = 30;

    temporada.eventosDiariosJugadores();

    check(jugador.lesionDias === 1,
      "el primer día de recuperación descuenta exactamente un día");
    check(jugador.lesionTipo != null,
      "la lesión conserva su tipo mientras quedan días de baja");
    check(core.disponible(jugador) === false,
      "el jugador sigue indisponible mientras está lesionado");

    temporada.eventosDiariosJugadores();

    check(jugador.lesionDias === 0,
      "el jugador recibe el alta al completar la recuperación");
    check(jugador.lesionTipo === null,
      "el tipo de lesión se limpia al recibir el alta");
    check(jugador.energia >= 55,
      "el alta médica aplica el mínimo de energía previsto");
    check(core.disponible(jugador) === true,
      "el jugador vuelve a estar disponible tras el alta");
    check(!Object.prototype.hasOwnProperty.call(jugador, "_altaHoy"),
      "la marca temporal de alta se limpia al finalizar el día");

  } finally {
    Math.random = originalRandom;
  }

  console.log("");
  if (fallos.length) {
    console.error("FALLOS: " + fallos.length + "/" + comprobaciones);
    process.exitCode = 1;
  } else {
    console.log("OK: lesiones modulares superadas (" + comprobaciones + " comprobaciones)");
  }
}

main().catch(error => {
  console.error("ERROR FATAL:", error && error.stack ? error.stack : error);
  process.exitCode = 1;
});
