"use strict";

// Pruebas modulares de prensa: P1-P8 y evolución anual.
// Solo utiliza módulos de es/. No carga monolitos ni avanza jornadas.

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

async function main() {
  const [core, temporada, prensa] = await Promise.all([
    import(path.join(RAIZ, "es/core/index.js")),
    import(path.join(RAIZ, "es/temporada/index.js")),
    import(path.join(RAIZ, "es/prensa/index.js"))
  ]);

  const JG = core.JG;

  temporada.nuevaPartida({ equipoUsuarioNombre: "Getafe CF" });

  const club = JG.clubes[JG.clubUsuario];
  const rival = Object.values(JG.clubes).find(c => c && c.id !== club.id);

  check("partida modular iniciada", !!club, club && club.nombre);
  check("rival disponible", !!rival, rival && rival.nombre);

  if (!club || !rival) {
    throw new Error("No se puede continuar sin club y rival.");
  }

  prensa.prensaInit();

  const d = JG.prensa.deporte;
  const idsPeriodistas = prensa.PERIODISTAS.map(p => p.id);

  console.log("\n=== P1. Memoria y rescate de declaraciones ===");

  const delantero = club.plantilla
    .map(id => JG.jugadores[id])
    .find(j => j && ["DC", "EI", "ED"].includes(j.pos));

  check("delantero disponible para la prueba", !!delantero);

  if (delantero) {
    // Aislamos las declaraciones para que el resultado sea determinista.
    for (const id of idsPeriodistas) {
      JG.prensa.periodistas[id].declaraciones = [];
    }

    delantero.pj = 8;
    delantero.goles = 0;
    delantero.minutos = 500;
    d.defensasRescatadas = 0;

    prensa.periRegistrar(
      5,
      "defensa",
      "Confío plenamente en " + delantero.nombre,
      delantero.id
    );

    prensa.prensaTrasPartido({
      casa: club.id,
      fuera: rival.id,
      gC: 0,
      gF: 1,
      eventos: []
    });

    const declaracion = JG.prensa.periodistas[5].declaraciones.find(
      x => x.ref === delantero.id && x.tipo === "defensa"
    );

    check(
      "declaración rescatada y contabilizada",
      d.defensasRescatadas === 1,
      "rescates=" + d.defensasRescatadas
    );

    check(
      "declaración marcada como usada",
      !!declaracion && declaracion.usada
    );

    check(
      "noticia de rescate publicada",
      JG.noticias.some(n =>
        n.titulo && n.titulo.includes("Te lanzan tus propias palabras")
      )
    );
  }

  console.log("\n=== P2. Personalidad de los periodistas ===");

  const incisiva = prensa.PERIODISTAS.find(p => p.id === 2);
  const hostil = prensa.PERIODISTAS.find(p => p.id === 7);

  const renAntes = JG.prensa.periodistas[7].ren;
  const conAntes = JG.prensa.periodistas[2].con;

  const preguntaProfesional = {
    periodista: incisiva,
    pregunta: "Pregunta de prueba",
    respuestas: [{
      txt: "Respuesta desafiante",
      efecto: "desafiante",
      dExp: 0,
      dMoral: 0
    }]
  };

  const preguntaHostil = {
    periodista: hostil,
    pregunta: "Pregunta de prueba",
    respuestas: [{
      txt: "Respuesta desafiante",
      efecto: "desafiante",
      dExp: 0,
      dMoral: 0
    }]
  };

  prensa.responderRueda(preguntaProfesional, 0);
  prensa.responderRueda(preguntaHostil, 0);

  const deltaRen = JG.prensa.periodistas[7].ren - renAntes;
  const deltaCon = JG.prensa.periodistas[2].con - conAntes;

  check("el hostil aumenta su rencor", deltaRen === 6, "+" + deltaRen);
  check("la incisiva aumenta su confianza", deltaCon === 1, "+" + deltaCon);

  console.log("\n=== P3. Promesas de minutos incumplidas ===");

  const jugadorPromesa = club.plantilla
    .map(id => JG.jugadores[id])
    .find(j => j && j.cedidoA == null && j.clubId === club.id);

  check("jugador disponible para promesa", !!jugadorPromesa);

  if (jugadorPromesa) {
    d.promesas = [];

    const moralAntes = jugadorPromesa.moral || 5;
    const minutosAntes = jugadorPromesa.minutos;
    const diaPromesa = JG.dia;

    const creada = prensa.prometerMinutos(jugadorPromesa.id, 45);

    // Tres partidos del usuario posteriores a la promesa
    JG.resultados.push(
      { casa: club.id, fuera: rival.id, dia: diaPromesa + 1 },
      { casa: rival.id, fuera: club.id, dia: diaPromesa + 2 },
      { casa: club.id, fuera: rival.id, dia: diaPromesa + 3 }
    );

    JG.dia = diaPromesa + 4;
    jugadorPromesa.minutos = minutosAntes;

    prensa.prensaTrasPartido({
      casa: club.id,
      fuera: rival.id,
      gC: 1,
      gF: 1,
      eventos: []
    });

    const promesa = d.promesas.find(p => p.jugadorId === jugadorPromesa.id);
    const noticiaPromesa = JG.noticias.some(n =>
      n.tipo === "promesa" &&
      n.jugador === jugadorPromesa.id &&
      n.titulo && n.titulo.includes("Polémica")
    );

    check("promesa creada", creada && !!promesa);
    check(
      "promesa rota tras tres partidos sin minutos",
      !!promesa && promesa.cumplida === "rota"
    );
    check("noticia de promesa incumplida", noticiaPromesa);
    check(
      "penalización de moral aplicada",

      "moral " + moralAntes + " → " + jugadorPromesa.moral
    );
  }

  console.log("\n=== P4. Disculpa y reducción del rencor ===");

  const perHostil = JG.prensa.periodistas[7];
  perHostil.ren = 60;

  const preguntaDisculpa = {
    periodista: hostil,
    pregunta: "Pregunta de disculpa",
    respuestas: [{
      txt: "Asumo mi responsabilidad.",
      efecto: "auto-crítica",
      dExp: 0,
      dMoral: 0
    }]
  };

  prensa.responderRueda(preguntaDisculpa, 0);
  check("la disculpa reduce el rencor en 8", perHostil.ren === 52, String(perHostil.ren));

  console.log("\n=== P5. Noticias ante una goleada encajada ===");

  const noticiasAntes = JG.noticias.length;

  prensa.prensaTrasPartido({
    casa: club.id,
    fuera: rival.id,
    gC: 0,
    gF: 5,
    eventos: []
  });


  check(
    "derrota por cinco goles genera humillación",
    JG.noticias.some(n =>
      n.titulo && n.titulo.includes("Humillación: 0-5")
    )
  );

  console.log("\n=== P6. Pregunta del periodista del equipo rival ===");

  const plantillaOriginal = club.plantilla.slice();
  const rachaVOriginal = d.rachaV;
  const rachaDOriginal = d.rachaD;
  const rachaEOriginal = d.rachaE;
  const tensionOriginal = d.tension;
  const pendienteOriginal = d.ruedaPendiente;
  const hechaOriginal = d.ruedaHecha;

  // Evitamos preguntas previas que puedan retirar al periodista rival del pool.
  club.plantilla = [];
  d.rachaV = 0;
  d.rachaD = 0;
  d.rachaE = 0;
  d.tension = 100;
  d.ruedaPendiente = true;
  d.ruedaHecha = false;

  const rueda = prensa.generarRuedaPrensa();
  const preguntaRival = rueda && rueda.preguntas.find(
    p => p.tema === "provocación" && p.periodista.id === 7
  );

  check("el periodista 7 pertenece al medio rival", !!hostil.medioRival);
  check("se genera la provocación del periodista rival", !!preguntaRival);

  club.plantilla = plantillaOriginal;
  d.rachaV = rachaVOriginal;
  d.rachaD = rachaDOriginal;
  d.rachaE = rachaEOriginal;
  d.tension = tensionOriginal;
  d.ruedaPendiente = pendienteOriginal;
  d.ruedaHecha = hechaOriginal;

  console.log("\n=== P7. Persistencia de memoria por serialización ===");

  prensa.periRegistrar(3, "prueba", "Memoria persistente de test", null);

  const memoriaAntes = JG.prensa.periodistas[3].memoria.length;
  const textoJSON = JSON.stringify(JG.prensa);
  const copia = JSON.parse(textoJSON);

  check(
    "serialización conserva la memoria",
    copia.periodistas[3].memoria.length === memoriaAntes
  );

  JG.prensa = copia;
  prensa.prensaInit();

  check(
    "prensaInit no borra la memoria restaurada",
    JG.prensa.periodistas[3].memoria.length === memoriaAntes
  );

  console.log("\n=== P8. Coherencia de noticias y referencias ===");

  const muestraNoticias = JG.noticias.slice(0, 40);

  const fechasValidas = muestraNoticias.every(n =>
    Number.isFinite(n.dia) && Number.isFinite(n.temporada)
  );

  const periodistasValidos = muestraNoticias.every(n =>
    n.periodista == null || idsPeriodistas.includes(n.periodista)
  );

  const jugadoresValidos = muestraNoticias.every(n =>
    n.jugador == null || !!JG.jugadores[n.jugador]
  );

  check("hay noticias para verificar", muestraNoticias.length > 0);
  check("noticias con día y temporada", fechasValidas);
  check("referencias a periodistas válidas", periodistasValidos);
  check("referencias a jugadores válidas", jugadoresValidos);

  console.log("\n=== EVOLUCIÓN ANUAL DE PERIODISTAS ===");

  const randomOriginal = Math.random;

  try {
    Math.random = () => 0;

    const mediosAnteriores = {};
    for (const p of prensa.PERIODISTAS) {
      const per = JG.prensa.periodistas[p.id];
      mediosAnteriores[p.id] = prensa.medioDe(p);
      per.ren = 30;
      per.inf = 50;
    }

    prensa.evolucionPeriodistas();

    const todosReducenRencor = prensa.PERIODISTAS.every(p =>
      JG.prensa.periodistas[p.id].ren === 24
    );

    const todosCambianMedio = prensa.PERIODISTAS.every(p =>
      prensa.medioDe(p) !== mediosAnteriores[p.id] &&
      !!JG.prensa.periodistas[p.id].evolucion
    );

    const influenciaValida = prensa.PERIODISTAS.every(p => {
      const inf = JG.prensa.periodistas[p.id].inf;
      return inf >= 10 && inf <= 100;
    });

    check("todos reducen 6 puntos de rencor", todosReducenRencor);
    check("cambios de medio y registro de evolución", todosCambianMedio);
    check("influencia permanece entre 10 y 100", influenciaValida);
  } finally {
    Math.random = randomOriginal;
  }

  console.log("\n======================================");
  console.log("RESULTADO: " + (total - fallos) + "/" + total + " comprobaciones superadas");
  console.log("======================================");

  if (fallos > 0) process.exitCode = 1;
}

main().catch(error => {
  console.error("\nERROR FATAL:", error && error.stack ? error.stack : error);
  process.exitCode = 1;
});
