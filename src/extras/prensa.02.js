        { txt: "«El mérito es de los jugadores. Seguimos con los pies en el suelo, queda mucho.»", efecto: "humilde", dMoral: +0.3, dExp: +2 },
        { txt: "«Sí, y aún no hemos visto el techo de este equipo.»", efecto: "confiado", dMoral: +0.6, dExp: +6 },
        { txt: "«Las rachas no me interesan, solo la siguiente victoria.»", efecto: "frió", dMoral: 0, dExp: 0 },
      ],
    });
  }
  // --- crisis: si hay rencor, pregunta el que guarda rencor ---
  if (d.rachaD >= 2) {
    const conRencor = pool.filter(x => seguida(x.id).ren >= 45);
    const p = conRencor.length ? conRencor[0] : (pool.find(x => x.agresividad >= 70) || pool.shift());
    quitar(p);
    let preambulo = "";
    if (seguida(p.id).ren >= 45 && seguida(p.id).memoria.some(m => m.tipo === "evasivo")) {
      preambulo = "Otra vez esquivando, ¿no? ";
    }
    preguntas.push({
      periodista: p,
      pregunta: p.nombre + " (" + medioDe(p) + "): «" + preambulo + d.rachaD + " derrotas en los últimos partidos. ¿Temes por tu puesto?»",
      tema: "crisis",
      respuestas: [
        { txt: "«El proyecto es sólido. Los resultados llegarán: lo estamos trabajando cada día.»", efecto: "sereno", dMoral: +0.4, dExp: +1 },
        { txt: "«Que hable el club. Yo sigo igual de convencido del trabajo.»", efecto: "desafiante", dMoral: -0.2, dExp: -3 },
        { txt: "«Es cierto que el equipo está en un mal momento. Asumo mi responsabilidad.»", efecto: "auto-crítica", dMoral: +0.2, dExp: +4 },
      ],
    });
  }
  // --- jugador concreto: sequía / canterano / estrella ---
  const cands = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null);
  const seco = cands.find(j => (j.pos === "DC" || j.pos === "EI" || j.pos === "ED") && j.pj >= 4 && j.goles === 0 && j.minutos > 250);
  const estrellaEquipo = cands.slice().sort((a, b) => b.mediaBase - a.mediaBase)[0];
  const canterano = cands.find(j => j.canterano && j.pj >= 1 && j.edad <= 21);
  let jugadorPregunta = null, textoPreg = "", tipoJug = "";
  if (seco) { jugadorPregunta = seco; textoPreg = "no marca desde hace " + seco.pj + " partidos. ¿Le vas a seguir dando minutos?»"; tipoJug = "sequia"; }
  else if (canterano) { jugadorPregunta = canterano; textoPreg = "está cuajando grandes actuaciones. ¿Es el futuro del club?»"; tipoJug = "canterano"; }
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
