// FASES 3-5 — ui.js (12/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Render del listado de mercado (filtros, orden, paginación) y flujo de pedir una cesión negociada (% sueldo, duración, opción de compra).
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - renderMercado: filtra, ordena y pinta la página de resultados.
import { $, UI, contratoTexto, el, esc, medCls } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { abrirFichaJugador, cerrarModal } from "./fichaJugadorYModal.js";
import { q } from "../motor/index.js";
import { JG, clamp, clubUsuario, fmtM, valorReal } from "../core/index.js";
import { listarCedibles, pedirCesion, presupuestoDisponible } from "../temporada/index.js";

function renderMercado(zona, f) {
  const c = clubUsuario();
  // base: todos menos mis jugadores y canteranos de cualquier club
  const cedibles = f.tipo === "cedibles" ? listarCedibles(c) : null;
  const setCedibles = cedibles ? new Set(cedibles.map(j => j.id)) : null;
  let lista = Object.values(JG.jugadores).filter(j => {
    if (j.canterano) return false;                       // canteranos no fichables
    if (j.clubId === c.id) return false;                 // mis jugadores: no aparecen
    if (j.cedidoA != null) return false;                 // cedidos fuera: no fichables
    if (f.tipo === "libres") return j.clubId == null;
    if (j.clubId == null) return false;
    if (f.tipo === "cedibles") return setCedibles.has(j.id);
    if (f.tipo === "transferibles") return !!j.transferible;
    if (f.tipo === "fincontrato") return j.contrato > 0 && j.contrato <= 183;
    if (f.tipo === "clausula") return j.clausula > 0 && j.clausula <= presupuestoDisponible(c) * 1.2;
    return true;   // todos
  });
  if (f.pos !== "TODAS") lista = lista.filter(j => j.pos === f.pos);
  if (f.q) lista = lista.filter(j => j.nombre.toLowerCase().includes(f.q.toLowerCase()));
  if (f.minMedia !== "" && !isNaN(+f.minMedia)) lista = lista.filter(j => j.mediaBase >= +f.minMedia);
  if (f.maxValor !== "" && !isNaN(+f.maxValor)) lista = lista.filter(j => valorReal(j) <= +f.maxValor);
  if (f.maxClausula !== "" && !isNaN(+f.maxClausula)) lista = lista.filter(j => j.clausula > 0 && j.clausula <= +f.maxClausula);
  if (f.minEdad !== "" && !isNaN(+f.minEdad)) lista = lista.filter(j => j.edad >= +f.minEdad);
  if (f.maxEdad !== "" && !isNaN(+f.maxEdad)) lista = lista.filter(j => j.edad <= +f.maxEdad);
  // ordenación
  const clave = { media: j => j.mediaBase, valor: j => valorReal(j), clausula: j => j.clausula || 1e9, edad: j => j.edad, potencial: j => j.potencial }[f.orden];
  lista.sort((a, b) => f.dir === "desc" ? clave(b) - clave(a) : clave(a) - clave(b));
  // paginación
  const porPag = UI.mercado.porPagina;
  const totalPags = Math.max(1, Math.ceil(lista.length / porPag));
  UI.mercado.pagina = clamp(UI.mercado.pagina, 1, totalPags);
  const ini = (UI.mercado.pagina - 1) * porPag;
  const pagina = lista.slice(ini, ini + porPag);
  if (!lista.length) { zona.innerHTML = "<p style='color:var(--tx2)'>No hay jugadores con estos filtros.</p>"; return; }
  let html = "<p style='color:var(--tx2);font-size:.8rem'>" + lista.length + " jugadores · página " + UI.mercado.pagina + "/" + totalPags + "</p>";
  html += '<div class="tscroll"><table><tr><th>Nombre</th><th>Pos</th><th class="num">Edad</th><th class="num">Media</th><th class="num">Pot.</th><th class="num">Valor</th><th class="num">Sueldo</th><th>Club</th><th>Contrato</th><th class="num">Cláusula</th><th></th></tr>';
  for (const j of pagina) {
    html += "<tr><td><b>" + esc(j.nombre) + "</b></td><td><span class='tag " + j.pos + "'>" + j.pos + "</span></td>" +
      "<td class='num'>" + j.edad + "</td><td class='num'><span class='media " + medCls(j.mediaBase) + "'>" + j.mediaBase + "</span></td>" +
      "<td class='num'>" + j.potencial + "</td>" +
      "<td class='num'>" + fmtM(valorReal(j)) + "</td><td class='num'>" + fmtM(j.sueldo) + "</td>" +
      "<td>" + (j.clubId != null && JG.clubes[j.clubId] ? esc(JG.clubes[j.clubId].nombre) : "<i style='color:var(--ok)'>Libre</i>") + "</td>" +
      "<td>" + contratoTexto(j) + "</td>" +
      "<td class='num'>" + (j.clausula ? fmtM(j.clausula) : "—") + "</td>" +
      '<td><button class="btn small" onclick="abrirFichaJugador(' + j.id + ')">Ficha / Oferta</button>' +
      (f.tipo === "cedibles" ? ' <button class="btn small sec" onclick="pedirCesionUI(' + j.id + ')">Pedir cesión</button>' : "") + "</td></tr>";
  }
  html += "</table></div>";
  // controles de paginación
  html += '<div style="display:flex;gap:6px;align-items:center;margin-top:10px;flex-wrap:wrap">' +
    '<button class="btn small sec" onclick="mPag(1)"' + (UI.mercado.pagina === 1 ? " disabled" : "") + ">⏮</button>" +
    '<button class="btn small sec" onclick="mPag(' + (UI.mercado.pagina - 1) + ')"' + (UI.mercado.pagina === 1 ? " disabled" : "") + ">◀</button>" +
    "<span style='font-size:.85rem'>Página " + UI.mercado.pagina + " de " + totalPags + "</span>" +
    '<button class="btn small sec" onclick="mPag(' + (UI.mercado.pagina + 1) + ')"' + (UI.mercado.pagina >= totalPags ? " disabled" : "") + ">▶</button>" +
    '<button class="btn small sec" onclick="mPag(' + totalPags + ')"' + (UI.mercado.pagina >= totalPags ? " disabled" : "") + ">⏭</button></div>";
  zona.innerHTML = html;
}

