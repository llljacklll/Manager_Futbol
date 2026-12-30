      "<td>" + (j.edad >= 16 ? '<button class="btn small" onclick="promover(' + j.id + ',\'primer equipo\')">⬆ 1er equipo</button> <button class="btn small sec" onclick="promover(' + j.id + ',\'filial\')">⬆ Filial</button>' : "<span style='color:var(--tx2);font-size:.78rem'>esperar a los 16</span>") + "</td></tr>";
  }
  html += "</table></div>";
  p.innerHTML = html;
  frag.appendChild(p);
  // ojeadores
  const pOj = el("div", "panel");
  pOj.innerHTML = "<h2>🔎 Ojeadores</h2>" +
    "<p style='color:var(--tx2);font-size:.85rem'>Lanza búsquedas de jóvenes (14-16 años) por zona: los ojeadores tardan <b>3-6 días</b> en volver y el informe llega como noticia. Estiman el potencial con un margen de error que mejora con el nivel de ojeadores. Si te interesa, págale la prima de formación.</p>" +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end">' +
    '<label>Zona<br><select id="ojZona">' + ["Cataluña","Madrid","Andalucía","País Vasco","Galicia","C. Valenciana","Canarias","Extranjero"].map(z => '<option>' + z + "</option>").join("") + "</select></label>" +
    '<label>Posición<br><select id="ojPos"><option>CUALQUIERA</option>' + POSICIONES.map(p2 => '<option>' + p2 + "</option>").join("") + "</select></label>" +
    '<button class="btn small" onclick="buscarOjeadores()">Buscar talento</button></div>' +
    '<div id="ojResult" style="margin-top:10px">' + informeOjeadoresHTML() + '</div>';
  frag.appendChild(pOj);
  // filial
  const p2 = el("div", "panel");
  if (c.filialId && JG.clubes[c.filialId]) {
    const fil = JG.clubes[c.filialId];
    let html2 = "<h2>Filial: " + esc(fil.nombre) + " (" + esc(COMPETICIONES.find(x => x.id === fil.comp).nombre) + ")</h2>" +
      "<p style='color:var(--tx2);font-size:.8rem'>«⬆ Subir al primer equipo» trae al jugador a tu plantilla (aparece marcado con 🎽). Solo esos jugadores pueden <b>bajar al filial</b> o <b>fijarse</b> en el primer equipo; una vez fijados, ya no bajan.</p>" +
      '<div class="tscroll"><table><tr><th>Nombre</th><th>Pos</th><th class="num">Edad</th><th class="num" title="Media efectiva hoy (energía, forma, moral)">OVR</th><th class="num">Pot.</th><th class="num">Energía</th><th class="num">Forma</th><th class="num">Valor</th><th class="num">Sueldo</th><th>Contrato</th><th class="num">PJ</th><th class="num">Min</th><th class="num">G</th><th class="num">Nota</th><th>Estado</th><th></th></tr>';
    // v2.1: ordenados por posición (portero → delantero) y luego por media
    const ordenPos = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
    const jugFil = fil.plantilla.map(id => JG.jugadores[id]).filter(Boolean)
      .sort((a, b) => ordenPos[a.pos] - ordenPos[b.pos] || mediaEfectiva(b) - mediaEfectiva(a));
    for (const j of jugFil) {
      html2 += "<tr class='jrow' data-fjid='" + j.id + "'><td><b>" + esc(j.nombre) + "</b>" + etiquetaCesion(j) + "</td>" +
        '<td><span class="tag ' + j.pos + '">' + j.pos + "</span>" + (j.posicionesAlt || []).map(pp => ' <span class="tag ' + pp + '" style="opacity:.65">' + pp + "</span>").join("") + "</td>" +
        "<td class='num'>" + j.edad + "</td><td class='num'><span class='media " + medCls(mediaEfectiva(j)) + "'>" + Math.round(mediaEfectiva(j)) + "</span> <span class='forma'>(" + j.mediaBase + ")</span></td>" +
        "<td class='num'>" + j.potencial + "</td>" +
        '<td class="num">' + energiaTxt(j) + "</td>" +
        '<td class="num">' + formaTxt(j) + "</td>" +
        "<td class='num'>" + fmtM(j.valor) + "</td>" +
        "<td class='num'>" + fmtM(j.sueldo) + "/a</td>" +
        "<td>" + contratoTexto(j) + "</td>" +
        "<td class='num'>" + j.pj + "</td><td class='num'>" + j.minutos + "</td><td class='num'>" + j.goles + "</td>" +
        "<td class='num'>" + (j.notaMedia ? j.notaMedia.toFixed(1) : "—") + "</td>" +
        "<td>" + estadoJugador(j) + "</td>" +
        "<td><button class='btn small' onclick='subir1erUI(" + j.id + ")'>⬆ Subir al primer equipo</button></td></tr>";
    }
    html2 += "</table></div>";
    p2.innerHTML = html2;
    p2.querySelectorAll("tr[data-fjid]").forEach(row => row.onclick = (e) => {
      if (e.target.tagName === "BUTTON") return;
      abrirFichaJugador(+row.dataset.fjid);
    });
  } else {
    p2.innerHTML = "<h2>Filial</h2><p style='color:var(--tx2)'>Tu club no tiene filial entre los clubes del juego. Los canteranos promocionan directamente al primer equipo.</p>";
  }
  frag.appendChild(p2);
  return frag;
}

