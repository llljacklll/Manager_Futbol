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
