// FASE 1 — core/jugadoresComunes.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Personalidades y niveles GRL (base/actual/efectivo) más compatibilidad de moral con partidas viejas.
// Procede del monolítico engine.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - personalidadDe: asigna (una vez) y devuelve el id de personalidad del jugador.
//   - descPersonalidad: texto descriptivo de una personalidad.
//   - grlActual: GRL actual desde los atributos ponderados por posición.
//   - grlBase: GRL estructural (media al fichar, cacheada).
//   - grlEfectivo: GRL de hoy: actual + forma/energía/ritmo/confianza/moral (35-99).
//   - moralPct: moral 0-100% con compatibilidad para partidas viejas (moral 0-10).
import { clamp, mediaDesdeAtributos, pick } from "./utilidades.js";

const PERSONALIDADES = [
  { id: "profesional", nombre: "Profesional", desc: "Progresa mejor entrenando y recupera forma antes" },
  { id: "ambicioso", nombre: "Ambicioso", desc: "Rinde más en partidos grandes; quiere jugar arriba" },
  { id: "leal", nombre: "Leal", desc: "Difícil que quiera marcharse del club" },
  { id: "imponente", nombre: "Impaciente", desc: "Se enfada si no juega minutos" },
  { id: "inconstante", nombre: "Inconstante", desc: "Mayores altibajos de forma partido a partido" },
  { id: "mentalidad", nombre: "Mentalidad fuerte", desc: "Recupera confianza rápido tras los fallos" },
  { id: "fragil", nombre: "Frágil psicológicamente", desc: "Pierde confianza con facilidad" },
  { id: "lider", nombre: "Líder", desc: "Mejora la moral del vestuario" },
  { id: "trabajador", nombre: "Trabajador", desc: "Se cansa algo menos y presiona más" },
  { id: "competitivo", nombre: "Competitivo", desc: "Sube el nivel en partidos importantes" },
];
// (personalidadDe extraída a es/futbol/comunes.js — FASES 3-5)

function descPersonalidad(id) {
  const p = PERSONALIDADES.find(x => x.id === id);
  return p ? p.desc : "";
}

function grlActual(j) {
  // calidad actual: desde los atributos reales, ponderados por posición
  return Math.round(mediaDesdeAtributos(j.pos, j.attrs));
}

function grlBase(j) {
  // estructural: media al fichar/crear (no cambia por partidos)
  if (j._grlBase == null) j._grlBase = j.mediaBase;
  return j._grlBase;
}

function grlEfectivo(j) {
  // rendimiento esperado hoy: actual + estado (forma, energía, ritmo,
  // confianza, moral) + factor posición si juega fuera de su sitio
  const actual = grlActual(j);
  const f = (j.forma != null ? j.forma : 50) - 50;
  const e = (j.energia != null ? j.energia : 100) - 100;
  const r = (j.ritmoComp != null ? j.ritmoComp : 50) - 50;
  const conf = (j.confianza != null ? j.confianza : 50) - 50;
  const mor = ((j.moralPct != null ? j.moralPct : (j.moral || 5) * 10) - 50);
  const ajuste = f * 0.05 + e * 0.04 + r * 0.04 + conf * 0.035 + mor * 0.025;
  return Math.round(clamp(actual + ajuste, 35, 99));
}
// alias para compatibilidad con UI vieja

function moralPct(j) {
  if (j.moralPct == null) j.moralPct = Math.round(clamp((j.moral != null ? j.moral : 5) * 10, 0, 100));
  return j.moralPct;
}

function personalidadDe(j) {
  if (!j.personalidad) {
    j.personalidad = pick(PERSONALIDADES).id;
  }
  return j.personalidad;
}

export { PERSONALIDADES, descPersonalidad, grlActual, grlBase, grlEfectivo, moralPct, personalidadDe };
