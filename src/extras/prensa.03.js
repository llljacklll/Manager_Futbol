  else if (estrellaEquipo) { jugadorPregunta = estrellaEquipo; textoPreg = "está en el punto de mira de los grandes. ¿Qué vais a hacer para retenerlo?»"; tipoJug = "estrella"; }
  if (jugadorPregunta && pool.length) {
    const p = pool.shift();
    const defensaPrev = PERIODISTAS.some(pp => JG.prensa.periodistas[pp.id].declaraciones.some(dd => dd.ref === jugadorPregunta.id && dd.tipo === "defensa" && !dd.usada));
    preguntas.push({
      periodista: p,
      pregunta: p.nombre + " (" + medioDe(p) + "): «" + (defensaPrev ? "Hace poco dijiste que confiabas plenamente en él, y " : "") + jugadorPregunta.nombre + " " + textoPreg,
      tema: "jugador",
      jugador: jugadorPregunta.id,
      tipoJug,
      respuestas: [
        { txt: "«Confío plenamente en él. Es pieza fundamental y tendrá minutos.»", efecto: "apoyo", dMoral: +0.8, dJug: +1.0, dExp: +2, declara: "defensa" },
        { txt: "«Cada uno tiene que ganarse el sitio. Aquí nadie tiene nada regalado.»", efecto: "presión", dMoral: 0, dJug: -0.4, dExp: 0, declara: "exigencia" },
        { txt: "«Prefiero no hablar de jugadores individuales.»", efecto: "evasivo", dMoral: 0, dJug: -0.1, dExp: -1 },
      ],
    });
  }
  // --- mercado ---
  if (enVentanaFichajes() && pool.length) {
    const p = pool.shift();
    const promesaMercado = PERIODISTAS.some(pp => JG.prensa.periodistas[pp.id].memoria.some(mm => mm.tipo === "promesa mercado" && JG.temporada === mm.temporada));
    preguntas.push({
      periodista: p,
      pregunta: p.nombre + " (" + medioDe(p) + "): «" + (promesaMercado ? "Prometiste refuerzos y aún no han llegado. " : "") + "El mercado está abierto. ¿Ficharéis a alguien antes de que cierre?»",
      tema: "mercado",
      respuestas: [
        { txt: "«Trabajamos en ello: traeremos refuerzos que ilusionen.»", efecto: "promesa mercado", dExp: +6 },
        { txt: "«Estamos contentos con la plantilla que tenemos.»", efecto: "prudencia", dExp: -2 },
        { txt: "«El mercado es un circo; yo me centro en el campo.»", efecto: "distante", dExp: 0 },
      ],
    });
  }
  // --- provocación (rival o agresivo) si hay tensión ---
  const tPrensa = tensionConPrensa();
  if ((d.tension >= 40 || tPrensa >= 45) && pool.length) {
    const p = pool.find(x => x.medioRival) || pool.find(x => x.agresividad >= 85);
    if (p) {
      quitar(p);
      preguntas.push({
        periodista: p,
        pregunta: p.nombre + " (" + medioDe(p) + "): «" + (seguida(p.id).ren >= 50 ? "Desde que llegaste solo nos has dado malas contestaciones. " : "") + "¿No crees que este proyecto se está quedando pequeño para la categoría?»",
        tema: "provocación",
        respuestas: [
          { txt: "«Con todo el respeto: no tengo nada que contestar a esa pregunta.»", efecto: "cortante", dMoral: +0.2, dExp: +3 },
          { txt: "«El que se está quedando pequeño es tu medio para cubrirnos.»", efecto: "contraataque", dMoral: +0.5, dExp: +5 },
          { txt: "«Puede que tengas razón, hay que mejorar mucho.»", efecto: "concesión", dMoral: -0.3, dExp: -5 },
        ],
      });
    }
  }
  // --- si aún no hay preguntas: el profesional pregunta por el próximo partido ---
  if (!preguntas.length) {
    const p = pool.find(x => x.personalidad === "profesional") || pool[0];
    if (p) {
      preguntas.push({
        periodista: p,
        pregunta: p.nombre + " (" + medioDe(p) + "): «¿Qué versión del equipo esperamos en el próximo partido?»",
        tema: "táctica",
        respuestas: [
          { txt: "«Un equipo intenso, con presión alta y valentía con el balón.»", efecto: "sereno", dMoral: +0.2, dExp: +1 },
          { txt: "«Prefiero que lo veáis en el campo, no lo voy a contar aquí.»", efecto: "distante", dMoral: 0, dExp: 0 },
        ],
      });
    }
  }
  return { preguntas: preguntas.slice(0, 4) };
}

