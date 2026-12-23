// FASE 1 — futbol/huecosFormacion.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Utilidades sobre los huecos de una formación: obtención, validación y posición asociada.
// Procede del monolítico tactica.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - huecosFormacionValidos: valida 11 huecos, coordenadas únicas y exactamente 1 portero.
//   - obtenerHuecosFormacion: devuelve los 11 huecos {indice, rol, x, y, lado} de una formación.
//   - posDeHueco: posición natural que cubre cada rol.
import { ROL_POS } from "./constantesTacticas.js";
import { FORMACIONES_DATA } from "./formaciones.js";

function huecosFormacionValidos(nombre) {
  const hs = obtenerHuecosFormacion(nombre);
  if (hs.length !== 11) return false;
  const claves = new Set();
  for (const h of hs) {
    const k = Math.round(h.x) + "," + Math.round(h.y);
    if (claves.has(k)) return false;   // dos huecos en las mismas coordenadas
    claves.add(k);
  }
  return hs.filter(h => h.rol === "por").length === 1;
}

function obtenerHuecosFormacion(nombre) {
  const datos = FORMACIONES_DATA[nombre] || FORMACIONES_DATA["4-3-3"];
  return datos.map(([rol, x, y], indice) => ({
    indice, rol, x, y,
    lado: x > 62 ? "d" : x < 38 ? "i" : "c",   // carril del hueco
  }));
}
// ¿duplica el mismo rol en el mismo carril? (solo informativo: las coords ya son únicas)

function posDeHueco(hueco) { return ROL_POS[hueco.rol]; }

export { huecosFormacionValidos, obtenerHuecosFormacion, posDeHueco };
