// Pruebas modulares del sistema de rumores.
// Ejecuta directamente es/: no carga monolitos ni utiliza vm.
"use strict";

const path = require("path");
const RAIZ = path.join(__dirname, "..");

let fallos = 0;

function check(ok, mensaje) {
  console.log("  " + (ok ? "✓ " : "✗ ") + mensaje);
  if (!ok) fallos++;
}

function conAleatoriedad(valores, fn) {
  const original = Math.random;
  let indice = 0;

  Math.random = function () {
    if (indice < valores.length) return valores[indice++];
    return 0.5;
  };

  try {
    return fn();
  } finally {
    Math.random = original;
  }
}

function rumorDeJugador(JG, jugadorId) {
  return (JG.prensa.rumores || []).find(r =>
    r.jugadorId === jugadorId && r.tipo === "filtracion"
  );
}

function cerca(valor, esperado) {
  return typeof valor === "number" &&
    Math.abs(valor - esperado) < 0.000001;
}

async function main() {
  const core = await import(path.join(RAIZ, "es", "core", "index.js"));
  const temporada = await import(path.join(RAIZ, "es", "temporada", "index.js"));
  const rumores = await import(path.join(RAIZ, "es", "rumores", "index.js"));

  const JG = core.JG;

  temporada.nuevaPartida({ equipoUsuarioNombre: "Real Madrid" });
  rumores.rumoresInit();

  const candidatos = Object.values(JG.jugadores).filter(j =>
    j.clubId != null &&
    j.clubId !== JG.clubUsuario &&
    JG.clubes[j.clubId]
  );

  check(candidatos.length >= 2, "partida modular con jugadores para probar");

  if (candidatos.length < 2) {
    throw new Error("No hay dos jugadores válidos para las pruebas");
  }

  const jugador1 = candidatos[0];
  const jugador2 = candidatos[1];

  // Primera filtración: interesada y falsa.
  conAleatoriedad(
    [0, 0, 0, 0, 0.5, 0.123],
    () => rumores.filtrarNegociacion(
      jugador1.id, "Club de Prueba A", "oferta"
    )
  );

  const rumor1 = rumorDeJugador(JG, jugador1.id);

  check(!!rumor1, "se genera la primera filtración");
  check(!!rumor1 && rumor1.interesada && rumor1.esFalso,
    "primera filtración interesada y falsa");
  check(cerca(jugador1._precioEndurecido, 1.05),
    "filtración interesada: encarecimiento del 5 %");
  check(cerca(jugador1._extraSalario, 0.05),
    "filtración interesada: extra salarial del 5 %");

  // Segunda filtración: no interesada.
  conAleatoriedad(
    [0, 0.99, 0, 0, 0.5, 0.456],
    () => rumores.filtrarNegociacion(
      jugador2.id, "Club de Prueba B", "oferta"
    )
  );

  const rumor2 = rumorDeJugador(JG, jugador2.id);

  check(!!rumor2, "se genera la segunda filtración");
  check(!!rumor2 && !rumor2.interesada && !rumor2.esFalso,
    "segunda filtración no interesada");
  check(cerca(jugador2._precioEndurecido, 1.15),
    "filtración no interesada: encarecimiento del 15 %");
  check(cerca(jugador2._extraSalario, 0.15),
    "filtración no interesada: extra salarial del 15 %");

  // Las dos pujas deben coexistir.
  const mapa = JG.prensa._pujasAbiertas;

  check(!!mapa && !!mapa[jugador1.id] && !!mapa[jugador2.id],
    "las dos pujas simultáneas quedan registradas");
  check(!!JG.prensa._pujaAbierta &&
    JG.prensa._pujaAbierta.jugadorId === jugador2.id,
    "el alias apunta a la última puja");

  // Cerrar la primera no debe borrar la segunda.
  rumores.cerrarFiltracion(jugador1.id, "rotas");

  check(!mapa[jugador1.id], "se elimina la puja del primer jugador");
  check(!!mapa[jugador2.id], "la puja del segundo jugador permanece");
  check(!!JG.prensa._pujaAbierta &&
    JG.prensa._pujaAbierta.jugadorId === jugador2.id,
    "el alias conserva la segunda puja");
  check(jugador1._precioEndurecido == null &&
    jugador1._extraSalario == null,
    "cerrar la primera negociación elimina sus efectos económicos");
  check(cerca(jugador2._precioEndurecido, 1.15) &&
    cerca(jugador2._extraSalario, 0.15),
    "la segunda negociación conserva sus efectos económicos");

  // Cerrar la segunda por fichaje.
  rumores.cerrarFiltracion(jugador2.id, "fichaje");

  check(!mapa[jugador2.id], "se elimina la puja del segundo jugador");
  check(JG.prensa._pujaAbierta === null,
    "se limpia el alias al cerrar su jugador");
  check(jugador2._precioEndurecido == null &&
    jugador2._extraSalario == null,
    "el fichaje elimina los efectos económicos residuales");

  console.log(
    fallos === 0
      ? "\\nOK: pruebas modulares de rumores superadas"
      : "\\nERROR: " + fallos + " prueba(s) fallida(s)"
  );

  process.exitCode = fallos === 0 ? 0 : 1;
}

main().catch(error => {
  console.error("ERROR:", error.stack || error.message);
  process.exitCode = 1;
});
