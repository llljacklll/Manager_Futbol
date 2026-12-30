// FASES 3-5 — engine2.js (1/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Módulo 1/19 de temporada: calendario round-robin con localías alternas, plan de temporada en días aleatorios y huecos de formación.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - generarCalendario: calendario round-robin (método círculo) barajado con localías alternas.
//   - planificarTemporada: asigna día de juego a cada jornada de cada competición.
//   - sortearDiasJornadas: sortea n días crecientes con separación mínima por categoría.
//   - huecosDelClub: huecos efectivos del club (huecosCustom editados o formación base).
import { FORMACIONES_DATA, obtenerHuecosFormacion } from "../futbol/index.js";
import { rndInt } from "../core/index.js";
import { COMPETICIONES } from "../datos/index.js";

// ============================================================
// MOTOR v1.3 — Parte 2a: calendario por DÍAS con jornadas
// aleatorias, alineaciones por posición específica, XI manual,
// partidos con sustituciones (5 en 3 ventanas) y eventos.
// ============================================================
// ---------- calendario round-robin ----------
function generarCalendario(equiposIds) {
  // Circle method + orientación de localías por historial: cada equipo alterna
  // casa/fuera siempre que sea posible (greedy: si un equipo viene de jugar
  // fuera, juega en casa, y viceversa). Con el circle method esto produce un
  // calendario realista sin rachas largas.
  // v2.2: BARAJAR los equipos antes del círculo para que cada temporada
  // tenga rivales y jornadas distintas (antes los emparejamientos eran
  // siempre los mismos y solo cambiaba la localía).
  const ids = equiposIds.slice();
  for (let i = ids.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[k]] = [ids[k], ids[i]];
  }
  if (ids.length % 2 === 1) ids.push(null);
  const m = ids.length;
  const jornadas = [];
  let rot = ids.slice(1);
  const ultimaLocalia = {};   // equipo → true si su último partido fue en casa
  for (let j = 0; j < m - 1; j++) {
    const pares = [[ids[0], rot[0]]];
    for (let k = 1; k < m / 2; k++) pares.push([rot[k], rot[m - 1 - k]]);
    const partidos = [];
    for (const par of pares) {
      const [a, b] = par;
      if (a == null || b == null) continue;
      // prioridad al que viene de jugar fuera (o sin historial en jornadas impares)
      const aCasa = ultimaLocalia[a] === false ? true : ultimaLocalia[a] === true ? false : Math.random() < 0.5;
      // si AMBOS quieren lo mismo, decidir por el que más arrastra
      let casa = a, fuera = b;
      if (aCasa) { casa = a; fuera = b; } else { casa = b; fuera = a; }
      // el que acaba de jugar en casa y vuelve a tocar casa, cede si el otro viene de fuera
      if (ultimaLocalia[casa] === true && ultimaLocalia[fuera] === false) {
        [casa, fuera] = [fuera, casa];
      }
      partidos.push([casa, fuera]);
      ultimaLocalia[casa] = true;
      ultimaLocalia[fuera] = false;
    }
    jornadas.push(partidos);
    rot.unshift(rot.pop());
  }
  return jornadas;
}

// ---------- plan de temporada: jornadas en días ALEATORIOS ----------
// La temporada va del día 1 (10 ago 2026) al ~día 300 (finales de mayo).
// Cada competición recibe un día para cada una de sus jornadas,
// elegido aleatoriamente dentro de su ventana de temporada, con
// separación mínima entre jornadas.

function planificarTemporada() {
  const plan = {};   // compId → [diaJornada] por índice de jornada
  for (const comp of COMPETICIONES) {
    const nJor = comp.jornadas;
    const ida = Math.ceil(nJor / 2), vuelta = nJor - ida;
    // ventana: nivel 1-2: día 15..300; RFEF: 15..290 (para copa y playoffs)
    const inicio = 15, fin = comp.id === "L1" || comp.id === "L2" ? 295 : 285;
    const diasIda = sortearDiasJornadas(inicio, inicio + Math.floor((fin - inicio) * 0.55), ida, comp.id);
    const separacion = comp.id === "L1" || comp.id === "L2" ? 5 : 6;
    const diasVuelta = sortearDiasJornadas(
      diasIda[diasIda.length - 1] + separacion,
      fin, vuelta, comp.id
    );
    plan[comp.id] = diasIda.concat(diasVuelta);
  }
  return plan;
}

// sortea n días crecientes en [a,b] con separación mínima según categoría

function sortearDiasJornadas(a, b, n, compId) {
  const sepMin = compId === "L1" || compId === "L2" ? 5 : 6;

  if (!Number.isInteger(a) || !Number.isInteger(b) ||
      !Number.isInteger(n) || n < 0 || b < a) {
    throw new RangeError("Intervalo o número de jornadas inválido: " +
      [a, b, n, compId].join(", "));
  }

  if (n === 0) return [];

  // Reservamos la separación mínima entre las n jornadas.
  // El sorteo se realiza sobre las posiciones libres; después se
  // añade i * sepMin para garantizar todos los intervalos.
  const ultimaBase = b - (n - 1) * sepMin;

  if (ultimaBase < a) {
    throw new RangeError("Ventana insuficiente para " + n +
      " jornadas de " + compId + ": " + a + ".." + b +
      " (separación mínima " + sepMin + ")");
  }

  const bases = [];
  for (let i = 0; i < n; i++) {
    bases.push(rndInt(a, ultimaBase));
  }

  bases.sort((x, y) => x - y);

  return bases.map((dia, i) => dia + i * sepMin);
}

// ---------- formaciones por posición específica ----------
// v3 (SUBBUTEO 3.0): las formaciones se definen EN UN SOLO SITIO —
// FORMACIONES_DATA (tactica.js), con 11 huecos con coordenadas por
// formación. La lista de nombres se deriva de ahí.

const FORMACIONES = Object.keys(FORMACIONES_DATA);

// v3: las coordenadas por hueco viven en tactica.js (FORMACIONES_DATA);
// PUESTO_XY/posicionesFormacion/etiquetaPuesto quedan sustituidos por
// obtenerHuecosFormacion() — una única fuente UI ↔ motor.
// · huecos: los 11 de FORMACIONES_DATA (rol, x, y)
// · puestos: posición jugada por el jugador de cada hueco
// · posiciones: {x,y} de cada hueco (compartidas UI ↔ motor)
// La correspondencia jugador↔hueco es la MISMA para pantalla y motor.
// v3.2: huecos EFECTIVOS de un club — si el usuario editó posiciones en
// el subapartado Táctica (huecosCustom), esas coordenadas/roles son las
// que usan el motor y la UI (mismo contrato que las formaciones base)

function huecosDelClub(club) {
  if (club.tactica && club.tactica.huecosCustom && club.tactica.huecosCustom.length === 11) {
    const ALIAS_ROL = { mi: "mc", md: "mc", mco: "mp", box: "mc", org: "mp", seg: "dc", carr: "mc", dfcLib: "dfc", lib: "por" }; // v18: roles históricos → motor
    return club.tactica.huecosCustom.map((h, i) => ({
      indice: i, rol: ALIAS_ROL[h.rol] || h.rol, x: h.x, y: h.y,
      lado: h.x > 62 ? "d" : h.x < 38 ? "i" : "c",
    }));
  }
  return obtenerHuecosFormacion(club.tactica.formacion);
}

export { FORMACIONES, generarCalendario, huecosDelClub, planificarTemporada, sortearDiasJornadas };
