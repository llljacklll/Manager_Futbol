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
