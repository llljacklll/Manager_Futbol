  abrirModalPartidoJugado(partido);
}
function abrirModalPartidoJugado(r) {
  const box = $("modalBox");
  let html = '<button class="close" onclick="cerrarModal()">✕</button>';
  html += "<h3>⚽ Es día de partido</h3>";
  html += '<p style="color:var(--tx2)">' + esc(JG.clubes[r.casa].nombre) + " vs " + esc(JG.clubes[r.fuera].nombre) + " · " + fechaTexto(r.dia) + "</p>";
  html += '<div style="display:flex;flex-direction:column;gap:8px;margin-top:14px">';
  html += '<button class="btn" onclick="verSimulacionPartido(' + r.id + ')">📺 Ver el partido (simulación)</button>';
  html += '<button class="btn sec" onclick="verResultadoDirecto(' + r.id + ')">⚡ Resultado directo</button>';
  html += "</div>";
  box.innerHTML = html;
  $("modal").classList.add("on");
  // NO abrir el resultado todavía
  pintarTodo();
}
window.verSimulacionPartido = (pid) => {
  cerrarModal();
  abrirReplay(pid, () => abrirPartido(pid));
};
window.verResultadoDirecto = (pid) => {
  cerrarModal();
  abrirPartido(pid);
};
window.jugarMiPartidoUI = jugarMiPartidoUI;

// v2.1: ¿mi club tiene partido hoy todavía sin jugar? (liga, copa o supercopa)
// v3.2: la jornada puede estar ya "pasada" (jAct avanzó) pero MI partido
// queda pendiente si avanzarDia lo excluyó de la simulación
function miPartidoHoyPendiente() {
  const c = clubUsuario();
  // ¿tengo hoy algún partido ya jugado?
  const jugadoHoy = JG.resultados.some(r => r.dia === JG.dia && (r.casa === c.id || r.fuera === c.id));
  if (jugadoHoy) return false;
  // liga: ¿la jornada de HOY (o de ayer si el día ya pasó sin jugarse) me incluye?
  const cal = JG.calendarios[c.comp];
  const jAct = JG.jornadas[c.comp] || 0;
  // la última jornada marcada cuyo día sea HOY o antes y con mi partido sin resultado
  for (let j = Math.max(0, jAct - 1); j < Math.min(jAct + 1, cal ? cal.length : 0); j++) {
    const diaJ = JG.plan[c.comp] ? JG.plan[c.comp][j] : null;
    if (diaJ != null && diaJ <= JG.dia && cal[j] && cal[j].some(p => p[0] === c.id || p[1] === c.id)) {
      // ¿está ese partido ya en resultados?
      const yaEsta = JG.resultados.some(r => r.comp === c.comp && r.etiqueta === "J" + (j + 1) && (r.casa === c.id || r.fuera === c.id));
      if (!yaEsta) return true;
    }
  }
  // copa / supercopa
  if (JG.copa && JG.copa.proxRonda && JG.copa.proxRonda.dia === JG.dia) {
    const cruces = JG.copa.proxRonda.cruces || [];
    if (cruces.some(cr => cr && (cr[0] === c.id || cr[1] === c.id))) return true;
  }
  return false;
}

// ============================================================
// v2.1 A18 — TABLAS ORDENABLES
// Pulsar una cabecera ordena por esa columna (toggle asc/desc).
// Orden POR/posiciones: primero en un sentido (portero→delantero);
// al pulsar de nuevo se invierte (delantero→portero).
// ============================================================
const ORDEN_POS = { POR:0, LD:1, DFC:2, LI:3, MCD:4, MC:5, MP:6, EI:7, ED:8, DC:9 };
function habilitarOrden(panel) {
  panel.querySelectorAll("table").forEach(tabla => {
    const ths = [...tabla.querySelectorAll("thead th, tr:first-child th")];
    if (!ths.length) return;
    ths.forEach((th, ix) => {
      th.style.cursor = "pointer";
      th.onclick = () => {
        const tbody = tabla.querySelector("tbody") || tabla;
        const filas = [...tbody.querySelectorAll("tr")].filter(tr => tr.querySelector("td"));
        if (filas.length < 2) return;
        // clave del estado de orden: por tabla e índice
        tabla._ord = tabla._ord || {};
        const asc = tabla._ord[ix] = !(tabla._ord[ix] === true);
        // valor de una celda: número, texto o posición
        const valorDe = td => {
          const txt = td.textContent.trim();
          // ¿es una celda con tag de posición (POR/LD/...)?
          const tag = td.querySelector(".tag");
          if (tag && ORDEN_POS[tag.textContent] != null && tag.textContent === txt.split(" ")[0]) return ORDEN_POS[tag.textContent];
          const num = parseFloat(txt.replace(",", "."));
          return isNaN(num) ? txt.toLowerCase() : num;
        };
        filas.sort((a, b) => {
          const va = valorDe(a.children[ix] || a.children[0]);
          const vb = valorDe(b.children[ix] || b.children[0]);
          if (typeof va === "number" && typeof vb === "number") return asc ? va - vb : vb - va;
          return asc ? String(va).localeCompare(String(vb)) : String(vb).localeCompare(String(va));
        });
        filas.forEach(tr => tbody.appendChild(tr));
      };
    });
  });
}

// ============================================================
// v2.3 — VISTA: VESTUARIO (recreada tras el rework del replay)
// ============================================================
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
window.hablarCon = (jid) => {
  const j = JG.jugadores[jid];
  if (!j) return;
  const box = $("modalBox");
  let html = '<button class="close" onclick="cerrarModal()">✕</button>';
  html += "<h3>💬 Conversación con " + esc(j.nombre) + "</h3>";
  html += '<p style="color:var(--tx2);font-size:.85rem">' + esc(j.pos) + " · " + j.edad + " años · moral " + Math.round(moralPct(j)) + "% · " + (j.personalidad ? nombrePersonalidad(j.personalidad) : "") + "</p>";
