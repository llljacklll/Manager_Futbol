        : '<button class="btn small" onclick="mejorar(\'estadio\')">Ampliar (' + fmtM(costeE) + " · " + diasObra(c, "estadio") + " días)</button>") +
    "</div>");
  for (const tipo of ["cantera", "ciudadDeportiva", "tienda", "marketing", "medico"]) {
    const def = INSTALACIONES_DEF[tipo];
    const obra = obraEnCurso(tipo);
    const coste = costeMejora(c, tipo);
    filas.push('<div class="inst"><h4>' + def.icono + " " + def.nombre + "</h4>" +
      "<p>" + def.desc + " · Nivel " + c.instalaciones[tipo].nivel + "/" + def.max + "</p>" +
      '<div class="niveles">' + Array.from({ length: def.max }, (_, i) => "<i class='" + (i < c.instalaciones[tipo].nivel ? "on" : "") + "'></i>").join("") + "</div>" +
      (obra ? '<div class="msg info">🚧 En obras: nivel ' + obra.nivelFinal + " en " + obra.diasRestantes + " días</div>"
        : c.instalaciones[tipo].nivel >= def.max ? "<span style='color:var(--ok);font-size:.85rem'>Nivel máximo</span>"
          : '<button class="btn small" onclick="mejorar(\'' + tipo + '\')">Mejorar (' + fmtM(coste) + " · " + diasObra(c, tipo) + " días)</button>") +
      "</div>");
  }
  p.innerHTML = "<h2>Instalaciones del club</h2><div class='grid3'>" + filas.join("") + "</div>";
  frag.appendChild(p);
  return frag;
}
window.mejorar = (tipo) => {
  const r = mejorarInstalacion(JG.clubUsuario, tipo);
  alerta(r.ok ? "ok" : "bad", r.msg);
  pintarTodo();
};

