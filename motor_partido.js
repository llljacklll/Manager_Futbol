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
  rol: rol || "mc", posBase: { x: bx, y: by },
  x: bx, y: by,
  attrs: attrsMotor(j), en: j.energia, fe: factorEstado(j, j.energia),
  personalidad: j.personalidad || null,
  pasesOk: 0, pasesTotal: 0, regatesOk: 0, regatesTotal: 0,
  entradas: 0, intercepciones: 0, disparos: 0, disparosPuerta: 0,
  paradas: 0, goles: 0, asist: 0, xg: 0, centros: 0, faltas: 0, faltasRec: 0,
  balonesPerdidos: 0, notaBase: 6.0,
  rolIni: rol || null, amarillas: 0, roja: false, rojaDoble: false, lesionado: false, lesionEn: null,
  minEntra: 0, minSale: null, fuerasJuego: 0, bloqueos: 0, despejes: 0,
  };
}
// ¿está el jugador naturalmente capacitado para el rol? (para la IA de
// cambios: el suplente entra al hueco del que sale)
// factor de estado EN el partido (energía local + ventaja de campo)
function feActual(eq, pl) {
  let f = factorEstado(pl.j, pl.en) * (eq.local ? 1.018 : 0.99);
  if (pl.lesionado) f *= 0.75;
  return clamp(f, 0.62, 1.1);
}
function refrescarFe(eq) { for (const pl of eq.jug) pl.fe = feActual(eq, pl); }

// lesión EN el partido: se sortea el minuto al empezar (o al entrar el
// suplente) con el mismo riesgo que antes, pero ahora el jugador se lesiona
// de verdad en ese minuto: puede ser sustituido, juega mermado, etc.
function rollLesion(eq, pl, desdeMin) {
  if (eq._yaLesionados >= 3) { pl.lesionEn = null; return; }
  const restante = Math.max(0, 90 - desdeMin) / 90;
  const med = eq.club.instalaciones && eq.club.instalaciones.medico ? eq.club.instalaciones.medico.nivel : 1;
  const riesgo = 0.020 * (1 + (100 - pl.en) / 160) * (1 - (med - 1) * 0.03) * restante;
  pl.lesionEn = (restante > 0.05 && Math.random() < riesgo) ? rndInt(Math.max(12, desdeMin + 3), 89) : null;
}

function equipoMotor(club, alin, esLocal) {
  const t3 = normalizarTacticaV3(club.tactica);
  const huecos = obtenerHuecosFormacion(t3.formacion);
  const jug = [];
  const enOnce = new Set(alin.once);
  // 1) ONCE: cada titular al hueco i con su ROL (la misma correspondencia
  //    que muestra la pantalla táctica — AUD-TAC-001 resuelto)
  for (let i = 0; i < alin.once.length && i < 11; i++) {
    const id = alin.once[i];
    if (id == null) continue;
    const j = JG.jugadores[id];
    if (!j) continue;
    jug.push(crearJugadorMotorBase(j, huecos[i].rol, huecos[i]));
  }
  // 2) BANQUILLO: después y SIN contadores de titulares (AUD-TAC-003)
  const banquillo = [];
  if (alin.suplentes && alin.suplentes.length) {
    for (const id of alin.suplentes.slice(0, 9)) {
      const j = JG.jugadores[id];
      if (!j || enOnce.has(id)) continue;
      banquillo.push(crearJugadorMotorBase(j, null, null));
    }
  } else {
    const disp = (club.plantilla || []).map(id => JG.jugadores[id])
      .filter(j => j && !enOnce.has(j.id) && j.cedidoA == null && j.lesionDias === 0)
      .sort((a, b) => b.mediaBase - a.mediaBase).slice(0, 9);
    for (const j of disp) banquillo.push(crearJugadorMotorBase(j, null, null));
  }
  const eq = {
    club, formacion: t3.formacion, huecos, jug, banquillo, retirados: [],
    local: !!esLocal,
    cambiosHechos: 0, maxCambios: 5,           // 5 cambios (reglamento actual)
    _vent: [46, rndInt(58, 64), rndInt(69, 74), rndInt(79, 84)], _ventIx: 0,   // descanso + 3 ventanas
    mentalidad: nivelDe(t3.mentalidad, MENTALIDADES_V3),      // 0..4
    presion: nivelDe(t3.presion, PRESIONES_V3),               // 0..4
    lineaDefensiva: nivelDe(t3.lineaDefensiva, LINEAS_DEF),   // 0..4
    anchura: nivelDe(t3.anchura, ANCHURAS),                   // 0..4
    ritmo: nivelDe(t3.ritmo, RITMOS),                         // 0..4
    estilo: ESTILOS_JUEGO.includes(t3.estilo) ? t3.estilo : "equilibrado",
    posesiones: 0, tiempoPos: 0,
    xg: 0, disparos: 0, disparosPuerta: 0, bloqueados: 0, corners: 0, faltas: 0, faltasRec: 0,
    amarillas: 0, rojas: 0, fuerasJuego: 0,
    pasesOk: 0, pasesTotal: 0, centros: 0, regatesOk: 0, regatesTotal: 0,
    entradas: 0, intercepciones: 0, paradas: 0,
  };
  eq._yaLesionados = (club.plantilla || []).filter(id => JG.jugadores[id] && JG.jugadores[id].lesionDias > 0).length;
  for (const pl of eq.jug) { pl.fe = feActual(eq, pl); rollLesion(eq, pl, 0); }
  for (const pl of eq.banquillo) pl.fe = feActual(eq, pl);
  return eq;
}

