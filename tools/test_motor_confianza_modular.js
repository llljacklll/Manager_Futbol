"use strict";

const path = require("path");
const RAIZ = path.join(__dirname, "..");

async function main() {
  const [core, temporada] = await Promise.all([
    import(path.join(RAIZ, "es/core/index.js")),
    import(path.join(RAIZ, "es/temporada/index.js"))
  ]);

  if (typeof temporada.evaluarConfianzaMensual !== "function") {
    throw new Error("No existe evaluarConfianzaMensual");
  }

  globalThis._SIMULACION_MASIVA = true;
  temporada.nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });

  const JG = core.JG;
  const club = JG.clubes[JG.clubUsuario];

  if (!club || !club.directiva || !club.directiva.objetivo) {
    throw new Error("Falta club o configuración de directiva");
  }

  const anterior = {
    confianza: club.directiva.confianza,
    umbral: club.directiva.objetivo.umbral,
    resultados: JG.resultados
  };

  try {
    JG.resultados = [];
    const equipos = Object.values(JG.clubes).filter(
      c => c.comp === club.comp && !c.filialDe
    ).length;

    club.directiva.confianza = 50;
    club.directiva.objetivo.umbral = equipos;

    temporada.evaluarConfianzaMensual();

    const nueva = club.directiva.confianza;
    const ok = nueva > 50 && nueva <= 100;

    console.log(
      "  " + (ok ? "✓ " : "✗ ") +
      "la evaluación mensual actualiza la confianza (" +
      nueva + "/100)"
    );

    if (!ok) process.exitCode = 1;
    else console.log("OK: F21-A confianza directiva");
  } finally {
    club.directiva.confianza = anterior.confianza;
    club.directiva.objetivo.umbral = anterior.umbral;
    JG.resultados = anterior.resultados;
  }
}

main().catch(error => {
  console.error("ERROR:", error.stack || error.message);
  process.exitCode = 1;
});
