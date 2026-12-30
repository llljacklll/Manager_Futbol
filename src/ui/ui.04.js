    '<div class="bar"><i style="width:' + grlEfectivo(j) + '%"></i></div></div>' +
    '<div class="grid3" style="margin:8px 0">' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">FORMA</div><div style="font-weight:800" class="' + ((j.forma || 50) >= 65 ? "dinero-ok" : (j.forma || 50) < 40 ? "dinero-mal" : "") + '">' + Math.round(j.forma || 50) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">ENERGÍA</div><div style="font-weight:800" class="' + (j.energia >= 65 ? "dinero-ok" : j.energia < 40 ? "dinero-mal" : "") + '">' + Math.round(j.energia) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">MORAL</div><div style="font-weight:800" class="' + (moralPct(j) >= 65 ? "dinero-ok" : moralPct(j) < 40 ? "dinero-mal" : "") + '">' + Math.round(moralPct(j)) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">RITMO</div><div style="font-weight:800" class="' + ((j.ritmoComp || 50) >= 65 ? "dinero-ok" : (j.ritmoComp || 50) < 40 ? "dinero-mal" : "") + '">' + Math.round(j.ritmoComp || 50) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">CONFIANZA</div><div style="font-weight:800" class="' + ((j.confianza || 50) >= 65 ? "dinero-ok" : (j.confianza || 50) < 40 ? "dinero-mal" : "") + '">' + Math.round(j.confianza || 50) + '%</div></div>' +
    (j._racha ? '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">RACHA</div><div style="font-weight:800">' + (j._racha > 0 ? "🔥 x" + j._racha : "❄️ x" + Math.abs(j._racha)) + '</div></div>' : "") +
    "</div>" +
    (j.personalidad ? '<p style="font-size:.75rem;color:var(--tx2);margin:4px 0">Personalidad: <b>' + nombrePersonalidad(j.personalidad) + "</b> — " + descPersonalidad(j.personalidad) + "</p>" : "") +
    '<div class="atributos">' + attrsHTML + "</div>" +
    '<dl class="kv">' +
    "<dt>Valor de mercado</dt><dd>" + fmtM(j.valor) + "</dd>" +
    "<dt>Sueldo</dt><dd>" + fmtM(j.sueldo) + "/año</dd>" +
    "<dt>Contrato</dt><dd>" + contratoTexto(j) + (j.contrato > 0 ? " (" + j.contrato + " días)" : "") + "</dd>" +
    "<dt>Cláusula</dt><dd>" + (j.clausula ? fmtM(j.clausula) : "sin cláusula") + "</dd>" +
    "<dt>Temporada</dt><dd>" + j.pj + " PJ · " + j.minutos + "' · " + j.goles + " G · " + j.asist + " A · " + j.tarjetasA + "🟨 " + j.tarjetasR + "🟥 · nota " + (j.notaMedia ? j.notaMedia.toFixed(1) : "—") + "</dd>" +
    "</dl>" +
    (j.lesionDias > 0 ? '<div class="msg bad">🚑 Lesionado: ' + esc(j.lesionTipo) + " · le quedan " + j.lesionDias + " días de baja</div>" : "") +
    (j.sancionPartidos > 0 ? '<div class="msg bad">🟥 Sancionado: ' + j.sancionPartidos + " partido(s)</div>" : "") +
    (j.historial && j.historial.length ? "<h3>Historial</h3><div class='tscroll'><table><tr><th>Temp</th><th>Club</th><th class='num'>Media</th><th class='num'>PJ</th><th class='num'>G</th></tr>" + historial + "</table></div>" : "") +
    (esMio
      ? '<div style="margin-top:14px">' +
        '<button class="btn small sec" onclick="toggleTransferible(' + j.id + ')">' + (j.transferible ? "Quitar del mercado" : "Poner transferible") + "</button> " +
        '<button class="btn small sec" onclick="formRenovar(' + j.id + ')">Renovar</button> ' +
        '<button class="btn small sec" onclick="formCeder(' + j.id + ')">Ceder</button>' +
        "</div>" + accionesExtraFicha(j) +
        (esMio && !j.canterano ? '<div style="margin-top:12px"><label style="font-size:.8rem;color:var(--tx2)">Entrenar atributo (v2.2):<br><select class="selEntrenoAttr" data-jid="' + j.id + '">' +
          '<option value="">— Sin foco de atributo —</option>' +
          (ATRIBUTOS_ENTRENO[j.pos] || []).filter(a => j.attrs[a.id] != null).map(a => '<option value="' + a.id + '"' + (j.entrenoAtributo === a.id ? " selected" : "") + ">" + a.nombre + " (" + Math.round(j.attrs[a.id]) + ")</option>").join("") +
          "</select></label></div>" : "") +
        "<div id='zonaRenovar' style='margin-top:10px'></div>"
      : j.clubId != null && j.cedidoA == null && !j.canterano
        ? '<div style="margin-top:14px" id="zonaOferta"></div><button class="btn small" onclick="formOferta(' + j.id + ')">Hacer oferta</button>' +
          (c.filialId ? ' <button class="btn small sec" onclick="formOferta(' + j.id + ', true)">Fichar para el filial</button>' : "")
        : j.clubId == null
          ? '<div style="margin-top:14px" id="zonaOferta"></div><button class="btn small" onclick="formOferta(' + j.id + ')">Fichar (agente libre)</button>' +
            (c.filialId ? ' <button class="btn small sec" onclick="formOferta(' + j.id + ', true)">Fichar para el filial</button>' : "")
          : "") +
    "<div id='zonaMsgFicha' style='margin-top:10px'></div>";
  $("modal").classList.add("on");
  // v2.2: selector de entrenamiento por atributo
  const selAttr = box.querySelector(".selEntrenoAttr");
  if (selAttr) {
    selAttr.onchange = () => {
      const r = asignarEntrenoAtributo(+selAttr.dataset.jid, selAttr.value);
      msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
    };
  }
}
function cerrarModal() { $("modal").classList.remove("on"); }
window.cerrarModal = cerrarModal;
window.abrirFichaJugador = abrirFichaJugador;

