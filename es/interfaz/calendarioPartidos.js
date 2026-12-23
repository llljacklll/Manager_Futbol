// FASES 3-5 — ui.js (4/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Vista Calendario: rejilla mensual con partidos de liga/copa/supercopa; jugados clicables y futuros con simulación hasta la fecha.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - vistaPartidos: calendario mensual con resultados y simulación hasta fecha.
import { UI, el, esc } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { abrirPartido } from "./detallePartido.js";
import { miPartidoHoyPendiente } from "./jornadaYPartidoDelUsuario.js";
import { DIAS_TEMPORADA, JG, clubUsuario, fechaTexto } from "../core/index.js";
import { avanzarDia } from "../temporada/index.js";

function vistaPartidos() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  // mapa día → partidos de mi club (de TODAS las competiciones)
  const porDia = {};
  const comps = [c.comp, "CDR", "SUP"];
  const añadirCal = (dia, casa, fuera, comp) => {
    if (casa !== c.id && fuera !== c.id) return;
    (porDia[dia] = porDia[dia] || []).push({ casa, fuera, comp });
  };
  for (const compId of [c.comp, "CDR", "SUP"]) {
    const cal = JG.calendarios && JG.calendarios[compId];
    if (!cal) continue;
    cal.forEach((jornada, j) => {
      for (const [a, b] of jornada) {
        // día de la jornada: EXACTO desde JG.plan (motor), o el del
        // primer resultado ya jugado con esa etiqueta ("J3")
        let diaJ = JG.plan && JG.plan[compId] ? JG.plan[compId][j] : null;
        if (diaJ == null) {
          const jugados = JG.resultados.filter(r => r.comp === compId && r.etiqueta === "J" + (j + 1));
          if (jugados.length) diaJ = jugados[0].dia;
        }
        if (diaJ) añadirCal(diaJ, a, b, compId);
      }
    });
  }
  // resultados reales (fuente de verdad para lo ya jugado)
  for (const r of JG.resultados) {
    if (r.casa !== c.id && r.fuera !== c.id) continue;
    (porDia[r.dia] = porDia[r.dia] || []).forEach(x => { if (x.casa === r.casa && x.fuera === r.fuera && x.comp === r.comp) Object.assign(x, { jugado: true, r }); });
  }
  const diasConPartido = Object.keys(porDia).map(Number).sort((a, b) => a - b);
  // mes mostrado (por defecto el actual)
  const fechaDeDia = (dia) => new Date(2026, 7, 10 + (dia - 1));
  const hoy = fechaDeDia(JG.dia);
  if (UI.calendarioMes == null) UI.calendarioMes = { y: hoy.getFullYear(), m: hoy.getMonth() };
  const { y, m } = UI.calendarioMes;
  const nombreMes = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"][m];
  // construir rejilla del mes (lun-dom)
  const primero = new Date(y, m, 1);
  const desplaz = (primero.getDay() + 6) % 7;   // lunes=0
  const diasMes = new Date(y, m + 1, 0).getDate();
  let html = "<h2>Calendario — " + nombreMes + " " + y + "</h2>" +
    '<div style="display:flex;gap:8px;align-items:center;margin-bottom:10px">' +
    '<button class="btn small sec" id="calPrev">◀ Mes anterior</button>' +
    '<button class="btn small sec" id="calHoy">Hoy</button>' +
    '<button class="btn small sec" id="calNext">Mes siguiente ▶</button></div>' +
    '<div class="tscroll"><table class="calendario"><tr><th>Lun</th><th>Mar</th><th>Mié</th><th>Jue</th><th>Vie</th><th>Sáb</th><th>Dom</th></tr><tr>';
  for (let i = 0; i < desplaz; i++) html += "<td class='calvacio'></td>";
  for (let d = 1; d <= diasMes; d++) {
    const fecha = new Date(y, m, d);
    const dia = Math.round((fecha - new Date(2026, 7, 10)) / 86400000) + 1;
    const esHoy = fecha.toDateString() === hoy.toDateString();
    const partidos = (porDia[dia] || []).filter(x => x.jugado || dia >= 1);
    const futuro = dia > JG.dia;
    let cls = "caldia" + (esHoy ? " calhoy" : "") + (futuro ? " calfuturo" : "");
    let contenido = "<b>" + d + "</b>";
    if (partidos.length) {
      for (const x of partidos.slice(0, 2)) {
        const rival = x.casa === c.id ? x.fuera : x.casa;
        const nomRival = JG.clubes[rival] ? JG.clubes[rival].nombre : "?";
        const etiqueta = x.comp === "CDR" ? "Copa" : x.comp === "SUP" ? "Superc" : (x.comp === c.comp ? "Liga" : x.comp);
        if (x.jugado && x.r) {
          const esCasa = x.r.casa === c.id;
          const gMio = esCasa ? x.r.gC : x.r.gF, gRiv = esCasa ? x.r.gF : x.r.gC;
          const res = gMio > gRiv ? "V" : gMio < gRiv ? "D" : "E";
          contenido += '<div class="calpart caljugado" data-pid="' + x.r.id + '" title="Ver resumen"><span class="tag ' + (res === "V" ? "MD" : res === "D" ? "DEL" : "POR") + '">' + res + "</span> " + (x.r.casa === c.id ? "🏠" : "✈️") + " " + esc(nomRival) + " <b>" + x.r.gC + "-" + x.r.gF + "</b></div>";
        } else if (!futuro) {
          // debería haberse jugado pero no está en resultados (p. ej. eliminatoria no definida)
          contenido += '<div class="calpart">' + esc(etiqueta) + " · " + (x.casa === c.id ? "vs" : "en") + " " + esc(nomRival) + "</div>";
        } else {
          contenido += '<div class="calpart calfut" data-dia="' + dia + '">' + esc(etiqueta) + " · " + (x.casa === c.id ? "vs" : "en") + " " + esc(nomRival) + "</div>";
        }
      }
      if (partidos.length > 2) contenido += '<div class="calpart">+' + (partidos.length - 2) + " más</div>";
    }
    html += "<td class='" + cls + "'>" + contenido + "</td>";
    if ((desplaz + d) % 7 === 0) html += "</tr><tr>";
  }
  html += "</tr></table></div>";
  html += '<p style="color:var(--tx2);font-size:.8rem;margin-top:8px">Pulsa un partido jugado para ver el resumen. Pulsando un partido futuro se ofrece simular todos los días hasta esa fecha. El calendario muestra liga, Copa del Rey y Supercopa.</p>';
  p.innerHTML = html;
  frag.appendChild(p);
  p.querySelector("#calPrev").onclick = () => { let { y, m } = UI.calendarioMes; m--; if (m < 0) { m = 11; y--; } UI.calendarioMes = { y, m }; pintarTodo(); };
  p.querySelector("#calNext").onclick = () => { let { y, m } = UI.calendarioMes; m++; if (m > 11) { m = 0; y++; } UI.calendarioMes = { y, m }; pintarTodo(); };
  p.querySelector("#calHoy").onclick = () => { const f = fechaDeDia(JG.dia); UI.calendarioMes = { y: f.getFullYear(), m: f.getMonth() }; pintarTodo(); };
  p.querySelectorAll(".caljugado").forEach(x => x.onclick = () => abrirPartido(+x.dataset.pid));
  p.querySelectorAll(".calfut").forEach(x => x.onclick = () => {
    const dia = +x.dataset.dia;
    if (dia <= JG.dia) return;
    if (!confirm("¿Simular todos los partidos día a día hasta el " + fechaTexto(dia) + "?")) return;
    let guard = 0;
    while (JG.dia < dia && JG.dia <= DIAS_TEMPORADA && guard++ < 400) {
      if (miPartidoHoyPendiente()) break;   // mi partido: lo juega el usuario
      if (!avanzarDia()) break;
    }
    pintarTodo();
  });
  return frag;
}

// ---------- VISTA: plantilla ----------

export { vistaPartidos };
