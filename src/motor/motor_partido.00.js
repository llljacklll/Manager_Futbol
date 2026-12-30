// ============================================================
// MOTOR DE PARTIDOS v2.0 "SUBBUTEO" — simulación por acciones
// El marcador es CONSECUENCIA de las acciones, no un sorteo previo.
//
// · El campo tiene zonas; los jugadores se mueven de forma continua
//   según balón, posesión y formación.
// · Cada posesión es una secuencia de decisiones (pase, conducción,
//   regate, centro, disparo) con probabilidad condicionada por la
//   situación: distancia, ángulo, presión, calidad, fatiga, portero.
// · Las estadísticas (posesión, disparos, xG, pases, entradas...)
//   salen del propio partido, acción a acción.
// · La simulación genera una SECUENCIA de sucesos con tiempos y
//   coordenadas; la animación 2D solo REPRODUCE esa secuencia.
//   Ver el partido o simularlo rápido da el MISMO resultado.
// ============================================================
// v15: cabecera de documentación
// Motor de partido SUBBUTEO v4: simulación acción a acción (posesiones, pases, regates, centros, disparos, faltas, tarjetas, penaltis, córners, VAR, lesiones y 5 cambios en 3 ventanas) que produce marcador, sucesos, stats y snapshots para el replay.
// Contenido clave:
//   - sortearArbitro: sortea árbitro con criterio permisivo/equilibrado/estricto (multiplicadores).
//   - ejecutarPenalti: resuelve un penalti (xG por definición y portero) y registra suceso.
//   - attrsMotor: atributos extendidos por posición (visión, centro, definición, colocación...).
//   - factorEstado: multiplicador 0.78-1.06 por energía, forma, ritmo, confianza y moral.
//   - crearJugadorMotorBase: estado del jugador en el partido (energía, fe, stats, coordenadas).
//   - rollLesion: sortea el minuto de lesión según cansancio y nivel médico (máx 3 por equipo).
//   - equipoMotor: monta el equipo del partido desde alineación y táctica v3 (huecos, banquillo, ventanas).
//   - aplicarCambio: ejecuta sustitución: el entrante hereda rol/posición del salido.
//   - elegirEntrante: elige suplente del mismo puesto (porteros solo por porteros).
//   - ventanaCambios: IA de cambios en ventanas: cansancio, amonestados, lesionados y marcador.
//   - presionEn: presión de los 3 defensores más cercanos escalada por intensidad táctica.
//   - probPase: probabilidad de acierto de pase según calidad, distancia, presión y estilo.
//   - probRegate: probabilidad de superar al defensor (regate vs entrada + ritmo).
//   - xgDisparo: xG condicionado por distancia, ángulo, presión, definición y organización rival.
//   - probParada: probabilidad de parada del portero desde xG y habilidad.
//   - avanceRol: avance de línea por rol según mentalidad.
//   - destinoAtacante: destino del jugador con balón: basculación, anchura, desmarque, apoyo.
//   - destinoDefensor: forma defensiva espejo: línea, compactidad, presión y cobertura.
//   - moverJugadores: interpola posiciones de los 22 hacia sus destinos y baja cooldowns.
//   - voltearMarco: espeja todas las posiciones y el balón al cambiar la posesión.
//   - lineaPaseBloqueada: muestrea el segmento de pase buscando interceptadores a <7.
//   - elegirReceptor: puntúa receptores: avance, sesgo por rol, presión, línea cortada y visión.
//   - elegirTirador: quién dispara: ponderación por rol y definición; el portador pasa a asistente.
//   - elegirRematador: rematador aéreo para córner (aerial^3, bonus DFC/atacantes).
//   - expulsar: roja directa/doble: saca al jugador y resuelve portería.
//   - resolverFalta: falta: tarjeta, penalti en área, golpe franco directo o centrado.
//   - ejecutarCorner: córner con lanzador y remate/despeje/segunda jugada.
//   - balonParado: remate de balón parado (cabeceo 80%), despeje y posible contraataque.
//   - regatear: resuelve regate: ok, robo o falta sobre el portador.
//   - disparar: dispara: bloqueo→córner, fuera, parada→córner, VAR (7%) o gol con asistente.
//   - centrar: centro desde banda: remate del destinatario, córner o despeje.
//   - simularPosesion: una jugada: cadena de ≤22 acciones con faltas, disparo, centro, regate y pases.
//   - desgaste: coste de energía por minuto y rol ajustado a táctica.
//   - gestionLesiones: activa lesiones al llegar su minuto: sortea tipo, aplica mermas y cambio.
//   - simularPartidoAcciones: bucle principal del partido (90'+descuento): posesiones, snapshots, stats.
//   - resumenStats: stats de equipo (posesión, disparos, xG, pases, tarjetas) desde el motor.
//   - notasDelPartido: nota por jugador desde su participación real.
"use strict";

