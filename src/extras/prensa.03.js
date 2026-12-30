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
