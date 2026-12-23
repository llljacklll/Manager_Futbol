// FASES 3-5 — ui.js (7/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Formularios de negociación de la ficha (renovación, cesión, oferta con contraofertas) más utilidades tácticas: estado del arrastre, options de selects y sincronización del once v3.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - opcionesLista: options de select táctico.
//   - sincronizarOnceV3: guarda el once como onceV3 [{id, hueco}].
import { $, el, esc } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { cerrarModal, msgFicha } from "./fichaJugadorYModal.js";
import { sueldoPide } from "../fichajes/index.js";
import { JG, clubUsuario, fmtM, sueldoDesdeMedia, valorReal } from "../core/index.js";
import { cederJugador, listarClubesParaCesion, margenSalarial, negCooldownMsg, ofertaUsuarioAJugador, presupuestoDisponible, renovarJugador } from "../temporada/index.js";
import { COMPETICIONES } from "../datos/index.js";

const formRenovar = (jid) => {
  const j = JG.jugadores[jid];
  const c = clubUsuario();
  const min = sueldoDesdeMedia(j.mediaBase, c.nivel, j.mediaBase >= 85);
  $("zonaRenovar").innerHTML =
    '<div class="msg info">Pide alrededor de ' + fmtM(min) + "/año. Actual: " + fmtM(j.sueldo) + ". Presupuesto salarial: " + fmtM(c.presupuestoSalarial) + " (margen " + fmtM(margenSalarial(c)) + ").</div>" +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
    '<label>Sueldo (M€/año)<br><input type="number" id="renSueldo" value="' + Math.max(0.05, min * 1.1).toFixed(2) + '" step="0.01" min="0.02" style="width:130px"></label>' +
    '<label>Años<br><input type="number" id="renAnios" value="3" min="1" max="5" style="width:80px"></label>' +
    '<button class="btn small" onclick="hacerRenovar(' + jid + ')">Ofrecer renovación</button></div>';
};

const hacerRenovar = (jid) => {
  const sueldo = +$("renSueldo").value, anios = +$("renAnios").value;
  const r = renovarJugador(JG.clubUsuario, jid, anios, sueldo);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  if (r.ok) pintarTodo();
};

const formCeder = (jid) => {
  const destinos = listarClubesParaCesion(jid);
  $("zonaRenovar").innerHTML =
    '<div class="msg info">Elige club de destino (hasta final de temporada; juega y se desarrolla allí, y su sueldo deja de contar aquí).</div>' +
    '<select id="selCesion" style="max-width:100%">' +
    destinos.map(d => '<option value="' + d.id + '">' + esc(d.nombre) + " (" + esc(COMPETICIONES.find(x => x.id === d.comp).nombre) + ")</option>").join("") +
    '</select> <button class="btn small" style="margin-left:8px" onclick="hacerCesion(' + jid + ')">Ceder</button>';
};

const hacerCesion = (jid) => {
  const r = cederJugador(JG.clubUsuario, jid, +$("selCesion").value);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  if (r.ok) { cerrarModal(); pintarTodo(); }
};

const formOferta = (jid, paraFilial) => {
  const j = JG.jugadores[jid];
  const c = clubUsuario();
  const destino = paraFilial && c.filialId ? JG.clubes[c.filialId] : c;
  const valor = j.clubId != null && j.clubId > 0 ? valorReal(j) : 0;
  const sueldoMin = j.clubId == null ? (j.sueldoPide || sueldoDesdeMedia(j.mediaBase, destino.nivel, false)) : sueldoDesdeMedia(j.mediaBase, destino.nivel, j.mediaBase >= 85);
  const neg = JG.negociaciones && JG.negociaciones[jid];
  const enCd = neg && neg.cooldownHasta && JG.dia < neg.cooldownHasta;
  // v2.2: si ya hay acuerdo con el club, indicar que se negocia en Ofertas
  const faseJug = neg && neg.fase === "jugador";
  $("zonaOferta").innerHTML =
    (enCd ? '<div class="msg bad">⛔ ' + esc(negCooldownMsg(j)) + "</div>" : "") +
    (faseJug ? '<div class="msg ok">✅ Acuerdo con su club por <b>' + fmtM(neg.precioAcordado) + '</b>. Termina de cerrar el contrato en la pestaña <b>Ofertas</b>.</div>' : "") +
    '<div class="msg info">Destino: <b>' + esc(destino.nombre) + "</b> · Presupuesto: <b>" + fmtM(presupuestoDisponible(destino)) + "</b> · Margen salarial: <b>" + fmtM(margenSalarial(destino)) + "</b>." +
    (j.clubId != null && j.clubId > 0 ? " Valor: " + fmtM(valor) + " · Cláusula: " + (j.clausula ? fmtM(j.clausula) : "sin cláusula") + ". <b>Primero se negocia con el club</b>; cuando acepte, cerrarás el contrato con el jugador." : " Agente libre: se negocia solo el sueldo.") + "</div>" +
    (enCd ? "" :
    '<div style="display:flex;gap:8px;flex-wrap:wrap;margin-top:8px">' +
    (j.clubId != null && j.clubId > 0 && !faseJug ? '<label>Traspaso (M€)<br><input type="number" id="ofImporte" value="' + Math.max(0.1, valor * 1.2).toFixed(1) + '" step="0.1" min="0" style="width:130px"></label>' : "") +
    (j.clubId == null ? '<label>Sueldo (M€/año)<br><input type="number" id="ofSueldo" value="' + Math.max(0.05, sueldoMin * 1.15).toFixed(2) + '" step="0.01" min="0.02" style="width:130px"></label>' +
      '<label>Años<br><input type="number" id="ofAnios" value="3" min="1" max="5" style="width:80px"></label>' : "") +
    (faseJug ? "" : '<button class="btn small" onclick="hacerOferta(' + jid + (paraFilial ? ", true" : "") + ')">Enviar oferta al club</button>') +
    "</div>") +
    '<div id="zonaMsgOferta" style="margin-top:8px"></div>';
};

