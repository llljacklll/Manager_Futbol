// FASES 3-5 — desarrollo.js (1/2). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Desarrollo del jugador: perfiles de progresión, potencial oculto/estimado, GRL y evolución diaria de atributos.
// Procede del monolítico desarrollo.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - perfilDesarrollo: fija el perfil de evolución (25% precoz, 53% normal, resto tardío).
//   - edadPico: edad pico según posición y perfil (porteros duran más).
//   - velDesarrollo: velocidad individual de desarrollo (talento × bonus profesional).
//   - potencialReal: calcula y cachea el potencial real oculto (respeta el declarado ±3).
//   - potencialEstimado: estima el potencial con error según nivel de ojeadores.
//   - grlActual: GRL actual desde los atributos ponderados por posición.
//   - grlEfectivo: GRL de hoy: actual + forma/energía/ritmo/confianza/moral (35-99).
//   - probMejoraAtributo: probabilidad diaria de +1 atributo según edad, potencial e instalaciones.
//   - evolucionAtributosDiaria: mejora diaria del atributo en foco y declive físico por edad.
import { PESOS_MEDIA, clamp, mediaDesdeAtributos, moralPct, personalidadDe, pick, rnd } from "../core/index.js";
import { nivelOjeadores, recalcularMediaBase } from "../temporada/index.js";
;

// ============================================================
// DESARROLLO DEL JUGADOR v2.1 — GRL dinámico
//  · 5 indicadores separados: forma deportiva, energía, moral (%),
//    ritmo competitivo y confianza.
//  · Tres niveles de GRL: base (estructural), actual (atributos
//    actuales) y efectivo (condiciones del día).
//  · Los ATRIBUTOS evolucionan individualmente; el GRL se recalcula
//    desde los atributos ponderados por posición.
//  · Potencial real OCULTO: los ojeadores solo dan una estimación
//    con margen de error.
//  · Curvas de edad por perfil (precoz/normal/tardío) y posición.
//  · Rachas: 5 partidos buenos, 3 malos, sequías de gol, porterías
//    a cero... afectan a la confianza de forma moderada.
//  · Personalidad: profesional, ambicioso, inconstante, líder...
//    modula la recuperación de forma/confianza.
// ============================================================
// ---------- personalidad ----------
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

// ---------- perfil de desarrollo ----------
// precoz: llega antes, cae antes · normal · tardío: tarda más, dura más

function perfilDesarrollo(j) {
  if (j._perfilDev) return j._perfilDev;
  const r = Math.random();
  j._perfilDev = r < 0.25 ? "precoz" : r < 0.78 ? "normal" : "tardio";
  return j._perfilDev;
}
// edad pico por posición (los porteros duran más)

function edadPico(j) {
  if (j.pos === "POR") return perfilDesarrollo(j) === "tardio" ? 31 : 29;
  if (["LD", "LI", "EI", "ED"].includes(j.pos)) return perfilDesarrollo(j) === "precoz" ? 25 : 27;
  if (["DFC", "MCD"].includes(j.pos)) return perfilDesarrollo(j) === "tardio" ? 29 : 28;
  return 27;
}
// velocidad de desarrollo individual (talento): 0.6-1.4

function velDesarrollo(j) {
  if (j._velDev == null) {
    const talento = clamp(rnd(0.7, 1.3), 0.6, 1.4);
    const pers = personalidadDe(j) === "profesional" ? 1.12 : 1;
    j._velDev = +(talento * pers).toFixed(2);
  }
  return j._velDev;
}

// ---------- potencial oculto ----------
// potencial real (oculto) vs potencial estimado por ojeadores

function potencialReal(j) {
  if (j._potReal == null) {
    // el potencial declarado se respeta dentro de un margen
    const base = j.potencial != null ? j.potencial : j.mediaBase + 6;
    j._potReal = Math.round(clamp(base + rnd(-3, 3), j.mediaBase + 2, 94));
  }
  return j._potReal;
}
// estimación con error según nivel de ojeadores del club

