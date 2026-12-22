// FASE 6 — arranque de la aplicación (IIFE de ui.js como función exportada;
// cuerpo idéntico; invocado explícitamente desde iniciarAplicacion.js).
import { iniciarEventos, cargarPartidaIDB, cargarPartida, pintarInicio, pintarMenu, pintarTodo, UI, $ } from "../interfaz/index.js";

export function arranque() {
  iniciarEventos();
  const arranqueConPartida = () => {
    $("pantallaInicio").style.display = "none";
    $("pantallaJuego").style.display = "block";
    UI.pestana = "resumen";
    pintarMenu();
    pintarTodo();
  };
  // v2.7: IndexedDB primero (partida más reciente), luego localStorage
  cargarPartidaIDB().then((ok) => {
    if (ok) { arranqueConPartida(); return; }
    if (cargarPartida()) { arranqueConPartida(); return; }
    pintarInicio();
  });
}
