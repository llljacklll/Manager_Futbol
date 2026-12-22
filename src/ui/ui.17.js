    const jugadores = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null);
    let n = 0;
    for (const j of jugadores) {
      const esTitular = j.energia < 92 || j._ultimoPartidoDia === JG.dia || (j.pj > 3 && j.minutos / j.pj >= 60 && j._ultimoPartidoDia != null && JG.dia - j._ultimoPartidoDia <= 7);
      if (grupo === "titulares" && !esTitular) continue;
      if (grupo === "suplentes" && esTitular) continue;
      j.entreno = foco; n++;
    }
    alerta("ok", "Foco " + foco + " aplicado a " + n + " jugador(es).");
    pintarTodo();
  };
  p.querySelector("#btnFocoTodos").onclick = () => aplicarColectivo("todos");
  p.querySelector("#btnFocoTitulares").onclick = () => aplicarColectivo("titulares");
  p.querySelector("#btnFocoSuplentes").onclick = () => aplicarColectivo("suplentes");
  p.querySelectorAll(".selFoco").forEach(sel => {
    sel.value = JG.jugadores[+sel.dataset.jid].entreno || "ninguno";
    sel.onchange = () => {
      const j = JG.jugadores[+sel.dataset.jid];
      if (sel.value === "posicion") {
        // pedir la posición objetivo con un prompt sencillo
        const TODAS = Object.keys(POS_LINEA).filter(p2 => p2 !== "POR" && p2 !== j.pos && !(j.posicionesAlt || []).includes(p2));
        const pos = prompt("¿Qué posición debe entrenar " + j.nombre + "?\nOpciones: " + TODAS.join(", "), TODAS[0] || "");
        if (!pos) { sel.value = j.entreno || "ninguno"; return; }
        const r = asignarEntrenoPosicion(+sel.dataset.jid, pos.toUpperCase());
        alerta(r.ok ? "ok" : "bad", r.msg);
        pintarTodo();
        return;
      }
      const r = asignarEntreno(+sel.dataset.jid, sel.value);
      alerta(r.ok ? "ok" : "bad", r.msg);
    };
    // evitar que el clic en el select abra la ficha
    sel.onclick = e => e.stopPropagation();
  });
  p.querySelectorAll(".jrow").forEach(row => row.onclick = () => abrirFichaJugador(+row.dataset.jid));
  return frag;
}

// ---------- ficha: botones extra (v2.1) ----------
// · Recuperar cedido a otro club (si eres el dueño)
// · Subir al primer equipo: jugadores de mi filial
// · Bajar al filial / Fijar: SOLO jugadores subidos desde el filial
// · Devolver cedido llegado a mi club
function accionesExtraFicha(j) {
  const c = clubUsuario();
  const esMio = j.clubId === c.id && j.cedidoA == null;
  const botones = [];
  // RECUPERAR CEDIDO A OTRO CLUB (soy el dueño)
  if (j.cedidoDe === c.id && j.cedidoA != null && j.cedidoA > 0) {
    const coste = costeRecuperarCedido(j, c);
    botones.push('<button class="btn small" onclick="recuperarCedidoUI(' + j.id + ')" title="Coste de la recuperación">↩ Recuperar cesión (' + fmtM(coste) + ")</button>");
  }
  // jugador de mi FILIAL: subir al primer equipo
  if (c.filialId && JG.clubes[c.filialId] && j.clubId === JG.clubes[c.filialId].id) {
    botones.push('<button class="btn small" onclick="subir1erUI(' + j.id + ')">⬆ Subir al primer equipo</button>');
  }
  // subido del filial en mi plantilla: bajar o fijar
  if (esMio && j.delFilial && !j.fijoPrimero) {
    botones.push('<button class="btn small sec" onclick="bajarFilialUI(' + j.id + ')">⬇ Bajar al filial</button>');
    botones.push('<button class="btn small sec" onclick="fijar1erUI(' + j.id + ')">📌 Fijar en el 1er equipo</button>');
  }
  // cedido por otro club A MI CLUB: devolverlo
  if (j.cedidoDe != null && j.cedidoDe > 0 && j.cedidoDe !== c.id && j.clubId === c.id) {
    botones.push('<button class="btn small sec" onclick="devolverCedidoUI(' + j.id + ')">↩ Devolver al club dueño</button>');
  }
  return botones.length ? '<div style="margin-top:14px">' + botones.join(" ") + "</div>" : "";
}
window.recuperarCedidoUI = (jid) => {
  const r = recuperarCedido(JG.clubUsuario, jid);
  msgFicha(esc(r.msg), r.ok ? "ok" : "bad");
  if (r.ok) { cerrarModal(); pintarTodo(); }
};
window.devolverCedidoUI = (jid) => {
  const j = JG.jugadores[jid];
  const c = clubUsuario();
  if (!j || j.cedidoDe == null) return;
  const dueño = JG.clubes[j.cedidoDe];
  if (!dueño) return;
  c.plantilla = c.plantilla.filter(id => id !== jid);
  dueño.plantilla.push(jid);
  j.clubId = dueño.id;
  j.cedidoA = null; j.cedidoDe = null;
  msgFicha(esc(j.nombre + " vuelve a " + dueño.nombre + "."), "ok");
  setTimeout(() => { cerrarModal(); pintarTodo(); }, 700);
};

