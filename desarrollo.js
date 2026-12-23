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
// v15: cabecera de documentación
// Desarrollo del jugador v2.1: personalidades, perfiles precoz/normal/tardío, potencial oculto vs estimado, GRLs y los 5 indicadores diarios (forma, energía, moral, ritmo, confianza) con rachas y lesiones.
// Contenido clave:
//   - personalidadDe: asigna (una vez) y devuelve el id de personalidad del jugador.
//   - perfilDesarrollo: fija el perfil de evolución (25% precoz, 53% normal, resto tardío).
//   - edadPico: edad pico según posición y perfil (porteros duran más).
//   - velDesarrollo: velocidad individual de desarrollo (talento × bonus profesional).
//   - potencialReal: calcula y cachea el potencial real oculto (respeta el declarado ±3).
//   - potencialEstimado: estima el potencial con error según nivel de ojeadores.
//   - grlBase: GRL estructural (media al fichar, cacheada).
//   - grlActual: GRL actual desde los atributos ponderados por posición.
//   - grlEfectivo: GRL de hoy: actual + forma/energía/ritmo/confianza/moral (35-99).
//   - probMejoraAtributo: probabilidad diaria de +1 atributo según edad, potencial e instalaciones.
//   - evolucionAtributosDiaria: mejora diaria del atributo en foco y declive físico por edad.
//   - moralPct: moral 0-100% con compatibilidad para partidas viejas (moral 0-10).
//   - indicadoresTrasPartido: actualiza forma, moral, confianza, ritmo y rachas tras cada partido.
//   - indicadoresLesionDiaria: degradación diaria de forma/ritmo/confianza estando lesionado.
//   - indicadoresSinJugar: pérdida lenta de ritmo y forma sano pero sin minutos.
//   - recuperarEnergia: recuperación diaria de energía según edad, físico, médico y entreno.
"use strict";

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
function personalidadDe(j) {
  if (!j.personalidad) {
    j.personalidad = pick(PERSONALIDADES).id;
  }
  return j.personalidad;
}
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
function grlBase(j) {
  // estructural: media al fichar/crear (no cambia por partidos)
  if (j._grlBase == null) j._grlBase = j.mediaBase;
  return j._grlBase;
}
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
function moralPct(j) {
  if (j.moralPct == null) j.moralPct = Math.round(clamp((j.moral != null ? j.moral : 5) * 10, 0, 100));
  return j.moralPct;
}
// ritmo competitivo: minutos recientes (últimos ~30 días)
// tras cada partido: actualizar indicadores y rachas
function indicadoresTrasPartido(j, nota, gf, gc, minJugados, clubGanador) {
  const pers = personalidadDe(j);
  // --- forma deportiva: media móvil implícita de las últimas notas
  const deltaForma = clamp((nota - 6.3) * 4.5, -9, 9) * (pers === "inconstante" ? 1.35 : 1);
  j.forma = clamp((j.forma != null ? j.forma : 50) + deltaForma, 0, 100);
  // --- moral: resultado + minutos
  let dMoral = 0;
  if (clubGanador === "ganado") dMoral += 5;
  else if (clubGanador === "empatado") dMoral += 1;
  else dMoral -= 4;
  if (minJugados === 0) dMoral -= (pers === "imponente" ? 6 : 2);    // no jugó
  else if (minJugados < 30) dMoral += 1;
  j.moralPct = clamp(moralPct(j) + dMoral, 0, 100);
  j.moral = j.moralPct / 10;   // compatibilidad
  // --- confianza: rendimiento individual (goles/asistencias ya en nota)
  let dConf = clamp((nota - 6.2) * 5, -10, 10);
  if (pers === "fragil") dConf *= 1.3;
  if (pers === "mentalidad") dConf *= 0.75;
  j.confianza = clamp((j.confianza != null ? j.confianza : 50) + dConf, 0, 100);
  // --- ritmo competitivo
  if (minJugados > 0) {
    j.ritmoComp = clamp((j.ritmoComp != null ? j.ritmoComp : 50) + minJugados * 0.35, 0, 100);
  }
  // --- rachas (se calculan sobre las últimas 5 notas)
  const ult = j.notas.slice(-5);
  if (ult.length >= 5) {
    const media = ult.reduce((a, b) => a + b, 0) / ult.length;
    if (media >= 7.2) j._racha = Math.min((j._racha || 0) + 1, 3);       // racha positiva
    else if (media <= 5.6) j._racha = Math.max((j._racha || 0) - 1, -3); // racha negativa
    else j._racha = 0;
  }
  // sequía de gol del delantero / portería a cero del portero
  if (["DC", "EI", "ED", "MP"].includes(j.pos)) {
    if (j._sinMarcar == null) j._sinMarcar = 0;
    if ((j._golEstePartido || 0) > 0) j._sinMarcar = 0;
    else {
      j._sinMarcar++;
      if (j._sinMarcar >= 5) j.confianza = clamp(j.confianza - 4, 0, 100);
    }
  }
  if (j.pos === "POR" && gc === 0 && minJugados > 60) {
    j.confianza = clamp(j.confianza + 3, 0, 100);
  }
  j._golEstePartido = 0;
}

// ---------- lesión y recuperación ----------
function indicadoresLesionDiaria(j) {
  // lesionado: pierde ritmo y forma; el fragil pierde además confianza
  j.forma = clamp(j.forma - 1.0, 0, 100);
  j.ritmoComp = clamp((j.ritmoComp != null ? j.ritmoComp : 50) - 1.4, 0, 100);
  j.confianza = clamp((j.confianza != null ? j.confianza : 50) - 0.3, 0, 100);
}
function indicadoresSinJugar(j) {
  // sano pero sin minutos: pierde ritmo poco a poco, la forma la
  // mantiene si entrena bien (no castigar al suplente)
  j.ritmoComp = clamp((j.ritmoComp != null ? j.ritmoComp : 50) - 0.5, 0, 100);
  j.forma = clamp(j.forma - 0.15, 0, 100);
}

// ---------- recuperación de energía mejorada ----------
// depende de edad, resistencia (físico), instalaciones médicas,
// días de descanso, intensidad de entrenamiento y minutos jugados
function recuperarEnergia(j, club) {
  if (j.lesionDias > 0) return;
  const edadF = j.edad <= 23 ? 1.08 : j.edad <= 28 ? 1.0 : j.edad <= 31 ? 0.92 : 0.82;
  const resistF = 0.85 + (j.attrs.fisico || 60) / 100 * 0.30;
  const medicoF = 1 + (club && club.instalaciones ? (club.instalaciones.medico.nivel - 1) * 0.03 : 0);
  let ritmo = club ? club.entrenamiento : "equilibrado";
  const entrenoF = ritmo === "suave" ? 1.15 : ritmo === "intenso" ? 0.85 : 1;
  let rec = 7.5 * edadF * resistF * medicoF * entrenoF;
  // foco recuperación
  if (j.entreno === "recuperacion") rec *= 1.35;
  j.energia = clamp(j.energia + rec, 5, 100);
}
