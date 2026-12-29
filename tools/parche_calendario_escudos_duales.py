from pathlib import Path
import re

ROOT = Path(".")

CSS_EXTRA = """table.calendario td{height:auto;min-height:76px}
.calcard{display:flex;flex-direction:column;gap:2px;margin-top:3px;padding:4px 5px;border-radius:6px;background:rgba(255,255,255,.06);line-height:1.15}
.calcard.caljugado:hover,.calcard.calfut:hover{background:rgba(255,255,255,.16)}
.calhead{display:flex;align-items:center;justify-content:space-between;gap:4px;font-size:.62rem;color:var(--tx2)}
.calescudos{display:flex;align-items:center;justify-content:center;gap:5px;margin:1px 0}
.calvs{font-size:.62rem;font-weight:700;color:var(--tx2)}
.calnames{font-size:.63rem;text-align:center;white-space:normal;word-break:break-word;line-height:1.12}"""

CAL_ES = """// Vista Calendario: rejilla mensual con escudos local/visitante, nombres completos y simulación hasta fecha.
import { UI, el, esc } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { abrirPartido } from "./detallePartido.js";
import { miPartidoHoyPendiente } from "./jornadaYPartidoDelUsuario.js";
import { DIAS_TEMPORADA, JG, clubUsuario, fechaTexto } from "../core/index.js";
import { avanzarDia } from "../temporada/index.js";

const CAL_MS_DIA = 86400000;
const CAL_BASE_UTC = Date.UTC(2026, 7, 10);
const CAL_MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const fechaDeDia = (dia) => new Date(CAL_BASE_UTC + (dia - 1) * CAL_MS_DIA);
const diaDeFecha = (y, m, d) => Math.round((Date.UTC(y, m, d) - CAL_BASE_UTC) / CAL_MS_DIA) + 1;

function escudoHtml(clubId) {
  const cl = JG.clubes && JG.clubes[clubId];
  const cols = (cl && Array.isArray(cl.colores) && cl.colores.length >= 2) ? cl.colores : ["#334155", "#1e293b"];
  const sig = esc(((cl && cl.nombre) || "?").split(/\\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase());
  return `<span class="calmini" style="background:linear-gradient(135deg,${esc(cols[0])} 50%,${esc(cols[1])} 50%)">${sig}</span>`;
}

function vistaPartidos() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  const porDia = {};
  const addCal = (dia, casa, fuera, comp) => {
    if (casa !== c.id && fuera !== c.id) return;
    (porDia[dia] = porDia[dia] || []).push({ casa, fuera, comp });
  };
  for (const compId of [c.comp, "CDR", "SUP"]) {
    const cal = JG.calendarios && JG.calendarios[compId];
    if (!cal) continue;
    cal.forEach((jornada, j) => {
      for (const [a, b] of jornada) {
        let diaJ = JG.plan && JG.plan[compId] ? JG.plan[compId][j] : null;
        if (diaJ == null) {
          const jug = JG.resultados.find(r => r.comp === compId && r.etiqueta === "J" + (j + 1));
          if (jug) diaJ = jug.dia;
        }
        if (diaJ) addCal(diaJ, a, b, compId);
      }
    });
  }
  for (const r of JG.resultados) {
    if (r.casa !== c.id && r.fuera !== c.id) continue;
    (porDia[r.dia] = porDia[r.dia] || []).forEach(x => {
      if (x.casa === r.casa && x.fuera === r.fuera && x.comp === r.comp) Object.assign(x, { jugado: true, r });
    });
  }
  const diasPart = Object.keys(porDia).map(Number).sort((a, b) => a - b);
  const proxDia = diasPart.find(d => d >= JG.dia && (porDia[d] || []).some(x => !x.jugado));
  const hoy = fechaDeDia(JG.dia);
  if (!UI.calendarioMes) UI.calendarioMes = { y: hoy.getUTCFullYear(), m: hoy.getUTCMonth() };
  const { y, m } = UI.calendarioMes;
  const primero = new Date(Date.UTC(y, m, 1));
  const desplaz = (primero.getUTCDay() + 6) % 7;
  const diasMes = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  let v = 0, e = 0, dRes = 0, nPartMes = 0;

  let rows = "<tr>";
  for (let i = 0; i < desplaz; i++) rows += "<td class='calvacio'></td>";
  for (let d = 1; d <= diasMes; d++) {
    const dia = diaDeFecha(y, m, d);
    const esHoy = dia === JG.dia;
    const futuro = dia > JG.dia;
    const esProx = dia === proxDia;
    const partidos = (porDia[dia] || []).filter(x => x.jugado || dia >= 1);
    const cls = "caldia" + (esHoy ? " calhoy" : "") + (futuro ? " calfut" : "") + (esProx ? " calprox" : "");
    let cell = "<b>" + d + "</b>" + (esProx ? " <span class='tag POR' style='font-size:.58rem;padding:0 4px'>PRÓX</span>" : "");
    for (const x of partidos) {
      nPartMes++;
      const nomC = JG.clubes[x.casa] ? JG.clubes[x.casa].nombre : "?";
      const nomF = JG.clubes[x.fuera] ? JG.clubes[x.fuera].nombre : "?";
      const et = x.comp === "CDR" ? "Copa" : x.comp === "SUP" ? "Superc" : "Liga";
      if (x.jugado && x.r) {
        const esCasa = x.r.casa === c.id;
        const gM = esCasa ? x.r.gC : x.r.gF, gR = esCasa ? x.r.gF : x.r.gC;
        const res = gM > gR ? (v++, "V") : gM < gR ? (dRes++, "D") : (e++, "E");
        const tagCls = res === "V" ? "MD" : res === "D" ? "DEL" : "POR";
        cell += `<div class="calcard caljugado" data-pid="${x.r.id}" title="Ver resumen"><div class="calhead"><span>${esc(et)}</span><span class="tag ${tagCls}">${res}</span></div><div class="calescudos">${escudoHtml(x.r.casa)}<span class="calvs">${x.r.gC}-${x.r.gF}</span>${escudoHtml(x.r.fuera)}</div><div class="calnames">${esc(nomC)} — ${esc(nomF)}</div></div>`;
      } else {
        cell += `<div class="calcard${futuro ? " calfut" : ""}"><div class="calhead"><span>${esc(et)}</span><span>${x.casa === c.id ? "🏠" : "✈️"}</span></div><div class="calescudos">${escudoHtml(x.casa)}<span class="calvs">vs</span>${escudoHtml(x.fuera)}</div><div class="calnames">${esc(nomC)} — ${esc(nomF)}</div></div>`;
      }
    }
    rows += `<td class="${cls}"${futuro ? ` data-dia="${dia}" title="Pulsar para simular hasta ${esc(fechaTexto(dia))}"` : ""}>${cell}</td>`;
    if ((desplaz + d) % 7 === 0) rows += "</tr><tr>";
  }
  rows += "</tr>";

  p.innerHTML = `<h2>Calendario — ${CAL_MESES[m]} ${y}</h2>` +
    `<div style="display:flex;gap:8px;align-items:center;margin-bottom:8px;flex-wrap:wrap">` +
    `<button class="btn small sec" id="calPrev">◀ Mes anterior</button>` +
    `<button class="btn small sec" id="calHoy">Hoy</button>` +
    (proxDia ? `<button class="btn small sec" id="calProx">Próx. partido (${esc(fechaTexto(proxDia))})</button>` : "") +
    `<button class="btn small sec" id="ca
    `<div class="calmeta"><span>Partidos mes: <b>${nPartMes}</b></s
    `<div class="tscroll"><table class="calendario"><tr><th>Lun</th><th>Mar</th><th>Mié</th><th>Jue</th><th>Vie</th><th>Sáb</th><th>Dom</th></tr>${rows}</table></div>` +
    `<p style="color:var(--tx2);font-size:.8rem;margin-top:8px">Pulsa un partido jugado para ver su resumen. Pulsa cualquier día futuro para simular hasta esa fecha.</p>`;
  frag.appendChild(p);

  const irMes = (f) => { UI.calendarioMes = { y: f.getUTCFullYear(), m: f.getUTCMonth() }; pintarTodo(); };
  p.querySelector("#calPrev").onclick = () => irMes(new Date(Date.UTC(y, m - 1, 1)));
  p.querySelector("#calNext").onclick = () => irMes(new Date(Date.UTC(y, m + 1, 1)));
  p.querySelector("#calHoy").onclick = () => irMes(fechaDeDia(JG.dia));
  const btnProx = p.querySelector("#calProx");
  if (btnProx && proxDia) btnProx.onclick = () => irMes(fechaDeDia(proxDia));
  p.querySelectorAll(".caljugado").forEach(elJ => {
    elJ.onclick = (ev) => { ev.stopPropagation(); abrirPartido(+elJ.dataset.pid); };
  });
  p.querySelectorAll("td.calfut[data-dia]").forEach(td => {
    td.onclick = () => {
      const dia = +td.dataset.dia;
      if (dia <= JG.dia) return;
      if (!confirm("¿Simular todos los partidos día a día hasta el " + fechaTexto(dia) + "?")) return;
      let guard = 0;
      while (JG.dia < dia && JG.dia <= DIAS_TEMPORADA && guard++ < 400) {
        if (miPartidoHoyPendiente()) break;
        if (!avanzarDia()) break;
      }
      pintarTodo();
    };
  });
  return frag;
}

export { vistaPartidos };
"""