function informeOjeadoresHTML() {
  // v2.1: el informe vive en JG (persiste); UI solo como respaldo
  const inf = JG.informeOjeador || UI.informeOjeador;
  if (!inf) return "";
  // (inf ya obtenido arriba)
  let html = '<div class="msg ' + (inf.datos ? "ok" : "info") + '">' + esc(inf.msg) + "</div>";
  if (inf.datos) {
    const e = inf.datos;
    html += '<div class="tscroll"><table><tr><th>Jugador</th><th>Pos</th><th class="num">Edad</th><th class="num">Media</th><th class="num">Potencial (estimado)</th><th class="num">Prima</th><th></th></tr>' +
      "<tr><td><b>" + esc(e.nombre) + "</b></td><td><span class='tag " + e.pos + "'>" + e.pos + "</span></td><td class='num'>" + e.edad + "</td><td class='num'>" + e.media + "</td><td class='num'>~" + e.potencialEstimado + "</td><td class='num'>" + fmtM(e.costeFichaje) + "</td>" +
      '<td><button class="btn small" onclick="ficharOjeado(' + e.id + ')">Fichar para la cantera</button></td></tr></table></div>';
  }
  return html;
}
window.buscarOjeadores = () => {
  const zona = $("ojZona").value, pos = $("ojPos").value;
  const r = buscarCanterano(JG.clubUsuario, zona, pos);
  // v2.1: la búsqueda tarda días; el informe llega como noticia
  JG.informeOjeador = { msg: r.msg, datos: null };
  pintarTodo();
};
window.ficharOjeado = (jid) => {
  const r = ficharCanteranoEncontrado(JG.clubUsuario, jid);
  alerta(r.ok ? "ok" : "bad", r.msg);
  pintarTodo();
};

window.promover = (jid, destino) => {
  const r = promoverCanteranoUsuario(JG.clubUsuario, jid, destino);
  alerta(r.ok ? "ok" : "bad", r.msg);
  pintarTodo();
};
window.subir1erUI = (jid) => {
  const r = subirAlPrimerEquipo(JG.clubUsuario, jid);
  alerta(r.ok ? "ok" : "bad", r.msg);
  if (r.ok && document.getElementById("modal").classList.contains("on")) { cerrarModal(); }
  pintarTodo();
};
window.bajarFilialUI = (jid) => {
  const r = bajarAlFilial(JG.clubUsuario, jid);
  alerta(r.ok ? "ok" : "bad", r.msg);
  if (r.ok) { cerrarModal(); pintarTodo(); } else pintarTodo();
};
window.fijar1erUI = (jid) => {
  const r = fijarEnPrimerEquipo(JG.clubUsuario, jid);
  alerta(r.ok ? "ok" : "bad", r.msg);
  if (r.ok) { cerrarModal(); pintarTodo(); } else pintarTodo();
};
function alerta(tipo, msg) {
  const v = $("vista");
  const d = el("div", "msg " + tipo, esc(msg));
  v.insertBefore(d, v.firstChild);
  setTimeout(() => d.remove(), 6000);
}

