// v15: cabecera de documentación
// Subvista Alineación: campo 2D con los 11 titulares en sus huecos v3 y banquillo de suplentes con toda la interacción (drag&drop, selección por toque, selects de formación e instrucciones).
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - renderAlineacionYBanquillo: subvista Alineación: campo 2D con 11 huecos v3 + banquillo (drag&drop).
function renderAlineacionYBanquillo(ctx) {

  const {
    $, UI, el, esc, estadoJugador, pintarTodo,
    getDragJid, setDragJid,
    sincronizarOnceV3, habilitarDrag, intercambiar,
    entrarAlOnce, soltarEnCampo,
    ROL_POS, alineacion, factorPosicion, obtenerHuecosFormacion,
    JG, POS_LINEA, clamp, disponible, mediaEfectiva,
    c, frag, p, alin
  } = ctx;
    frag.appendChild(p);

    // --- campo con los jugadores del once: cada jugador en su HUECO v3 ---
    // (las coordenadas del dibujo y del motor SON las mismas — AUD-TAC-001)
    const campo = p.querySelector("#campoTactica");
    const huecosV3 = alin.huecos || obtenerHuecosFormacion(c.tactica.formacion);
    const onceActual = alin.once.slice();
    UI._onceVista = onceActual;   // para el drag desde el banquillo
    onceActual.forEach((jid, i) => {
      const j = JG.jugadores[jid];
      if (!j) return;
      const base = huecosV3[i] ? { x: huecosV3[i].x, y: huecosV3[i].y } : { x: 50, y: 50 };
      const pos = base;
      const jug = el("div", "jug2");
      jug.style.left = pos.x + "%";
      jug.style.top = pos.y + "%";
      jug.dataset.jid = jid;
      jug.dataset.idx = i;
      const repos = alin.repos[jid];
      // v3: etiqueta = ROL del hueco (lo que el motor usará de verdad)
      const rolTxt = { por: "POR", lib: "POR-L", ld: "LD", li: "LI", dfc: "DFC", dfcLib: "L", carr: "CAR", mcd: "MCD", mc: "MC", box: "INT", org: "ORG", mp: "MP", ei: "EI", ed: "ED", dc: "DC", seg: "SD" }[huecosV3[i].rol] || huecosV3[i].rol.toUpperCase();
      const puesto = rolTxt;
      const factor = factorPosicion(j, ROL_POS[huecosV3[i].rol]);
      jug.title = j.nombre + " · " + j.pos + (j.posicionesAlt && j.posicionesAlt.length ? " / " + j.posicionesAlt.join(" / ") : "") +
        "\nRinde al " + Math.round(factor * 100) + "% como " + rolTxt +
        (repos ? "\n(reubicado: " + repos + ")" : "") + "\nEnergía " + Math.round(j.energia) + "% · Forma " + Math.round(j.forma || 50) + "%";
      const mediaPos = Math.round(mediaEfectiva(j) * factor);
      jug.innerHTML = '<div class="dot2' + (factor < 1 ? " dotwarn" : "") + '">' + mediaPos + "</div>" +
        '<span class="jpuesto">' + esc(puesto) + "</span><span>" + esc(j.nombre.split(" ").slice(-1)[0]) + "</span>";
      if (factor < 0.95) jug.classList.add("fueraPuesto");
      habilitarDrag(jug, true);
      campo.appendChild(jug);
    });
    // --- banquillo (columna izquierda) ---
    const banco = p.querySelector("#banquilloTactica");
    const enOnce = new Set(onceActual);
    const suplentes = c.plantilla.map(id => JG.jugadores[id])
      .filter(j => j && j.cedidoA == null && disponible(j) && !enOnce.has(j.id))
      .sort((a, b) => POS_LINEA[a.pos] - POS_LINEA[b.pos] || mediaEfectiva(b) - mediaEfectiva(a));
    let htmlB = '<div class="banqtitulo">Banquillo (' + suplentes.length + ")</div>";
    for (const j of suplentes) {
      htmlB += '<div class="banqjug' + (UI.selBanquillo === j.id ? " sel" : "") + '" draggable="true" data-jid="' + j.id + '" title="' + esc(j.nombre + " · " + j.pos + (j.posicionesAlt && j.posicionesAlt.length ? " / " + j.posicionesAlt.join(" / ") : "")) + '">' +
        '<span class="tag ' + j.pos + '">' + j.pos + "</span> <b>" + esc(j.nombre.split(" ").slice(-1)[0]) + '</b> <span class="num">' + Math.round(mediaEfectiva(j)) + "</span>" +
        '<span class="banqest">' + estadoJugador(j) + "</span></div>";
    }
    banco.innerHTML = htmlB;

    // ---- interacción ----
    banco.querySelectorAll(".banqjug").forEach(bj => {
      bj.addEventListener("dragstart", e => {
        const jid = +bj.dataset.jid;
        setDragJid(jid);
        e.dataTransfer.setData("text/plain", "" + jid);
      });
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
      if (getDragJid() == null) return;
      const rect = campo.getBoundingClientRect();
      const x = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96);
      const y = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96);
      soltarEnCampo(x, y, getDragJid(), onceActual);
      setDragJid(null);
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

export { renderAlineacionYBanquillo };
