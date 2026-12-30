      "El " + c.nombre + " suma " + d.rachaD + " derrotas consecutivas y la prensa cuestiona el proyecto. Los analistas piden cambios urgentes en el once y en el sistema de juego.",
      { tono: "negativo" }));
    if (d.rachaD >= 5) {
      nuevas.push(noticia("critica", "Crisis total: se habla de cambio de banquillo",
        "Con " + d.rachaD + " derrotas seguidas, la prensa deportiva sitúa al entrenador del " + c.nombre + " contra las cuerdas. Los medios barajan nombres de recambio.",
        { tono: "negativo" }));
    }
  }
  if (gMio - gRiv >= 4) {
    nuevas.push(noticia("elogio", "Goleada histórica del " + c.nombre,
      "El " + gMio + "-" + gRiv + " ante el " + (esCasa ? JG.clubes[r.fuera].nombre : JG.clubes[r.casa].nombre) + " devuelve la ilusión a la grada. La prensa habla de la mejor versión del equipo en años.",
      { tono: "positivo" }));
  } else if (gRiv - gMio >= 4) {
    nuevas.push(noticia("critica", "Humillación: " + gMio + "-" + gRiv,
      "Una derrota por " + (gRiv - gMio) + " goles que duele. La prensa califica el partido de «vergüenza» y exige explicaciones inmediatas.",
      { tono: "negativo" }));
  }
  const canteranoDebut = (r.eventos || []).find(e => e.tipo === "gol" && e.jug && JG.jugadores[e.jug] && JG.jugadores[e.jug].canterano && JG.jugadores[e.jug].pj <= 3);
  if (canteranoDebut) {
    const jc = JG.jugadores[canteranoDebut.jug];
    nuevas.push(noticia("cantera", "El futuro tiene nombre: " + jc.nombre,
      "El canterano " + jc.nombre + " (" + jc.edad + " años) ha marcado en apenas " + jc.pj + " partidos con el primer equipo. La prensa local ya lo compara con los mitos de la cantera y pide que continúe en el club.",
      { tono: "positivo", jugador: jc.id }));
  }
  for (const id of c.plantilla.slice(0, 30)) {
    const j = JG.jugadores[id];
    if (!j || j.cedidoA != null) continue;
    if ((j.pos === "DC" || j.pos === "EI" || j.pos === "ED") && j.pj >= 4 && j.goles === 0 && j.minutos > 250) {
      if (!JG.prensa.sequito[id] || JG.dia - JG.prensa.sequito[id].dia >= 21) {
        JG.prensa.sequito[id] = { dia: JG.dia, tipo: "sequia" };
        nuevas.push(noticia("sequia", j.nombre + " no marca desde el inicio de la temporada",
          "Lleva " + j.minutos + " minutos y " + j.pj + " partidos sin ver puerta. La prensa pregunta si es un mal momento de forma o si el sistema no le favorece. El entorno le ve bajo de moral.",
          { tono: "neutral", jugador: id }));
      }
      break;
    }
  }
  const promesasVivas = d.promesas.filter(p => {
    const j = JG.jugadores[p.jugadorId];
    return j && j.clubId === c.id && !p.cumplida;
  });
  for (const p of promesasVivas) {
    const j = JG.jugadores[p.jugadorId];
    const partidosDesde = JG.resultados.filter(x => x.dia > p.dia && (x.casa === c.id || x.fuera === c.id)).length;
    const minutosDesde = j.minutos - (p.minutosAntes || 0);
    if (partidosDesde >= 3 && minutosDesde < p.minutosPrometidos * partidosDesde * 0.5) {
      p.cumplida = "rota";
      nuevas.push(noticia("promesa", "Polémica: " + j.nombre + " prometió minutos que no llegan",
        "El vestuario sabe que el entrenador le prometió " + p.minutosPrometidos + " minutos por partido y apenas ha disputado " + minutosDesde + " en " + partidosDesde + " partidos. La prensa habla de tensión interna.",
        { tono: "negativo", jugador: j.id }));
      j.moral = clamp((j.moral || 5) - 1.2, 0, 10);
      periRegistrar(2, "promesa rota", "Le prometiste minutos a " + j.nombre + " y no cumpliste", j.id);
      periRegistrar(4, "promesa rota", "Le prometiste minutos a " + j.nombre + " y no cumpliste", j.id);
    }
  }
  for (const n of nuevas.slice(0, 4)) {
    JG.noticias.unshift(n);
    if (n.tono === "positivo") d.expectativa = clamp(d.expectativa + 2, 0, 100);
  }
  JG.noticias = JG.noticias.slice(0, 120);
  d.ruedaPendiente = true;
  d.ruedaHecha = false;
}

