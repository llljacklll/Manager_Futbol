// FASES 3-5 — engine.js (4/5). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Sustituye plantillas procedurales por las reales 2026/27 resolviendo cesiones A:/D:, deduplicando globalmente y rellenando las cortas.
// Procede del monolítico engine.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - cargarPlantillasReales: vuelca plantillas reales 2026/27, resuelve cesiones A:/D:, deduplica y rellena.
;
;
;
import { PLANTILLAS_L1, PLANTILLAS_L2, PLANTILLAS_R1, PLANTILLAS_R2, PLANTILLA_BARCA_ATLETIC } from "../datos/index.js"
import { DIAS_ANIO } from "./constantes.js";
import { JG } from "./estadoGlobal.js";
import { rellenarPlantilla } from "./generarMundo.js";
import { nuevoJugador } from "./jugadores.js";
import { aplicarExtrasFila } from "./extrasFila.js";
import { rnd, rndInt, sueldoDesdeMedia } from "./utilidades.js";;

function cargarPlantillasReales() {
  let cedidosFuera = [];
  // mapa de cesiones internas: "Nombre→ClubDestino" con A: (el dueño lo declara).
  // Las entradas "D:" equivalentes se saltan para no duplicar jugadores.
  const cedidosInternos = new Set();
  for (const nombreClub in PLANTILLAS_L1) {
    for (const fila of PLANTILLAS_L1[nombreClub]) {
      const ces = fila.find(x => typeof x === "string" && (x.startsWith("A:") || x.startsWith("D:")));
      if (ces && ces.startsWith("A:")) cedidosInternos.add(fila[0] + "|" + nombreClub);
    }
  }
  // v2.1: plantillas reales de 2ª División 2026/27 — COMPLETA (22/22 clubes, Wikipedia ES)
  const L2_TODAS = (typeof PLANTILLAS_L2 !== "undefined") ? PLANTILLAS_L2 : {};
  for (const nombreClub in PLANTILLAS_L1) {
    const club = Object.values(JG.clubes).find(c => c.nombre === nombreClub && c.comp === "L1");
    if (!club) continue;
    club.plantilla = [];
    club.plantillaGenerada = false;
    let dorsal = 1;
    for (const fila of PLANTILLAS_L1[nombreClub]) {
      const [nombre, edad, pos, media, valorM] = fila;
      // col 6: posiciones secundarias reales (array tipo ["LI","ED"]) — Transfermarkt
      // col final: cesión "A:"/"D:"
      const posAlt = Array.isArray(fila[5]) ? fila[5] : null;
      const cesion = fila.find(x => typeof x === "string" && (x.startsWith("A:") || x.startsWith("D:")));
      // saltar duplicados: "D:X" donde el jugador ya entró por el "A:" de X
      if (cesion && cesion.startsWith("D:")) {
        const dueño = cesion.slice(2);
        if (cedidosInternos.has(nombre + "|" + dueño)) continue;
      }
      const j = nuevoJugador({
        nombre, edad, pos, media,
        posicionesAlt: posAlt,
        valor: valorM,
        sueldo: sueldoDesdeMedia(media, 1, media >= 85),
        contrato: rndInt(1, 4) * DIAS_ANIO + rndInt(0, 200),
        clausula: media >= 80 && Math.random() < 0.35 ? +(valorM * rnd(3, 8)).toFixed(1) : 0,
        clubId: club.id,
        dorsal: dorsal++,
      });
      aplicarExtrasFila(j, fila);
      if (cesion) {
        if (cesion.startsWith("A:")) {
          // cedido a otro club: pertenece a este club pero juega fuera
          j.cedidoA = cesion.slice(2);
          cedidosFuera.push(j);
        } else if (cesion.startsWith("D:")) {
          // cedido por otro club: juega aquí, propiedad del origen
          j.cedidoDe = cesion.slice(2);
        }
      }
      club.plantilla.push(j.id);
    }
  }
  // resolver cedidos "A:" (propios cedidos a otros clubes):
  // el jugador SALE de la plantilla del dueño y ENTRA en la del destino.
  // clubId pasa a ser el destino; cedidoDe guarda al dueño.
  for (const j of cedidosFuera) {
    const destino = Object.values(JG.clubes).find(c => c.nombre === j.cedidoA);
    const dueño = JG.clubes[j.clubId];
    if (dueño) dueño.plantilla = dueño.plantilla.filter(id => id !== j.id);
    if (destino) {
      j.cedidoA = destino.id;
      j.cedidoDe = dueño ? dueño.id : null;
      j.clubId = destino.id;          // juega (y cobra) en el destino
      destino.plantilla.push(j.id);
    } else {
      j.cedidoAExterno = j.cedidoA;   // club fuera del juego
      j.cedidoA = -1;                 // apartado: ni juega ni cobra aquí
      j.cedidoDe = dueño ? dueño.id : null;
      // sigue fuera de toda plantilla hasta fin de temporada
    }
  }
  // resolver cedidos "D:" (cedidos que llegan): ya están en la plantilla del
  // club donde juegan; quitarlos de la lista del propietario y registrar la
  // propiedad en cedidoDe. Los "A:" ya resueltos tienen cedidoDe numérico
  // (id del dueño) y no deben tocarse aquí.
  for (const c of Object.values(JG.clubes)) {
    for (const id of c.plantilla.slice()) {
      const j = JG.jugadores[id];
      if (!j || typeof j.cedidoDe !== "string" || !j.cedidoDe) continue;   // solo los "D:" sin resolver
      const origen = Object.values(JG.clubes).find(x => x.nombre === j.cedidoDe && x.id !== c.id);
      if (origen) {
        origen.plantilla = origen.plantilla.filter(x => x !== id);
        j.cedidoDe = origen.id;           // propiedad interna
      } else {
        j.cedidoDeExterno = j.cedidoDe;
        j.cedidoDe = -2;                  // dueño externo
      }
    }
  }
  // Barcelona Atlètic: plantilla real
  const barcaB = Object.values(JG.clubes).find(c => c.nombre === "Barcelona Atlètic");
  if (barcaB) {
    barcaB.plantilla = [];
    barcaB.plantillaGenerada = false;
    let dorsal = 1;
    for (const fila of PLANTILLA_BARCA_ATLETIC) {
      const [nombre, edad, pos, media, valorM] = fila;
      const j = nuevoJugador({
        nombre, edad, pos, media, valor: valorM,
        sueldo: sueldoDesdeMedia(media, 4, false),
        contrato: rndInt(1, 3) * DIAS_ANIO, clausula: 0,
        clubId: barcaB.id, dorsal: dorsal++,
      });
      aplicarExtrasFila(j, fila);
      barcaB.plantilla.push(j.id);
    }
  }  // v2.8: 1ª y 2ª RFEF reales (Wikipedia ES 2026/27)
  const R1_TODAS = (typeof PLANTILLAS_R1 !== "undefined") ? PLANTILLAS_R1 : {};
  const R2_TODAS = (typeof PLANTILLAS_R2 !== "undefined") ? PLANTILLAS_R2 : {};
  const cargarRealRFEF = (tabla, comps) => {
    for (const nombreClub in tabla) {
      const club = Object.values(JG.clubes).find(c => c.nombre === nombreClub && comps.includes(c.comp));
      if (!club) continue;
      for (const id of club.plantilla) {
        const jv = JG.jugadores[id];
        if (jv) jv.clubId = null;
      }
      club.plantilla = [];
      club.plantillaGenerada = false;
      let dorsal = 1;
      for (const fila of tabla[nombreClub]) {
        const [nombre, edad, pos, media, valorM] = fila;
        const posAlt = Array.isArray(fila[5]) ? fila[5] : null;
        const j = nuevoJugador({
          nombre, edad, pos, media, posicionesAlt: posAlt,
          valor: valorM,
          sueldo: sueldoDesdeMedia(media, club.nivel, false),
          contrato: rndInt(1, 4) * DIAS_ANIO + rndInt(0, 200),
          clubId: club.id, dorsal: dorsal++,
        });
        aplicarExtrasFila(j, fila);
        club.plantilla.push(j.id);
      }
      // los filiales reconocen a sus canteranos
      if (club.filialDe) {
        const primero = JG.clubes[club.filialId] || Object.values(JG.clubes).find(x => x.nombre === club.filialDe);
        for (const id of club.plantilla) JG.jugadores[id].canterano = true;
      }

    }
  };
  cargarRealRFEF(R1_TODAS, ["R1G1", "R1G2"]);
  cargarRealRFEF(R2_TODAS, ["R2G1", "R2G2", "R2G3", "R2G4", "R2G5"]);
  // v2.1: 2ª División real (pasada 1)
  for (const nombreClub in L2_TODAS) {
    const club = Object.values(JG.clubes).find(c => c.nombre === nombreClub && c.comp === "L2");
    if (!club) continue;
    // liberar jugadores procedurales anteriores y cargar la plantilla real.
    // v2.8 auditoría: los cedidos procedentes de L1 (resueltos arriba con
    // clubId = este club) DEBEN CONSERVARSE: no se liberan ni se duplican.
    const cedidosEntrantes = club.plantilla.filter(id => {
      const jv = JG.jugadores[id];
      return jv && typeof jv.cedidoDe === "number" && jv.cedidoDe > 0 && jv.clubId === club.id;
    });
    for (const id of club.plantilla) {
      if (cedidosEntrantes.includes(id)) continue;
      const jv = JG.jugadores[id];
      if (jv) jv.clubId = null;
    }
    club.plantilla = cedidosEntrantes.slice();
    club.plantillaGenerada = false;
    let dorsal = 1;
    for (const fila of L2_TODAS[nombreClub]) {
      const [nombre, edad, pos, media, valorM] = fila;
      const posAlt = Array.isArray(fila[5]) ? fila[5] : null;
      const j = nuevoJugador({
        nombre, edad, pos, media, posicionesAlt: posAlt,
        valor: valorM,
        sueldo: sueldoDesdeMedia(media, 2, media >= 85),
        contrato: rndInt(1, 4) * DIAS_ANIO + rndInt(0, 200),
        clubId: club.id, dorsal: dorsal++,
      });
      aplicarExtrasFila(j, fila);
      club.plantilla.push(j.id);
    }
  }
  // v2.8 auditoría: DEDUPLICACIÓN global de plantillas reales. Wikipedia
  // lista a veces al mismo jugador en dos clubes (filial y primer equipo,
  // páginas desactualizadas). Regla: se queda en el club de MENOR nivel
  // numérico (donde realmente juega: filial/2ªRFEF); el club superior no
  // conserva una copia del mismo nombre+edad.
  const vistosDedup = {};
  for (const c of Object.values(JG.clubes).sort((a, b) => a.nivel - b.nivel)) {
    if (c.plantillaGenerada) continue;   // solo clubes con plantilla real
    c.plantilla = c.plantilla.filter(id => {
      const j = JG.jugadores[id];
      if (!j) return false;
      const k = j.tmId ? "tm" + j.tmId : j.nombre + "|" + j.edad;   // v4.3: por id de Transfermarkt (nombre+edad confundía a homónimos)
      if (vistosDedup[k] != null) {
        // duplicado: el que se queda es el ya registrado (club inferior);
        // este se aparta (agente libre interno, sin club)
        j.clubId = null;
        delete JG.jugadores[j.id];
        return false;
      }
      vistosDedup[k] = c.id;
      return true;
    });
  }
  // v2.8 auditoría: tras la dedup, clubes con plantilla real demasiado corta
  // (datos de Wikipedia incompletos o duplicados retirados) se rellenan
  for (const c of Object.values(JG.clubes)) {
    if (!c.plantillaGenerada && c.plantilla.length < 13) rellenarPlantilla(c, 16);
  }
}

// ---------- estrellas relativas (feedback usuario) ----------
// El club con menos media del juego = 0,5★ y el mejor = 5★, escala continua.

export { cargarPlantillasReales };
