    htmlB += '<div class="banqjug' + (UI.selBanquillo === j.id ? " sel" : "") + '" draggable="true" data-jid="' + j.id + '" title="' + esc(j.nombre + " · " + j.pos + (j.posicionesAlt && j.posicionesAlt.length ? " / " + j.posicionesAlt.join(" / ") : "")) + '">' +
      '<span class="tag ' + j.pos + '">' + j.pos + "</span> <b>" + esc(j.nombre.split(" ").slice(-1)[0]) + '</b> <span class="num">' + Math.round(mediaEfectiva(j)) + "</span>" +
      '<span class="banqest">' + estadoJugador(j) + "</span></div>";
  }
  banco.innerHTML = htmlB;

  // ---- interacción ----
  banco.querySelectorAll(".banqjug").forEach(bj => {
    bj.addEventListener("dragstart", e => { dragJid = +bj.dataset.jid; e.dataTransfer.setData("text/plain", "" + dragJid); });
    bj.onclick = () => {
      const jid = +bj.dataset.jid;
      if (UI.selBanquillo === jid) { UI.selBanquillo = null; pintarTodo(); return; }
      if (UI.selCampo != null) {
        intercambiar(UI.selCampo, jid, onceActual);
        UI.selCampo = null; UI.selBanquillo = null;
        return;
      }
      UI.selBanquillo = jid;
      pintarTodo();
      setTimeout(() => {
        const z = $("msgTactica");
        if (z) z.innerHTML = '<div class="msg info">Ahora toca el jugador del campo al que sustituye…</div>';
      }, 0);
    };
  });
  campo.querySelectorAll(".jug2").forEach(jug => {
    jug.onclick = (e) => {
      e.stopPropagation();
      const jid = +jug.dataset.jid;
      if (UI.selBanquillo != null) {
        intercambiar(jid, UI.selBanquillo, onceActual);
        UI.selBanquillo = null; UI.selCampo = null;
        return;
      }
      UI.selCampo = UI.selCampo === jid ? null : jid;
      campo.querySelectorAll(".jug2").forEach(x => x.classList.remove("sel"));
      if (UI.selCampo != null) jug.classList.add("sel");
    };
  });
  campo.onclick = (e) => {
    if (e.target.closest(".jug2")) return;
    const rect = campo.getBoundingClientRect();
    const x = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96);
    const y = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96);
    if (UI.selBanquillo != null) {
      entrarAlOnce(UI.selBanquillo, x, y, onceActual);
      UI.selBanquillo = null;
    }
  };
  campo.ondragover = e => e.preventDefault();
  campo.ondrop = e => {
    e.preventDefault();
    if (dragJid == null) return;
    const rect = campo.getBoundingClientRect();
    const x = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96);
    const y = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96);
    soltarEnCampo(x, y, dragJid, onceActual);
    dragJid = null;
  };
  // v3: el hueco más cercano a un punto del campo (para "mover de zona")
  window.huecoMasCercano = (x, y) => {
    let mejor = 0, md = 1e9;
    huecosV3.forEach((h, i) => {
      const d = (h.x - x) ** 2 + (h.y - y) ** 2;
      if (d < md) { md = d; mejor = i; }
    });
    return mejor;
  };
  p.querySelector("#selFormacion").onchange = e => {
    c.tactica.formacion = e.target.value;
    // SUBBUTEO 3.0: cambiar de formación reasigna los huecos conservando
    // a los elegidos (por orden) — nunca se pierde el once
    sincronizarOnceV3(c, alineacion(c).once.slice());
    pintarTodo();
  };
  p.querySelector("#selMentalidad").onchange = e => { c.tactica.mentalidad = e.target.value; pintarTodo(); };
  p.querySelector("#selPresion").onchange = e => { c.tactica.presion = e.target.value; pintarTodo(); };
  p.querySelector("#selLinea").onchange = e => { c.tactica.lineaDefensiva = e.target.value; pintarTodo(); };
  p.querySelector("#selAnchura").onchange = e => { c.tactica.anchura = e.target.value; pintarTodo(); };
  p.querySelector("#selRitmo").onchange = e => { c.tactica.ritmo = e.target.value; pintarTodo(); };
  p.querySelector("#selEstilo").onchange = e => { c.tactica.estilo = e.target.value; pintarTodo(); };
  p.querySelector("#selEntrenamiento").onchange = e => { c.entrenamiento = e.target.value; pintarTodo(); };
  // v3.2: cambio de subapartado (Alineación ↔ Táctica)
  const tabA = p.querySelector("#tabAlin"), tabT = p.querySelector("#tabTacticaEd");
  if (tabA) tabA.onclick = () => { UI.tacticaModo = "alineacion"; pintarTodo(); };
  if (tabT) tabT.onclick = () => { UI.tacticaModo = "tacticajson"; pintarTodo(); };
  return frag;
}
// v3.2: guardar posiciones editadas en el subapartado Táctica; el motor
// las usará tal cual (mismo contrato que las formaciones estándar)
window.guardarTacticaPersonalizada = (club, huecos) => {
  club.tactica.huecosCustom = huecos.map(h => ({ x: h.x, y: h.y, rol: h.rol }));
  alerta("ok", "Posición movida a la nueva zona. El motor usará estas coordenadas.");
};
window.toggleEditarTactica = () => { alerta("info", "Arrastra jugadores para intercambiar posiciones. El motor usa exactamente las posiciones que ves."); };
window.cargarOnceGuardado = () => {
  const c = clubUsuario();
  if (UI._onceGuardado && UI._onceGuardado.length === 11) {
    sincronizarOnceV3(c, UI._onceGuardado);
    alerta("ok", "Once guardado cargado.");
    pintarTodo();
  }
};