// ---------- CAMBIOS (v4): 5 cambios en 3 ventanas + descanso ----------
function aplicarCambio(eq, sale, entra, min, sucesos, det) {
  entra._usado = true;
  eq.cambiosHechos++;
  entra.rol = sale.rol; entra.posBase = { x: sale.posBase.x, y: sale.posBase.y };
  entra.x = sale.x; entra.y = sale.y;
  entra.en = Math.max(entra.j.energia, 85);
  entra.minEntra = min; sale.minSale = min; entra.rolIni = sale.rol;
  entra.fe = feActual(eq, entra);
  const ix = eq.jug.indexOf(sale);
  if (ix >= 0) eq.jug[ix] = entra;
  eq.retirados.push(sale);          // sus estadísticas y goles se conservan
  rollLesion(eq, entra, min);
  sucesos.push({ t: "cambio", min, x: sale.x, y: sale.y, jug: sale.id, jug2: entra.id, eq: eq.club.id, det: det || "táctico", rol: sale.rol });
}
// v4.1: un cambio es SIEMPRE entre jugadores del mismo puesto (el que entra
// juega de lo mismo —natural o secundario— que el que sale). Solo en caso de
// lesión/expulsión de portero y si no hay nadie de ese puesto se admite un afín.
function mismoPuesto(j, pos) { return j.pos === pos || (j.posicionesAlt || []).includes(pos); }
function elegirEntrante(eq, sale, permitirAfin) {
  const posNec = ROL_POS[sale.rol];
  const buscar = (estricto) => {
    let mejor = null, ms = -1e9;
    for (const s of eq.banquillo) {
      if (s._usado) continue;
      if ((sale.rol === "por") !== (s.j.pos === "POR")) continue;      // porteros solo por porteros
      if (estricto) { if (!mismoPuesto(s.j, posNec) && !mismoPuesto(s.j, sale.j.pos)) continue; }
      else if (factorPosicion(s.j, posNec) < 0.85) continue;
      const sc = mediaEfectiva(s.j) * factorPosicion(s.j, posNec) + rnd(-1.5, 1.5);
      if (sc > ms) { ms = sc; mejor = s; }
    }
    return mejor;
  };
  return buscar(true) || (permitirAfin ? buscar(false) : null);
}
function cambioPorLesion(eq, pl, min, sucesos) {
  if (eq.cambiosHechos >= eq.maxCambios) return;
  const ent = elegirEntrante(eq, pl, true);
  if (ent) aplicarCambio(eq, pl, ent, min, sucesos, "lesión");
}
function ventanaCambios(eq, min, sucesos, marcador, esCasa) {
  const dif = esCasa ? marcador.gC - marcador.gF : marcador.gF - marcador.gC;
  const ofensivos = ["dc", "seg", "ei", "ed", "mp"], defensivos = ["dfc", "dfcLib", "mcd", "ld", "li"];
  const tarde = min >= 55;
  let hechos = 0;
  while (eq.cambiosHechos < eq.maxCambios && hechos < 3) {
    let peor = null, ps = 0;
    for (const pl of eq.jug) {
      if (pl.rol === "por" || pl._sinRelevo) continue;
      let s = (84 - pl.en) * 0.9;                                    // cansancio
      if (tarde) s += 3.5;                                           // rotación habitual desde la hora de juego
      if (pl.amarillas) s += 7;                                      // amonestado: riesgo de roja
      if (pl.lesionado) s += 40;
      if (dif < 0 && tarde && defensivos.includes(pl.rol)) s += 5;   // perdiendo: más ataque
      if (dif > 0 && min >= 72 && ofensivos.includes(pl.rol)) s += 5; // ganando: cerrar el partido
      s += (74 - mediaEfectiva(pl.j)) * 0.15 + rnd(-3, 3);           // rendimiento flojo
      if (s > ps) { ps = s; peor = pl; }
    }
    if (!peor || ps < 9) break;
    const ent = elegirEntrante(eq, peor, false);
    if (!ent) { peor._sinRelevo = true; continue; }
    aplicarCambio(eq, peor, ent, min, sucesos, peor.lesionado ? "lesión" : (peor.en < 70 ? "cansancio" : "táctico"));
    hechos++;
  }
}
// ¿pueden cubrirse mutuamente? (misma posición natural o secundaria)
function esPosicionCompatible(a, b) {
  const posA = [a.pos].concat(a.posicionesAlt || []);
  return posA.includes(b.pos) || [b.pos].concat(b.posicionesAlt || []).includes(a.pos);
}

// ---------- utilidades ----------
function dist(x1, y1, x2, y2) { return Math.hypot(x2 - x1, y2 - y1); }
function q(attrs, fe, clave) { return attrs[clave] * fe; }

// presión sobre el portador en (x,y) — SUBBUTEO 3.3: los 3 más cercanos
// + INTENSIDAD de la presión táctica (0..4) como multiplicador colectivo
function presionEn(eqDef, x, y) {
  // los 3 defensores más cercanos (sin ordenar el array completo)
  let a1 = null, a2 = null, a3 = null, d1 = 1e9, d2 = 1e9, d3 = 1e9;
  const jg = eqDef.jug;
  for (let i = 0; i < jg.length; i++) {
    const pl = jg[i];
    const d = Math.hypot(pl.x - x, pl.y - y);
    if (d < d1) { a3 = a2; d3 = d2; a2 = a1; d2 = d1; a1 = pl; d1 = d; }
    else if (d < d2) { a3 = a2; d3 = d2; a2 = pl; d2 = d; }
    else if (d < d3) { a3 = pl; d3 = d; }
  }
  let p = 0;
  for (let k = 0; k < 3; k++) {
    const pl = k === 0 ? a1 : k === 1 ? a2 : a3, d = k === 0 ? d1 : k === 1 ? d2 : d3;
    if (!pl) continue;
    const calidad = q(pl.attrs, pl.fe, pl.rol === "por" ? "reflejos" : "entrada") / 97;
    const trab = pl.personalidad === "trabajador" || pl.personalidad === "competitivo" ? 1.15 : 1;
    if (d < 9) p += 0.55 * calidad * trab;
    else if (d < 16) p += 0.30 * calidad * trab;
    else if (d < 26) p += 0.12 * calidad * trab;
  }
  // presión táctica: 0.8 (muy baja) → 1.35 (muy alta)
  const mult = 0.8 + (eqDef.presion || 2) * 0.14;
  return clamp(p * mult, 0, 0.95);
}

function probPase(pasador, receptor, presion, eq) {
  const qp = q(pasador.attrs, pasador.fe, "pase") / 97;
  const d = dist(pasador.x, pasador.y, receptor.x, receptor.y);
  const penalDist = d > 45 ? 0.10 : d > 30 ? 0.05 : 0;
  const est = eq && eq.estilo === "posesion" ? 0.02 : eq && eq.estilo === "directo" ? -0.03 : 0;
  // v4: la calidad del pasador separa mucho más (Barça ~89% vs Getafe ~75% de precisión)
  return clamp(CALIB.paseBase + qp * CALIB.paseK - presion * CALIB.pasePres - penalDist + est, 0.10, 0.985);
}
function probRegate(atacante, defensor) {
  const qa = q(atacante.attrs, atacante.fe, "regate") / 97;
  const qd = q(defensor.attrs, defensor.fe, "entrada") / 97;
  const rit = (atacante.attrs.ritmo - defensor.attrs.ritmo) / 400;
  return clamp(0.44 + (qa - qd) * 0.55 + rit, 0.12, 0.92);
}
// xG condicionado: distancia, ángulo, presión, calidad, tipo
function xgDisparo(x, y, presion, disparador, cabeceo, eqDef) {
  const d = dist(x, y, 50, 100);
  let xg;
  if (d < 6) xg = 0.38;
  else if (d < 11) xg = 0.24;
  else if (d < 16) xg = 0.13;
  else if (d < 22) xg = 0.075;
  else if (d < 30) xg = 0.035;
  else xg = 0.015;
  if (Math.abs(x - 50) > 30 && y < 90) xg *= 0.72;
  xg *= (1 - presion * 0.42);
  const qd = q(disparador.attrs, disparador.fe, cabeceo ? "aerial" : "definicion") / 97;
  xg *= (0.72 + qd * 0.52);
  if (cabeceo) xg *= 0.72;
  // v3.1 AUD-D5: el bloque del defensor degrada la ocasión — bloque bajo
  // o replegado (mentalidad defensiva) deja disparos más lejanos y con
  // más gente delante: xG hasta -18%. Línea alta concede más, no menos.
  if (eqDef) {
    const org = ((2 - (eqDef.mentalidad ?? 2)) * 0.05) + ((2 - (eqDef.lineaDefensiva ?? 2)) * 0.04);
    xg *= clamp(1 - org, 0.80, 1.08);
  }
  return clamp(xg, 0.008, 0.55);
}
function probParada(por, xg) {
  const qp = q(por.attrs, por.fe, "colocacion") * 0.6 + q(por.attrs, por.fe, "reflejos") * 0.4;
  const skill = qp / 97;
  // parada base: incluso un disparo muy claro no es gol seguro
  const pParada = 1 - xg * (CALIB.paradaK + (1 - skill) * 1.2);
  return clamp(pParada + 0.03, 0.13, 0.975);
}

