// FASE 1 — core/utilidades.js (reorganización por responsabilidad).
// Cuerpos copiados VERBATIM de su fichero de origen (ver docs/auditoria/FUNCIONES_F1.json).
// El juego real sigue cargando los monolíticos; paridad verificada por tests.

// v15: cabecera de documentación
// Utilidades puras: aleatorios, formateo es-ES, interpolación de sueldos/valores y generación de atributos y nombres.
// Procede del monolítico engine.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - rnd: real aleatorio en [a, b).
//   - pick: elemento aleatorio de un array.
//   - clamp: limita un valor entre a y b.
//   - fmtM: formatea millones de euros (B€/M€/k€) a la española.
//   - fmtNum: formatea números con separador es-ES.
//   - fechaTexto: convierte día de juego en texto de fecha (base 10-ago-2026).
//   - nombreTemporada: texto AAAA-AA de la n-ésima temporada.
//   - nombreAleatorio: nombre español procedural (nombre + 1-2 apellidos).
//   - mediaDesdeAtributos: media ponderada de un jugador según PESOS_MEDIA de su posición.
//   - attrsDesdeMedia: genera atributos coherentes para una media/posición (corrección iterativa).
//   - valorDesdeMedia: valor de mercado (M€) desde media y edad con factores juvenil/veterano.
//   - sueldoDesdeMedia: sueldo anual interpolado por tabla según media, categoría y estrella.
import { APELLIDOS, NOMBRES, PESOS_MEDIA } from "./constantes.js";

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

function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }

function fechaTexto(dia) {
  // día 1 = lunes 10 agosto 2026; solo días laborables avanzan partido
  const base = new Date(2026, 7, 10);
  const f = new Date(base.getTime() + (dia - 1) * 86400000);
  const SEM = ["dom","lun","mar","mié","jue","vie","sáb"];
  const MES = ["ene","feb","mar","abr","may","jun","jul","ago","sep","oct","nov","dic"];
  return SEM[f.getDay()] + " " + f.getDate() + " " + MES[f.getMonth()] + " " + String(f.getFullYear()).slice(2);
}

function fmtM(v) {
  const s = v < 0 ? "-" : "";
  v = Math.abs(v);
  if (v >= 1000) return s + (v / 1000).toFixed(2) + "B€";
  if (v >= 1) return s + v.toFixed(v >= 100 ? 0 : 1).replace(".", ",") + "M€";
  return s + Math.round(v * 1000) + "k€";
}

function fmtNum(v) { return Math.round(v).toLocaleString("es-ES"); }

function mediaDesdeAtributos(pos, a) {
  let m = 0;
  for (const k in PESOS_MEDIA[pos]) m += a[k] * PESOS_MEDIA[pos][k];
  return m;
}

function nombreAleatorio() {
  let n = pick(NOMBRES) + " " + pick(APELLIDOS);
  if (Math.random() < 0.25) n += " " + pick(APELLIDOS);
  return n;
}

function nombreTemporada(n) {
  return (2026 + n - 1) + "-" + String((2026 + n) % 100).padStart(2, "0");
}

function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function rnd(a, b) { return a + Math.random() * (b - a); }

function rndInt(a, b) { return Math.floor(rnd(a, b + 1)); }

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

export { attrsDesdeMedia, clamp, fechaTexto, fmtM, fmtNum, mediaDesdeAtributos, nombreAleatorio, nombreTemporada, pick, rnd, rndInt, sueldoDesdeMedia, valorDesdeMedia };
