// ============================================================
// v2.7 — PERIODISTAS CON PERSONALIDAD, MEMORIA Y EVOLUCIÓN
// Sobre la v2.3 (noticias contextuales + ruedas), ahora cada
// periodista tiene 7 atributos que evolucionan de forma
// independiente, recuerda tus respuestas/promesas/evitaciones,
// y usa esa memoria en momentos posteriores. Nunca inventan
// hechos: interpretan, exageran o seleccionan hechos REALES
// del simulador.
// ============================================================

// ---------- PLANTILLA DE PERIODISTAS ----------
// Atributos por periodista (estado en JG.prensa.periodistas):
//   sim (simpatía), con (confianza), res (respeto), ren (rencor),
//   inf (influencia) — evolucionan. Fijos: agresividad,
//   profesionalidad. personalidad: cómo ponderan cada respuesta.
// v15: cabecera de documentación
// Prensa v2.7: 7 periodistas con personalidad, memoria de declaraciones y atributos evolutivos (simpatía/confianza/respeto/rencor/influencia), noticias contextuales y ruedas de prensa interactivas.
// Contenido clave:
//   - prensaInit: inicializa el estado persistente JG.prensa (periodistas, rachas, séquito).
//   - medioDe: medio actual del periodista (respeta traspasos entre temporadas).
//   - periRegistrar: guarda en la memoria del periodista (últimas 25 interacciones).
//   - periEfecto: aplica a los atributos del periodista el efecto de una respuesta.
//   - tensionConPrensa: tensión global con la prensa ponderada por influencia.
//   - prensaTrasPartido: gancho tras el partido: rachas, expectativa, verificación de declaraciones, noticias.
//   - verificarDeclaraciones: contrasta declaraciones pasadas con los hechos (rescates, defensas, exigencias).
//   - prensaFichaje: noticia y expectativa al fichar (bombazo o apuesta de futuro).
//   - noticia: constructor de noticia (id, tipo, título, texto, día, temporada).
//   - generarRuedaPrensa: genera hasta 4 preguntas contextuales con 3 respuestas cada una.
//   - responderRueda: aplica la respuesta elegida: efectos, memoria, moral y noticia con tono.
//   - prometerMinutos: registra promesa de minutos (moral +0.8, memoria de 2 periodistas).
//   - prensaLigaDia: noticias IA diarias del estado de la liga (líder/colista).
//   - evolucionPeriodistas: verano: deriva de influencia, rencor -6 y cambios de medio.
//   - animoAficion: ánimo de la afición según expectativa (eufórica→indignada).
const PERIODISTAS = [
  { id: 1, nombre: "Tomás Roncero", medio: "Diario Deportivo", personalidad: "provocador",
    descripcion: "Busca contradicciones y titulares llamativos. Recuerda sobre todo las respuestas hostiles.",
    agresividad: 85, profesionalidad: 45 },
  { id: 2, nombre: "Marta Sanchís", medio: "Radio Deportiva", personalidad: "incisiva",
    descripcion: "Va al grano y no se conforma con frases hechas. Valora la honestidad sobre la imagen.",
    agresividad: 70, profesionalidad: 80 },
  { id: 3, nombre: "Julián Quintana", medio: "Prensa nacional", personalidad: "profesional",
    descripcion: "Busca información, respeta las respuestas fundamentadas y evita conflictos personales.",
    agresividad: 25, profesionalidad: 95 },
  { id: 4, nombre: "Rocío Almenar", medio: "Diario local", personalidad: "cercana",
    descripcion: "Puede encariñarse contigo y publicar noticias favorables, pero también decepcionarse si incumples promesas.",
    agresividad: 20, profesionalidad: 65 },
  { id: 5, nombre: "Álvaro Roel", medio: "Programa deportivo", personalidad: "sensacionalista",
    descripcion: "Vive de la polémica. Cualquier frase ambigua se convierte en portada.",
    agresividad: 90, profesionalidad: 30 },
  { id: 6, nombre: "Elena Ferrán", medio: "Prensa económica", personalidad: "analista",
    descripcion: "Valora resultados, decisiones y coherencia. No se deja convencer solo por declaraciones.",
    agresividad: 40, profesionalidad: 90 },
  { id: 7, nombre: "Chema Campos", medio: "Diario rival", personalidad: "hostil", medioRival: true,
    descripcion: "El medio de la ciudad rival. Difícil de conquistar; su medio prefiere tu fracaso.",
    agresividad: 75, profesionalidad: 55 },
];