// ---------- SUBBUTEO 3.1: MOVIMIENTO INTELIGENTE ----------
// MARCO: el equipo en posesión ataca hacia y=100. Cada jugador calcula
// su DESTINO según rol, fase (ataque/defensa/transición), balón,
// mentalidad, anchura, línea defensiva y presión. No hay
// teletransporte: todos se mueven con interpolación hacia el destino.
const _mco = {   // memoria de desmarque por jugador (cooldowns)
  ruptura: new Map(), apoyo: new Map(),
};
function lerpV(a, b, t) { return a + (b - a) * t; }
function limitarCampo(x, y) {
  return { x: clamp(x, 3, 97), y: clamp(y, 3, 97) };
}
// avance de línea por rol según mentalidad (-2..2)
function avanceRol(rol, men) {
  const M = (men - 2) * 0.16;   // men 0..4 → -0.32..+0.32
  switch (rol) {
    case "dfc": case "dfcLib": return -0.34 + M;
    case "ld": case "li": return 0.14 + M * 1.3;
    case "carr": return 0.34 + M;
    case "mcd": return -0.06 + M;
    case "mc": return 0.30 + M;
    case "box": return 0.38 + M;
    case "org": return 0.24 + M;
    case "mp": return 0.46 + M;
    case "ei": case "ed": return 0.56 + M;
    case "dc": return 0.66 + M;
    case "seg": return 0.58 + M;
    default: return M;
  }
}
// destino de un ATACANTE (equipo con balón)
function destinoAtacante(pl, eq, balon) {
  const men = eq.mentalidad;                     // 0..4
  const anch = (eq.anchura - 2) * 0.06;          // -0.12..+0.12
  const rol = pl.rol;
  if (rol === "por") {
    // el portero acompaña el bloque: más alto con mentalidad alta
    return limitarCampo(lerpV(50, balon.x, 0.12), 4 + men * 1.2 + (balon.y > 60 ? 3 : 0));
  }
  let x = pl.posBase.x, y = pl.posBase.y;
  const av = avanceRol(rol, men);
  y += av * 22;
  // el bloque se inclina hacia el balón (basculación ofensiva)
  x += (balon.x - 50) * 0.14;
  y += (balon.y - 50) * 0.20;
  // anchura colectiva: extremos y carrileros abren/cierran
  if (rol === "ei" || rol === "ed" || rol === "carr" || rol === "ld" || rol === "li") {
    const lado = pl.posBase.x < 50 ? -1 : 1;
    x += lado * anch * 42;
  }
  // DESMARQUE DE RUPTURA (dc/seg/ei/ed): el atacante rompe hacia el
  // espacio cuando el balón está cerca del área; cooldown corto
  const cerca = dist(pl.x, pl.y, balon.x, balon.y);
  if ((rol === "dc" || rol === "seg") && balon.y > 60 && cerca < 40) {
    const cd = _mco.ruptura.get(pl.id) || 0;
    if (Math.random() < 0.45 && cd <= 0) {
      // ruptura: diagonal hacia el área, al lado con más espacio
      const ladoLibre = Math.abs(balon.x - 50) < 22 ? (pl.posBase.x < 50 ? -1 : 1) : (balon.x < 50 ? 1 : -1);
      x = clamp(50 + ladoLibre * rnd(8, 20), 8, 92);
      y = clamp(y + 9, 12, 95);
      _mco.ruptura.set(pl.id, 3);   // no repetir cada posesión
    }
  }
  // v4.1: LLEGADA AL ÁREA — con el balón en el último tercio, extremos, segundos
  // delanteros y centrocampistas llegadores atacan el área (antes solo el 9).
  if (balon.y > 66) {
    const prof = { ei: 0.9, ed: 0.9, seg: 0.9, mp: 0.8, box: 0.7, mc: 0.45, org: 0.3 }[rol];
    if (prof) {
      const lado = pl.posBase.x < 50 ? -1 : 1;
      const lejano = (balon.x < 50 ? 1 : -1) === lado;      // lado contrario al balón: segundo palo
      const tx = (rol === "ei" || rol === "ed") ? 50 + lado * (lejano ? 12 : 22) : 50 + lado * 8;
      const ty = (rol === "mp" || rol === "mc" || rol === "box" || rol === "org") ? 80 : 88;
      x = lerpV(x, tx, 0.65 * prof);
      y = lerpV(y, ty, 0.7 * prof);
    }
  }
  // DESMARQUE DE APOYO (mc/org/mcd cerca del portador): ofrecer línea
  if ((rol === "mc" || rol === "org" || rol === "mcd") && cerca < 26) {
    const cd = _mco.apoyo.get(pl.id) || 0;
    if (cd <= 0) {
      // acercarse al portador en ángulo (triángulo de pase)
      const ang = (pl.posBase.x < balon.x ? -1 : 1) * 0.5;
      x = lerpV(x, balon.x + ang * 14, 0.35);
      y = lerpV(y, clamp(balon.y - 7, 10, 92), 0.30);
      _mco.apoyo.set(pl.id, 2);
    }
  }
  return limitarCampo(x, y);
}
// destino de un DEFENSOR (equipo sin balón)
function destinoDefensor(pl, eq, balon) {
  const rol = pl.rol;
  if (rol === "por") {
    return limitarCampo(lerpV(50, balon.x, 0.30), clamp(97 - (100 - balon.y) * 0.05 - eq.lineaDefensiva * 0.4, 90, 98));
  }
  // forma defensiva: espejo de la base, comprimida entre balón y portería
  const defY = 100 - pl.posBase.y, defX = 100 - pl.posBase.x;
  // LÍNEA DEFENSIVA (0..4): bloque alto adelanta la línea
  const linea = (eq.lineaDefensiva - 2) * 5.5;
  // compactidad: el bloque se estrecha hacia el balón (basculación)
  const bascula = 0.24 + (eq.presion >= 3 ? 0.06 : 0);
  let x = defX * (1 - bascula * 0.9) + balon.x * (bascula * 0.9);
  let y = defY * 0.60 + balon.y * 0.40 - 4 - linea;
  // PRESIÓN: el/los más cercanos al balón saltan a presionar
  const d = dist(pl.x, pl.y, balon.x, balon.y);
  const rangoPresion = 12 + eq.presion * 5;      // baja 12, muy alta 32
  if (d < rangoPresion && rol !== "por") {
    const intensidad = 0.35 + eq.presion * 0.10;
    x = lerpV(x, balon.x, intensidad);
    y = lerpV(y, balon.y, intensidad);
  } else if (d < rangoPresion + 14) {
    // COBERTURA: el segundo más cercano cubre el espacio por dentro
    x = lerpV(x, lerpV(x, balon.x, 0.5), 0.25);
    y = lerpV(y, clamp(balon.y - 6, 8, 94), 0.22);
  }
  return limitarCampo(x, y);
}
function moverJugadores(eqAtk, eqDef, balon, dt) {
  for (const pl of eqAtk.jug) {   // v4: los enfriamientos de desmarque ahora SÍ bajan
    const r1 = _mco.ruptura.get(pl.id); if (r1 > 0) _mco.ruptura.set(pl.id, r1 - 1);
    const r2 = _mco.apoyo.get(pl.id); if (r2 > 0) _mco.apoyo.set(pl.id, r2 - 1);
  }
  for (const pl of eqAtk.jug) {
    const d = destinoAtacante(pl, eqAtk, balon);
    pl.x += (d.x - pl.x) * 0.34 * dt;
    pl.y += (d.y - pl.y) * 0.34 * dt;
  }
  for (const pl of eqDef.jug) {
    const d = destinoDefensor(pl, eqDef, balon);
    pl.x += (d.x - pl.x) * 0.30 * dt;
    pl.y += (d.y - pl.y) * 0.30 * dt;
  }
}
// voltear el marco al cambiar la posesión (físicamente nadie se mueve)
function voltearMarco(eqC, eqF, balon) {
  for (const eq of [eqC, eqF]) {
    for (const pl of eq.jug) { pl.x = 100 - pl.x; pl.y = 100 - pl.y; }
  }
  balon.x = 100 - balon.x; balon.y = 100 - balon.y;
}
// ---------- helpers de cercanía ----------
function jugadorMasCercanoExcepto(eq, x, y, excl) {
  let mejor = null, md = 1e9;
  for (const pl of eq.jug) {
    if (pl.rol === excl) continue;
    const d = dist(pl.x, pl.y, x, y);
    if (d < md) { md = d; mejor = pl; }
  }
  return mejor;
}
// receptor preferente — SUBBUTEO 3.2: puntúa LÍNEA DE PASE (¿está
// interceptada?), avance, presión sobre el receptor, distancia y
// desmarque. Pases hacia atrás permitidos para conservar.
function lineaPaseBloqueada(de, a, eqDef) {
  // muestrear el segmento: ¿hay un defensa a <7 del corredor del pase?
  const n = 5;
  for (let s = 1; s < n; s++) {
    const px = lerpV(de.x, a.x, s / n), py = lerpV(de.y, a.y, s / n);
    for (const d of eqDef.jug) {
      if (d.rol === "por") continue;
      if (dist(d.x, d.y, px, py) < 7) return true;
    }
  }
  return false;
}
function elegirReceptor(eqAtk, portador, eqDef) {
  const cands = eqAtk.jug.filter(pl => pl !== portador && pl.rol !== "por");
  if (!cands.length) return null;
  let mejor = null, ms = -1e9;
  const men = eqAtk.mentalidad;
  for (const pl of cands) {
    const d = dist(portador.x, portador.y, pl.x, pl.y);
    if (d > 46) continue;
    const vert = (eqAtk.estilo === "directo" ? 1.5 : eqAtk.estilo === "contraataque" ? 1.2 : eqAtk.estilo === "posesion" ? 0.75 : 1) * (eqAtk._contraataque ? 1.4 : 1);
    let s = (pl.y - portador.y) * CALIB.avance * vert;               // avanzar manda (según estilo)
    s += (ROL_BIAS_PASE[pl.rol] || 0) - (pl.recibidos || 0) * 0.2 - (pl === eqAtk._anterior ? 14 : 0);   // v4: el delantero no recibe 150 pases
    if (men <= 1) s -= (pl.y > 78 ? 8 : 0);                  // defensiva: menos pases al área
    if (men >= 3) s += (pl.y > 70 ? 5 : 0);                  // ofensiva: atacar el área
    if (d > 34) s -= 10;                                     // pase largo arriesgado
    s -= presionEn(eqAtk._rival, pl.x, pl.y) * 9;            // receptor presionado
    if (lineaPaseBloqueada(portador, pl, eqAtk._rival)) s -= 26;   // LÍNEA CORTADA
    s += q(pl.attrs, pl.fe, "vision") * 0.10;
    // personalidad del PASADOR: creativo ve el pase arriesgado
    if (portador.personalidad === "ambicioso" && (pl.y - portador.y) > 18) s += 4;
    s += rnd(-5, 5);
    if (s > ms) { ms = s; mejor = pl; }
  }
  return mejor;
}

