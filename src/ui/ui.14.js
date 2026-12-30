  if (!JG.prensa.periodistas) { try { prensaInit(); } catch (e) { /* inicialización perezosa */ } }
  if (!JG.prensa.rumores) JG.prensa.rumores = [];
  for (const j of Object.values(JG.jugadores)) {
    if (j._precioEndurecido == null) j._precioEndurecido = 1;
    if (j._extraSalario == null) j._extraSalario = 0;
  }
}
function cargarPartida() {
  try {
    const raw = localStorage.getItem("managerFE");
    if (!raw) return false;
    const data = JSON.parse(raw);
    if (!data || !data.JG || !data.JG.clubes) return false;
    if (data.version === "1.2") { localStorage.removeItem("managerFE"); return false; }   // incompatible
    aplicarDatosPartida(data);
    return true;
  } catch (e) { return false; }
}
// v2.7: carga asíncrona desde IndexedDB (más reciente que localStorage)
function cargarPartidaIDB() {
  return idbDB().then((db) => {
    if (!db) return false;
    return new Promise((res) => {
      try {
        const rq = db.transaction("saves", "readonly").objectStore("saves").get("principal");
        rq.onsuccess = () => {
          const raw = rq.result;
          if (!raw) return res(false);
          try {
            const data = JSON.parse(raw);
            if (data && data.JG && data.JG.clubes) {
              aplicarDatosPartida(data);
              return res(true);
            }
          } catch (e) { }
          res(false);
        };
        rq.onerror = () => res(false);
      } catch (e) { res(false); }
    });
  });
}
// v2.7: reconstruir un jugador esqueletizado por el guardado mínimo
// v2.8 AUD-008: si el esqueleto conserva attrs/personalidad (ver
// compactarJGParaGuardado), se usan; el 55 genérico solo aplica cuando el
// dato no existía de verdad (nunca degrada a un jugador real).
function rehidratarJugador(j) {
  const base = { ritmo: 60, energia: 100, moral: 5, moralPct: 50, confianza: 50, forma: 50,
    pj: 0, minutos: 0, goles: 0, asist: 0, tarjetasA: 0, tarjetasR: 0, lesionDias: 0,
    sancionPartidos: 0, notas: [], golesTemporadaAnterior: null, _grlBase: j.mediaBase,
    attrs: null, personalidad: null };
  for (const k of Object.keys(base)) {
    if (j[k] == null) j[k] = base[k];
  }
  if (!j.attrs) {
    // attrs derivados de la media real (no un 55 plano): variación por posición
    const m = j.mediaBase != null ? j.mediaBase : 55;
    const esp = { POR: { def: 8, tir: -12 }, DFC: { def: 8, tir: -8 }, LD: { pac: 5, tir: -6 }, LI: { pac: 5, tir: -6 },
      MCD: { def: 6, tir: -5 }, MC: {}, MP: { pas: 6, def: -6 }, EI: { pac: 6, def: -8 }, ED: { pac: 6, def: -8 }, DC: { tir: 7, def: -10 } }[j.pos] || {};
    j.attrs = {
      pac: Math.round(clamp(m + (esp.pac || 0), 30, 95)),
      tir: Math.round(clamp(m + (esp.tir || 0), 30, 95)),
      pas: Math.round(clamp(m + (esp.pas || 0), 30, 95)),
      reg: Math.round(clamp(m + (esp.reg || 0), 30, 95)),
      def: Math.round(clamp(m + (esp.def || 0), 30, 95)),
      fis: Math.round(clamp(m + (esp.fis || 0), 30, 95)),
    };
  }
  if (j.personalidad == null) personalidadDe(j);
  return j;
}
// migración v1.x → v2.0: rellena lo nuevo sin perder el progreso
function migrarPartidaV2() {
  for (const j of Object.values(JG.jugadores)) {
    // indicadores v2.1
    if (j.moralPct == null) j.moralPct = Math.round(clamp((j.moral != null ? j.moral : 5) * 10, 0, 100));
    if (j.confianza == null) j.confianza = clamp(50 + (j.forma != null ? (j.forma - 50) * 0.5 : 0), 5, 95);
    if (j.ritmoComp == null) j.ritmoComp = j.pj > 3 ? 70 : 45;
    if (j._grlBase == null) j._grlBase = j.mediaBase;
    if (j.personalidad == null) personalidadDe(j);
  }
  for (const c of Object.values(JG.clubes)) {
    if (!c.entrenador) c.entrenador = nuevoEntrenador(c.nivel);
    if (c.capitan == null) elegirCapitanes(c);
    // filiales globales para quien no tenga (nivel 1-3)
    if ((c.nivel <= 3) && !c.filialId && !c.filialDe) {
      const nombreFil = (c.nombre.length > 18 ? c.nombre.split(" ")[0] : c.nombre) + " B";
      let nFinal = nombreFil, k = 2;
      while (Object.values(JG.clubes).some(x => x.nombre === nFinal)) nFinal = nombreFil + " " + (k++);
      const def = [nFinal, c.ciudad, "Ciudad Deportiva " + c.nombre.split(" ")[0], 3, 1, Math.max(50, c.fuerza - 14), c.nombre, c.ccaa];
      const fil = nuevoClub(def, c.nivel === 1 ? "R1G1" : "R2G1");
      fil.inventado = true;
      fil.plantillaGenerada = true;
      fil.soloGestion = true;
      fil.nivel = c.nivel + 2;
      generarPlantilla(fil, 18);
      generarCantera(fil, 8);
      c.filialId = fil.id;
    }
  }
}

