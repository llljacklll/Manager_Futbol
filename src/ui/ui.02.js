      const total = (pct ? 100 : (a + b)) || 1;
      const pa = pct ? a : Math.round(a / total * 100);
      const pb = pct ? b : Math.round(b / total * 100);
      return "<tr><td class='num' style='width:15%'>" + a + "</td><td style='text-align:center;width:70%'><div style='background:rgba(255,255,255,.08);border-radius:4px;overflow:hidden'><div style='background:var(--gold);height:8px;width:" + pa + "%;float:right'></div><div style='background:#4a90d9;height:8px;width:" + pb + "%;float:left'></div></div><div style='font-size:.72rem;color:var(--tx2)'>" + nombre + "</div></div></td><td class='num' style='width:15%'>" + b + "</td></tr>";
    };
    html += "<h3>Estadísticas</h3><div class='tscroll'><table style='font-size:.85rem'>";
    html += "<tr><td class='num' style='color:var(--gold);font-weight:700'>" + sC.posesion + "%</td><td style='text-align:center;color:var(--tx2);font-size:.78rem'>POSESIÓN</td><td class='num' style='color:#4a90d9;font-weight:700'>" + sF.posesion + "%</td></tr>";
    html += fila("xG", sC.xg, sF.xg, true);
    html += fila("Disparos", sC.disparos, sF.disparos);
    html += fila("A puerta", sC.disparosPuerta, sF.disparosPuerta);
    html += fila("Precisión de pase", sC.precision + "%", sF.precision + "%", true);
    html += fila("Pases", sC.pases, sF.pases);
    html += fila("Corners", sC.corners, sF.corners);
    html += fila("Entradas", sC.entradas, sF.entradas);
    html += fila("Intercepciones", sC.intercepciones, sF.intercepciones);
    html += fila("Paradas", sC.paradas, sF.paradas);
    html += fila("Faltas", sC.faltas, sF.faltas);
    html += "</table></div>";
    // botón replay 2D: solo si no se ha visto ya y el partido lo permite
    if (!r._visto && r.snapshots && r.snapshots.length) {
      html += '<div style="margin-top:10px;text-align:center"><button class="btn" onclick="abrirReplay(' + r.id + ')">▶ Ver el partido (2D)</button></div>';
    }
  }
  // alineaciones con notas
  html += "<h3>Once inicial</h3>";
  for (const [clubId, alin, esCasa] of [[r.casa, r.alinC, true], [r.fuera, r.alinF, false]]) {
    const club = JG.clubes[clubId];
    html += "<p style='margin:6px 0 2px'><b>" + (esCasa ? "🏠" : "✈️") + " " + esc(club.nombre) + "</b></p><div class='tscroll'><table><tr><th>Jugador</th><th>Pos</th><th class='num'>Nota</th><th>Min</th><th>G</th><th>A</th></tr>";
    for (const id of alin.once) {
      const j = JG.jugadores[id];
      if (!j) continue;
      const notas = j.notas;
      html += "<tr><td>" + esc(j.nombre.split(" ").slice(-1)[0]) + (alin.repos[id] ? ' <span style="color:var(--tx2);font-size:.72rem">(' + alin.repos[id] + ")</span>" : "") + "</td><td><span class='tag " + j.pos + "'>" + j.pos + "</span></td><td class='num'>" + (notas.length ? notas[0].toFixed(1) : "-") + "</td><td class='num'>90'</td><td class='num'>" + "</td><td></td></tr>";
    }
    html += "</table></div>";
  }
  box.innerHTML = html;
  $("modal").classList.add("on");
}
window.abrirPartido = abrirPartido;

// ---------- VISTA: partidos ----------
// v3.2 — CALENDARIO por mes: todos los partidos de MI equipo (jornada,
// copa, supercopa). Los jugados muestran resultado y al pulsarlos abren
// el resumen; una fecha futura ofrece simular día a día hasta ella.
const CAL_MS_DIA = 86400000;
const CAL_BASE_UTC = Date.UTC(2026, 7, 10);
const CAL_MESES = ["Enero","Febrero","Marzo","Abril","Mayo","Junio","Julio","Agosto","Septiembre","Octubre","Noviembre","Diciembre"];
const fechaDeDia = (dia) => new Date(CAL_BASE_UTC + (dia - 1) * CAL_MS_DIA);
const diaDeFecha = (y, m, d) => Math.round((Date.UTC(y, m, d) - CAL_BASE_UTC) / CAL_MS_DIA) + 1;

function escudoHtml(clubId) {
  const cl = JG.clubes && JG.clubes[clubId];
  const cols = (cl && Array.isArray(cl.colores) && cl.colores.length >= 2) ? cl.colores : ["#334155", "#1e293b"];
  const sig = esc(((cl && cl.nombre) || "?").split(/\s+/).map(w => w[0]).join("").slice(0, 2).toUpperCase());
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
    `<button class="btn small sec" id="calNext">Mes siguiente ▶</button></div>` +
    `<div class="calmeta"><span>Partidos mes: <b>${nPartMes}</b></span><span>Balance: <b class="dinero-ok">${v}V</b> · <b>${e}E</b> · <b class="dinero-mal">${dRes}D</b></span><span>Liga · Copa · Superc</span></div>` +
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
    td.onclick = async () => {
      const dia = +td.dataset.dia;
      if (dia <= JG.dia) return;
      if (!confirm("¿Simular todos los partidos día a día hasta el " + fechaTexto(dia) + "?")) return;
      const diaIni = JG.dia;
      const resAntes = JG.resultados.length;
      const box = el("div", "panel");
      box.style.cssText = "margin-bottom:10px;border-color:var(--gold);background:rgba(245,197,66,.08)";
      const totalDias = Math.max(1, dia - diaIni);
      let partSim = 0;
