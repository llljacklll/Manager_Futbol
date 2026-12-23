// FASES 3-5 — índice de motor/ (API de motor_partido.js).
// v15: cabecera de documentación
// Barrel de motor: reexporta el API de las 8 partes de motor_partido.js.
// Procede del monolítico motor_partido.js (misma lógica, paridad verificada por tests).
export * from "./arbitrajeYBaseJugador.js";
export * from "./equiposYCambios.js";
export * from "./probabilidadesYModeloXG.js";
export * from "./movimientoYSeleccionAcciones.js";
export * from "./faltasTarjetasYCorners.js";
export * from "./centrosYRemates.js";
export * from "./posesionDesgasteYLesiones.js";
export * from "./simulacionYEstadisticas.js";
