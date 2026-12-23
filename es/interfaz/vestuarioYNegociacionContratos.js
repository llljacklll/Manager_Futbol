// FASES 3-5 — ui.js (24/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Vista Vestuario (ánimo, capitanes, cuerpo técnico, descontentos, conversaciones) y acciones de cierre/abandono de fichajes propios.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - vistaVestuario: ánimo, capitanes, cuerpo técnico, descontentos y conversaciones.
//   - nombrePersonalidad: nombre legible de la personalidad.
import { $, el, esc } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { pctTxt } from "./plantillaYEstadoJugador.js";
import { cerrarModal } from "./fichaJugadorYModal.js";
import { alerta } from "./vistaMercadoYAlertas.js";
import { mejorar } from "./finanzasEInstalaciones.js";
;
import { TIPOS_CONVERSACION, animoVestuario, conversar, descontentos, elegirCapitanes, liderazgo } from "../mundo/index.js";
import { negociarContratoJugador } from "../fichajes/index.js";
import { JG, PERSONALIDADES, clubUsuario, descPersonalidad, moralPct } from "../core/index.js";
;

function vistaVestuario() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const cap = c.capitan ? JG.jugadores[c.capitan] : null;
  const cap2 = c.capitan2 ? JG.jugadores[c.capitan2] : null;
  const animo = animoVestuario(c);
  const desc = descontentos(c);
  let html = "<h2>Vestuario</h2>";
  html += '<div class="grid3">';
  html += '<div class="card2"><h3>Estado de ánimo</h3><div style="font-size:2rem;font-weight:800" class="' + (animo >= 65 ? "dinero-ok" : animo < 40 ? "dinero-mal" : "") + '">' + animo + '%</div>' +
    '<p style="font-size:.78rem;color:var(--tx2)">' + (animo >= 70 ? "El vestuario está en racha." : animo >= 50 ? "Ambiente normal de trabajo." : animo >= 35 ? "Hay tensión en el vestuario." : "El vestuario está que trina.") + "</p></div>";
  html += '<div class="card2"><h3>Capitanes</h3><p>🅲 <b>' + (cap ? esc(cap.nombre) : "—") + "</b> (liderazgo " + (cap ? liderazgo(cap) : "—") + ")</p><p>🅲 " + (cap2 ? esc(cap2.nombre) : "—") + " (" + (cap2 ? liderazgo(cap2) : "—") + ")</p>" +
    '<button class="btn small sec" id="btnRecap">Recalcular capitanes</button></div>';
  const ent = c.entrenador;
  html += '<div class="card2"><h3>Cuerpo técnico</h3>' + (ent ? "<p><b>" + esc(ent.nombre) + "</b> · " + Math.floor(ent.diasEnClub / 30) + " meses en el cargo</p>" +
    '<p style="font-size:.75rem">Táctica ' + ent.calidadTactica + " · Jóvenes " + ent.desarrolloJovenes + " · Vestuario " + ent.gestionVestuario + " · Física " + ent.preparacionFisica + "</p>" : "<p>—</p>") + "</div>";
  html += "</div>";
  // descontentos
  html += "<h3 style='margin-top:14px'>Jugadores descontentos</h3>";
  if (!desc.length) html += '<p style="color:var(--tx2)">Nadie tiene quejas ahora mismo.</p>';
  else {
    html += '<div class="tscroll"><table><tr><th>Jugador</th><th>Motivo</th><th>Moral</th><th>Acción</th></tr>';
    for (const d of desc) {
      html += '<tr><td><b>' + esc(d.j.nombre) + "</b></td><td>" + esc(d.motivo) + "</td>" +
        '<td class="num">' + pctTxt(moralPct(d.j), 35) + "</td>" +
        '<td>' + (d.j._conversoDia != null && JG.dia - d.j._conversoDia < 7
          ? '<button class="btn small" disabled>💬 ' + (7 - (JG.dia - d.j._conversoDia)) + 'd</button>'
          : '<button class="btn small" onclick="hablarCon(' + d.j.id + ')">💬 Hablar</button>') + "</td></tr>";
    }
    html += "</table></div>";
  }
  // plantilla con conversaciones (ordenada por posición)
  html += "<h3 style='margin-top:14px'>Plantilla</h3>" +
    '<div class="msg info">Habla con tus futbolistas: los <b>ánimos</b> suben la moral (mejor con personalidades frágiles), la <b>exigencia</b> puede mejorar la forma o sentar mal, y las <b>promesas de minutos</b> ilusionan… pero si no cumples, la moral se hunde. Entre charla y charla deben pasar 7 días.</div>' +
    '<div class="tscroll"><table><tr><th>Jugador</th><th>Pos</th><th class="num">Edad</th><th class="num">Moral</th><th class="num">PJ</th><th class="num">Min</th><th>Personalidad</th><th class="num">Lid.</th><th></th></tr>';
  const ordenPosV = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
  const ordenLid = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null)
    .sort((a, b) => ordenPosV[a.pos] - ordenPosV[b.pos] || liderazgo(b) - liderazgo(a));
  for (const j of ordenLid) {
    html += '<tr><td><b>' + esc(j.nombre) + "</b>" + (c.capitan === j.id || c.capitan2 === j.id ? " 🅲" : "") + (j.delFilial ? ' <span class="tag fil">🎽</span>' : "") + "</td>" +
      '<td><span class="tag ' + j.pos + '">' + j.pos + "</span></td>" +
      "<td class='num'>" + j.edad + "</td>" +
      '<td class="num">' + pctTxt(moralPct(j), 35) + "</td>" +
      "<td class='num'>" + j.pj + "</td><td class='num'>" + j.minutos + "</td>" +
      "<td style='font-size:.75rem'>" + (j.personalidad ? nombrePersonalidad(j.personalidad) : "—") + "</td>" +
      "<td class='num'>" + liderazgo(j) + "</td>" +
      '<td>' + (j._conversoDia != null && JG.dia - j._conversoDia < 7
        ? '<button class="btn small sec" disabled title="Ya hablaste hace poco">💬 ' + (7 - (JG.dia - j._conversoDia)) + 'd</button>'
        : '<button class="btn small sec" onclick="hablarCon(' + j.id + ')">💬</button>') + "</td></tr>";
  }
  html += "</table></div>";
  p.innerHTML = html;
  frag.appendChild(p);
  const btn = p.querySelector("#btnRecap");
  if (btn) btn.onclick = () => { elegirCapitanes(c); alerta("ok", "Capitanes recalculados."); pintarTodo(); };
  return frag;
}