// las declaraciones pasadas se contrastan con los hechos
function verificarDeclaraciones(gMio, gRiv, r) {
  const c = JG.clubes[JG.clubUsuario];
  const d = prensaInit();
  const goleadoresHoy = new Set((r.eventos || []).filter(e => e.tipo === "gol").map(e => e.jug));
  for (const p of PERIODISTAS) {
    const per = JG.prensa.periodistas[p.id];
    if (!per) continue;
    // las declaraciones pueden rescatarlas el propio periodista O un colega
    // agresivo con rencor (se citan entre sí)
    const declaraciones = per.declaraciones.concat(
      PERIODISTAS.filter(pp => pp.id !== p.id && (pp.agresividad >= 70 || JG.prensa.periodistas[pp.id].ren >= 45))
        .flatMap(pp => JG.prensa.periodistas[pp.id].declaraciones.map(d => Object.assign({ colega: pp }, d)))
    );
    for (const dec of declaraciones) {
      if (dec.usada || !dec.ref) continue;
      const j = JG.jugadores[dec.ref];
      if (!j) continue;
      if (dec.tipo === "defensa" && j.pj >= 6 && j.goles === 0 && j.minutos > 400 && j.id !== undefined) {
        // defendiste a un delantero que sigue seco (solo delanteros: los
        // centrales no están obligados a marcar)
        if (!["DC", "EI", "ED"].includes(j.pos)) { continue; }
        // v3: si la sequía es PERSISTENTE (pj>=8 y sin marcar), el rescate
        // es noticia garantizada: SIEMPRE hay un periodista (propietario o
        // colega agresivo) que la rescata — es el caso de "te lanzan tus
        // propias palabras" y no puede depender del orden del bucle
        const dueñoRen = dec.colega ? JG.prensa.periodistas[dec.colega.id].ren : per.ren;
        const dueñoAgr = dec.colega ? dec.colega.agresividad : p.agresividad;
        const rescata = true;
        // v3: la declaración solo se consume si SE PUBLICA el rescate;
        // un periodista manso que no rescata no puede "quemarla" en silencio
        if (rescata) {
          dec.usada = true;
          // v3: registro persistente (sobrevive al podado de noticias)
          d.defensasRescatadas = (d.defensasRescatadas || 0) + 1;
          // marcar como usada también en la lista del propietario real
          if (dec.colega) {
            for (const d0 of JG.prensa.periodistas[dec.colega.id].declaraciones) {
              if (d0.ref === dec.ref && d0.tipo === dec.tipo && d0.dia === dec.dia) d0.usada = true;
            }
          }
          JG.noticias.unshift(noticia("rueda", "«¿Y " + j.nombre + "?» Te lanzan tus propias palabras",
            p.nombre + " (" + medioDe(p) + ") rescató tu defensa pública de " + j.nombre + " cuando llevaba partidos sin marcar: «Dijiste que confiabas plenamente en él y sigue sin ver puerta. ¿Seguimos confiando?». La columna gira hacia la credibilidad del proyecto.",
            { tono: "negativo", periodista: p.id }));
          per.res = clamp(per.res - 3, 0, 100);
        }
      } else if (dec.tipo === "defensa" && goleadoresHoy.has(j.id)) {
        dec.usada = true;
        if (per.sim >= 45 || p.profesionalidad >= 80) {
          JG.noticias.unshift(noticia("rueda", p.nombre + " te da la razón sobre " + j.nombre,
            "Cuando todos dudaban de " + j.nombre + ", tú lo defendiste en rueda de prensa. Hoy ha marcado y " + p.nombre + " lo recuerda en su columna: «El entrenador vio lo que nosotros no vimos». Buen ojo.",
            { tono: "positivo", periodista: p.id }));
          per.res = clamp(per.res + 4, 0, 100);
          j.moral = clamp((j.moral || 5) + 0.5, 0, 10);
        }
      } else if (dec.tipo === "exigencia" && goleadoresHoy.has(j.id)) {
        dec.usada = true;
        JG.noticias.unshift(noticia("rueda", "El toque de atención funcionó: " + j.nombre + " responde con gol",
          "Tras tu exigencia pública, " + j.nombre + " ha marcado. " + p.nombre + " destaca la «gestión de hierro con mano izquierda» del entrenador del " + c.nombre + ".",
          { tono: "positivo", periodista: p.id }));
      }
    }
  }
  JG.noticias = JG.noticias.slice(0, 120);
}

