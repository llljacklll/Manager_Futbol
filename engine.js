// ============================================================
// MOTOR v1.3 — Parte 1: datos base, jugadores con 10 posiciones,
// energia diaria, lesiones en días, clubes.
// Novedades v1.3 (feedback usuario):
//  · Posiciones específicas: POR LD DFC LI MCD MC MP EI ED DC
//  · Energía 0-100 con recuperación DIARIA
//  · Lesiones y sanciones en DÍAS
//  · Contratos en días (365 = 1 año)
//  · Obras de instalaciones con días de construcción
//  · XI manual del usuario (drag & drop) + banquillo de 9
// ============================================================
// v15: cabecera de documentación
// Motor 1/2: estado global (JG/CONT), utilidades, posiciones, valores/sueldos, lesiones, creación de jugadores y clubes, generación procedural y carga de plantillas reales 2026/27.
// Contenido clave:
//   - rnd: real aleatorio en [a, b).
//   - pick: elemento aleatorio de un array.
//   - clamp: limita un valor entre a y b.
//   - fmtM: formatea millones de euros (B€/M€/k€) a la española.
//   - fechaTexto: convierte día de juego en texto de fecha (base 10-ago-2026).
//   - nombreAleatorio: nombre español procedural (nombre + 1-2 apellidos).
//   - mediaDesdeAtributos: media ponderada de un jugador según PESOS_MEDIA de su posición.
//   - attrsDesdeMedia: genera atributos coherentes para una media/posición (corrección iterativa).
//   - valorDesdeMedia: valor de mercado (M€) desde media y edad con factores juvenil/veterano.
//   - sueldoDesdeMedia: sueldo anual interpolado por tabla según media, categoría y estrella.
//   - sortearLesion: sortea tipo y duración de lesión (días), ajustada por nivel médico.
//   - nuevoJugador: crea y registra en JG un jugador completo (atributos, estado, contrato, historial).
//   - posicionesDe: posiciones naturales + secundarias.
//   - mediaEfectiva: media de hoy (base + forma/moral − fatiga).
//   - disponible: true si no está lesionado ni sancionado.
//   - cumplirSanciones: decae 1 partido de sanción a toda la plantilla tras alinear.
//   - nuevoClub: crea un club completo (estadio, instalaciones, táctica, directiva, colores).
//   - coloresClub: par de colores determinista por hash del nombre.
//   - generarPlantilla: plantilla procedural por estructura de posiciones y fuerza del club.
//   - clausulaPorDefecto: cláusula por defecto según media y nivel.
//   - generarCantera: crea 8-12 canteranos de 14-17 años según nivel de cantera.
//   - cargarPlantillasReales: vuelca plantillas reales 2026/27, resuelve cesiones A:/D:, deduplica y rellena.
//   - estrellasRelativas: 0,5-5★ relativas entre el peor y el mejor once del juego (cacheado).
//   - rellenarPlantilla: completa una plantilla corta cubriendo la posición más necesitada.
"use strict";

const JG = {}; // estado global
const CONT = { _pid: 1, _cid: 1, _tid: 1 }; // v3.3: contadores en objeto (migración ES)

// ---------- utilidades ----------
function rnd(a, b) { return a + Math.random() * (b - a); }
function rndInt(a, b) { return Math.floor(rnd(a, b + 1)); }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }
function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
function fmtM(v) {
  const s = v < 0 ? "-" : "";
  v = Math.abs(v);
  if (v >= 1000) return s + (v / 1000).toFixed(2) + "B€";
  if (v >= 1) return s + v.toFixed(v >= 100 ? 0 : 1).replace(".", ",") + "M€";
  return s + Math.round(v * 1000) + "k€";
}
function fmtNum(v) { return Math.round(v).toLocaleString("es-ES"); }
function fechaTexto(dia) {
  // día 1 = lunes 10 agosto 2026; solo días laborables avanzan partido
  const base = new Date(2026, 7, 10);
  const f = new Date(base.getTime() + (dia - 1) * 86400000);
  const SEM = ["dom","lun","mar","mié","jue","vie","sáb"];
  const MES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
  return SEM[f.getDay()] + " " + f.getDate() + " " + MES[f.getMonth()] + " " + String(f.getFullYear()).slice(2);
}
function nombreTemporada(n) {
  return (2026 + n - 1) + "-" + String((2026 + n) % 100).padStart(2, "0");
}

