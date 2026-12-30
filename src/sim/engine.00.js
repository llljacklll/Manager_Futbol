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
