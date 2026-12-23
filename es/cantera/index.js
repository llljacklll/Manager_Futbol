// v15: cabecera de documentación
// Barrel de cantera: API del desarrollo del jugador más símbolos comunes re-exportados de core.
// Procede del monolítico desarrollo.js (misma lógica, paridad verificada por tests).
import { grlBase, moralPct, personalidadDe } from "../core/index.js";

// FASES 3-5 — índice de cantera/ (API de desarrollo.js).
export * from "./progresionAtributosYPotencial.js";
export * from "./estadoJugadorYRecuperacion.js";
export { grlBase, moralPct, personalidadDe } from "../core/index.js";
