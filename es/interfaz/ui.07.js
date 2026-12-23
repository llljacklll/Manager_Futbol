// FASES 3-5 — ui.js (8/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
import { $, UI, el, esc, estadoJugador } from "./ui.00.js";
import { pintarTodo } from "./ui.01.js";
import { dragJid, opcionesLista, sincronizarOnceV3 } from "./ui.06.js";
import { borrarOnceManual, cargarOnceGuardado, entrarAlOnce, guardarOnceManual, guardarTacticaPersonalizada, habilitarDrag, intercambiar, soltarEnCampo, toggleEditarTactica } from "./ui.08.js";
import { ANCHURAS, ESTILOS_JUEGO, LINEAS_DEF, MENTALIDADES_V3, NIVEL_TXT, PRESIONES_V3, RITMOS, ROL_POS, alineacion, factorPosicion, huecosDelClub, obtenerHuecosFormacion } from "../futbol/index.js";
import { JG, POS_LINEA, clamp, clubUsuario, disponible, mediaEfectiva } from "../core/index.js";
import { FOCOS_ENTRENO, FORMACIONES } from "../temporada/index.js";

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
  const rolNombre = { por: "Portero", lib: "Libre", ld: "Lateral dcho", li: "Lateral izq", dfc: "Central", dfcLib: "Líbero", carr: "Carrilero", mcd: "Pivote", mc: "Mediocentro", box: "Interior", org: "Organizador", mp: "Mediapunta", ei: "Extremo izq", ed: "Extremo dcho", dc: "Delantero centro", seg: "Segundo delantero" };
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
      '<div class="zonatac" style="top:0;left:0;width:25%;height:18%;border-right:1px dashed rgba(255,255,255,.16)">LI</div>' +
      '<div class="zonatac" style="top:0;left:25%;width:50%;height:18%;border-right:1px dashed rgba(255,255,255,.16)">DEFENSA · DFC</div>' +
      '<div class="zonatac" style="top:0;left:75%;width:25%;height:18%">LD</div>' +
      '<div class="zonatac" style="top:18%;left:0;width:22%;height:26%;border-right:1px dashed rgba(255,255,255,.16)">CAR / II</div>' +
      '<div class="zonatac" style="top:18%;left:22%;width:56%;height:26%;border-right:1px dashed rgba(255,255,255,.16)">MEDIOCAMPO · MCD/MC</div>' +
      '<div class="zonatac" style="top:18%;left:78%;width:22%;height:26%">CAR / ID</div>' +
      '<div class="zonatac" style="top:44%;left:0;width:24%;height:30%;border-right:1px dashed rgba(255,255,255,.16)">BI</div>' +
      '<div class="zonatac" style="top:44%;left:24%;width:52%;height:30%;border-right:1px dashed rgba(255,255,255,.16)">CREACIÓN · ORG/MP</div>' +
      '<div class="zonatac" style="top:44%;left:76%;width:24%;height:30%">BD</div>' +
      '<div class="zonatac" style="top:74%;left:0;width:28%;height:26%;border-right:1px dashed rgba(255,255,255,.18)">EI</div>' +
      '<div class="zonatac" style="top:74%;left:28%;width:44%;height:26%;border-right:1px dashed rgba(255,255,255,.18)">DC</div>' +
      '<div class="zonatac" style="top:74%;left:72%;width:28%;height:26%">ED</div>' +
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
      d.draggable = true;
      d.innerHTML = '<span class="dot2">' + ({ por: "POR", lib: "POR-L", ld: "LD", li: "LI", dfc: "DFC", dfcLib: "L", carr: "CAR", mcd: "MCD", mc: "MC", box: "INT", org: "ORG", mp: "MP", ei: "EI", ed: "ED", dc: "DC", seg: "SD" }[h.rol] || h.rol.toUpperCase()) + "</span>";
      d.title = (rolNombre[h.rol] || h.rol) + " — arrastra a otra zona";
      campoEd.appendChild(d);
    });
    let dragIx = null;
    campoEd.querySelectorAll(".huedit").forEach(hd => {
      hd.addEventListener("dragstart", e => { dragIx = +hd.dataset.ix; e.dataTransfer.setData("text/plain", "" + dragIx); });
    });
    let _zonaActiva = null;
    const _limpiarZonas = () => campoEd.querySelectorAll('.zonatac').forEach(z => { z.style.background = ''; z.style.outline = ''; });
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
      const rect = campoEd.getBoundingClientRect();
      const x = clamp(((e.clientX - rect.left) / rect.width) * 100, 4, 96);
      const y = clamp(((e.clientY - rect.top) / rect.height) * 100, 4, 96);
      // rol dominante de la zona donde se suelta
      const rolDeZona = y < 18 ? (Math.abs(x - 50) > 30 ? (x < 50 ? "li" : "ld") : "dfc")
        : y < 44 ? (Math.abs(x - 50) > 30 ? (x < 50 ? "ei" : "ed") : (y < 30 ? "mcd" : "mc"))
        : y < 74 ? (Math.abs(x - 50) > 30 ? (x < 50 ? "ei" : "ed") : (y < 60 ? "org" : "mp"))
        : (Math.abs(x - 50) > 30 ? (x < 50 ? "ei" : "ed") : (y < 84 ? "seg" : "dc"));
      const huecos = huecosDelClub(c).slice();
      huecos[dragIx] = { x: Math.round(x), y: Math.round(y), rol: rolDeZona };
      guardarTacticaPersonalizada(c, huecos);
      dragIx = null;
      pintarTodo();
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

export { vistaTactica };