anchor = ".calmeta{display:flex;gap:10px;flex-wrap:wrap;font-size:.78rem;color:var(--tx2);margin-bottom:8px}"
for html_rel in ["index.html", "index_modulos.html", "manager-futbol-espana.html"]:
    hp = ROOT / html_rel
    if not hp.exists():
        continue
    ht = hp.read_text(encoding="utf-8")
    if ".calcard" not in ht and anchor in ht:
        ht = ht.replace(anchor, anchor + "\n" + CSS_EXTRA, 1)
        hp.write_text(ht, encoding="utf-8")
        print(f"OK CSS: {html_rel}")

cal_p = ROOT / "es/interfaz/calendarioPartidos.js"
cal_p.write_text(CAL_ES, encoding="utf-8")
print(f"OK ES: {cal_p} ({cal_p.stat().st_size} B)")

helpers_block = (
    "const CAL_MS_DIA = 86400000;\n"
    "const CAL_BASE_UTC = Date.UTC(2026, 7, 10);\n"
    'const CAL_MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];\n'
    "const fechaDeDia = (dia) => new Date(CAL_BASE_UTC + (dia - 1) * CAL_MS_DIA);\n"
    "const diaDeFecha = (y, m, d) => Math.round((Date.UTC(y, m, d) - CAL_BASE_UTC) / CAL_MS_DIA) + 1;\n"
    "function escudoHtml(clubId) {\n"
    "  const cl = JG.clubes && JG.clubes[clubId];\n"
    '  const cols = (cl && Array.isArray(cl.colores) && cl.colores.length >= 2) ? cl.colores : ["#334155", "#1e293b"];\n'
    '  const sig = esc(((cl && cl.nombre) || "?").split(/\\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase());\n'
    '  return `<span class="calmini" style="background:linear-gradient(135deg,${esc(cols[0])} 50%,${esc(cols[1])} 50%)">${sig}</span>`;\n'
    "}\n"
)
body_es = CAL_ES.split("function vistaPartidos() {")[1].split("\nexport { vistaPartidos };")[0]
fn_ui = helpers_block + "function vistaPartidos() {" + body_es
pat = re.compile(
    r"(?:const CAL_MS_DIA = .*?function escudoHtml\(clubId\) \{.*?\n\}\n)?function vistaPartidos\(\)\s*\{.*?\n\}\n\n// ---------- VISTA: plantilla ----------",
    re.S,
)

for target in ["ui.js", "manager-futbol-espana.html"]:
    tp = ROOT / target
    if not tp.exists():
        continue
    tt = tp.read_text(encoding="utf-8")
    if pat.search(tt):
        tt = pat.sub(fn_ui + "\n// ---------- VISTA: plantilla ----------", tt, count=1)
        tp.write_text(tt, encoding="utf-8")
        print(f"OK: {target}")
    else:
        print(f"WARN: no se encontró vistaPartidos en {target}")
