// ============================================================
// v2.8 — MERCADO PERIODÍSTICO: RUMORES Y FILTRACIONES
// Cada rumor nace de un ESTADO REAL del simulador (descontento,
// contrato corto, sin minutos, crisis económica, oferta rechazada...)
// y tiene 5 atributos: credibilidad, fuente, estado, urgencia e
// impacto. Puede EVOLUCIONAR (descontento → filtración → interés →
// oferta → fichaje/reconciliación) pero NUNCA ejecuta un traspaso
// por sí mismo: eso lo hacen las mecánicas reales del mercado.
// Los 7 periodistas participan según su fiabilidad.
// ============================================================

// ---------- inicialización (persistente en JG.prensa.rumores) ----------
// v15: cabecera de documentación
// Mercado periodístico v2.8: rumores generados desde estados reales del simulador (descontento, contrato corto, sin minutos, crisis económica, oferta rechazada, canterano), con evolución rumor→negociación→acuerdo y filtraciones con consecuencias económicas.
// Contenido clave:
//   - rumoresInit: garantiza JG.prensa.rumores y devuelve el array.
//   - fiabilidadPeriodista: fiabilidad 0.15-0.98 derivada de profesionalidad y confianza.
//   - generarRumoresDia: genera (≤12 vivos, ~30% de días) un rumor desde 6 estados reales.
//   - evolucionarRumores: evolución diaria: caducidad, apagado si el motivo desaparece, cadena de estados.
//   - purgarEfectosRumor: recalcula idempotentemente _precioEndurecido/_extraSalario desde los vivos.
//   - rumorFichajeReal: hook del motor: cierra como confirmado el rumor de un fichaje real.
//   - responderRumor: respuesta del entrenador (confirmar/desmentir/evitar/interés/criticar).
//   - filtrarNegociacion: filtra una puja real: endurece precio, abre puja y sube expectativa.
//   - cerrarFiltracion: cierra la filtración al terminar la negociación y limpia pujas.
//   - rumoresFinTemporada: poda el histórico a 8 y purga efectos huérfanos.
//   - rumoresVivos: rumores no cerrados para la UI.
function rumoresInit() {
  prensaInit();
  if (!JG.prensa.rumores) JG.prensa.rumores = [];
  return JG.prensa.rumores;
}

// fiabilidad de cada periodista para DETECTAR/verificar información
// (derivada de profesionalidad; el sensacionalista publica sin contrastar)
function fiabilidadPeriodista(p) {
  const per = JG.prensa.periodistas[p.id];
  const base = p.profesionalidad / 100;             // 0.30-0.95
  return clamp(base * (per.con / 100) + 0.1, 0.15, 0.98);
}