// ---------- ÁRBITROS v2.1 B1 ----------
// Cada partido tiene un árbitro con criterio: permisivo (deja jugar,
// pocas tarjetas), equilibrado o estricto (más faltas, más tarjetas).
const ARBITROS = [
  "Mateu Feijóo", "Ricardo Vargas", "Javier Iglesias", "César Soto",
  "Aitor Delgado", "Guillermo Cuadra", "Pablo Moreno", "Sergio Ruiz",
  "Ismael Torres", "Adrián Castaño",
];
function sortearArbitro() {
  const r = Math.random();
  const criterio = r < 0.3 ? "permisivo" : r < 0.72 ? "equilibrado" : "estricto";
  return {
    nombre: pick(ARBITROS),
    criterio,
    falta: criterio === "permisivo" ? 0.75 : criterio === "estricto" ? 1.3 : 1,
    amarilla: criterio === "permisivo" ? 0.7 : criterio === "estricto" ? 1.4 : 1,
    penal: criterio === "permisivo" ? 0.5 : criterio === "estricto" ? 1.3 : 1,
  };
}
// v2.1 B1: penalti — xG 0.76 base, definición y portero deciden
function ejecutarPenalti(eqAtk, eqDef, lanzador, min, sucesos, marcador, esCasa) {
  const por = eqDef.jug.find(pl => pl.rol === "por");
  const qd = q(lanzador.attrs, lanzador.fe, "definicion") / 97;
  let xg = 0.76 * (0.85 + qd * 0.3);
  if (por) {
    const qp = (q(por.attrs, por.fe, "reflejos") * 0.6 + q(por.attrs, por.fe, "colocacion") * 0.4) / 97;
    xg *= clamp(1.12 - qp * 0.25, 0.85, 1.05);
  }
  xg = clamp(xg, 0.6, 0.92);
  lanzador.disparos++; eqAtk.disparos++;
  lanzador.disparosPuerta++; eqAtk.disparosPuerta++;
  lanzador.xg += xg; eqAtk.xg += xg;
  if (Math.random() < xg) {
    lanzador.goles++;
    lanzador.notaBase += 1.0;
    if (esCasa) marcador.gC++; else marcador.gF++;
    sucesos.push({ t: "gol", min, x: 50, y: 92, jug: lanzador.id, asist: null, eq: eqAtk.club.id, xg: +xg.toFixed(2), tipo: "penalti" });
  } else {
    if (por) { por.paradas++; eqDef.paradas++; por.notaBase += 0.5; }
    sucesos.push({ t: "penalti_fallado", min, x: 50, y: 92, jug: lanzador.id, eq: eqAtk.club.id, xg: +xg.toFixed(2) });
  }
}

// parámetros calibrados (calibrar_motor.js los ajusta)
const CALIB = {"pDisparoCerca":0.17,"pDisparoMedia":0.04,"pDisparoLejos":0.006,"aPuertaBase":0.1771,"aPuertaXg":0.85,"paradaK":1.9,"convXg":1.62,"accionesMax":22,"pAmarilla":0.125,"pRemateCorner":0.2,"pBloqueo":0.34,"pCornerBloqueo":0.55,"pCornerParada":0.32,"pFalta":0.0125,"fAreaFalta":0.01,"pFaltaAtk":0.003,"pCentro":0.06,"pRegate":0.09,"pFueraJuego":0.04,"pPerdidaFuera":0.3,"pPerdidaInterc":0.15,"pPerdidaEntrada":0.1,"paseBase":0.5,"paseK":0.55,"pasePres":0.16,"avance":0.2,"tiroPortador":1.0,"tiroRadio":42};