// ---------- VISTA: competiciones ----------
function vistaCompeticiones() {
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const sel = UI.filtros.comp || clubUsuario().comp;
  let html = "<h2>Competiciones</h2><div class='mercadoFiltros'><label style='font-size:.8rem;color:var(--tx2)'>Competición<br>";
  html += '<select id="selComp">' + COMPETICIONES.map(cp => '<option value="' + cp.id + '"' + (cp.id === sel ? " selected" : "") + ">" + esc(cp.nombre) + "</option>").join("") + "</select></label></div>";
  const orden = clasificacion(sel);
  html += '<div class="tscroll"><table><tr><th>#</th><th>Equipo</th><th class="num">PJ</th><th class="num">PG</th><th class="num">PE</th><th class="num">PP</th><th class="num">GF</th><th class="num">GC</th><th class="num">Pts</th><th>Estrellas</th></tr>';
  const tam = orden.length;
  orden.forEach((e, i) => {
    const club = JG.clubes[e.id];
    let zona = "";
    if (sel === "L1") {
      if (i < 4) zona = "zonaAsc";
      else if (i === 4) zona = "zonaEuropa";
    } else if (sel === "L2") {
      if (i < 2) zona = "zonaAsc";
      else if (i < 6) zona = "zonaEuropa";
      else if (i >= tam - 4) zona = "zonaDesc";
    } else if (sel.startsWith("R1")) {
      if (i === 0) zona = "zonaAsc";
      else if (i >= 1 && i < 5) zona = "zonaEuropa";
      else if (i >= tam - 4) zona = "zonaDesc";
    } else if (sel.startsWith("R2")) {
      if (i === 0) zona = "zonaAsc";
      else if (i >= 1 && i < 5) zona = "zonaEuropa";
    }
    html += '<tr class="' + (e.id === JG.clubUsuario ? "usuario " : "") + zona + '">' +
      "<td>" + (i + 1) + "</td><td><b>" + esc(e.nombre) + "</b>" + (club.inventado ? " ✨" : "") + (club.filialDe ? " <span style='font-size:.7rem;color:var(--tx2)'>(filial)</span>" : "") + "</td>" +
      "<td class='num'>" + e.pj + "</td><td class='num'>" + e.pg + "</td><td class='num'>" + e.pe + "</td><td class='num'>" + e.pp + "</td>" +
      "<td class='num'>" + e.gf + "</td><td class='num'>" + e.gc + "</td><td class='num'><b>" + e.pts + "</b></td>" +
      '<td class="estrellas">' + estClub(club) + "</td></tr>";
  });
  html += "</table></div>";
  let leyenda;
  if (sel === "L1") leyenda = "🟩 Puestos de Champions · 🟦 Europa League · Descienden los 3 últimos";
  else if (sel === "L2") leyenda = "🟩 Ascenso directo (1-2) · 🟦 Playoff (3-6) · 🟥 Descenso (últimos 4)";
  else if (sel.startsWith("R1")) leyenda = "🟩 Campeón (ascenso directo) · 🟦 Playoff (2º-5º) · 🟥 Descenso (últimos 4)";
  else leyenda = "🟩 Campeón (ascenso directo) · 🟦 Playoff (2º-5º) · Sin descensos (no hay 3ª RFEF)";
  html += "<p style='color:var(--tx2);font-size:.78rem;margin-top:8px'>" + leyenda + " · ✨ club inventado</p>";
  // v2.1 A15: desplegable de estadísticas individuales y de equipo
  const idsClub = new Set(Object.values(JG.clubes).filter(cl => cl.comp === sel && !cl.soloGestion).map(cl => cl.id));
  const enComp = Object.values(JG.jugadores).filter(j => j.clubId != null && idsClub.has(j.clubId));
  const tipoStat = UI.statComp || "goleadores";
  const stats = {
    goleadores: { titulo: "⚽ Máximos goleadores", filas: enComp.filter(j => j.goles > 0).sort((a, b) => b.goles - a.goles).slice(0, 10),
      cols: ["Jugador", "Club", "Goles"], val: j => [esc(j.nombre), esc(JG.clubes[j.clubId].nombre), "<b>" + j.goles + "</b>"] },
    asistencias: { titulo: "🎯 Máximos asistentes", filas: enComp.filter(j => j.asist > 0).sort((a, b) => b.asist - a.asist).slice(0, 10),
      cols: ["Jugador", "Club", "Asist."], val: j => [esc(j.nombre), esc(JG.clubes[j.clubId].nombre), "<b>" + j.asist + "</b>"] },
    zamora: { titulo: "🧤 Trofeo Zamora (porteros menos goleados)", filas: (() => {
        const pors = enComp.filter(j => j.pos === "POR" && j.pj >= 2);
        // goles encajados: aproximación desde el equipo (gc del club repartido por partidos del portero)
        return pors.map(j => {
          const club = JG.clubes[j.clubId];
          const tabla = JG.tablas[sel] && JG.tablas[sel][j.clubId];
          const gc = tabla ? tabla.gc : 0;
          const ratio = j.pj ? gc * (j.pj / Math.max(1, tabla ? tabla.pj : 1)) : 0;
          return { j, coef: +(ratio / Math.max(1, j.pj)).toFixed(2) };
        }).sort((a, b) => a.coef - b.coef).slice(0, 10);
      })(),
      cols: ["Portero", "Club", "Goles/partido"],
      val: e => [esc(e.j.nombre), esc(JG.clubes[e.j.clubId].nombre), "<b>" + e.coef + "</b> (" + e.j.pj + " PJ)"] },
    tarjetas: { titulo: "🟨 Más tarjetas", filas: enComp.filter(j => j.tarjetasA > 0).sort((a, b) => (b.tarjetasA + b.tarjetasR * 2) - (a.tarjetasA + a.tarjetasR * 2)).slice(0, 10),
      cols: ["Jugador", "Club", "🟨/🟥"], val: j => [esc(j.nombre), esc(JG.clubes[j.clubId].nombre), "<b>" + j.tarjetasA + "</b>/" + j.tarjetasR] },
    notas: { titulo: "⭐ Mejores notas", filas: enComp.filter(j => j.notaMedia && j.pj >= 2).sort((a, b) => b.notaMedia - a.notaMedia).slice(0, 10),
      cols: ["Jugador", "Club", "Nota media"], val: j => [esc(j.nombre), esc(JG.clubes[j.clubId].nombre), "<b>" + j.notaMedia.toFixed(1) + "</b> (" + j.pj + " PJ)"] },
    ataques: { titulo: "💥 Equipos más goleadores", filas: (() => {
        const ordenG = [...orden].sort((a, b) => b.gf - a.gf).slice(0, 10);
        return ordenG.map(e => ({ nombre: e.nombre, gf: e.gf, pj: e.pj }));
      })(),
      cols: ["Equipo", "Goles a favor", "Goles/partido"], val: e => [esc(e.nombre), "<b>" + e.gf + "</b>", (e.gf / Math.max(1, e.pj)).toFixed(2)] },
  };
  html += '<div style="margin-top:14px"><label style="font-size:.8rem;color:var(--tx2)">Estadísticas<br><select id="selStatComp">' +
    Object.entries(stats).map(([k, v]) => '<option value="' + k + '"' + (k === tipoStat ? " selected" : "") + ">" + v.titulo.split(" ")[0] + " " + v.titulo.replace(/^[^ ]+ /, "") + "</option>").join("") +
    "</select></label></div>";
  const st = stats[tipoStat];
  html += "<h3 style='margin-top:8px'>" + st.titulo + "</h3>";
  if (st.filas.length) {
    html += '<div class="tscroll"><table><tr>' + st.cols.map(c2 => "<th" + (c2 !== "Jugador" && c2 !== "Club" && c2 !== "Portero" && c2 !== "Equipo" ? " class='num'" : "") + ">" + c2 + "</th>").join("") + "</tr>";
    for (const f of st.filas) {
      const vals = st.val(f);
      html += "<tr>" + vals.map((v, ix) => "<td" + (ix > 1 ? " class='num'" : "") + ">" + v + "</td>").join("") + "</tr>";
    }
    html += "</table></div>";
  } else {
    html += "<p style='color:var(--tx2)'>Aún no hay datos suficientes.</p>";
  }
  p.innerHTML = html;
  frag.appendChild(p);
  p.querySelector("#selComp").onchange = e => { UI.filtros.comp = e.target.value; pintarTodo(); };
  p.querySelector("#selStatComp").onchange = e => { UI.statComp = e.target.value; pintarTodo(); };
  return frag;
}

