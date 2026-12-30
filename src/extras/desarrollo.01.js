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
