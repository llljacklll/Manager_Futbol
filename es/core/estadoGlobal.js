// FASE 1 — core/estadoGlobal.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Estado global compartido del juego: contadores de IDs (CONT) y objeto JG.
// Procede del monolítico engine.js (misma lógica, paridad verificada por tests).
const CONT = { _pid: 1, _cid: 1, _tid: 1 }; // v3.3: contadores en objeto (migración ES)

const JG = {}; // estado global

export { CONT, JG };
