      box.innerHTML = `⏳ <b>Simulando partidos...</b> hasta <b>${esc(fechaTexto(dia))}</b> (<b id="simPct">0%</b> · día <span id="simDia">${JG.dia}</span>/${dia} · <span id="simPart">0</span> partidos)` + `<div style="margin-top:6px;height:6px;border-radius:999px;background:rgba(255,255,255,.12);overflow:hidden"><div id="simBar" style="height:100%;width:0%;background:var(--gold);transition:width .12s"></div></div>`;
      p.prepend(box);
      const yieldFrame = () => new Promise(r => requestAnimationFrame(() => setTimeout(r, 0)));
      let guard = 0;
      let detenidoPorPartido = false;
      while (JG.dia < dia && JG.dia <= DIAS_TEMPORADA && guard++ < 400) {
        if (miPartidoHoyPendiente() && typeof simularPartido === "function") {
          const cu = clubUsuario();
          const cal = JG.calendarios && JG.calendarios[cu.comp];
          const jAct = JG.jornadas && JG.jornadas[cu.comp] ? JG.jornadas[cu.comp] : 0;
          const par = cal && cal[jAct - 1] && cal[jAct - 1].find(pr => pr[0] === cu.id || pr[1] === cu.id);
          if (par && JG.clubes[par[0]] && JG.clubes[par[1]]) {
            simularPartido(JG.clubes[par[0]], JG.clubes[par[1]], cu.comp, "J" + jAct, false);
          }
        }
        if (!avanzarDia()) break;
        partSim = Math.max(0, JG.resultados.length - resAntes);
        if (guard % 2 === 0 || JG.dia >= dia) {
          const pct = Math.min(100, Math.round(((JG.dia - diaIni) / totalDias) * 100));
          const sd = box.querySelector("#simDia"); if (sd) sd.textContent = String(JG.dia);
          const sp = box.querySelector("#simPct"); if (sp) sp.textContent = pct + "%";
          const sn = box.querySelector("#simPart"); if (sn) sn.textContent = String(partSim);
          const sb = box.querySelector("#simBar"); if (sb) sb.style.width = pct + "%";
          await yieldFrame();
        }
      }
      pintarTodo();
      const aviso = document.createElement("div");
      aviso.className = "panel";
      aviso.style.cssText = "margin-bottom:10px;border-color:#2e9e57;background:rgba(46,158,87,.12)";
      const avanzados = Math.max(0, JG.dia - diaIni);
      const totalPart = Math.max(partSim, JG.resultados.length - resAntes);
      aviso.innerHTML = `✅ <b>Simulación completada</b> (100%) hasta <b>${esc(fechaTexto(JG.dia))}</b> · ${avanzados} día(s) · <b>${totalPart}</b> partido(s) simulados${detenidoPorPartido ? " · <i>pausado por partido pendiente</i>" : ""}.`;
      const v = document.getElementById("vista");
      if (v) v.prepend(aviso);
    };
  });
  return frag;
}

