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
window.responderPrensa = (idx) => {
  const rueda = generarRuedaPrensa();
  if (!rueda || UI._rueda == null || UI._rueda >= rueda.preguntas.length) return;
  const q = rueda.preguntas[UI._rueda];
  const r = responderRueda(q, idx);
  if (r.ok) {
    UI._ruedaResp.push(q.periodista.nombre + " → " + (r.efecto || ""));
    UI._rueda++;
    if (UI._rueda >= rueda.preguntas.length) {
      const d = prensaInit();
      d.ruedaHecha = true;
      d.ruedaPendiente = false;
    }
    pintarTodo();
  }
};
function diaActual() { return JG.dia; }


// v2.8: responder a un rumor desde el Radar del mercado
window.responderRumorUI = (rid, opcion) => {
  const r = responderRumor(rid, opcion);
  if (r && r.ok) pintarTodo();
  else if (r && r.msg) alert(r.msg);
};

// v2.7: modal con el historial completo de un periodista
window.verHistorialPeriodista = (pid) => {
  const p = PERIODISTAS.find(x => x.id === pid);
  const per = JG.prensa.periodistas[pid];
  if (!p || !per) return;
  let html = '<h3>' + esc(p.nombre) + " — " + esc(medioDe(p)) + "</h3>";
  html += '<p style="color:var(--tx2);font-size:.8rem">' + esc(p.descripcion) + "</p>";
  html += '<div style="display:flex;gap:14px;flex-wrap:wrap;margin:8px 0">' +
    "<span>Simpatía: <b>" + Math.round(per.sim) + "</b></span><span>Confianza: <b>" + Math.round(per.con) + "</b></span>" +
    "<span>Respeto: <b>" + Math.round(per.res) + "</b></span><span>Rencor: <b>" + Math.round(per.ren) + "</b></span>" +
    "<span>Influencia: <b>" + Math.round(per.inf) + "</b></span></div>";
  // declaraciones comprometidas aún vivas
  const decVivas = per.declaraciones.filter(d => !d.usada);
  if (decVivas.length) {
    html += "<h4>Declaraciones que recuerda</h4><ul style='font-size:.8rem'>";
    for (const d of decVivas.slice(0, 5)) {
      const j = d.ref ? JG.jugadores[d.ref] : null;
      html += "<li>D" + d.dia + " (" + d.tipo + (j ? " por " + esc(j.nombre) : "") + "): " + esc(d.texto) + "</li>";
    }
    html += "</ul>";
  }
  // memoria de conversaciones
  html += "<h4>Historial de conversaciones</h4>";
  if (!per.memoria.length) html += "<p style='color:var(--tx2);font-size:.8rem'>Aún no ha intercambiado palabra contigo.</p>";
  else {
    html += '<div class="tscroll"><table><tr><th>Día</th><th>Tipo</th><th>Registro</th></tr>';
    for (const m of per.memoria.slice(0, 15)) {
      html += "<tr><td>D" + m.dia + "</td><td>" + esc(m.tipo) + "</td><td style='font-size:.78rem'>" + esc(m.texto || m.tipo) + "</td></tr>";
    }
    html += "</table></div>";
  }
  // sus últimas noticias
  const suyas = (JG.noticias || []).filter(n => n.periodista === pid).slice(0, 6);
  if (suyas.length) {
    html += "<h4>Últimas noticias publicadas</h4>";
    for (const n of suyas) html += "<p style='font-size:.8rem;margin:4px 0'>• <b>" + esc(n.titulo) + "</b></p>";
  }
  if (per.evolucion) {
    html += '<p style="font-size:.75rem;color:var(--tx2)">Fichó por ' + esc(per.evolucion.a) + " en la temporada " + (per.evolucion.temporada + 1) + ".</p>";
  }
  UI.modal = html;
  pintarModal(html);
};
function pintarModal(contenido) {
  let m = document.getElementById('modalPrensa');
  if (!m) {
    m = document.createElement('div');
    m.id = 'modalPrensa';
    m.style.cssText = 'position:fixed;inset:0;background:rgba(0,0,0,.6);z-index:200;display:flex;align-items:center;justify-content:center;padding:16px';
    m.onclick = (e) => { if (e.target === m) m.remove(); };
    document.body.appendChild(m);
  }
