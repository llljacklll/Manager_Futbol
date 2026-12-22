// FASE 1 — futbol/normalizarTactica.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

import { ANCHURAS, ESTILOS_JUEGO, LINEAS_DEF, MENTALIDADES_V3, NIVEL_TXT, PRESIONES_V3, RITMOS, ROLES_TACTICOS, ROL_AFIN, ROL_POS } from "./constantesTacticas.js";
import { FORMACIONES_DATA } from "./formaciones.js";
import { huecosFormacionValidos, obtenerHuecosFormacion, posDeHueco } from "./huecosFormacion.js";

function nivelDe(valor, lista) {
  const ix = lista.indexOf(valor);
  return ix < 0 ? 2 : ix;   // default "equilibrada/media"
}
// normaliza tácticas de partidas antiguas (v2.x: 3 niveles) a v3 (5 niveles)

function normalizarTacticaV3(t) {
  if (!t) return null;
  const n = (viejo, lista, mapaViejo) => {
    if (lista.includes(t[viejo])) return t[viejo];
    const m = mapaViejo[t[viejo]];
    return m != null ? m : lista[2];
  };
  return {
    formacion: FORMACIONES_DATA[t.formacion] ? t.formacion : "4-3-3",
    mentalidad: n("mentalidad", MENTALIDADES_V3, { defensiva: "defensiva", equilibrada: "equilibrada", ofensiva: "ofensiva" }),
    presion: n("presion", PRESIONES_V3, { baja: "baja", media: "media", alta: "alta" }),
    lineaDefensiva: t.lineaDefensiva != null && LINEAS_DEF.includes(t.lineaDefensiva) ? t.lineaDefensiva
      : (t.mentalidad === "defensiva" ? "baja" : t.mentalidad === "ofensiva" ? "alta" : "media"),
    anchura: t.anchura != null && ANCHURAS.includes(t.anchura) ? t.anchura : "equilibrada",
    ritmo: t.ritmo != null && RITMOS.includes(t.ritmo) ? t.ritmo : "normal",
    estilo: t.estilo != null && ESTILOS_JUEGO.includes(t.estilo) ? t.estilo : "equilibrado",
    onceManual: t.onceManual != null ? t.onceManual : null,
    // v3: once con posición táctica por jugador [{id, hueco}]
    onceV3: t.onceV3 != null ? t.onceV3 : null,
  };
}
// exporta para Node (tests)
if (typeof module !== "undefined") {
  module.exports = { FORMACIONES_DATA, obtenerHuecosFormacion, huecosFormacionValidos, ROLES_TACTICOS, ROL_POS, ROL_AFIN, MENTALIDADES_V3, PRESIONES_V3, LINEAS_DEF, ANCHURAS, RITMOS, ESTILOS_JUEGO, NIVEL_TXT, nivelDe, normalizarTacticaV3, posDeHueco };
}

export { nivelDe, normalizarTacticaV3 };