// ---------- acciones ----------
// ============================================================
// MOTOR v4 — realismo: una jugada es una cadena de acciones de ~3-5 s
// (pases, regates, centros, disparos), la posesión termina por pérdida,
// falta, fuera de juego, disparo... Hay faltas, tarjetas, penaltis,
// córners con remate, fueras de juego, golpes francos, 5 cambios,
// lesiones y expulsiones DENTRO del partido.
// ============================================================
const _ultimoPasador = new Map();
const CAB_ATAQUE = ["dc", "seg", "ei", "ed", "mp"];
const ROL_BIAS_PASE = { dc: -8, seg: -6, ei: -4, ed: -4, mp: -2, mcd: 1, mc: 2, dfc: 2, ld: 3, li: 3, carr: 3, dfcLib: 3, por: -30 };

// tiempo (s) que consume cada acción y tiempo muerto tras cada final de jugada
function segAccion(eq, base) {
  return base * (1 - (eq.ritmo - 2) * 0.07) * rnd(0.8, 1.25) * (eq._contraataque ? 0.8 : 1);
}
function muertoTras(motivo) {
  switch (motivo) {
    case "gol": return rnd(45, 70);
    case "penalti": return rnd(40, 60);
    case "falta": return rnd(16, 30);
    case "corner": return rnd(18, 28);
    case "disparo_fuera": return rnd(14, 22);
    case "parada": return rnd(8, 16);
    case "fuera_juego": return rnd(10, 18);
    case "perdida": return rnd(7, 13);
    case "despeje": return rnd(5, 11);
    case "bloqueado": return rnd(3, 8);
    default: return rnd(0, 3);
  }
}
function elegirPonderado(lista, fnPeso) {
  let tot = 0; const pesos = lista.map(x => { const p = Math.max(0.0001, fnPeso(x)); tot += p; return p; });
  let r = Math.random() * tot;
  for (let i = 0; i < lista.length; i++) { r -= pesos[i]; if (r <= 0) return lista[i]; }
  return lista[lista.length - 1];
}
function mejorLanzador(eq) {
  const c = eq.jug.filter(pl => pl.rol !== "por");
  if (!c.length) return null;
  return c.slice().sort((a, b) =>
    (q(b.attrs, b.fe, "centro") * 0.5 + q(b.attrs, b.fe, "definicion") * 0.3 + q(b.attrs, b.fe, "vision") * 0.2) -
    (q(a.attrs, a.fe, "centro") * 0.5 + q(a.attrs, a.fe, "definicion") * 0.3 + q(a.attrs, a.fe, "vision") * 0.2))[0];
}
function lanzadorPenalti(eq) {
  const c = eq.jug.filter(pl => pl.rol !== "por");
  if (!c.length) return null;
  const top = c.slice().sort((a, b) => q(b.attrs, b.fe, "definicion") - q(a.attrs, a.fe, "definicion")).slice(0, 3);
  return elegirPonderado(top, pl => Math.pow(q(pl.attrs, pl.fe, "definicion") / 60, 4));
}
// v4.1: quién remata. Antes disparaba siempre el portador (casi siempre el 9);
// ahora tira el jugador mejor situado, ponderado por rol y definición, y el
// portador cuenta como asistente.
const PESO_TIRO_ROL = { dc: 1.45, seg: 1.1, ei: 1.0, ed: 1.0, mp: 1.0, mc: 0.7, box: 0.75, org: 0.55, mcd: 0.25, carr: 0.35, ld: 0.14, li: 0.14, dfc: 0.06, dfcLib: 0.06 };
function elegirTirador(eq, portador) {
  const c = eq.jug.filter(pl => pl.rol !== "por" && pl.rol !== "lib");
  if (c.length < 2) return portador;
  const t = elegirPonderado(c, pl =>
    (PESO_TIRO_ROL[pl.rol] || 0.3) * Math.pow(q(pl.attrs, pl.fe, "definicion") / 60, 1.5) *
    (pl === portador ? CALIB.tiroPortador : 1));
  if (t !== portador) {          // el compañero aparece en la zona del remate (llegada / segunda línea)
    t.x = clamp(portador.x + rnd(-6, 6), 8, 92);
    t.y = clamp(portador.y + rnd(-3, 3), 55, 96);
  }
  return t;
}
function elegirRematador(eq, excl) {
  const c = eq.jug.filter(pl => pl.rol !== "por" && pl !== excl);
  if (!c.length) return null;
  return elegirPonderado(c, pl => Math.pow(q(pl.attrs, pl.fe, "aerial") / 55, 3) * (["dfc", "dfcLib"].includes(pl.rol) ? 1.15 : CAB_ATAQUE.includes(pl.rol) ? 1.25 : 0.8));
}
function elegirCulpable(eqDef, portador) {
  const c = eqDef.jug.filter(pl => pl.rol !== "por")
    .map(pl => ({ pl, d: dist(pl.x, pl.y, portador.x, portador.y) })).sort((a, b) => a.d - b.d).slice(0, 3);
  if (!c.length) return null;
  return elegirPonderado(c, o => (1 / (3 + o.d)) *
    (["dfc", "dfcLib", "mcd", "ld", "li"].includes(o.pl.rol) ? 1.3 : 1) *
    (o.pl.personalidad === "competitivo" ? 1.25 : 1) *
    (1.3 - q(o.pl.attrs, o.pl.fe, "entrada") / 150)).pl;
}

