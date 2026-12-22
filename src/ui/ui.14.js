  const terminar = () => {
    localStorage.removeItem("managerFE");
    try { localStorage.removeItem("managerFE_v1"); } catch (e) {}
    location.reload();
  };
  idbDB().then((db) => {
    if (!db) return terminar();
    try {
      const tx = db.transaction("saves", "readwrite");
      tx.objectStore("saves").clear();
      tx.oncomplete = terminar;
      tx.onerror = terminar;
      tx.onabort = terminar;
      setTimeout(terminar, 3000);   // no colgar si el navegador no dispara
    } catch (e) { terminar(); }
  }).catch(terminar);
};

// ---------- avance: día, hasta partido, fin de temporada ----------
function avanzarDiaUI() {
  if (JG.dia > DIAS_TEMPORADA) return;
  const c = clubUsuario();
  // v2.2 D11: bloquear SOLO si queda un partido MÍO hoy sin jugar.
  // Si ya se jugó (está en resultados y lo he visto), se puede avanzar.
  const jugadoHoy = JG.resultados.filter(r => r.dia === JG.dia && (r.casa === c.id || r.fuera === c.id));
  const pendienteHoy = miPartidoHoyPendiente();
  if (pendienteHoy && !jugadoHoy.length) {
    alerta("info", "¡Hoy juega tu equipo! Pulsa «⚽ Jugar mi partido».");
    return;
  }
  if (pendienteHoy && jugadoHoy.length && !jugadoHoy.every(r => r._visto)) {
    // hay resultado de hoy todavía sin ver
    const r = jugadoHoy.find(x => !x._visto);
    if (r) { abrirPartido(r.id); return; }
  }
  avanzarDia();
  // noticia del resultado de MI partido si jugué hoy
  const miosHoy = JG.resultados.filter(r => r.dia === JG.dia && (r.casa === c.id || r.fuera === c.id));
  for (const r of miosHoy.slice(-1)) {
    const esCasa = r.casa === c.id;
    const gMio = esCasa ? r.gC : r.gF, gRiv = esCasa ? r.gF : r.gC;
    JG.noticias.push({ titulo: r.etiqueta + ": " + JG.clubes[r.casa].nombre + " " + r.gC + "-" + r.gF + " " + JG.clubes[r.fuera].nombre,
      texto: gMio > gRiv ? "¡Victoria!" : gMio < gRiv ? "Derrota..." : "Empate." });
  }
  if (JG.noticias.length > 300) JG.noticias.splice(0, 150);
  pintarTodo();
}


function finTemporadaUI() {
  if (JG.dia <= DIAS_TEMPORADA) {
    if (!confirm("¿Simular el resto de la temporada de golpe?")) return;
    let guard = 0;
    while (JG.dia <= DIAS_TEMPORADA && guard++ < 400) avanzarDia();
  }
  const resumen = finDeTemporada();
  const box = $("modalBox");
  let html = '<button class="close" onclick="cerrarModal()">✕</button><h3>Resumen de la temporada ' + nombreTemporada(resumen.temporada) + "</h3>";
  html += "<h3 style='color:var(--gold)'>Campeones</h3><div class='tscroll'><table><tr><th>Competición</th><th>Campeón</th></tr>";
  for (const t of resumen.titulos) html += "<tr><td>" + esc(COMPETICIONES.find(x => x.id === t.comp).nombre) + "</td><td><b>" + esc(t.nombre) + "</b></td></tr>";
  if (JG.copa && JG.copa.campeon) html += "<tr><td>Copa del Rey</td><td><b>" + esc(JG.clubes[JG.copa.campeon].nombre) + "</b></td></tr>";
  html += "</table></div>";
  if (resumen.premios && resumen.premios.pichichi) {
    html += "<h3 style='color:var(--gold)'>Premios individuales</h3><div class='msg info'>⚽ Pichichi: <b>" + esc(resumen.premios.pichichi.nombre) + "</b> (" + resumen.premios.pichichi.goles + " goles)" +
      (resumen.premios.mejorJoven ? " · 🌟 Mejor joven: <b>" + esc(resumen.premios.mejorJoven.nombre) + "</b> (nota " + resumen.premios.mejorJoven.nota + ")" : "") + "</div>";
  }
  html += "<h3 style='color:var(--gold)'>Ascensos y descensos</h3><div class='tscroll'><table><tr><th>Equipo</th><th>Movimiento</th></tr>";
  for (const m of resumen.movimientos) {
    html += "<tr><td>" + esc(m.nombre) + "</td><td>" + (m.tipo === "ascenso" ? "⬆ " : "⬇ ") + esc(COMPETICIONES.find(x => x.id === m.de).nombre) + " → " + esc(COMPETICIONES.find(x => x.id === m.a).nombre) + "</td></tr>";
  }
  html += "</table></div>";
  const variacion = resumen.variaciones.find(v => v.id === JG.clubUsuario);
  if (variacion) html += '<div class="msg ' + (variacion.cumplido ? "ok" : "bad") + '">Tu equipo acabó ' + variacion.pos + "º. Objetivo: " + esc(variacion.objetivo) + " → " + (variacion.cumplido ? "✔ cumplido" : "✖ no cumplido") + ". Confianza: " + Math.round(variacion.confianza) + "%.</div>";
  html += "<p style='color:var(--tx2);font-size:.85rem;margin-top:10px'>Empieza la temporada " + nombreTemporada(JG.temporada) + ": nuevos calendarios con jornadas aleatorias, ingresos de TV, mercado de agosto y Copa del Rey.</p>";
  box.innerHTML = html;
  $("modal").classList.add("on");
  pintarTodo();
}

// ---------- guardar / cargar ----------
let _idb = null;
function idbDB() {
  if (_idb) return _idb;
  _idb = new Promise((res) => {
    try {
      const rq = indexedDB.open("managerFE", 1);
      rq.onupgradeneeded = () => { if (!rq.result.objectStoreNames.contains("saves")) rq.result.createObjectStore("saves"); };
      rq.onsuccess = () => res(rq.result);
      rq.onerror = () => res(null);
    } catch (e) { res(null); }
  });
  return _idb;
}
// v2.8 AUD-002/009: guardado asíncrono — la promesa solo se resuelve cuando la
// transacción de IndexedDB confirma la escritura (oncomplete), gestionando
// onerror/onabort. Devuelve { ok, almacen }.
function guardarPartida() {
  const data = { JG: compactarJGParaGuardado(JG), _pid: CONT._pid, _cid: CONT._cid, _tid: CONT._tid, version: "2.0", esquema: SCHEMA_V };
  // v2.7: IndexedDB (cuota grande) como almacén principal; localStorage
  // como fallback para navegadores sin IndexedDB
  return idbDB().then((db) => {
    let usoIDB = false;
    if (db) {
      try {
        return new Promise((res) => {
          let resuelto = false;
          const fin = (ok) => { if (!resuelto) { resuelto = true; res({ ok, almacen: ok ? "indexeddb" : null }); } };
          try {
            const tx = db.transaction("saves", "readwrite");
            tx.objectStore("saves").put(JSON.stringify(data), "principal");
            tx.oncomplete = () => {
              usoIDB = true;
              // espejo en localStorage si cabe (compatibilidad hacia atrás)
              try { localStorage.setItem("managerFE", JSON.stringify(data)); } catch (e) { /* solo IDB */ }