// ---------- atributos extendidos por posición ----------
// Los attrs base dependen de la posición (un LD no tiene "tiro" en
// PESOS_MEDIA): usar valores por defecto para lo que falte.
function attrsMotor(j) {
  const a = j.attrs || {};
  const g = (k, d) => (a[k] != null ? a[k] : d);
  const por = j.pos === "POR";
  const ritmo = g("ritmo", 55), pase = g("pase", 45), regate = g("regate", 45),
        tiro = g("tiro", 45), defensa = g("defensa", 45), fisico = g("fisico", 60),
        reflejos = g("reflejos", 45);
  return {
    ritmo, pase, regate, tiro, defensa, fisico, reflejos,
    vision: clamp((pase * 2 + regate) / 3, 20, 97),
    centro: clamp((pase + regate) / 2 + (por ? -30 : 0), 20, 97),
    definicion: clamp(tiro * 0.7 + regate * 0.3, 20, 97),
    colocacion: por ? clamp(reflejos * 0.6 + defensa * 0.4, 20, 97) : 40,
    reflejos: por ? reflejos : 40,
    entrada: clamp(defensa * 0.75 + fisico * 0.25, 20, 97),
    intercepcion: clamp(defensa * 0.6 + pase * 0.4, 20, 97),
    aerial: clamp(fisico * 0.7 + tiro * 0.3, 20, 97),
  };
}

// efecto del estado (energía, forma, ritmo, confianza, moral) sobre
// el rendimiento: multiplicador 0.78-1.06
function factorEstado(j, en) {
  const E = en != null ? en : j.energia;
  const cansancio = 1 - (100 - E) / 100 * 0.16;
  const forma = 0.94 + (j.forma != null ? j.forma : 50) / 100 * 0.12;
  const ritmox = 0.95 + (j.ritmoComp != null ? j.ritmoComp : 50) / 100 * 0.10;
  const conf = 0.95 + (j.confianza != null ? j.confianza : 50) / 100 * 0.10;
  const moralPct = j.moralPct != null ? j.moralPct : (j.moral || 5) * 10;
  const mor = 0.97 + moralPct / 100 * 0.06;
  return clamp(cansancio * forma * ritmox * conf * mor, 0.78, 1.06);
}
const _cacheFactor = new Map();
const ARBITRO = { actual: null };   // v3.3: contenedor (migración ES); árbitro del partido en curso (v2.1)
function factorEstadoC(j) {
  let f = _cacheFactor.get(j.id);
  if (f == null) { f = factorEstado(j); _cacheFactor.set(j.id, f); }
  return f;
}

// ---------- zonas ----------
const ZONA = {
  AREA_PROP: "área propia", DEFENSA: "zona defensiva",
  MEDIO_PRO: "medio campo propio", MEDIO_RIV: "medio campo rival",
  CREACION: "zona de creación", AREA_RIV: "área rival",
};
// ============================================================
// SUBBUTEO 3.0 — el motor usa los HUECOS de FORMACIONES_DATA
// (tactica.js): posición, rol y coordenadas de cada jugador son los
// mismos que dibuja la pantalla táctica. Las variantes por contador
// (MC2, DFC_ext...) desaparecen: cada hueco YA tiene sus coords.
// ============================================================
// ---------- estado de un equipo en el partido ----------
// v4: cada jugador del motor lleva su PROPIA energía (en) para no tocar la
// del jugador real durante el partido (antes se descontaba dos veces) y su
// factor de estado (fe) se REFRESCA cada pocos minutos (antes quedaba
// congelado con la energía del minuto 0 y el cansancio no influía).
function crearJugadorMotorBase(j, rol, hueco) {
  const bx = hueco ? hueco.x : 50, by = hueco ? hueco.y : 45;
  return {
  id: j.id, j,
