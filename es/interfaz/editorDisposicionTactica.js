// Subvista Táctica: editor de posiciones por franjas/zonas.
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
      [["0,0,25,18","LI"],["0,25,50,18","POR / DFC"],["0,75,25,18","LD"],["18,0,22,26","CAR / II"],["18,22,56,26","MEDIOCAMPO · MCD/MC"],["18,78,22,26","CAR / ID"],["44,0,24,30","BI"],["44,24,52,30","CREACIÓN · ORG/MP"],["44,76,24,30","BD"],["74,0,28,26","EI"],["74,28,44,26","ATAQUE · DC"],["74,72,28,26","ED"]].map(([g,t],i)=>{const[tp,l,w,h]=g.split(",");return`<div class="zonatac" style="top:${tp}%;left:${l}%;width:${w}%;height:${h}%${i%3<2?";border-right:1px dashed rgba(255,255,255,.16)":""}">${t}</div>`;}).join("")+
      "</div></div>" +
      '<p style="color:var(--tx2);font-size:.78rem;margin-top:8px">Franjas: defensa · mediocampo · creación · ataque. Al soltar una posición dentro de una franja se reasigna al rol típico de esa zona.</p>';
    // pintar los huecos (solo el rol, sin jugador) — efectivos: si hay
    // posiciones editadas se muestran esas (huecosCustom)
    const campoEd = p.querySelector("#campoEditorTact");
    const ROL_TXT={por:"POR",lib:"POR-L",ld:"LD",li:"LI",dfc:"DFC",dfcLib:"L",carr:"CAR",mcd:"MCD",mc:"MC",box:"INT",org:"ORG",mp:"MP",ei:"EI",ed:"ED",dc:"DC",seg:"SD"};
    const huecosEd = huecosDelClub(c);
    huecosEd.forEach((h, i) => {
      const d = el("div", "huedit");
      d.style.left = h.x + "%";
      d.style.top = h.y + "%";
      d.dataset.ix = i;
      d.draggable = true;
      d.innerHTML = '<span class="dot2">' + (ROL_TXT[h.rol] || h.rol.toUpperCase()) + "</span>";
      d.title = (rolNombre[h.rol] || h.rol) + " — arrastra a otra zona";
      campoEd.appendChild(d);
    });
        const aplicarHuecoEn = (ix, clientX, clientY) => {
      if (ix == null || Number.isNaN(ix)) return;
      const rect = campoEd.getBoundingClientRect();
      if (!rect.width || !rect.height) return;
      const x = clamp(((clientX - rect.left) / rect.width) * 100, 4, 96);
      const y = clamp(((clientY - rect.top) / rect.height) * 100, 4, 96);
      const rolDeZona = y < 18 ? (Math.abs(x - 50) > 30 ? (x < 50 ? "li" : "ld") : "dfc")
        : y < 44 ? (Math.abs(x - 50) > 30 ? (x < 50 ? "ei" : "ed") : (y < 30 ? "mcd" : "mc"))
        : y < 74 ? (Math.abs(x - 50) > 30 ? (x < 50 ? "ei" : "ed") : (y < 60 ? "org" : "mp"))
        : (Math.abs(x - 50) > 30 ? (x < 50 ? "ei" : "ed") : (y < 84 ? "seg" : "dc"));
      const huecos = huecosDelClub(c).slice();
      huecos[ix] = { x: Math.round(x), y: Math.round(y), rol: rolDeZona };
      guardarTacticaPersonalizada(c, huecos);
      pintarTodo();
    };
    let ptrIx = null, ptrMoved = false;
    campoEd.querySelectorAll(".huedit").forEach(hd => {
      hd.addEventListener("pointerdown", e => {
        if (e.button !== 0) return;
        ptrIx = +hd.dataset.ix;
        ptrMoved = false;
        hd.setPointerCapture?.(e.pointerId);
      });
      hd.addEventListener("pointermove", e => {
        if (ptrIx !== +hd.dataset.ix) return;
        ptrMoved = true;
        const rect = campoEd.getBoundingClientRect();
        hd.style.left = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96) + "%";
        hd.style.top = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96) + "%";
      });
      hd.addEventListener("pointerup", e => {
        if (ptrIx !== +hd.dataset.ix) return;
        const ix = ptrIx;
        const moved = ptrMoved;
        ptrIx = null;
        ptrMoved = false;
        if (moved) aplicarHuecoEn(ix, e.clientX, e.clientY);
      });
    });
    let dragIx = null;
    campoEd.querySelectorAll(".huedit").forEach(hd => {
      hd.addEventListener("dragstart", e => { dragIx = +hd.dataset.ix; e.dataTransfer.setData("text/plain", "" + dragIx); });
    });
    let _zonaActiva = null;
    const _limpiarZonas = () => campoEd.querySelectorAll('.zonatac').forEach(z => { z.style.background = ''; z.style.outline = ''; });
    campoEd.ondragenter = e => e.preventDefault();
    campoEd.ondragover = e => {
      e.preventDefault();
      const rect = campoEd.getBoundingClientRect();
      const xp = ((e.clientX - rect.left) / rect.width) * 100;
      const yp = ((e.clientY - rect.top) / rect.height) * 100;
      const clave = (yp < 18 ? 'def' : yp < 44 ? 'med' : yp < 74 ? 'cre' : 'ata') + ':' + (xp < 26 ? 'i' : xp > 74 ? 'd' : 'c');
      if (clave !== _zonaActiva) {
        _zonaActiva = clave;
        _limpiarZonas();
        const zs = campoEd.querySelectorAll('.zonatac');
        const idx = (yp < 18 ? 0 : yp < 44 ? 3 : yp < 74 ? 6 : 9) + (xp < 25 ? 0 : xp > 75 ? 2 : 1);
        if (zs[idx]) { zs[idx].style.background = 'rgba(250,204,21,.16)'; zs[idx].style.outline = '1px solid rgba(250,204,21,.65)'; }
      }
    };
    campoEd.ondragleave = () => { _zonaActiva = null; _limpiarZonas(); };
    campoEd.ondrop = e => {
      e.preventDefault();
      if (dragIx == null) return;
      const ix=dragIx;dragIx=null;mover(ix,e.clientX,e.clientY);
    };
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
