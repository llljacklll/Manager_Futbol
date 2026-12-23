// FASES 3-5 — ui.js (21/26). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Acción de devolver al club dueño un jugador cedido en el club del usuario.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
import { esc } from "./baseInterfazYInicio.js";
import { pintarTodo } from "./panelPrincipalYResumen.js";
import { cerrarModal, msgFicha } from "./fichaJugadorYModal.js";
import { JG, clubUsuario } from "../core/index.js";

const devolverCedidoUI = (jid) => {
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

export { devolverCedidoUI };