// ---------- eventos ----------
function iniciarEventos() {
  $("inpBuscar").oninput = pintarInicio;
  $("chkInventado").onchange = e => { $("boxInventado").style.display = e.target.checked ? "block" : "none"; };
  $("btnEmpezar").onclick = iniciarPartida;
  // v3.2: botón único de avance — decide según el día (¿hoy juego?)
  $("btnAvanzarUnico").onclick = () => {
    if (miPartidoHoyPendiente()) jugarMiPartidoUI();
    else avanzarDiaUI();
  };
  $("btnFinTemp").onclick = finTemporadaUI;
  $("modal").onclick = e => { if (e.target === $("modal")) cerrarModal(); };
  document.addEventListener("keydown", e => { if (e.key === "Escape") cerrarModal(); });
}

// ---------- arranque ----------
(function arranque() {
  iniciarEventos();
  const arranqueConPartida = () => {
    $("pantallaInicio").style.display = "none";
    $("pantallaJuego").style.display = "block";
    UI.pestana = "resumen";
    pintarMenu();
    pintarTodo();
  };
  // v2.7: IndexedDB primero (partida más reciente), luego localStorage
  cargarPartidaIDB().then((ok) => {
    if (ok) { arranqueConPartida(); return; }
    if (cargarPartida()) { arranqueConPartida(); return; }
    pintarInicio();
  });
})();