// ---------- tarjetas y expulsiones (v4: DENTRO del partido) ----------
function expulsar(eq, pl, min, sucesos, doble) {
  pl.roja = true; pl.rojaDoble = !!doble; pl.minSale = min;
  const ix = eq.jug.indexOf(pl);
  if (ix >= 0) eq.jug.splice(ix, 1);
  eq.retirados.push(pl); eq.rojas++;
  sucesos.push({ t: "roja", min, x: pl.x, y: pl.y, jug: pl.id, eq: eq.club.id, doble: !!doble });
  if (pl.rol === "por" && eq.jug.length) {
    // portero expulsado: entra el suplente (sacando a un jugador de campo) o improvisa un central
    const ent = eq.banquillo.find(s => !s._usado && s.j.pos === "POR");
    const sac = eq.jug.slice().sort((a, b) => mediaEfectiva(a.j) - mediaEfectiva(b.j))[0];
    if (ent && eq.cambiosHechos < eq.maxCambios && sac) {
      aplicarCambio(eq, sac, ent, min, sucesos, "portero expulsado");
      ent.rol = "por"; ent.posBase = { x: 50, y: 5 }; ent.x = 50; ent.y = 5;
    } else {
      const raro = eq.jug.filter(p => ["dfc", "dfcLib"].includes(p.rol))[0] || sac;
      raro.rol = "por"; raro.posBase = { x: 50, y: 5 };
      raro.attrs = Object.assign({}, raro.attrs, { reflejos: 38, colocacion: 38 });
    }
  }
}
function tarjetaPorFalta(eqDef, culpable, portador, min, sucesos) {
  const arb = ARBITRO.actual || { amarilla: 1 };
  let pAm = CALIB.pAmarilla * arb.amarilla;
  if (portador.y > 70) pAm *= 1.45;                 // falta táctica / ocasión
  if (eqDef.local) pAm *= 0.92;
  if (culpable.personalidad === "competitivo") pAm *= 1.15;
  if (culpable.amarillas) pAm *= 0.40;     // con amarilla, el jugador se frena y el árbitro es más permisivo
  const pRoja = (portador.y > 80 ? 0.005 : 0.0004) * arb.amarilla;
  if (Math.random() < pRoja) { expulsar(eqDef, culpable, min, sucesos, false); return; }
  if (Math.random() < pAm) {
    culpable.amarillas++; eqDef.amarillas++;
    sucesos.push({ t: "amarilla", min, x: portador.x, y: portador.y, jug: culpable.id, eq: eqDef.club.id });
    if (culpable.amarillas >= 2) expulsar(eqDef, culpable, min, sucesos, true);
  }
}

// ---------- falta, golpe franco y penalti ----------
function resolverFalta(eqAtk, eqDef, portador, culpable, min, sucesos, marcador, esCasa, balon) {
  const arb = ARBITRO.actual || { penal: 1 };
  if (!culpable) return { cambio: true, motivo: "robo", seg: 3, muerto: 0 };
  culpable.faltas++; eqDef.faltas++; portador.faltasRec++; eqAtk.faltasRec++;
  const enArea = portador.y > 85 && Math.abs(portador.x - 50) < 22;
  sucesos.push({ t: "falta", min, x: portador.x, y: portador.y, jug: culpable.id, jug2: portador.id, eq: eqDef.club.id });
  tarjetaPorFalta(eqDef, culpable, portador, min, sucesos);
  if (enArea && Math.random() < 0.80 * arb.penal) {
    const lanz = lanzadorPenalti(eqAtk) || portador;
    sucesos.push({ t: "penalti", min, x: 50, y: 92, jug: lanz.id, jug2: culpable.id, jug3: portador.id, eq: eqAtk.club.id });
    ejecutarPenalti(eqAtk, eqDef, lanz, min, sucesos, marcador, esCasa);
    return { cambio: true, motivo: "penalti", seg: 5, muerto: muertoTras("penalti") };
  }
  // golpe franco: conserva el balón el equipo que sufre la falta
  balon.x = portador.x; balon.y = portador.y;
  const d = dist(portador.x, portador.y, 50, 100);
  if (d < 34 && Math.abs(portador.x - 50) < 30) {
    const lanz = mejorLanzador(eqAtk);
    if (lanz) {
      if (d > 15 && d < 30 && Math.random() < 0.48) {
        const qd = q(lanz.attrs, lanz.fe, "definicion") / 97;
        const xgF = clamp((0.135 - d * 0.0028) * (0.62 + qd * 0.75), 0.025, 0.15);
        lanz.x = portador.x; lanz.y = portador.y;
        const r = disparar(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, { xgFijo: xgF, cabeceo: false, tipo: "falta" });
        return { cambio: r.cambio, motivo: r.motivo, seg: 5, muerto: muertoTras("falta") };
      }
      if (Math.random() < 0.55) {
        const r = balonParado(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, "falta", 0);
        return { cambio: r.cambio, motivo: r.motivo, seg: 6, muerto: muertoTras("falta") };
      }
    }
  }
  return { cambio: false, motivo: "falta_a_favor", seg: 3, muerto: muertoTras("falta") };
}

// ---------- balón parado: córner / falta lateral al área ----------
function ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, prof) {
  eqAtk.corners++;
  const lanz = mejorLanzador(eqAtk);
  sucesos.push({ t: "corner", min, x: Math.random() < 0.5 ? 3 : 97, y: 97, jug: lanz ? lanz.id : null, eq: eqAtk.club.id });
  if (!lanz) return { cambio: true, motivo: "corner" };
  return balonParado(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, "corner", prof || 0);
}
function balonParado(eqAtk, eqDef, lanz, balon, min, sucesos, marcador, esCasa, tipo, prof) {
  const qc = q(lanz.attrs, lanz.fe, "centro") / 97;
  const pRemate = clamp(CALIB.pRemateCorner + (qc - 0.7) * 0.5, 0.08, 0.34);
  if (Math.random() < pRemate) {
    const rem = elegirRematador(eqAtk, lanz);
    if (rem) {
      rem.x = lerpV(rem.x, clamp(50 + rnd(-8, 8), 38, 62), 0.6);
      rem.y = lerpV(rem.y, rnd(89, 96), 0.7);
      _ultimoPasador.set(rem.id, lanz);
      return disparar(eqAtk, eqDef, rem, balon, min, sucesos, marcador, esCasa, { cabeceo: Math.random() < 0.8, prof: (prof || 0) + 1 });
    }
  }
  const desp = elegirPonderado(eqDef.jug.filter(pl => pl.rol !== "por"), pl => Math.pow(q(pl.attrs, pl.fe, "aerial") / 55, 2));
  if (desp) {
    desp.despejes++; desp.notaBase += 0.03;
    sucesos.push({ t: "despeje", min, x: 50, y: 90, jug: desp.id, eq: eqDef.club.id });
    balon.x = desp.x; balon.y = Math.max(8, desp.y - 20);
    if (Math.random() < 0.22) eqDef._contraataque = true;
  }
  if ((prof || 0) < 2 && Math.random() < 0.10) return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, (prof || 0) + 1);
  return { cambio: true, motivo: "despeje" };
}

