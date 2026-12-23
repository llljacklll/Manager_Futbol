// FASES 3-5 — ui.js (23/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Flujo del partido del usuario: avanzar hasta el partido y elegir simulación 2D o resultado directo, detección de partido pendiente y ordenación por columnas.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - jugarMiPartidoUI: avanza hasta el partido, lo simula y ofrece ver simulación o resultado.
//   - jugarMiPartidoPendiente: simula el partido de hoy pendiente y abre el modal.
//   - abrirModalPartidoJugado: modal Es día de partido (simulación 2D o resultado).
//   - miPartidoHoyPendiente: detecta partido del usuario hoy sin jugar (liga/copa).
//   - habilitarOrden: tablas ordenables por clic en cabecera.
import { $, el, esc } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { abrirPartido } from "./detallePartido.js";
import { cerrarModal } from "./fichaJugadorYModal.js";
import { abrirReplay } from "./reproduccionPartido.js";
import { DIAS_TEMPORADA, JG, clubUsuario, fechaTexto } from "../core/index.js";
import { avanzarDia, proximoDiaPartido, simularPartido } from "../temporada/index.js";
import { COMPETICIONES } from "../datos/index.js";

function jugarMiPartidoUI() {
  const c = clubUsuario();
  // v3.2: si mi partido de HOY sigue pendiente (avanzarDia ya no lo
  // simula automáticamente), se juega directamente
  if (miPartidoHoyPendiente()) { jugarMiPartidoPendiente(); return; }
  const prox = proximoDiaPartido(c);
  // avanzar días hasta el día del partido (sin pasarlo)
  let guard = 0;
  while (guard++ < 40) {
    if (prox == null) { while (JG.dia <= DIAS_TEMPORADA) avanzarDia(); break; }
    if (!avanzarDia()) break;
    if (miPartidoHoyPendiente()) break;   // v3.2: parar en cuanto toque MI partido
    if (JG.dia >= prox) break;
  }
  if (miPartidoHoyPendiente()) { jugarMiPartidoPendiente(); return; }
  const miosHoy = JG.resultados.filter(r2 => r2.dia === JG.dia && (r2.casa === c.id || r2.fuera === c.id));
  if (!miosHoy.length) { pintarTodo(); return; }
  // v2.1: TODAVÍA NO se ha mostrado el resultado → elegir
  const r = miosHoy[miosHoy.length - 1];
  abrirModalPartidoJugado(r);
}
// v3.2: simular MI partido pendiente de hoy y ofrecer verlo o resultado

function jugarMiPartidoPendiente() {
  const c = clubUsuario();
  const comp = COMPETICIONES.find(x => x.id === c.comp);
  const jAct = JG.jornadas[c.comp] || 0;
  const cal = JG.calendarios[c.comp];
  let partido = null;
  if (cal && cal[jAct - 1]) {
    const par = cal[jAct - 1].find(p => p[0] === c.id || p[1] === c.id);
    if (par) {
      const casa = JG.clubes[par[0]], fuera = JG.clubes[par[1]];
      if (casa && fuera) partido = simularPartido(casa, fuera, c.comp, "J" + jAct, false);
    }
  }
  if (!partido) { pintarTodo(); return; }
  abrirModalPartidoJugado(partido);
}

function abrirModalPartidoJugado(r) {
  const box = $("modalBox");
  let html = '<button class="close" onclick="cerrarModal()">✕</button>';
  html += "<h3>⚽ Es día de partido</h3>";
  html += '<p style="color:var(--tx2)">' + esc(JG.clubes[r.casa].nombre) + " vs " + esc(JG.clubes[r.fuera].nombre) + " · " + fechaTexto(r.dia) + "</p>";
  html += '<div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">';
  html += '<button class="btn" onclick="verSimulacionPartido(' + r.id + ')">📺 Ver el partido (simulación)</button>';
  html += '<button class="btn sec" onclick="verResultadoDirecto(' + r.id + ')">⚡ Resultado directo</button>';
  html += "</div>";
  box.innerHTML = html;
  $("modal").classList.add("on");
  // NO abrir el resultado todavía
  pintarTodo();
}

const verSimulacionPartido = (pid) => {
  cerrarModal();
  abrirReplay(pid, () => abrirPartido(pid));
};