// ---------- responder (v2.7: efectos por personalidad + memoria) ----------
function responderRueda(pregunta, idxRespuesta) {
  const d = prensaInit();
  const c = JG.clubes[JG.clubUsuario];
  const resp = pregunta.respuestas[idxRespuesta];
  if (!resp) return { ok: false };
  const p = pregunta.periodista;
  const per = JG.prensa.periodistas[p.id];

  // 1) atributos del periodista según su personalidad
  periEfecto(p.id, resp.efecto);
  // 2) memoria
  periRegistrar(p.id, resp.efecto === "evasivo" ? "evasivo" : (resp.declara || resp.efecto),
    resp.efecto + (pregunta.jugador ? " (por " + JG.jugadores[pregunta.jugador].nombre + ")" : ""), pregunta.jugador);
  // 3) vestuario y afición
  d.expectativa = clamp(d.expectativa + (resp.dExp || 0), 0, 100);
  if (resp.dMoral) {
    for (const id of c.plantilla.slice(0, 30)) {
      const j = JG.jugadores[id];
      if (j) j.moral = clamp((j.moral || 5) + resp.dMoral, 0, 10);
    }
  }
  if (resp.dJug && pregunta.jugador) {
    const j = JG.jugadores[pregunta.jugador];
    if (j) j.moral = clamp((j.moral || 5) + resp.dJug, 0, 10);
  }
  // 4) noticia: el TONO depende de la relación (buena relación no garantiza
  //    positivo, pero el rencor tuerce incluso las buenas)
  let tonoNoticia = resp.dExp > 0 ? "positivo" : resp.dExp < 0 ? "negativo" : "neutral";
  if (per.ren >= 55 && p.agresividad >= 70) tonoNoticia = "negativo";
  else if (per.sim >= 65 && p.profesionalidad >= 75 && resp.dExp >= 0 && resp.efecto !== "evasivo") tonoNoticia = "positivo";
  JG.noticias.unshift(noticia("rueda", titularDe(resp.efecto, c.nombre, pregunta),
    "En la rueda de prensa posterior al partido, " + p.nombre + " (" + medioDe(p) + ") planteó la pregunta y el técnico respondió: " + resp.txt,
    { tono: tonoNoticia, periodista: p.id }));
  JG.noticias = JG.noticias.slice(0, 120);
  return { ok: true, efecto: resp.efecto, periodista: p.id };
}

