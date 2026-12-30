  return { ok: true, msg };
}
// comprobar promesas incumplidas (fin de mes)

// ============================================================
// v2.4 — ENTRENADORES DEL MUNDO (IA)
// Cada club tiene un entrenador con calidad, desarrollo de jóvenes,
// gestión de vestuario, preparación física y reputación. Los clubes
// de la IA pueden destituir y contratar.
// ============================================================
const NOMBRES_ENTRENADORES = ["Mikel Aguirre","Borja Vidal","Sergio Alarcón","Rafael Cuesta","Toni Ferrer",
  "Iban Otxoa","Julián Sáez","Alberto Roldán","Chapi Ferrer","Diego Cifuentes",
  "Manu Barbosa","Aitor Lasa","Kike Mendoza","Óscar Bruzón","Dani Vázquez"];
function nuevoEntrenador(nivel) {
  return {
    nombre: pick(NOMBRES_ENTRENADORES),
    calidadTactica: clamp(Math.round(rnd(45, 60) + nivel * 4 + rnd(-6, 6)), 30, 95),
    desarrolloJovenes: clamp(Math.round(rnd(45, 62) + rnd(-12, 14)), 25, 95),
    gestionVestuario: clamp(Math.round(rnd(45, 62) + rnd(-12, 14)), 25, 95),
    preparacionFisica: clamp(Math.round(rnd(45, 62) + rnd(-12, 14)), 25, 95),
    reputacion: clamp(Math.round(rnd(35, 55) + nivel * 4 + rnd(-8, 8)), 20, 95),
    diasEnClub: 0,
  };
}
function asignarEntrenadoresMundo() {
  for (const c of Object.values(JG.clubes)) {
    if (!c.entrenador) c.entrenador = nuevoEntrenador(c.nivel);
  }
}
// efecto del entrenador en su club (aplicado diariamente)
function efectoEntrenador(club) {
  const e = club.entrenador;
  if (!e) return;
  e.diasEnClub++;
  // desarrollo de jóvenes
  if (e.desarrolloJovenes > 60) {
    for (const id of club.plantilla) {
      const j = JG.jugadores[id];
      if (j && j.edad <= 21 && Math.random() < (e.desarrolloJovenes - 60) / 2200) {
        const attrs = Object.keys(PESOS_MEDIA[j.pos]).filter(a => j.attrs[a] != null);
        const attr = pick(attrs);
        if (j.attrs[attr] < 96) { j.attrs[attr] = clamp(Math.round(j.attrs[attr]) + 1, 30, 96); recalcularMediaBase(j); }
      }
    }
  }
  // gestión de vestuario: recupera algo de moral a los bajos
  if (e.gestionVestuario > 65) {
    for (const id of club.plantilla) {
      const j = JG.jugadores[id];
      if (j && moralPct(j) < 40 && Math.random() < 0.05) {
        j.moralPct = clamp(moralPct(j) + 2, 0, 100);
        j.moral = j.moralPct / 10;
      }
    }
  }
}
// destituciones IA: racha mala + confianza de directiva baja
function destitucionesIA() {
  for (const c of Object.values(JG.clubes)) {
    if (c.esUsuario) continue;
    if (!c.entrenador) continue;
    if (JG.dia % 30 !== 0) continue;    // revisión mensual
    // forma reciente (últimos 6 partidos propios)
    const mios = JG.resultados.filter(r => r.dia > JG.dia - 45 && (r.casa === c.id || r.fuera === c.id)).slice(-6);
    if (mios.length < 6) continue;
    let puntos = 0;
    for (const r of mios) {
      const esCasa = r.casa === c.id;
      const gf = esCasa ? r.gC : r.gF, gc = esCasa ? r.gF : r.gC;
      puntos += gf > gc ? 3 : gf === gc ? 1 : 0;
    }
    if (puntos <= 3 && Math.random() < 0.30) {
      const viejo = c.entrenador.nombre;
      c.entrenador = nuevoEntrenador(c.nivel);
      c.entrenador.diasEnClub = 0;
      if (c.nivel <= 2 || Math.random() < 0.3) {
        const _txt = c.nombre + " destituye a " + viejo + ". " + c.entrenador.nombre + " toma el banquillo.";
        JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, tipo: "liga", titulo: "Relevo en el banquillo del " + c.nombre, texto: _txt, txt: _txt });
      }
    }
  }
}
