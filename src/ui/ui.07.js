      '<div class="msg info">Edita la <b>disposición de posiciones</b> sobre el campo: arrastra cada posición a otra zona y, al soltarla, se convierte en la posición dominante de esa zona. No hay nombres ni medias — eso va en <b>Alineación</b>. El resto de instrucciones (formación base, mentalidad, presión…) están debajo.</div>' +
      '<div class="tactsel" style="margin-top:10px">' +
      '<label>Formación base<br><select id="selFormacion">' + opciones(FORMACIONES, c.tactica.formacion) + "</select></label></div>" +
      '<div class="tactwrap"><div class="campo2" id="campoEditorTact" style="cursor:crosshair">' +
      '<div class="c2linea c2medio"></div><div class="c2circulo"></div>' +
      '<div class="c2area c2arSup"></div><div class="c2area c2arInf"></div>' +
      '<div class="c2areaCh c2arChSup"></div><div class="c2areaCh c2arChInf"></div><div class="c2punto"></div>' +
      '<div class="zonatac" style="top:0;height:18%">DEFENSA</div>' +
      '<div class="zonatac" style="top:18%;height:26%">MEDIOCAMPO</div>' +
      '<div class="zonatac" style="top:44%;height:30%">CREACIÓN</div>' +
      '<div class="zonatac" style="top:74%;height:26%">ATAQUE</div>' +
      "</div></div>" +
      '<p style="color:var(--tx2);font-size:.78rem;margin-top:8px">Franjas: defensa · mediocampo · creación · ataque. Al soltar una posición dentro de una franja se reasigna al rol típico de esa zona.</p>';
    // pintar los huecos (solo el rol, sin jugador) — efectivos: si hay
    // posiciones editadas se muestran esas (huecosCustom)
    const campoEd = p.querySelector("#campoEditorTact");
    const huecosEd = huecosDelClub(c);
    huecosEd.forEach((h, i) => {
      const d = el("div", "huedit");
      d.style.left = h.x + "%";
      d.style.top = h.y + "%";
      d.dataset.ix = i;
      d.style.touchAction = "none";
      d.innerHTML = '<span class="dot2">' + ({ por: "POR", lib: "POR-L", ld: "LD", li: "LI", dfc: "DFC", dfcLib: "L", carr: "CAR", mcd: "MCD", mc: "MC", box: "INT", org: "ORG", mp: "MP", ei: "EI", ed: "ED", dc: "DC", seg: "SD" }[h.rol] || h.rol.toUpperCase()) + "</span>";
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

      let ptrIx = null;
      let ptrId = null;
      let ptrMoved = false;
      let ptrStartX = 0;
      let ptrStartY = 0;

      const limpiarPointer = () => {
        const moved = ptrMoved;
        ptrIx = null;
        ptrId = null;
        ptrMoved = false;
        return moved;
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
          e.preventDefault();

          try {
            hd.setPointerCapture(e.pointerId);
          } catch (_) {
            limpiarPointer();
          }
        });

        hd.addEventListener("pointermove", e => {
          if (ptrIx !== Number(hd.dataset.ix) || ptrId !== e.pointerId) return;

          const rect = campoEd.getBoundingClientRect();
          if (!rect.width || !rect.height) return;

          const dx = e.clientX - ptrStartX;
          const dy = e.clientY - ptrStartY;
          if (!ptrMoved && Math.sqrt(dx * dx + dy * dy) < 3) return;

          ptrMoved = true;
          const x = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96);
          const y = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96);
          hd.style.left = x + "%";
          hd.style.top = y + "%";
          e.preventDefault();
        });

        hd.addEventListener("pointerup", e => {
          if (ptrIx !== Number(hd.dataset.ix) || ptrId !== e.pointerId) return;
          const ix = ptrIx;
          const moved = limpiarPointer();
          if (moved) aplicarHuecoEn(ix, e.clientX, e.clientY);
        });

        const cancelarPointer = e => {
          if (ptrIx !== Number(hd.dataset.ix) || ptrId !== e.pointerId) return;
          const moved = limpiarPointer();
          if (moved) pintarTodo();
        };

        hd.addEventListener("pointercancel", cancelarPointer);
        hd.addEventListener("lostpointercapture", cancelarPointer);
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
    jug.innerHTML = '<div class="dot2' + (factor < 1 ? " dotwarn" : "") + '">' + Math.round(mediaEfectiva(j) * (repos ? 0.97 : 1)) + "</div>" +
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
    bj.addEventListener("dragstart", e => { dragJid = +bj.dataset.jid; e.dataTransfer.setData("text/plain", "" + dragJid); });
    bj.onclick = () => {
      const jid = +bj.dataset.jid;
      if (UI.selBanquillo === jid) { UI.selBanquillo = null; pintarTodo(); return; }