// ---------- VISTA: entrenamientos (v1.4) ----------
function vistaEntrenamientos() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  // modo global (legado) + focos individuales
  const opcionesFoco = FOCOS_ENTRENO.map(f => '<option value="' + f.id + '">' + f.nombre + " — " + esc(f.desc) + "</option>").join("");
  let html = "<h2>Entrenamientos</h2>" +
    '<div class="msg info">Asigna un <b>foco de entrenamiento individual</b> a cada jugador. Los focos de cualidad (físico, técnico, defensivo, ofensivo) mejoran atributos poco a poco hasta su potencial y consumen energía; la <b>puesta a punto</b> sube el estado de forma; la <b>recuperación</b> repone energía extra. La forma también sube jugando partidos buenos y baja con las lesiones.</div>' +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin:10px 0;align-items:flex-end">' +
    '<label style="font-size:.8rem;color:var(--tx2)">Ritmo general del equipo<br><select id="selEntrenoGlobal">' +
    '<option value="suave"' + (c.entrenamiento === "suave" ? " selected" : "") + ">Suave (más recuperación)</option>" +
    '<option value="equilibrado"' + (c.entrenamiento === "equilibrado" ? " selected" : "") + ">Equilibrado</option>" +
    '<option value="intenso"' + (c.entrenamiento === "intenso" ? " selected" : "") + ">Intenso (más progresión, más desgaste)</option>" +
    "</select></label>" +
    // v2.1 A17: foco colectivo
    '<label style="font-size:.8rem;color:var(--tx2)">Foco colectivo<br><select id="selFocoColectivo">' +
    '<option value="">— Elegir foco —</option>' +
    FOCOS_ENTRENO.map(f => '<option value="' + f.id + '">' + f.nombre + "</option>").join("") +
    "</select></label>" +
    '<button class="btn small" id="btnFocoTodos">Aplicar a TODOS</button>' +
    '<button class="btn small" id="btnFocoTitulares">Solo TITULARES</button>' +
    '<button class="btn small" id="btnFocoSuplentes">Solo SUPLENTES</button></div>' +
    '<div class="tscroll"><table><tr><th>Jugador</th><th>Pos</th><th class="num">Edad</th><th class="num" title="Media efectiva hoy (energía, forma, moral)">OVR</th><th class="num">Pot.</th><th class="num">Energía</th><th class="num">Forma</th><th class="num">Moral</th><th class="num">Ritmo</th><th class="num">Conf.</th><th>Estado</th><th>Foco de entrenamiento</th></tr>';
  const ordenPos = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
  const jugadores = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null)
    .sort((a, b) => ordenPos[a.pos] - ordenPos[b.pos] || b.mediaBase - a.mediaBase);
  for (const j of jugadores) {
    html += '<tr class="jrow" data-jid="' + j.id + '"><td><b>' + esc(j.nombre) + "</b></td>" +
      '<td><span class="tag ' + j.pos + '">' + j.pos + "</span></td>" +
      "<td class='num'>" + j.edad + "</td>" +
      '<td class="num"><span class="media ' + medCls(j.mediaBase) + '">' + j.mediaBase + "</span></td>" +
      "<td class='num'>" + j.potencial + "</td>" +
      '<td class="num">' + energiaTxt(j) + "</td>" +
      '<td class="num">' + formaTxt(j) + "</td>" +
      '<td class="num">' + moralTxt(j) + "</td>" +
      '<td class="num">' + pctTxt(j.ritmoComp, 45) + "</td>" +
      '<td class="num">' + pctTxt(j.confianza, 45) + "</td>" +
      "<td>" + estadoJugador(j) + "</td>" +
      '<td><select class="selFoco" data-jid="' + j.id + '">' + opcionesFoco + "</select></td></tr>";
  }
  html += "</table></div>";
  p.innerHTML = html;
  frag.appendChild(p);
  // eventos
  p.querySelector("#selEntrenoGlobal").onchange = e => { c.entrenamiento = e.target.value; pintarTodo(); };
  // v2.1 A17: aplicar foco colectivo
  const aplicarColectivo = (grupo) => {
    const foco = p.querySelector("#selFocoColectivo").value;
    if (!foco) { alerta("bad", "Elige primero un foco colectivo."); return; }
    const jugadores = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null);
    let n = 0;
    for (const j of jugadores) {
      const esTitular = j.energia < 92 || j._ultimoPartidoDia === JG.dia || (j.pj > 3 && j.minutos / j.pj >= 60 && j._ultimoPartidoDia != null && JG.dia - j._ultimoPartidoDia <= 7);
      if (grupo === "titulares" && !esTitular) continue;
      if (grupo === "suplentes" && esTitular) continue;
      j.entreno = foco; n++;
    }
    alerta("ok", "Foco " + foco + " aplicado a " + n + " jugador(es).");
    pintarTodo();
  };