// intercambiar un jugador del once con uno del banquillo: el nuevo
// OCUPA EL MISMO HUECO (rol y coordenadas) que dejaba el salido
function intercambiar(jidCampo, jidBanca, onceActual) {
  const c = clubUsuario();
  const idx = onceActual.indexOf(jidCampo);
  if (idx < 0) return;
  onceActual[idx] = jidBanca;
  sincronizarOnceV3(c, onceActual);
  pintarTodo();
}
// meter al once en (x,y): ocupa el HUECO más cercano (sustituye al
// jugador que esté allí si el once está completo)
function entrarAlOnce(jid, x, y, onceActual) {
  const c = clubUsuario();
  if (onceActual.length >= 11) {
    const huecoIx = window.huecoMasCercano ? window.huecoMasCercano(x, y) : 0;
    const salido = onceActual[huecoIx];
    onceActual[huecoIx] = jid;
    if (salido == null) onceActual.pop();
  } else {
    onceActual.push(jid);
  }
  sincronizarOnceV3(c, onceActual);
  pintarTodo();
}

// posiciones x/y para los huecos de una formación (vista desde arriba)
function habilitarDrag(jug, enCampo) {
  jug.draggable = true;
  jug.addEventListener("dragstart", e => {
    dragJid = +jug.dataset.jid;
    jug.classList.add("drag");
    e.dataTransfer.setData("text/plain", "" + dragJid);
    e.dataTransfer.effectAllowed = "move";
  });
  jug.addEventListener("dragend", () => jug.classList.remove("drag"));
  if (enCampo) {
    jug.ondragover = e => e.preventDefault();
    jug.ondrop = e => {
      e.preventDefault();
      e.stopPropagation();
      if (dragJid == null || +jug.dataset.jid === dragJid) return;
      // ¿viene del banquillo o del campo?
      const enOnce = UI._onceVista ? UI._onceVista.includes(dragJid) : true;
      if (enOnce) {
        // v3: arrastrar sobre otro jugador = INTERCAMBIAR SUS HUECOS
        if (UI._onceVista) {
          const c = clubUsuario();
          const a = UI._onceVista.indexOf(dragJid);
          const b = UI._onceVista.indexOf(+jug.dataset.jid);
          if (a >= 0 && b >= 0 && a !== b) {
            const tmp = UI._onceVista[a];
            UI._onceVista[a] = UI._onceVista[b];
            UI._onceVista[b] = tmp;
            sincronizarOnceV3(c, UI._onceVista);
          }
        }
        pintarTodo();
      } else if (UI._onceVista) {
        // del banquillo sobre un jugador del campo: intercambio directo
        intercambiar(+jug.dataset.jid, dragJid, UI._onceVista);
      }
      dragJid = null;
    };
  }
}

