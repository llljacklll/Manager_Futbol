// FASES 3-5 — ui.js (8/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Vista principal de la pestaña táctica: monta el esqueleto (selects, campo, banquillo), arma el contexto con todas las dependencias y delega en la subvista Alineación o Táctica.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - vistaTactica: pantalla táctica: alineación drag&drop + editor de posiciones.
import { $, UI, el, esc, estadoJugador } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { getDragJid, setDragJid, opcionesLista, sincronizarOnceV3 } from "./formulariosJugadorYOnce.js";
import { borrarOnceManual, cargarOnceGuardado, entrarAlOnce, guardarOnceManual, guardarTacticaPersonalizada, habilitarDrag, intercambiar, soltarEnCampo, toggleEditarTactica } from "./gestionAlineacionYTacticas.js";
import { ANCHURAS, ESTILOS_JUEGO, LINEAS_DEF, MENTALIDADES_V3, NIVEL_TXT, PRESIONES_V3, RITMOS, ROL_POS, alineacion, factorPosicion, huecosDelClub, obtenerHuecosFormacion } from "../futbol/index.js";
import { JG, POS_LINEA, clamp, clubUsuario, disponible, mediaEfectiva } from "../core/index.js";
import { FOCOS_ENTRENO, FORMACIONES } from "../temporada/index.js";

import { renderEditorDisposicionTactica } from "./editorDisposicionTactica.js";
import { renderAlineacionYBanquillo } from "./alineacionYBanquillo.js";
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

  const contexto = {
    $, UI, el, esc, estadoJugador, pintarTodo,
    getDragJid, setDragJid,
    opcionesLista, sincronizarOnceV3,
    borrarOnceManual, cargarOnceGuardado, entrarAlOnce,
    guardarOnceManual, guardarTacticaPersonalizada,
    habilitarDrag, intercambiar, soltarEnCampo,
    ANCHURAS, ESTILOS_JUEGO, LINEAS_DEF, MENTALIDADES_V3,
    NIVEL_TXT, PRESIONES_V3, RITMOS, ROL_POS,
    alineacion, factorPosicion, huecosDelClub,
    obtenerHuecosFormacion,
    JG, POS_LINEA, clamp, clubUsuario, disponible,
    mediaEfectiva, FOCOS_ENTRENO, FORMACIONES,
    c, frag, p, opciones, alin, rolNombre
  };

  if (UI.tacticaModo === "tacticajson") {
    return renderEditorDisposicionTactica(contexto);
  }
  return renderAlineacionYBanquillo(contexto);
}

export { vistaTactica };