// ---------- regate ----------
function regatear(eqAtk, eqDef, portador, defensor, min, sucesos) {
  portador.regatesTotal++; eqAtk.regatesTotal++;
  const p = probRegate(portador, defensor);
  if (Math.random() < p) {
    portador.regatesOk++; eqAtk.regatesOk++;
    portador.notaBase += 0.05;
    return "ok";
  }
  defensor.entradas++; eqDef.entradas++;
  defensor.notaBase += 0.04;
  portador.balonesPerdidos++;
  if (Math.random() < 0.20 * (ARBITRO.actual ? ARBITRO.actual.falta : 1) * (eqDef.local ? 0.92 : 1.04)) return "falta";
  sucesos.push({ t: "robo", min, x: portador.x, y: portador.y, jug: defensor.id, jug2: portador.id, eq: eqDef.club.id });
  return "robo";
}

// ---------- disparo ----------
// v4: devuelve SIEMPRE un resultado (antes podía devolver undefined si no
// había portero y rompía el bucle); admite xG fijo (golpe franco), cabeceo
// forzado y disparos bloqueados con córner posterior.
function disparar(eqAtk, eqDef, disparador, balon, min, sucesos, marcador, esCasa, opts) {
  opts = opts || {};
  const presion = presionEn(eqDef, disparador.x, disparador.y);
  const cabeceo = opts.cabeceo != null ? opts.cabeceo : Math.random() < 0.14;
  const xgBruto = opts.xgFijo != null ? opts.xgFijo : xgDisparo(disparador.x, disparador.y, presion, disparador, cabeceo, eqDef);
  disparador.disparos++; eqAtk.disparos++;
  const por = eqDef.jug.find(pl => pl.rol === "por");
  const pParada = por ? probParada(por, xgBruto) : 0;
  const pAPuerta = clamp((CALIB.aPuertaBase + xgBruto * CALIB.aPuertaXg) * CALIB.convXg, 0.22, 0.80);
  const xg = clamp(pAPuerta * (1 - pParada), 0.004, 0.70);
  disparador.xg += xg; eqAtk.xg += xg;
  const tipoTxt = opts.tipo || (cabeceo ? "cabeceo" : "disparo");
  if (Math.random() >= pAPuerta) {
    if (!cabeceo && Math.random() < CALIB.pBloqueo) {
      const blk = jugadorMasCercanoExcepto(eqDef, disparador.x, disparador.y, "por");
      if (blk) { blk.bloqueos++; blk.notaBase += 0.04; }
      eqDef.bloqueados++;
      sucesos.push({ t: "disparo_bloqueado", min, x: disparador.x, y: disparador.y, jug: disparador.id, jug2: blk ? blk.id : null, eq: eqAtk.club.id, xg: +xg.toFixed(3) });
      if ((opts.prof || 0) < 2 && Math.random() < CALIB.pCornerBloqueo) return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, (opts.prof || 0) + 1);
      return { cambio: true, motivo: "bloqueado" };
    }
    sucesos.push({ t: "disparo_fuera", min, x: disparador.x, y: disparador.y, jug: disparador.id, eq: eqAtk.club.id, xg: +xg.toFixed(3), tipo: tipoTxt });
    return { cambio: true, motivo: "disparo_fuera" };
  }
  disparador.disparosPuerta++; eqAtk.disparosPuerta++;
  if (por && Math.random() < pParada) {
    por.paradas++; eqDef.paradas++;
    por.notaBase += 0.10 + xg * 0.4;
    sucesos.push({ t: "parada", min, x: disparador.x, y: disparador.y, jug: por.id, jug2: disparador.id, eq: eqDef.club.id, xg: +xg.toFixed(3) });
    if ((opts.prof || 0) < 2 && Math.random() < CALIB.pCornerParada) return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, (opts.prof || 0) + 1);
    return { cambio: true, motivo: "parada" };
  }
  // GOL — el VAR puede anularlo por fuera de juego (~7%)
  if (Math.random() < 0.07) {
    sucesos.push({ t: "gol_anulado", min, x: disparador.x, y: disparador.y, jug: disparador.id, eq: eqAtk.club.id, det: "fuera de juego (VAR)" });
    return { cambio: true, motivo: "gol_anulado" };
  }
  disparador.goles++;
  disparador.notaBase += 1.1;
  if (esCasa) marcador.gC++; else marcador.gF++;
  const asistente = _ultimoPasador.get(disparador.id);
  if (asistente && asistente !== disparador) { asistente.asist++; asistente.notaBase += 0.55; }
  if (por) por.notaBase -= 0.15;
  sucesos.push({ t: "gol", min, x: disparador.x, y: disparador.y, jug: disparador.id, asist: asistente && asistente !== disparador ? asistente.id : null, eq: eqAtk.club.id, xg: +xg.toFixed(3), tipo: tipoTxt });
  return { cambio: true, motivo: "gol" };
}
function rematadorAereo(eqAtk) { return elegirRematador(eqAtk, null); }

// ---------- centro ----------
function centrar(eqAtk, eqDef, centrador, balon, min, sucesos, marcador, esCasa) {
  centrador.centros++; eqAtk.centros++;
  const qc = q(centrador.attrs, centrador.fe, "centro") / 97;
  const rematador = elegirPonderado(eqAtk.jug.filter(pl => pl.rol !== "por" && pl !== centrador),
    pl => Math.pow(Math.max(1, pl.y) / 60, 1) * Math.pow(q(pl.attrs, pl.fe, "aerial") / 55, 1.5) * Math.pow(PESO_TIRO_ROL[pl.rol] || 0.3, 0.8));
  if (!rematador) return { cambio: false, motivo: "sin_rematador" };
  const pLlega = clamp(0.58 + qc * 0.3 - presionEn(eqDef, rematador.x, rematador.y) * 0.2, 0.22, 0.86);
  if (Math.random() < pLlega) {
    const objX = clamp(rematador.x + rnd(-3, 3), 35, 65), objY = clamp(rematador.y + 6, 88, 97);
    rematador.x = lerpV(rematador.x, objX, 0.55);
    rematador.y = lerpV(rematador.y, objY, Math.min(0.6, 14 / Math.max(6, objY - rematador.y)));
    _ultimoPasador.set(rematador.id, centrador);
    return disparar(eqAtk, eqDef, rematador, balon, min, sucesos, marcador, esCasa, {});
  } else if (Math.random() < 0.34) {
    return ejecutarCorner(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa, 0);
  }
  const despejador = jugadorMasCercanoExcepto(eqDef, rematador.x, rematador.y, "por");
  if (despejador) {
    despejador.despejes++; despejador.notaBase += 0.03;
    sucesos.push({ t: "despeje", min, x: rematador.x, y: rematador.y, jug: despejador.id, eq: eqDef.club.id });
    balon.x = despejador.x; balon.y = Math.max(8, despejador.y - 22);
  }
  return { cambio: true, motivo: "despeje" };
}

