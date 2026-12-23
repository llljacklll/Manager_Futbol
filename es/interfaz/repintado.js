// Puente de repintado: evita que la base de interfaz
// dependa directamente del panel principal.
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