// ---------- nombres ----------
const NOMBRES = ["Álvaro","Sergio","Iker","Mikel","Pablo","Adrián","Diego","Mario","Javier","Marcos","Rubén","Iván","Hugo","Daniel","Alejandro","Jorge","Ángel","Carlos","Jesús","Adri","Unai","Asier","Jon","Aitor","Gaizka","Nico","Borja","Raúl","David","Gonzalo","Pau","Sergi","Marc","Gerard","Arnau","Oriol","Fran","Manu","Javi","Kike","Toni","Luis","Antonio","Manuel","José","Pedro","Juan","Dani","Iñaki","Ander","Eneko","Mateo","Bruno","Alex","Samu","Ismael","Víctor","Roberto","Brais","Iago","Yuri","Saúl","Édgar","Óscar","Aarón","Isaac","Bryan","Jason","Thiago","Mateus","Rodrigo","Brahim","Youssef","Amar","Hamza","Moussa","Ibrahim","Kelechi","Emeka","Pape","Mamadou","Lamine","Ansu","Abde","Zakaria","Enzo","Valentín","Facundo","Nahuel","Agustín","Matías","Exequiel"];
const APELLIDOS = ["García","Martínez","López","Sánchez","Pérez","Gómez","Fernández","Ruiz","Díaz","Moreno","Álvarez","Romero","Navarro","Torres","Domínguez","Vázquez","Ramos","Gil","Serrano","Blanco","Molina","Morales","Ortega","Delgado","Castro","Ortiz","Rubio","Marín","Sanz","Iglesias","Medina","Garrido","Cortés","Castillo","Santos","Lozano","Guerrero","Cano","Prieto","Méndez","Cruz","Calvo","Gallego","Vidal","León","Herrera","Peña","Flores","Cabrera","Campos","Vega","Fuentes","Carrasco","Díez","Caballero","Nieto","Reyes","Aguilar","Pascual","Herrero","Montero","Lobato","Ibarra","Soler","Bernal","Salas","Marcos","Carbajo","Cadenas","Freire","Fuster","Requena","Buendía","Planelles","Iborra","Tena","Chust","Villalba","Arruabarrena","Etxeberria","Zubiri","Guridi","Iturbe","Olaizola","Bengoetxea","Zaldua","Elustondo","Zubeldia","Aguirreche","Barrenetxea","Galarreta","Sancet","Vivian","Paredes","Jauregi","Prados","Serrano","Lucena","Alarcón","Vera","Bustos","Carmona","Bautista","Riquelme","Marín","España","Cifuentes","Castaño","Robles","Rosillo","Vílchez","Pereira","González","Barrios","Quintana","Ocampo","Mancuello","Acuña","Palacios","Correa","Villa","Ñíguez","Cazorla","Mata","Silva","Torreira","Vallejo","Hernández","Bellerín","Ceballos","Llorente","Morata","Olmo","Baena","Gutiérrez","Suárez","Trincão","Vinha","Costa","Ferreira","Da Silva","Nascimento","Oliveira","Cardoso","Fernandes","Gonçalves","Machado","Souza","Sant'Anna"];
function nombreAleatorio() {
  let n = pick(NOMBRES) + " " + pick(APELLIDOS);
  if (Math.random() < 0.25) n += " " + pick(APELLIDOS);
  return n;
}

// ---------- POSICIONES ESPECÍFICAS (10) ----------
// Línea: POR=0, DEFENSA=1, MEDIO=2, DELANTERO=3
const POSICIONES = ["POR","LD","DFC","LI","MCD","MC","MP","EI","ED","DC"];
const POS_LINEA = { POR:0, LD:1, DFC:1, LI:1, MCD:2, MC:2, MP:2, EI:3, ED:3, DC:3 };
const POS_NOMBRE = { POR:"Portero", LD:"Lateral derecho", DFC:"Defensa central", LI:"Lateral izquierdo",
  MCD:"Pivote defensivo", MC:"Mediocentro", MP:"Mediapunta", EI:"Extremo izquierdo", ED:"Extremo derecho", DC:"Delantero centro" };
