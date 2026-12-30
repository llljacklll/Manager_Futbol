// FASES 3-5 — ui.js (3/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Modal de resumen de un partido jugado: marcador, crónica minuto a minuto, stats comparadas con barras, onces con notas y botón de replay.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - abrirPartido: modal de partido: crónica, stats, alineaciones y botón de replay.
import { $, el, esc } from "./baseInterfazYInicio.js";
import { cerrarModal } from "./fichaJugadorYModal.js";
import { abrirReplay } from "./reproduccionPartido.js";
import { JG, clubUsuario, fechaTexto, fmtNum } from "../core/index.js";
import { COMPETICIONES } from "../datos/index.js";

function abrirPartido(pid) {
  const r = JG.resultados.find(x => x && (x.id === pid || String(x.id) === String(pid)))
    || (typeof pid === 'string' && pid.includes('|') ? JG.resultados.find(x => x && [x.comp, x.etiqueta, x.dia, x.casa, x.fuera].join('|') === pid) : null);
  if (!r) return;
  r._visto = true;   // v2.2: resultado visto (para el bloqueo del día de partido)
  const c = clubUsuario();
  const box = $("modalBox");
  const esCasaUsuario = r.casa === c.id;
  const gMio = esCasaUsuario ? r.gC : r.gF, gRiv = esCasaUsuario ? r.gF : r.gC;
  const resTxt = gMio > gRiv ? "Victoria" : gMio < gRiv ? "Derrota" : "Empate";
  let html = '<button class="close" onclick="cerrarModal()">✕</button>';
  html += "<h3>" + esc(r.etiqueta) + " · " + esc(JG.clubes[r.casa].nombre) + " " + r.gC + " - " + r.gF + " " + esc(JG.clubes[r.fuera].nombre) + ' <span class="tag ' + (gMio > gRiv ? "MD" : gMio < gRiv ? "DEL" : "POR") + '">' + resTxt + "</span></h3>";
  html += "<p style='color:var(--tx2);font-size:.85rem'>" + fechaTexto(r.dia) + " · " + (r.comp === "COPA" ? "Copa del Rey" : r.comp === "SUPERCOPA" ? "Supercopa" : r.comp === "PLAYOFF" ? "Playoff" : COMPETICIONES.find(x => x.id === r.comp).nombre) + (r.arbitro ? " · 👨‍⚖️ " + esc(r.arbitro.nombre) + " (" + r.arbitro.criterio + ")" : "") + (r.asistencia ? " · " + fmtNum(r.asistencia) + " espectadores" : "") + "</p>";
  // crónica
  html += '<div class="cronica">';
  if (!r.eventos.length) html += "<div class='ev'>Sin eventos destacables.</div>";
  for (const e of r.eventos) {
    const jug = JG.jugadores[e.jug];
    if (!jug && e.tipo !== "gol") continue;
    const apellido = jug ? jug.nombre.split(" ").slice(-1)[0] : "?";
    const mio = e.club === c.id;
    let iconoTxt = "";
    const icono = { gol: "⚽", amarilla: "🟨", roja: "🟥", lesion: "🚑", cambio: "🔁", penalti: "🎯", penalti_fallado: "🎯", gol_anulado: "📺" }[e.tipo] || "·";
    let texto = "";
    if (e.tipo === "gol") {
      const asist = e.asist != null ? JG.jugadores[e.asist] : null;
      texto = "<b>¡GOL de " + esc(apellido) + (asist ? " (asistencia de " + esc(asist.nombre.split(" ").slice(-1)[0]) + ")" : "") + "!</b>";
    } else if (e.tipo === "amarilla") texto = "Amarilla para " + esc(apellido);
    else if (e.tipo === "penalti") texto = (e.fallado ? "🎯 Penalti fallado por " + esc(apellido) : "🎯 Penalti para su equipo transformado por " + esc(apellido));
    else if (e.tipo === "gol_anulado") texto = "📺 Gol anulado a " + esc(apellido) + " por " + esc(e.det || "revisión del VAR");
    else if (e.tipo === "cambio") {
      const entra = JG.jugadores[e.jug];
      const sale = JG.jugadores[e.sale];
      texto = "🔁 Entra " + (entra ? esc(entra.nombre.split(" ").slice(-1)[0]) : "?") + " por " + (sale ? esc(sale.nombre.split(" ").slice(-1)[0]) : "?");
      iconoTxt = "🔁";
    }
    else if (e.tipo === "roja") texto = "<b>¡EXPULSADO " + esc(apellido) + (e.doble ? " (doble amarilla)" : "") + "!</b>";
    else if (e.tipo === "lesion") texto = "Lesión de " + esc(apellido) + ": " + esc(e.detalle) + " (" + e.dias + " días)";
    html += '<div class="ev ' + (mio ? "mio" : "") + '"><span class="min">' + e.min + "'</span> " + icono + " " + texto + "</div>";
  }
  html += "</div>";
  // v2.0: estadísticas reales del partido
  if (r.stats) {
    const sC = r.stats.casa, sF = r.stats.fuera;
    const fila = (nombre, a, b, pct) => {
      const total = (pct ? 100 : (a + b)) || 1;
      const pa = pct ? a : Math.round(a / total * 100);
      const pb = pct ? b : Math.round(b / total * 100);
      return "<tr><td class='num' style='width:15%'>" + a + "</td><td style='text-align:center;width:70%'><div style='background:rgba(255,255,255,.08);border-radius:4px;overflow:hidden'><div style='background:var(--gold);height:8px;width:" + pa + "%;float:right'></div><div style='background:#4a90d9;height:8px;width:" + pb + "%;float:left'></div></div><div style='font-size:.72rem;color:var(--tx2)'>" + nombre + "</div></div></td><td class='num' style='width:15%'>" + b + "</td></tr>";
    };
    html += "<h3>Estadísticas</h3><div class='tscroll'><table style='font-size:.85rem'>";
    html += "<tr><td class='num' style='color:var(--gold);font-weight:700'>" + sC.posesion + "%</td><td style='text-align:center;color:var(--tx2);font-size:.78rem'>POSESIÓN</td><td class='num' style='color:#4a90d9;font-weight:700'>" + sF.posesion + "%</td></tr>";
    html += fila("xG", sC.xg, sF.xg, true);
    html += fila("Disparos", sC.disparos, sF.disparos);
    html += fila("A puerta", sC.disparosPuerta, sF.disparosPuerta);
    html += fila("Precisión de pase", sC.precision + "%", sF.precision + "%", true);
    html += fila("Pases", sC.pases, sF.pases);
    html += fila("Corners", sC.corners, sF.corners);
    html += fila("Entradas", sC.entradas, sF.entradas);
    html += fila("Intercepciones", sC.intercepciones, sF.intercepciones);
    html += fila("Paradas", sC.paradas, sF.paradas);
    html += fila("Faltas", sC.faltas, sF.faltas);
    html += "</table></div>";
    // botón replay 2D: solo si no se ha visto ya y el partido lo permite
    if (!r._visto && r.snapshots && r.snapshots.length) {
      html += '<div style="margin-top:10px;text-align:center"><button class="btn" onclick="abrirReplay(' + r.id + ')">▶ Ver el partido (2D)</button></div>';
    }
  }
  // alineaciones con notas
  html += "<h3>Once inicial</h3>";
  for (const [clubId, alin, esCasa] of [[r.casa, r.alinC, true], [r.fuera, r.alinF, false]]) {
    const club = JG.clubes[clubId];
    const lineasClub = (r.jugadores && Array.isArray(r.jugadores[clubId])) ? r.jugadores[clubId] : [];
    const porId = Object.fromEntries(lineasClub.map(x => [x.id, x]));
    const golesEv = {}, asistEv = {};
    for (const ev of (r.eventos || [])) {
      if (ev.tipo === "gol" || (ev.tipo === "penalti" && !ev.fallado)) {
        if (ev.jug != null) golesEv[ev.jug] = (golesEv[ev.jug] || 0) + 1;
        if (ev.asist != null) asistEv[ev.asist] = (asistEv[ev.asist] || 0) + 1;
      }
    }
    const idsEntrantes = (r.eventos || []).filter(ev => ev.tipo === "cambio" && ev.club === clubId && ev.jug != null).map(ev => ev.jug);
    const idsLineas = lineasClub.filter(x => (x.min || 0) > 0 || x.entra > 0).map(x => x.id);
    const idsMostrar = [...new Set([...(alin.once || []), ...idsEntrantes, ...idsLineas])];
    const entraInfo = {}, saleInfo = {};
    for (const ev of (r.eventos || [])) {
      if (ev.tipo === "cambio" && ev.club === clubId) {
        const saleJug = ev.sale != null ? JG.jugadores[ev.sale] : null;
        const entraJug = ev.jug != null ? JG.jugadores[ev.jug] : null;
        if (ev.jug != null) entraInfo[ev.jug] = { min: ev.min, por: saleJug ? saleJug.nombre.split(" ").slice(-1)[0] : null };
        if (ev.sale != null) saleInfo[ev.sale] = { min: ev.min, entra: entraJug ? entraJug.nombre.split(" ").slice(-1)[0] : null };
      }
    }
    html += "<p style='margin:6px 0 2px'><b>" + (esCasa ? "🏠" : "✈️") + " " + esc(club.nombre) + "</b></p><div class='tscroll'><table><tr><th>Jugador</th><th>Pos</th><th class='num'>Nota</th><th>Min</th><th>G</th><th>A</th></tr>";
    for (const id of idsMostrar) {
      const j = JG.jugadores[id];
      if (!j) continue;
      const ln = porId[id] || {};
      const minVal = ln.min != null ? ln.min : (ln.sale != null ? Math.max(0, ln.sale - (ln.entra || 0)) : (ln.entra ? Math.max(0, 90 - ln.entra) : ((alin.once || []).includes(id) ? 90 : 0)));
      const notaTxt = ln.nota != null ? Number(ln.nota).toFixed(1) : (j.notas && j.notas.length ? j.notas[j.notas.length - 1].toFixed(1) : "-");
      const g = ln.g != null ? ln.g : (golesEv[id] || 0);
      const a = ln.a != null ? ln.a : (asistEv[id] || 0);
      const repo = (alin.repos && alin.repos[id]) ? ' <span style="color:var(--tx2);font-size:.72rem">(' + alin.repos[id] + ")</span>" : "";
      const eInfo = entraInfo[id];
      const sInfo = saleInfo[id];
      let subTxt = "";
      if (eInfo) subTxt += ' <span style="color:var(--tx2);font-size:.72rem">↑ ' + eInfo.min + "'" + (eInfo.por ? " por " + esc(eInfo.por) : "") + "</span>";
      if (sInfo) subTxt += ' <span style="color:var(--tx2);font-size:.72rem">↓ ' + sInfo.min + "'</span>";
      html += "<tr><td>" + esc(j.nombre.split(" ").slice(-1)[0]) + repo + subTxt + "</td><td><span class='tag " + j.pos + "'>" + j.pos + "</span></td><td class='num'>" + notaTxt + "</td><td class='num'>" + (minVal > 0 ? minVal + "'" : "—") + "</td><td class='num'>" + (g || "") + "</td><td class='num'>" + (a || "") + "</td></tr>";
    }
    html += "</table></div>";
  }
  box.innerHTML = html;
  $("modal").classList.add("on");
}
// ---------- VISTA: partidos ----------
// v3.2 — CALENDARIO por mes: todos los partidos de MI equipo (jornada,
// copa, supercopa). Los jugados muestran resultado y al pulsarlos abren
// el resumen; una fecha futura ofrece simular día a día hasta ella.

export { abrirPartido };
