// FASES 3-5 — ui.js (20/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Vista Entrenamientos (ritmo global, focos colectivos e individuales) y botones extra de la ficha (recuperar cedido, subir/bajar/fijar filial).
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - vistaEntrenamientos: focos individuales + ritmo global + foco colectivo.
//   - accionesExtraFicha: botones contextuales de ficha (cedido, filial).
import { el, esc, estadoJugador, medCls } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { energiaTxt, formaTxt, moralTxt, pctTxt } from "./plantillaYEstadoJugador.js";
import { abrirFichaJugador, cerrarModal, msgFicha } from "./fichaJugadorYModal.js";
import { bajarFilialUI, fijar1erUI, subir1erUI } from "./gestionCanteraYFilial.js";
import { alerta } from "./vistaMercadoYAlertas.js";
import { devolverCedidoUI } from "./devolucionJugadoresCedidos.js";
import { desgaste } from "../motor/index.js";
import { JG, POS_LINEA, clubUsuario, fmtM } from "../core/index.js";
import { FOCOS_ENTRENO, asignarEntreno, asignarEntrenoPosicion, costeRecuperarCedido, recuperarCedido } from "../temporada/index.js";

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
  p.querySelector("#btnFocoTodos").onclick = () => aplicarColectivo("todos");
  p.querySelector("#btnFocoTitulares").onclick = () => aplicarColectivo("titulares");
  p.querySelector("#btnFocoSuplentes").onclick = () => aplicarColectivo("suplentes");
  p.querySelectorAll(".selFoco").forEach(sel => {
    sel.value = JG.jugadores[+sel.dataset.jid].entreno || "ninguno";
    sel.onchange = () => {
      const j = JG.jugadores[+sel.dataset.jid];
      if (sel.value === "posicion") {
        // pedir la posición objetivo con un prompt sencillo
        const TODAS = Object.keys(POS_LINEA).filter(p2 => p2 !== "POR" && p2 !== j.pos && !(j.posicionesAlt || []).includes(p2));
        const pos = prompt("¿Qué posición debe entrenar " + j.nombre + "?\nOpciones: " + TODAS.join(", "), TODAS[0] || "");
        if (!pos) { sel.value = j.entreno || "ninguno"; return; }
        const r = asignarEntrenoPosicion(+sel.dataset.jid, pos.toUpperCase());
        alerta(r.ok ? "ok" : "bad", r.msg);
        pintarTodo();
        return;
      }
      const r = asignarEntreno(+sel.dataset.jid, sel.value);
      alerta(r.ok ? "ok" : "bad", r.msg);
    };
    // evitar que el clic en el select abra la ficha
    sel.onclick = e => e.stopPropagation();
  });
  p.querySelectorAll(".jrow").forEach(row => row.onclick = () => abrirFichaJugador(+row.dataset.jid));
  return frag;
}

// ---------- ficha: botones extra (v2.1) ----------
// · Recuperar cedido a otro club (si eres el dueño)
// · Subir al primer equipo: jugadores de mi filial
// · Bajar al filial / Fijar: SOLO jugadores subidos desde el filial
// · Devolver cedido llegado a mi club

function accionesExtraFicha(j) {
  const c = clubUsuario();
  const esMio = j.clubId === c.id && j.cedidoA == null;
  const botones = [];
  // RECUPERAR CEDIDO A OTRO CLUB (soy el dueño)
  if (j.cedidoDe === c.id && j.cedidoA != null && j.cedidoA > 0) {
    const coste = costeRecuperarCedido(j, c);
    botones.push('<button class="btn small" onclick="recuperarCedidoUI(' + j.id + ')" title="Coste de la recuperación">↩ Recuperar cesión (' + fmtM(coste) + ")</button>");
  }
  // jugador de mi FILIAL: subir al primer equipo
  if (c.filialId && JG.clubes[c.filialId] && j.clubId === JG.clubes[c.filialId].id) {
    botones.push('<button class="btn small" onclick="subir1erUI(' + j.id + ')">⬆ Subir al primer equipo</button>');
  }
  // subido del filial en mi plantilla: bajar o fijar
  if (esMio && j.delFilial && !j.fijoPrimero) {
    botones.push('<button class="btn small sec" onclick="bajarFilialUI(' + j.id + ')">⬇ Bajar al filial</button>');
    botones.push('<button class="btn small sec" onclick="fijar1erUI(' + j.id + ')">📌 Fijar en el 1er equipo</button>');
  }
  // cedido por otro club A MI CLUB: devolverlo
  if (j.cedidoDe != null && j.cedidoDe > 0 && j.cedidoDe !== c.id && j.clubId === c.id) {
    botones.push('<button class="btn small sec" onclick="devolverCedidoUI(' + j.id + ')">↩ Devolver al club dueño</button>');
  }
  return botones.length ? '<div style="margin-top:14px">' + botones.join(" ") + "</div>" : "";
}

const recuperarCedidoUI = (jid) => {
  const r = recuperarCedido(JG.clubUsuario, jid);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  if (r.ok) { cerrarModal(); pintarTodo(); }
};

export { accionesExtraFicha, recuperarCedidoUI, vistaEntrenamientos };
