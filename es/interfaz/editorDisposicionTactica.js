// Subvista Táctica: editor de posiciones por franjas/zonas.
// v15: cabecera de documentación
// Subvista Táctica: editor de POSICIONES por franjas/zonas; arrastrar una posición a otra zona reasigna su rol al dominante de esa zona.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - renderEditorDisposicionTactica: subvista Táctica: editor de posiciones por franjas/zonas.
function renderEditorDisposicionTactica(ctx) {

  const {
    UI, el, pintarTodo, sincronizarOnceV3, alineacion,
    huecosDelClub, clamp, guardarTacticaPersonalizada,
    MENTALIDADES_V3, NIVEL_TXT, PRESIONES_V3, LINEAS_DEF,
    ANCHURAS, RITMOS, ESTILOS_JUEGO, FORMACIONES,
    c, frag, p, opciones, opcionesLista, rolNombre
  } = ctx;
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
      [[0,0,25,20,"EI"],[0,25,50,20,"DC"],[0,75,25,20,"ED"],[20,0,20,20,"MI"],[20,20,30,20,"MCO"],[20,50,30,20,"MP"],[20,80,20,20,"MD"],[40,0,20,20,"MI"],[40,20,30,20,"MCD"],[40,50,30,20,"MC"],[40,80,20,20,"MD"],[60,0,25,22,"LI"],[60,25,50,22,"DFC"],[60,75,25,22,"LD"],[82,0,100,18,"POR"]].map(([tp,l,w,h,txt],i)=>(`<div class="zonatac" style="top:${tp}%;left:${l}%;width:${w}%;height:${h}%${tp>0?";border-top:1px dashed rgba(255,255,255,.16)":""}${txt!=="POR"&&l+w<100?";border-right:1px dashed rgba(255,255,255,.16)":""}">${txt}</div>`)).join("") +
      "</div></div>" +
      '<p style="color:var(--tx2);font-size:.78rem;margin-top:8px">Franjas: defensa · mediocampo · creación · ataque. Al soltar una posición dentro de una franja se reasigna al rol típico de esa zona.</p>';
    // pintar los huecos (solo el rol, sin jugador) — efectivos: si hay
    // posiciones editadas se muestran esas (huecosCustom)
    const campoEd = p.querySelector("#campoEditorTact");
    const ROL_TXT={ por: "POR", ld: "LD", li: "LI", dfc: "DFC", mcd: "MCD", mc: "MC", mi: "MI", md: "MD", mco: "MCO", mp: "MP", ei: "EI", ed: "ED", dc: "DC" };
    const huecosEd = huecosDelClub(c);
    huecosEd.forEach((h, i) => {
      const d = el("div", "huedit");
      d.style.left = h.x + "%";
      d.style.top = (100 - h.y) + "%";
      d.dataset.ix = i;
      d.style.touchAction = "none";
      d.innerHTML = '<span class="dot2">' + (ROL_TXT[h.rol] || h.rol.toUpperCase()) + "</span>";
      d.title = (rolNombre[h.rol] || h.rol) + " — arrastra a otra zona";
      campoEd.appendChild(d);
    });
      const aplicarHuecoEn = (ix, clientX, clientY) => {
          if (ix == null || Number.isNaN(ix)) return;
          const rect = campoEd.getBoundingClientRect();
          if (!rect.width || !rect.height) return;
          const x = clamp(((clientX - rect.left) / rect.width) * 100, 4, 96);
          const yVis = clamp(((clientY - rect.top) / rect.height) * 100, 4, 96);
          const yLog = 100 - yVis;
          const rolDeZona = yVis < 20 ? (x < 25 ? "ei" : x > 75 ? "ed" : "dc")
            : yVis < 40 ? (x < 20 ? "mi" : x > 80 ? "md" : (x < 50 ? "mco" : "mp"))
            : yVis < 60 ? (x < 20 ? "mi" : x > 80 ? "md" : (x < 50 ? "mcd" : "mc"))
            : yVis < 82 ? (x < 25 ? "li" : x > 75 ? "ld" : "dfc")
            : "por";
          const huecos = huecosDelClub(c).slice();
          huecos[ix] = { x: Math.round(x), y: Math.round(yLog), rol: rolDeZona };
          guardarTacticaPersonalizada(c, huecos);
          pintarTodo();
        };

      let ptrIx = null;
      let ptrId = null;
      let ptrMoved = false;
      let ptrStartX = 0;
      let ptrStartY = 0;
      let ptrEl = null;

      const limpiarPointer = () => {
        const moved = ptrMoved;
        ptrIx = null;
        ptrId = null;
        ptrMoved = false;
        ptrEl = null;
        return moved;
      };

      const onDocMove = e => {
        if (ptrIx === null || e.pointerId !== ptrId || !ptrEl) return;
        const rect = campoEd.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const dx = e.clientX - ptrStartX;
        const dy = e.clientY - ptrStartY;
        if (!ptrMoved && Math.hypot(dx, dy) < 3) return;
        ptrMoved = true;
        const x = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96);
        const y = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96);
        ptrEl.style.left = x + "%";
        ptrEl.style.top = y + "%";
        e.preventDefault();
      };

      const onDocUp = e => {
        if (ptrIx === null || e.pointerId !== ptrId) return;
        document.removeEventListener("pointermove", onDocMove);
        document.removeEventListener("pointerup", onDocUp);
        document.removeEventListener("pointercancel", onDocCancel);
        const ix = ptrIx;
        const moved = limpiarPointer();
        if (moved) aplicarHuecoEn(ix, e.clientX, e.clientY);
      };

      const onDocCancel = e => {
        if (ptrIx === null || e.pointerId !== ptrId) return;
        document.removeEventListener("pointermove", onDocMove);
        document.removeEventListener("pointerup", onDocUp);
        document.removeEventListener("pointercancel", onDocCancel);
        const moved = limpiarPointer();
        if (moved) pintarTodo();
      };

      campoEd.querySelectorAll(".huedit").forEach(hd => {
        hd.addEventListener("pointerdown", e => {
          if (!e.isPrimary || ptrIx !== null) return;
          if (e.pointerType === "mouse" && e.button !== 0) return;
          ptrIx = Number(hd.dataset.ix);
          ptrId = e.pointerId;
          ptrMoved = false;
          ptrStartX = e.clientX;
          ptrStartY = e.clientY;
          ptrEl = hd;
          e.preventDefault();
          document.addEventListener("pointermove", onDocMove, { passive: false });
          document.addEventListener("pointerup", onDocUp);
          document.addEventListener("pointercancel", onDocCancel);
        });
      });

    p.querySelector("#selFormacion").onchange = e => {
      c.tactica.formacion = e.target.value;
      c.tactica.huecosCustom = null;   // cambiar formación descarta las posiciones editadas
      sincronizarOnceV3(c, alineacion(c).once.slice());
      pintarTodo();
    };
    frag.appendChild(p);
    // selects tácticos comunes (mentalidad etc.)
    const p2 = el("div", "panel");
    p2.innerHTML = "<h3>Instrucciones de equipo</h3>" +
      '<div class="tactsel">' +
      '<label>Mentalidad<br><select id="selMentalidad">' + opcionesLista(MENTALIDADES_V3, c.tactica.mentalidad, NIVEL_TXT) + "</select></label>" +
      '<label>Presión<br><select id="selPresion">' + opcionesLista(PRESIONES_V3, c.tactica.presion, NIVEL_TXT) + "</select></label>" +
      '<label>Línea defensiva<br><select id="selLinea">' + opcionesLista(LINEAS_DEF, c.tactica.lineaDefensiva, NIVEL_TXT) + "</select></label>" +
      '<label>Anchura<br><select id="selAnchura">' + opcionesLista(ANCHURAS, c.tactica.anchura, NIVEL_TXT) + "</select></label>" +
      '<label>Ritmo<br><select id="selRitmo">' + opcionesLista(RITMOS, c.tactica.ritmo, NIVEL_TXT) + "</select></label>" +
      '<label>Estilo de juego<br><select id="selEstilo">' + opcionesLista(ESTILOS_JUEGO, c.tactica.estilo, NIVEL_TXT) + "</select></label>" +
      "</div>";
    frag.appendChild(p2);
    p2.querySelector("#selMentalidad").onchange = e => { c.tactica.mentalidad = e.target.value; pintarTodo(); };
    p2.querySelector("#selPresion").onchange = e => { c.tactica.presion = e.target.value; pintarTodo(); };
    p2.querySelector("#selLinea").onchange = e => { c.tactica.lineaDefensiva = e.target.value; pintarTodo(); };
    p2.querySelector("#selAnchura").onchange = e => { c.tactica.anchura = e.target.value; pintarTodo(); };
    p2.querySelector("#selRitmo").onchange = e => { c.tactica.ritmo = e.target.value; pintarTodo(); };
    p2.querySelector("#selEstilo").onchange = e => { c.tactica.estilo = e.target.value; pintarTodo(); };
    // (si hay táctica personalizada, mostrar aviso)
    if (c.tactica.huecosCustom && c.tactica.huecosCustom.length) {
      const av = el("div", "msg ok");
      av.innerHTML = "✅ Usando <b>posiciones personalizadas</b> (" + c.tactica.huecosCustom.length + " huecos guardados). El motor usa exactamente estas coordenadas y roles. <button class='btn small sec' id='btnResetHuecos'>Volver a la formación estándar</button>";
      frag.insertBefore(av, p2);
      av.querySelector("#btnResetHuecos").onclick = () => { c.tactica.huecosCustom = null; pintarTodo(); };
    }
    // botones de cambio de subapartado
    const tabA2 = p.querySelector("#tabAlin"), tabT2 = p.querySelector("#tabTacticaEd");
    if (tabA2) tabA2.onclick = () => { UI.tacticaModo = "alineacion"; pintarTodo(); };
    if (tabT2) tabT2.onclick = () => { UI.tacticaModo = "tacticajson"; pintarTodo(); };
    return frag;
}

export { renderEditorDisposicionTactica };