// efectos de cada respuesta según la personalidad del periodista
const EFECTOS_PERSONALIDAD = {
  humilde:        { profesional: { sim: +2, con: +3, res: +3 }, incisiva: { sim: +1, con: +2 } },
  sereno:         { profesional: { sim: +2, con: +2, res: +2 }, analista: { con: +2, res: +1 } },
  "auto-crítica": { profesional: { sim: +3, con: +4, res: +3 }, incisiva: { sim: +4, con: +4 }, sensacionalista: { ren: +3 } },
  confiado:       { cercana: { sim: +2, res: +2 }, provocador: { ren: +2 } },
  desafiante:     { hostil: { ren: +6, sim: -4 }, incisiva: { con: +1 }, sensacionalista: { ren: +3 } },
  contraataque:   { hostil: { ren: +8, sim: -5 }, provocador: { sim: +3, ren: +4 }, cercana: { sim: -1 } },
  apoyo:          { cercana: { sim: +3, con: +2 }, profesional: { con: +2, res: +1 } },
  "presión":      { analista: { res: +2 }, incisiva: { con: +1, sim: -1 }, cercana: { sim: -2 } },
  evasivo:        { profesional: { con: -2 }, incisiva: { con: -3, ren: +2 }, analista: { con: -3 }, sensacionalista: { ren: +4 } },
  "promesa mercado": { cercana: { sim: +2, con: +2 }, analista: { con: -1 } },
  prudencia:      { analista: { res: +2 }, cercana: { sim: -1 } },
  distante:       { profesional: { con: -1 }, sensacionalista: { ren: +2 } },
  cortante:       { hostil: { ren: +2 } },
  concesión:      { hostil: { sim: +2 }, provocador: { sim: +3 }, profesional: { res: -2 } },
  "frió":         { profesional: { con: +1 } },
};

// ---------- MEMORIA DE PRENSA (persistente en JG.prensa) ----------
function prensaInit() {
  if (!JG.prensa) JG.prensa = {};
  if (!JG.prensa.deporte) {
    JG.prensa.deporte = {
      rachaV: 0, rachaE: 0, rachaD: 0,
      promesas: [],
      expectativa: 50,
      ruedaPendiente: false,
      ruedaHecha: false,
      tension: 0,
    };
  }
  // v2.7: estado de cada periodista (atributos + memoria)
  if (!JG.prensa.periodistas) JG.prensa.periodistas = {};
  for (const p of PERIODISTAS) {
    if (!JG.prensa.periodistas[p.id]) {
      JG.prensa.periodistas[p.id] = {
        sim: p.medioRival ? 25 : 45,
        con: 45, res: 40, ren: 0,
        inf: 40 + Math.floor(Math.random() * 30),
        memoria: [],           // últimas 25 interacciones
        declaraciones: [],     // frases que pueden volverse en tu contra
        evolucion: null,       // cambio de medio entre temporadas
        _medio: p.medio,       // medio ACTUAL (puede cambiar)
      };
    }
  }
  if (!JG.prensa.sequito) JG.prensa.sequito = {};
  return JG.prensa.deporte;
}

// medio actual del periodista (respeta evoluciones guardadas)
function medioDe(p) {
  const per = JG.prensa && JG.prensa.periodistas && JG.prensa.periodistas[p.id];
  return (per && per._medio) || p.medio;
}

// registrar en memoria del periodista
function periRegistrar(pid, tipo, texto, ref) {
  prensaInit();   // garantiza JG.prensa.periodistas
  const per = JG.prensa.periodistas[pid];
  if (!per) return;
  per.memoria.unshift({ dia: JG.dia, temporada: JG.temporada, tipo, texto, ref: ref || null });
  if (per.memoria.length > 25) per.memoria.length = 25;
  if (tipo === "defensa" || tipo === "promesa" || tipo === "exigencia") {
    per.declaraciones.unshift({ dia: JG.dia, temporada: JG.temporada, tipo, texto, ref: ref || null, usada: false });
    if (per.declaraciones.length > 12) per.declaraciones.length = 12;
  }
}

// aplicar efecto de respuesta según personalidad
function periEfecto(pid, efecto) {
  prensaInit();
  const per = JG.prensa.periodistas[pid];
  const p = PERIODISTAS.find(x => x.id === pid);
  if (!per || !p) return;
  const delta = (EFECTOS_PERSONALIDAD[efecto] || {})[p.personalidad] || {};
  per.sim = clamp(per.sim + (delta.sim || 0), 0, 100);
  per.con = clamp(per.con + (delta.con || 0), 0, 100);
  per.res = clamp(per.res + (delta.res || 0), 0, 100);
  per.ren = clamp(per.ren + (delta.ren || 0), 0, 100);
  // la DISCULPA sincera (auto-crítica) reduce el rencor de cualquiera:
  // es la única vía de reconciliación universal
  if (efecto === "auto-crítica") per.ren = clamp(per.ren - 8, 0, 100);
}

