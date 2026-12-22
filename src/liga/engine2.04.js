  medico: { nombre: "Servicio médico", icono: "🏥", desc: "Menos lesiones y recuperación más rápida", costeBase: 5, crecimiento: 1.65, max: 10, diasBase: 45 },
};
function costeMejora(club, tipo) {
  const def = INSTALACIONES_DEF[tipo];
  const nivelAct = tipo === "estadio" ? club.estadio.nivel : club.instalaciones[tipo].nivel;
  return +(def.costeBase * Math.pow(def.crecimiento, nivelAct - 1) * factorNivelDinero(club)).toFixed(1);
}
function diasObra(club, tipo) {
  const def = INSTALACIONES_DEF[tipo];
  const nivelAct = tipo === "estadio" ? club.estadio.nivel : club.instalaciones[tipo].nivel;
  return Math.round(def.diasBase * (1 + (nivelAct - 1) * 0.15));
}
function factorNivelDinero(club) { return [0, 1, 0.45, 0.18, 0.07, 0.03][club.nivel]; }

function mejorarInstalacion(clubId, tipo) {
  const c = JG.clubes[clubId];
  if (!c) return { ok: false, msg: "Club no encontrado" };
  // ¿obra en curso del mismo tipo?
  if (c.obras.some(o => o.tipo === tipo)) return { ok: false, msg: "Ya hay una obra en curso de este tipo." };
  const nivelAct = tipo === "estadio" ? c.estadio.nivel : c.instalaciones[tipo].nivel;
  if (nivelAct >= INSTALACIONES_DEF[tipo].max) return { ok: false, msg: INSTALACIONES_DEF[tipo].nombre + " ya está al máximo." };
  const coste = costeMejora(c, tipo);
  if (c.dinero < coste) return { ok: false, msg: "No tienes dinero: cuesta " + fmtM(coste) + "." };
  const dias = diasObra(c, tipo);
  registrarMovimiento(c, "Obra: " + INSTALACIONES_DEF[tipo].nombre + " nv." + (nivelAct + 1), -coste, "instalaciones");
  c.obras.push({ tipo, nivelFinal: nivelAct + 1, diasRestantes: dias, diasTotal: dias });
  return { ok: true, msg: "Obra iniciada: " + INSTALACIONES_DEF[tipo].nombre + " al nivel " + (nivelAct + 1) + " en " + dias + " días (" + fmtM(coste) + ")." };
}
function avanzarObras() {
  for (const c of Object.values(JG.clubes)) {
    for (const o of c.obras.slice()) {
      o.diasRestantes--;
      if (o.diasRestantes <= 0) {
        if (o.tipo === "estadio") {
          c.estadio.nivel = o.nivelFinal;
          c.estadio.aforo += 5000;
        } else {
          c.instalaciones[o.tipo].nivel = o.nivelFinal;
        }
        c.obras = c.obras.filter(x => x !== o);
        if (c.esUsuario) {
          JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Obra terminada", texto: INSTALACIONES_DEF[o.tipo].nombre + " ha alcanzado el nivel " + o.nivelFinal + "." });
        }
      }
    }
  }
}

// ============================================================
// MERCADO (paginación, filtros, orden, sin propios ni canteranos)
// ============================================================
function jugadoresLibres() {
  return Object.values(JG.jugadores).filter(j => j.clubId == null && j.edad >= 16 && j.edad <= 38);
}
function valorReal(j) {
  let v = j.valor;
  if (j.contrato <= DIAS_ANIO * 0.5) v *= 0.55;
  else if (j.contrato <= DIAS_ANIO * 1.5) v *= 0.8;
  if (j.edad >= 32) v *= 0.6;
  else if (j.edad <= 21) v *= 1.15;
  return +v.toFixed(2);
}
function presupuestoDisponible(club) { return Math.max(0, Math.min(club.presupuestoFichajes, club.dinero)); }