// afinidad: distancia de línea + compatibilidad específica
// Afinidad SOLO para jugadores procedurales (los reales usan sus
// posiciones secundarias de Transfermarkt en plantillas27.js).
// Los porteros NO juegan de campo y los centrales NO van de portero.
const POS_AFIN = {
  POR: [],
  LD: ["LI","MC","ED"], LI: ["LD","MC","EI"],
  DFC: ["LD","LI","MCD"], MCD: ["MC","DFC"],
  MC: ["MCD","MP"], MP: ["MC","EI","ED"],
  EI: ["ED","MP","LI"], ED: ["EI","MP","LD"],
  DC: ["MP","EI","ED"],
};
// pesos de atributos por posición (misma base que v1.2, adaptada)
const PESOS_MEDIA = {
  POR: { reflejos:0.55, pase:0.10, defensa:0.15, fisico:0.20 },
  LD:  { ritmo:0.20, defensa:0.35, fisico:0.20, pase:0.15, regate:0.10 },
  LI:  { ritmo:0.20, defensa:0.35, fisico:0.20, pase:0.15, regate:0.10 },
  DFC: { ritmo:0.12, defensa:0.42, fisico:0.28, pase:0.12, regate:0.06 },
  MCD: { ritmo:0.08, pase:0.32, defensa:0.28, fisico:0.17, regate:0.10, tiro:0.05 },
  MC:  { ritmo:0.10, pase:0.35, regate:0.22, tiro:0.12, defensa:0.14, fisico:0.07 },
  MP:  { ritmo:0.12, pase:0.33, regate:0.28, tiro:0.18, defensa:0.05, fisico:0.04 },
  EI:  { ritmo:0.22, regate:0.30, tiro:0.24, pase:0.14, defensa:0.04, fisico:0.06 },
  ED:  { ritmo:0.22, regate:0.30, tiro:0.24, pase:0.14, defensa:0.04, fisico:0.06 },
  DC:  { ritmo:0.14, tiro:0.40, regate:0.20, pase:0.08, fisico:0.18 },
};
function mediaDesdeAtributos(pos, a) {
  let m = 0;
  for (const k in PESOS_MEDIA[pos]) m += a[k] * PESOS_MEDIA[pos][k];
  return m;
}
function attrsDesdeMedia(pos, media) {
  const a = {};
  for (const k in PESOS_MEDIA[pos]) {
    const esPrincipal = (PESOS_MEDIA[pos][k] >= 0.30);
    const bonus = esPrincipal ? 4 : 0;
    a[k] = clamp(media + bonus + rnd(-7, 7), 30, 96);
  }
  let it = 0;
  while (it++ < 12) {
    const dif = media - mediaDesdeAtributos(pos, a);
    if (Math.abs(dif) < 0.4) break;
    for (const k in PESOS_MEDIA[pos]) a[k] = clamp(a[k] + dif * 0.5, 30, 96);
  }
  return a;
}

// ---------- valor y sueldo ----------
function valorDesdeMedia(media, edad) {
  let base;
  if (media >= 88) base = 150;
  else if (media >= 85) base = 70;
  else if (media >= 82) base = 38;
  else if (media >= 79) base = 20;
  else if (media >= 76) base = 10;
  else if (media >= 73) base = 4.5;
  else if (media >= 70) base = 2.2;
  else if (media >= 67) base = 1.1;
  else if (media >= 64) base = 0.55;
  else if (media >= 60) base = 0.28;
  else base = 0.12;
  let f = 1;
  if (edad <= 19) f = 1.25;
  else if (edad <= 21) f = 1.35;
  else if (edad <= 25) f = 1.15;
  else if (edad <= 28) f = 1.0;
  else if (edad <= 30) f = 0.75;
  else if (edad <= 32) f = 0.5;
  else if (edad <= 34) f = 0.3;
  else f = 0.15;
  return +(base * f * rnd(0.8, 1.25)).toFixed(2);
}
function sueldoDesdeMedia(media, nivelComp, esEstrella) {
  // sueldo anual (M€) según media y categoría. Sueldos mínimos realistas:
  // L1 ~0.2M€, L2 ~0.12, 1ªRFEF ~0.06, 2ªRFEF ~0.03
  const TABLA = [[48,0.03],[60,0.10],[65,0.22],[70,0.55],[75,1.2],[80,2.6],[85,6],[90,14],[95,26]];
  let base = TABLA[TABLA.length - 1][1];
  for (let i = 0; i < TABLA.length - 1; i++) {
    const [m0, s0] = TABLA[i], [m1, s1] = TABLA[i + 1];
    if (media >= m0 && media <= m1) { base = s0 * Math.pow(s1 / s0, (media - m0) / (m1 - m0)); break; }
  }
  if (media < 48) base = 0.02;
  const factorNivel = [1, 0.17, 0.06, 0.024, 0.011][nivelComp - 1] || 0.011;
  const minimo = [0, 0.2, 0.12, 0.06, 0.03][nivelComp] || 0.03;
  let s = base * factorNivel;
  if (esEstrella) s *= 1.2;
  return +Math.max(minimo, s).toFixed(3);
}