const verResultadoDirecto = (pid) => {
  cerrarModal();
  abrirPartido(pid);
};
// v2.1: ¿mi club tiene partido hoy todavía sin jugar? (liga, copa o supercopa)
// v3.2: la jornada puede estar ya "pasada" (jAct avanzó) pero MI partido
// queda pendiente si avanzarDia lo excluyó de la simulación

function miPartidoHoyPendiente() {
  const c = clubUsuario();
  // ¿tengo hoy algún partido ya jugado?
  const jugadoHoy = JG.resultados.some(r => r.dia === JG.dia && (r.casa === c.id || r.fuera === c.id));
  if (jugadoHoy) return false;
  // liga: ¿la jornada de HOY (o de ayer si el día ya pasó sin jugarse) me incluye?
  const cal = JG.calendarios[c.comp];
  const jAct = JG.jornadas[c.comp] || 0;
  // la última jornada marcada cuyo día sea HOY o antes y con mi partido sin resultado
  for (let j = Math.max(0, jAct - 1); j < Math.min(jAct + 1, cal ? cal.length : 0); j++) {
    const diaJ = JG.plan[c.comp] ? JG.plan[c.comp][j] : null;
    if (diaJ != null && diaJ <= JG.dia && cal[j] && cal[j].some(p => p[0] === c.id || p[1] === c.id)) {
      // ¿está ese partido ya en resultados?
      const yaEsta = JG.resultados.some(r => r.comp === c.comp && r.etiqueta === "J" + (j + 1) && (r.casa === c.id || r.fuera === c.id));
      if (!yaEsta) return true;
    }
  }
  // copa / supercopa
  if (JG.copa && JG.copa.proxRonda && JG.copa.proxRonda.dia === JG.dia) {
    const cruces = JG.copa.proxRonda.cruces || [];
    if (cruces.some(cr => cr && (cr[0] === c.id || cr[1] === c.id))) return true;
  }
  return false;
}

// ============================================================
// v2.1 A18 — TABLAS ORDENABLES
// Pulsar una cabecera ordena por esa columna (toggle asc/desc).
// Orden POR/posiciones: primero en un sentido (portero→delantero);
// al pulsar de nuevo se invierte (delantero→portero).
// ============================================================

const ORDEN_POS = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };

function habilitarOrden(panel) {
  panel.querySelectorAll("table").forEach(tabla => {
    const ths = [...tabla.querySelectorAll("thead th, tr:first-child th")];
    if (!ths.length) return;
    ths.forEach((th, ix) => {
      th.style.cursor = "pointer";
      th.onclick = () => {
        const tbody = tabla.querySelector("tbody") || tabla;
        const filas = [...tbody.querySelectorAll("tr")].filter(tr => tr.querySelector("td"));
        if (filas.length < 2) return;
        // clave del estado de orden: por tabla e índice
        tabla._ord = tabla._ord || {};
        const asc = tabla._ord[ix] = !(tabla._ord[ix] === true);
        // valor de una celda: número, texto o posición
        const valorDe = td => {
          const txt = td.textContent.trim();
          // ¿es una celda con tag de posición (POR/LD/...)?
          const tag = td.querySelector(".tag");
          if (tag && ORDEN_POS[tag.textContent] != null && tag.textContent === txt.split(" ")[0]) return ORDEN_POS[tag.textContent];
          const num = parseFloat(txt.replace(",", "."));
          return isNaN(num) ? txt.toLowerCase() : num;
        };
        filas.sort((a, b) => {
          const va = valorDe(a.children[ix] || a.children[0]);
          const vb = valorDe(b.children[ix] || b.children[0]);
          if (typeof va === "number" && typeof vb === "number") return asc ? va - vb : vb - va;
          return asc ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
        });
        filas.forEach(tr => tbody.appendChild(tr));
      };
    });
  });
}

// ============================================================
// v2.3 — VISTA: VESTUARIO (recreada tras el rework del replay)
// ============================================================

export { ORDEN_POS, abrirModalPartidoJugado, habilitarOrden, jugarMiPartidoPendiente, jugarMiPartidoUI, miPartidoHoyPendiente, verResultadoDirecto, verSimulacionPartido };