const hacerOferta = (jid, paraFilial) => {
  const importe = $("ofImporte") ? +$("ofImporte").value : 0;
  const sueldo = $("ofSueldo") ? +$("ofSueldo").value : 1;
  const anios = $("ofAnios") ? +$("ofAnios").value : 3;
  const r = ofertaUsuarioAJugador(jid, importe, sueldo, anios, paraFilial);
  pintarRespuestaOferta(r, jid, paraFilial);
};

const contraoferta = (jid, paraFilial) => {
  const importe = $("ofImporte2") ? +$("ofImporte2").value : ($("ofImporte") ? +$("ofImporte").value : 0);
  const sueldo = $("ofSueldo") ? +$("ofSueldo").value : 1;
  const anios = $("ofAnios") ? +$("ofAnios").value : 3;
  const r = ofertaUsuarioAJugador(jid, importe, sueldo, anios, paraFilial);
  pintarRespuestaOferta(r, jid, paraFilial);
};
// pintar la respuesta de una negociación (club o agente libre)

function pintarRespuestaOferta(r, jid, paraFilial) {
  const zona = $("zonaMsgOferta");
  if (!zona) return msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  let html = '<div class="msg ' + (r.ok ? "ok" : "bad") + '">' + esc(r.msg) + "</div>";
  // estabilidad / ánimo de la negociación
  if (!r.ok && r.estabilidad != null) {
    const est = r.estabilidad;
    const color = est >= 60 ? "dinero-ok" : est >= 30 ? "" : "dinero-mal";
    html += '<div style="margin:6px 0"><span style="font-size:.78rem">Ánimo de la negociación:</span> ' +
      '<span style="display:inline-block;width:110px;height:10px;border-radius:6px;background:#333;vertical-align:middle;margin:0 6px;overflow:hidden">' +
      '<span style="display:block;height:100%;width:' + est + '%;background:' + (est >= 60 ? "var(--ok)" : est >= 30 ? "#c9a02b" : "var(--bad)") + '"></span></span>' +
      '<b class="' + color + '">' + est + "%</b>" +
      (est >= 60 ? " — tranquilo, sigue regateando" : est >= 30 ? " — empiezan a cansarse" : " — a punto de romperse") + "</div>";
  }
  // nueva contraoferta editable
  if (!r.ok && r.contra != null && !r.roto && !r.cooldown) {
    html += '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px">' +
      '<label style="font-size:.78rem">Tu nueva oferta (M€)<br><input type="number" id="ofImporte2" value="' + r.contra.toFixed(1) + '" step="0.1" min="0" style="width:110px"></label>' +
      '<button class="btn small" onclick="contraoferta(' + jid + (paraFilial ? ", true" : "") + ')">Enviar</button></div>';
  }
  // agente libre: mostrar lo que pide y repetir
  if (!r.ok && r.pide != null && r.libre) {
    html += '<div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap;margin-top:6px">' +
      '<label style="font-size:.78rem">Tu oferta de sueldo (M€/año)<br><input type="number" id="ofSueldo" value="' + r.pide.toFixed(2) + '" step="0.01" min="0.02" style="width:110px"></label>' +
      '<label>Años<br><input type="number" id="ofAnios" value="3" min="1" max="5" style="width:70px"></label>' +
      '<button class="btn small" onclick="hacerOferta(' + jid + (paraFilial ? ", true" : "") + ')">Ofrecer</button></div>';
  }
  if (r.ok || r.faseJugador) setTimeout(() => { cerrarModal(); pintarTodo(); }, 1100);
  zona.innerHTML = html;
}

// ---------- VISTA: táctica (campo con drag & drop) ----------

let dragJid = null;
function getDragJid() { return dragJid; }
function setDragJid(valor) { dragJid = valor; }
// opciones con etiqueta legible (para los selectores tácticos v3)

function opcionesLista(arr, actual, etiquetas) {
  return arr.map(o => '<option value="' + o + '"' + (o === actual ? " selected" : "") + ">" + (etiquetas && etiquetas[o] ? etiquetas[o] : o) + "</option>").join("");
}
// SUBBUTEO 3.0: guardar el once como onceV3 = [{id, hueco:ix}] y limpiar
// el formato antiguo (onceManual ya no arrastra posiciones naturales)

function sincronizarOnceV3(c, onceIds) {
  c.tactica.onceV3 = onceIds.slice(0, 11).map((id, i) => ({ id, hueco: i }));
  c.tactica.onceManual = null;
}

export { contraoferta, dragJid, getDragJid, setDragJid, formCeder, formOferta, formRenovar, hacerCesion, hacerOferta, hacerRenovar, opcionesLista, pintarRespuestaOferta, sincronizarOnceV3 };