// ---------- VISTA: plantilla ----------
function vistaPlantilla() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const jugadores = c.plantilla.map(id => JG.jugadores[id]).filter(Boolean);
  // propios cedidos a otros clubes: juegan fuera pero son del club (feedback)
  const cedidosFuera = Object.values(JG.jugadores).filter(j =>
    j.cedidoDe === c.id && j.cedidoA != null && j.cedidoA > 0 && j.clubId !== c.id);
  const disponibles = jugadores.filter(j => j.cedidoA == null);
  const finContrato = disponibles.filter(j => j.contrato > 0 && j.contrato <= 183);
  let html = "<h2>Plantilla (" + disponibles.length + " jugadores)</h2>";
  if (finContrato.length) {
    html += '<div class="msg bad">⚠️ ' + finContrato.length + " jugador(es) con contrato &lt;6 meses: " + finContrato.slice(0, 4).map(j => esc(j.nombre)).join(", ") + (finContrato.length > 4 ? "…" : "") + "</div>";
  }
  html += '<div class="tscroll"><table>' +
    "<tr><th>Nombre</th><th>Pos</th><th class='num'>Edad</th><th class='num' title='Media efectiva hoy (energía, forma, moral); entre paréntesis la media base'>OVR (base)</th><th class='num'>Pot.</th><th class='num'>Energía</th><th class='num'>Forma</th><th class='num'>Moral</th><th class='num'>Ritmo</th><th class='num'>Conf.</th><th class='num'>Valor</th><th class='num'>Sueldo</th><th>Contrato</th><th class='num'>Cláusula</th><th class='num'>PJ</th><th class='num'>Min</th><th class='num'>G</th><th class='num'>A</th><th class='num'>Nota</th><th>Estado</th></tr>";
  const ordenPos = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
  jugadores.sort((a, b) => (a.cedidoA != null) - (b.cedidoA != null) || ordenPos[a.pos] - ordenPos[b.pos] || b.mediaBase - a.mediaBase);
  for (const j of jugadores) {
    const fuera = j.cedidoA != null;
    html += '<tr class="jrow' + (fuera ? " cedido-fuera" : "") + '" data-jid="' + j.id + '">' +
      "<td><b>" + esc(j.nombre) + "</b>" + (j.canterano ? " 🎓" : "") + (j.delFilial && !j.fijoPrimero ? ' <span class="tag fil" title="Subido del filial">🎽 filial</span>' : "") + etiquetaCesion(j) + "</td>" +
      '<td><span class="tag ' + j.pos + '">' + j.pos + "</span>" + (j.posicionesAlt || []).map(p => ' <span class="tag ' + p + '" style="opacity:.65">' + p + "</span>").join("") + "</td>" +
      "<td class='num'>" + j.edad + "</td>" +
      '<td class="num"><span class="media ' + medCls(mediaEfectiva(j)) + '">' + Math.round(mediaEfectiva(j)) + "</span> <span class='forma'>(" + j.mediaBase + ")</span></td>" +
      "<td class='num'>" + j.potencial + "</td>" +
      '<td class="num">' + energiaTxt(j) + "</td>" +
      '<td class="num">' + formaTxt(j) + "</td>" +
      '<td class="num">' + moralTxt(j) + "</td>" +
      '<td class="num">' + pctTxt(j.ritmoComp, 45) + "</td>" +
      '<td class="num">' + pctTxt(j.confianza, 45) + "</td>" +
      "<td class='num'>" + fmtM(j.valor) + "</td>" +
      "<td class='num'>" + fmtM(j.sueldo) + "/a</td>" +
      "<td>" + contratoTexto(j) + "</td>" +
      "<td class='num'>" + (j.clausula ? fmtM(j.clausula) : "—") + "</td>" +
      "<td class='num'>" + j.pj + "</td><td class='num'>" + j.minutos + "</td><td class='num'>" + j.goles + "</td><td class='num'>" + j.asist + "</td>" +
      "<td class='num'>" + (j.notaMedia ? j.notaMedia.toFixed(1) : "—") + "</td>" +
      "<td>" + estadoJugador(j) + "</td></tr>";
  }
  html += "</table></div>";
  // sección: cedidos a otros clubes
  if (cedidosFuera.length) {
    html += "<h3 style='margin-top:16px'>Cedidos a otros clubes (no disponibles para partidos)</h3>" +
      '<div class="tscroll"><table><tr><th>Nombre</th><th>Pos</th><th class="num">Edad</th><th class="num">Media</th><th class="num">Valor</th><th class="num">Sueldo</th><th>Cedido a</th><th>Vuelve</th><th></th></tr>';
    for (const j of cedidosFuera) {
      html += '<tr class="jrow cedido-fuera" data-jid="' + j.id + '"><td><b>' + esc(j.nombre) + "</b></td>" +
        '<td><span class="tag ' + j.pos + '">' + j.pos + "</span></td>" +
        "<td class='num'>" + j.edad + "</td>" +
        '<td class="num"><span class="media ' + medCls(j.mediaBase) + '">' + j.mediaBase + "</span></td>" +
        "<td class='num'>" + fmtM(j.valor) + "</td>" +
        "<td class='num'>" + fmtM(j.sueldo) + "</td>" +
        '<td><span class="tag ces">Cedido a ' + esc(j.cedidoA > 0 && JG.clubes[j.cedidoA] ? JG.clubes[j.cedidoA].nombre : j.cedidoAExterno || "?") + "</span></td>" +
        "<td>Fin de temporada</td>" +
        '<td><button class="btn small" onclick="recuperarCedidoUI(' + j.id + ')">↩ Recuperar (' + fmtM(costeRecuperarCedido(j, c)) + ")</button></td></tr>";
    }
    html += "</table></div>";
  }
  p.innerHTML = html;
  frag.appendChild(p);
  p.querySelectorAll(".jrow").forEach(row => row.onclick = () => abrirFichaJugador(+row.dataset.jid));
  return frag;
}

