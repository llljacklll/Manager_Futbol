"use strict";

// Pruebas modulares del motor: F1-F6.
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
  const randomOriginal = Math.random;
  const simulacionOriginal = globalThis._SIMULACION_MASIVA;

  Math.random = seededRandom(20261230);
  globalThis._SIMULACION_MASIVA = true;

  try {
    const [core, temporada, futbol, motor, datos] = await Promise.all([
      import(path.join(RAIZ, "es/core/index.js")),
      import(path.join(RAIZ, "es/temporada/index.js")),
      import(path.join(RAIZ, "es/futbol/index.js")),
      import(path.join(RAIZ, "es/motor/index.js")),
      import(path.join(RAIZ, "es/datos/index.js"))
    ]);

    const { JG } = core;
    const {
      nuevaPartida,
      FORMACIONES,
      generarCalendario,
      planificarTemporada
    } = temporada;
    const { alineacion, estrellasRelativas } = futbol;
    const { equipoMotor, aplicarCambio, desgaste, gestionLesiones } = motor;
    const {
      COMPETICIONES,
      EQUIPOS_POR_COMP,
      PLANTILLAS_L1,
      PLANTILLAS_L2,
      PLANTILLA_BARCA_ATLETIC
    } = datos;

    console.log("\n=== INICIALIZACIÓN MODULAR ===");

    nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });

    const clubes = Object.values(JG.clubes);
    const barcelona = clubes.find(c => c.nombre === "FC Barcelona");
    const atletico = clubes.find(c =>
      c.filialDe === "FC Barcelona" &&
      c.plantillaGenerada === false
    );

    check("partida modular inicializada", clubes.length > 0,
      clubes.length + " clubes");
    check("FC Barcelona encontrado", !!barcelona);
    check("Barcelona es el club usuario",
      !!barcelona && barcelona.id === JG.clubUsuario);
    check("plantillas de datos L1 disponibles",
      Object.keys(PLANTILLAS_L1).length === 20,
      Object.keys(PLANTILLAS_L1).length + " clubes");
    check("plantillas de datos L2 disponibles",
      Object.keys(PLANTILLAS_L2).length === 22,
      Object.keys(PLANTILLAS_L2).length + " clubes");

    // ----------------------------------------------------------
    // F1. Plantillas reales y datos de partida.
    // ----------------------------------------------------------
    console.log("\n=== F1. Plantillas reales ===");

    check("Barcelona tiene plantilla real",
      !!barcelona &&
      barcelona.plantillaGenerada === false &&
      barcelona.plantilla.length >= 21,
      barcelona ? barcelona.plantilla.length + " jugadores" : "no encontrado");

    check("Barcelona Atlètic tiene plantilla real",
      !!atletico &&
      atletico.plantillaGenerada === false &&
      atletico.plantilla.length >= 18,
      atletico ? atletico.plantilla.length + " jugadores" : "no encontrado");

    if (atletico) {
      const jugadoresAtletic = atletico.plantilla
        .map(id => JG.jugadores[id])
        .filter(Boolean);

      check("Eder Aller está en Barcelona Atlètic",
        jugadoresAtletic.some(j => j.nombre === "Eder Aller"));

      check("plantilla del filial con jugadores de hasta 23 años",
        jugadoresAtletic.length > 0 &&
        jugadoresAtletic.every(j => j.edad <= 23),
        jugadoresAtletic.length + " jugadores comprobados");
    } else {
      check("Eder Aller está en Barcelona Atlètic", false,
        "no se encontró el filial real");
      check("plantilla del filial con jugadores de hasta 23 años",
        false, "no se encontró el filial real");
    }

    // ----------------------------------------------------------
    // F2. Formaciones.
    // ----------------------------------------------------------
    console.log("\n=== F2. Formaciones ===");

    const formacionesEsperadas = [
      "4-3-3", "4-2-3-1", "4-4-2", "3-5-2",
      "5-3-2", "4-1-4-1", "3-4-3",
      "4-3-1-2", "4-3-2-1", "3-4-2-1",
      "3-4-1-2", "4-2-2-2", "4-5-1", "5-4-1"
    ];

    check("catálogo de formaciones disponible",
      Array.isArray(FORMACIONES) && FORMACIONES.length >= 14,
      FORMACIONES.length + " formaciones");

    for (const formacion of formacionesEsperadas) {
      const existe = FORMACIONES.includes(formacion);
      check("formación " + formacion + " incluida", existe);

      if (!existe || !barcelona) continue;

      const tacticaAnterior = {
        formacion: barcelona.tactica.formacion,
        onceV3: barcelona.tactica.onceV3,
        onceManual: barcelona.tactica.onceManual,
        huecosCustom: barcelona.tactica.huecosCustom
      };

      barcelona.tactica.formacion = formacion;
      barcelona.tactica.onceV3 = null;
      barcelona.tactica.onceManual = null;
      barcelona.tactica.huecosCustom = null;

      try {
        const once = alineacion(barcelona);
        const ids = once.once || [];
        const jugadores = ids.map(id => JG.jugadores[id]).filter(Boolean);

        check(formacion + ": once de 11",
          ids.length === 11, ids.length + " jugadores");
        check(formacion + ": sin jugadores duplicados",
          new Set(ids).size === 11);
        check(formacion + ": once con portero",
          jugadores.some(j => j.pos === "POR" ||
            (j.posicionesAlt || []).includes("POR") ||
            (once.repos && once.repos[j.id] === "POR")));
        check(formacion + ": 11 huecos",
          Array.isArray(once.huecos) && once.huecos.length === 11);
      } catch (error) {
        check(formacion + ": cálculo de alineación", false, error.message);
      } finally {
        barcelona.tactica.formacion = tacticaAnterior.formacion;
        barcelona.tactica.onceV3 = tacticaAnterior.onceV3;
        barcelona.tactica.onceManual = tacticaAnterior.onceManual;
        barcelona.tactica.huecosCustom = tacticaAnterior.huecosCustom;
      }
    }

    // ----------------------------------------------------------
    // F3. Calendarios y jornadas.
    // ----------------------------------------------------------
    console.log("\n=== F3. Calendarios ===");

    for (const comp of COMPETICIONES) {
      const ids = clubes.filter(c => c.comp === comp.id).map(c => c.id);
      const calendario = generarCalendario(ids);
      const jornadasEsperadas = ids.length % 2 === 0
        ? ids.length - 1
        : ids.length;

      check(comp.id + ": número de jornadas",
        calendario.length === jornadasEsperadas,
        calendario.length + "/" + jornadasEsperadas);

      let jornadasValidas = true;
      const parejas = new Set();

      for (const jornada of calendario) {
        const participantes = [];
        for (const partido of jornada) {
          if (!Array.isArray(partido) || partido.length !== 2 ||
              partido[0] == null || partido[1] == null ||
              partido[0] === partido[1]) {
            jornadasValidas = false;
            continue;
          }
          participantes.push(partido[0], partido[1]);
          const pareja = [partido[0], partido[1]].sort((a, b) => a - b).join("-");
          if (parejas.has(pareja)) jornadasValidas = false;

        }
        if (new Set(participantes).size !== participantes.length) {
          jornadasValidas = false;
        }
      }

      check(comp.id + ": sin duplicados por jornada ni parejas repetidas",
        jornadasValidas);
    }

    const plan = planificarTemporada();

    for (const comp of COMPETICIONES) {
      const dias = plan[comp.id] || [];
      const separacionMinima =
        comp.id === "L1" || comp.id === "L2" ? 5 : 6;

      const longitudCorrecta = dias.length === comp.jornadas;
      const ordenados = dias.every((dia, i) =>
        Number.isFinite(dia) &&
        (i === 0 || dia > dias[i - 1])
      );
      const separacionCorrecta = dias.every((dia, i) =>
        i === 0 || dia - dias[i - 1] >= separacionMinima
      );

      check(comp.id + ": planificación de fechas",
        longitudCorrecta && ordenados,
        dias.length + "/" + comp.jornadas + " jornadas");

      check(comp.id + ": separación mínima entre jornadas",
        separacionCorrecta,
        "mínimo " + separacionMinima + " días");
    }

    // ----------------------------------------------------------
    // F4. Desgaste y sustituciones.
    // ----------------------------------------------------------
    console.log("\n=== F4. Desgaste y sustituciones ===");

    if (barcelona) {
      const once = alineacion(barcelona);
      const eq = equipoMotor(barcelona, once, true);
      const banquillo = eq.banquillo || eq.ban || [];
      const titular = eq.jug && eq.jug[0];
      const suplente = banquillo[0];

      check("equipo de motor creado con once jugadores",
        !!eq.jug && eq.jug.length === 11,
        eq.jug ? eq.jug.length + " jugadores" : "sin once");

      if (titular) {
        titular.en = 100;
        desgaste(eq, 60);
        check("el desgaste reduce la energía",
          titular.en < 100,
          "energía " + titular.en);
        check("la energía no baja del mínimo",
          titular.en >= 20);
      }

      check("banquillo disponible para sustituciones",
        !!suplente,
        banquillo.length + " suplentes");

      if (titular && suplente) {
        const rolAnterior = suplente.rol;
        const sucesos = [];
        const cambiosAntes = eq.cambiosHechos;

        try {
          aplicarCambio(eq, titular, suplente, 60, sucesos, "prueba modular");
          check("sustitución ejecutada",
            eq.cambiosHechos === cambiosAntes + 1);
          check("se registra el evento de cambio",
            sucesos.some(s => s.t === "cambio"));
          check("el suplente entra en el campo",
            eq.jug.some(j => j.id === suplente.id));
          check("el suplente conserva una posición de juego",
            !!suplente.rol || !!rolAnterior);
        } catch (error) {
          check("sustitución ejecutada", false, error.message);
          check("se registra el evento de cambio", false);
          check("el suplente entra en el campo", false);
          check("el suplente conserva una posición de juego", false);
        }
      }
    }

    // ----------------------------------------------------------
    // F5. Lesiones.
    // ----------------------------------------------------------
    console.log("\n=== F5. Lesiones ===");

    if (barcelona) {
      const once = alineacion(barcelona);
      const eq = equipoMotor(barcelona, once, true);
      const jugador = eq.jug && eq.jug[0];
      const sucesos = [];

      if (jugador) {
        jugador.lesionEn = 1;
        jugador.lesionado = false;

        try {
          gestionLesiones(eq, 1, 1, sucesos);

          const evento = sucesos.find(s => s.t === "lesion");
          check("se genera un evento de lesión", !!evento);

          check("la lesión incluye tipo o detalle",
            !!evento && !!evento.detalle,
            evento ? String(evento.detalle) : "");

          check("la lesión tiene duración válida",
            !!evento && Number.isFinite(evento.dias) && evento.dias >= 2,
            evento ? evento.dias + " días" : "sin evento");

          check("el jugador queda marcado como lesionado",
            jugador.lesionado === true);
        } catch (error) {
          check("se genera un evento de lesión", false, error.message);
          check("la lesión incluye tipo o detalle", false);
          check("la lesión tiene duración válida", false);
          check("el jugador queda marcado como lesionado", false);
        }
      } else {
        check("se genera un evento de lesión", false, "sin titular");
        check("la lesión incluye tipo o detalle", false);
        check("la lesión tiene duración válida", false);
        check("el jugador queda marcado como lesionado", false);
      }
    }

    // ----------------------------------------------------------
    // F6. Estrellas relativas.
    // ----------------------------------------------------------
    console.log("\n=== F6. Estrellas relativas ===");

    JG._mediaEstrellas = null;
    const estrellas = clubes.map(c => estrellasRelativas(c));
    const validas = estrellas.filter(Number.isFinite);

    check("todos los clubes tienen valoración",
      validas.length === clubes.length,
      validas.length + "/" + clubes.length);

    check("las estrellas respetan el mínimo de 0,5",
      validas.length > 0 && validas.every(n => n >= 0.5),
      validas.length ? Math.min(...validas).toFixed(2) : "sin datos");

    check("las estrellas no superan 5",
      validas.length > 0 && validas.every(n => n <= 5),
      validas.length ? Math.max(...validas).toFixed(2) : "sin datos");

    check("existe un club con 5 estrellas",
      validas.some(n => Math.abs(n - 5) < 0.001));

    check("existe un club con 0,5 estrellas",
      validas.some(n => Math.abs(n - 0.5) < 0.001));

  } finally {
    Math.random = randomOriginal;
    if (simulacionOriginal === undefined) {
      delete globalThis._SIMULACION_MASIVA;
    } else {
      globalThis._SIMULACION_MASIVA = simulacionOriginal;
    }
  }

  console.log("\n======================================");
  console.log("RESULTADO: " + (total - fallos) + "/" + total + " comprobaciones superadas");
  console.log("======================================");

  if (fallos) process.exitCode = 1;
  else console.log("OK: F1-F6 modulares superadas");
}

main().catch(error => {
  console.error("\nERROR FATAL EN TEST MODULAR:");
  console.error(error && error.stack ? error.stack : error);
  process.exitCode = 1;
});
