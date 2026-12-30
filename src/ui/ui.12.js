    // resultados detallados en desplegables (de la final hacia atrás)
    html += "<h3 style='margin-top:14px'>Resultados por ronda</h3>";
    for (const f of fases.slice().reverse()) {
      html += "<details style='margin:6px 0'><summary style='cursor:pointer;font-weight:600;color:var(--gold)'>" + esc(f.fase) + " (" + f.resultados.filter(r => r.fuera != null).length + " partidos)</summary>" +
        "<div class='tscroll' style='margin-top:6px'><table><tr><th>Partido</th><th>Resultado</th><th>Ganador</th></tr>";
      for (const r of f.resultados) {
        if (r.fuera == null) { html += "<tr><td>" + esc(JG.clubes[r.casa].nombre) + "</td><td>—</td><td>Pasa directamente</td></tr>"; continue; }
        html += '<tr class="' + (r.casa === JG.clubUsuario || r.fuera === JG.clubUsuario ? "usuario" : "") + '"><td>' + esc(JG.clubes[r.casa].nombre) + " - " + esc(JG.clubes[r.fuera].nombre) + "</td><td><b>" + r.gC + " - " + r.gF + "</b></td><td>" + esc(JG.clubes[r.ganador].nombre) + (r.det || "") + "</td></tr>";
      }
      html += "</table></div></details>";
    }
    if (JG.copa.campeon) html += '<div class="msg ok">🏆 Campeón de Copa: <b>' + esc(JG.clubes[JG.copa.campeon].nombre) + "</b></div>";
    // Supercopa en sección propia
    html += "<h3 style='margin-top:16px'>Supercopa de España</h3>";
    if (JG.supercopa && JG.supercopa.ganador) {
      html += '<div class="msg info">🇪🇸 ' + esc(JG.clubes[JG.supercopa.a].nombre) + " vs " + esc(JG.clubes[JG.supercopa.b].nombre) + " → campeón <b>" + esc(JG.clubes[JG.supercopa.ganador].nombre) + "</b></div>";
    } else if (JG.supercopaPendiente) {
      html += "<p style='color:var(--tx2)'>Se jugará el " + fechaTexto(285) + " entre el campeón de Liga y el de Copa.</p>";
    } else {
      html += "<p style='color:var(--tx2)'>Sin datos todavía.</p>";
    }
  }
  const conCopa = Object.values(JG.clubes).filter(cl => cl.palmares.some(t => t.titulo === "Copa del Rey"));
  if (conCopa.length) {
    html += "<h3>Palmarés de Copa</h3><div class='tscroll'><table><tr><th>Club</th><th>Copas</th></tr>";
    for (const cl of conCopa.sort((a, b) => b.palmares.filter(t => t.titulo === "Copa del Rey").length - a.palmares.filter(t => t.titulo === "Copa del Rey").length).slice(0, 6)) {
      html += "<tr><td>" + esc(cl.nombre) + "</td><td class='num'><b>" + cl.palmares.filter(t => t.titulo === "Copa del Rey").length + "</b></td></tr>";
    }
    html += "</table></div>";
  }
  p.innerHTML = html;
  frag.appendChild(p);
  return frag;
}