// ---------- VISTA: mercado (paginado, filtros, orden) ----------
function vistaMercado() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  if (!UI.filtros.mercado) UI.filtros.mercado = { tipo: "libres", pos: "TODAS", q: "", orden: "media", dir: "desc", minMedia: "", maxValor: "", maxClausula: "", minEdad: "", maxEdad: "" };
  const f = UI.filtros.mercado;
  const enVentana = enVentanaFichajes();
  p.innerHTML = "<h2>Mercado de fichajes</h2>" +
    (enVentana ? "" : '<div class="msg info">El mercado está <b>cerrado</b> (ventanas: días 1-30 agosto y 180-225 enero). Puedes explorar y negociar, pero los fichajes se cierran en ventana.</div>') +
    "<p style='color:var(--tx2);font-size:.85rem;margin-bottom:10px'>Presupuesto: <b>" + fmtM(presupuestoDisponible(c)) + "</b> · Margen salarial: <b>" + fmtM(margenSalarial(c)) + "</b>. Tus jugadores y los canteranos de otros clubes no aparecen (no son fichables).</p>" +
    '<div class="mercadoFiltros">' +
    '<label style="font-size:.8rem;color:var(--tx2)">Ver<br><select id="mTipo">' +
    '<option value="libres"' + (f.tipo === "libres" ? " selected" : "") + ">Agentes libres</option>" +
    '<option value="transferibles"' + (f.tipo === "transferibles" ? " selected" : "") + ">Transferibles</option>" +
    '<option value="fincontrato"' + (f.tipo === "fincontrato" ? " selected" : "") + ">Fin de contrato (&lt;6 meses)</option>" +
    '<option value="clausula"' + (f.tipo === "clausula" ? " selected" : "") + ">Cláusula asequible</option>" +
    '<option value="cedibles"' + (f.tipo === "cedibles" ? " selected" : "") + ">Cedibles (cesión)</option>" +
    '<option value="todos"' + (f.tipo === "todos" ? " selected" : "") + ">Todos</option>" +
    "</select></label>" +
    '<label style="font-size:.8rem;color:var(--tx2)">Posición<br><select id="mPos"><option>TODAS</option>' + POSICIONES.map(pp => '<option' + (f.pos === pp ? " selected" : "") + ">" + pp + "</option>").join("") + "</select></label>" +
    '<label style="font-size:.8rem;color:var(--tx2)">Buscar<br><input type="text" id="mQ" value="' + esc(f.q) + '" placeholder="Nombre..."></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Media mín.<br><input type="number" id="mMinMedia" value="' + f.minMedia + '" min="40" max="95" style="width:70px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Valor máx. (M€)<br><input type="number" id="mMaxValor" value="' + f.maxValor + '" min="0" step="0.5" style="width:90px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Cláusula máx. (M€)<br><input type="number" id="mMaxClausula" value="' + f.maxClausula + '" min="0" step="0.5" style="width:90px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Edad mín.<br><input type="number" id="mMinEdad" value="' + f.minEdad + '" min="16" max="40" style="width:64px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Edad máx.<br><input type="number" id="mMaxEdad" value="' + f.maxEdad + '" min="16" max="40" style="width:64px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Ordenar por<br><select id="mOrden">' +
    '<option value="media"' + (f.orden === "media" ? " selected" : "") + ">Media</option>" +
