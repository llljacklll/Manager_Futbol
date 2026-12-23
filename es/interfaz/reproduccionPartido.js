// FASES 3-5 — ui.js (22/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Panel del replay 2D: crea el DOM (canvas del campo, marcador, botones) y delega la cola de animación en reproduccionCola.js.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - abrirReplay: replay 2D en canvas: interpola snapshots con overlays.
import { $, el, esc } from "./baseInterfazYInicio.js";
import { abrirPartido } from "./detallePartido.js";
import { cerrarModal } from "./fichaJugadorYModal.js";
import { alerta } from "./vistaMercadoYAlertas.js";
import { JG, clamp } from "../core/index.js";

import { abrirReplayCola } from "./reproduccionCola.js";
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
  // P8-002: cola extraída a reproduccionCola.js (límite 10240 B)
  abrirReplayCola(r, wrap, cv, ctx2, snaps, nombres, estado);

}
// ============================================================
// v2.1 — JUGAR MI PARTIDO: elegir ANTES si se ve la simulación
// ============================================================

export { abrirReplay };
