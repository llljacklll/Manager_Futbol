// FASES 3-5 — ui.js (17/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Vistas Noticias y Ajustes (exportar/importar/reiniciar) y la acción de avanzar un día con bloqueo del día de partido.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - vistaNoticias: noticias deduplicadas y movimientos.
//   - vistaAjustes: exportar/importar JSON y borrar partida.
//   - avanzarDiaUI: avanza un día bloqueando si el partido de hoy está pendiente/sin ver.
import { el, esc } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { abrirPartido } from "./detallePartido.js";
import { alerta } from "./vistaMercadoYAlertas.js";
import { idbDB } from "./persistenciaYFinTemporada.js";
import { miPartidoHoyPendiente } from "./jornadaYPartidoDelUsuario.js";
import { noticia } from "../prensa/index.js";
import { CONT, DIAS_TEMPORADA, JG, clubUsuario, fechaTexto, fmtM, nombreTemporada } from "../core/index.js";
import { avanzarDia } from "../temporada/index.js";

function vistaNoticias() {
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  let html = "<h2>Noticias</h2>";
  // v3.2 (feedback Gemini): guard contra noticias rotas (undefined) y
  // deduplicación por título en los últimos 60 días (plantillas repetidas)
  const vistas = new Set();
  const limpias = (JG.noticias || []).filter(n => n && typeof n.titulo === "string" && n.titulo.trim() && typeof n.texto === "string" && n.texto.trim());
  const unicas = [];
  for (let i = limpias.length - 1; i >= 0 && unicas.length < 40; i--) {
    const n = limpias[i];
    const clave = n.titulo + "|" + (n.texto || "").slice(0, 60);
    if (vistas.has(clave)) continue;
    vistas.add(clave);
    unicas.push(n);
  }
  if (!unicas.length) html += "<p style='color:var(--tx2)'>Todavía no hay noticias.</p>";
  for (const n of unicas) html += '<div class="noticia"><b>' + esc(n.titulo) + "</b><div style='font-size:.85rem'>" + esc(n.texto) + "</div></div>";
  const trans = (JG.transferencias || []).slice(-15).reverse();
  if (trans.length) {
    html += "<h3>Últimos movimientos del mercado</h3><div class='tscroll'><table><tr><th>Fecha</th><th>Jugador</th><th>De</th><th>A</th><th class='num'>Coste</th><th>Tipo</th></tr>";
    for (const t of trans) {
      const j = JG.jugadores[t.jugador];
      if (!j) continue;
      const de = typeof t.de === "string" ? t.de : (JG.clubes[t.de] ? JG.clubes[t.de].nombre : "?");
      const a = JG.clubes[t.a] ? JG.clubes[t.a].nombre : "?";
      const tipoTxt = { traspaso: "Traspaso", libre: "Agente libre", cesion: "Cesión" }[t.tipo] || t.tipo;
      html += "<tr><td>" + fechaTexto(t.dia || 1) + "</td><td>" + esc(j.nombre) + "</td><td>" + esc(de) + "</td><td>" + esc(a) + "</td><td class='num'>" + (t.coste ? fmtM(t.coste) : "—") + "</td><td>" + tipoTxt + "</td></tr>";
    }
    html += "</table></div>";
  }
  p.innerHTML = html;
  frag.appendChild(p);
  return frag;
}

// ---------- VISTA: ajustes ----------

function vistaAjustes() {
  const c = clubUsuario();
  const frag = document.createDocumentFragment();
  const p = el("div", "panel");
  p.innerHTML = "<h2>Ajustes del juego</h2>" +
    "<h3>Partida</h3><dl class='kv'>" +
    "<dt>Club</dt><dd>" + esc(c.nombre) + "</dd>" +
    "<dt>Temporada</dt><dd>" + nombreTemporada(JG.temporada) + " (T" + JG.temporada + ") · día " + JG.dia + " (" + fechaTexto(JG.dia) + ")</dd>" +
    "<dt>Dificultad</dt><dd>" + (JG.dificultad || "normal") + "</dd>" +
    "<dt>Presidente</dt><dd>" + esc(c.directiva.presidente) + "</dd>" +
    "<dt>Confianza</dt><dd>" + Math.round(c.directiva.confianza) + "%</dd></dl>" +
    "<h3>Guardar y compartir</h3>" +
    "<p style='color:var(--tx2);font-size:.85rem'>La partida se guarda automáticamente. Exportala para hacer copia o continuarla en otro dispositivo.</p>" +
    '<button class="btn small" onclick="exportarPartida()">⬇ Exportar partida</button> ' +
    '<label class="btn small sec" style="display:inline-block;cursor:pointer">⬆ Importar partida<input type="file" id="fileImport" accept=".json" style="display:none"></label>' +
    "<h3>Zona peligrosa</h3>" +
    '<button class="btn small danger" onclick="reiniciarPartida()">🗑️ Borrar partida y empezar de cero</button>';
  frag.appendChild(p);
  const fi = p.querySelector("#fileImport");
  fi.onchange = (e) => {
    const file = e.target.files[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(reader.result);
        if (!data || !data.JG || !data.JG.clubes) throw new Error("formato");
        localStorage.setItem("managerFE", reader.result);
        location.reload();
      } catch (err) { alert("El archivo no es una partida válida."); }
    };
    reader.readAsText(file);
  };
  return frag;
}

const exportarPartida = () => {
  const data = JSON.stringify({ JG, _pid: CONT._pid, _cid: CONT._cid, _tid: CONT._tid, version: "1.3" });   // v3.3: contadores compartidos (CONT)
  const blob = new Blob([data], { type: "application/json" });
  const a = document.createElement("a");
  a.href = URL.createObjectURL(blob);
  a.download = "manager-fe-" + clubUsuario().nombre.replace(/\s+/g, "-").toLowerCase() + "-T" + JG.temporada + ".json";
  a.click();
  alerta("ok", "Partida exportada.");
};

const reiniciarPartida = () => {
  if (!confirm("¿Borrar la partida guardada y empezar de cero?")) return;
  // v3.2: borrar TAMBIÉN IndexedDB (almacén principal desde v2.7);
  // antes solo se limpiaba localStorage y la partida reaparecía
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

export { avanzarDiaUI, exportarPartida, reiniciarPartida, vistaAjustes, vistaNoticias };
