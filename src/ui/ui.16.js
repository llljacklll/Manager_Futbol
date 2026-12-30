      case "robo": return "Robo de " + nom(s.jug);
      case "intercepcion": return "✋ " + nom(s.jug) + " intercepta";
      case "despeje": return "Despeje de " + nom(s.jug);
      default: return "";
    }
  }
  // interpolar entre dos snapshots (ms) y luego continuar
  function animarEntre(i0, i1, ms, luego) {
    const s0 = snaps[i0], s1 = snaps[i1];
    const inicio = performance.now();
    function paso(ahora) {
      if (detenido) return;
      const t = clamp((ahora - inicio) / ms, 0, 1);
      for (const p of s1.casa) {
        const a = estado.casa.get(p.id) || p;
        estado.casa.set(p.id, { x: a.x + (p.x - a.x) * t, y: a.y + (p.y - a.y) * t });
      }
      for (const p of s1.fuera) {
        const a = estado.fuera.get(p.id) || p;
        estado.fuera.set(p.id, { x: a.x + (p.x - a.x) * t, y: a.y + (p.y - a.y) * t });
      }
      const bx = s0.balon.x + (s1.balon.x - s0.balon.x) * t;
      const by = s0.balon.y + (s1.balon.y - s0.balon.y) * t;
      pintar(s1.min, [bx, by], $("replayMsg").textContent);
      if (t < 1) raf = requestAnimationFrame(paso);
      else if (luego) luego();
    }
    raf = requestAnimationFrame(paso);
  }
  // sucesos por minuto
  const sucesosPorMin = {};
  for (const s of r.sucesos) { (sucesosPorMin[s.min] = sucesosPorMin[s.min] || []).push(s); }

  function reproducir(soloMomentos) {
    limpiar(); detenido = false;
    gCasa = 0; gFuera = 0;
    // minutos a reproducir: todos o solo los que tienen suceso destacable
    const destacables = ["gol", "parada", "disparo_fuera", "corner"];
    let indices = [];
    for (let i = 0; i < snaps.length; i++) {
      const min = snaps[i].min;
      const hay = (sucesosPorMin[min] || []).some(s => destacables.includes(s.t));
      if (!soloMomentos || hay || i === 0) indices.push(i);
    }
    const msPorMin = soloMomentos ? 120 : 420;
    let k = 0;
    function siguiente() {
      if (detenido || k >= indices.length - 1) {
        // final
        const ult = snaps[snaps.length.length - 1] || snaps[snaps.length - 1];
        pintar(90, null, "Final del partido");
        timers.push(setTimeout(() => terminar(), 1200));
        return;
      }
      const i0 = indices[k], i1 = indices[k + 1];
      const min = snaps[i1].min;
      // sucesos de este minuto
      const sucs = sucesosPorMin[min] || [];
      let texto = "", pausa = 0;
      for (const s of sucs) {
        if (s.t === "gol") {
          if (s.eq === r.casa) gCasa++; else gFuera++;
          texto = textoDe(s); pausa = 1000;
          mostrarEventoOverlay("⚽ ¡GOOOL! " + textoDe(s));
        } else if (s.t === "gol_anulado") {
          mostrarEventoOverlay("📺 GOL ANULADO — fuera de juego (VAR)"); pausa = 900;
        } else if (s.t === "penalti") {
          mostrarEventoOverlay("🎯 ¡PENALTI!"); pausa = 800;
        } else if (s.t === "penalti_fallado") {
          mostrarEventoOverlay("🎯 Penalti fallado"); pausa = 800;
        } else if (s.t === "amarilla") {
          mostrarEventoOverlay("🟨 Amarilla para " + (JG.jugadores[s.jug] ? JG.jugadores[s.jug].nombre.split(" ").slice(-1)[0] : "?")); pausa = 700;
        } else if (destacables.includes(s.t)) {
          texto = textoDe(s); pausa = Math.max(pausa, 450);
        }
      }
      animarEntre(i0, i1, msPorMin, () => {
        if (detenido) return;
        pintar(min, [snaps[i1].balon.x, snaps[i1].balon.y], texto || $("replayMsg").textContent);
        timers.push(setTimeout(() => { k++; siguiente(); }, pausa || 40));
      });
    }
    pintar(snaps[0].min, [snaps[0].balon.x, snaps[0].balon.y], "¡Comienza el partido!");
    timers.push(setTimeout(siguiente, 800));
  }
  // v2.2 D10: banner de evento sobre el campo
  function mostrarEventoOverlay(txt) {
    const ev = document.getElementById("replayEvento");
    if (!ev) return;
    ev.textContent = txt;
    ev.style.opacity = "1";
    ev.style.transform = "translate(-50%,-50%) scale(1)";
    setTimeout(() => { ev.style.opacity = "0"; ev.style.transform = "translate(-50%,-50%) scale(.8)"; }, 1800);
  }
  function terminar() {
    detenido = true; limpiar();
    wrap.remove();
    if (alTerminar) alTerminar();
    else abrirPartido(r.id);
  }
  $("btnRepCompleto").onclick = () => reproducir(false);
  $("btnRepMomentos").onclick = () => reproducir(true);
  $("btnRepSalir").onclick = terminar;
  // arrancar automáticamente en modo momentos (rápido) para elegir
  reproducir(true);
}
window.abrirReplay = abrirReplay;

// ============================================================
// v2.1 — JUGAR MI PARTIDO: elegir ANTES si se ve la simulación
// ============================================================
function jugarMiPartidoUI() {
  const c = clubUsuario();
  // v3.2: si mi partido de HOY sigue pendiente (avanzarDia ya no lo
  // simula automáticamente), se juega directamente
  if (miPartidoHoyPendiente()) { jugarMiPartidoPendiente(); return; }
  const prox = proximoDiaPartido(c);
  // avanzar días hasta el día del partido (sin pasarlo)
  let guard = 0;
  while (guard++ < 40) {
    if (prox == null) { while (JG.dia <= DIAS_TEMPORADA) avanzarDia(); break; }
    if (!avanzarDia()) break;
    if (miPartidoHoyPendiente()) break;   // v3.2: parar en cuanto toque MI partido
    if (JG.dia >= prox) break;
  }
  if (miPartidoHoyPendiente()) { jugarMiPartidoPendiente(); return; }
  const miosHoy = JG.resultados.filter(r2 => r2.dia === JG.dia && (r2.casa === c.id || r2.fuera === c.id));
  if (!miosHoy.length) { pintarTodo(); return; }
  // v2.1: TODAVÍA NO se ha mostrado el resultado → elegir
  const r = miosHoy[miosHoy.length - 1];
  abrirModalPartidoJugado(r);
}
// v3.2: simular MI partido pendiente de hoy y ofrecer verlo o resultado
function jugarMiPartidoPendiente() {
  const c = clubUsuario();
  const comp = COMPETICIONES.find(x => x.id === c.comp);
  const jAct = JG.jornadas[c.comp] || 0;
  const cal = JG.calendarios[c.comp];
  let partido = null;
  if (cal && cal[jAct - 1]) {
    const par = cal[jAct - 1].find(p => p[0] === c.id || p[1] === c.id);
    if (par) {
      const casa = JG.clubes[par[0]], fuera = JG.clubes[par[1]];
      if (casa && fuera) partido = simularPartido(casa, fuera, c.comp, "J" + jAct, false);
    }
  }
  if (!partido) { pintarTodo(); return; }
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
