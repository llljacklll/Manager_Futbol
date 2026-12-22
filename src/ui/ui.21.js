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
  m.innerHTML = '<div style="background:var(--panel,#1d2530);border:1px solid var(--line,#39455a);border-radius:12px;max-width:680px;max-height:80vh;overflow:auto;padding:18px;color:var(--tx,#e8eef5)">' + contenido + '<div style="text-align:right;margin-top:10px"><button class="btn small" onclick="document.getElementById(\'modalPrensa\').remove()">Cerrar</button></div></div>';
}
