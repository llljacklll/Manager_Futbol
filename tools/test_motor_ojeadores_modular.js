"use strict";

const path = require("path");
const RAIZ = path.join(__dirname, "..");

async function main() {
  const [core, temporada] = await Promise.all([
    import(path.join(RAIZ, "es/core/index.js")),
    import(path.join(RAIZ, "es/temporada/index.js"))
  ]);

  const buscar = temporada.buscarCanterano;
  const resolver = temporada.resolverBusquedaOjeadores;

  if (typeof buscar !== "function" || typeof resolver !== "function") {
    throw new Error("No están disponibles las funciones de ojeadores");
  }

  globalThis._SIMULACION_MASIVA = true;
  temporada.nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });

  const JG = core.JG;
  const club = JG.clubes[JG.clubUsuario];

  if (!club) throw new Error("No se encuentra el club usuario");

  const randomAnterior = Math.random;
  const diaAnterior = JG.dia;
  const canteraAnterior = club.cantera;
  const dineroAnterior = club.dinero;
  const busquedaAnterior = club._busquedaEnCurso;
  const informeAnterior = JG.informeOjeador;

  try {
    club.cantera = [];
    club.dinero = 100000;
    club._busquedaEnCurso = null;
    JG.informeOjeador = null;
    JG.dia = 10;
    Math.random = () => 0;

    buscar(JG.clubUsuario, "Cataluña", "DC");

    const busqueda = club._busquedaEnCurso;

    check(!!busqueda, "se inicia una búsqueda de cantera");

    if (!busqueda) return;

    const limite = busqueda.hasta;

    check(
      Number.isInteger(limite) && limite >= 13 && limite <= 16,
      "plazo de búsqueda de 3 a 6 días (" + limite + ")"
    );

    buscar(JG.clubUsuario, "Madrid", "DC");

    check(
      club._busquedaEnCurso === busqueda,
      "se bloquea una segunda búsqueda simultánea"
    );

    JG.dia = limite - 1;
    resolver();

    check(
      club._busquedaEnCurso === busqueda &&
        !JG.informeOjeador,
      "la búsqueda no se resuelve antes de su fecha"
    );

    JG.dia = limite;
    resolver();

    check(
      !club._busquedaEnCurso,
      "la búsqueda pendiente se resuelve en la fecha prevista"
    );

    check(
      !!JG.informeOjeador && !!JG.informeOjeador.datos,
      "se genera un informe con el canterano encontrado"
    );

    if (fallos === 0) {
      console.log("OK: F21-A búsqueda de ojeadores");
    }
  } finally {
    Math.random = randomAnterior;
    JG.dia = diaAnterior;
    club.cantera = canteraAnterior;
    club.dinero = dineroAnterior;
    club._busquedaEnCurso = busquedaAnterior;
    JG.informeOjeador = informeAnterior;
  }

  if (fallos) process.exitCode = 1;
}

let fallos = 0;

function check(ok, mensaje) {
  console.log("  " + (ok ? "✓ " : "✗ ") + mensaje);
  if (!ok) fallos++;
}

main().catch(error => {
  console.error("ERROR:", error.stack || error.message);
  process.exitCode = 1;
});