function msgFicha(html, tipo) {
  const z = $("zonaMsgFicha");
  if (z) z.innerHTML = '<div class="msg ' + tipo + '">' + html + "</div>";
}

window.toggleTransferible = (jid) => {
  const r = ponerTransferible(JG.clubUsuario, jid, !JG.jugadores[jid].transferible);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  pintarTodo();
};
window.formRenovar = (jid) => {
  const j = JG.jugadores[jid];
  const c = clubUsuario();
  const min = sueldoDesdeMedia(j.mediaBase, c.nivel, j.mediaBase >= 85);
  $("zonaRenovar").innerHTML =
    '<div class="msg info">Pide alrededor de ' + fmtM(min) + "/año. Actual: " + fmtM(j.sueldo) + ". Presupuesto salarial: " + fmtM(c.presupuestoSalarial) + " (margen " + fmtM(margenSalarial(c)) + ").</div>" +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
    '<label>Sueldo (M€/año)<br><input type="number" id="renSueldo" value="' + Math.max(0.05, min * 1.1).toFixed(2) + '" step="0.01" min="0.02" style="width:130px"></label>' +
    '<label>Años<br><input type="number" id="renAnios" value="3" min="1" max="5" style="width:80px"></label>' +
    '<button class="btn small" onclick="hacerRenovar(' + jid + ')">Ofrecer renovación</button></div>';
};
window.hacerRenovar = (jid) => {
  const sueldo = +$("renSueldo").value, anios = +$("renAnios").value;
  const r = renovarJugador(JG.clubUsuario, jid, anios, sueldo);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  if (r.ok) pintarTodo();
};
window.formCeder = (jid) => {
  const destinos = listarClubesParaCesion(jid);
  $("zonaRenovar").innerHTML =
    '<div class="msg info">Elige club de destino (hasta final de temporada; juega y se desarrolla allí, y su sueldo deja de contar aquí).</div>' +
    '<select id="selCesion" style="max-width:100%">' +
    destinos.map(d => '<option value="' + d.id + '">' + esc(d.nombre) + " (" + esc(COMPETICIONES.find(x => x.id === d.comp).nombre) + ")</option>").join("") +
    '</select> <button class="btn small" style="margin-left:8px" onclick="hacerCesion(' + jid + ')">Ceder</button>';
};
window.hacerCesion = (jid) => {
  const r = cederJugador(JG.clubUsuario, jid, +$("selCesion").value);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  if (r.ok) { cerrarModal(); pintarTodo(); }
};
window.formOferta = (jid, paraFilial) => {
  const j = JG.jugadores[jid];
  const c = clubUsuario();
  const destino = paraFilial && c.filialId ? JG.clubes[c.filialId] : c;
  const valor = j.clubId != null && j.clubId > 0 ? valorReal(j) : 0;
  const sueldoMin = j.clubId == null ? (j.sueldoPide || sueldoDesdeMedia(j.mediaBase, destino.nivel, false)) : sueldoDesdeMedia(j.mediaBase, destino.nivel, j.mediaBase >= 85);
  const neg = JG.negociaciones && JG.negociaciones[jid];
  const enCd = neg && neg.cooldownHasta && JG.dia < neg.cooldownHasta;
  // v2.2: si ya hay acuerdo con el club, indicar que se negocia en Ofertas
  const faseJug = neg && neg.fase === "jugador";
  $("zonaOferta").innerHTML =
    (enCd ? '<div class="msg bad">⛔ ' + esc(negCooldownMsg(j)) + "</div>" : "") +
    (faseJug ? '<div class="msg ok">✅ Acuerdo con su club por <b>' + fmtM(neg.precioAcordado) + '</b>. Termina de cerrar el contrato en la pestaña <b>Ofertas</b>.</div>' : "") +
    '<div class="msg info">Destino: <b>' + esc(destino.nombre) + "</b> · Presupuesto: <b>" + fmtM(presupuestoDisponible(destino)) + "</b> · Margen salarial: <b>" + fmtM(margenSalarial(destino)) + "</b>." +
    (j.clubId != null && j.clubId > 0 ? " Valor: " + fmtM(valor) + " · Cláusula: " + (j.clausula ? fmtM(j.clausula) : "sin cláusula") + ". <b>Primero se negocia con el club</b>; cuando acepte, cerrarás el contrato con el jugador." : " Agente libre: se negocia solo el sueldo.") + "</div>" +
    (enCd ? "" :
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
    (j.clubId != null && j.clubId > 0 && !faseJug ? '<label>Traspaso (M€)<br><input type="number" id="ofImporte" value="' + Math.max(0.1, valor * 1.2).toFixed(1) + '" step="0.1" min="0" style="width:130px"></label>' : "") +
    (j.clubId == null ? '<label>Sueldo (M€/año)<br><input type="number" id="ofSueldo" value="' + Math.max(0.05, sueldoMin * 1.15).toFixed(2) + '" step="0.01" min="0.02" style="width:130px"></label>' +
      '<label>Años<br><input type="number" id="ofAnios" value="3" min="1" max="5" style="width:80px"></label>' : "") +
    (faseJug ? "" : '<button class="btn small" onclick="hacerOferta(' + jid + (paraFilial ? ", true" : "") + ')">Enviar oferta al club</button>') +
    "</div>") +
    '<div id="zonaMsgOferta" style="margin-top:8px"></div>';
};
window.hacerOferta = (jid, paraFilial) => {
  const importe = $("ofImporte") ? +$("ofImporte").value : 0;
  const sueldo = $("ofSueldo") ? +$("ofSueldo").value : 1;
  const anios = $("ofAnios") ? +$("ofAnios").value : 3;
