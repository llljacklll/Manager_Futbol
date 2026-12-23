// v15: cabecera de documentación
// Generación de la cantera procedural del club.
// Procede del monolítico engine.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - generarCantera: crea 8-12 canteranos de 14-17 años según nivel de cantera.
import { POSICIONES } from "./constantes.js";
import { nuevoJugador } from "./jugadores.js";
import { clamp, pick, rnd, rndInt } from "./utilidades.js";

// FASES 3-5 — engine.js (3/5). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
;
;

function generarCantera(club, cantidad) {
  // v1.3: empezar con ~11 canteranos (feedback usuario)
  const nivelCantera = club.instalaciones.cantera.nivel;
  const n = cantidad || clamp(Math.round(nivelCantera * 1.2 + 2), 8, 12);
  club.cantera = [];
  for (let i = 0; i < n; i++) {
    const edad = rndInt(14, 17);
    const mediaObj = clamp(club.fuerza - rndInt(8, 20) - (17 - edad) * 2, 35, 68);
    const pos = pick(POSICIONES);
    const j = nuevoJugador({
      pos, media: Math.round(mediaObj), edad,
      valor: 0.05, sueldo: 0.01, contrato: -1, clubId: club.id, canterano: true,
      potencial: Math.round(clamp(mediaObj + rnd(4, 14) + nivelCantera * 0.6, mediaObj + 4, 92)),
    });
    club.cantera.push(j.id);
  }
}

// ---------- cargar plantillas reales 2026/27 ----------

export { generarCantera };
