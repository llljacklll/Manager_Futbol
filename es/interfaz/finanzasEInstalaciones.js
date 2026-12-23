// FASES 3-5 — ui.js (14/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Vistas Finanzas (caja, masa salarial, conceptos y movimientos) e Instalaciones (estadio y 5 instalaciones con niveles y obras en curso).
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - vistaFinanzas: caja, masa salarial, conceptos y movimientos.
//   - vistaInstalaciones: estadio y 5 instalaciones con obras.
import { el, esc } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { alerta } from "./vistaMercadoYAlertas.js";
import { nivelDe } from "../futbol/index.js";
import { JG, clubUsuario, fechaTexto, fmtM, fmtNum, nombreTemporada } from "../core/index.js";
import { INSTALACIONES_DEF, costeMejora, diasObra, margenSalarial, masaSalarialAnual, mejorarInstalacion, presupuestoDisponible } from "../temporada/index.js";

function vistaFinanzas() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const masa = masaSalarialAnual(c);
  const concepto = c.finanzas.porConcepto;
  // los conceptos se registran con su SIGNO real (obras, ojeadores,
  // fichajes y sueldos ya son negativos): mostrarlos tal cual
  const filasConcepto = [
    ["📺 TV y patrocinios", concepto.tv],
    ["🎟️ Taquilla de partidos", concepto.taquilla],
    ["📣 Comercial y marketing", concepto.comercial],
    ["🛒 Tienda oficial", concepto.tienda],
    ["💰 Fichajes (neto)", concepto.fichajes],
    ["💵 Ventas de jugadores", concepto.ventas],
    ["🏆 Premios de copa", concepto.copa],
    ["🎓 Ojeadores y cantera", (concepto.ojeadores || 0) + (concepto.cantera || 0)],
    ["👷 Sueldos de plantilla", concepto.sueldos],
    ["🏢 Gastos generales", concepto.generales],
    ["🔧 Mantenimiento", concepto.mantenimiento],
    ["🏗️ Obras e instalaciones", concepto.instalaciones],
  ].filter(fx => fx[1] != null && fx[1] !== 0);
  const detalle = c.finanzas.detalle.slice(-40).reverse();
  const claseCaja = c.dinero >= 0 ? "dinero-ok" : "dinero-mal";
  p.innerHTML = "<h2>Finanzas · " + nombreTemporada(JG.temporada) + "</h2>" +
    '<div class="grid3">' +
    '<div class="inst"><h4>Caja actual</h4><div class="' + claseCaja + '" style="font-size:1.5rem;font-weight:800">' + fmtM(c.dinero) + "</div></div>" +
    '<div class="inst"><h4>Masa salarial</h4><div style="font-size:1.2rem;font-weight:700">' + fmtM(masa) + "/año</div>" +
    "<p>Presupuesto: " + fmtM(c.presupuestoSalarial) + " · Margen: <b class='" + (margenSalarial(c) >= 0 ? "dinero-ok" : "dinero-mal") + "'>" + fmtM(margenSalarial(c)) + "</b></p></div>" +
    '<div class="inst"><h4>Presupuesto fichajes</h4><div style="font-size:1.2rem;font-weight:700">' + fmtM(presupuestoDisponible(c)) + "</div></div></div>" +
    "<h3>Por concepto (temporada actual)</h3>" +
    '<div class="tscroll"><table><tr><th>Concepto</th><th class="num">Importe</th></tr>' +
    filasConcepto.map(([n, v]) => "<tr><td>" + n + "</td><td class='num " + (v >= 0 ? "dinero-ok" : "dinero-mal") + "'>" + (v >= 0 ? "+" : "") + fmtM(v) + "</td></tr>").join("") +
    "</table></div>" +
    "<h3>Últimos movimientos</h3>" +
    '<div class="tscroll"><table><tr><th>Fecha</th><th>Concepto</th><th class="num">Importe</th></tr>' +
    detalle.map(d => "<tr><td>" + fechaTexto(d.dia) + "</td><td>" + esc(d.concepto) + "</td><td class='num " + (d.importe >= 0 ? "dinero-ok" : "dinero-mal") + "'>" + (d.importe >= 0 ? "+" : "") + fmtM(d.importe) + "</td></tr>").join("") +
    "</table></div>";
  frag.appendChild(p);
  return frag;
}

// ---------- VISTA: instalaciones (obras con días) ----------

function vistaInstalaciones() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const filas = [];
  const obraEnCurso = (tipo) => c.obras.find(o => o.tipo === tipo);
  const nivelDe = (tipo) => tipo === "estadio" ? c.estadio.nivel : c.instalaciones[tipo].nivel;
  const nombreNivel = { estadio: "Estadio", cantera: "Cantera", ciudadDeportiva: "Ciudad deportiva", tienda: "Tienda oficial", marketing: "Marketing", medico: "Servicio médico" };
  // estadio
  const obraE = obraEnCurso("estadio");
  const costeE = costeMejora(c, "estadio");
  filas.push('<div class="inst"><h4>🏟️ ' + esc(c.estadio.nombre) + "</h4>" +
    "<p>Nivel " + c.estadio.nivel + "/10 · " + fmtNum(c.estadio.aforo) + " localidades. Cada nivel: +5.000 localidades.</p>" +
    '<div class="niveles">' + Array.from({ length: 10 }, (_, i) => "<i class='" + (i < c.estadio.nivel ? "on" : "") + "'></i>").join("") + "</div>" +
    (obraE ? '<div class="msg info">🚧 En obras: nivel ' + obraE.nivelFinal + " en " + obraE.diasRestantes + " días</div>"
      : c.estadio.nivel >= 10 ? "<span style='color:var(--ok);font-size:.85rem'>Nivel máximo</span>"
        : '<button class="btn small" onclick="mejorar(\'estadio\')">Ampliar (' + fmtM(costeE) + " · " + diasObra(c, "estadio") + " días)</button>") +
    "</div>");
  for (const tipo of ["cantera", "ciudadDeportiva", "tienda", "marketing", "medico"]) {
    const def = INSTALACIONES_DEF[tipo];
    const obra = obraEnCurso(tipo);
    const coste = costeMejora(c, tipo);
    filas.push('<div class="inst"><h4>' + def.icono + " " + def.nombre + "</h4>" +
      "<p>" + def.desc + " · Nivel " + c.instalaciones[tipo].nivel + "/" + def.max + "</p>" +
      '<div class="niveles">' + Array.from({ length: def.max }, (_, i) => "<i class='" + (i < c.instalaciones[tipo].nivel ? "on" : "") + "'></i>").join("") + "</div>" +
      (obra ? '<div class="msg info">🚧 En obras: nivel ' + obra.nivelFinal + " en " + obra.diasRestantes + " días</div>"
        : c.instalaciones[tipo].nivel >= def.max ? "<span style='color:var(--ok);font-size:.85rem'>Nivel máximo</span>"
          : '<button class="btn small" onclick="mejorar(\'' + tipo + '\')">Mejorar (' + fmtM(coste) + " · " + diasObra(c, tipo) + " días)</button>") +
      "</div>");
  }
  p.innerHTML = "<h2>Instalaciones del club</h2><div class='grid3'>" + filas.join("") + "</div>";
  frag.appendChild(p);
  return frag;
}

const mejorar = (tipo) => {
  const r = mejorarInstalacion(JG.clubUsuario, tipo);
  alerta(r.ok ? "ok" : "bad", r.msg);
  pintarTodo();
};

// ---------- VISTA: competiciones ----------

export { mejorar, vistaFinanzas, vistaInstalaciones };