// ============================================================
// v2.1 — REPLAY 2D REALISTA DEL PARTIDO
// Reproduce los SNAPSHOTS por minuto que grabó el motor: cada jugador
// en su posición real (porteros en su área, líneas formadas). El
// balón sigue los sucesos. Modos: completo, momentos clave, directo.
// Se llama ANTES de mostrar el resultado (elección del usuario).
// ============================================================
function abrirReplay(pid, alTerminar) {
  const r = JG.resultados.find(x => x.id === pid);
  if (!r) { alerta("bad", "Partido no encontrado."); return; }
  r._visto = true;   // v2.2: ya no se ofrece otra vez el botón
  if (!r.snapshots || !r.snapshots.length) {
    // v2.2 D10: partidos sin snapshots (anteriores a v2.1) → solo crónica
    if (alTerminar) alTerminar(); else abrirPartido(pid);
    return;
  }
  cerrarModal();
  const wrap = el("div", "panel");
  wrap.id = "replayPanel";
  wrap.style.cssText = "max-width:860px;margin:0 auto;position:relative";
  let html = "<h2>Partido en directo · " + esc(JG.clubes[r.casa].nombre) + " - " + esc(JG.clubes[r.fuera].nombre) + "</h2>";
  html += '<div style="position:relative;background:linear-gradient(180deg,#1e5c2f,#164a25);border:2px solid #2d7a3f;border-radius:12px;overflow:hidden">';
  html += '<canvas id="cvReplay" width="680" height="400" style="width:100%;height:auto;display:block"></canvas>';
  html += '<div id="replayMarcador" style="position:absolute;top:8px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.55);color:#fff;padding:4px 14px;border-radius:16px;font-weight:700;font-size:.9rem"></div>';
  html += '<div id="replayMsg" style="position:absolute;bottom:10px;left:50%;transform:translateX(-50%);background:rgba(0,0,0,.65);color:#fff;padding:5px 16px;border-radius:8px;font-size:.8rem;max-width:90%;text-align:center"></div>';
  html += '<div id="replayEvento" style="position:absolute;top:42%;left:50%;transform:translate(-50%,-50%) scale(.8);opacity:0;transition:all .25s;background:rgba(0,0,0,.82);color:#fff;padding:14px 30px;border-radius:14px;font-weight:800;font-size:1.15rem;text-align:center;border:2px solid var(--gold);max-width:85%"></div>';
  html += '</div>';
  html += '<div style="display:flex;gap:8px;justify-content:center;margin-top:10px;flex-wrap:wrap">';
  html += '<button class="btn small" id="btnRepCompleto">▶ Ver completo (~45s)</button>';
  html += '<button class="btn small" id="btnRepMomentos">⭐ Solo momentos (~15s)</button>';
  html += '<button class="btn small sec" id="btnRepSalir">⏭ Ver resultado</button>';
  html += '</div>';
  wrap.innerHTML = html;
  document.getElementById("vista").prepend(wrap);
  wrap.scrollIntoView({ behavior: "smooth" });

  const cv = document.getElementById("cvReplay");
  const ctx2 = cv.getContext("2d");
  const snaps = r.snapshots;
  const nombres = {};
  for (const id of r.alinC.once) { const j = JG.jugadores[id]; if (j) nombres[id] = j.nombre.split(" ").slice(-1)[0]; }
  for (const id of r.alinF.once) { const j = JG.jugadores[id]; if (j) nombres[id] = j.nombre.split(" ").slice(-1)[0]; }
  // estado actual (interpolado)
  let estado = { casa: new Map(), fuera: new Map() };
  for (const p of snaps[0].casa) estado.casa.set(p.id, { x: p.x, y: p.y });
  for (const p of snaps[0].fuera) estado.fuera.set(p.id, { x: p.x, y: p.y });
  let gCasa = 0, gFuera = 0;
  let timers = [], raf = null, detenido = false;
  function limpiar() { for (const t of timers) clearTimeout(t); if (raf) cancelAnimationFrame(raf); }