// ---------- UNA JUGADA (cadena de acciones hasta que acaba la posesión) ----------
// Devuelve { cambio, motivo, seg (tiempo con balón), muerto (balón parado) }
function simularPosesion(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa) {
  _ultimoPasador.clear();
  eqAtk._anterior = null;
  const arb = ARBITRO.actual || { falta: 1, penal: 1, amarilla: 1 };
  let portador = jugadorMasCercanoExcepto(eqAtk, balon.x, balon.y, "por");
  if (!portador) return { cambio: false, motivo: "sin_portador", seg: 5, muerto: 0 };
  balon.x = portador.x; balon.y = portador.y;
  let seg = 0;
  const vertical = eqAtk.estilo === "contraataque" || eqAtk.estilo === "directo";
  const MAXACC = 22;
  const fin = (r, motivo) => { r.seg = seg; r.muerto = r.muerto != null ? r.muerto : muertoTras(motivo || r.motivo); return r; };
  for (let a = 0; a < MAXACC; a++) {
    if (a > 0 && a % 3 === 0) moverJugadores(eqAtk, eqDef, balon, 0.6);
    const presion = presionEn(eqDef, portador.x, portador.y);
    const dPorteria = dist(portador.x, portador.y, 50, 100);

    // ---- falta del rival sobre el portador (genérica) ----
    const pFalta = CALIB.pFalta * arb.falta * (eqDef.local ? 0.92 : 1.04) * (0.85 + eqDef.presion * 0.08) * (1 + presion * 0.9)
                   * (portador.y > 86 && Math.abs(portador.x - 50) < 22 ? CALIB.fAreaFalta : 1);
    if (Math.random() < pFalta) {
      const cul = elegirCulpable(eqDef, portador);
      seg += 2;
      const r = resolverFalta(eqAtk, eqDef, portador, cul, min, sucesos, marcador, esCasa, balon);
      seg += r.seg || 0;
      return { cambio: r.cambio, motivo: r.motivo, seg, muerto: r.muerto };
    }
    // falta del atacante (carga, mano...)
    if (Math.random() < CALIB.pFaltaAtk * arb.falta) {
      const cul = portador;
      cul.faltas++; eqAtk.faltas++;
      sucesos.push({ t: "falta", min, x: portador.x, y: portador.y, jug: cul.id, eq: eqAtk.club.id });
      tarjetaPorFalta(eqAtk, cul, jugadorMasCercanoExcepto(eqDef, portador.x, portador.y, "por") || portador, min, sucesos);
      cul.balonesPerdidos++;
      return fin({ cambio: true, motivo: "falta" }, "falta");
    }

    // ---- decisión DISPARO por distancia ----
    if (portador.rol !== "por" && dPorteria < 27) {
      let pDisp = dPorteria < 12 ? CALIB.pDisparoCerca : dPorteria < 18 ? CALIB.pDisparoMedia : CALIB.pDisparoLejos;
      if (portador.personalidad === "ambicioso" || portador.personalidad === "competitivo") pDisp *= 1.25;
      if (portador.personalidad === "profesional" && dPorteria > 16) pDisp *= 0.8;
      if (eqAtk.mentalidad >= 3) pDisp *= 1.15;
      if (Math.random() < pDisp * (1 + presion * 0.3)) {
        seg += segAccion(eqAtk, 4);
        const tirador = elegirTirador(eqAtk, portador);
        if (tirador !== portador) _ultimoPasador.set(tirador.id, portador);
        const r = disparar(eqAtk, eqDef, tirador, balon, min, sucesos, marcador, esCasa, {});
        return fin(r);
      }
    }
    // ---- CENTRO desde banda ----
    const enBanda = ["ei", "ed"].includes(portador.rol) || Math.abs(portador.x - 50) > 32;
    if (enBanda && portador.y > 60 && Math.random() < (eqAtk.estilo === "directo" ? CALIB.pCentro * 1.3 : CALIB.pCentro)) {
      seg += segAccion(eqAtk, 5);
      const r = centrar(eqAtk, eqDef, portador, balon, min, sucesos, marcador, esCasa);
      return fin(r);
    }
    // ---- REGATE si el defensa está encima ----
    const defensorCercano = jugadorMasCercanoExcepto(eqDef, portador.x, portador.y, "por");
    const dDef = defensorCercano ? dist(portador.x, portador.y, defensorCercano.x, defensorCercano.y) : 99;
    if (dDef < 10) {
      let pReg = CALIB.pRegate;
      if (portador.personalidad === "ambicioso") pReg *= 1.3;
      if (portador.rol === "mcd" || portador.rol === "org") pReg *= 0.65;
      if (Math.random() < pReg) {
        seg += segAccion(eqAtk, 4.5);
        const res = regatear(eqAtk, eqDef, portador, defensorCercano, min, sucesos);
        if (res === "falta") {
          const r = resolverFalta(eqAtk, eqDef, portador, defensorCercano, min, sucesos, marcador, esCasa, balon);
          seg += r.seg || 0;
          return { cambio: r.cambio, motivo: r.motivo, seg, muerto: r.muerto };
        }
        if (res === "robo") return fin({ cambio: true, motivo: "robo" }, "robo");
        portador.y += rnd(1, 4); portador.x += rnd(-2, 2);
        continue;
      }
    }
    // ---- PASE ----
    const receptor = elegirReceptor(eqAtk, portador, eqDef);
    if (!receptor) return fin({ cambio: false, motivo: "sin_receptor" }, "robo");
    portador.pasesTotal++; eqAtk.pasesTotal++;
    seg += segAccion(eqAtk, 3.9);
    // fuera de juego (pase al hueco)
    if (receptor.y > 80 && CAB_ATAQUE.includes(receptor.rol) && receptor.y - portador.y > 10) {
      const pOff = CALIB.pFueraJuego * (1 + (eqDef.lineaDefensiva - 2) * 0.18);
      if (Math.random() < pOff) {
        receptor.fuerasJuego++; eqAtk.fuerasJuego++;
        portador.balonesPerdidos++;
        sucesos.push({ t: "fuera_juego", min, x: receptor.x, y: receptor.y, jug: receptor.id, jug2: portador.id, eq: eqAtk.club.id });
        return fin({ cambio: true, motivo: "fuera_juego" }, "fuera_juego");
      }
    }
    if (Math.random() < probPase(portador, receptor, presion, eqAtk)) {
      portador.pasesOk++; eqAtk.pasesOk++;
      receptor.recibidos = (receptor.recibidos || 0) + 1;
      eqAtk._anterior = portador;
      _ultimoPasador.set(receptor.id, portador);
      balon.x = receptor.x; balon.y = receptor.y;
      receptor.y += rnd(0, 1.2);
      portador = receptor;
      if (a === 3) eqAtk._contraataque = false;
    } else {
      portador.balonesPerdidos++;
      const r = Math.random();
      if (r < CALIB.pPerdidaFuera) {            // balón largo / fuera de banda: sin protagonista rival
        sucesos.push({ t: "perdida", min, x: receptor.x, y: receptor.y, jug: portador.id, eq: eqAtk.club.id });
        return fin({ cambio: true, motivo: "perdida" }, "perdida");
      }
      const rival = jugadorMasCercanoExcepto(eqDef, receptor.x, receptor.y, "por");
      if (rival) {
        if (r < CALIB.pPerdidaFuera + CALIB.pPerdidaInterc) {
          rival.intercepciones++; eqDef.intercepciones++; rival.notaBase += 0.03;
          sucesos.push({ t: "intercepcion", min, x: receptor.x, y: receptor.y, jug: rival.id, jug2: portador.id, eq: eqDef.club.id });
        } else if (r < CALIB.pPerdidaFuera + CALIB.pPerdidaInterc + CALIB.pPerdidaEntrada) {
          rival.entradas++; eqDef.entradas++; rival.notaBase += 0.02;
        }
        balon.x = rival.x; balon.y = rival.y;
        if (rival.y < 45) eqDef._contraataque = true;     // recupera en campo propio → transición rápida
      }
      return fin({ cambio: true, motivo: "intercepcion" }, "intercepcion");
    }
  }
  // fin de acciones sin conclusión: conserva el balón (otra fase de construcción)
  return fin({ cambio: false, motivo: "construyendo" }, "construyendo");
}

