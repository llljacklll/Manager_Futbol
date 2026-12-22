// ============================================================
// MOTOR v1.3 — Parte 2a: calendario por DÍAS con jornadas
// aleatorias, alineaciones por posición específica, XI manual,
// partidos con sustituciones (5 en 3 ventanas) y eventos.
// ============================================================
"use strict";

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
    const diasVuelta = sortearDiasJornadas(diasIda[diasIda.length - 1] + 5, fin, vuelta, comp.id);
    plan[comp.id] = diasIda.concat(diasVuelta);
  }
  return plan;
}

// sortea n días crecientes en [a,b] con separación mínima según categoría
function sortearDiasJornadas(a, b, n, compId) {
  const sepMin = compId === "L1" ? 5 : compId === "L2" ? 5 : 6; // ~1-2 semanas
  const rango = b - a;
  if (rango < n * sepMin) {
    // sin espacio: equiespaciado
    const dias = [];
    for (let i = 0; i < n; i++) dias.push(Math.round(a + (rango * i) / Math.max(1, n - 1)));
    return dias;
  }
  // sortear con separación: generar puntos aleatorios y ordenar
  for (let intento = 0; intento < 60; intento++) {
    const pts = [];
    for (let i = 0; i < n; i++) pts.push(rndInt(a, b));
    pts.sort((x, y) => x - y);
    let ok = true;
    for (let i = 1; i < n; i++) if (pts[i] - pts[i - 1] < sepMin) { ok = false; break; }
    if (ok) return pts;
  }
  // fallback equiespaciado con jitter
  const dias = [];
  for (let i = 0; i < n; i++) dias.push(Math.round(a + (rango * i) / Math.max(1, n - 1) + rnd(-1, 1)));
  dias.sort((x, y) => x - y);
  return dias;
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
    return club.tactica.huecosCustom.map((h, i) => ({
      indice: i, rol: h.rol, x: h.x, y: h.y,
      lado: h.x > 62 ? "d" : h.x < 38 ? "i" : "c",
    }));
  }
  return obtenerHuecosFormacion(club.tactica.formacion);
}

function alineacion(club) {
  // normalizar táctica v3 (partidas antiguas / clubes IA recién creados)
  club.tactica = normalizarTacticaV3(club.tactica);
  const huecos = huecosDelClub(club);
  // disponibles: propios no cedidos + cedidos que llegan (cedidoDe)
  const disp = club.plantilla
    .map(id => JG.jugadores[id])
    .filter(j => j && j.cedidoA == null && disponible(j));
  const ordenados = disp.slice().sort((a, b) => mediaEfectiva(b) - mediaEfectiva(a));
  const puestosJugados = (ids) => ids.map((id, i) => {
    const h = huecos[i];
    const j = JG.jugadores[id];
    // el hueco manda; si el jugador ya juega esa posición natural, sin repo
    return j && j.pos === ROL_POS[h.rol] ? null : ROL_POS[h.rol];
  });

  // --- A) once V3: [{id, hueco}] guardado por la pantalla táctica ---
  if (club.esUsuario && club.tactica.onceV3 && club.tactica.onceV3.length === 11) {
    const ids = [];
    const usados = new Set();
    let valido = true;
    for (const e of club.tactica.onceV3) {
      const j = JG.jugadores[e && e.id];
      if (!j || !disp.some(d => d.id === e.id) || usados.has(e.id)) { valido = false; break; }
      ids.push(e.id);
      usados.add(e.id);
    }
    if (valido) {
      const repos = {};
      ids.forEach((id, i) => {
        const j = JG.jugadores[id];
        if (j.pos !== ROL_POS[huecos[i].rol]) repos[id] = ROL_POS[huecos[i].rol];
      });
      return completarAlineacion(club, ids, huecos, repos, true, disp, ordenados);
    }
  }

  // --- B) once manual clásico (v2.x): ids; cada uno hereda el hueco i ---
  if (club.esUsuario && club.tactica.onceManual && club.tactica.onceManual.length === 11) {
    const ids = [];
    const usados = new Set();
    for (const id of club.tactica.onceManual) {
      const j = JG.jugadores[id];
      if (j && disp.some(d => d.id === id) && !usados.has(id)) {
        ids.push(id);
        usados.add(id);
      }
    }
    if (ids.length === 11) {
      const repos = {};
      ids.forEach((id, i) => {
        const j = JG.jugadores[id];
        if (j.pos !== ROL_POS[huecos[i].rol]) repos[id] = ROL_POS[huecos[i].rol];
      });
      return completarAlineacion(club, ids, huecos, repos, true, disp, ordenados);
    }
  }

  // --- C) automático por huecos: el mejor jugador para cada ROL ---
  const ids = new Array(11).fill(null);
  const usados = new Set();
  const valorJugador = (j, h) => {
    // calidad en el rol: natural > secundaria > afin > con penalización
    const pos = ROL_POS[h.rol];
    return mediaEfectiva(j) * factorPosicion(j, pos);
  };
  // 1) portero
  const por = ordenados.find(j => j.pos === "POR");
  if (por) { ids[0] = por.id; usados.add(por.id); }