function potencialEstimado(j, club) {
  const nivelOj = nivelOjeadores(club);
  const error = rnd(0, Math.max(1, 8 - nivelOj));     // nivel 8: casi exacto
  const signo = Math.random() < 0.5 ? -1 : 1;
  return Math.round(clamp(potencialReal(j) + signo * error, j.mediaBase, 95));
}

// ---------- los tres GRL ----------
// (grlBase extraída a es/futbol/comunes.js — FASES 3-5)

function grlActual(j) {
  // calidad actual: desde los atributos reales, ponderados por posición
  return Math.round(mediaDesdeAtributos(j.pos, j.attrs));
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

// ---------- evolución diaria de atributos ----------
// probabilidad diaria de +1 en un atributo según edad, potencial y foco

function probMejoraAtributo(j, club) {
  const pico = edadPico(j);
  const margen = potencialReal(j) - grlActual(j);
  if (margen <= 0) return 0;
  let p;
  if (j.edad < pico - 4) p = 0.020;
  else if (j.edad < pico) p = 0.013;
  else if (j.edad <= pico + 1) p = 0.006;
  else if (j.edad <= pico + 3) p = 0.002;
  else p = 0;
  p *= velDesarrollo(j);
  p *= (1 + (club && club.instalaciones ? (club.instalaciones.ciudadDeportiva.nivel - 1) * 0.035 : 0));
  // rendimientos decrecientes: cuanto más cerca del potencial, menos
  p *= clamp(margen / 8, 0.15, 1);
  return p;
}
// evolución diaria (llamada desde eventosDiariosJugadores)

function evolucionAtributosDiaria(j, club) {
  if (j.lesionDias > 0) return;
  // mejora
  if (Math.random() < probMejoraAtributo(j, club)) {
    // atributo preferente por foco de entrenamiento o por posición
    const focoAttrs = { fisico: ["ritmo","fisico"], tecnico: ["pase","regate"], defensivo: ["defensa"], ofensivo: ["tiro"], forma: [], recuperacion: [] };
    const attrsFoco = (focoAttrs[j.entreno] || []).filter(a => j.attrs[a] != null);
    const attrsPos = Object.keys(PESOS_MEDIA[j.pos]).filter(a => j.attrs[a] != null);
    const pool = attrsFoco.length ? attrsFoco : attrsPos;
    const attr = pick(pool);
    if (j.attrs[attr] < 96) {
      j.attrs[attr] = clamp(Math.round(j.attrs[attr]) + 1, 30, 96);
      recalcularMediaBase(j);
    }
  }
  // declive por edad (a partir de pico+2): 1-3 puntos/año, no más
  const pico = edadPico(j);
  if (j.edad > pico + 2 && Math.random() < 0.0016 * (j.edad - pico - 1)) {
    // atributos físicos caen antes; según posición
    const caenPronto = j.pos === "POR" ? [] : ["ritmo"];
    const caenDespues = ["fisico"];
    const pool = j.edad > pico + 4 ? caenPronto.concat(caenDespues) : caenPronto;
    if (pool.length) {
      const attr = pick(pool);
      if (j.attrs[attr] > 30) {
        j.attrs[attr] = clamp(j.attrs[attr] - 1, 30, 96);
        recalcularMediaBase(j);
      }
    }
  }
}

// ---------- los 5 indicadores ----------
// moral pasa a 0-100 (%); compatibilidad con partidas viejas
// (moralPct extraída a es/futbol/comunes.js — FASES 3-5)
// ritmo competitivo: minutos recientes (últimos ~30 días)
// tras cada partido: actualizar indicadores y rachas

export { PERSONALIDADES, descPersonalidad, edadPico, evolucionAtributosDiaria, grlActual, grlEfectivo, perfilDesarrollo, potencialEstimado, potencialReal, probMejoraAtributo, velDesarrollo };
