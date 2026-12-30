    { tono: "neutral", rumorId: rumor.id, periodista: periodista.id }));
  JG.noticias = JG.noticias.slice(0, 120);
  return rumor;
}

// ---------- EVOLUCIÓN diaria de rumores vivos ----------
function evolucionarRumores() {
  const rumores = rumoresInit();
  for (const r of rumores) {
    if (["desmentido", "confirmado", "caducado", "cerrado", "reconciliado"].includes(r.estado)) continue;
    const edad = JG.dia - r.dia;

    // URGENCIA: caducar rumores viejos
    if (edad > r.urgencia) {
      r.estado = "caducado";
      purgarEfectosRumor(r);
      continue;
    }

    // el estado REAL sigue existiendo: si desaparece, el rumor se apaga
    const j = JG.jugadores[r.jugadorId];
    const c = JG.clubes[r.clubId];
    if (!j || !c) { r.estado = "caducado"; purgarEfectosRumor(r); continue; }
    let estadoReal = true;
    if (r.tipo === "descontento" && (j.moralPct != null ? j.moralPct : j.moral * 10) > 45) estadoReal = false;
    if (r.tipo === "sinminutos" && !(j.pj >= 5 && j.minutos / j.pj < 25)) estadoReal = false;
    if (r.tipo === "contrato" && j.contrato > 200) estadoReal = false;
    if (r.tipo === "economia" && c.dinero > 2) estadoReal = false;
    if (r.tipo === "canterano" && j.clubId !== JG.clubUsuario) estadoReal = false;
    if (r.tipo === "insistencia" && j.clubId !== JG.clubUsuario) estadoReal = false;
    if (!estadoReal) {
      // si el motivo real desapareció: puede reconciliarse (¡buena noticia!)
      if ((r.tipo === "descontento" || r.tipo === "sinminutos") && Math.random() < 0.5) {
        r.estado = "reconciliado";
        r.evolucion.push({ dia: JG.dia, hito: "reconciliación" });
        if (r.clubId === JG.clubUsuario) {
          JG.noticias.unshift(noticia("rumor", "Se apaga el rumor: " + j.nombre + " sonríe de nuevo",
            "La recuperación del estado anímico de " + j.nombre + " ha desactivado las especulaciones sobre su salida. " +
            "El jugador vuelve a entrenar con la mejor disposición.",
            { tono: "positivo", rumorId: r.id }));
        }
      } else {
        r.estado = "cerrado";
      }
      purgarEfectosRumor(r);
      continue;
    }

    // el rumor FALSO puede desmentirse solo (los hechos no lo respaldan)
    if (r.esFalso && edad >= 3 && Math.random() < 0.18 * (1 + edad / 10)) {
      r.estado = "desmentido";
      const p = PERIODISTAS.find(x => x.id === r.periodistaId);
      JG.noticias.unshift(noticia("rumor", "DESMENTIDO | " + j.nombre + " no sale del " + c.nombre,
        "El rumor publicado por " + (p ? p.nombre : "la prensa") + " ha quedado desmentido: " +
        "no hay ninguna negociación en curso. " + (p && p.profesionalidad < 50 ? "El medio recula sin dar explicaciones." : "Las fuentes iniciales no eran fiables."),
        { tono: "neutral", rumorId: r.id, periodista: r.periodistaId }));
      JG.noticias = JG.noticias.slice(0, 120);
      // el periodista poco fiable pierde credibilidad ante sus colegas
      if (p) JG.prensa.periodistas[p.id].con = clamp(JG.prensa.periodistas[p.id].con - 4, 0, 100);
      purgarEfectosRumor(r);
      continue;
    }

    // cadena de EVOLUCIÓN real (solo rumores VERDADEROS con credibilidad)
    if (!r.esFalso && r.credibilidad >= 45 && edad >= 2) {
      if (r.estado === "rumor" && Math.random() < 0.10) {
        r.estado = "negociacion";
        r.evolucion.push({ dia: JG.dia, hito: "interés formal" });
        // CONSECUENCIA REAL: el club vendedor endurece — recalculado desde
        // los rumores vivos (idempotente: no se apila en cada evaluación)
        if (r.tipo === "descontento" || r.tipo === "contrato") {
          purgarEfectosRumor(r);
        }
      } else if (r.estado === "negociacion" && Math.random() < 0.06) {
        r.estado = "acuerdo";
        r.evolucion.push({ dia: JG.dia, hito: "acuerdo próximo" });
      }
      // de "acuerdo" a "confirmado" NO llega el rumor: lo confirma un
      // FICHAJE REAL del motor (hookFichaje) — regla de oro de la v2.8
    }
  }
}

