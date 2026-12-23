// FASES 3-5 — ui.js (15/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Vista Competiciones: clasificación por competición con zonas de ascenso/descenso y desplegable de estadísticas (goleadores, asistencias, Zamora, tarjetas, notas).
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - vistaCompeticiones: clasificaciones con zonas y estadísticas.
import { UI, el, esc, estClub } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { JG, clasificacion, clubUsuario } from "../core/index.js";
;
import { COMPETICIONES } from "../datos/index.js";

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

export { vistaCompeticiones };
