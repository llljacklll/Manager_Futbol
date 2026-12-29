"use strict";

const path = require("path");
const RAIZ = path.join(__dirname, "..");

let fallos = 0;

function check(ok, mensaje) {
  console.log("  " + (ok ? "✓ " : "✗ ") + mensaje);
  if (!ok) fallos++;
}

async function main() {
  const [core, temporada, futbol] = await Promise.all([
    import(path.join(RAIZ, "es/core/index.js")),
    import(path.join(RAIZ, "es/temporada/index.js")),
    import(path.join(RAIZ, "es/futbol/index.js"))
  ]);

  globalThis._SIMULACION_MASIVA = true;
  temporada.nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });

  const JG = core.JG;
  const club = JG.clubes[JG.clubUsuario];

  if (!club || !club.tactica) {
    throw new Error("Club o configuración táctica no disponibles");
  }

  const nuevas = [
    "4-3-1-2",
    "4-3-2-1",
    "3-4-2-1",
    "3-4-1-2",
    "4-2-2-2",
    "4-5-1",
    "5-4-1"
  ];

  const catalogo = temporada.FORMACIONES;
  check(
    Array.isArray(catalogo) && catalogo.length === 15,
    "catálogo de 15 formaciones"
  );

  const anterior = {
    formacion: club.tactica.formacion,
    custom: club.tactica.huecosCustom,
    onceV3: club.tactica.onceV3,
    onceManual: club.tactica.onceManual
  };

  try {
    club.tactica.huecosCustom = null;
    club.tactica.onceV3 = null;
    club.tactica.onceManual = null;

    console.log("\n=== F22. FORMACIONES ===");

    for (const nombre of nuevas) {
      const disponible = catalogo.includes(nombre);
      check(disponible, nombre + " está en el catálogo");

      if (!disponible) continue;

      club.tactica.formacion = nombre;

      const huecos = futbol.huecosDelClub(club);
      check(
        huecos.length === 11,
        nombre + " define once huecos"
      );

      check(
        huecos[0] && huecos[0].rol === "por",
        nombre + " sitúa al portero en el primer hueco"
      );

      const alineacion = futbol.alineacion(club);
      const once = alineacion.once || [];

      check(
        once.length === 11,
        nombre + " genera once jugadores"
      );

      check(
        new Set(once).size === 11,
        nombre + " no repite jugadores"
      );

      check(
        alineacion.huecos &&
          alineacion.huecos.length === 11,
        nombre + " conserva los once huecos en la alineación"
      );
    }
  } finally {
    club.tactica.formacion = anterior.formacion;
    club.tactica.huecosCustom = anterior.custom;
    club.tactica.onceV3 = anterior.onceV3;
    club.tactica.onceManual = anterior.onceManual;
  }

  console.log(
    fallos === 0
      ? "\nOK: F22 formaciones modulares superadas"
      : "\nERROR: " + fallos + " prueba(s) fallida(s)"
  );

  process.exitCode = fallos === 0 ? 0 : 1;
}

main().catch(error => {
  console.error("ERROR:", error.stack || error.message);
  process.exitCode = 1;
});