// ---------- VISTA: historia ----------
function vistaHistoria() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  let html = "<h2>Historia del club</h2>";
  if (c.palmares.length) {
    html += "<h3>Palmarés</h3><div class='tscroll'><table><tr><th>Temporada</th><th>Título</th></tr>";
    for (const t of c.palmares.slice().reverse()) html += "<tr><td>" + nombreTemporada(t.temporada) + "</td><td><b>" + esc(t.titulo) + "</b></td></tr>";
    html += "</table></div>";
  } else html += "<p style='color:var(--tx2)'>Aún no has ganado títulos con este club. ¡A por ello!</p>";
  const enClub = Object.values(JG.jugadores).filter(j => j.clubId === c.id || (j.historial || []).some(h => h.club === c.id));
  const destacados = enClub.sort((a, b) => (b.historial.reduce((s, h) => s + h.goles, 0) + b.goles) - (a.historial.reduce((s, h) => s + h.goles, 0) + a.goles)).slice(0, 8);
  if (destacados.length) {
    html += "<h3>Leyendas del club (máximos goleadores)</h3><div class='tscroll'><table><tr><th>Jugador</th><th>Pos</th><th class='num'>Media</th><th class='num'>Goles totales</th><th>Estado</th></tr>";
    for (const j of destacados) {
      const total = j.historial.reduce((s, h) => s + h.goles, 0) + j.goles;
      html += "<tr><td>" + esc(j.nombre) + "</td><td><span class='tag " + j.pos + "'>" + j.pos + "</span></td><td class='num'>" + j.mediaBase + "</td><td class='num'><b>" + total + "</b></td><td>" + (j.clubId === c.id ? "En plantilla" : j.clubId != null ? "Se marchó" : "Libre") + "</td></tr>";
    }
    html += "</table></div>";
  }
  const campL1 = JG.campeonLiga ? JG.clubes[JG.campeonLiga] : null;
  if (campL1) html += '<div class="msg info">🏆 Títulos ' + nombreTemporada(JG.temporada - 1) + ": Liga <b>" + esc(campL1.nombre) + "</b>" + (JG.copa && JG.copa.campeon ? " · Copa <b>" + esc(JG.clubes[JG.copa.campeon].nombre) + "</b>" : "") + "</div>";
  p.innerHTML = html;
  frag.appendChild(p);
  return frag;
}

// ---------- VISTA: noticias ----------
function vistaNoticias() {
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  let html = "<h2>Noticias</h2>";
  // v3.2 (feedback Gemini): guard contra noticias rotas (undefined) y
  // deduplicación por título en los últimos 60 días (plantillas repetidas)
  const vistas = new Set();
  const limpias = (JG.noticias || []).filter(n => n && typeof n.titulo === "string" && n.titulo.trim() && typeof n.texto === "string" && n.texto.trim());
  const unicas = [];
  for (let i = limpias.length - 1; i >= 0 && unicas.length < 40; i--) {
    const n = limpias[i];
    const clave = n.titulo + "|" + (n.texto || "").slice(0, 60);
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    unicas.push(n);
  }
  if (!unicas.length) html += "<p style='color:var(--tx2)'>Todavía no hay noticias.</p>";
  for (const n of unicas) html += '<div class="noticia"><b>' + esc(n.titulo) + "</b><div style='font-size:.85rem'>" + esc(n.texto) + "</div></div>";
  const trans = (JG.transferencias || []).slice(-15).reverse();
  if (trans.length) {
    html += "<h3>Últimos movimientos del mercado</h3><div class='tscroll'><table><tr><th>Fecha</th><th>Jugador</th><th>De</th><th>A</th><th class='num'>Coste</th><th>Tipo</th></tr>";
    for (const t of trans) {
      const j = JG.jugadores[t.jugador];
      if (!j) continue;
      const de = typeof t.de === "string" ? t.de : (JG.clubes[t.de] ? JG.clubes[t.de].nombre : "?");
      const a = JG.clubes[t.a] ? JG.clubes[t.a].nombre : "?";
      const tipoTxt = { traspaso: "Traspaso", libre: "Agente libre", cesion: "Cesión" }[t.tipo] || t.tipo;
      html += "<tr><td>" + fechaTexto(t.dia || 1) + "</td><td>" + esc(j.nombre) + "</td><td>" + esc(de) + "</td><td>" + esc(a) + "</td><td class='num'>" + (t.coste ? fmtM(t.coste) : "—") + "</td><td>" + tipoTxt + "</td></tr>";
    }
    html += "</table></div>";
  }
  p.innerHTML = html;
  frag.appendChild(p);
  return frag;
}