// ---------- BUCLE PRINCIPAL ----------
function desgaste(eq, seg) {
  const m = seg / 60;
  const base = 0.27 + (eq.presion >= 3 ? 0.06 : eq.presion <= 1 ? -0.04 : 0) +
    (eq.mentalidad >= 3 ? 0.03 : 0) + (eq.ritmo >= 3 ? 0.03 : 0);
  const fRol = pl => pl.rol === "por" ? 0.40
    : ["ei", "ed", "carr"].includes(pl.rol) ? 1.28
    : ["ld", "li"].includes(pl.rol) ? 1.12
    : ["dfc", "dfcLib"].includes(pl.rol) ? 0.88
    : ["box", "mc", "org"].includes(pl.rol) ? 1.08 : 1.0;
  for (const pl of eq.jug) pl.en = clamp(pl.en - base * fRol(pl) * m, 20, 100);
}
function gestionLesiones(eq, minRaw, min, sucesos) {
  for (const pl of eq.jug.slice()) {
    if (pl.lesionEn != null && minRaw >= pl.lesionEn && !pl.lesionado) {
      pl.lesionEn = null;
      const tipo = sortearLesion(pl.j, eq.club);
      pl.lesionado = true; eq._yaLesionados++;
      pl.fe = feActual(eq, pl);
      sucesos.push({ t: "lesion", min, x: pl.x, y: pl.y, jug: pl.id, eq: eq.club.id, detalle: tipo, dias: pl.j.lesionDias });
      cambioPorLesion(eq, pl, min, sucesos);
    }
  }
}

function simularPartidoAcciones(casa, fuera, alinC, alinF) {
  _cacheFactor.clear();
  _ultimoPasador.clear();
  _mco.ruptura.clear(); _mco.apoyo.clear();
  const eqC = equipoMotor(casa, alinC, true);
  const eqF = equipoMotor(fuera, alinF, false);
  eqC._rival = eqF; eqF._rival = eqC;
  const marcador = { gC: 0, gF: 0 };
  const sucesos = [];
  const balon = { x: 50, y: 50 };
  const arbitro = sortearArbitro();
  ARBITRO.actual = arbitro;
  const snapshots = [];
  // v4.1: el replay solo existe para los partidos del usuario; la auditoría de
  // equilibrio (A6/A9/C1-C4) mide geometría sobre snapshots de partidos IA y
  // activa _SNAPSHOTS_SIEMPRE (contrato v2.1: snapshots bajo demanda).
  const SNAP_ON = !globalThis._SIN_SNAPSHOTS && (globalThis._SNAPSHOTS_SIEMPRE || !!(casa.esUsuario || fuera.esUsuario));
  const snap = (min, esCasa) => {
    if (!SNAP_ON) return;
    const vol = (x, y) => esCasa ? { x, y } : { x: 100 - x, y: 100 - y };
    const s = { min, esCasa, balon: vol(balon.x, balon.y), casa: [], fuera: [] };
    for (const pl of eqC.jug) {
      const p = vol(pl.x, pl.y);
      s.casa.push({ id: pl.id, x: p.x, y: p.y });
    }
    for (const pl of eqF.jug) {
      const p = vol(pl.x, pl.y);
      s.fuera.push({ id: pl.id, x: p.x, y: p.y });
    }
    snapshots.push(s);
  };
  // saque inicial: sorteo real
  let poseedor = Math.random() < 0.5 ? eqC : eqF;
  let segundos = 0;
  eqC.tiempoPos = 0; eqF.tiempoPos = 0;
  const DURACION = 90 * 60 + rndInt(150, 330);   // + descuento
  let ultimoMin = -1, ultimoFe = 0, guard = 0;
  while (segundos < DURACION && guard++ < 4000) {
    const minRaw = 1 + Math.floor(segundos / 60);
    const min = Math.min(90, minRaw);
    const esCasa = poseedor === eqC;
    const eqAtk = esCasa ? eqC : eqF;
    const eqDef = esCasa ? eqF : eqC;
    const n0 = sucesos.length;
    // lesiones y cambios (descanso + 3 ventanas, o por lesión)
    for (const [eq, ec] of [[eqC, true], [eqF, false]]) {
      gestionLesiones(eq, minRaw, min, sucesos);
      while (eq._ventIx < eq._vent.length && minRaw >= eq._vent[eq._ventIx]) {
        eq._ventIx++;
        ventanaCambios(eq, min, sucesos, marcador, ec);
      }
    }
    moverJugadores(eqAtk, eqDef, balon, rnd(0.8, 1.2));
    const res = simularPosesion(eqAtk, eqDef, balon, min, sucesos, marcador, esCasa);
    eqAtk.posesiones++;
    const seg = Math.max(2, res.seg || 5);
    const total = seg + (res.muerto || 0);
    eqAtk.tiempoPos += seg;               // posesión = tiempo con el balón en juego
    segundos += total;
    desgaste(eqC, seg); desgaste(eqF, seg);
    if (minRaw > 90) for (let i = n0; i < sucesos.length; i++) if (sucesos[i].extra == null) sucesos[i].extra = minRaw - 90;
    if (minRaw - ultimoFe >= 4) { refrescarFe(eqC); refrescarFe(eqF); ultimoFe = minRaw; }
    if (min !== ultimoMin) { snap(min, esCasa); ultimoMin = min; }
    if (res.cambio) {
      poseedor = esCasa ? eqF : eqC;
      voltearMarco(eqC, eqF, balon);
    }
  }
  if (snapshots.length) snapshots.push(snapshots[snapshots.length - 1]);
  sucesos.sort((a, b) => a.min - b.min || (a.extra || 0) - (b.extra || 0));
  const totPos = eqC.posesiones + eqF.posesiones || 1;
  const stats = {
    casa: resumenStats(eqC, totPos),
    fuera: resumenStats(eqF, totPos),
  };
  ARBITRO.actual = null;
  return { gC: marcador.gC, gF: marcador.gF, sucesos, stats, eqC, eqF, snapshots, arbitro };
}

function resumenStats(eq, totPos) {
  const tt = (eq.tiempoPos || 0) + (eq._rival && eq._rival.tiempoPos || 0);
  return {
    posesion: tt > 0 ? Math.round((eq.tiempoPos || 0) / tt * 100) : Math.round(eq.posesiones / totPos * 100),
    disparos: eq.disparos, disparosPuerta: eq.disparosPuerta, bloqueados: eq.bloqueados,
    xg: +eq.xg.toFixed(2), corners: eq.corners, faltas: eq.faltas,
    pases: eq.pasesTotal, pasesOk: eq.pasesOk, centros: eq.centros,
    precision: eq.pasesTotal ? Math.round(eq.pasesOk / eq.pasesTotal * 100) : 0,
    regates: eq.regatesTotal, regatesOk: eq.regatesOk,
    entradas: eq.entradas, intercepciones: eq.intercepciones,
    paradas: eq.paradas, amarillas: eq.amarillas, rojas: eq.rojas, fuerasJuego: eq.fuerasJuego,
  };
}
// exporta las notas por jugador calculadas desde su participación
function notasDelPartido(eq, gf, gc) {
  const notas = {};
  for (const pl of eq.jug) {
    let n = pl.notaBase;
    n += pl.goles * 0.85 + pl.asist * 0.5;
    n += pl.paradas * 0.08;
    n += pl.disparosPuerta * 0.10;
    n += pl.intercepciones * 0.05 + pl.entradas * 0.03;
    if (pl.pasesTotal >= 6) n += (pl.pasesOk / pl.pasesTotal - 0.78) * 2.2;
    n += pl.balonesPerdidos * -0.06;
    if (pl.rol === "por" && gc === 0) n += 0.5;
    n += (gf - gc) * 0.12;
    n += rnd(-0.35, 0.35);
    notas[pl.id] = Math.round(clamp(n, 3, 10) * 10) / 10;
  }
  return notas;
}
