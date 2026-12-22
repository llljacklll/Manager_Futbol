
  function pintarCampo() {
    const W = cv.width, H = cv.height;
    for (let i = 0; i < 10; i++) {
      ctx2.fillStyle = i % 2 ? "#1a5230" : "#1e5c36";
      ctx2.fillRect(0, i * H / 10, W, H / 10);
    }
    ctx2.strokeStyle = "rgba(255,255,255,.4)";
    ctx2.lineWidth = 1.5;
    ctx2.strokeRect(6, 6, W - 12, H - 12);
    ctx2.beginPath(); ctx2.moveTo(W / 2, 6); ctx2.lineTo(W / 2, H - 6); ctx2.stroke();
    ctx2.beginPath(); ctx2.arc(W / 2, H / 2, 34, 0, Math.PI * 2); ctx2.stroke();
    ctx2.beginPath(); ctx2.arc(W / 2, H / 2, 2.5, 0, Math.PI * 2); ctx2.fillStyle = "rgba(255,255,255,.6)"; ctx2.fill();
    ctx2.strokeRect(6, H / 2 - 80, 95, 160);
    ctx2.strokeRect(W - 101, H / 2 - 80, 95, 160);
    ctx2.strokeRect(6, H / 2 - 34, 36, 68);
    ctx2.strokeRect(W - 42, H / 2 - 34, 36, 68);
  }
  function xyCanvas(x, y) { return [10 + x / 100 * (cv.width - 20), 10 + (100 - y) / 100 * (cv.height - 20)]; }
  function pintar(minuto, balonXY, texto) {
    pintarCampo();
    // equipo casa (ataca hacia ARRIBA)
    for (const [id, p] of estado.casa) {
      const [cx, cy] = xyCanvas(p.x, p.y);
      ctx2.beginPath(); ctx2.arc(cx, cy, 8.5, 0, Math.PI * 2);
      ctx2.fillStyle = "#a50044"; ctx2.fill();
      ctx2.strokeStyle = "rgba(255,255,255,.75)"; ctx2.lineWidth = 1.2; ctx2.stroke();
      ctx2.fillStyle = "#fff"; ctx2.font = "bold 8.5px sans-serif"; ctx2.textAlign = "center";
      ctx2.fillText((nombres[id] || "?").slice(0, 8), cx, cy - 12);
    }
    // equipo fuera
    for (const [id, p] of estado.fuera) {
      const [cx, cy] = xyCanvas(p.x, p.y);
      ctx2.beginPath(); ctx2.arc(cx, cy, 8.5, 0, Math.PI * 2);
      ctx2.fillStyle = "#004d98"; ctx2.fill();
      ctx2.strokeStyle = "rgba(255,255,255,.75)"; ctx2.lineWidth = 1.2; ctx2.stroke();
      ctx2.fillStyle = "#fff"; ctx2.font = "bold 8.5px sans-serif"; ctx2.textAlign = "center";
      ctx2.fillText((nombres[id] || "?").slice(0, 8), cx, cy - 12);
    }
    if (balonXY) {
      const [cx, cy] = xyCanvas(balonXY[0], balonXY[1]);
      ctx2.beginPath(); ctx2.arc(cx, cy, 4.5, 0, Math.PI * 2);
      ctx2.fillStyle = "#fff"; ctx2.fill();
      ctx2.strokeStyle = "#000"; ctx2.stroke();
    }
    $("replayMarcador").textContent = JG.clubes[r.casa].nombre.slice(0, 14) + " " + gCasa + " - " + gFuera + " " + JG.clubes[r.fuera].nombre.slice(0, 14) + "  ·  " + minuto + "'";
    $("replayMsg").textContent = texto || "";
  }
  function textoDe(s) {
    const nom = id => (JG.jugadores[id] ? JG.jugadores[id].nombre.split(" ").slice(-1)[0] : "?");
    switch (s.t) {
      case "gol": return "⚽ ¡GOL de " + nom(s.jug) + (s.asist ? " (as. " + nom(s.asist) + ")" : "") + "! (xG " + s.xg + ")";
      case "parada": return "🧤 ¡Parada de " + nom(s.jug) + "!";
      case "disparo_fuera": return "↗ " + nom(s.jug) + " dispara fuera";
      case "corner": return "🚩 Córner";
      case "falta": return "Falta de " + nom(s.jug);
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
