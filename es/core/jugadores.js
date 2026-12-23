// FASE 1 — core/jugadores.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Creación y estado básico de jugadores: constructor, disponibilidad, media efectiva, sanciones y lesiones.
// Procede del monolítico engine.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - disponible: true si no está lesionado ni sancionado.
//   - cumplirSanciones: decae 1 partido de sanción a toda la plantilla tras alinear.
//   - mediaEfectiva: media de hoy (base + forma/moral − fatiga).
//   - nuevoJugador: crea y registra en JG un jugador completo (atributos, estado, contrato, historial).
//   - posicionesDe: posiciones naturales + secundarias.
//   - sortearLesion: sortea tipo y duración de lesión (días), ajustada por nivel médico.
import { POS_AFIN, TIPOS_LESION } from "./constantes.js";
import { CONT, JG } from "./estadoGlobal.js";
import { moralPct, personalidadDe } from "./jugadoresComunes.js";
import { attrsDesdeMedia, clamp, mediaDesdeAtributos, nombreAleatorio, pick, rnd, rndInt, sueldoDesdeMedia, valorDesdeMedia } from "./utilidades.js";

function disponible(j) { return j.lesionDias === 0 && j.sancionPartidos === 0; }
// v4.2: las sanciones se cumplen partido a partido (antes no caducaban nunca)
function cumplirSanciones(club) {
  for (const id of (club.plantilla || [])) {
    const j = JG.jugadores[id];
    if (j && j.sancionPartidos > 0) j.sancionPartidos--;
  }
}

// puede jugar con este club: propio o cedido a este club

function mediaEfectiva(j) {
  // v1.4: forma 0-100% (50 = neutra), moral 0-10
  const f = (j.forma - 50) * 0.09 + (j.moral - 5) * 0.3;
  const fatiga = (100 - j.energia) * 0.06;
  return clamp(j.mediaBase + f - fatiga, 40, 99);
}

function nuevoJugador(opts) {
  const pos = opts.pos;
  const attrs = opts.attrs || attrsDesdeMedia(pos, opts.media);
  const media = opts.media != null ? opts.media : mediaDesdeAtributos(pos, attrs);
  // posiciones secundarias: reales si vienen en los datos (Transfermarkt);
  // para procedurales, solo afinidad plausible y JAMÁS en porteros
  const posicionesAlt = opts.posicionesAlt
    || (pos !== "POR" && Math.random() < 0.45 ? [pick(POS_AFIN[pos] || [])] : [])
    .concat(pos !== "POR" && Math.random() < 0.18 ? [pick((POS_AFIN[pos] || []).filter(p => p !== pos))] : [])
    .filter((p, i, a) => p && a.indexOf(p) === i).slice(0, 2);
  const j = {
    id: CONT._pid++,
    nombre: opts.nombre || nombreAleatorio(),
    edad: opts.edad,
    pos,
    posicionesAlt,
    attrs,
    mediaBase: Math.round(media),
    forma: 50 + rnd(-10, 10),   // v1.4: 0-100 en %
    moral: 5,
    moralPct: 50 + Math.round(rnd(-10, 10)),   // v2.1: moral 0-100 %
    confianza: 50 + Math.round(rnd(-8, 8)),    // v2.1: confianza 0-100
    ritmoComp: 55 + Math.round(rnd(-8, 12)),   // v2.1: ritmo competitivo 0-100
    _grlBase: null,   // se fija en el primer grlBase()
    _perfilDev: null, _velDev: null, _potReal: null,
    _racha: 0,
    energia: 100,
    lesionDias: 0, lesionTipo: null, lesionTotal: 0,
    sancionPartidos: 0,          // partidos de sanción por expulsión
    valor: opts.valor != null ? opts.valor : valorDesdeMedia(media, opts.edad),
    sueldo: opts.sueldo != null ? opts.sueldo : sueldoDesdeMedia(media, 3, false),
    contrato: opts.contrato,     // DÍAS restantes
    clausula: opts.clausula != null ? opts.clausula : 0,
    clubId: opts.clubId != null ? opts.clubId : null,
    cedidoA: null, cedidoDe: null,
    canterano: !!opts.canterano,
    transferible: !!opts.transferible,
    potencial: opts.potencial != null ? opts.potencial : Math.round(clamp(media + rnd(0, 12), media, 94)),
    dorsal: opts.dorsal || 0,
    pj: 0, minutos: 0, goles: 0, asist: 0, tarjetasA: 0, tarjetasR: 0,
    notas: [], notaMedia: 0,
    historial: [],
  };
  personalidadDe(j);   // v2.1: personalidad desde el principio
  JG.jugadores[j.id] = j;
  return j;
}

function posicionesDe(j) {
  return [j.pos].concat(j.posicionesAlt || []);
}

function sortearLesion(j, club) {
  const r = Math.random();
  let acc = 0, elegida = TIPOS_LESION[0];
  for (const t of TIPOS_LESION) { acc += t.p; if (r <= acc) { elegida = t; break; } }
  const factorMedico = 1 - (club.instalaciones.medico.nivel - 1) * 0.04;
  const dur = Math.max(2, Math.round(rndInt(elegida.min, elegida.max) * factorMedico));
  j.lesionDias = dur;
  j.lesionTipo = elegida.tipo;
  j.lesionTotal = dur;
  return elegida.tipo;
}

export { cumplirSanciones, disponible, mediaEfectiva, nuevoJugador, posicionesDe, sortearLesion };
