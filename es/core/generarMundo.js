// FASE 1 — core/generarMundo.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Relleno de plantillas procedurales cubriendo la posición más necesitada.
// Procede del monolítico engine.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - rellenarPlantilla: completa una plantilla corta cubriendo la posición más necesitada.
import { DIAS_ANIO, POSICIONES } from "./constantes.js";
import { JG } from "./estadoGlobal.js";
import { nuevoJugador } from "./jugadores.js";
import { clamp, rnd, rndInt, sueldoDesdeMedia } from "./utilidades.js";

function rellenarPlantilla(club, n) {
  const ideal = { POR: 2, LD: 2, DFC: 3, LI: 2, MCD: 1, MC: 2, MP: 1, EI: 2, ED: 2, DC: 2 };
  let guard = 0;
  while (club.plantilla.length < n && guard++ < 25) {
    // posición más necesitada
    let peorPos = "MC", peorGap = -99;
    for (const pos of POSICIONES) {
      const tengo = club.plantilla.filter(id => JG.jugadores[id] && JG.jugadores[id].pos === pos).length;
      const gap = (ideal[pos] || 1) - tengo;
      if (gap > peorGap) { peorGap = gap; peorPos = pos; }
    }
    const media = clamp(Math.round(club.fuerza + rnd(-8, 2)), 44, 88);
    const j = nuevoJugador({
      pos: peorPos, media, edad: rndInt(19, 33),
      contrato: rndInt(1, 4) * DIAS_ANIO, clausula: 0, clubId: club.id,
    });
    j.sueldo = sueldoDesdeMedia(media, club.nivel, false);
    club.plantilla.push(j.id);
  }
}

export { rellenarPlantilla };