// tensión relacional con el conjunto de la prensa (ponderada por influencia)
function tensionConPrensa() {
  let s = 0, w = 0;
  for (const p of PERIODISTAS) {
    const per = JG.prensa.periodistas[p.id];
    if (!per) continue;
    const peso = per.inf / 100;
    s += (100 - per.sim + per.ren) * peso;
    w += peso;
  }
  return w ? Math.round(s / w) : 0;
}

// relación en texto
function relacionTexto(per) {
  if (per.ren >= 55 || per.sim <= 20) return "rencorosa";
  if (per.sim >= 70 && per.con >= 60) return "excelente";
  if (per.sim >= 55) return "cordial";
  if (per.sim >= 35) return "templada";
  return "fría";
}

// ---------- GANCHO: tras cada partido del club del usuario ----------
function prensaTrasPartido(r) {
  const d = prensaInit();
  const c = JG.clubes[JG.clubUsuario];
  const esCasa = r.casa === c.id;
  const gMio = esCasa ? r.gC : r.gF, gRiv = esCasa ? r.gF : r.gC;
  if (gMio > gRiv) { d.rachaV++; d.rachaE = 0; d.rachaD = 0; }
  else if (gMio === gRiv) { d.rachaE++; }
  else { d.rachaD++; d.rachaE = 0; d.rachaV = 0; }
  const deltaExp = gMio > gRiv ? 6 : gMio === gRiv ? 0 : -7;
  d.expectativa = clamp(d.expectativa + deltaExp, 0, 100);
  d.tension = clamp(d.tension + (gMio < gRiv ? 12 : gMio === gRiv ? 3 : -8), 0, 100);

  // ===== verificación de DECLARACIONES COMPROMETIDAS contra la realidad =====
  verificarDeclaraciones(gMio, gRiv, r);

  // ===== noticias CONTEXTUALES =====
  const nuevas = [];
  if (d.rachaV >= 3) {
    nuevas.push(noticia("elogio", "¡" + d.rachaV + " victorias seguidas!",
      "El " + c.nombre + " encadena " + d.rachaV + " triunfos consecutivos. La prensa empieza a comparar al equipo con los mejores de la categoría y el nombre del entrenador suena para premios individuales.",
      { tono: "positivo" }));
  }
  if (d.rachaD >= 3) {
    nuevas.push(noticia("critica", "Tercera derrota seguida: empiezan las críticas",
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
      noticias.push(noticia("liga", "El " + medioDe(p) + " rebaja el tono de su cobertura",
        "Tras una temporada sin la crisis anunciada, el espacio de " + p.nombre + " anuncia «más fútbol y menos ruido» en la próxima campaña.",
        { tono: "neutral", periodista: p.id }));
    }
    if (Math.random() < 0.12) {
      const saltos = [
        { medio: "Televisión nacional", dInf: +15 },
        { medio: "Podcast deportivo", dInf: +6 },
        { medio: "Diario digital", dInf: -8 },
      ];
      const salto = pick(saltos);
      const viejo = medioDe(p);
      per.evolucion = { temporada: JG.temporada, de: viejo, a: salto.medio, tipo: "traspaso" };
      per._medio = salto.medio;
      per.inf = clamp(per.inf + salto.dInf, 10, 100);
      noticias.push(noticia("liga", p.nombre + " ficha por " + salto.medio,
        "El periodista " + p.nombre + " deja " + viejo + " y se incorpora a " + salto.medio + ". Su seguimiento del " + JG.clubes[JG.clubUsuario].nombre + " continúa.",
        { tono: "neutral", periodista: p.id }));
    }
  }
  for (const n of noticias) JG.noticias.unshift(n);
  JG.noticias = JG.noticias.slice(0, 120);
}

// ---------- estado de ánimo de la afición ----------
function animoAficion() {
  const d = prensaInit();
  if (d.expectativa >= 80) return { txt: "eufórica", color: "ok" };
  if (d.expectativa >= 60) return { txt: "ilusionada", color: "ok" };
  if (d.expectativa >= 40) return { txt: "expectante", color: "" };
  if (d.expectativa >= 20) return { txt: "decepcionada", color: "bad" };
  return { txt: "indignada", color: "bad" };
}
