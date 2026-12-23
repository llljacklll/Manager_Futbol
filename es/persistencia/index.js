// FASE 6 — persistencia: barrel que reexporta las funciones de guardado y
// carga (viven en es/interfaz/ procedentes de ui.js; el formato SCHEMA_V=2
// NO cambia). Extraer físicamente los cuerpos dividiría funciones por nada:
// este módulo es el PUNTO DE ACCESO canónico a la persistencia.
// v15: cabecera de documentación
// Punto de acceso canónico a la persistencia: reexporta guardado/carga que viven en es/interfaz/.
// Procede del monolítico ui.js (misma lógica, paridad verificada por tests).
export { guardarPartida, cargarPartida, cargarPartidaIDB, exportarPartida } from "../interfaz/index.js";
