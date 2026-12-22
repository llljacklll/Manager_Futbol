// FASE 1 — índice de core/ (reorganizado por responsabilidad).
// F1: engine.00/01/04 disueltos; sus símbolos viven en los módulos nuevos.
// engine.01 reducido (generarPlantilla), engine.02 (generarCantera) y
// engine.03 (cargarPlantillasReales) esperan a F3.
export * from "./estadoGlobal.js";
export * from "./constantes.js";
export * from "./utilidades.js";
export * from "./jugadoresComunes.js";
export * from "./jugadores.js";
export * from "./clubes.js";
export * from "./consultas.js";
export * from "./generarMundo.js";
export * from "./engine.01.js";
export * from "./engine.02.js";
export * from "./engine.03.js";
