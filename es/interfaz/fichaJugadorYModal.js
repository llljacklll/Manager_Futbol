// FASES 3-5 — ui.js (6/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Ficha de jugador en modal: GRLs, estados, atributos, historial, personalidad y acciones según propiedad (transferible, renovar, ceder, entrenar, oferta).
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - abrirFichaJugador: ficha completa: GRLs, atributos, historial y acciones.
//   - cerrarModal: quita la clase del modal global.
//   - msgFicha: mensajes de la ficha.
import { $, contratoTexto, el, esc, etiquetaCesion, medCls } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { formCeder, formOferta, formRenovar } from "./formulariosJugadorYOnce.js";
import { accionesExtraFicha } from "./entrenamientosYAccionesFicha.js";
import { nombrePersonalidad } from "./vestuarioYNegociacionContratos.js";
import { potencialEstimado } from "../cantera/index.js";
import { ATRIBUTOS_ENTRENO, asignarEntrenoAtributo } from "../mundo/index.js";
import { JG, POS_NOMBRE, clubUsuario, descPersonalidad, fmtM, grlActual, grlBase, grlEfectivo, moralPct, nombreTemporada } from "../core/index.js";
import { ponerTransferible } from "../temporada/index.js";
;

function abrirFichaJugador(jid) {
  const j = JG.jugadores[jid];
  if (!j) return;
  const c = clubUsuario();
  const esMio = j.clubId === c.id && j.cedidoA == null;
  const box = $("modalBox");
  const attrsHTML = Object.entries(j.attrs).map(([k, v]) => "<div class='at'><b>" + Math.round(v) + "</b><span>" + k + "</span></div>").join("");
  const historial = (j.historial || []).slice(-5).reverse().map(h =>
    "<tr><td>" + nombreTemporada(h.temporada) + "</td><td>" + (h.club != null && JG.clubes[h.club] ? esc(JG.clubes[h.club].nombre) : "Libre") + "</td><td class='num'>" + h.media + "</td><td class='num'>" + h.pj + "</td><td class='num'>" + h.goles + "</td></tr>").join("");
  box.innerHTML =
    '<button class="close" onclick="cerrarModal()">✕</button>' +
    "<h3>" + esc(j.nombre) + ' <span class="tag ' + j.pos + '">' + j.pos + "</span>" + etiquetaCesion(j) + "</h3>" +
    "<p style='color:var(--tx2);font-size:.9rem'>" + (j.clubId != null && JG.clubes[j.clubId] ? esc(JG.clubes[j.clubId].nombre) : "Agente libre") + " · " + j.edad + " años · " + POS_NOMBRE[j.pos] + ((j.posicionesAlt || []).length ? " · también " + j.posicionesAlt.map(p => POS_NOMBRE[p]).join(", ") : "") + " · potencial " + j.potencial + "</p>" +
    '<div class="barras">' +
    '<div>GRL base <b>' + grlBase(j) + '</b> · GRL actual <b class="media ' + medCls(grlActual(j)) + '">' + grlActual(j) + '</b> · GRL efectivo <b class="media ' + medCls(grlEfectivo(j)) + '">' + grlEfectivo(j) + "</b> · Potencial est. <b>" + potencialEstimado(j, c) + "</b></div>" +
    '<div class="bar"><i style="width:' + grlEfectivo(j) + '%"></i></div></div>' +
    '<div class="grid3" style="margin:8px 0">' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">FORMA</div><div style="font-weight:800" class="' + ((j.forma || 50) >= 65 ? "dinero-ok" : (j.forma || 50) < 40 ? "dinero-mal" : "") + '">' + Math.round(j.forma || 50) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">ENERGÍA</div><div style="font-weight:800" class="' + (j.energia >= 65 ? "dinero-ok" : j.energia < 40 ? "dinero-mal" : "") + '">' + Math.round(j.energia) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">MORAL</div><div style="font-weight:800" class="' + (moralPct(j) >= 65 ? "dinero-ok" : moralPct(j) < 40 ? "dinero-mal" : "") + '">' + Math.round(moralPct(j)) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">RITMO</div><div style="font-weight:800" class="' + ((j.ritmoComp || 50) >= 65 ? "dinero-ok" : (j.ritmoComp || 50) < 40 ? "dinero-mal" : "") + '">' + Math.round(j.ritmoComp || 50) + '%</div></div>' +
    '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">CONFIANZA</div><div style="font-weight:800" class="' + ((j.confianza || 50) >= 65 ? "dinero-ok" : (j.confianza || 50) < 40 ? "dinero-mal" : "") + '">' + Math.round(j.confianza || 50) + '%</div></div>' +
    (j._racha ? '<div class="card2" style="padding:8px"><div style="font-size:.66rem;color:var(--tx2)">RACHA</div><div style="font-weight:800">' + (j._racha > 0 ? "🔥 x" + j._racha : "❄️ x" + Math.abs(j._racha)) + '</div></div>' : "") +
    "</div>" +
    (j.personalidad ? '<p style="font-size:.75rem;color:var(--tx2);margin:4px 0">Personalidad: <b>' + nombrePersonalidad(j.personalidad) + "</b> — " + descPersonalidad(j.personalidad) + "</p>" : "") +
    '<div class="atributos">' + attrsHTML + "</div>" +
    '<dl class="kv">' +
    "<dt>Valor de mercado</dt><dd>" + fmtM(j.valor) + "</dd>" +
    "<dt>Sueldo</dt><dd>" + fmtM(j.sueldo) + "/año</dd>" +
    "<dt>Contrato</dt><dd>" + contratoTexto(j) + (j.contrato > 0 ? " (" + j.contrato + " días)" : "") + "</dd>" +
    "<dt>Cláusula</dt><dd>" + (j.clausula ? fmtM(j.clausula) : "sin cláusula") + "</dd>" +
    "<dt>Temporada</dt><dd>" + j.pj + " PJ · " + j.minutos + "' · " + j.goles + " G · " + j.asist + " A · " + j.tarjetasA + "🟨 " + j.tarjetasR + "🟥 · nota " + (j.notaMedia ? j.notaMedia.toFixed(1) : "—") + "</dd>" +
    "</dl>" +
    (j.lesionDias > 0 ? '<div class="msg bad">🚑 Lesionado: ' + esc(j.lesionTipo) + " · le quedan " + j.lesionDias + " días de baja</div>" : "") +
    (j.sancionPartidos > 0 ? '<div class="msg bad">🟥 Sancionado: ' + j.sancionPartidos + " partido(s)</div>" : "") +
    (j.historial && j.historial.length ? "<h3>Historial</h3><div class='tscroll'><table><tr><th>Temp</th><th>Club</th><th class='num'>Media</th><th class='num'>PJ</th><th class='num'>G</th></tr>" + historial + "</table></div>" : "") +
    (esMio
      ? '<div style="margin-top:14px">' +
        '<button class="btn small sec" onclick="toggleTransferible(' + j.id + ')">' + (j.transferible ? "Quitar del mercado" : "Poner transferible") + "</button> " +
        '<button class="btn small sec" onclick="formRenovar(' + j.id + ')">Renovar</button> ' +
        '<button class="btn small sec" onclick="formCeder(' + j.id + ')">Ceder</button>' +
        "</div>" + accionesExtraFicha(j) +
        (esMio && !j.canterano ? '<div style="margin-top:12px"><label style="font-size:.8rem;color:var(--tx2)">Entrenar atributo (v2.2):<br><select class="selEntrenoAttr" data-jid="' + j.id + '">' +
          '<option value="">— Sin foco de atributo —</option>' +
          (ATRIBUTOS_ENTRENO[j.pos] || []).filter(a => j.attrs[a.id] != null).map(a => '<option value="' + a.id + '"' + (j.entrenoAtributo === a.id ? " selected" : "") + ">" + a.nombre + " (" + Math.round(j.attrs[a.id]) + ")</option>").join("") +
          "</select></label></div>" : "") +
        "<div id='zonaRenovar' style='margin-top:10px'></div>"
      : j.clubId != null && j.cedidoA == null && !j.canterano
        ? '<div style="margin-top:14px" id="zonaOferta"></div><button class="btn small" onclick="formOferta(' + j.id + ')">Hacer oferta</button>' +
          (c.filialId ? ' <button class="btn small sec" onclick="formOferta(' + j.id + ', true)">Fichar para el filial</button>' : "")
        : j.clubId == null
          ? '<div style="margin-top:14px" id="zonaOferta"></div><button class="btn small" onclick="formOferta(' + j.id + ')">Fichar (agente libre)</button>' +
            (c.filialId ? ' <button class="btn small sec" onclick="formOferta(' + j.id + ', true)">Fichar para el filial</button>' : "")
          : "") +
    "<div id='zonaMsgFicha' style='margin-top:10px'></div>";
  $("modal").classList.add("on");
  // v2.2: selector de entrenamiento por atributo
  const selAttr = box.querySelector(".selEntrenoAttr");
  if (selAttr) {
    selAttr.onchange = () => {
      const r = asignarEntrenoAtributo(+selAttr.dataset.jid, selAttr.value);
      msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
    };
  }
}

function cerrarModal() { $("modal").classList.remove("on"); }

function msgFicha(html, tipo) {
  const z = $("zonaMsgFicha");
  if (z) z.innerHTML = '<div class="msg ' + tipo + '">' + html + "</div>";
}

const toggleTransferible = (jid) => {
  const r = ponerTransferible(JG.clubUsuario, jid, !JG.jugadores[jid].transferible);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  pintarTodo();
};

export { abrirFichaJugador, cerrarModal, msgFicha, toggleTransferible };