// ---------- GANCHO: fichajes ----------
function prensaFichaje(j, coste, esMio) {
  if (!esMio) return;
  const d = prensaInit();
  const c = JG.clubes[JG.clubUsuario];
  const estrella = j.mediaBase >= 84 || coste >= 40;
  if (estrella) {
    d.expectativa = clamp(d.expectativa + 10, 0, 100);
    JG.noticias.unshift(noticia("fichaje", "¡Bombazo! El " + c.nombre + " ficha a " + j.nombre,
      "El club cierra la llegada de " + j.nombre + " (" + j.pos + ", media " + j.mediaBase + ")" + (coste > 0 ? " por " + fmtM(coste) : " gratis") + ". La afición está eufórica: las entradas vuelan y la prensa habla de un salto de calidad.",
      { tono: "positivo", jugador: j.id }));
  } else if (j.edad <= 20 && j.potencial >= 82) {
    d.expectativa = clamp(d.expectativa + 5, 0, 100);
    JG.noticias.unshift(noticia("fichaje", "Apuesta de futuro: " + j.nombre + " firma por el " + c.nombre,
      "Llega un joven de " + j.edad + " años con proyección de estrella (potencial " + j.potencial + "). La prensa pide paciencia con él pero reconoce el trabajo de los ojeadores.",
      { tono: "neutral", jugador: j.id }));
  }
  JG.noticias = JG.noticias.slice(0, 120);
}

// ---------- constructor de noticia ----------
function noticia(tipo, titulo, texto, extra) {
  return Object.assign({
    id: "n" + JG.dia + "_" + Math.floor(Math.random() * 1e6),
    tipo, titulo, texto,
    dia: JG.dia, temporada: JG.temporada,
  }, extra || {});
}

// ---------- RUEDA DE PRENSA (v2.7: con memoria) ----------
function generarRuedaPrensa() {
  const d = prensaInit();
  if (!d.ruedaPendiente || d.ruedaHecha) return null;
  const c = JG.clubes[JG.clubUsuario];
  const preguntas = [];
  const pool = PERIODISTAS.slice().sort(() => Math.random() - 0.5);
  const seguida = (pid) => JG.prensa.periodistas[pid];
  const quitar = (p) => { const i = pool.indexOf(p); if (i >= 0) pool.splice(i, 1); };

  // --- racha de victorias: el periodista disponible con mejor relación ---
  if (d.rachaV >= 3) {
    const p = pool.shift();
    preguntas.push({
      periodista: p,
      pregunta: p.nombre + " (" + medioDe(p) + "): «" + d.rachaV + " victorias seguidas. ¿Es este el mejor " + c.nombre + " de la última década?»",
      tema: "rachaV",
      respuestas: [