function moralTxt(j) {
  const m = j.moralPct != null ? j.moralPct : Math.round((j.moral || 5) * 10);
  return pctTxt(m, 45);
}
function pctTxt(v, umbralMal) {
  if (v == null) return "—";
  const color = v >= 65 ? "dinero-ok" : v < (umbralMal || 40) ? "dinero-mal" : "";
  return '<span class="' + color + '">' + Math.round(v) + "%</span>";
}
function formaTxt(j) {
  const f = j.forma != null ? j.forma : 50;
  const color = f >= 70 ? "dinero-ok" : f >= 40 ? "" : "dinero-mal";
  return '<span class="' + color + '">' + Math.round(f) + "%" + tendencia(f, j._ayerForma) + "</span>";
}
// v2.1: tendencia diaria (vs ayer) — flecha si cambió
function tendencia(actual, ayer, invertir) {
  if (ayer == null || actual == null) return "";
  const d = actual - ayer;
  if (Math.abs(d) < 0.8) return "";
  const bien = invertir ? d < 0 : d > 0;
  return ' <span style="font-size:.62rem">' + (d > 0 ? "▲" : "▼") + "</span>";
}
function energiaTxt(j) {
  const e = j.energia;
  const color = e >= 75 ? "dinero-ok" : e >= 50 ? "" : "dinero-mal";
  return '<span class="' + color + '">' + Math.round(e) + "%" + tendencia(e, j._ayerEnergia) + "</span>";
}

// ---------- ficha de jugador ----------
function abrirFichaJugador(jid) {
  const j = JG.jugadores[jid];
  if (!j) return;
  const c = clubUsuario();
  const esMio = j.clubId === c.id && j.cedidoA == null;
  const box = $("modalBox");
  const attrsHTML = Object.entries(j.attrs).map(([k, v]) => "<div class='at'><b>" + Math.round(v) + "</b><span>" + k + "</span></div>").join("");
  const historial = (j.historial || []).slice(-5).reverse().map(h =>
    "<tr><td>" + nombreTemporada(h.temporada) + "</td><td>" + (h.club != null && JG.clubes[h.club] ? esc(JG.clubes[h.club].nombre) : "Libre") + "</td><td class='num'>" + h.media + "</td><td class='num'>" + h.pj + "</td><td class='num'>" + h.goles + "</td></tr>").join("");
  box.innerHTML =
    '<button class="close" onclick="cerrarModal()">✕</button>' +
    "<h3>" + esc(j.nombre) + ' <span class="tag ' + j.pos + '">' + j.pos + "</span>" + etiquetaCesion(j) + "</h3>" +
    "<p style='color:var(--tx2);font-size:.9rem'>" + (j.clubId != null && JG.clubes[j.clubId] ? esc(JG.clubes[j.clubId].nombre) : "Agente libre") + " · " + j.edad + " años · " + POS_NOMBRE[j.pos] + ((j.posicionesAlt || []).length ? " · también " + j.posicionesAlt.map(p => POS_NOMBRE[p]).join(", ") : "") + " · potencial " + j.potencial + "</p>" +
    '<div class="barras">' +
    '<div>GRL base <b>' + grlBase(j) + '</b> · GRL actual <b class="media ' + medCls(grlActual(j)) + '">' + grlActual(j) + '</b> · GRL efectivo <b class="media ' + medCls(grlEfectivo(j)) + '">' + grlEfectivo(j) + "</b> · Potencial est. <b>" + potencialEstimado(j, c) + "</b></div>" +
