// FASES 3-5 — ui.js (18/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Cierre de temporada con modal de resumen y capa de persistencia: guardado asíncrono IndexedDB con espejo localStorage, compactación de JG y fallback.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - finTemporadaUI: simula el resto y muestra modal de cierre de temporada.
//   - idbDB: conexión singleton IndexedDB (managerFE, store saves).
//   - guardarPartida: guardado asíncrono: IndexedDB con espejo localStorage y fallback.
//   - compactarJGParaGuardado: compacta: replays del último partido, poda historiales, esqueletiza soloGestion.
import { $, SCHEMA_V, el, esc } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { cerrarModal } from "./fichaJugadorYModal.js";
import { CONT, DIAS_TEMPORADA, JG, clubUsuario, nombreTemporada } from "../core/index.js";
import { avanzarDia, finDeTemporada } from "../temporada/index.js";
import { COMPETICIONES } from "../datos/index.js";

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
              fin(true);
            };
            tx.onerror = () => fin(false);
            tx.onabort = () => fin(false);
            // seguridad: si el navegador nunca dispara callbacks (raro), no colgar
            setTimeout(() => fin(false), 8000);
          } catch (e) { fin(false); }
        }).then((r) => {
          if (r.ok) return r;
          // IDB falló → localStorage
          return _guardarLS(data) ? { ok: true, almacen: "localstorage" } : { ok: false, almacen: null };
        });
      } catch (e) { /* caer a localStorage */ }
    }
    return _guardarLS(data) ? { ok: true, almacen: "localstorage" } : { ok: false, almacen: null };
  });
}

function _guardarLS(data) {
  try { localStorage.setItem("managerFE", JSON.stringify(data)); return true; }
  catch (e) {
    try { localStorage.setItem("managerFE", JSON.stringify({ JG: compactarJGParaGuardado(JG, true), _pid: CONT._pid, _cid: CONT._cid, _tid: CONT._tid, version: "2.0", esquema: SCHEMA_V })); return true; }
    catch (e2) { return false; }   // sin espacio
  }
}
// v2.7: compactar JG antes de guardarlo (la cuota de localStorage es finita)

function compactarJGParaGuardado(jg, minimo) {
  const copia = {};
  for (const k of Object.keys(jg)) copia[k] = jg[k];
  // 1) replays: conservar snapshots/sucesos/alineaciones SOLO del ÚLTIMO
  //    partido (el resto se guarda como resumen: marcador + goles + tarjetas)
  const compactarResultado = (r) => {
    if (!r || r._compacto) return r;
    const c2 = Object.assign({}, r);
    delete c2.snapshots;
    if (c2.sucesos) c2.sucesos = c2.sucesos.filter(s => s.t === "gol" || s.t === "roja" || s.t === "cambio");
    delete c2.alinC; delete c2.alinF;
    if (c2.eventos) c2.eventos = c2.eventos.filter(e => e.tipo === "gol" || e.tipo === "roja" || e.tipo === "amarilla" || e.tipo === "lesion" || e.tipo === "cambio");
    delete c2.stats;
    c2._compacto = true;
    return c2;
  };
  if (copia.resultados && copia.resultados.length) {
    const ultimo = copia.resultados.length - 1;
    copia.resultados = copia.resultados.map((r, i) => i === ultimo ? r : compactarResultado(r));
    if (minimo) copia.resultados = copia.resultados.slice(-40);
  }
  // 2) jugadores: recortar historiales, stats voluminosos y esqueletizar
  //    a los de clubes no simulados (cantera latente / solo gestión)
  if (copia.jugadores) {
    const js = {};
    const miClub = jg.clubUsuario;
    for (const [id, j] of Object.entries(copia.jugadores)) {
      const jc = Object.assign({}, j);
      if (jc.notas && jc.notas.length > 30) jc.notas = jc.notas.slice(-30);
      if (jc.historialGoles && jc.historialGoles.length > 60) jc.historialGoles = jc.historialGoles.slice(-60);
      if (jc.statsPartido && jc.statsPartido.length) jc.statsPartido = jc.statsPartido.slice(-5);
      if (jc._golEstePartido != null) delete jc._golEstePartido;
      const c2 = jg.clubes && jg.clubes[jc.clubId];
      if (minimo && c2 && c2.soloGestion && jc.clubId !== miClub) {
        // AUD-008: el esqueleto conserva los atributos ESENCIALES para que
        // rehidratarJugador() no degenere la calidad real del jugador a 55
        js[id] = { id: jc.id, nombre: jc.nombre, clubId: jc.clubId, pos: jc.pos, edad: jc.edad,
                   mediaBase: jc.mediaBase, potencial: jc.potencial, canterano: jc.canterano || false,
                   attrs: jc.attrs || null, personalidad: jc.personalidad != null ? jc.personalidad : null,
                   contrato: jc.contrato != null ? jc.contrato : null, sueldo: jc.sueldo != null ? jc.sueldo : null,
                   valor: jc.valor != null ? jc.valor : null, _grlBase: jc._grlBase != null ? jc._grlBase : jc.mediaBase };
        continue;
      }
      js[id] = jc;
    }
    copia.jugadores = js;
  }
  // 3) prensa y colecciones largas en modo minimo
  if (minimo) {
    if (Array.isArray(copia.noticias) && copia.noticias.length > 80) copia.noticias = copia.noticias.slice(-80);
    if (Array.isArray(copia.transferencias) && copia.transferencias.length > 150) copia.transferencias = copia.transferencias.slice(-150);
  }
  return copia;
}

export { _guardarLS, _idb, compactarJGParaGuardado, finTemporadaUI, guardarPartida, idbDB };
