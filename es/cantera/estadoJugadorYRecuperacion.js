// FASES 3-5 — desarrollo.js (2/2). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Estado diario del jugador: indicadores tras partido, degradación por lesión/inactividad y recuperación de energía.
// Procede del monolítico desarrollo.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - indicadoresTrasPartido: actualiza forma, moral, confianza, ritmo y rachas tras cada partido.
//   - indicadoresLesionDiaria: degradación diaria de forma/ritmo/confianza estando lesionado.
//   - indicadoresSinJugar: pérdida lenta de ritmo y forma sano pero sin minutos.
//   - recuperarEnergia: recuperación diaria de energía según edad, físico, médico y entreno.
import { clamp, moralPct, personalidadDe } from "../core/index.js";
;

function indicadoresTrasPartido(j, nota, gf, gc, minJugados, clubGanador) {
  const pers = personalidadDe(j);
  // --- forma deportiva: media móvil implícita de las últimas notas
  const deltaForma = clamp((nota - 6.3) * 4.5, -9, 9) * (pers === "inconstante" ? 1.35 : 1);
  j.forma = clamp((j.forma != null ? j.forma : 50) + deltaForma, 0, 100);
  // --- moral: resultado + minutos
  let dMoral = 0;
  if (clubGanador === "ganado") dMoral += 5;
  else if (clubGanador === "empatado") dMoral += 1;
  else dMoral -= 4;
  if (minJugados === 0) dMoral -= (pers === "imponente" ? 6 : 2);    // no jugó
  else if (minJugados < 30) dMoral += 1;
  j.moralPct = clamp(moralPct(j) + dMoral, 0, 100);
  j.moral = j.moralPct / 10;   // compatibilidad
  // --- confianza: rendimiento individual (goles/asistencias ya en nota)
  let dConf = clamp((nota - 6.2) * 5, -10, 10);
  if (pers === "fragil") dConf *= 1.3;
  if (pers === "mentalidad") dConf *= 0.75;
  j.confianza = clamp((j.confianza != null ? j.confianza : 50) + dConf, 0, 100);
  // --- ritmo competitivo
  if (minJugados > 0) {
    j.ritmoComp = clamp((j.ritmoComp != null ? j.ritmoComp : 50) + minJugados * 0.35, 0, 100);
  }
  // --- rachas (se calculan sobre las últimas 5 notas)
  const ult = j.notas.slice(-5);
  if (ult.length >= 5) {
    const media = ult.reduce((a, b) => a + b, 0) / ult.length;
    if (media >= 7.2) j._racha = Math.min((j._racha || 0) + 1, 3);       // racha positiva
    else if (media <= 5.6) j._racha = Math.max((j._racha || 0) - 1, -3); // racha negativa
    else j._racha = 0;
  }
  // sequía de gol del delantero / portería a cero del portero
  if (["DC", "EI", "ED", "MP"].includes(j.pos)) {
    if (j._sinMarcar == null) j._sinMarcar = 0;
    if ((j._golEstePartido || 0) > 0) j._sinMarcar = 0;
    else {
      j._sinMarcar++;
      if (j._sinMarcar >= 5) j.confianza = clamp(j.confianza - 4, 0, 100);
    }
  }
  if (j.pos === "POR" && gc === 0 && minJugados > 60) {
    j.confianza = clamp(j.confianza + 3, 0, 100);
  }
  j._golEstePartido = 0;
}

// ---------- lesión y recuperación ----------

function indicadoresLesionDiaria(j) {
  // lesionado: pierde ritmo y forma; el fragil pierde además confianza
  j.forma = clamp(j.forma - 1.0, 0, 100);
  j.ritmoComp = clamp((j.ritmoComp != null ? j.ritmoComp : 50) - 1.4, 0, 100);
  j.confianza = clamp((j.confianza != null ? j.confianza : 50) - 0.3, 0, 100);
}

function indicadoresSinJugar(j) {
  // sano pero sin minutos: pierde ritmo poco a poco, la forma la
  // mantiene si entrena bien (no castigar al suplente)
  j.ritmoComp = clamp((j.ritmoComp != null ? j.ritmoComp : 50) - 0.5, 0, 100);
  j.forma = clamp(j.forma - 0.15, 0, 100);
}

// ---------- recuperación de energía mejorada ----------
// depende de edad, resistencia (físico), instalaciones médicas,
// días de descanso, intensidad de entrenamiento y minutos jugados

function recuperarEnergia(j, club) {
  if (j.lesionDias > 0) return;
  const edadF = j.edad <= 23 ? 1.08 : j.edad <= 28 ? 1.0 : j.edad <= 31 ? 0.92 : 0.82;
  const resistF = 0.85 + (j.attrs.fisico || 60) / 100 * 0.30;
  const medicoF = 1 + (club && club.instalaciones ? (club.instalaciones.medico.nivel - 1) * 0.03 : 0);
  let ritmo = club ? club.entrenamiento : "equilibrado";
  const entrenoF = ritmo === "suave" ? 1.15 : ritmo === "intenso" ? 0.85 : 1;
  let rec = 7.5 * edadF * resistF * medicoF * entrenoF;
  // foco recuperación
  if (j.entreno === "recuperacion") rec *= 1.35;
  j.energia = clamp(j.energia + rec, 5, 100);
}

export { indicadoresLesionDiaria, indicadoresSinJugar, indicadoresTrasPartido, recuperarEnergia };