// ---------- VISTA: copa ----------
function vistaCopa() {
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  let html = "<h2>Copa del Rey y Supercopa · " + nombreTemporada(JG.temporada) + "</h2>";
  if (!JG.copa) html += "<p style='color:var(--tx2)'>La copa aún no ha arrancado.</p>";
  else {
    const fases = JG.copa.historial || [];
    if (!fases.length) html += "<p style='color:var(--tx2)'>La primera eliminatoria se juega el " + fechaTexto(COPA_FASES[0].dia) + ".</p>";
    // v2.1 A16: BRACKET de cruces + resultados por ronda en desplegables.
    // Copa y Supercopa quedan en secciones separadas.
    html += "<h3 style='margin-bottom:4px'>Esquema de cruces</h3>";
    html += '<div class="tscroll"><table style="font-size:.8rem"><tr>' +
      fases.map(f => "<th style='padding:4px 8px'>" + esc(f.fase) + "</th>").join("") + "</tr>";
    const maxPartidos = Math.max(1, ...fases.map(f => f.resultados.length));
    for (let i = 0; i < maxPartidos; i++) {
      html += "<tr>";
      for (const f of fases) {
        const r = f.resultados[i];
        if (!r) { html += "<td style='padding:3px 8px'></td>"; continue; }
        if (r.fuera == null) {
          html += "<td style='padding:3px 8px'>✅ " + esc(JG.clubes[r.casa].nombre) + " <span style='color:var(--tx2)'>(libre)</span></td>";
        } else {
          const ganaCasa = r.ganador === r.casa;
          html += "<td style='padding:3px 8px' class='" + (r.casa === JG.clubUsuario || r.fuera === JG.clubUsuario ? "usuario" : "") + "'>" +
            (ganaCasa ? "<b>" + esc(JG.clubes[r.casa].nombre) + "</b> - " + esc(JG.clubes[r.fuera].nombre)
                      : esc(JG.clubes[r.casa].nombre) + " - <b>" + esc(JG.clubes[r.fuera].nombre) + "</b>") +
            " <span style='color:var(--gold)'>" + r.gC + "-" + r.gF + "</span></td>";
        }
      }
      html += "</tr>";
    }
    html += "</table></div>";