// ---------- lesiones (en DÍAS) ----------
const TIPOS_LESION = [
  { tipo: "Sobrecarga", min: 3, max: 8, p: 0.30 },
  { tipo: "Distensión muscular", min: 8, max: 18, p: 0.25 },
  { tipo: "Distensión de isquios", min: 14, max: 35, p: 0.14 },
  { tipo: "Esguince de tobillo", min: 10, max: 25, p: 0.14 },
  { tipo: "Lesión de ligamentos", min: 120, max: 240, p: 0.06 },
  { tipo: "Fractura", min: 45, max: 90, p: 0.06 },
  { tipo: "Conmoción cerebral", min: 4, max: 12, p: 0.05 },
];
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

// v4.3: extras de Transfermarkt en las filas de plantilla: {n: nacionalidad, ns: [todas], c: "AAAA-MM-DD", id: id Transfermarkt}
const USAR_CONTRATOS_TM = false;  // true = usa el vencimiento real de TM para el contador de contrato (ver LEEME_DATOS.md); false = contratos aleatorios como antes
function contratoDesdeFecha(fin) {
  // el calendario del juego tiene 300 días por temporada (10 ago → fin de temporada = 30 jun):
  // un contrato que vence el 30-jun-Y caduca justo al acabar la temporada Y.
  const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(fin || "");
  if (!m) return null;
  const t = Date.UTC(+m[1], +m[2] - 1, +m[3]);
  const finT = y => Date.UTC(y, 5, 30);
  let y = 2027;
  while (t > finT(y) && y < 2045) y++;
  const ini = y === 2027 ? Date.UTC(2026, 7, 10) : finT(y - 1);
  const frac = Math.max(0.05, Math.min(1, (t - ini) / (finT(y) - ini)));
  return Math.max(15, Math.round(DIAS_TEMPORADA * ((y - 2027) + frac)));
}
function aplicarExtrasFila(j, fila) {
  const ex = fila.find(x => x && typeof x === "object" && !Array.isArray(x));
  if (!ex) return;
  if (ex.n) { j.nacionalidad = ex.n; j.nacionalidades = ex.ns || [ex.n]; }
  if (ex.id) j.tmId = ex.id;
  if (ex.c) j.finContratoTM = ex.c;   // el vencimiento real de TM se guarda siempre (dato de la BD)
  if (USAR_CONTRATOS_TM && ex.c) { const d = contratoDesdeFecha(ex.c); if (d != null) j.contrato = d; }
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
  // clubId pasa a ser el destino; cedidoDe guarda al dueño.
  for (const j of cedidosFuera) {
    const destino = Object.values(JG.clubes).find(c => c.nombre === j.cedidoA);
    const dueño = JG.clubes[j.clubId];
    if (dueño) dueño.plantilla = dueño.plantilla.filter(id => id !== j.id);
    if (destino) {
      j.cedidoA = destino.id;
      j.cedidoDe = dueño ? dueño.id : null;
      j.clubId = destino.id;          // juega (y cobra) en el destino
      destino.plantilla.push(j.id);
    } else {
      j.cedidoAExterno = j.cedidoA;   // club fuera del juego
      j.cedidoA = -1;                 // apartado: ni juega ni cobra aquí
      j.cedidoDe = dueño ? dueño.id : null;
      // sigue fuera de toda plantilla hasta fin de temporada
    }
  }
  // resolver cedidos "D:" (cedidos que llegan): ya están en la plantilla del
  // club donde juegan; quitarlos de la lista del propietario y registrar la
  // propiedad en cedidoDe. Los "A:" ya resueltos tienen cedidoDe numérico
  // (id del dueño) y no deben tocarse aquí.
  for (const c of Object.values(JG.clubes)) {
    for (const id of c.plantilla.slice()) {
      const j = JG.jugadores[id];
      if (!j || typeof j.cedidoDe !== "string" || !j.cedidoDe) continue;   // solo los "D:" sin resolver
      const origen = Object.values(JG.clubes).find(x => x.nombre === j.cedidoDe && x.id !== c.id);
      if (origen) {
        origen.plantilla = origen.plantilla.filter(x => x !== id);
        j.cedidoDe = origen.id;           // propiedad interna
      } else {
        j.cedidoDeExterno = j.cedidoDe;
        j.cedidoDe = -2;                  // dueño externo
      }
    }
  }
  // Barcelona Atlètic: plantilla real
  const barcaB = Object.values(JG.clubes).find(c => c.nombre === "Barcelona Atlètic");
  if (barcaB) {
    barcaB.plantilla = [];
    barcaB.plantillaGenerada = false;
    let dorsal = 1;
    for (const fila of PLANTILLA_BARCA_ATLETIC) {
      const [nombre, edad, pos, media, valorM] = fila;
      const j = nuevoJugador({
        nombre, edad, pos, media, valor: valorM,
        sueldo: sueldoDesdeMedia(media, 4, false),
        contrato: rndInt(1, 3) * DIAS_ANIO, clausula: 0,
        clubId: barcaB.id, dorsal: dorsal++,
      });
      aplicarExtrasFila(j, fila);
      barcaB.plantilla.push(j.id);
    }
  }  // v2.8: 1ª y 2ª RFEF reales (Wikipedia ES 2026/27)
  const R1_TODAS = (typeof PLANTILLAS_R1 !== "undefined") ? PLANTILLAS_R1 : {};
  const R2_TODAS = (typeof PLANTILLAS_R2 !== "undefined") ? PLANTILLAS_R2 : {};
  const cargarRealRFEF = (tabla, comps) => {
    for (const nombreClub in tabla) {
      const club = Object.values(JG.clubes).find(c => c.nombre === nombreClub && comps.includes(c.comp));
      if (!club) continue;
      for (const id of club.plantilla) {
        const jv = JG.jugadores[id];
        if (jv) jv.clubId = null;
      }
      club.plantilla = [];
      club.plantillaGenerada = false;
      let dorsal = 1;
      for (const fila of tabla[nombreClub]) {
        const [nombre, edad, pos, media, valorM] = fila;
        const posAlt = Array.isArray(fila[5]) ? fila[5] : null;
        const j = nuevoJugador({
          nombre, edad, pos, media, posicionesAlt: posAlt,
          valor: valorM,
          sueldo: sueldoDesdeMedia(media, club.nivel, false),
          contrato: rndInt(1, 4) * DIAS_ANIO + rndInt(0, 200),
          clubId: club.id, dorsal: dorsal++,
        });
        aplicarExtrasFila(j, fila);
        club.plantilla.push(j.id);
      }
      // los filiales reconocen a sus canteranos
      if (club.filialDe) {
        const primero = JG.clubes[club.filialId] || Object.values(JG.clubes).find(x => x.nombre === club.filialDe);
        for (const id of club.plantilla) JG.jugadores[id].canterano = true;
      }

    }
  };
  cargarRealRFEF(R1_TODAS, ["R1G1", "R1G2"]);
  cargarRealRFEF(R2_TODAS, ["R2G1", "R2G2", "R2G3", "R2G4", "R2G5"]);
  // v2.1: 2ª División real (pasada 1)
  for (const nombreClub in L2_TODAS) {
    const club = Object.values(JG.clubes).find(c => c.nombre === nombreClub && c.comp === "L2");
    if (!club) continue;
    // liberar jugadores procedurales anteriores y cargar la plantilla real.
    // v2.8 auditoría: los cedidos procedentes de L1 (resueltos arriba con
    // clubId = este club) DEBEN CONSERVARSE: no se liberan ni se duplican.
    const cedidosEntrantes = club.plantilla.filter(id => {
      const jv = JG.jugadores[id];
      return jv && typeof jv.cedidoDe === "number" && jv.cedidoDe > 0 && jv.clubId === club.id;
    });
    for (const id of club.plantilla) {
      if (cedidosEntrantes.includes(id)) continue;
      const jv = JG.jugadores[id];
      if (jv) jv.clubId = null;
    }
    club.plantilla = cedidosEntrantes.slice();
    club.plantillaGenerada = false;
    let dorsal = 1;
    for (const fila of L2_TODAS[nombreClub]) {
      const [nombre, edad, pos, media, valorM] = fila;
      const posAlt = Array.isArray(fila[5]) ? fila[5] : null;
      const j = nuevoJugador({
        nombre, edad, pos, media, posicionesAlt: posAlt,
        valor: valorM,
        sueldo: sueldoDesdeMedia(media, 2, media >= 85),
        contrato: rndInt(1, 4) * DIAS_ANIO + rndInt(0, 200),
        clubId: club.id, dorsal: dorsal++,
      });
      aplicarExtrasFila(j, fila);
      club.plantilla.push(j.id);
    }
  }
  // v2.8 auditoría: DEDUPLICACIÓN global de plantillas reales. Wikipedia
  // lista a veces al mismo jugador en dos clubes (filial y primer equipo,
  // páginas desactualizadas). Regla: se queda en el club de MENOR nivel
  // numérico (donde realmente juega: filial/2ªRFEF); el club superior no
  // conserva una copia del mismo nombre+edad.
  const vistosDedup = {};
  for (const c of Object.values(JG.clubes).sort((a, b) => a.nivel - b.nivel)) {
    if (c.plantillaGenerada) continue;   // solo clubes con plantilla real
    c.plantilla = c.plantilla.filter(id => {
      const j = JG.jugadores[id];
      if (!j) return false;
      const k = j.tmId ? "tm" + j.tmId : j.nombre + "|" + j.edad;   // v4.3: por id de Transfermarkt (nombre+edad confundía a homónimos)
      if (vistosDedup[k] != null) {
        // duplicado: el que se queda es el ya registrado (club inferior);
        // este se aparta (agente libre interno, sin club)
        j.clubId = null;
        delete JG.jugadores[j.id];
        return false;
      }
      vistosDedup[k] = c.id;
      return true;
    });
  }
  // v2.8 auditoría: tras la dedup, clubes con plantilla real demasiado corta
  // (datos de Wikipedia incompletos o duplicados retirados) se rellenan
  for (const c of Object.values(JG.clubes)) {
    if (!c.plantillaGenerada && c.plantilla.length < 13) rellenarPlantilla(c, 16);
  }
}

