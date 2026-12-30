  const r = ofertaUsuarioAJugador(jid, importe, sueldo, anios, paraFilial);
  pintarRespuestaOferta(r, jid, paraFilial);
};
window.contraoferta = (jid, paraFilial) => {
  const importe = $("ofImporte2") ? +$("ofImporte2").value : ($("ofImporte") ? +$("ofImporte").value : 0);
  const sueldo = $("ofSueldo") ? +$("ofSueldo").value : 1;
  const anios = $("ofAnios") ? +$("ofAnios").value : 3;
  const r = ofertaUsuarioAJugador(jid, importe, sueldo, anios, paraFilial);
  pintarRespuestaOferta(r, jid, paraFilial);
};
// pintar la respuesta de una negociación (club o agente libre)
function pintarRespuestaOferta(r, jid, paraFilial) {
  const zona = $("zonaMsgOferta");
  if (!zona) return msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  let html = '<div class="msg ' + (r.ok ? "ok" : "bad") + '">' + esc(r.msg) + "</div>";
  // estabilidad / ánimo de la negociación
  if (!r.ok && r.estabilidad != null) {
    const est = r.estabilidad;
    const color = est >= 60 ? "dinero-ok" : est >= 30 ? "" : "dinero-mal";
    html += '<div style="margin:6px 0"><span style="font-size:.78rem">Ánimo de la negociación:</span> ' +
      '<span style="display:inline-block;width:110px;height:10px;border-radius:6px;background:#333;vertical-align:middle;margin:0 6px;overflow:hidden">' +
      '<span style="display:block;height:100%;width:' + est + '%;background:' + (est >= 60 ? "var(--ok)" : est >= 30 ? "#c9a02b" : "var(--bad)") + '"></span></span>' +
      '<b class="' + color + '">' + est + "%</b>" +
      (est >= 60 ? " — tranquilo, sigue regateando" : est >= 30 ? " — empiezan a cansarse" : " — a punto de romperse") + "</div>";
  }
  // nueva contraoferta editable
  if (!r.ok && r.contra != null && !r.roto && !r.cooldown) {
    html += '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px">' +
      '<label style="font-size:.78rem">Tu nueva oferta (M€)<br><input type="number" id="ofImporte2" value="' + r.contra.toFixed(1) + '" step="0.1" min="0" style="width:110px"></label>' +
      '<button class="btn small" onclick="contraoferta(' + jid + (paraFilial ? ", true" : "") + ')">Enviar</button></div>';
  }
  // agente libre: mostrar lo que pide y repetir
  if (!r.ok && r.pide != null && r.libre) {
    html += '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px">' +
      '<label style="font-size:.78rem">Tu oferta de sueldo (M€/año)<br><input type="number" id="ofSueldo" value="' + r.pide.toFixed(2) + '" step="0.01" min="0.02" style="width:110px"></label>' +
      '<label>Años<br><input type="number" id="ofAnios" value="3" min="1" max="5" style="width:70px"></label>' +
      '<button class="btn small" onclick="hacerOferta(' + jid + (paraFilial ? ", true" : "") + ')">Ofrecer</button></div>';
  }
  if (r.ok || r.faseJugador) setTimeout(() => { cerrarModal(); pintarTodo(); }, 1100);
  zona.innerHTML = html;
}

