// FASES 3-5 — ui.js (16/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Vistas Copa (bracket por rondas, Supercopa y palmarés) e Historia (palmarés del club, leyendas goleadoras y campeones recientes).
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - vistaCopa: bracket de copa, Supercopa y palmarés.
//   - vistaHistoria: palmarés, leyendas y títulos del año pasado.
import { el, esc } from "./baseInterfazYInicio.js";
import { JG, clubUsuario, fechaTexto, nombreTemporada } from "../core/index.js";
import { COPA_FASES } from "../temporada/index.js";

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

export { vistaCopa, vistaHistoria };
