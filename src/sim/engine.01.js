  const factorMedico = 1 - (club.instalaciones.medico.nivel - 1) * 0.04;
  const dur = Math.max(2, Math.round(rndInt(elegida.min, elegida.max) * factorMedico));
  j.lesionDias = dur;
  j.lesionTipo = elegida.tipo;
  j.lesionTotal = dur;
  return elegida.tipo;
}

// ---------- creación de jugador ----------
const DIAS_ANIO = 365;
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
function mediaEfectiva(j) {
  // v1.4: forma 0-100% (50 = neutra), moral 0-10
  const f = (j.forma - 50) * 0.09 + (j.moral - 5) * 0.3;
  const fatiga = (100 - j.energia) * 0.06;
  return clamp(j.mediaBase + f - fatiga, 40, 99);
}
function disponible(j) { return j.lesionDias === 0 && j.sancionPartidos === 0; }
// v4.2: las sanciones se cumplen partido a partido (antes no caducaban nunca)
function cumplirSanciones(club) {
  for (const id of (club.plantilla || [])) {
    const j = JG.jugadores[id];
    if (j && j.sancionPartidos > 0) j.sancionPartidos--;
  }
}

// puede jugar con este club: propio o cedido a este club

// ---------- creación de club ----------
function nuevoClub(def, compId) {
  const [nombre, ciudad, estadio, aforoK, presupuestoM, fuerza, filialDe, ccaa] = def;
  const comp = COMPETICIONES.find(c => c.id === compId);
  const c = {
    id: CONT._cid++,
    nombre, ciudad, ccaa: ccaa || "—",
    comp: compId,
    nivel: comp.nivel,
    estadio: { nombre: estadio, aforo: Math.round(aforoK * 1000), nivel: 1 },
    dinero: +(presupuestoM * rnd(1.6, 2.4)).toFixed(1),
    presupuestoFichajes: presupuestoM,
    presupuestoSalarial: 0,
    fuerza,
    filialDe: filialDe || null,
    filialId: null,
    plantilla: [], cantera: [],
    tactica: { formacion: "4-3-3", mentalidad: "equilibrada", presion: "media", onceManual: null,
      lineaDefensiva: "media", anchura: "equilibrada", ritmo: "normal", estilo: "equilibrado", onceV3: null },
    instalaciones: {
      cantera: { nivel: nivelInstalacionBase(fuerza) },
      ciudadDeportiva: { nivel: nivelInstalacionBase(fuerza) },
      tienda: { nivel: 1 },
      marketing: { nivel: nivelInstalacionBase(fuerza) },
      medico: { nivel: nivelInstalacionBase(fuerza) },
    },
    obras: [],   // [{tipo, nivelFinal, diasRestantes}]
    finanzas: { detalle: [], porConcepto: {} },
    entrenamiento: "equilibrado",
    directiva: { presidente: pick(NOMBRES) + " " + pick(APELLIDOS), confianza: 65, objetivo: null },
    reputacion: 50,
    palmares: [],
    historia: [],
    esUsuario: false,
    inventado: false,
    plantillaGenerada: true,   // false = plantilla real 2026/27
    colores: coloresClub(nombre),
  };
  JG.clubes[c.id] = c;
  return c;
}
function nivelInstalacionBase(fuerza) {
  if (fuerza >= 86) return 8;
  if (fuerza >= 80) return 7;
  if (fuerza >= 74) return 5;
  if (fuerza >= 68) return 4;
  if (fuerza >= 62) return 3;
  return 2;
}
const PALETA = [
  ["#a50044","#004d98"],["#ffffff","#000000"],["#e30613","#003f8a"],["#005cA8","#ffffff"],
  ["#fee2b3","#0053a0"],["#d20000","#000000"],["#0a4f9e","#f4c400"],["#008c45","#ffffff"],
  ["#7a1b2f","#f0c419"],["#1b3c6e","#e8e8e8"],["#5c2d91","#f5f5f5"],["#c8102e","#1d3557"],
];
function coloresClub(nombre) {
  let h = 0; for (const ch of nombre) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
  return PALETA[h % PALETA.length];
}