// ---------- VISTA: táctica (campo con drag & drop) ----------
let dragJid = null;
// opciones con etiqueta legible (para los selectores tácticos v3)
function opcionesLista(arr, actual, etiquetas) {
  return arr.map(o => '<option value="' + o + '"' + (o === actual ? " selected" : "") + ">" + (etiquetas && etiquetas[o] ? etiquetas[o] : o) + "</option>").join("");
}
// SUBBUTEO 3.0: guardar el once como onceV3 = [{id, hueco:ix}] y limpiar
// el formato antiguo (onceManual ya no arrastra posiciones naturales)
function sincronizarOnceV3(c, onceIds) {
  c.tactica.onceV3 = onceIds.slice(0, 11).map((id, i) => ({ id, hueco: i }));
  c.tactica.onceManual = null;
}
function vistaTactica() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const opciones = (arr, actual) => arr.map(o => '<option value="' + o + '"' + (o === actual ? " selected" : "") + ">" + o + "</option>").join("");
  const alin = alineacion(c);
  // v2.2 D3: modo edición — mover al jugador cambia su zona/puesto.
  // Sin edición, arrastrar INTERCAMBIA jugadores sin tocar posiciones.
  // v2.2 D3: el once guardado se conserva aunque se pulse "Automático"
  if (alin.manual && alin.once && alin.once.length === 11) UI._onceGuardado = alin.once.slice();
  const unaVezGuardado = UI._onceGuardado && UI._onceGuardado.length === 11 &&
    UI._onceGuardado.every(id => JG.jugadores[id] && JG.jugadores[id].clubId === c.id && disponible(JG.jugadores[id]));
  // v3.2: dos subapartados — (a) Alineación inicial (once + banquillo),
  // (b) Editor de táctica (posiciones arrastrables por zona del campo)
  if (UI.tacticaModo == null) UI.tacticaModo = "alineacion";
  p.innerHTML = "<h2>Alineación inicial</h2>" +
    '<div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">' +
    '<button class="btn small' + (UI.tacticaModo === "alineacion" ? "" : " sec") + '" id="tabAlin">👥 Alineación</button>' +
    '<button class="btn small' + (UI.tacticaModo === "tacticajson" ? "" : " sec") + '" id="tabTacticaEd">📋 Táctica</button></div>' +
    (UI.tacticaModo === "tacticajson" ? "" :
    '<div class="tactsel">' +
    '<label>Formación<br><select id="selFormacion">' + opciones(FORMACIONES, c.tactica.formacion) + "</select></label>" +
    '<label>Mentalidad<br><select id="selMentalidad">' + opcionesLista(MENTALIDADES_V3, c.tactica.mentalidad, NIVEL_TXT) + "</select></label>" +
    '<label>Presión<br><select id="selPresion">' + opcionesLista(PRESIONES_V3, c.tactica.presion, NIVEL_TXT) + "</select></label>" +
    '<label>Línea defensiva<br><select id="selLinea">' + opcionesLista(LINEAS_DEF, c.tactica.lineaDefensiva, NIVEL_TXT) + "</select></label>" +
    '<label>Anchura<br><select id="selAnchura">' + opcionesLista(ANCHURAS, c.tactica.anchura, NIVEL_TXT) + "</select></label>" +
    '<label>Ritmo<br><select id="selRitmo">' + opcionesLista(RITMOS, c.tactica.ritmo, NIVEL_TXT) + "</select></label>" +
    '<label>Estilo de juego<br><select id="selEstilo">' + opcionesLista(ESTILOS_JUEGO, c.tactica.estilo, NIVEL_TXT) + "</select></label>" +
    // v3.3 FIX (bug preexistente v3.2): ENTRENAMIENTOS nunca existió (quedó
    // huérfano al migrar a entrenamientos individuales v1.4) y rompía la
    // pestaña con ReferenceError. Selector desde FOCOS_ENTRENO (engine2), el
    // modo global del club; el foco individual vive en la pestaña Entrenamientos.
    '<label>Entrenamiento<br><select id="selEntrenamiento">' + FOCOS_ENTRENO.map(f => '<option value="' + f.id + '"' + (c.entrenamiento === f.id ? " selected" : "") + ">" + f.nombre + "</option>").join("") + "</select></label>" +
    '<div style="display:flex;gap:6px;align-items:flex-end;flex-wrap:wrap">' +
    '<button class="btn small sec" onclick="guardarOnceManual()">💾 Guardar once</button>' +
    '<button class="btn small sec" onclick="borrarOnceManual()">↺ Automático</button>' +
    (unaVezGuardado && !alin.manual ? '<button class="btn small" onclick="cargarOnceGuardado()">📂 Cargar once guardado</button>' : "") +
    '<button class="btn small sec" id="btnEditarPos" onclick="toggleEditarTactica()">ℹ️ Cómo funciona</button></div>' +
    "</div>" +
    '<div id="msgTactica" style="margin:6px 0"></div>' +
    '<div class="msg info">Arrastra un jugador sobre otro para <b>intercambiar sus posiciones</b>, o a una zona libre del campo para enviarlo al <b>hueco</b> más cercano (el motor usará EXACTAMENTE esa posición). Desde el banquillo: toca un suplente y luego al jugador al que sustituye.</div>' +
    '<div class="tactwrap">' +
      '<div class="banqlist" id="banquilloTactica"></div>' +
      '<div class="campo2" id="campoTactica">' +
        '<div class="c2linea c2medio"></div><div class="c2circulo"></div>' +
        '<div class="c2area c2arSup"></div><div class="c2area c2arInf"></div>' +
        '<div class="c2areaCh c2arChSup"></div><div class="c2areaCh c2arChInf"></div>' +
        '<div class="c2punto"></div>' +
      "</div>" +
    "</div>" +
    '<p style="color:var(--tx2);font-size:.78rem;margin-top:10px">Deja el cursor sobre un jugador para ver sus posiciones (primaria y secundarias) y su rendimiento en cada una. Toca/arrastra para <b>intercambiar</b> jugadores; suelta un suplente en una zona para meterlo en el once.</p>');

  // ---- v3.2 SUBAPARTADO: EDITOR DE TÁCTICA (posiciones arrastrables) ----
  // Solo posiciones, sin nombres ni medias; zonas del campo diferenciadas
  // por franja; arrastrar una posición a otra zona cambia su rol al soltar.
  const rolNombre = { por: "Portero", ld: "Lateral dcho", li: "Lateral izq", dfc: "Central", mcd: "Pivote", mc: "Mediocentro", mi: "Interior izq", md: "Interior dcho", mco: "Mediocentro organizador", mp: "Mediapunta", ei: "Extremo izq", ed: "Extremo dcho", dc: "Delantero centro" };
  if (UI.tacticaModo === "tacticajson") {
    p.innerHTML = "<h2>Táctica del equipo</h2>" +
      '<div style="display:flex;gap:8px;margin-bottom:10px;flex-wrap:wrap">' +
      '<button class="btn small sec" id="tabAlin">👥 Alineación</button>' +
      '<button class="btn small" id="tabTacticaEd">📋 Táctica</button></div>' +
      '<div class="msg info">Edita la <b>disposición de posiciones</b> sobre el campo: arrastra cada posición a otra zona y, al soltarla, se convierte en la posición dominante de esa zona. No hay nombres ni medias — eso va en <b>Alineación</b>. El resto de instrucciones (formación base, mentalidad, presión…) están debajo.</div>' +
      '<div class="tactsel" style="margin-top:10px">' +
      '<label>Formación base<br><select id="selFormacion">' + opciones(FORMACIONES, c.tactica.formacion) + "</select></label></div>" +
      '<div class="tactwrap"><div class="campo2" id="campoEditorTact" style="cursor:crosshair">' +
      '<div class="c2linea c2medio"></div><div class="c2circulo"></div>' +
      '<div class="c2area c2arSup"></div><div class="c2area c2arInf"></div>' +
      '<div class="c2areaCh c2arChSup"></div><div class="c2areaCh c2arChInf"></div><div class="c2punto"></div>' +
      [
        [0,0,25,20,"EI"],[0,25,50,20,"DC"],[0,75,25,20,"ED"],
        [20,0,20,20,"MI"],[20,20,30,20,"MCO"],[20,50,30,20,"MP"],[20,80,20,20,"MD"],
        [40,0,20,20,"MI"],[40,20,30,20,"MCD"],[40,50,30,20,"MC"],[40,80,20,20,"MD"],