// v2.8 auditoría: al cerrarse un rumor (confirmado/desmentido/caducado/
// cerrado/reconciliado) se purgan sus consecuencias económicas para que no
// sigan aplicando sobre negociaciones futuras (precio/salario del jugador).
// Los multiplicadores se recalculan desde los rumores VIVOS del jugador.
function purgarEfectosRumor(rumor) {
  const j = JG.jugadores[rumor.jugadorId];
  if (!j) return;
  const vivos = rumoresVivos().filter(x => x.jugadorId === rumor.jugadorId);
  // recalcular desde cero con los rumores que SIGUEN vivos
  let precio = 1, extra = 0;
  for (const v of vivos) {
    if (v.estado === "negociacion" || v.estado === "acuerdo") {
      if (v.tipo === "descontento" || v.tipo === "contrato") precio *= 1.12;
    }
    if (v.tipo === "filtracion") {
      if (v.interesada && v.esFalso) { precio *= 1.05; extra += 0.05; }
      else { precio *= 1.15; extra += 0.15; }
    }
  }
  j._precioEndurecido = precio > 1 ? precio : null;
  j._extraSalario = extra > 0 ? extra : null;
}

// hook: cuando el motor ejecuta un fichaje real, cierra el rumor asociado
function rumorFichajeReal(jugadorId) {
  const rumores = rumoresInit();
  for (const r of rumores) {
    if (r.jugadorId === jugadorId && !["confirmado", "desmentido", "caducado", "cerrado", "reconciliado"].includes(r.estado)) {
      r.estado = "confirmado";
      r.evolucion.push({ dia: JG.dia, hito: "fichaje real" });
      purgarEfectosRumor(r);
    }
  }
}

