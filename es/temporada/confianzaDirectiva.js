// FASES 3-5 — engine2.js (19/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Módulo 19/19 de temporada: revisión mensual de confianza del presidente según posición vs objetivo y racha.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - evaluarConfianzaMensual: confianza de directiva mensual según posición vs objetivo y racha.
import { JG, clamp, clasificacion } from "../core/index.js";
;

function evaluarConfianzaMensual() {
  for (const c of Object.values(JG.clubes)) {
    if (!c.esUsuario || !c.directiva || !c.directiva.objetivo) continue;
    const orden = clasificacion(c.comp);
    const pos = orden.findIndex(e => e.id === c.id) + 1;
    if (!pos) continue;
    const obj = c.directiva.objetivo;
    const tam = orden.length;
    // puntos mensuales: comparar posición con objetivo
    let delta = 0;
    if (pos <= obj.umbral) {
      delta = 3 + (obj.umbral - pos) * 1.2;         // cumpliendo o mejor
      if (pos === 1) delta += 3;                     // líder
    } else {
      delta = -(2 + (pos - obj.umbral) * 0.9);       // por debajo
    }
    // tendencia de últimos 5 partidos
    const mios = JG.resultados.filter(r => r.comp === c.comp && (r.casa === c.id || r.fuera === c.id)).slice(-5);
    if (mios.length >= 3) {
      let pts = 0;
      for (const r of mios) {
        const esCasa = r.casa === c.id;
        const gf = esCasa ? r.gC : r.gF, gc = esCasa ? r.gF : r.gC;
        pts += gf > gc ? 3 : gf === gc ? 1 : 0;
      }
      delta += (pts / (mios.length * 3) - 0.45) * 8;   // racha reciente
    }
    const antes = c.directiva.confianza;
    c.directiva.confianza = clamp(c.directiva.confianza + delta, 0, 100);
    if (antes < 100 && c.directiva.confianza >= 100) {
      JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🎉 Plena confianza", texto: "El presidente " + c.directiva.presidente + " está encantado con el trabajo." });
    }
    if (c.directiva.confianza <= 20 && antes > 20) {
      JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "⚠️ La directiva está muy molesta",
        texto: "El presidente " + c.directiva.presidente + " amenaza con destituirte si no mejoran los resultados." });
    }
  }
}

export { evaluarConfianzaMensual };
