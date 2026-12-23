// FASES 3-5 — ui.js (9/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Lógica de interacción de la pestaña táctica (sin pintar): táctica personalizada, once manual/automático, intercambios campo-banquillo y drag&drop.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - intercambiar: titular↔suplente ocupando el mismo hueco.
//   - entrarAlOnce: mete un jugador al once en el hueco más cercano.
//   - habilitarDrag: activa draggable e intercambia huecos al soltar.
//   - soltarEnCampo: suelta en coordenadas libres: hueco más cercano o entra al once.
//   - alertaTactica: mensaje en zona táctica.
import { $, UI, esc } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { getDragJid, setDragJid, sincronizarOnceV3 } from "./formulariosJugadorYOnce.js";
import { alerta } from "./vistaMercadoYAlertas.js";
import { JG, clubUsuario } from "../core/index.js"
import { alineacion } from "../futbol/index.js";;
;

const guardarTacticaPersonalizada = (club, huecos) => {
  club.tactica.huecosCustom = huecos.map(h => ({ x: h.x, y: h.y, rol: h.rol }));
  alerta("ok", "Posición movida a la nueva zona. El motor usará estas coordenadas.");
};

const toggleEditarTactica = () => { alerta("info", "Arrastra jugadores para intercambiar posiciones. El motor usa exactamente las posiciones que ves."); };

const cargarOnceGuardado = () => {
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
    const jid = +jug.dataset.jid;
    setDragJid(jid);
    jug.classList.add("drag");
    e.dataTransfer.setData("text/plain", "" + jid);
    e.dataTransfer.effectAllowed = "move";
  });
  jug.addEventListener("dragend", () => jug.classList.remove("drag"));
  if (enCampo) {
    jug.ondragover = e => e.preventDefault();
    jug.ondrop = e => {
      e.preventDefault();
      e.stopPropagation();
      const jidArrastrado = getDragJid();
      if (jidArrastrado == null || +jug.dataset.jid === jidArrastrado) return;
      // ¿viene del banquillo o del campo?
      const enOnce = UI._onceVista ? UI._onceVista.includes(jidArrastrado) : true;
      if (enOnce) {
        // v3: arrastrar sobre otro jugador = INTERCAMBIAR SUS HUECOS
        if (UI._onceVista) {
          const c = clubUsuario();
          const a = UI._onceVista.indexOf(jidArrastrado);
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
        intercambiar(+jug.dataset.jid, jidArrastrado, UI._onceVista);
      }
      setDragJid(null);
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

const guardarOnceManual = () => {
  const c = clubUsuario();
  const alin = alineacion(c);
  sincronizarOnceV3(c, alin.once);
  alertaTactica("");
  const z = $("msgTactica");
  if (z) z.innerHTML = '<div class="msg ok">Once guardado. Se usará en los próximos partidos mientras los 11 estén disponibles.</div>';
};

const borrarOnceManual = () => {
  const c = clubUsuario();
  c.tactica.onceManual = null;
  c.tactica.onceV3 = null;
  pintarTodo();
};

// ---------- VISTA: cantera, filial y ojeadores ----------

export { alertaTactica, borrarOnceManual, cargarOnceGuardado, entrarAlOnce, guardarOnceManual, guardarTacticaPersonalizada, habilitarDrag, intercambiar, soltarEnCampo, toggleEditarTactica };