// ---------- RESPUESTA del entrenador a un rumor (5 opciones) ----------
// efectos en credibilidad del rumor + memoria del periodista + moral del jugador
function responderRumor(rumorId, opcion) {
  const rumores = rumoresInit();
  const r = rumores.find(x => x.id === rumorId);
  if (!r || ["confirmado", "desmentido", "caducado", "cerrado", "reconciliado"].includes(r.estado)) {
    return { ok: false, msg: "El rumor ya no está activo." };
  }
  const j = JG.jugadores[r.jugadorId];
  const p = PERIODISTAS.find(x => x.id === r.periodistaId);
  const c = JG.clubes[JG.clubUsuario];

  const OPCIONES = {
    confirmar: {
      txt: "«Es cierto: hay contacto y queremos cerrarlo.»",
      cred: +12, exposicion: 8,
      efectoPrensa: "confiado",
    },
    desmentir: {
      txt: "«Es rotundamente falso. Aquí no hay nada.»",
      cred: r.esFalso ? -25 : -8,      // desmentir un rumor VERDADERO sale caro
      exposicion: 5,
      efectoPrensa: "cortante",
    },
    evitar: {
      txt: "«No hablo de jugadores de otros clubes / de temas internos.»",
      cred: -2, exposicion: 0,
      efectoPrensa: "evasivo",
    },
    interes: {
      txt: "«Me gusta el jugador, como a muchos entrenadores. Ya veremos.»",
      cred: +6, exposicion: 6,
      efectoPrensa: "sereno",
    },
    criticar: {
      txt: "«Alguien está filtrando para fastidiar. Que el club dé la cara.»",
      cred: -3, exposicion: 4,
      efectoPrensa: "contraataque",
    },
  };
  const op = OPCIONES[opcion];
  if (!op) return { ok: false };

  // 1) credibilidad del rumor
  r.credibilidad = clamp(r.credibilidad + op.cred, 2, 98);
  r.respuestas.push({ dia: JG.dia, opcion, txt: op.txt });
  // 2) memoria del periodista (efectos por personalidad v2.7)
  if (p) {
    periEfecto(p.id, op.efectoPrensa);
    periRegistrar(p.id, "respuesta rumor", "Sobre " + (j ? j.nombre : "un jugador") + " respondiste: " + op.txt, r.jugadorId);
  }
  // 3) exposicion: la afición genera expectativas (sube) o las calma
  const d = JG.prensa.deporte;
  d.expectativa = clamp(d.expectativa + (op.cred > 0 ? Math.round(op.exposicion / 2) : -1), 0, 100);
  // 4) el JUGADOR reacciona si el rumor es sobre tu plantilla
  if (j && j.clubId === JG.clubUsuario) {
    if (opcion === "confirmar" || opcion === "interes") {
      j.moral = clamp((j.moral || 5) - 0.6, 0, 10);   // se siente observado
    } else if (opcion === "desmentir" && !r.esFalso) {
      j.moral = clamp((j.moral || 5) - 0.8, 0, 10);   // desmentir la verdad le irrita
    } else if (opcion === "desmentir" && r.esFalso) {
      j.moral = clamp((j.moral || 5) + 0.5, 0, 10);   // calma al verse apoyado
    }
  }
  // 5) si desmentiste un rumor VERDADERO y luego se confirma → rencor extra
  if (opcion === "desmentir" && !r.esFalso) {
    r._desmentidoMentira = true;
  }
  // 6) noticia de tu respuesta
  const tono = op.cred >= 6 ? "neutral" : op.cred <= -8 ? "negativo" : "neutral";
  JG.noticias.unshift(noticia("rueda", "El entrenador del " + (c ? c.nombre : "club") + ", sobre " + (j ? j.nombre : "el rumor") + ": " + op.txt.slice(1, -1),
    "Preguntado por la información publicada por " + (p ? p.nombre : "la prensa") + ", el técnico respondió: " + op.txt,
    { tono, rumorId: r.id, periodista: r.periodistaId }));
  JG.noticias = JG.noticias.slice(0, 120);
  return { ok: true, opcion };
}

// ---------- FILTRACIÓN de una NEGOCIACIÓN REAL del usuario ----------
// llamada por el motor de negociación cuando hay una puja activa:
// puede filtrarse (por el club vendedor, el representante o un periodista)
// con consecuencias reales sobre la negociación.
function filtrarNegociacion(jugadorId, compradorNombre, fase) {
  const rumores = rumoresInit();
  const j = JG.jugadores[jugadorId];
  if (!j) return null;
  const yaFiltrada = rumores.some(r => r.jugadorId === jugadorId && r.tipo === "filtracion" && !["confirmado", "desmentido", "caducado", "cerrado"].includes(r.estado));
  if (yaFiltrada) return null;

  // probabilidad de filtración según fase (más avanzada = más probable)
  const prob = fase === "oferta" ? 0.30 : fase === "contraoferta" ? 0.40 : 0.55;
  if (Math.random() > prob) return null;

  // ¿filtración INTERESADA (falsa)? el club vendedor la suelta para subastar
  const interesada = Math.random() < 0.25;

  // quién filtra
  const origenes = interesada
    ? [{ quien: "club vendedor", peso: 3 }, { quien: "representante", peso: 2 }]
    : [{ quien: "periodista", peso: 3 }, { quien: "representante", peso: 2 }, { quien: "club", peso: 1 }];
  let rr = Math.random() * origenes.reduce((s, o) => s + o.peso, 0), origen = origenes[0].quien;
  for (const o of origenes) { rr -= o.peso; if (rr <= 0) { origen = o.quien; break; } }

  const periodista = pick(PERIODISTAS);
