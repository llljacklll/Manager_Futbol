// FASES 3-5 — ui.js (13/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Vista Ofertas: ofertas de compra recibidas, cierre de contratos de fichajes propios (fase jugador) y ofertas de cesión con negociación de coste.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - vistaOfertas: ofertas recibidas, cierre de fichajes y ofertas de cesión.
import { $, el, esc } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { cerrarModal } from "./fichaJugadorYModal.js";
import { alerta } from "./vistaMercadoYAlertas.js";
import { abandonarFichaje, cerrarContrato } from "./vestuarioYNegociacionContratos.js";
import { aceptarOfertaCesion, sueldoPide } from "../fichajes/index.js";
import { JG, fechaTexto, fmtM, mediaEfectiva, valorReal } from "../core/index.js";
import { responderOferta } from "../temporada/index.js";

function vistaOfertas() {
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const ofertas = (JG.ofertasRecibidas || []).slice().reverse().slice(0, 25);
  let html = "<h2>Ofertas recibidas</h2>";
  if (!ofertas.length) html += "<p style='color:var(--tx2)'>Ningún club ha hecho ofertas todavía. Marca jugadores como <b>transferibles</b> o deja que sus contratos se acerquen al final.</p>";
  else {
    html += '<div class="tscroll"><table><tr><th>Fecha</th><th>Jugador</th><th>Club interesado</th><th class="num">Oferta</th><th class="num">Valor real</th><th>Estado</th><th></th></tr>';
    for (const o of ofertas) {
      const j = JG.jugadores[o.jugador];
      const comprador = JG.clubes[o.clubComprador];
      if (!j || !comprador) continue;
      const estadoTxt = { pendiente: "⏳ Pendiente", aceptada: "✔ Aceptada", rechazada: "✖ Rechazada", expirada: "⌛ Expirada", caducada: "⌛ Caducada" }[o.estado];
      html += "<tr><td>" + fechaTexto(o.dia) + "</td><td><b>" + esc(j.nombre) + "</b> (" + j.pos + ", " + Math.round(mediaEfectiva(j)) + ")</td>" +
        "<td>" + esc(comprador.nombre) + "</td><td class='num'><b>" + fmtM(o.importe) + "</b></td><td class='num'>" + fmtM(valorReal(j)) + "</td>" +
        "<td>" + estadoTxt + "</td>" +
        "<td>" + (o.estado === "pendiente" ? '<button class="btn small" onclick="responder(' + o.id + ', true)">Aceptar</button> <button class="btn small danger" onclick="responder(' + o.id + ', false)">Rechazar</button>' : "") + "</td></tr>";
    }
    html += "</table></div>";
  }
  // v2.2 D7: negociaciones de MIS fichajes (contrato con el jugador)
  const misFich = (JG.ofertasRecibidas || []).filter(o => o.tipo === "miFichaje" && !o.resuelta);
  let htmlF = "<h2 style='margin-top:18px'>Cierre de fichajes</h2>";
  if (!misFich.length) htmlF += "<p style='color:var(--tx2)'>Cuando un club acepte tu oferta por un jugador, cierras aquí su contrato.</p>";
  else {
    htmlF += '<div class="tscroll"><table><tr><th>Jugador</th><th>Club vendedor</th><th class="num">Acordado</th><th>Contrato</th><th></th></tr>';
    for (const o of misFich) {
      const j = JG.jugadores[o.jugador];
      if (!j) continue;
      const neg = JG.negociaciones && JG.negociaciones[j.id];
      const pide = neg && neg.sueldoPide ? neg.sueldoPide : sueldoPide(j, JG.clubes[JG.clubUsuario]);
      const rondas = neg && neg.rondasJug ? neg.rondasJug : 0;
      htmlF += "<tr><td><b>" + esc(j.nombre) + "</b> (" + j.pos + ", " + Math.round(mediaEfectiva(j)) + ")</td>" +
        "<td>" + esc(JG.clubes[o.de] ? JG.clubes[o.de].nombre : "?") + "</td>" +
        '<td class="num"><b>' + fmtM(o.importe) + "</b></td>" +
        '<td><div style="display:flex;gap:6px;align-items:center;flex-wrap:wrap" id="zonaContrato' + j.id + '">' +
        '<label style="font-size:.75rem">Sueldo<br><input type="number" id="cfSueldo' + j.id + '" value="' + (pide * 1.02).toFixed(2) + '" step="0.01" min="0.02" style="width:100px"></label>' +
        '<label style="font-size:.75rem">Años<br><input type="number" id="cfAnios' + j.id + '" value="4" min="1" max="5" style="width:60px"></label>' +
        '<button class="btn small" onclick="cerrarContrato(' + j.id + ')">Ofrecer contrato</button></div>' +
        '<div id="msgCf' + j.id + '" style="font-size:.78rem;margin-top:4px"></div></td>' +
        '<td><button class="btn small danger" onclick="abandonarFichaje(' + j.id + ')">✖ Abandonar</button></td></tr>';
    }
    htmlF += "</table></div><p style='color:var(--tx2);font-size:.75rem'>El jugador negocia en rondas (máx. 4). Si no cerráis, habrá que esperar 7 días y renegotiar con el club.</p>";
  }
  html += htmlF;

  // v2.1: ofertas de CESIÓN recibidas (sección propia)
  const cesiones = (JG.ofertasRecibidas || []).filter(o => o.tipo === "cesion" && !o.resuelta).slice(-8).reverse();
  let htmlC = "<h2 style='margin-top:18px'>Ofertas de cesión</h2>";
  if (!cesiones.length) htmlC += "<p style='color:var(--tx2)'>Nadie ha pedido jugadores cedidos todavía. Los clubes se interesan por futbolistas con pocos minutos o marcados como transferibles.</p>";
  else {
    htmlC += '<div class="tscroll"><table><tr><th>Fecha</th><th>Jugador</th><th>Club interesado</th><th class="num">Pagan</th><th></th></tr>';
    for (const o of cesiones) {
      const j = JG.jugadores[o.jugador];
      const comprador = JG.clubes[o.de];
      if (!j || !comprador) continue;
      htmlC += "<tr><td>" + fechaTexto(o.dia) + "</td><td><b>" + esc(j.nombre) + "</b> (" + j.pos + ", " + Math.round(mediaEfectiva(j)) + ")</td>" +
        "<td>" + esc(comprador.nombre) + "</td><td class='num'><b>" + fmtM(o.coste) + "</b></td>" +
        '<td><button class="btn small" onclick="responderCesion(\'' + o.id + '\')">Aceptar / negociar</button> ' +
        '<button class="btn small danger" onclick="rechazarCesion(\'' + o.id + '\')">Rechazar</button></td></tr>';
    }
    htmlC += "</table></div>";
  }
  html += htmlC;
  p.innerHTML = html;
  frag.appendChild(p);
  return frag;
}

