// FASES 3-5 — ui.js (25/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Vista Prensa: ambiente (afición, expectativa, tensión), rueda de prensa interactiva, radar de rumores vivos con respuestas, relaciones con los 7 periodistas y titulares.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - vistaPrensa: sala de prensa: rueda, radar de rumores, relaciones y titulares.
import { UI, el, esc } from "./baseInterfazYInicio.js";
import { responder } from "./ofertasRecibidasYCesiones.js";
import { diaActual, responderPrensa, responderRumorUI, verHistorialPeriodista } from "./respuestasPrensaYPeriodistas.js";
import { q } from "../motor/index.js";
import { PERIODISTAS, animoAficion, generarRuedaPrensa, medioDe, prensaInit, relacionTexto, tensionConPrensa } from "../prensa/index.js";
import { estadoRumorTxt, fuenteTxt, rumoresVivos } from "../rumores/index.js";
import { JG, clubUsuario } from "../core/index.js";

function vistaPrensa() {
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const c = clubUsuario();
  const d = prensaInit();
  const animo = animoAficion();
  const rueda = generarRuedaPrensa();

  let html = "<h2>📰 Sala de prensa</h2>";
  // estado del ambiente
  html += '<div class="msg info" style="display:flex;gap:18px;flex-wrap:wrap;align-items:center">' +
    '<span>🏟️ Afición: <b class="' + animo.color + '">' + animo.txt + '</b></span>' +
    '<span>📈 Expectativa: <b>' + Math.round(d.expectativa) + '/100</b></span>' +
    '<span>🔥 Tensión mediática: <b>' + Math.round(d.tension) + '</b></span>' +
    (d.rachaV >= 2 ? '<span>✅ Racha: <b>' + d.rachaV + ' victorias</b></span>' : "") +
    (d.rachaD >= 2 ? '<span>❌ Racha: <b>' + d.rachaD + " derrotas</b></span>" : "") +
    "</div>";

  // ---- RUEDA DE PRENSA ----
  html += '<div id="zonaRueda" style="margin-top:14px">';
  if (rueda && rueda.preguntas.length) {
    html += "<h3>🎤 Rueda de prensa</h3>" +
      '<p style="color:var(--tx2);font-size:.8rem;margin:4px 0 8px">' +
      (rueda.preguntas.length) + " periodistas esperan tu comparecencia tras el último partido. Tus respuestas afectan a la moral del vestuario y al ánimo de la afición.</p>";
    // estado de la rueda en UI._rueda (índice de pregunta actual)
    if (UI._rueda == null || UI._ruedaId !== diaActual()) { UI._rueda = 0; UI._ruedaId = diaActual(); UI._ruedaResp = []; }
    if (UI._rueda < rueda.preguntas.length) {
      const q = rueda.preguntas[UI._rueda];
      html += '<div style="border:1px solid var(--line);border-radius:10px;padding:12px;background:rgba(255,255,255,.02)">' +
        '<div style="font-size:.85rem;margin-bottom:10px">' + esc(q.pregunta) + "</div>";
      q.respuestas.forEach((r, i) => {
        html += '<button class="btn small sec" style="display:block;width:100%;text-align:left;margin:5px 0" onclick="responderPrensa(' + i + ')">' + esc(r.txt) + "</button>";
      });
      html += "</div>";
    } else {
      // rueda completada
      html += '<div class="msg ok">✅ Comparecencia completada. Los periodistas se marchan con titulares.</div>';
    }
  } else if (d.ruedaHecha) {
    html += '<div class="msg info">Ya has pasado por la sala de prensa tras el último partido.</div>';
  } else {
    html += '<p style="color:var(--tx2)">No hay rueda de prensa pendiente: comparece tras cada partido oficial.</p>';
  }
  html += "</div>";

  // ---- v2.8: RADAR DEL MERCADO (rumores y filtraciones vivos) ----
  const vivos = rumoresVivos();
  html += "<h3 style='margin-top:16px'>📡 Radar del mercado</h3>";
  if (!vivos.length) {
    html += "<p style='color:var(--tx2)'>No hay rumores activos sobre tu club. Los mercados están tranquilos… de momento.</p>";
  } else {
    html += '<p style="color:var(--tx2);font-size:.78rem">Cada rumor nace de una situación real del juego. Tu respuesta pública influye en la credibilidad, la afición y los vestuarios.</p>';
    for (const r of vivos) {
      const j = JG.jugadores[r.jugadorId];
      const p = PERIODISTAS.find(x => x.id === r.periodistaId);
      const esMio = r.clubId === JG.clubUsuario;
      const diasVida = Math.max(0, r.urgencia - (JG.dia - r.dia));
      const credColor = r.credibilidad >= 65 ? "dinero-ok" : r.credibilidad <= 35 ? "dinero-mal" : "";
      html += '<div class="panel" style="margin:8px 0;padding:10px;border:1px solid var(--line)">'
        + '<div style="display:flex;justify-content:space-between;flex-wrap:wrap;gap:6px">'
        + '<b>' + (j ? esc(j.nombre) : "Jugador") + '</b>'
        + '<span style="font-size:.75rem;color:var(--tx2)">' + estadoRumorTxt(r.estado) + (r.estado !== "rumor" ? " · " + r.evolucion.map(e => e.hito).join(" → ") : "") + '</span>'
        + '</div>'
        + '<p style="font-size:.82rem;margin:6px 0">' + esc(r.texto) + '</p>'
        + '<div style="display:flex;gap:12px;flex-wrap:wrap;font-size:.72rem;color:var(--tx2)">'
        + '<span>Credibilidad: <b class="' + credColor + '">' + Math.round(r.credibilidad) + '/100</b></span>'
        + '<span>Fuente: ' + fuenteTxt(r.fuente) + '</span>'
        + '<span>Publica: ' + (p ? esc(p.nombre) : "—") + '</span>'
        + '<span>Impacto: ' + r.impacto + '/100</span>'
        + '<span>Caduca en: ' + diasVida + ' día(s)</span>'
        + (esMio ? '<span style="color:var(--acento,#e39b2d)">Sobre tu club</span>' : '')
        + '</div>';
      // respuestas del entrenador (solo rumores sobre tu club, no confirmados)
      if (esMio && !["confirmado", "desmentido"].includes(r.estado)) {
        const OPS = [
          ["confirmar", "Confirmar"], ["desmentir", "Desmentir"], ["evitar", "Evitar responder"],
          ["interes", "Reconocer interés"], ["criticar", "Criticar la filtración"],
        ];
        html += '<div style="display:flex;gap:6px;flex-wrap:wrap;margin-top:8px">';
        for (const [op, txt] of OPS) {
          html += '<button class="btn small sec" onclick="responderRumorUI(\'' + r.id + '\',\'' + op + '\')">' + txt + '</button>';
        }
        html += '</div>';
        if (r.respuestas.length) {
          html += '<p style="font-size:.7rem;color:var(--tx2);margin-top:6px">Ya respondiste: ' + r.respuestas[r.respuestas.length - 1].txt + '</p>';
        }
      }
      html += '</div>';
    }
  }
  // historial de rumores cerrados (últimos 6)
  const cerrados = (JG.prensa.rumores || []).filter(r => ["confirmado", "desmentido", "reconciliado", "caducado"].includes(r.estado)).slice(-6).reverse();
  if (cerrados.length) {
    html += '<p style="font-size:.72rem;color:var(--tx2);margin-top:10px">Archivo de mercado: '
      + cerrados.map(r => {
        const j = JG.jugadores[r.jugadorId];
        return (j ? esc(j.nombre) : "?") + " (" + estadoRumorTxt(r.estado) + ")";
      }).join(" · ") + '</p>';
  }

  // ---- v2.7: RELACIONES CON LA PRENSA (los 7 periodistas) ----
  html += "<h3 style='margin-top:16px'>🤝 Relaciones con la prensa</h3>";
  html += '<div class="tscroll"><table><tr><th>Periodista</th><th>Medio</th><th>Personalidad</th><th>Relación</th><th>Sim.</th><th>Conf.</th><th>Resp.</th><th>Rencor</th><th>Infl.</th><th>Última conversación</th><th></th></tr>';
  for (const p of PERIODISTAS) {
    const per = JG.prensa.periodistas[p.id];
    const rel = relacionTexto(per);
    const relColor = rel === "excelente" || rel === "cordial" ? "dinero-ok" : (rel === "rencorosa" || rel === "fría") ? "dinero-mal" : "";
    const ultima = per.memoria.length ? per.memoria[0] : null;
    const ultTxt = ultima ? "D" + ultima.dia + ": " + (ultima.texto || "").slice(0, 32) : "—";
    html += "<tr><td><b>" + esc(p.nombre) + "</b></td>" +
      '<td>' + esc(medioDe(p)) + (per.evolucion ? ' <span style="color:var(--tx2);font-size:.7rem">(fichado)</span>' : '') + "</td>" +
      '<td style="font-size:.75rem;color:var(--tx2)">' + esc(p.descripcion.slice(0, 40)) + "…</td>" +
      '<td><b class="' + relColor + '">' + rel + "</b></td>" +
      "<td>" + Math.round(per.sim) + "</td><td>" + Math.round(per.con) + "</td><td>" + Math.round(per.res) + "</td>" +
      "<td>" + Math.round(per.ren) + (per.ren >= 45 ? " 🔥" : "") + "</td>" +
      "<td>" + Math.round(per.inf) + "</td>" +
      '<td style="font-size:.72rem;color:var(--tx2)">' + esc(ultTxt) + "</td>" +
      '<td><button class="btn small sec" onclick="verHistorialPeriodista(' + p.id + ')">Historial</button></td></tr>';
  }
  html += "</table></div>";
  html += '<p style="color:var(--tx2);font-size:.72rem">Sim.=simpatía · Conf.=confianza que te concede · Resp.=respeto a tu trabajo · Infl.=alcance de sus publicaciones. La relación depende de tus respuestas en las ruedas de prensa y de si cumples lo que prometes. Tensión global con la prensa: <b>' + tensionConPrensa() + "/100</b></p>";

  // ---- NOTICIAS (solo las del juego, con tono) ----
  html += "<h3 style='margin-top:16px'>🗞️ Titulares de hoy</h3>";
  const noticias = (JG.noticias || []).slice(0, 25);
  if (!noticias.length) html += '<p style="color:var(--tx2)">Todavía no hay noticias.</p>';
  else {
    const iconoTipo = { elogio: "🌟", critica: "⚠️", cantera: "🎓", sequia: "🥀", promesa: "🤝", fichaje: "✍️", rueda: "🎤", liga: "🏆", general: "📣" };
    html += '<div class="tscroll"><table><tr><th></th><th>Titular</th><th>Día</th></tr>';
    for (const n of noticias) {
      const colorTxt = n.tono === "positivo" ? "dinero-ok" : n.tono === "negativo" ? "dinero-mal" : "";
      html += "<tr><td>" + (iconoTipo[n.tipo] || "📣") + "</td>" +
        '<td><b class="' + colorTxt + '">' + esc(n.titulo) + "</b><br>" +
        '<span style="font-size:.78rem;color:var(--tx2)">' + esc(n.texto).slice(0, 220) + (n.texto.length > 220 ? "…" : "") + "</span></td>" +
        '<td style="white-space:nowrap;color:var(--tx2)">Día ' + n.dia + "</td></tr>";
    }
    html += "</table></div>";
  }
  p.innerHTML = html;
  frag.appendChild(p);
  return frag;
}

export { vistaPrensa };