// ---------- VISTA: ajustes ----------
function vistaAjustes() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  p.innerHTML = "<h2>Ajustes del juego</h2>" +
    "<h3>Partida</h3><dl class='kv'>" +
    "<dt>Club</dt><dd>" + esc(c.nombre) + "</dd>" +
    "<dt>Temporada</dt><dd>" + nombreTemporada(JG.temporada) + " (T" + JG.temporada + ") · día " + JG.dia + " (" + fechaTexto(JG.dia) + ")</dd>" +
    "<dt>Dificultad</dt><dd>" + (JG.dificultad || "normal") + "</dd>" +
    "<dt>Presidente</dt><dd>" + esc(c.directiva.presidente) + "</dd>" +
    "<dt>Confianza</dt><dd>" + Math.round(c.directiva.confianza) + "%</dd></dl>" +
    "<h3>Guardar y compartir</h3>" +
    "<p style='color:var(--tx2);font-size:.85rem'>La partida se guarda automáticamente. Exportala para hacer copia o continuarla en otro dispositivo.</p>" +
    '<button class="btn small" onclick="exportarPartida()">⬇ Exportar partida</button> ' +
    '<label class="btn small sec" style="display:inline-block;cursor:pointer">⬆ Importar partida<input type="file" id="fileImport" accept=".json" style="display:none"></label>' +
    "<h3>Zona peligrosa</h3>" +
    '<button class="btn small danger" onclick="reiniciarPartida()">🗑️ Borrar partida y empezar de cero</button>';
  frag.appendChild(p);
  const fi = p.querySelector("#fileImport");
  fi.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || !data.JG || !data.JG.clubes) throw new Error("formato");
        localStorage.setItem("managerFE", reader.result);
        location.reload();
      } catch (err) { alert("El archivo no es una partida válida."); }
    };
    reader.readAsText(file);
  };
  return frag;
}
window.exportarPartida = () => {
  const data = JSON.stringify({ JG, _pid: CONT._pid, _cid: CONT._cid, _tid: CONT._tid, version: "1.3" });   // v3.3: contadores compartidos (CONT)
  const blob = new Blob([data], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "manager-fe-" + clubUsuario().nombre.replace(/\s+/g, "-").toLowerCase() + "-T" + JG.temporada + ".json";
  a.click();
  alerta("ok", "Partida exportada.");
};
window.reiniciarPartida = () => {
  if (!confirm("¿Borrar la partida guardada y empezar de cero?")) return;
  // v3.2: borrar TAMBIÉN IndexedDB (almacén principal desde v2.7);
  // antes solo se limpiaba localStorage y la partida reaparecía
  const terminar = () => {
    localStorage.removeItem("managerFE");
    try { localStorage.removeItem("managerFE_v1"); } catch (e) {}
    location.reload();
  };
  idbDB().then((db) => {
    if (!db) return terminar();
    try {
      const tx = db.transaction("saves", "readwrite");
      tx.objectStore("saves").clear();
      tx.oncomplete = terminar;
      tx.onerror = terminar;
      tx.onabort = terminar;
      setTimeout(terminar, 3000);   // no colgar si el navegador no dispara
    } catch (e) { terminar(); }
  }).catch(terminar);
};

// ---------- avance: día, hasta partido, fin de temporada ----------
function avanzarDiaUI() {
  if (JG.dia > DIAS_TEMPORADA) return;
  const c = clubUsuario();
  // v2.2 D11: bloquear SOLO si queda un partido MÍO hoy sin jugar.
  // Si ya se jugó (está en resultados y lo he visto), se puede avanzar.
  const jugadoHoy = JG.resultados.filter(r => r.dia === JG.dia && (r.casa === c.id || r.fuera === c.id));
  const pendienteHoy = miPartidoHoyPendiente();
  if (pendienteHoy && !jugadoHoy.length) {
