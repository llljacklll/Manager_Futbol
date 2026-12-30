// FASE 1 — futbol/normalizarTactica.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Normalización de tácticas de partidas antiguas (3 niveles) al esquema v3 (5 niveles).
// Procede del monolítico tactica.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - nivelDe: índice 0-4 de un selector táctico (default 2, equilibrada).
//   - normalizarTacticaV3: normaliza tácticas antiguas a los 5 niveles v3 (incluye onceV3/onceManual).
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
    huecosCustom: Array.isArray(t.huecosCustom) && t.huecosCustom.length === 11 ? t.huecosCustom : null,
  };
}
// exporta para Node (tests)
if (typeof module !== "undefined") {
  module.exports = { FORMACIONES_DATA, obtenerHuecosFormacion, huecosFormacionValidos, ROLES_TACTICOS, ROL_POS, ROL_AFIN, MENTALIDADES_V3, PRESIONES_V3, LINEAS_DEF, ANCHURAS, RITMOS, ESTILOS_JUEGO, NIVEL_TXT, nivelDe, normalizarTacticaV3, posDeHueco };
}

export { nivelDe, normalizarTacticaV3 };