const pedirCesionUI = (jid) => {
  // v2.2 D8: negociación previa de la cesión con el club dueño
  const j = JG.jugadores[jid];
  const dueño = JG.clubes[j.clubId];
  const box = $("modalBox");
  box.innerHTML = '<button class="close" onclick="cerrarModal()">✕</button>' +
    "<h3>Pedir cesión · " + esc(j.nombre) + "</h3>" +
    '<p style="color:var(--tx2);font-size:.85rem">' + esc(dueño.nombre) + " · sueldo " + fmtM(j.sueldo) + "/año. Negocia el % del sueldo que pagas, la duración y una opción de compra.</p>" +
    '<div style="display:flex;gap:10px;flex-wrap:wrap;margin-top:10px">' +
    '<label style="font-size:.8rem">% del sueldo que pagas<br><input type="number" id="cesPct" value="100" min="10" max="100" step="5" style="width:110px"></label>' +
    '<label style="font-size:.8rem">Duración<br><select id="cesDur" style="width:150px"><option value="media">Media temporada</option><option value="1">1 temporada</option><option value="2">2 temporadas</option></select></label>' +
    '<label style="font-size:.8rem">Opción de compra (M€)<br><input type="number" id="cesOpc" value="0" min="0" step="0.5" style="width:110px"></label></div>' +
    '<div style="display:flex;gap:8px;margin-top:12px">' +
    '<button class="btn small" onclick="enviarPedirCesion(' + jid + ')">Proponer cesión</button></div>' +
    '<div id="msgCesionPedida" style="margin-top:10px"></div>';
  $("modal").classList.add("on");
};

const enviarPedirCesion = (jid) => {
  const pct = +$("cesPct").value;
  const duracion = $("cesDur").value;
  const opcion = +$("cesOpc").value || 0;
  const r = pedirCesion(JG.clubUsuario, jid, { pctSueldoMio: pct, duracion, opcionCompra: opcion });
  const zona = $("msgCesionPedida");
  if (!zona) return;
  let html = '<div class="msg ' + (r.ok ? "ok" : r.contra ? "info" : "bad") + '">' + esc(r.msg) + "</div>";
  if (r.contra) {
    // el dueño contraoferta: aceptar sus condiciones o insistir
    html += '<div style="display:flex;gap:8px;margin-top:8px;flex-wrap:wrap">' +
      '<button class="btn small" onclick="aceptarContraCesion(' + jid + "," + r.contra.pctSueldoMio + ",'" + r.contra.duracion + "'," + r.contra.opcionCompra + ')">Aceptar sus condiciones</button>' +
      '<button class="btn small sec" onclick="pedirCesionUI(' + jid + ')">Reformular</button></div>';
  } else if (r.ok) {
    setTimeout(() => { cerrarModal(); pintarTodo(); }, 1200);
  }
  zona.innerHTML = html;
};

const aceptarContraCesion = (jid, pct, duracion, opcion) => {
  const r = pedirCesion(JG.clubUsuario, jid, { pctSueldoMio: pct, duracion, opcionCompra: opcion });
  const zona = $("msgCesionPedida");
  if (zona) zona.innerHTML = '<div class="msg ' + (r.ok ? "ok" : "bad") + '">' + esc(r.msg) + "</div>";
  if (r.ok) setTimeout(() => { cerrarModal(); pintarTodo(); }, 1200);
};

const mPag = (n) => {
  UI.mercado.pagina = n;
  pintarTodo();
};

// ---------- VISTA: ofertas recibidas ----------

export { aceptarContraCesion, enviarPedirCesion, mPag, pedirCesionUI, renderMercado };
