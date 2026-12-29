"use strict";

const path = require("path");
const RAIZ = path.join(__dirname, "..");

let fallos = 0;

function check(ok, mensaje) {
  console.log("  " + (ok ? "✓ " : "✗ ") + mensaje);
  if (!ok) fallos++;
}

async function main() {
  const [core, temporada, motor, futbol] = await Promise.all([
    import(path.join(RAIZ, "es/core/index.js")),
    import(path.join(RAIZ, "es/temporada/index.js")),
    import(path.join(RAIZ, "es/motor/index.js")),
    import(path.join(RAIZ, "es/futbol/index.js"))
  ]);

  globalThis._SIMULACION_MASIVA = true;
  temporada.nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });

  const JG = core.JG;
  const club = JG.clubes[JG.clubUsuario];

  if (!club) throw new Error("No se encuentra el club usuario");

  const rival = Object.values(JG.clubes).find(
    c => c.comp === club.comp &&
      c.id !== club.id &&
      Array.isArray(c.plantilla) &&
      c.plantilla.length >= 11
  );

  if (!rival) throw new Error("No se encuentra un rival válido");

  const snapshotsAnterior = globalThis._SIN_SNAPSHOTS;
  const randomAnterior = Math.random;

  try {
    globalThis._SIN_SNAPSHOTS = false;

    let semilla = 20261221;
    Math.random = function () {
      semilla |= 0;
      semilla = (semilla + 0x6D2B79F5) | 0;
      let t = Math.imul(semilla ^ (semilla >>> 15), 1 | semilla);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };

    const alinC = futbol.alineacion(club);
    const alinF = futbol.alineacion(rival);

    check(
      alinC && alinC.once && alinC.once.length === 11,
      "alineación local de once jugadores"
    );
    check(
      alinF && alinF.once && alinF.once.length === 11,
      "alineación visitante de once jugadores"
    );

    const partido = motor.simularPartidoAcciones(
      club, rival, alinC, alinF
    );

    const snapshots = partido.snapshots || [];

    check(
      Number.isFinite(partido.gC) && Number.isFinite(partido.gF),
      "el motor devuelve el resultado del partido"
    );

    check(
      snapshots.length >= 80,
      "se generan al menos 80 snapshots (" + snapshots.length + ")"
    );

    const idPorteroC = alinC.once[0] &&
      (typeof alinC.once[0] === "object"
        ? alinC.once[0].id
        : alinC.once[0]);

    const idPorteroF = alinF.once[0] &&
      (typeof alinF.once[0] === "object"
        ? alinF.once[0].id
        : alinF.once[0]);

    const extremosCorrectos = snapshots.some(s => {
      const pc = (s.casa || []).find(p => p.id === idPorteroC);
      const pf = (s.fuera || []).find(p => p.id === idPorteroF);

      if (!pc || !pf) return false;

      return (
        (pc.y < 15 && pf.y > 85) ||
        (pc.y > 85 && pf.y < 15)
      );
    });

    check(
      extremosCorrectos,
      "los porteros aparecen en extremos opuestos del campo"
    );

  } finally {
    Math.random = randomAnterior;
    globalThis._SIN_SNAPSHOTS = snapshotsAnterior;
  }

  console.log(
    fallos === 0
      ? "OK: F21-B replay modular"
      : "ERROR: " + fallos + " prueba(s) fallida(s)"
  );

  process.exitCode = fallos === 0 ? 0 : 1;
}

main().catch(error => {
  console.error("ERROR:", error.stack || error.message);
  process.exitCode = 1;
});