function titularDe(efecto, club, pregunta) {
  const jn = pregunta && pregunta.jugador ? JG.jugadores[pregunta.jugador].nombre : null;
  const pn = pregunta && pregunta.periodista ? pregunta.periodista.nombre : "la prensa";
  const map = {
    "humilde": "El técnico del " + club + " se muestra humilde: «mérito de los jugadores»",
    "confiado": "«Aún no hemos visto el techo de este equipo», proclama el entrenador",
    "frió": "El entrenador resta importancia a la racha: «solo cuenta la siguiente victoria»",
    "sereno": "El proyecto no tiembla: «los resultados llegarán»",
    "desafiante": "Tenso cara a cara del entrenador con la prensa: «yo sigo convencido»",
    "auto-crítica": "El entrenador asume su parte de culpa ante la mala racha",
    "apoyo": "Apoyo público del entrenador a " + (jn || "su jugador"),
    "presión": "«Nadie tiene nada regalado»: el entrenador mandó un aviso al vestuario",
    "evasivo": "El entrenador esquiva las preguntas sobre sus jugadores",
    "promesa mercado": "El entrenador promete refuerzos antes del cierre del mercado",
    "prudencia": "«Estamos contentos con lo que hay»: el mercado, en standby",
    "distante": "El entrenador pasa del mercado: «me centro en el campo»",
    "cortante": "El entrenador corta en seco a la prensa rival",
    "contraataque": "Cruce verbal del entrenador con " + pn,
    "concesión": "El entrenador sorprende dando la razón a sus críticos",
  };
  return map[efecto] || "El entrenador comparece ante los medios";
}

// ---------- PROMESA DE MINUTOS ----------
function prometerMinutos(jugadorId, minutosPorPartido) {
  const d = prensaInit();
  const j = JG.jugadores[jugadorId];
  if (!j) return false;
  d.promesas = d.promesas.filter(p => p.jugadorId !== jugadorId);
  d.promesas.push({
    jugadorId, minutosPrometidos: minutosPorPartido,
    dia: JG.dia, minutosAntes: j.minutos, cumplida: null,
  });
  j.moral = clamp((j.moral || 5) + 0.8, 0, 10);
  periRegistrar(2, "promesa", "Prometiste " + minutosPorPartido + " minutos por partido a " + j.nombre, jugadorId);
  periRegistrar(4, "promesa", "Prometiste " + minutosPorPartido + " minutos por partido a " + j.nombre, jugadorId);
  return true;
}

// ---------- IA: estado de la liga ----------
function prensaLigaDia() {
  if (Math.random() > 0.25) return;
  const comps = ["L1", "L2"];
  for (const comp of comps) {
    if (Math.random() > 0.5) continue;
    const tabla = clasificacion(comp);
    if (!tabla || tabla.length < 4) continue;
    const lider = tabla[0], farolillo = tabla[tabla.length - 1];
    if (Math.random() < 0.5 && lider) {
      const cL = JG.clubes[lider.id];
      if (cL.id !== JG.clubUsuario) {
        JG.noticias.unshift(noticia("liga", "El " + cL.nombre + " manda en " + (comp === "L1" ? "Primera" : "Segunda"),
          cL.nombre + " lidera con " + lider.pts + " puntos tras " + lider.pj + " jornadas. La prensa lo señala como el equipo más sólido de la categoría.",
          { tono: "neutral" }));
      }
    } else if (farolillo && JG.clubes[farolillo.id].id !== JG.clubUsuario) {
      const cF = JG.clubes[farolillo.id];
      JG.noticias.unshift(noticia("liga", "El " + cF.nombre + " vive su particular calvario",
        "Colista con " + farolillo.pts + " puntos de " + farolillo.pj + " posibles. La prensa habla de un club en estado comatoso que necesita un milagro para salvar la categoría.",
        { tono: "neutral" }));
    }
    JG.noticias = JG.noticias.slice(0, 120);
    break;
  }
}

// ---------- v2.7: EVOLUCIÓN ENTRE TEMPORADAS ----------
// Al cerrar cada temporada: la influencia deriva, el rencor se enfría,
// los sensacionalistas pierden credibilidad si anunciaron una crisis que
// no llegó, y algunos cambian de medio (±influencia).
function evolucionPeriodistas() {
  prensaInit();
  const d = JG.prensa.deporte;
  const noticias = [];
  for (const p of PERIODISTAS) {
    const per = JG.prensa.periodistas[p.id];
    per.inf = clamp(per.inf + Math.round(rnd(-4, 5)), 10, 100);
    per.ren = clamp(per.ren - 6, 0, 100);
    if (d.rachaD < 3 && p.profesionalidad < 50 && Math.random() < 0.4) {