function soltarEnCampo(x, y, jid, onceActual) {
  const c = clubUsuario();
  const j = JG.jugadores[jid];
  if (!j) return;
  const idx = onceActual.indexOf(jid);
  if (idx >= 0) {
    // el jugador del campo se mueve al HUECO más cercano a donde lo
    // sueltes: intercambia su hueco con quien lo ocupaba (modo edición
    // y modo normal: la posición táctica SIEMPRE es la del hueco)
    const huecoIx = window.huecoMasCercano ? window.huecoMasCercano(x, y) : idx;
    if (huecoIx !== idx && onceActual[huecoIx] != null) {
      const otro = onceActual[huecoIx];
      onceActual[huecoIx] = jid;
      onceActual[idx] = otro;
    }
  } else {
    entrarAlOnce(jid, x, y, onceActual);
    return;
  }
  sincronizarOnceV3(c, onceActual);
  pintarTodo();
}

function alertaTactica(msg) {
  const z = $("msgTactica");
  if (z) z.innerHTML = '<div class="msg bad">' + esc(msg) + "</div>";
  setTimeout(() => { if (z) z.innerHTML = ""; }, 4000);
}
window.guardarOnceManual = () => {
  const c = clubUsuario();
  const alin = alineacion(c);
  sincronizarOnceV3(c, alin.once);
  alertaTactica("");
  const z = $("msgTactica");
  if (z) z.innerHTML = '<div class="msg ok">Once guardado. Se usará en los próximos partidos mientras los 11 estén disponibles.</div>';
};
window.borrarOnceManual = () => {
  const c = clubUsuario();
  c.tactica.onceManual = null;
  c.tactica.onceV3 = null;
  pintarTodo();
};

// ---------- VISTA: cantera, filial y ojeadores ----------
function vistaCantera() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  // cantera
  const p = el("div", "panel");
  let html = "<h2>Cantera propia</h2>" +
    "<p style='color:var(--tx2);font-size:.85rem;margin-bottom:10px'>Nivel de cantera: <b>" + c.instalaciones.cantera.nivel + "/10</b> · ojeadores: <b>nivel " + nivelOjeadores(c) + "/5</b>. Los canteranos que cumplan 18 años sin promocionar quedarán libres.</p>" +
    '<div class="tscroll"><table><tr><th>Nombre</th><th>Pos</th><th class="num">Edad</th><th class="num">Media</th><th class="num">Potencial</th><th></th></tr>';
  const ordenPosC = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
  const canteranos = c.cantera.map(id => JG.jugadores[id]).filter(Boolean)
    .sort((a, b) => ordenPosC[a.pos] - ordenPosC[b.pos] || b.mediaBase - a.mediaBase);
  for (const j of canteranos) {
    html += "<tr><td><b>" + esc(j.nombre) + "</b> 🎓</td><td><span class='tag " + j.pos + "'>" + j.pos + "</span></td>" +
      "<td class='num'>" + j.edad + "</td><td class='num'><span class='media " + medCls(j.mediaBase) + "'>" + j.mediaBase + "</span></td>" +
      "<td class='num'>" + j.potencial + "</td>" +
