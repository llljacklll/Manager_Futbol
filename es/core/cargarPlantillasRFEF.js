// Carga de plantillas reales de Primera y Segunda RFEF.
// Extraído de cargarPlantillasReales.js sin alterar su lógica.

import { PLANTILLAS_R1, PLANTILLAS_R2 } from "../datos/index.js";
import { DIAS_ANIO } from "./constantes.js";
import { JG } from "./estadoGlobal.js";
import { nuevoJugador } from "./jugadores.js";
import { aplicarExtrasFila } from "./extrasFila.js";
import { rndInt, sueldoDesdeMedia } from "./utilidades.js";

export function cargarPlantillasRFEF() {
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
}