// ---------- GENERACIÓN: rumores desde estados reales ----------
// llamada desde avanzarDia() con probabilidad limitada
function generarRumoresDia() {
  const rumores = rumoresInit();
  // no acumular: máx 12 rumores VIVOS a la vez
  const vivos = rumores.filter(r => r.estado !== "caducado" && r.estado !== "desmentido" && r.estado !== "cerrado");
  if (vivos.length >= 12) return;
  if (Math.random() > 0.30) return;   // ~2 días sí / 5 días no

  const candidatos = [];

  // --- 1. jugador DESCONTENTO (moral baja) → rumor de salida ---
  for (const j of Object.values(JG.jugadores)) {
    if (!j.clubId || j.cedidoA != null) continue;
    const c = JG.clubes[j.clubId];
    if (!c || c.soloGestion) continue;
    if ((j.moralPct != null ? j.moralPct : j.moral * 10) <= 30 && j.mediaBase >= 72) {
      candidatos.push({
        tipo: "descontento", jugadorId: j.id, clubId: c.id,
        peso: 3 + (j.mediaBase - 72) / 6,
        texto: j.nombre + " no atraviesa su mejor momento en el " + c.nombre +
               " y su bajo estado anímico ha encendido las alarmas. Su entorno comienza a barajar una salida",
      });
    }
  }

  // --- 2. CONTRATO a menos de 6 meses → clubes siguen sus pasos ---
  for (const j of Object.values(JG.jugadores)) {
    if (!j.clubId || j.cedidoA != null || j.clubId === JG.clubUsuario) continue;
    if (j.contrato != null && j.contrato < 180 && j.mediaBase >= 70) {
      const c = JG.clubes[j.clubId];
      candidatos.push({
        tipo: "contrato", jugadorId: j.id, clubId: j.clubId,
        peso: 2 + (j.mediaBase - 70) / 8,
        texto: "El contrato de " + j.nombre + " con el " + c.nombre + " termina en menos de seis meses" +
               " y varios clubes siguen sus pasos para ficharlo libre",
      });
    }
  }

  // --- 3. jugador SIN MINUTOS → busca oportunidades ---
  for (const id of JG.clubes[JG.clubUsuario] ? JG.clubes[JG.clubUsuario].plantilla.slice(0, 30) : []) {
    const j = JG.jugadores[id];
    if (!j || j.cedidoA != null) continue;
    const pjLiga = j.pj;
    if (pjLiga >= 5 && j.minutos / pjLiga < 25 && j.mediaBase >= 70) {
      candidatos.push({
        tipo: "sinminutos", jugadorId: j.id, clubId: JG.clubUsuario,
        peso: 2.5,
        texto: j.nombre + " apenas está contando con minutos esta temporada y buscaría una salida para tener continuidad",
      });
    }
  }

  // --- 4. club con problemas económicos → vendería estrellas ---
  for (const c of Object.values(JG.clubes)) {
    if (c.soloGestion || c.id === JG.clubUsuario || c.comp !== "L1") continue;
    if (c.dinero < -3) {
      const estrella = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && !j.cedidoA).sort((a, b) => b.mediaBase - a.mediaBase)[0];
      if (estrella && estrella.mediaBase >= 76) {
        candidatos.push({
          tipo: "economia", jugadorId: estrella.id, clubId: c.id,
          peso: 2,
          texto: "La delicada situación económica del " + c.nombre + " obligaría a vender a sus piezas más valiosas y " +
                 estrella.nombre + " es el activo más cotizado",
        });
      }
    }
  }

  // --- 5. OFERTA RECHAZADA recientemente → el comprador insiste ---
  const ofertasRecientes = (JG.ofertasLog || []).filter(o => o.dia >= JG.dia - 10 && o.rechazada && o.por === JG.clubUsuario);
  for (const o of ofertasRecientes) {
    const j = JG.jugadores[o.jugadorId];
    if (!j) continue;
    candidatos.push({
      tipo: "insistencia", jugadorId: j.id, clubId: o.compradorId,
      peso: 2,
      texto: "Tras ver rechazada su oferta por " + j.nombre + ", el " + (JG.clubes[o.compradorId] ? JG.clubes[o.compradorId].nombre : "club interesado") +
             " prepara una nueva propuesta mejorada",
    });
  }

  // --- 6. CANTERANO destacado → ojeadores siguen su evolución ---
  const cU = JG.clubes[JG.clubUsuario];
  if (cU) {
    const canterano = cU.plantilla.map(id => JG.jugadores[id])
      .filter(j => j && j.canterano && j.pj >= 3 && j.notaMedia >= 6.8 && j.edad <= 21)[0];
    if (canterano) {
      candidatos.push({
        tipo: "canterano", jugadorId: canterano.id, clubId: JG.clubUsuario,
        peso: 1.5,
        texto: "Los ojeadores de varios clubes de Primera siguen de cerca la evolución de " + canterano.nombre +
               ", la perla de la cantera que está cuajando actuaciones destacadas",
      });
    }
  }

  if (!candidatos.length) return;

  // elegir ponderado por peso
  const total = candidatos.reduce((s, c) => s + c.peso, 0);
  let r = Math.random() * total, elegido = candidatos[0];
  for (const c of candidatos) { r -= c.peso; if (r <= 0) { elegido = c; break; } }

  // no duplicar: mismo jugador+tipo vivo
  if (vivos.some(v => v.jugadorId === elegido.jugadorId && v.tipo === elegido.tipo)) return;

  // elegir PERIODISTA que lo publica (si es del club del usuario, mejor)
  const esSobreMiClub = elegido.clubId === JG.clubUsuario;
  let periodista;
  if (esSobreMiClub && Math.random() < 0.6) {
    // los que cubren tu club: mayor prob. del sensacionalista/hostil
    const pool = PERIODISTAS.filter(p => p.agresividad >= 70 || Math.random() < 0.3);
    periodista = pick(pool.length ? pool : PERIODISTAS);
  } else {
    periodista = pick(PERIODISTAS);
  }
  const fiab = fiabilidadPeriodista(periodista);

  // FUENTE del rumor (4 tipos) — condiciona credibilidad inicial
  const fuentes = [
    { tipo: "periodista", peso: 3, cred: fiab * 100 },
    { tipo: "representante", peso: 2, cred: 45 + rnd(0, 25) },     // le interesa mover a su jugador
    { tipo: "club", peso: 1, cred: 60 + rnd(0, 25) },              // presionar en negociaciones
    { tipo: "desconocida", peso: 1.5, cred: 20 + rnd(0, 25) },
  ];
  let rr = Math.random() * fuentes.reduce((s, f) => s + f.peso, 0), fuente = fuentes[0];
  for (const f of fuentes) { rr -= f.peso; if (rr <= 0) { fuente = f; break; } }

  // CREDIBILIDAD 0-100: fuente + fiabilidad del periodista
  let credibilidad = Math.round(clamp(fuente.cred * 0.75 + fiab * 25 + rnd(-8, 8), 5, 97));
  // ¿rumor FALSO? los de credibilidad baja pueden ser directamente falsos
  const esFalso = credibilidad < 38 && Math.random() < 0.55;

  // IMPACTO: repercusión sobre jugador/club/afición
  const j = JG.jugadores[elegido.jugadorId];
  const impacto = Math.round(clamp((j ? (j.mediaBase - 65) * 3 : 20) + (esSobreMiClub ? 15 : 0) + (elegido.tipo === "canterano" ? 10 : 0), 5, 100));

  const rumor = {
    id: "rum" + JG.dia + "_" + Math.floor(Math.random() * 1e6),
    tipo: elegido.tipo,
    jugadorId: elegido.jugadorId,
    clubId: elegido.clubId,
    texto: elegido.texto,
    periodistaId: periodista.id,
    fuente: fuente.tipo,
    credibilidad,
    esFalso,           // oculto para el jugador: solo se revela al desmentirse
    estado: "rumor",   // rumor → negociacion → acuerdo → confirmado | desmentido | reconciliado
    urgencia: Math.round(rnd(6, 21)),   // días de vida útil
    impacto,
    dia: JG.dia,
    temporada: JG.temporada,
    respuestas: [],    // historial de tus respuestas públicas
    evolucion: [],     // hitos de la cadena descontento→...→fichaje
  };
  rumores.push(rumor);
  if (rumores.length > 40) rumores.splice(0, rumores.length - 40);   // poda histórica

  // NOTICIA en el feed
  const jn = j ? j.nombre : "un jugador";
  const medioNombre = medioDe(periodista);
  JG.noticias.unshift(noticia("rumor", "RUMOR | " + (credibilidad >= 60 ? "Según fuentes " + (fuente.tipo === "periodista" ? "cercanas al club" : fuente.tipo === "representante" ? "del entorno del jugador" : "del propio club") : "Fuentes " + fuente.tipo) + ": " + jn + ", objeto de deseo",
    elegido.texto + ". Lo publica " + periodista.nombre + " (" + medioNombre + ").",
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