function nombrePersonalidad(id) {
  const p = PERSONALIDADES.find(x => x.id === id);
  return p ? p.nombre : "—";
}

const hablarCon = (jid) => {
  const j = JG.jugadores[jid];
  if (!j) return;
  const box = $("modalBox");
  let html = '<button class="close" onclick="cerrarModal()">✕</button>';
  html += "<h3>💬 Conversación con " + esc(j.nombre) + "</h3>";
  html += '<p style="color:var(--tx2);font-size:.85rem">' + esc(j.pos) + " · " + j.edad + " años · moral " + Math.round(moralPct(j)) + "% · " + (j.personalidad ? nombrePersonalidad(j.personalidad) : "") + "</p>";
  html += '<p style="font-size:.85rem">' + esc(j.personalidad ? descPersonalidad(j.personalidad) : "") + "</p>";
  for (const tipo of TIPOS_CONVERSACION) {
    html += '<div style="margin:8px 0"><button class="btn small" onclick="hacerConversacion(' + jid + ",'" + tipo.id + '\')">' + esc(tipo.nombre) + "</button> <span style='font-size:.75rem;color:var(--tx2)'>" + esc(tipo.desc) + "</span></div>";
  }
  box.innerHTML = html;
  $("modal").classList.add("on");
};

const hacerConversacion = (jid, tipo) => {
  const r = conversar(jid, tipo);
  cerrarModal();
  alerta(r.ok ? "ok" : "bad", r.msg);
  pintarTodo();
};

const cerrarContrato = (jid) => {
  const sueldo = +$("cfSueldo" + jid).value;
  const anios = +$("cfAnios" + jid).value;
  const r = negociarContratoJugador(jid, sueldo, anios, false);
  const zona = $("msgCf" + jid);
  if (zona) zona.innerHTML = '<span class="' + (r.ok ? "dinero-ok" : "dinero-mal") + '">' + esc(r.msg) + "</span>";
  if (r.ok) setTimeout(() => { cerrarModal(); pintarTodo(); }, 1200);
  else if (r.roto) setTimeout(() => pintarTodo(), 1400);
};

const abandonarFichaje = (jid) => {
  const neg = JG.negociaciones && JG.negociaciones[jid];
  if (neg) JG.negociaciones[jid] = { rondas: 0, estabilidad: 100, fase: "club", cooldownHasta: JG.dia + 7 };
  const of = JG.ofertasRecibidas.find(o => o.jugador === jid && o.tipo === "miFichaje" && !o.resuelta);
  if (of) of.resuelta = true;
  alerta("info", "Fichaje abandonado: espera 7 días para volver a negociar.");
  pintarTodo();
};

// ============================================================
// v2.3 — VISTA PRENSA: noticias contextuales + rueda de prensa
// ============================================================

export { abandonarFichaje, cerrarContrato, hablarCon, hacerConversacion, nombrePersonalidad, vistaVestuario };
