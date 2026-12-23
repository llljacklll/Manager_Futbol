// FASE 1 — core/generarPlantillas.js reducido: SOLO generarPlantilla (F3 lo moverá a
// temporada/generarMundo.js). El resto de sus símbolos viven en los módulos F1.
// v15: cabecera de documentación
// Generación de plantilla procedural completa de un club.
// Procede del monolítico engine.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - generarPlantilla: plantilla procedural por estructura de posiciones y fuerza del club.
"use strict";

import { DIAS_ANIO, POSICIONES, clamp, clausulaPorDefecto, nuevoJugador, rnd, rndInt, sueldoDesdeMedia } from "./index.js";

function generarPlantilla(club, tam) {
  const n = tam || 20;
  const fuerza = club.fuerza;
  const estructura = { POR: 2, LD: 2, DFC: 3, LI: 2, MCD: 1, MC: 2, MP: 1, EI: 2, ED: 2, DC: 2 };
  // ajustar al tamaño
  const base = Object.values(estructura).reduce((a, b) => a + b, 0); // 19
  if (n > base) estructura.DFC += Math.floor((n - base) / 2), estructura.MC += Math.ceil((n - base) / 2);
  const jugadores = [];
  for (const pos of POSICIONES) {
    for (let i = 0; i < (estructura[pos] || 0); i++) {
      const media = clamp(Math.round(fuerza + rnd(-7, 4) - i * 1.4), 44, 90);
      const edad = rndInt(18, 34);
      const j = nuevoJugador({
        pos, media, edad,
        contrato: rndInt(1, 4) * DIAS_ANIO + rndInt(0, 200),
        clausula: clausulaPorDefecto(media, club),
        clubId: club.id,
      });
      j.sueldo = sueldoDesdeMedia(j.mediaBase, club.nivel, false);
      jugadores.push(j);
    }
  }
  club.plantilla = jugadores.map(j => j.id);
  return jugadores;
}

export { generarPlantilla };
