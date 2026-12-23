// Puente de repintado: evita que la base de interfaz
// dependa directamente del panel principal.
// v15: cabecera de documentación
// Puente de repintado que rompe la dependencia circular base→panel: la base llama solicitarPintado() y el panel se registra al cargar.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - registrarPintado: registra la función global de repintado (rompe ciclo base→panel).
//   - solicitarPintado: invoca la función de repintado registrada.
let pintarTodoRegistrado = null;

function registrarPintado(fn) {
  if (typeof fn !== "function") {
    throw new TypeError("El repintado registrado debe ser una función.");
  }
  pintarTodoRegistrado = fn;
}

function solicitarPintado() {
  if (typeof pintarTodoRegistrado !== "function") {
    throw new Error("El panel principal todavía no ha registrado el repintado.");
  }
  return pintarTodoRegistrado();
}

export { registrarPintado, solicitarPintado };
