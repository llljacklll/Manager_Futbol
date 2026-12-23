// FASES 3-5 — ui.js (11/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Vista Mercado: panel de filtros de fichajes (tipo, posición, media, valor, cláusula, edad, orden) y utilidad global de alertas temporales.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - vistaMercado: mercado con filtros y paginación.
//   - alerta: aviso global temporal.
import { $, UI, el, esc } from "./baseInterfazYInicio.js";
import { renderMercado } from "./resultadosMercadoYCesiones.js";
import { q } from "../motor/index.js";
import { POSICIONES, clubUsuario, enVentanaFichajes, fmtM } from "../core/index.js";
import { margenSalarial, presupuestoDisponible } from "../temporada/index.js";

function alerta(tipo, msg) {
  const v = $("vista");
  const d = el("div", "msg " + tipo, esc(msg));
  v.insertBefore(d, v.firstChild);
  setTimeout(() => d.remove(), 6000);
}

// ---------- VISTA: mercado (paginado, filtros, orden) ----------

function vistaMercado() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  if (!UI.filtros.mercado) UI.filtros.mercado = { tipo: "libres", pos: "TODAS", q: "", orden: "media", dir: "desc", minMedia: "", maxValor: "", maxClausula: "", minEdad: "", maxEdad: "" };
  const f = UI.filtros.mercado;
  const enVentana = enVentanaFichajes();
  p.innerHTML = "<h2>Mercado de fichajes</h2>" +
    (enVentana ? "" : '<div class="msg info">El mercado está <b>cerrado</b> (ventanas: días 1-30 agosto y 180-225 enero). Puedes explorar y negociar, pero los fichajes se cierran en ventana.</div>') +
    "<p style='color:var(--tx2);font-size:.85rem;margin-bottom:10px'>Presupuesto: <b>" + fmtM(presupuestoDisponible(c)) + "</b> · Margen salarial: <b>" + fmtM(margenSalarial(c)) + "</b>. Tus jugadores y los canteranos de otros clubes no aparecen (no son fichables).</p>" +
    '<div class="mercadoFiltros">' +
    '<label style="font-size:.8rem;color:var(--tx2)">Ver<br><select id="mTipo">' +
    '<option value="libres"' + (f.tipo === "libres" ? " selected" : "") + ">Agentes libres</option>" +
    '<option value="transferibles"' + (f.tipo === "transferibles" ? " selected" : "") + ">Transferibles</option>" +
    '<option value="fincontrato"' + (f.tipo === "fincontrato" ? " selected" : "") + ">Fin de contrato (&lt;6 meses)</option>" +
    '<option value="clausula"' + (f.tipo === "clausula" ? " selected" : "") + ">Cláusula asequible</option>" +
    '<option value="cedibles"' + (f.tipo === "cedibles" ? " selected" : "") + ">Cedibles (cesión)</option>" +
    '<option value="todos"' + (f.tipo === "todos" ? " selected" : "") + ">Todos</option>" +
    "</select></label>" +
    '<label style="font-size:.8rem;color:var(--tx2)">Posición<br><select id="mPos"><option>TODAS</option>' + POSICIONES.map(pp => '<option' + (f.pos === pp ? " selected" : "") + ">" + pp + "</option>").join("") + "</select></label>" +
    '<label style="font-size:.8rem;color:var(--tx2)">Buscar<br><input type="text" id="mQ" value="' + esc(f.q) + '" placeholder="Nombre..."></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Media mín.<br><input type="number" id="mMinMedia" value="' + f.minMedia + '" min="40" max="95" style="width:70px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Valor máx. (M€)<br><input type="number" id="mMaxValor" value="' + f.maxValor + '" min="0" step="0.5" style="width:90px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Cláusula máx. (M€)<br><input type="number" id="mMaxClausula" value="' + f.maxClausula + '" min="0" step="0.5" style="width:90px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Edad mín.<br><input type="number" id="mMinEdad" value="' + f.minEdad + '" min="16" max="40" style="width:64px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Edad máx.<br><input type="number" id="mMaxEdad" value="' + f.maxEdad + '" min="16" max="40" style="width:64px"></label>' +
    '<label style="font-size:.8rem;color:var(--tx2)">Ordenar por<br><select id="mOrden">' +
    '<option value="media"' + (f.orden === "media" ? " selected" : "") + ">Media</option>" +
    '<option value="valor"' + (f.orden === "valor" ? " selected" : "") + ">Valor</option>" +
    '<option value="clausula"' + (f.orden === "clausula" ? " selected" : "") + ">Cláusula</option>" +
    '<option value="edad"' + (f.orden === "edad" ? " selected" : "") + ">Edad</option>" +
    '<option value="potencial"' + (f.orden === "potencial" ? " selected" : "") + ">Potencial</option>" +
    "</select></label>" +
    '<label style="font-size:.8rem;color:var(--tx2)">Dirección<br><select id="mDir"><option value="desc"' + (f.dir === "desc" ? " selected" : "") + '>↓</option><option value="asc"' + (f.dir === "asc" ? " selected" : "") + '>↑</option></select></label>' +
    '<button class="btn small" id="mBuscar">Buscar</button></div>' +
    '<div id="mResultados"></div>';
  frag.appendChild(p);
  const q = sel => p.querySelector(sel);
  const cargar = () => {
    f.tipo = q("#mTipo").value; f.pos = q("#mPos").value; f.q = q("#mQ").value;
    f.minMedia = q("#mMinMedia").value; f.maxValor = q("#mMaxValor").value; f.maxClausula = q("#mMaxClausula").value;
    f.minEdad = q("#mMinEdad").value; f.maxEdad = q("#mMaxEdad").value;
    f.orden = q("#mOrden").value; f.dir = q("#mDir").value;
    renderMercado(q("#mResultados"), f);
  };
  q("#mBuscar").onclick = cargar;
  for (const id of ["#mTipo","#mPos","#mOrden","#mDir"]) q(id).onchange = cargar;
  q("#mQ").onkeydown = e => { if (e.key === "Enter") cargar(); };
  cargar();
  return frag;
}

export { alerta, vistaMercado };