const responder = (idOferta, aceptar) => {
  const r = responderOferta(idOferta, aceptar);
  alerta(r.ok ? "ok" : "bad", r.msg);
  pintarTodo();
};

const responderCesion = (idOferta) => {
  const o = JG.ofertasRecibidas.find(x => x.id === idOferta);
  if (!o) return;
  const j = JG.jugadores[o.jugador];
  const box = $("modalBox");
  box.innerHTML = '<button class="close" onclick="cerrarModal()">✕</button>' +
    "<h3>Oferta de cesión · " + esc(j.nombre) + "</h3>" +
    '<p style="color:var(--tx2);font-size:.85rem">' + esc(JG.clubes[o.de].nombre) + " quiere llevarse a " + esc(j.nombre) + " cedido y paga <b>" + fmtM(o.coste) + "</b>.</p>" +
    '<div style="display:flex;gap:8px;flex-wrap:wrap;align-items:flex-end;margin-top:10px">' +
    '<label style="font-size:.8rem">Pedir más por la cesión (M€)<br><input type="number" id="cesCoste" value="' + o.coste.toFixed(2) + '" step="0.05" min="0" style="width:120px"></label>' +
    '<button class="btn small" onclick="hacerCesionOferta(\'' + o.id + '\')">Enviar propuesta</button></div>' +
    '<div id="msgCesionOferta" style="margin-top:8px"></div>' +
    '<p style="font-size:.72rem;color:var(--tx2);margin-top:6px">Si pides demasiado, ' + esc(JG.clubes[o.de].nombre) + " puede retirar su interés.</p>";
  $("modal").classList.add("on");
};

const hacerCesionOferta = (idOferta) => {
  const coste = +$("cesCoste").value;
  const r = aceptarOfertaCesion(idOferta, coste > 0 ? coste : null);
  if (r.ok) {
    cerrarModal();
    alerta("ok", r.msg);
  } else if (r.contra != null) {
    // el club contraoferta: seguir negociando en el mismo modal
    const zona = $("msgCesionOferta");
    if (zona) zona.innerHTML = '<div class="msg info">' + esc(r.msg) + "</div>";
    const inp = $("cesCoste");
    if (inp) inp.value = r.contra.toFixed(2);
    return;
  } else {
    cerrarModal();
    alerta("bad", r.msg);
  }
  pintarTodo();
};

const rechazarCesion = (idOferta) => {
  const o = JG.ofertasRecibidas.find(x => x.id === idOferta);
  if (o) { o.resuelta = true; o.rechazada = true; }
  alerta("ok", "Oferta de cesión rechazada.");
  pintarTodo();
};

// ---------- VISTA: finanzas (conceptos nombrados) ----------

export { hacerCesionOferta, rechazarCesion, responder, responderCesion, vistaOfertas };