// ---------- estrellas relativas (feedback usuario) ----------
// El club con menos media del juego = 0,5★ y el mejor = 5★, escala continua.
function estrellasRelativas(club) {
  if (!JG._mediaEstrellas) {
    // cachear una vez por estado: media del once de todos los clubes
    const medias = [];
    for (const c of Object.values(JG.clubes)) {
      const ids = alineacion(c).once;
      if (ids.length === 11) {
        medias.push(ids.reduce((s, id) => s + mediaEfectiva(JG.jugadores[id]), 0) / 11);
      }
    }
    if (medias.length < 2) return 0;
    JG._mediaEstrellas = { min: Math.min(...medias), max: Math.max(...medias) };
  }
  const { min, max } = JG._mediaEstrellas;
  const ids = alineacion(club).once;
  if (ids.length !== 11) return 0.5;
  const media = ids.reduce((s, id) => s + mediaEfectiva(JG.jugadores[id]), 0) / 11;
  const t = clamp((media - min) / Math.max(0.01, max - min), 0, 1);
  return clamp(0.5 + t * 4.5, 0.5, 5);   // 0,5 a 5
}

// completa una plantilla corta (por cesiones reales) hasta n jugadores,
// respetando la estructura por posiciones
function rellenarPlantilla(club, n) {
  const ideal = { POR: 2, LD: 2, DFC: 3, LI: 2, MCD: 1, MC: 2, MP: 1, EI: 2, ED: 2, DC: 2 };
  let guard = 0;
  while (club.plantilla.length < n && guard++ < 25) {
    // posición más necesitada
    let peorPos = "MC", peorGap = -99;
    for (const pos of POSICIONES) {
      const tengo = club.plantilla.filter(id => JG.jugadores[id] && JG.jugadores[id].pos === pos).length;
      const gap = (ideal[pos] || 1) - tengo;
      if (gap > peorGap) { peorGap = gap; peorPos = pos; }
    }
    const media = clamp(Math.round(club.fuerza + rnd(-8, 2)), 44, 88);
    const j = nuevoJugador({
      pos: peorPos, media, edad: rndInt(19, 33),
      contrato: rndInt(1, 4) * DIAS_ANIO, clausula: 0, clubId: club.id,
    });
    j.sueldo = sueldoDesdeMedia(media, club.nivel, false);
    club.plantilla.push(j.id);
  }
}
