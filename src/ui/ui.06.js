        [60,0,25,22,"LI"],[60,25,50,22,"DFC"],[60,75,25,22,"LD"],[82,0,100,18,"POR"]
      ].map(([tp,l,w,h,txt],i)=>{
        const bTop = tp>0 ? ";border-top:1px dashed rgba(255,255,255,.16)" : "";
        const bRight = (txt!=="POR" && l+w<100) ? ";border-right:1px dashed rgba(255,255,255,.16)" : "";
        return '<div class="zonatac" style="top:'+tp+'%;left:'+l+'%;width:'+w+'%;height:'+h+'%'+bTop+bRight+'>'+txt+'</div>';
      }).join("") +
      "</div></div>" +
      '<p style="color:var(--tx2);font-size:.78rem;margin-top:8px">Franjas (arriba→abajo): ataque · creación · mediocampo · defensa · portero. Al soltar una posición dentro de una franja se reasigna al rol típico de esa zona.</p>';
    // pintar los huecos (solo el rol, sin jugador) — efectivos: si hay
    // posiciones editadas se muestran esas (huecosCustom)
    const campoEd = p.querySelector("#campoEditorTact");
    const huecosEd = huecosDelClub(c);
    huecosEd.forEach((h, i) => {
      const d = el("div", "huedit");
      d.style.left = h.x + "%";
      d.style.top = (100 - h.y) + "%";
      d.dataset.ix = i;
      d.style.touchAction = "none";
      d.innerHTML = '<span class="dot2">' + ({ por: "POR", ld: "LD", li: "LI", dfc: "DFC", mcd: "MCD", mc: "MC", mi: "MI", md: "MD", mco: "MCO", mp: "MP", ei: "EI", ed: "ED", dc: "DC" }[h.rol] || h.rol.toUpperCase()) + "</span>";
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
            : yVis < 40 ? (x < 20 || x > 80 ? "mc" : "mp")
            : yVis < 60 ? (x >= 20 && x < 50 ? "mcd" : "mc")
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
    jug.style.top = (100 - pos.y) + "%";
    jug.dataset.jid = jid;
    jug.dataset.idx = i;
    const repos = alin.repos[jid];
    // v3: etiqueta = ROL del hueco (lo que el motor usará de verdad)
    const rolTxt = { por: "POR", ld: "LD", li: "LI", dfc: "DFC", mcd: "MCD", mc: "MC", mi: "MI", md: "MD", mco: "MCO", mp: "MP", ei: "EI", ed: "ED", dc: "DC" }[huecosV3[i].rol] || huecosV3[i].rol.toUpperCase();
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