// ---------- generación procedural (solo categorías sin datos reales) ----------
function generarPlantilla(club, tam) {
  const n = tam || 20;
  const fuerza = club.fuerza;
  const estructura = { POR: 2, LD: 2, DFC: 3, LI: 2, MCD: 1, MC: 2, MP: 1, EI: 2, ED: 2, DC: 2 };
  // ajustar al tamaño
  const base = Object.values(estructura).reduce((a, b) => a + b, 0); // 19
  if (n > base) estructura.DFC += Math.floor((n - base) / 2), estructura.MC += Math.ceil((n - base) / 2);
  const jugadores = [];
  for (const pos of POSICIONES) {
    for (let i = 0; i < (estructura[pos] || 0); i++) {
      const media = clamp(Math.round(fuerza + rnd(-7, 4) - i * 1.4), 44, 90);
      const edad = rndInt(18, 34);
      const j = nuevoJugador({
        pos, media, edad,
        contrato: rndInt(1, 4) * DIAS_ANIO + rndInt(0, 200),
        clausula: clausulaPorDefecto(media, club),
        clubId: club.id,
      });
      j.sueldo = sueldoDesdeMedia(j.mediaBase, club.nivel, false);
      jugadores.push(j);
    }
  }
  club.plantilla = jugadores.map(j => j.id);
  return jugadores;
}
function clausulaPorDefecto(media, club) {
  const mult = club.nivel === 1 ? rnd(3, 8) : club.nivel === 2 ? rnd(3, 6) : rnd(2.5, 5);
  return +(valorDesdeMedia(media, 25) * mult).toFixed(1);
}
function generarCantera(club, cantidad) {
  // v1.3: empezar con ~11 canteranos (feedback usuario)
  const nivelCantera = club.instalaciones.cantera.nivel;
  const n = cantidad || clamp(Math.round(nivelCantera * 1.2 + 2), 8, 12);
  club.cantera = [];
  for (let i = 0; i < n; i++) {
    const edad = rndInt(14, 17);
    const mediaObj = clamp(club.fuerza - rndInt(8, 20) - (17 - edad) * 2, 35, 68);
    const pos = pick(POSICIONES);
    const j = nuevoJugador({
      pos, media: Math.round(mediaObj), edad,
      valor: 0.05, sueldo: 0.01, contrato: -1, clubId: club.id, canterano: true,
      potencial: Math.round(clamp(mediaObj + rnd(4, 14) + nivelCantera * 0.6, mediaObj + 4, 92)),
    });
    club.cantera.push(j.id);
  }
}

// ---------- cargar plantillas reales 2026/27 ----------
function cargarPlantillasReales() {
  let cedidosFuera = [];
  // mapa de cesiones internas: "Nombre→ClubDestino" con A: (el dueño lo declara).
  // Las entradas "D:" equivalentes se saltan para no duplicar jugadores.
  const cedidosInternos = new Set();
  for (const nombreClub in PLANTILLAS_L1) {
    for (const fila of PLANTILLAS_L1[nombreClub]) {
      const ces = fila.find(x => typeof x === "string" && (x.startsWith("A:") || x.startsWith("D:")));
      if (ces && ces.startsWith("A:")) cedidosInternos.add(fila[0] + "|" + nombreClub);
    }
  }
  // v2.1: plantillas reales de 2ª División 2026/27 — COMPLETA (22/22 clubes, Wikipedia ES)
  const L2_TODAS = (typeof PLANTILLAS_L2 !== "undefined") ? PLANTILLAS_L2 : {};
  for (const nombreClub in PLANTILLAS_L1) {
    const club = Object.values(JG.clubes).find(c => c.nombre === nombreClub && c.comp === "L1");
    if (!club) continue;
    club.plantilla = [];
    club.plantillaGenerada = false;
    let dorsal = 1;
    for (const fila of PLANTILLAS_L1[nombreClub]) {
      const [nombre, edad, pos, media, valorM] = fila;
      // col 6: posiciones secundarias reales (array tipo ["LI","ED"]) — Transfermarkt
      // col final: cesión "A:"/"D:"
      const posAlt = Array.isArray(fila[5]) ? fila[5] : null;
      const cesion = fila.find(x => typeof x === "string" && (x.startsWith("A:") || x.startsWith("D:")));
      // saltar duplicados: "D:X" donde el jugador ya entró por el "A:" de X
      if (cesion && cesion.startsWith("D:")) {
        const dueño = cesion.slice(2);
        if (cedidosInternos.has(nombre + "|" + dueño)) continue;
      }
      const j = nuevoJugador({
        nombre, edad, pos, media,
        posicionesAlt: posAlt,
        valor: valorM,
        sueldo: sueldoDesdeMedia(media, 1, media >= 85),
        contrato: rndInt(1, 4) * DIAS_ANIO + rndInt(0, 200),
        clausula: media >= 80 && Math.random() < 0.35 ? +(valorM * rnd(3, 8)).toFixed(1) : 0,
        clubId: club.id,
        dorsal: dorsal++,
      });
      aplicarExtrasFila(j, fila);
      if (cesion) {
        if (cesion.startsWith("A:")) {
          // cedido a otro club: pertenece a este club pero juega fuera
          j.cedidoA = cesion.slice(2);
          cedidosFuera.push(j);
        } else if (cesion.startsWith("D:")) {
          // cedido por otro club: juega aquí, propiedad del origen
          j.cedidoDe = cesion.slice(2);
        }
      }
      club.plantilla.push(j.id);
    }
  }
  // resolver cedidos "A:" (propios cedidos a otros clubes):
  // el jugador SALE de la plantilla del dueño y ENTRA en la del destino.
