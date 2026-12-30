  const fiab = fiabilidadPeriodista(periodista);
  const credibilidad = Math.round(clamp((interesada ? 55 : 80) * fiab + rnd(-10, 10), 20, 95));

  const rumor = {
    id: "fil" + JG.dia + "_" + Math.floor(Math.random() * 1e6),
    tipo: "filtracion",
    jugadorId, clubId: j.clubId,
    texto: (interesada
      ? "El " + compradorNombre + " habría ofrecido una cantidad millonaria por " + j.nombre
      : "El " + compradorNombre + " negocia con el " + (JG.clubes[j.clubId] ? JG.clubes[j.clubId].nombre : "club") + " por " + j.nombre) +
      " (" + fase + ")",
    periodistaId: periodista.id,
    fuente: origen === "club vendedor" ? "club" : origen === "periodista" ? "periodista" : "representante",
    credibilidad,
    esFalso: interesada,
    interesada,
    estado: "negociacion",
    urgencia: Math.round(rnd(4, 10)),
    impacto: Math.round(clamp((j.mediaBase - 65) * 3 + 25, 10, 100)),
    dia: JG.dia,
    temporada: JG.temporada,
    respuestas: [],
    evolucion: [{ dia: JG.dia, hito: "filtración (" + origen + ")" }],
  };
  rumores.push(rumor);

  // CONSECUENCIAS REALES de la filtración (mecánicas del motor, no textos):
  // 1) el club vendedor endurece: precio +15/20% — se RECALCULA desde los
  //    rumores vivos (purgarEfectosRumor) para no acumular por duplicado
  purgarEfectosRumor(rumor);
  // 2) la afición y el mercado ya registran la puja
  // 3) otros clubes pueden entrar en la puja: el motor de IA lo consulta
  if (!JG.prensa._pujasAbiertas) JG.prensa._pujasAbiertas = {};
  JG.prensa._pujasAbiertas[jugadorId] = { jugadorId, desde: JG.dia };
  JG.prensa._pujaAbierta = JG.prensa._pujasAbiertas[jugadorId];
  // 4) la afición genera expectativas
  JG.prensa.deporte.expectativa = clamp(JG.prensa.deporte.expectativa + (credibilidad > 60 ? 6 : 3), 0, 100);

  JG.noticias.unshift(noticia("rumor", "FILTRACIÓN | El " + compradorNombre + " se mueve por " + j.nombre,
    rumor.texto + ". La información, atribuida a fuentes " + (origen === "club vendedor" ? "del club propietario" : origen === "representante" ? "del entorno del futbolista" : "cercanas a la operación") +
    ", la publica " + periodista.nombre + " (" + medioDe(periodista) + ")." +
    (fase === "oferta" ? "" : " La operación estaría en fase avanzada."),
    { tono: "neutral", rumorId: rumor.id, periodista: periodista.id }));
  JG.noticias = JG.noticias.slice(0, 120);
  return rumor;
}

// al terminar una negociación (fichaje o abandono), cerrar su filtración
function cerrarFiltracion(jugadorId, resultado) {
  const rumores = rumoresInit();
  for (const r of rumores) {
    if (r.jugadorId === jugadorId && r.tipo === "filtracion" && !["confirmado", "desmentido", "caducado", "cerrado"].includes(r.estado)) {
      if (resultado === "fichaje") {
        r.estado = "confirmado";
        r.evolucion.push({ dia: JG.dia, hito: "fichaje completado" });
        purgarEfectosRumor(r);
      } else if (resultado === "rotas") {
        r.estado = "desmentido";
        r.evolucion.push({ dia: JG.dia, hito: "negociación rota" });
        // si era interesada (falsa), el periodista pierde credibilidad
        const p = PERIODISTAS.find(x => x.id === r.periodistaId);
        if (p && r.interesada) JG.prensa.periodistas[p.id].con = clamp(JG.prensa.periodistas[p.id].con - 5, 0, 100);
      } else {
        r.estado = "cerrado";
      }
    }
  }
  if (JG.prensa._pujasAbiertas && JG.prensa._pujasAbiertas[jugadorId]) {
    delete JG.prensa._pujasAbiertas[jugadorId];
  }
  if (JG.prensa._pujaAbierta && JG.prensa._pujaAbierta.jugadorId === jugadorId) {
    JG.prensa._pujaAbierta = null;
  }
}

// ---------- fin de temporada: podar rumores (no acumular infinito) ----------
function rumoresFinTemporada() {
  if (!JG.prensa || !JG.prensa.rumores) return;
  // conservar solo los 8 más recientes como historial
  JG.prensa.rumores = JG.prensa.rumores.slice(-8).map(r => {
    if (!["confirmado", "desmentido", "reconciliado"].includes(r.estado)) {
      r.estado = "caducado";
      purgarEfectosRumor(r);   // v2.8 auditoría: sin efectos huérfanos
    }
    return r;
  });
  // seguridad extra: recalcular cualquier efecto residual sin rumor vivo
  for (const j of Object.values(JG.jugadores)) {
    if (j._precioEndurecido != null || j._extraSalario != null) {
      const vivo = JG.prensa.rumores.find(r => r.jugadorId === j.id &&
        !["confirmado", "desmentido", "caducado", "cerrado", "reconciliado"].includes(r.estado));
      if (!vivo) { j._precioEndurecido = null; j._extraSalario = null; }
    }
  }
}

// ---------- consultas para la UI ----------
function rumoresVivos() {
  return rumoresInit().filter(r => !["confirmado", "desmentido", "caducado", "cerrado", "reconciliado"].includes(r.estado));
}
function estadoRumorTxt(e) {
  return ({ rumor: "Rumor", negociacion: "Negociación", acuerdo: "Acuerdo próximo",
    confirmado: "Confirmado", desmentido: "Desmentido", caducado: "Caducado",
    cerrado: "Cerrado", reconciliado: "Reconciliado" })[e] || e;
}
function fuenteTxt(f) {
  return ({ periodista: "Periodista", representante: "Representante", club: "Club", desconocida: "Fuente desconocida" })[f] || f;
}
