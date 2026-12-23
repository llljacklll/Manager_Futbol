// FASES 3-5 — engine2.js (10/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
import { playoffEliminar } from "./copasYEventosCantera.js";

function playoffTorneo(candidatos, nGanadores) {
  let ronda = candidatos.filter(c => c != null);
  let guard = 0;
  while (ronda.length > nGanadores && guard++ < 10) {
    const pares = [];
    for (let i = 0; i + 1 < ronda.length; i += 2) pares.push([ronda[i], ronda[i + 1]]);
    const gan = playoffEliminar(pares);
    if (ronda.length % 2 === 1) gan.push(ronda[ronda.length - 1]);
    ronda = gan;
  }
  return ronda.slice(0, nGanadores);
}

export { playoffTorneo };
