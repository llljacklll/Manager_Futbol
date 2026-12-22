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
