// FASE 1 — futbol/constantesTacticas.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Constantes del sistema táctico v3: selectores de 5 niveles, roles y mapeos rol-posición.
// Procede del monolítico tactica.js (misma lógica, paridad verificada por tests).
const ANCHURAS = ["muy_estrecha", "estrecha", "equilibrada", "amplia", "muy_amplia"];

const ESTILOS_JUEGO = ["posesion", "equilibrado", "contraataque", "directo"];

const LINEAS_DEF = ["muy_baja", "baja", "media", "alta", "muy_alta"];

const MENTALIDADES_V3 = ["muy_defensiva", "defensiva", "equilibrada", "ofensiva", "muy_ofensiva"];

const NIVEL_TXT = { muy_defensiva: "Muy defensiva", defensiva: "Defensiva", equilibrada: "Equilibrada", ofensiva: "Ofensiva", muy_ofensiva: "Muy ofensiva", muy_baja: "Muy baja", baja: "Baja", media: "Media", alta: "Alta", muy_alta: "Muy alta", muy_estrecha: "Muy estrecha", estrecha: "Estrecha", amplia: "Amplia", muy_amplia: "Muy amplia", muy_lento: "Muy lento", lento: "Lento", rapido: "Rápido", muy_rapido: "Muy rápido", posesion: "Posesión", contraataque: "Contraataque", directo: "Directo" };
// índice 0..4 de cada selector táctico

const PRESIONES_V3 = ["muy_baja", "baja", "media", "alta", "muy_alta"];

const RITMOS = ["muy_lento", "lento", "normal", "rapido", "muy_rapido"];

const ROLES_TACTICOS = {
  por: "Portero", ld: "Lateral derecho", li: "Lateral izquierdo",
  dfc: "Central", mcd: "Pivote", mc: "Mediocentro", mp: "Mediapunta",
  ei: "Extremo izquierdo", ed: "Extremo derecho", dc: "Delantero centro",
};
// posición natural que mejor cubre cada rol (para alineación automática)

const ROL_AFIN = {
  mcd: ["MC", "DFC"], mc: ["MCD", "MP", "EI", "ED"],
  mp: ["MC", "EI", "ED", "DC"], ei: ["ED", "MP", "DC"],
  ed: ["EI", "MP", "DC"], dc: ["MP", "EI", "ED"],
};

const ROL_POS = {
  por: "POR", ld: "LD", li: "LI", dfc: "DFC",
  mcd: "MCD", mc: "MC", mp: "MP",
  ei: "EI", ed: "ED", dc: "DC",
};
// afinidad de rol→posiciones aceptables (para el relleno del once)

export { ANCHURAS, ESTILOS_JUEGO, LINEAS_DEF, MENTALIDADES_V3, NIVEL_TXT, PRESIONES_V3, RITMOS, ROLES_TACTICOS, ROL_AFIN, ROL_POS };
