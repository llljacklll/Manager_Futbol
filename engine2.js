// ============================================================
// MOTOR v1.3 — Parte 2a: calendario por DÍAS con jornadas
// aleatorias, alineaciones por posición específica, XI manual,
// partidos con sustituciones (5 en 3 ventanas) y eventos.
// ============================================================
// v15: cabecera de documentación
// Motor 2/2: calendario, alineaciones, simulación de partido, avance diario (prensa, mercado IA, finanzas, obras, copa), fin de temporada con ascensos/descensos y acciones de gestión del usuario.
// Contenido clave:
//   - generarCalendario: calendario round-robin (método círculo) barajado con localías alternas.
//   - planificarTemporada: asigna día de juego a cada jornada de cada competición.
//   - alineacion: arma el once: onceV3/onceManual del usuario o automático por huecos con emergencias.
//   - completarAlineacion: construye el banquillo de 9 cubriendo cada puesto del once.
//   - factorPosicion: factor de rendimiento al jugar fuera de posición (secundaria 1, afín 0.97, POR 0.55).
//   - fuerzaOnce: fuerza del once: media efectiva × factor posición + ciudad deportiva + localía.
//   - cumplirSanciones: decae 1 partido de sanción a toda la plantilla tras alinear.
//   - simularPartido: partido completo: motor de acciones + volcado de minutos/fatiga/tarjetas + taquilla + tablas.
//   - aplicarGolesDelMotor: vuelca los sucesos del motor a la crónica clásica ordenada por minuto.
//   - notaJugadorMotor: nota 3-10 del jugador desde su participación real (goles, pases, paradas, faltas).
//   - jugarPartidoEquipo: aplica minutos, desgaste, tarjetas/sanciones, nota e indicadores a cada participante.
//   - avanzarDia: un día de juego: entrenadores, cesiones IA, confianza, ojeadores, jornadas, copa, prensa, rumores, finanzas, mercado IA, obras.
//   - eventosDiariosJugadores: rutina diaria por jugador: lesiones, recuperación, contratos, entrenamientos y evolución.
//   - registrarMovimiento: apunta un ingreso/gasto en finanzas del club (poda a 800 movimientos).
//   - finanzasDiarias: sueldos, mantenimiento, generales, comercial y tienda (1/365 diario).
//   - ingresosTiendaDia: ingreso diario de tienda según aforo, estrellas, nivel y racha.
//   - ingresosTV: ingreso anual de TV estimado por nivel y fuerza.
//   - calcularPresupuestoSalarial: presupuesto salarial anual desde TV+comercial+taquilla (×0.6).
//   - mejorarInstalacion: inicia una obra validando duplicado, máximo, coste y caja.
//   - avanzarObras: descuenta días de obras y aplica niveles terminados (estadio +5000 localidades).
//   - valorReal: valor ajustado por contrato corto y edad.
//   - enVentanaFichajes: true en ventanas de agosto (días ≤30) y enero (180-225).
//   - generarLibresIniciales: crea los ~50 agentes libres 2026/27 desde LIBRES_2026.
//   - ofertaUsuarioAJugador: oferta del usuario: agente libre (negociarLibre) o club (fase 1 negociarConClub).
//   - traspasoLibre: ficha un agente libre (contrato en días, noticia, cierre de filtración).
//   - ejecutarTraspaso: traspaso entre clubes: plantillas, contrato, movimientos financieros y registro.
//   - iaFichajes: mercado IA: refuerzos probabilísticos por necesidad + relleno de emergencia.
//   - decisionVendedor: umbral de venta del club IA según nivel, estrella, transferible y contrato.
//   - registrarOfertaRecibida: crea oferta pendiente en la bandeja del usuario (expira a 30 días).
//   - responderOferta: acepta/rechaza una oferta recibida (ejecuta traspaso o baja moral).
//   - iaCesiones: cada 60 días los clubes IA ceden jóvenes sin sitio a categorías afines.
//   - buscarCanterano: lanza búsqueda de ojeadores por zona/posición con coste y espera.
//   - iniciarCopa: sortea la Copa del Rey (L1+L2+14 R1, cruces aleatorios).
//   - jugarCopaSiToca: juega la ronda de copa del día con prórroga/penaltis y avanza cruces.
//   - jugarSupercopaSiToca: Supercopa (día 285) entre campeón de Liga y de Copa.
//   - clasificacion: tabla ordenada por puntos, diferencia de goles y goles.
//   - finDeTemporada: cierre: títulos, premios, ascensos/descensos, envejecimiento, contratos y arranque de la siguiente.
//   - premiosIndividuales: pichichi, mejor joven y top goleadores por competición.
//   - reequilibrarLigas: ajusta filiales y tamaños exactos de las 9 competiciones por niveles y CCAA.
//   - iniciarTemporada: resetea día/resultados, genera calendarios, tablas, ingresos TV, objetivos y copa.
//   - nuevaPartida: crea el mundo completo: clubes, filiales, plantillas reales, libres, entrenadores y temporada 1.
//   - renovarJugador: renueva respetando presupuesto salarial; admite jugadores del filial.
//   - validarEstado: validador global: plantillas duplicadas, alineaciones, goles, tamaños de liga, filiales, deuda.
//   - entrenamientoDiario: foco individual diario: energía, forma, adaptación de posición y +1 atributos con techo.
//   - recuperarCedido: trae de vuelta al cedido pagando la penalización.
//   - pedirCesion: cesión entrante negociada: % sueldo, duración, opción y contraoferta del dueño.
//   - evaluarConfianzaMensual: confianza de directiva mensual según posición vs objetivo y racha.
"use strict";

// ---------- calendario round-robin ----------
function generarCalendario(equiposIds) {
  // Circle method + orientación de localías por historial: cada equipo alterna
  // casa/fuera siempre que sea posible (greedy: si un equipo viene de jugar
  // fuera, juega en casa, y viceversa). Con el circle method esto produce un
  // calendario realista sin rachas largas.
  // v2.2: BARAJAR los equipos antes del círculo para que cada temporada
  // tenga rivales y jornadas distintas (antes los emparejamientos eran
  // siempre los mismos y solo cambiaba la localía).
  const ids = equiposIds.slice();
  for (let i = ids.length - 1; i > 0; i--) {
    const k = Math.floor(Math.random() * (i + 1));
    [ids[i], ids[k]] = [ids[k], ids[i]];
  }
  if (ids.length % 2 === 1) ids.push(null);
  const m = ids.length;
  const jornadas = [];
  let rot = ids.slice(1);
  const ultimaLocalia = {};   // equipo → true si su último partido fue en casa
  for (let j = 0; j < m - 1; j++) {
    const pares = [[ids[0], rot[0]]];
    for (let k = 1; k < m / 2; k++) pares.push([rot[k], rot[m - 1 - k]]);
    const partidos = [];
    for (const par of pares) {
      const [a, b] = par;
      if (a == null || b == null) continue;
      // prioridad al que viene de jugar fuera (o sin historial en jornadas impares)
      const aCasa = ultimaLocalia[a] === false ? true : ultimaLocalia[a] === true ? false : Math.random() < 0.5;
      // si AMBOS quieren lo mismo, decidir por el que más arrastra
      let casa = a, fuera = b;
      if (aCasa) { casa = a; fuera = b; } else { casa = b; fuera = a; }
      // el que acaba de jugar en casa y vuelve a tocar casa, cede si el otro viene de fuera
      if (ultimaLocalia[casa] === true && ultimaLocalia[fuera] === false) {
        [casa, fuera] = [fuera, casa];
      }
      partidos.push([casa, fuera]);
      ultimaLocalia[casa] = true;
      ultimaLocalia[fuera] = false;
    }
    jornadas.push(partidos);
    rot.unshift(rot.pop());
  }
  return jornadas;
}

// ---------- plan de temporada: jornadas en días ALEATORIOS ----------
// La temporada va del día 1 (10 ago 2026) al ~día 300 (finales de mayo).
// Cada competición recibe un día para cada una de sus jornadas,
// elegido aleatoriamente dentro de su ventana de temporada, con
// separación mínima entre jornadas.
function planificarTemporada() {
  const plan = {};   // compId → [diaJornada] por índice de jornada
  for (const comp of COMPETICIONES) {
    const nJor = comp.jornadas;
    const ida = Math.ceil(nJor / 2), vuelta = nJor - ida;
    // ventana: nivel 1-2: día 15..300; RFEF: 15..290 (para copa y playoffs)
    const inicio = 15, fin = comp.id === "L1" || comp.id === "L2" ? 295 : 285;
    const diasIda = sortearDiasJornadas(inicio, inicio + Math.floor((fin - inicio) * 0.55), ida, comp.id);
    const diasVuelta = sortearDiasJornadas(diasIda[diasIda.length - 1] + 5, fin, vuelta, comp.id);
    plan[comp.id] = diasIda.concat(diasVuelta);
  }
  return plan;
}

// sortea n días crecientes en [a,b] con separación mínima según categoría
function sortearDiasJornadas(a, b, n, compId) {
  const sepMin = compId === "L1" ? 5 : compId === "L2" ? 5 : 6; // ~1-2 semanas
  const rango = b - a;
  if (rango < n * sepMin) {
    // sin espacio: equiespaciado
    const dias = [];
    for (let i = 0; i < n; i++) dias.push(Math.round(a + (rango * i) / Math.max(1, n - 1)));
    return dias;
  }
  // sortear con separación: generar puntos aleatorios y ordenar
  for (let intento = 0; intento < 60; intento++) {
    const pts = [];
    for (let i = 0; i < n; i++) pts.push(rndInt(a, b));
    pts.sort((x, y) => x - y);
    let ok = true;
    for (let i = 1; i < n; i++) if (pts[i] - pts[i - 1] < sepMin) { ok = false; break; }
    if (ok) return pts;
  }
  // fallback equiespaciado con jitter
  const dias = [];
  for (let i = 0; i < n; i++) dias.push(Math.round(a + (rango * i) / Math.max(1, n - 1) + rnd(-1, 1)));
  dias.sort((x, y) => x - y);
  return dias;
}

// ---------- formaciones por posición específica ----------
// v3 (SUBBUTEO 3.0): las formaciones se definen EN UN SOLO SITIO —
// FORMACIONES_DATA (tactica.js), con 11 huecos con coordenadas por
// formación. La lista de nombres se deriva de ahí.
const FORMACIONES = Object.keys(FORMACIONES_DATA);

// v3: las coordenadas por hueco viven en tactica.js (FORMACIONES_DATA);
// PUESTO_XY/posicionesFormacion/etiquetaPuesto quedan sustituidos por
// obtenerHuecosFormacion() — una única fuente UI ↔ motor.
// · huecos: los 11 de FORMACIONES_DATA (rol, x, y)
// · puestos: posición jugada por el jugador de cada hueco
// · posiciones: {x,y} de cada hueco (compartidas UI ↔ motor)
// La correspondencia jugador↔hueco es la MISMA para pantalla y motor.
// v3.2: huecos EFECTIVOS de un club — si el usuario editó posiciones en
// el subapartado Táctica (huecosCustom), esas coordenadas/roles son las
// que usan el motor y la UI (mismo contrato que las formaciones base)
function huecosDelClub(club) {
  if (club.tactica && club.tactica.huecosCustom && club.tactica.huecosCustom.length === 11) {
    const ALIAS_ROL = { mi: "mc", md: "mc", mco: "mp", box: "mc", org: "mp", seg: "dc", carr: "mc", dfcLib: "dfc", lib: "por" }; // v18: roles históricos → motor
    return club.tactica.huecosCustom.map((h, i) => ({
      indice: i, rol: ALIAS_ROL[h.rol] || h.rol, x: h.x, y: h.y,
      lado: h.x > 62 ? "d" : h.x < 38 ? "i" : "c",
    }));
  }
  return obtenerHuecosFormacion(club.tactica.formacion);
}

function alineacion(club) {
  // normalizar táctica v3 (partidas antiguas / clubes IA recién creados)
  club.tactica = normalizarTacticaV3(club.tactica);
  const huecos = huecosDelClub(club);
  // disponibles: propios no cedidos + cedidos que llegan (cedidoDe)
  const disp = club.plantilla
    .map(id => JG.jugadores[id])
    .filter(j => j && j.cedidoA == null && disponible(j));
  const ordenados = disp.slice().sort((a, b) => mediaEfectiva(b) - mediaEfectiva(a));
  const puestosJugados = (ids) => ids.map((id, i) => {
    const h = huecos[i];
    const j = JG.jugadores[id];
    // el hueco manda; si el jugador ya juega esa posición natural, sin repo
    return j && j.pos === ROL_POS[h.rol] ? null : ROL_POS[h.rol];
  });

  // --- A) once V3: [{id, hueco}] guardado por la pantalla táctica ---
  if (club.esUsuario && club.tactica.onceV3 && club.tactica.onceV3.length === 11) {
    const ids = [];
    const usados = new Set();
    let valido = true;
    for (const e of club.tactica.onceV3) {
      const j = JG.jugadores[e && e.id];
      if (!j || !disp.some(d => d.id === e.id) || usados.has(e.id)) { valido = false; break; }
      ids.push(e.id);
      usados.add(e.id);
    }
    if (valido) {
      const repos = {};
      ids.forEach((id, i) => {
        const j = JG.jugadores[id];
        if (j.pos !== ROL_POS[huecos[i].rol]) repos[id] = ROL_POS[huecos[i].rol];
      });
      return completarAlineacion(club, ids, huecos, repos, true, disp, ordenados);
    }
  }

  // --- B) once manual clásico (v2.x): ids; cada uno hereda el hueco i ---
  if (club.esUsuario && club.tactica.onceManual && club.tactica.onceManual.length === 11) {
    const ids = [];
    const usados = new Set();
    for (const id of club.tactica.onceManual) {
      const j = JG.jugadores[id];
      if (j && disp.some(d => d.id === id) && !usados.has(id)) {
        ids.push(id);
        usados.add(id);
      }
    }
    if (ids.length === 11) {
      const repos = {};
      ids.forEach((id, i) => {
        const j = JG.jugadores[id];
        if (j.pos !== ROL_POS[huecos[i].rol]) repos[id] = ROL_POS[huecos[i].rol];
      });
      return completarAlineacion(club, ids, huecos, repos, true, disp, ordenados);
    }
  }

  // --- C) automático por huecos: el mejor jugador para cada ROL ---
  const ids = new Array(11).fill(null);
  const usados = new Set();
  const valorJugador = (j, h) => {
    // calidad en el rol: natural > secundaria > afin > con penalización
    const pos = ROL_POS[h.rol];
    return mediaEfectiva(j) * factorPosicion(j, pos);
  };
  // 1) portero
  const por = ordenados.find(j => j.pos === "POR");
  if (por) { ids[0] = por.id; usados.add(por.id); }
  else if (ordenados[0]) { ids[0] = ordenados[0].id; usados.add(ordenados[0].id); }
  // 2) cada hueco de campo: el mejor candidato natural/secundario/afín
  for (let i = 1; i < 11; i++) {
    const h = huecos[i];
    const pos = ROL_POS[h.rol];
    const afin = ROL_AFIN[h.rol] || [];
    let cand = ordenados.find(j => !usados.has(j.id) && j.pos === pos)
      || ordenados.find(j => !usados.has(j.id) && (j.posicionesAlt || []).includes(pos))
      || ordenados.find(j => !usados.has(j.id) && afin.includes(j.pos));
    if (!cand) cand = ordenados.find(j => !usados.has(j.id));
    if (cand) { ids[i] = cand.id; usados.add(cand.id); }
  }
  // 3) emergencias: lesionados leves y canteranos
  if (ids.some(x => x == null)) {
    const lesionadosLeves = club.plantilla.map(id => JG.jugadores[id])
      .filter(j => j && j.cedidoA == null && j.lesionDias > 0 && j.lesionDias <= 5 && !usados.has(j.id))
      .sort((a, b) => b.mediaBase - a.mediaBase);
    for (const j of lesionadosLeves) {
      const ix = ids.indexOf(null);
      if (ix < 0) break;
      ids[ix] = j.id; usados.add(j.id);
    }
  }
  if (ids.some(x => x == null) && club.cantera && club.cantera.length) {
    for (const cid of club.cantera) {
      const ix = ids.indexOf(null);
      if (ix < 0) break;
      const j = JG.jugadores[cid];
      if (j && !usados.has(cid)) { ids[ix] = cid; usados.add(cid); }
    }
  }
  // 4) huecos imposibles de cubrir: rellenar con lo que quede (garantía)
  if (ids.some(x => x == null)) {
    for (let i = 0; i < 11; i++) {
      if (ids[i] != null) continue;
      const j = ordenados.find(x => !usados.has(x.id));
      if (!j) break;
      ids[i] = j.id; usados.add(j.id);
    }
  }
  const repos = {};
  ids.forEach((id, i) => {
    if (id == null) return;
    const j = JG.jugadores[id];
    if (j && j.pos !== ROL_POS[huecos[i].rol]) repos[id] = ROL_POS[huecos[i].rol];
  });
  return completarAlineacion(club, ids, huecos, repos, false, disp, ordenados);
}

// banquillo: MEJORES DISPONIBLES no usados (estructura propia, sin
// contadores compartidos con los titulares — AUD-TAC-003)
function completarAlineacion(club, ids, huecos, repos, manual, disp, ordenados) {
  const usados = new Set(ids.filter(x => x != null));
  const resto = ordenados.filter(j => !usados.has(j.id));
  const banquillo = [];
  // v4.1: banquillo que CUBRE cada puesto del once (portero + un suplente natural
  // o secundario de cada puesto distinto) para que los cambios sean siempre
  // entre jugadores del mismo puesto; el resto, los mejores sobrantes.
  const porSup = resto.find(j => j.pos === "POR");
  if (porSup) banquillo.push(porSup.id);
  const posOnce = [];
  for (const h of huecos) { const ps = ROL_POS[h.rol]; if (ps !== "POR" && !posOnce.includes(ps)) posOnce.push(ps); }
  for (const ps of posOnce) {
    const cand = resto.find(j => !banquillo.includes(j.id) && j.pos === ps)
      || resto.find(j => !banquillo.includes(j.id) && (j.posicionesAlt || []).includes(ps));
    if (cand) banquillo.push(cand.id);
  }
  for (const j of resto) {
    if (banquillo.length >= 9) break;
    if (!banquillo.includes(j.id)) banquillo.push(j.id);
  }
  return {
    once: ids, suplentes: banquillo, repos, manual,
    huecos, puestos: huecos.map(h => ROL_POS[h.rol]),
    posiciones: huecos.map(h => ({ x: h.x, y: h.y })),
  };
}

// factor por jugar fuera de posición (más fino con 10 posiciones)
function factorPosicion(j, posJugada) {
  if (!posJugada || posJugada === j.pos) return 1;
  if ((j.posicionesAlt || []).includes(posJugada)) return 1;
  if (posJugada === "POR" || j.pos === "POR") return 0.55;
  const dl = Math.abs((POS_LINEA[j.pos] ?? 2) - (POS_LINEA[posJugada] ?? 2));
  const afin = (POS_AFIN[posJugada] || []).includes(j.pos);
  if (dl === 0) return afin ? 0.96 : 0.92;
  if (dl === 1) return afin ? 0.90 : 0.84;
  if (dl === 2) return 0.74;
  return 0.62;
}

function fuerzaOnce(club, alin, esLocal) {
  if (!alin) alin = alineacion(club);
  const vals = alin.once.map(id => {
    const j = JG.jugadores[id];
    return mediaEfectiva(j) * factorPosicion(j, alin.repos[id]);
  });
  const media = vals.length ? vals.reduce((x, y) => x + y, 0) / vals.length : 40;
  const bonusInstal = (club.instalaciones.ciudadDeportiva.nivel - 5) * 0.3;
  return media + bonusInstal + (esLocal ? 2.2 : 0);
}
// v3: ajusteTactico() eliminado — era código muerto; la mentalidad y la
// presión actúan ahora DIRECTAMENTE en el motor (avanceRol, presionEn,
// destinoDefensor, desgaste).

// ---------- simulación de partido ----------
function poisson(lambda) {
  const L = Math.exp(-lambda);
  let k = 0, p = 1;
  do { k++; p *= Math.random(); } while (p > L);
  return k - 1;
}

function cumplirSanciones(club) {
  // v1.2 SAN-001: decae 1 partido de sanción por partido del club. Solo la
  // plantilla real (los cedidos viven en la plantilla de su club actual y
  // decaen ahí, una única vez por partido).
  for (const id of club.plantilla) {
    const j = JG.jugadores[id];
    if (j && j.sancionPartidos > 0) j.sancionPartidos--;
  }
}

function simularPartido(casa, fuera, compId, etiqueta, esCopa) {
  let alinC, alinF;
  alinC = alineacion(casa); alinF = alineacion(fuera);
  // v1.2 SAN-001: caducidad de sanciones — 1 partido jugado = 1 partido
  // de sanción cumplido. Aquí: DESPUÉS de alinear (el sancionado de hoy ya
  // quedó fuera del once) y ANTES del volcado de tarjetas (la roja de HOY
  // no se consume HOY). k partidos de sanción = k partidos perdidos.
  cumplirSanciones(casa); cumplirSanciones(fuera);

  // v2.0: MOTOR DE ACCIONES — el marcador es consecuencia de las jugadas.
  // Se simula UNA vez; goles, asistencias, notas y estadísticas salen de
  // las acciones. Tarjetas/lesiones/cambios se aplican luego con ritmo real.
  const acc = simularPartidoAcciones(casa, fuera, alinC, alinF);
  const gC = acc.gC, gF = acc.gF;

  const partido = {
    id: CONT._tid++, comp: compId, etiqueta, dia: JG.dia, temporada: JG.temporada,
    casa: casa.id, fuera: fuera.id, gC, gF,
    eventos: [],
    alinC, alinF,
    // v2.0: estadísticas reales del partido
    stats: acc.stats,
    // v2.0: goles con coordenadas y xG (para la crónica y el replay 2D)
    sucesos: acc.sucesos,
    // v2.1: posiciones reales por minuto para el replay realista
    snapshots: acc.snapshots,
    // v2.1: árbitro del partido
    arbitro: acc.arbitro,
  };
  if (esCopa) partido.copa = true;

  // minutajes, fatiga, tarjetas, lesiones, SUSTITUCIONES (5 en 3 ventanas)
  // v3.2 P0.1/P0.4: TODO el volcado usa el REGISTRO COMPLETO de
  // participantes del motor (titulares + entrados + sustituidos +
  // expulsados). Nada se reconstruye desde eq.jug post-cambios.
  jugarPartidoEquipo(casa, alinC, partido, gC, gF, acc.eqC, acc.sucesos);   // v4.1: 7 args (sin registro)
  jugarPartidoEquipo(fuera, alinF, partido, gF, gC, acc.eqF, acc.sucesos);   // v4.1: 7 args (sin registro)

  // goles y asistencias ya asignados por el motor de acciones; volcar
  // los sucesos de gol a la crónica clásica con minuto coherente
  aplicarGolesDelMotor(partido, acc, casa, fuera);

  // v4.1: el motor ya no devuelve acc.registro. Los goles/asistencias de
  // carrera se vuelcan UNA sola vez desde los equipos del motor (en campo
  // + retirados: sustituidos y expulsados conservan sus stats). Las
  // tarjetas de carrera las aplica jugarPartidoEquipo v4.1 (pl.amarillas /
  // pl.roja + sanciones), así que aquí NO se duplican.
  const volcarGolesCarrera = (eq) => {
    for (const pl of (eq.jug || []).concat(eq.retirados || [])) {
      const j = JG.jugadores[pl.id];
      if (!j) continue;
      j.goles += pl.goles || 0;
      j.asist += pl.asist || 0;
      if (pl.disparos) j._dispPartido = pl.disparos;   // informativo
    }
  };
  volcarGolesCarrera(acc.eqC); volcarGolesCarrera(acc.eqF);

  // taquilla (a la caja, concepto Taquilla)
  const aforo = casa.estadio.aforo;
  // v2.0: asistencia estimada desde la fuerza del club (estrellas del once)
  const fC2 = alinC.once.length === 11
    ? alinC.once.reduce((s, id) => s + mediaEfectiva(JG.jugadores[id]), 0) / 11
    : 65;
  const asist = Math.round(aforo * clamp(0.55 + (fC2 - 60) / 100, 0.3, 0.99) * rnd(0.92, 1.0));
  const precio = [0, 45, 28, 15, 9, 6][casa.nivel] || 8;
  const taquilla = +(asist * precio / 1e6).toFixed(3);
  registrarMovimiento(casa, "Taquilla vs " + fuera.nombre, taquilla, "taquilla", true);
  partido.asistencia = asist;

  if (!esCopa && JG.tablas[compId]) {
    const rc = JG.tablas[compId][casa.id], rf = JG.tablas[compId][fuera.id];
    if (rc && rf) {
      rc.pj++; rf.pj++;
      rc.gf += gC; rc.gc += gF; rf.gf += gF; rf.gc += gC;
      if (gC > gF) { rc.pts += 3; rc.pg++; rf.pp++; }
      else if (gC < gF) { rf.pts += 3; rf.pg++; rc.pp++; }
      else { rc.pe++; rf.pe++; rc.pts++; rf.pts++; }
    }
  }
  JG.resultados.push(partido);
  return partido;
}

// v2.0: goles y asistencias del motor → crónica clásica (eventos)
function aplicarGolesDelMotor(partido, acc, casa, fuera) {
  for (const s of acc.sucesos) {
    const base = { min: s.min, extra: s.extra, club: s.eq };
    if (s.t === "gol") {
      partido.eventos.push(Object.assign(base, {
        tipo: "gol", jug: s.jug, asist: s.asist, esCasa: s.eq === casa.id,
        x: s.x, y: s.y, xg: s.xg, tipoDisparo: s.tipo,
      }));
    } else if (s.t === "penalti") {
      partido.eventos.push(Object.assign(base, { tipo: "penalti", jug: s.jug, culpable: s.jug2 }));
    } else if (s.t === "penalti_fallado") {
      partido.eventos.push(Object.assign(base, { tipo: "penalti_fallado", jug: s.jug, xg: s.xg }));
    } else if (s.t === "gol_anulado") {
      partido.eventos.push(Object.assign(base, { tipo: "gol_anulado", jug: s.jug, det: s.det }));
    } else if (s.t === "amarilla") {
      partido.eventos.push(Object.assign(base, { tipo: "amarilla", jug: s.jug }));
    } else if (s.t === "roja") {
      partido.eventos.push(Object.assign(base, { tipo: "roja", jug: s.jug, doble: s.doble }));
    } else if (s.t === "lesion") {
      partido.eventos.push(Object.assign(base, { tipo: "lesion", jug: s.jug, detalle: s.detalle, dias: s.dias }));
    } else if (s.t === "cambio") {
      partido.eventos.push(Object.assign(base, { tipo: "cambio", jug: s.jug2, sale: s.jug, det: s.det }));
    }
  }
  partido.eventos.sort((a, b) => (a.min || 0) - (b.min || 0) || (a.extra || 0) - (b.extra || 0));
}

// v2.0: nota del jugador desde su participación real en el partido
function notaJugadorMotor(pl, gf, gc, min) {
  let n = 6.0;
  n += pl.goles * 0.85 + pl.asist * 0.5;
  n += pl.paradas * 0.10;
  n += pl.disparosPuerta * 0.08;
  n += pl.intercepciones * 0.06 + pl.entradas * 0.04;
  n += pl.regatesOk * 0.04 - (pl.regatesTotal - pl.regatesOk) * 0.05;
  if (pl.pasesTotal >= 6) n += (pl.pasesOk / pl.pasesTotal - 0.76) * 2.0;
  n -= pl.balonesPerdidos * 0.02;
  n += (pl.notaBase - 6.0) * 0.25;
  n -= pl.faltas * 0.05 + (pl.fuerasJuego || 0) * 0.05;
  n += (pl.bloqueos || 0) * 0.05 + (pl.despejes || 0) * 0.03;
  if (pl.roja) n -= 1.4;
  if (pl.j.pos === "POR" && gc === 0 && min > 30) n += 0.6;
  n += (gf - gc) * 0.10;
  n += rnd(-0.25, 0.25);
  return clamp(n, 3, 10);
}

// minutos + fatiga + tarjetas + lesiones + cambios (5 sust. en 3 ventanas + descanso)
function jugarPartidoEquipo(club, alin, partido, gf, gc, eqMotor, sucesosMotor) {
  const ganado = gf > gc, empatado = gf === gc;
  const resPartido = ganado ? "ganado" : empatado ? "empatado" : "perdido";
  // v4: TODO sale del motor — participantes reales (titulares, suplentes que
  // entraron, sustituidos y expulsados), minutos exactos, tarjetas y lesiones
  // ocurridas DENTRO del partido (antes se sorteaban aparte y sin relación).
  const part = [];
  const vistos = new Set();
  if (eqMotor) {
    for (const pl of eqMotor.jug.concat(eqMotor.retirados || [])) {
      if (vistos.has(pl.id)) continue;
      vistos.add(pl.id);
      const ini = pl.minEntra || 0, fin = pl.minSale != null ? pl.minSale : 90;
      part.push({ pl, j: pl.j, min: Math.max(1, fin - ini) });
    }
  } else {
    for (const id of alin.once) { const j = JG.jugadores[id]; if (j) part.push({ pl: null, j, min: 90 }); }
  }
  const lineas = [];
  for (const { pl, j, min } of part) {
    j.pj++;
    j.minutos += min;
    j._ultimoPartidoDia = JG.dia;
    const presExtra = club.tactica && club.tactica.presion === "muy_alta" ? 0.11
      : (club.tactica && club.tactica.presion === "alta" ? 0.07 : 0);
    let coste;
    if (pl && typeof pl.en === "number") {
      // Usar el desgaste real del motor (pl.en) evitando el doble coste fijo anterior
      const desgasteMotor = Math.max(0, j.energia - pl.en);
      coste = desgasteMotor * 0.85 + min * presExtra * 0.25 * rnd(0.9, 1.1);
    } else {
      coste = min * (0.34 + presExtra) * rnd(0.9, 1.1);
    }
    j.energia = clamp(j.energia - coste, 5, 100);
    if (pl) {
      if (pl.amarillas) j.tarjetasA += pl.amarillas;
      if (pl.roja) {
        j.tarjetasR++;
        j.sancionPartidos = Math.max(j.sancionPartidos, pl.rojaDoble ? 1 : rndInt(1, 3));
      } else if (pl.amarillas && j.tarjetasA % 5 === 0) {
        j.sancionPartidos = Math.max(j.sancionPartidos, 1);   // ciclo de 5 amarillas
      }
    }
    let notaFinal;
    if (pl) notaFinal = notaJugadorMotor(pl, gf, gc, min);
    else {
      notaFinal = (ganado ? 6.6 : empatado ? 6.2 : 5.8) + rnd(-0.7, 0.8) + (mediaEfectiva(j) - 75) * 0.012;
    }
    const notaRed = Math.round(clamp(notaFinal, 3, 10) * 10) / 10;
    j.notas.push(notaRed);
    j.notaMedia = j.notas.reduce((a, b) => a + b, 0) / j.notas.length;
    indicadoresTrasPartido(j, notaFinal, gf, gc, min, resPartido);
    if (pl && pl.goles > 0) j._golEstePartido = pl.goles;
    lineas.push({
      id: j.id, rol: pl ? pl.rolIni : null, nota: notaRed, min,
      g: pl ? pl.goles : 0, a: pl ? pl.asist : 0,
      dis: pl ? pl.disparos : 0, dp: pl ? pl.disparosPuerta : 0,
      pases: pl ? pl.pasesTotal : 0, pasesOk: pl ? pl.pasesOk : 0, par: pl ? pl.paradas : 0,
      am: pl ? pl.amarillas : 0, roja: pl ? pl.roja : false, lesion: pl ? pl.lesionado : false,
      entra: pl && pl.minEntra ? pl.minEntra : 0, sale: pl && pl.minSale != null ? pl.minSale : null,
    });
  }
  partido.jugadores = partido.jugadores || {};
  partido.jugadores[club.id] = lineas;
}
// goleador y asistente exactos por gol

// ---------- avanzar UN DÍA ----------
function avanzarDia() {
  // v2.4: efecto de los entrenadores y destituciones IA
  for (const c of Object.values(JG.clubes)) efectoEntrenador(c);
  destitucionesIA();
  // v2.1: ofertas de cesión que LLEGAN al usuario
  iaOfertasCesiones();
  // v2.1 A11: confianza de la directiva DINÁMICA (revisión mensual)
  if (JG.dia % 30 === 0) evaluarConfianzaMensual();
  // v2.1 A14: informes de ojeadores cuando toca
  resolverBusquedaOjeadores();
  if (JG.dia > DIAS_TEMPORADA) return false;
  JG.dia++;
  // 1) jornadas cuyo día coincide
  // v3.2: en simulación masiva (tests/fin de temporada/calibración) TODO se
  // simula; en juego normal MI partido queda pendiente para el usuario
  const esSimulacionMasiva = globalThis._SIMULACION_MASIVA === true;
  for (const comp of COMPETICIONES) {
    const idx = JG.jornadas[comp.id] || 0;
    if (idx >= comp.jornadas) continue;
    const diaJor = JG.plan[comp.id] ? JG.plan[comp.id][idx] : null;
    if (diaJor === JG.dia) {
      const cal = JG.calendarios[comp.id];
      if (cal && cal[idx]) {
        for (const [idC, idF] of cal[idx]) {
          const c = JG.clubes[idC], f = JG.clubes[idF];
          // v3.2 (feedback usuario): MI partido NO se simula aquí — queda
          // pendiente para que el usuario lo juegue con «⚽ Jugar partido»;
          // el resto de la jornada sí avanza
          if (c && f && !((idC === JG.clubUsuario || idF === JG.clubUsuario) && !esSimulacionMasiva)) {
            simularPartido(c, f, comp.id, "J" + (idx + 1), false);
          }
        }
      }
      JG.jornadas[comp.id] = idx + 1;
    }
  }
  // 2) copa y supercopa si toca hoy
  jugarCopaSiToca();
  // v2.3: prensa — mi partido del día alimenta la memoria de prensa
  const cU = JG.clubes[JG.clubUsuario];
  if (cU) {
    const miResHoy = JG.resultados.find(r => r.dia === JG.dia && (r.casa === cU.id || r.fuera === cU.id));
    if (miResHoy && !miResHoy._prensa) { miResHoy._prensa = true; prensaTrasPartido(miResHoy); }
  }
  prensaLigaDia();
  // v2.8: rumores y filtraciones (generación + evolución diaria)
  generarRumoresDia();
  evolucionarRumores();
  jugarSupercopaSiToca();
  // 3) evolución diaria de jugadores
  eventosDiariosJugadores();
  // 3b) urgencia del usuario: nunca por debajo de 14 disponibles
  const cu = JG.clubUsuario != null ? JG.clubes[JG.clubUsuario] : null;
  if (cu && cu.plantilla.length < 14) {
    const antes = cu.plantilla.length;
    rellenarPlantilla(cu, 15);
    if (cu.plantilla.length > antes) {
      JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Fichajes de urgencia",
        texto: "Con la plantilla mermada (" + antes + " jugadores), el club ha incorporado " + (cu.plantilla.length - antes) + " refuerzos de emergencia." });
    }
  }
  // 4) finanzas diarias (1/365 del anual)
  for (const c of Object.values(JG.clubes)) finanzasDiarias(c);
  // 5) mercado IA y ofertas (con ventana)
  iaFichajes();
  if (JG.dia % 14 === 0) iaOfertasAUsuario();
  if (JG.dia % 45 === 0) eventoCantera();
  if (JG.dia % 60 === 0) iaCesiones();
  // 6) obras: avanzar construcciones
  avanzarObras();
  // 7) sanciones: contar al final del día de partido (el jugador sancionado
  //    pierde los partidos según se jueguen; simplificado: -1 partido/día con partido)
  return true;
}

// avanzar hasta el próximo día con partido del usuario (o fin de jornada)
function proximoDiaPartido(club) {
  // próxima fecha de liga, copa o supercopa del club
  const comp = club.comp;
  const idx = JG.jornadas[comp] || 0;
  if (idx < COMPETICIONES.find(c => c.id === comp).jornadas && JG.plan[comp]) {
    const d = JG.plan[comp][idx];
    if (d > JG.dia) return d;
  }
  // copa pendiente
  if (JG.copa && JG.copa.cruces) {
    const fase = COPA_FASES[JG.copa.fase];
    if (fase && JG.copa.cruces.some(cr => cr && (cr[0] === club.id || (cr[1] && cr[1] === club.id)))) {
      if (fase.dia > JG.dia) return fase.dia;
    }
  }
  return null;
}

// ---------- evolución diaria ----------
function eventosDiariosJugadores() {
  // jugadores que jugaron hoy ya perdieron energía en el partido
  for (const j of Object.values(JG.jugadores)) {
    // v2.1: guardar el valor de AYER para pintar tendencias (▲▼)
    j._ayerEnergia = j.energia;
    j._ayerForma = j.forma != null ? j.forma : null;
    // lesiones: contar días; v2.1 indicadores completos
    if (j.lesionDias > 0) {
      j.lesionDias--;
      indicadoresLesionDiaria(j);
      if (j.lesionDias === 0) {
        j.lesionTipo = null;
        j.energia = clamp(j.energia, 55, 100);
        j._altaHoy = true;
      }
    } else if (minDesdeUltimoPartido(j) > 10) {
      // sano y sin jugar: pierde ritmo poco a poco (v2.1)
      indicadoresSinJugar(j);
    }
    // v2.1: recuperación de energía según edad, físico, médico, entreno
    const club = j.clubId != null ? JG.clubes[j.clubId] : null;
    if (j.lesionDias === 0 && !j._altaHoy) {
      recuperarEnergia(j, club);
    } else if (j._altaHoy) {
      delete j._altaHoy;
    } else {
      j.energia = clamp(j.energia + 1.0, 0, 100);
    }
    // contratos en días
    if (j.clubId != null && j.contrato > 0) j.contrato--;
    // entrenamiento diario de jóvenes (progresión de media)
    if (club && j.lesionDias === 0 && j.edad <= 23 && j.clubId === club.id) {
      aplicarEntrenamiento(j, club);
    }
    // v1.4: foco de entrenamiento individual (todos los jugadores del club)
    if (club && j.lesionDias === 0 && j.clubId === club.id && j.entreno) {
      entrenamientoDiario(j, club);
    }
    // v2.1: evolución/declive de atributos con curvas de edad
    if (club && j.lesionDias === 0 && j.clubId === club.id) {
      evolucionAtributosDiaria(j, club);
    }
    // v2.2: entrenamiento de atributo concreto (decrecientes)
    if (club && j.lesionDias === 0 && j.clubId === club.id && j.entrenoAtributo) {
      entrenoAtributoDiario(j, club);
    }
  }
}

function aplicarEntrenamiento(j, club) {
  const margen = j.potencial - j.mediaBase;
  if (margen <= 0) return;
  let ritmo = j.edad <= 19 ? 0.010 : j.edad <= 21 ? 0.008 : 0.005;
  const modo = club.entrenamiento;
  if (modo === "intenso") ritmo *= 1.25;
  else if (modo === "suave") ritmo *= 0.7;
  ritmo *= 1 + (club.instalaciones.ciudadDeportiva.nivel - 1) * 0.03;
  if (j.minutos > 900) ritmo *= 1.3;
  else if (j.minutos < 180) ritmo *= 0.6;
  if (Math.random() < ritmo) {
    j.mediaBase = clamp(j.mediaBase + 1, 40, Math.max(40, j.potencial));
  }
}

// ---------- sanciones: aplicar tras cada partido del club ----------

// ============================================================
// FINANZAS DIARIAS (conceptos nombrados, feedback usuario)
// ============================================================
function registrarMovimiento(club, concepto, importe, categoria, esNombre) {
  club.dinero = +(club.dinero + importe).toFixed(3);
  club.finanzas.detalle.push({ concepto, importe: +importe.toFixed(3), dia: JG.dia, temporada: JG.temporada });
  if (categoria) {
    club.finanzas.porConcepto[categoria] = +((club.finanzas.porConcepto[categoria] || 0) + importe).toFixed(3);
  }
  if (club.finanzas.detalle.length > 800) club.finanzas.detalle.splice(0, 400);
}

function masaSalarialAnual(club) {
  // sueldos de jugadores que juegan aquí (propios no cedidos + cedidos que llegan
  // pagan el 100% el club receptor; los cedidos fuera no computan)
  return club.plantilla.reduce((s, id) => {
    const j = JG.jugadores[id];
    if (!j) return s;
    if (j.cedidoA != null) return s;         // cedido fuera: no cuenta aquí
    return s + j.sueldo;
  }, 0);
}

function finanzasDiarias(club) {
  const d = 1 / DIAS_ANIO;
  // soporte vital: clubes IA sin caja no pagan sueldos completos (defensa
  // contra espirales de deuda); el usuario sí (su gestión, su riesgo)
  const factorPago = (!club.esUsuario && club.dinero < -5) ? 0.4 : 1;
  // 1) sueldos
  const sueldos = masaSalarialAnual(club) * d * factorPago;
  registrarMovimiento(club, "Sueldos de plantilla", -sueldos, "sueldos");
  // 2) mantenimiento y gastos generales: proporcionales a los ingresos del
  // club (≈8% de los ingresos anuales estimados, ajustado por instalaciones)
  const ingresosAnuales = Math.max(1, club.presupuestoSalarial / 0.6);
  const nivelInstalaciones = Object.values(club.instalaciones).reduce((s, i) => s + i.nivel, 0) + club.estadio.nivel;
  const mantenimiento = ingresosAnuales * 0.05 * (1 + nivelInstalaciones * 0.015) * d;
  const generales = ingresosAnuales * 0.03 * d;
  registrarMovimiento(club, "Mantenimiento de estadio e instalaciones", -mantenimiento, "mantenimiento");
  registrarMovimiento(club, "Gastos generales del club", -generales, "generales");
  // 3) ingresos comerciales (dependen del marketing)
  const baseComercial = [0, 0.9, 0.3, 0.09, 0.028, 0.012][club.nivel] || 0.01;
  const factorMarketing = 1 + (club.instalaciones.marketing.nivel - 1) * 0.09;
  registrarMovimiento(club, "Ingresos comerciales y patrocinios", baseComercial * factorMarketing * d * 38, "comercial");
  // 4) tienda oficial
  registrarMovimiento(club, "Tienda oficial", ingresosTiendaDia(club), "tienda");
}

function ingresosTiendaDia(club) {
  const aficionados = club.estadio.aforo / 1000;
  const estrellas = estrellasRelativas(club);
  const nivelTienda = club.instalaciones.tienda.nivel;
  const racha = club.plantilla.length
    ? club.plantilla.reduce((s, id) => s + (JG.jugadores[id] ? (JG.jugadores[id].forma || 50) : 50), 0) / club.plantilla.length / 100 : 0.5;
  const superestrellas = club.plantilla.filter(id => JG.jugadores[id] && JG.jugadores[id].mediaBase >= 85 && JG.jugadores[id].cedidoA == null).length;
  const ventasDia = aficionados * 0.00035 * nivelTienda * (1 + estrellas * 0.35) * (1 + superestrellas * 0.18) * (0.8 + racha * 0.4);
  return +ventasDia.toFixed(4);
}

function ingresosTV(club) {
  const base = { 1: [40, 160], 2: [6, 20], 3: [0.3, 1.0], 4: [0.08, 0.3], 5: [0.05, 0.2] }[club.nivel];
  if (!base) return 0;
  const t = clamp((club.fuerza - 55) / 35, 0, 1);
  return +(base[0] + (base[1] - base[0]) * Math.pow(t, 1.3)).toFixed(2);
}
function calcularPresupuestoSalarial(club) {
  // ingresos anuales estimados del club:
  //  · TV: tabla por nivel (L1 40-160M€, L2 6-20, R1 0.3-1, R2 0.08-0.3)
  //  · comercial base por nivel
  //  · taquilla: ~19 partidos en casa × aforo × ocupación 70% × precio medio
  const tv = ingresosTV(club);
  const comercialAnual = [0, 34, 11, 3.4, 1.1, 0.45][club.nivel] * (1 + (club.instalaciones.marketing.nivel - 1) * 0.09);
  const precioMedio = [0, 45, 28, 15, 9, 6][club.nivel] || 8;      // € por partido
  const taquillaAnual = club.estadio.aforo * 0.7 * precioMedio * 19 / 1e6;  // M€
  return +Math.max(0.5, (tv + comercialAnual + taquillaAnual) * 0.6).toFixed(2);
}
function margenSalarial(club) {
  return +(club.presupuestoSalarial - masaSalarialAnual(club)).toFixed(2);
}

// ============================================================
// OBRAS DE INSTALACIONES (con días de construcción)
// ============================================================
const INSTALACIONES_DEF = {
  estadio: { nombre: "Estadio", icono: "🏟️", desc: "+5.000 localidades por nivel: más taquilla y tienda", costeBase: 12, crecimiento: 1.75, max: 10, diasBase: 90 },
  cantera: { nombre: "Cantera", icono: "🎓", desc: "Más y mejores canteranos con mayor potencial", costeBase: 8, crecimiento: 1.7, max: 10, diasBase: 60 },
  ciudadDeportiva: { nombre: "Ciudad deportiva", icono: "🏢", desc: "Mejor progresión de jóvenes y recuperación de energía", costeBase: 9, crecimiento: 1.7, max: 10, diasBase: 75 },
  tienda: { nombre: "Tienda oficial", icono: "🛒", desc: "Más ingresos por merchandising", costeBase: 3, crecimiento: 1.6, max: 10, diasBase: 30 },
  marketing: { nombre: "Marketing", icono: "📣", desc: "Más ingresos comerciales y patrocinios", costeBase: 6, crecimiento: 1.65, max: 10, diasBase: 45 },
  medico: { nombre: "Servicio médico", icono: "🏥", desc: "Menos lesiones y recuperación más rápida", costeBase: 5, crecimiento: 1.65, max: 10, diasBase: 45 },
};
function costeMejora(club, tipo) {
  const def = INSTALACIONES_DEF[tipo];
  const nivelAct = tipo === "estadio" ? club.estadio.nivel : club.instalaciones[tipo].nivel;
  return +(def.costeBase * Math.pow(def.crecimiento, nivelAct - 1) * factorNivelDinero(club)).toFixed(1);
}
function diasObra(club, tipo) {
  const def = INSTALACIONES_DEF[tipo];
  const nivelAct = tipo === "estadio" ? club.estadio.nivel : club.instalaciones[tipo].nivel;
  return Math.round(def.diasBase * (1 + (nivelAct - 1) * 0.15));
}
function factorNivelDinero(club) { return [0, 1, 0.45, 0.18, 0.07, 0.03][club.nivel]; }

function mejorarInstalacion(clubId, tipo) {
  const c = JG.clubes[clubId];
  if (!c) return { ok: false, msg: "Club no encontrado" };
  // ¿obra en curso del mismo tipo?
  if (c.obras.some(o => o.tipo === tipo)) return { ok: false, msg: "Ya hay una obra en curso de este tipo." };
  const nivelAct = tipo === "estadio" ? c.estadio.nivel : c.instalaciones[tipo].nivel;
  if (nivelAct >= INSTALACIONES_DEF[tipo].max) return { ok: false, msg: INSTALACIONES_DEF[tipo].nombre + " ya está al máximo." };
  const coste = costeMejora(c, tipo);
  if (c.dinero < coste) return { ok: false, msg: "No tienes dinero: cuesta " + fmtM(coste) + "." };
  const dias = diasObra(c, tipo);
  registrarMovimiento(c, "Obra: " + INSTALACIONES_DEF[tipo].nombre + " nv." + (nivelAct + 1), -coste, "instalaciones");
  c.obras.push({ tipo, nivelFinal: nivelAct + 1, diasRestantes: dias, diasTotal: dias });
  return { ok: true, msg: "Obra iniciada: " + INSTALACIONES_DEF[tipo].nombre + " al nivel " + (nivelAct + 1) + " en " + dias + " días (" + fmtM(coste) + ")." };
}
function avanzarObras() {
  for (const c of Object.values(JG.clubes)) {
    for (const o of c.obras.slice()) {
      o.diasRestantes--;
      if (o.diasRestantes <= 0) {
        if (o.tipo === "estadio") {
          c.estadio.nivel = o.nivelFinal;
          c.estadio.aforo += 5000;
        } else {
          c.instalaciones[o.tipo].nivel = o.nivelFinal;
        }
        c.obras = c.obras.filter(x => x !== o);
        if (c.esUsuario) {
          JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Obra terminada", texto: INSTALACIONES_DEF[o.tipo].nombre + " ha alcanzado el nivel " + o.nivelFinal + "." });
        }
      }
    }
  }
}

// ============================================================
// MERCADO (paginación, filtros, orden, sin propios ni canteranos)
// ============================================================
function jugadoresLibres() {
  return Object.values(JG.jugadores).filter(j => j.clubId == null && j.edad >= 16 && j.edad <= 38);
}
function valorReal(j) {
  let v = j.valor;
  if (j.contrato <= DIAS_ANIO * 0.5) v *= 0.55;
  else if (j.contrato <= DIAS_ANIO * 1.5) v *= 0.8;
  if (j.edad >= 32) v *= 0.6;
  else if (j.edad <= 21) v *= 1.15;
  return +v.toFixed(2);
}
function presupuestoDisponible(club) { return Math.max(0, Math.min(club.presupuestoFichajes, club.dinero)); }
function enVentanaFichajes() {
  const dia = JG.dia;
  return dia <= 30 || (dia >= 180 && dia <= 225);   // ago y enero
}

// v1.4: agentes libres REALES de inicio de temporada 2026/27 (50 jugadores
// verificados sin equipo en ago-sep 2026). Sin jugadores inventados.
function generarLibresIniciales() {
  const libres = [];
  for (const [nombre, edad, pos, media, valorM, sueldoPide, posAlt] of LIBRES_2026) {
    const j = nuevoJugador({
      nombre, edad, pos, media, valor: valorM,
      sueldo: 0, contrato: 0, clausula: 0, clubId: null,
      posicionesAlt: posAlt || [],
    });
    j.sueldoPide = sueldoPide;
    libres.push(j);
  }
  return libres;
}

// ---- oferta del usuario (respeta sueldo/años pactados) ----
function ofertaUsuarioAJugador(jugadorId, importe, sueldoOfrecido, anios, paraFilial) {
  // v2.2 D7: la oferta al club y el contrato con el jugador van POR SEPARADO.
  // 1) Aquí se negocia SOLO con el club. 2) Al aceptar, la negociación del
  // contrato aparece en la pestaña Ofertas. Sin acuerdo: cooldown 7 días.
  const comprador = paraFilial && JG.clubes[JG.clubUsuario].filialId
    ? JG.clubes[JG.clubes[JG.clubUsuario].filialId]
    : JG.clubes[JG.clubUsuario];
  const j = JG.jugadores[jugadorId];
  if (!j || !comprador) return { ok: false, msg: "Datos inválidos." };
  if (j.clubId === comprador.id) return { ok: false, msg: "El jugador ya juega en ese equipo." };
  if (!enVentanaFichajes()) return { ok: false, msg: "El mercado está cerrado (ventanas: agosto y enero)." };
  const vendedor = j.clubId != null && j.clubId > 0 ? JG.clubes[j.clubId] : null;

  // ---- AGENTE LIBRE: negociar el sueldo directamente (convergente) ----
  if (!vendedor) {
    const neg = negDe(j);
    if (negEnCooldown(j)) return { ok: false, msg: negCooldownMsg(j) };
    if (sueldoOfrecido > margenSalarial(comprador)) {
      return { ok: false, msg: "No cabe en el presupuesto salarial: margen " + fmtM(margenSalarial(comprador)) + "/año." };
    }
    const resp = negociarLibre(j, comprador, sueldoOfrecido, anios);
    if (resp.estado === "acepta") {
      traspasoLibre(j, comprador, sueldoOfrecido, anios);
      neg.rondas = 0;
      return { ok: true, msg: j.nombre + " firma como agente libre por " + fmtM(sueldoOfrecido) + "/año durante " + anios + " año(s)." };
    }
    if (resp.estado === "rompe") return { ok: false, msg: resp.msg, roto: true };
    return { ok: false, msg: resp.msg, pide: resp.pide, estabilidad: resp.estabilidad, libre: true };
  }

  // ---- jugador con club: FASE 1, solo el club ----
  if (j.cedidoA != null) return { ok: false, msg: j.nombre + " está cedido: no se puede fichar en vigor de cesión." };
  const neg = negDe(j);
  // cláusula: pago directo (el jugador decide al instante)
  if (j.clausula > 0 && importe >= j.clausula) {
    if (importe > presupuestoDisponible(comprador)) {
      return { ok: false, msg: "La cláusula cuesta " + fmtM(j.clausula) + " y el presupuesto es " + fmtM(presupuestoDisponible(comprador)) + "." };
    }
    if (sueldoOfrecido < sueldoPide(j, comprador) * 0.95) {
      return { ok: false, msg: j.nombre + " escuchará ofertas con " + fmtM(sueldoPide(j, comprador)) + "/año o más." };
    }
    ejecutarTraspaso(vendedor, comprador, j, j.clausula, { sueldo: sueldoOfrecido, anios });
    return { ok: true, msg: "Cláusula de " + fmtM(j.clausula) + " abonada: " + j.nombre + " firma por " + fmtM(sueldoOfrecido) + "/año (" + anios + " años)." };
  }
  if (importe > presupuestoDisponible(comprador)) {
    return { ok: false, msg: "No tienes presupuesto: disponible " + fmtM(presupuestoDisponible(comprador)) + "." };
  }
  const resp = negociarConClub(j, vendedor, comprador, importe);
  if (resp.estado === "cooldown") return { ok: false, msg: resp.msg, cooldown: true };
  if (resp.estado === "ya-club-aceptado") {
    return { ok: false, msg: resp.msg, faseJugador: true };
  }
  if (resp.estado === "rompe") return { ok: false, msg: resp.msg, roto: true };
  if (resp.estado === "acepta") return { ok: true, msg: resp.msg, faseJugador: true };
  // contraoferta del club
  return { ok: false, msg: resp.msg, contra: resp.pide, estabilidad: Math.round(resp.estabilidad) };
}
function negCooldownMsg(j) {
  return "No podrás volver a negociar por " + j.nombre + " hasta dentro de " + diasCooldown(j) + " día(s).";
}

function traspasoLibre(j, club, sueldo, anios) {
  prensaFichaje(j, 0, club.esUsuario);   // v2.3: expectación de la afición
  try { rumorFichajeReal(j.id); cerrarFiltracion(j.id, "fichaje"); } catch (e) {}   // v2.8
  j.clubId = club.id;
  j.sueldo = sueldo != null ? sueldo : Math.max(j.sueldo, (j.sueldoPide || 1) * 0.9);
  j.contrato = (anios != null ? anios : rndInt(1, 3)) * DIAS_ANIO;
  club.plantilla.push(j.id);
  JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: j.id,
    de: "Agente libre", a: club.id, coste: 0, tipo: "libre" });
  if (club.esUsuario || (club.filialId != null && JG.clubes[club.filialId] && JG.clubes[club.filialId].esUsuario)) {
    JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Fichaje libre", texto: j.nombre + " (" + POS_NOMBRE[j.pos] + ", media " + j.mediaBase + ") firma por el " + club.nombre + "." });
  }
}

function ejecutarTraspaso(vendedor, comprador, jugador, coste, condiciones) {
  if (vendedor.id === comprador.id) return;   // guard: mismo club
  prensaFichaje(jugador, coste, comprador.esUsuario);   // v2.3: prensa
  try { rumorFichajeReal(jugador.id); cerrarFiltracion(jugador.id, "fichaje"); } catch (e) {}   // v2.8
  vendedor.plantilla = vendedor.plantilla.filter(id => id !== jugador.id);
  comprador.plantilla.push(jugador.id);
  jugador.clubId = comprador.id;
  jugador.sueldo = condiciones && condiciones.sueldo != null ? condiciones.sueldo
    : sueldoDesdeMedia(jugador.mediaBase, comprador.nivel, false) * 1.1;
  jugador.contrato = condiciones && condiciones.anios != null ? condiciones.anios * DIAS_ANIO
    : rndInt(3, 5) * DIAS_ANIO;
  jugador.cedidoA = null; jugador.cedidoDe = null;
  registrarMovimiento(comprador, "Fichaje de " + jugador.nombre, -coste, "fichajes");
  registrarMovimiento(vendedor, "Venta de " + jugador.nombre, coste, "ventas");
  comprador.presupuestoFichajes = Math.max(0, +(comprador.presupuestoFichajes - coste).toFixed(2));
  JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: jugador.id,
    de: vendedor.id, a: comprador.id, coste, tipo: "traspaso" });
  // si el club del usuario compra para el filial, lo notifica
  if (comprador.filialDe && JG.clubes[JG.clubUsuario] && JG.clubes[JG.clubUsuario].nombre === comprador.filialDe) {
    JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Refuerzo para el filial", texto: jugador.nombre + " ficha por el " + comprador.nombre + " por " + fmtM(coste) + "." });
  }
}

// ---- cesiones ----
function cederJugador(clubUsuarioId, jugadorId, clubDestinoId) {
  // v2.1: el destino evalúa la cesión y paga un coste negociable
  return cederJugadorNegociado(clubUsuarioId, jugadorId, clubDestinoId);
}
function listarClubesParaCesion(jugadorId) {
  const c = JG.clubes[JG.clubUsuario];
  const j = JG.jugadores[jugadorId];
  if (!c || !j) return [];
  return Object.values(JG.clubes).filter(x =>
    !x.esUsuario && x.id !== c.id && x.nivel >= c.nivel - 1 && x.nivel <= c.nivel &&
    x.plantilla.length < 26 && x.filialDe !== c.nombre);
}

// ---- IA de mercado ----
function iaFichajes() {
  if (!enVentanaFichajes()) return;
  const clubes = Object.values(JG.clubes).filter(c => !c.esUsuario);
  for (const club of clubes) {
    if (Math.random() > 0.05) continue;
    try { iaRefuerzo(club); } catch (e) { /* robustez */ }
  }
  // relleno de emergencia: clubes IA por debajo de 14 jugadores
  for (const club of clubes) {
    if (club.plantilla.length < 14) {
      try { rellenarPlantilla(club, 16); } catch (e) {}
    }
  }
}
function analizarNecesidades(club) {
  const ideal = { POR: 2, LD: 2.5, DFC: 3, LI: 2.5, MCD: 1.5, MC: 2.5, MP: 1.5, EI: 2, ED: 2, DC: 2 };
  let peor = null, gap = 0.3;
  for (const pos of POSICIONES) {
    const js = club.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.pos === pos && j.cedidoA == null);
    let gapPos = ideal[pos] - js.length;
    const mejor = js.sort((a, b) => b.mediaBase - a.mediaBase)[0];
    if (mejor && mejor.mediaBase < club.fuerza - 7) gapPos += 0.6;
    if (js.filter(x => x.edad >= 33).length >= 2) gapPos += 0.3;
    if (js.filter(x => x.contrato <= 60).length >= 2) gapPos += 0.3;
    if (gapPos > gap) { gap = gapPos; peor = pos; }
  }
  return peor ? { pos: peor } : null;
}
function iaRefuerzo(club) {
  const necesidad = analizarNecesidades(club);
  if (!necesidad) return;
  const pos = necesidad.pos;
  const libres = jugadoresLibres().filter(j => j.pos === pos && j.mediaBase <= club.fuerza + 3);
  if (libres.length && Math.random() < 0.6) {
    const cand = libres.sort((a, b) => b.mediaBase - a.mediaBase)[0];
    const sueldoPide = cand.sueldoPide || sueldoDesdeMedia(cand.mediaBase, club.nivel, false);
    if (sueldoPide * 1.1 < margenSalarial(club) + cand.sueldo) {
      traspasoLibre(cand, club, sueldoPide, rndInt(1, 3));
      return;
    }
  }
  const objetivo = Object.values(JG.jugadores).filter(j =>
    j.clubId != null && j.clubId > 0 && j.clubId !== club.id && j.pos === pos &&
    j.cedidoA == null && !j.canterano &&
    (j.transferible || j.contrato <= DIAS_ANIO * 0.5) &&
    j.mediaBase <= club.fuerza + 4 && j.mediaBase >= club.fuerza - 8 &&
    valorReal(j) <= presupuestoDisponible(club)
  ).sort((a, b) => b.mediaBase - a.mediaBase)[0];
  if (!objetivo) return;
  const vendedor = JG.clubes[objetivo.clubId];
  if (!vendedor) return;
  const oferta = +(valorReal(objetivo) * rnd(0.85, 1.1)).toFixed(2);
  if (oferta > presupuestoDisponible(club)) return;
  if (vendedor.esUsuario) {
    registrarOfertaRecibida(vendedor, club, objetivo, oferta);
    return;
  }
  if (vendedor.plantilla.length <= 16 && !vendedor.esUsuario) return;  // no vaciar plantillas
  if (decisionVendedor(vendedor, club, objetivo, oferta)) {
    ejecutarTraspaso(vendedor, club, objetivo, oferta, { sueldo: null, anios: null });
  }
}
function decisionVendedor(vendedor, comprador, jugador, oferta) {
  const valor = valorReal(jugador);
  let umbral = valor * 1.05;
  if (jugador.transferible) umbral *= 0.85;
  if (vendedor.nivel > comprador.nivel) umbral = Infinity;
  if (vendedor.nivel < comprador.nivel) umbral *= 1.25;
  if (jugador.mediaBase >= vendedor.fuerza + 4) umbral *= 1.6;
  if (jugador.contrato <= DIAS_ANIO * 0.5) umbral *= 0.6;
  return oferta >= umbral;
}

// ---- bandeja de ofertas recibidas ----
function registrarOfertaRecibida(vendedorUsuario, compradorIA, jugador, importe) {
  // evitar spam: máx 1 oferta por jugador mientras haya una pendiente
  if (JG.ofertasRecibidas.some(o => o.jugador === jugador.id && o.estado === "pendiente")) return;
  JG.ofertasRecibidas.push({
    id: CONT._tid++, dia: JG.dia, temporada: JG.temporada,
    clubComprador: compradorIA.id, jugador: jugador.id, importe,
    estado: "pendiente", expira: JG.dia + 30,
  });
  JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Oferta por " + jugador.nombre,
    texto: compradorIA.nombre + " ofrece " + fmtM(importe) + " por " + jugador.nombre + ". Revisa la bandeja de ofertas." });
}
function iaOfertasAUsuario() {
  const c = JG.clubes[JG.clubUsuario];
  if (!c || !enVentanaFichajes()) return;
  const candidatos = c.plantilla.map(id => JG.jugadores[id]).filter(j =>
    j && j.cedidoA == null && (j.transferible || j.contrato <= DIAS_ANIO * 0.75));
  if (!candidatos.length) return;
  const interesados = Object.values(JG.clubes).filter(x =>
    !x.esUsuario && x.id !== c.id && Math.abs(x.nivel - c.nivel) <= 1 && !x.filialDe);
  if (!interesados.length) return;
  const comprador = pick(interesados);
  const objetivo = pick(candidatos);
  const oferta = +(valorReal(objetivo) * rnd(0.9, 1.5)).toFixed(2);
  if (oferta > presupuestoDisponible(comprador)) return;
  registrarOfertaRecibida(c, comprador, objetivo, oferta);
}
function responderOferta(idOferta, aceptar) {
  const of = JG.ofertasRecibidas.find(o => o.id === idOferta);
  if (!of || of.estado !== "pendiente") return { ok: false, msg: "La oferta ya no está disponible." };
  const jugador = JG.jugadores[of.jugador];
  const vendedor = JG.clubes[JG.clubUsuario];
  const comprador = JG.clubes[of.clubComprador];
  if (!jugador || !comprador || jugador.clubId !== vendedor.id) {
    of.estado = "caducada";
    return { ok: false, msg: "La oferta ha caducado." };
  }
  if (aceptar) {
    of.estado = "aceptada";
    ejecutarTraspaso(vendedor, comprador, jugador, of.importe, { sueldo: null, anios: null });
    return { ok: true, msg: jugador.nombre + " vendido a " + comprador.nombre + " por " + fmtM(of.importe) + "." };
  }
  of.estado = "rechazada";
  // efecto moral leve
  jugador.moral = clamp(jugador.moral - 0.3, 0, 10);
  return { ok: true, msg: "Oferta rechazada. " + jugador.nombre + " sigue en el club." };
}
function iaCesiones() {
  const clubes = Object.values(JG.clubes).filter(c => !c.esUsuario);
  for (const c of clubes) {
    if (Math.random() > 0.12 || c.plantilla.length <= 18) continue;
    const cedibles = c.plantilla.map(id => JG.jugadores[id]).filter(j =>
      j && j.edad <= 21 && j.pj < 3 && j.mediaBase < c.fuerza && j.cedidoA == null);
    if (!cedibles.length) continue;
    const j = pick(cedibles);
    const destinos = Object.values(JG.clubes).filter(x =>
      !x.esUsuario && x.id !== c.id && x.nivel >= c.nivel - 1 && x.nivel <= c.nivel && x.plantilla.length < 24);
    if (!destinos.length) continue;
    const d = pick(destinos);
    c.plantilla = c.plantilla.filter(id => id !== j.id);
    d.plantilla.push(j.id);
    j.cedidoA = d.id; j.cedidoDe = c.id; j.clubId = d.id;
    JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: j.id,
      de: c.id, a: d.id, coste: 0, tipo: "cesion" });
  }
}

// ============================================================
// OJEADORE (feedback usuario): buscar jugadores para la cantera
// ============================================================
// Cada club tiene un equipo de ojeo (nivel 1-5). El usuario puede
// lanzar búsquedas por zona y posición; el ojeador encuentra
// jóvenes "año cero" (14-16 años) con potencial estimado según su
// nivel. Contratarlos cuesta una prima de formación.
function nivelOjeadores(club) {
  if (club._ojeadores == null) {
    club._ojeadores = clamp(Math.round(club.instalaciones.cantera.nivel / 2), 1, 5);
  }
  return club._ojeadores;
}
function buscarCanterano(clubUsuarioId, zona, posicion) {
  const c = JG.clubes[clubUsuarioId];
  if (!c) return { ok: false, msg: "Club no encontrado." };
  if (c.cantera.length >= 22) return { ok: false, msg: "La cantera está completa (máx. 22)." };
  // v2.1 A14: solo UNA búsqueda en curso; el informe tarda días
  if (c._busquedaEnCurso && c._busquedaEnCurso.hasta > JG.dia) {
    return { ok: false, msg: "Los ojeadores ya están rastreando " + c._busquedaEnCurso.zona + ": informe el " + fechaTexto(c._busquedaEnCurso.hasta) + "." };
  }
  const nivelOjo = nivelOjeadores(c);
  const coste = +(0.1 + nivelOjo * 0.08).toFixed(2);
  if (c.dinero < coste) return { ok: false, msg: "La búsqueda cuesta " + fmtM(coste) + " y no hay caja." };
  registrarMovimiento(c, "Ojeadores: búsqueda en " + zona, -coste, "ojeadores");
  // v2.1: la búsqueda tarda 3-6 días; el resultado llega como noticia
  c._busquedaEnCurso = { zona, posicion, hasta: JG.dia + rndInt(3, 6), nivelOjo };
  return { ok: true, pendiente: true, msg: "Los ojeadores se dispersan por " + zona + ". Volverán con el informe dentro de unos días." };
}
// resolver la búsqueda pendiente cuando llega el día (llamado desde avanzarDia)
function resolverBusquedaOjeadores() {
  const c = JG.clubes[JG.clubUsuario];
  if (!c || !c._busquedaEnCurso) return;
  const b = c._busquedaEnCurso;
  if (JG.dia < b.hasta) return;
  c._busquedaEnCurso = null;
  const nivelOjo = b.nivelOjo;
  // probabilidad de éxito según nivel
  if (Math.random() > 0.35 + nivelOjo * 0.11) {
    JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🔎 Informe de ojeadores", texto: "No han encontrado nada interesante en " + b.zona + " esta vez." });
    JG.informeOjeador = { msg: "Los ojeadores no han encontrado nada interesante en " + b.zona + " esta vez.", datos: null };
    if (typeof UI !== "undefined") UI.informeOjeador = JG.informeOjeador;
    return;
  }
  const zona = b.zona, posicion = b.posicion;
  const edad = rndInt(14, 16);
  const zonasBonus = {
    "Cataluña": 1, "Madrid": 1, "Andalucía": 1, "País Vasco": 1.2, "Galicia": 0.9,
    "C. Valenciana": 1, "Canarias": 1.1, "Extranjero": 1.3,
  };
  const bonusZona = zonasBonus[zona] || 1;
  const pos = posicion === "CUALQUIERA" ? pick(POSICIONES) : posicion;
  const media = clamp(c.fuerza - rndInt(12, 22) - (16 - edad) * 2, 34, 62);
  // potencial real oculto; el informe lo ESTIMA con margen de error
  const potencialReal = Math.round(clamp(media + rnd(6, 20) * bonusZona + nivelOjo * 0.8, media + 5, 92));
  const error = Math.max(2, 14 - nivelOjo * 2);
  const potencialEstimado = Math.round(clamp(potencialReal + rnd(-error, error), 55, 92));
  // v2.1: el joven NO pertenece al club hasta pagar la prima de formación
  const j = nuevoJugador({
    nombre: nombreAleatorio(), pos, media: Math.round(media), edad,
    valor: 0.05, sueldo: 0.01, contrato: -1, clubId: null, canterano: true,
    potencial: potencialReal,
  });
  // informe del ojeador (no se añade aún: el usuario decide)
  const encontrado = {
    id: j.id, nombre: j.nombre, pos, edad, media: j.mediaBase,
    potencialEstimado, zona, costeFichaje: +(0.15 + potencialEstimado * 0.012).toFixed(2),
  };
  const msg = "Los ojeadores han visto a un joven en " + zona + ": " + j.nombre + " (" + edad + " años, " + POS_NOMBRE[pos] + ").";
  JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🔎 ¡Hallazgo de los ojeadores!", texto: msg + " Puedes ficharlo desde la pestaña Cantera." });
  JG.informeOjeador = { msg, datos: encontrado, dia: JG.dia };
  if (typeof UI !== "undefined") UI.informeOjeador = JG.informeOjeador;
}
function ficharCanteranoEncontrado(clubUsuarioId, informeId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[informeId];
  if (!c || !j) return { ok: false, msg: "El informe ha caducado." };
  // v2.1: caduca si el informe tiene más de 30 días o el joven ya fichó
  const inf = JG.informeOjeador;
  if (inf && inf.dia != null && JG.dia - inf.dia > 30) return { ok: false, msg: "El informe ha caducado: han pasado " + (JG.dia - inf.dia) + " días." };
  if (j.clubId != null) return { ok: false, msg: "El informe ha caducado." };
  if (c.cantera.length >= 22) return { ok: false, msg: "La cantera está completa." };
  const coste = +(0.15 + j.potencial * 0.012).toFixed(2);
  if (c.dinero < coste) return { ok: false, msg: "La prima de formación cuesta " + fmtM(coste) + "." };
  registrarMovimiento(c, "Prima de formación: " + j.nombre, -coste, "cantera");
  c.cantera.push(j.id);
  j.clubId = c.id;
  j.canterano = true;
  j.contrato = -1;
  return { ok: true, msg: j.nombre + " se incorpora a la cantera por " + fmtM(coste) + " de prima de formación." };
}

// ============================================================
// CANTERA: generación periódica y promoción
// ============================================================
function eventoCantera() {
  for (const c of Object.values(JG.clubes)) {
    const maxCanteranos = 12 + Math.round(c.instalaciones.cantera.nivel / 2);
    if (c.cantera.length < maxCanteranos && Math.random() < 0.5) {
      const edad = rndInt(14, 16);
      const pos = pick(POSICIONES);
      const media = clamp(c.fuerza - rndInt(10, 20) - (17 - edad) * 2, 35, 66);
      const j = nuevoJugador({
        pos, media: Math.round(media), edad, valor: 0.05, sueldo: 0.01, contrato: -1,
        clubId: c.id, canterano: true,
        potencial: Math.round(clamp(media + rnd(4, 14) + c.instalaciones.cantera.nivel * 0.6, media + 4, 92)),
      });
      c.cantera.push(j.id);
    }
  }
}

// ============================================================
// COPA DEL REY (días fijos por ronda, con byes)
// ============================================================
const COPA_FASES = [
  { nombre: "1ª eliminatoria", dia: 40 },
  { nombre: "2ª eliminatoria", dia: 62 },
  { nombre: "Dieciseisavos", dia: 92 },
  { nombre: "Octavos de final", dia: 130 },
  { nombre: "Cuartos de final", dia: 175 },
  { nombre: "Semifinales", dia: 215 },
  { nombre: "Final", dia: 260 },
];
function iniciarCopa() {
  const l1 = Object.values(JG.clubes).filter(c => c.comp === "L1" && !c.filialDe);
  const l2 = Object.values(JG.clubes).filter(c => c.comp === "L2" && !c.filialDe);
  const r1 = Object.values(JG.clubes).filter(c => (c.comp === "R1G1" || c.comp === "R1G2") && !c.filialDe)
    .sort((a, b) => b.fuerza - a.fuerza).slice(0, 14);
  const participantes = [...l1, ...l2, ...r1];
  for (let i = participantes.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [participantes[i], participantes[j]] = [participantes[j], participantes[i]];
  }
  const cruces = [];
  for (let i = 0; i + 1 < participantes.length; i += 2) cruces.push([participantes[i].id, participantes[i + 1].id]);
  JG.copa = { temporada: JG.temporada, fase: 0, cruces, historial: [] };
}
// v2.3: goleador plausible para los goles de prórroga de copa
function goleadorDe(partido, clubId) {
  const golPrev = partido.eventos.find(e => e.tipo === "gol" && e.club === clubId && e.jug != null);
  if (golPrev) return golPrev.jug;
  const c = JG.clubes[clubId];
  if (!c) return null;
  const dels = c.plantilla.map(id => JG.jugadores[id]).filter(j => j && j.cedidoA == null && (j.pos === "DC" || j.pos === "EI" || j.pos === "ED"));
  return dels.length ? pick(dels).id : c.plantilla[0];
}
function jugarCopaSiToca() {
  if (!JG.copa) return;
  const fase = COPA_FASES[JG.copa.fase];
  if (!fase || JG.dia !== fase.dia) return;
  const resultados = [];
  for (const cruce of JG.copa.cruces) {
    const c = JG.clubes[cruce[0]], f = cruce[1] != null ? JG.clubes[cruce[1]] : null;
    if (!f) { resultados.push({ casa: c.id, fuera: null, gC: null, gF: null, ganador: c.id, det: " (bye)" }); continue; }
    const partido = simularPartido(c, f, "COPA", fase.nombre, true);
    let ganador = partido.gC > partido.gF ? c.id : partido.gF > partido.gC ? f.id : null;
    let det = "";
    if (ganador === null) {
      const gPrC = poisson(0.35), gPrF = poisson(0.35);
      if (gPrC !== gPrF) {
        ganador = gPrC > gPrF ? c.id : f.id; det = " (prórroga)";
        partido.gC += gPrC; partido.gF += gPrF;
        // v2.3: los goles de prórroga también van a la crónica (min 91-120)
        for (let g = 0; g < gPrC; g++) partido.eventos.push({ tipo: "gol", min: rndInt(91, 120), jug: goleadorDe(partido, c.id), asist: null, club: c.id, esCasa: true, xg: 0.15, tipoDisparo: "cabeza", prorroga: true });
        for (let g = 0; g < gPrF; g++) partido.eventos.push({ tipo: "gol", min: rndInt(91, 120), jug: goleadorDe(partido, f.id), asist: null, club: f.id, esCasa: false, xg: 0.15, tipoDisparo: "cabeza", prorroga: true });
      }
      else {
        ganador = Math.random() < (0.5 + (fuerzaOnce(c, null, true) - fuerzaOnce(f, null, false)) * 0.005) ? c.id : f.id;
        det = " (penaltis)";
      }
    }
    resultados.push({ casa: c.id, fuera: f.id, gC: partido.gC, gF: partido.gF, ganador, det });
  }
  JG.copa.historial.push({ fase: fase.nombre, resultados });
  const clasificados = resultados.map(r => r.ganador);
  if (clasificados.length === 1) {
    const campeon = JG.clubes[clasificados[0]];
    campeon.palmares.push({ temporada: JG.temporada, titulo: "Copa del Rey" });
    JG.copa.campeon = campeon.id;
    registrarMovimiento(campeon, "Premio: campeón de Copa", 12, "copa");
    JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🏆 " + campeon.nombre + ", campeón de Copa",
      texto: campeon.nombre + " ha ganado la Copa del Rey de la temporada " + nombreTemporada(JG.temporada) + "." });
    JG.supercopaPendiente = true;
  } else {
    const nuevosCruces = [];
    for (let i = 0; i + 1 < clasificados.length; i += 2) nuevosCruces.push([clasificados[i], clasificados[i + 1]]);
    if (clasificados.length % 2 === 1) nuevosCruces.push([clasificados[clasificados.length - 1], null]);
    JG.copa.cruces = nuevosCruces;
    JG.copa.fase++;
  }
  for (const id of clasificados) {
    if (id != null && JG.clubes[id]) registrarMovimiento(JG.clubes[id], "Premio ronda de Copa", 0.8, "copa");
  }
}
function jugarSupercopaSiToca() {
  if (!JG.supercopaPendiente || JG.dia !== 285) return;
  const campeonLiga = JG.campeonLiga ? JG.clubes[JG.campeonLiga] : null;
  const campeonCopa = JG.copa && JG.copa.campeon ? JG.clubes[JG.copa.campeon] : null;
  let A = campeonLiga, B = campeonCopa;
  if (!A || !B) { JG.supercopaPendiente = false; return; }
  if (A.id === B.id) {
    B = JG.clubes[JG.subcampeonLiga];
    if (!B) { JG.supercopaPendiente = false; return; }
  }
  const p = simularPartido(A, B, "SUPERCOPA", "Supercopa", true);
  let ganador = p.gC > p.gF ? A : p.gF > p.gC ? B : null;
  if (!ganador) {
    const gPr = [poisson(0.35), poisson(0.35)];
    ganador = gPr[0] !== gPr[1] ? (gPr[0] > gPr[1] ? A : B) : (Math.random() < 0.5 ? A : B);
  }
  ganador.palmares.push({ temporada: JG.temporada, titulo: "Supercopa de España" });
  registrarMovimiento(ganador, "Premio Supercopa", 8, "copa");
  JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🏆 " + ganador.nombre + ", campeón de la Supercopa", texto: ganador.nombre + " gana la Supercopa de España " + nombreTemporada(JG.temporada) + "." });
  JG.supercopaPendiente = false;
  JG.supercopa = { a: A.id, b: B.id, ganador: ganador.id };
}

// ============================================================
// FIN DE TEMPORADA
// ============================================================
const DIAS_TEMPORADA = 300;
function clasificacion(compId) {
  const t = JG.tablas[compId];
  if (!t) return [];
  return Object.values(t).sort((a, b) =>
    b.pts - a.pts || (b.gf - b.gc) - (a.gf - a.gc) || b.gf - a.gf || a.nombre.localeCompare(b.nombre));
}
function playoffEliminar(pares) {
  const ganadores = [];
  for (const [aId, bId] of pares) {
    const A = JG.clubes[aId], B = JG.clubes[bId];
    if (!A || !B) { if (A) ganadores.push(aId); else if (B) ganadores.push(bId); continue; }
    const ida = simularPartido(A, B, "PLAYOFF", "Semifinal ida", true);
    const vuelta = simularPartido(B, A, "PLAYOFF", "Semifinal vuelta", true);
    const golA = ida.gC + vuelta.gF, golB = ida.gF + vuelta.gC;
    let ganador = golA > golB ? aId : golB > golA ? bId : null, det = "";
    if (ganador === null) {
      const gPrA = poisson(0.3), gPrB = poisson(0.35);
      if (gPrA !== gPrB) { ganador = gPrA > gPrB ? aId : bId; det = " (prórroga)"; }
      else { ganador = Math.random() < 0.5 ? aId : bId; det = " (penaltis)"; }
    }
    JG.resultadosPlayoff.push({ a: aId, b: bId, ida: [ida.gC, ida.gF], vuelta: [vuelta.gC, vuelta.gF], ganador, det });
    ganadores.push(ganador);
  }
  return ganadores;
}
function playoffTorneo(candidatos, nGanadores) {
  let ronda = candidatos.filter(c => c != null);
  let guard = 0;
  while (ronda.length > nGanadores && guard++ < 10) {
    const pares = [];
    for (let i = 0; i + 1 < ronda.length; i += 2) pares.push([ronda[i], ronda[i + 1]]);
    const gan = playoffEliminar(pares);
    if (ronda.length % 2 === 1) gan.push(ronda[ronda.length - 1]);
    ronda = gan;
  }
  return ronda.slice(0, nGanadores);
}

function finDeTemporada() {
  const resumen = { temporada: JG.temporada, movimientos: [], titulos: [], variaciones: [], premios: null };
  evolucionPeriodistas();   // v2.7: la prensa también vive el verano
  rumoresFinTemporada();    // v2.8: el mercado de rumores se renueva
  // higiene de plantillas: sin duplicados dentro de un mismo club
  for (const c of Object.values(JG.clubes)) {
    const vistos = new Set();
    c.plantilla = c.plantilla.filter(id => {
      if (vistos.has(id)) return false;
      vistos.add(id);
      return true;
    });
  }
  for (const comp of COMPETICIONES) {
    const orden = clasificacion(comp.id);
    if (orden.length) {
      resumen.titulos.push({ comp: comp.id, campeon: orden[0].id, nombre: orden[0].nombre });
      const club = JG.clubes[orden[0].id];
      const nombreTitulo = comp.id === "L1" ? "Liga EA Sports" : comp.id === "L2" ? "Liga Hypermotion" : comp.nombre;
      club.palmares.push({ temporada: JG.temporada, titulo: nombreTitulo });
    }
  }
  JG.campeonLiga = clasificacion("L1")[0] ? clasificacion("L1")[0].id : null;
  JG.subcampeonLiga = clasificacion("L1")[1] ? clasificacion("L1")[1].id : null;
  resumen.premios = premiosIndividuales();
  JG.resultadosPlayoff = [];

  const ordenL1 = clasificacion("L1"), ordenL2 = clasificacion("L2");
  const desciendenL1 = ordenL1.slice(-3).map(e => e.id);
  const subenAL1 = ordenL2.slice(0, 2).map(e => e.id).concat(playoffTorneo(ordenL2.slice(2, 6).map(e => e.id), 1));
  const subenAL1Set = new Set(subenAL1.filter(x => x != null));
  const desciendenL2 = ordenL2.slice(-4).map(e => e.id).filter(id => !subenAL1Set.has(id));
  const subenAL2 = [];
  for (const g of ["R1G1","R1G2"]) {
    const noFil = clasificacion(g).filter(e => !JG.clubes[e.id].filialDe);
    subenAL2.push((noFil[0] || clasificacion(g)[0]).id);
  }
  const playoffR1 = [];
  for (const g of ["R1G1","R1G2"]) playoffR1.push(...clasificacion(g).filter(e => !JG.clubes[e.id].filialDe).slice(1, 5).map(e => e.id));
  subenAL2.push(...playoffTorneo(playoffR1, 2));
  const subenAL2Set = new Set(subenAL2.filter(x => x != null));
  const desciendenR1 = [];
  for (const g of ["R1G1","R1G2"]) desciendenR1.push(...clasificacion(g).slice(-4).map(e => e.id).filter(id => !subenAL2Set.has(id)));
  const subenAR1 = [];
  for (const g of ["R2G1","R2G2","R2G3","R2G4","R2G5"]) {
    const noFil = clasificacion(g).filter(e => !JG.clubes[e.id].filialDe);
    subenAR1.push((noFil[0] || clasificacion(g)[0]).id);
  }
  const playoffR2 = [];
  for (const g of ["R2G1","R2G2","R2G3","R2G4","R2G5"]) playoffR2.push(...clasificacion(g).filter(e => !JG.clubes[e.id].filialDe).slice(1, 5).map(e => e.id));
  subenAR1.push(...playoffTorneo(playoffR2, 3));

  const yaMovidos = new Set();
  const mover = (ids, destino, etiqueta) => {
    for (const id of ids) {
      if (id == null || yaMovidos.has(id)) continue;
      const c = JG.clubes[id];
      if (!c) continue;
      yaMovidos.add(id);
      resumen.movimientos.push({ id, nombre: c.nombre, de: c.comp, a: destino, tipo: etiqueta });
      c.comp = destino;
      c.nivel = COMPETICIONES.find(x => x.id === destino).nivel;
    }
  };
  const repartirGeo = (ids, grupos, etiqueta) => {
    for (const id of ids) {
      if (id == null || yaMovidos.has(id)) continue;
      const c = JG.clubes[id];
      if (!c) continue;
      yaMovidos.add(id);
      let destino = grupos[0], mejor = -Infinity;
      for (const g of grupos) {
        const miembros = Object.values(JG.clubes).filter(x => x.comp === g);
        const score = miembros.filter(x => x.ccaa === c.ccaa).length * 3 - miembros.length * 0.5;
        if (score > mejor) { mejor = score; destino = g; }
      }
      resumen.movimientos.push({ id, nombre: c.nombre, de: c.comp, a: destino, tipo: etiqueta });
      c.comp = destino;
      c.nivel = COMPETICIONES.find(x => x.id === destino).nivel;
    }
  };
  mover(desciendenL1, "L2", "descenso");
  mover(subenAL1, "L1", "ascenso");
  mover(subenAL2, "L2", "ascenso");
  repartirGeo(desciendenL2, ["R1G1","R1G2"], "descenso");
  repartirGeo(subenAR1, ["R1G1","R1G2"], "ascenso");
  repartirGeo(desciendenR1, ["R2G1","R2G2","R2G3","R2G4","R2G5"], "descenso");

  reequilibrarLigas();

  // ---- envejecimiento único + evolución ----
  for (const j of Object.values(JG.jugadores)) {
    // cesiones: volver al dueño
    if (j.cedidoDe != null && j.cedidoDe > 0) {
      const dueno = JG.clubes[j.cedidoDe];
      const receptor = j.clubId != null && j.clubId > 0 ? JG.clubes[j.clubId] : null;
      if (receptor && receptor.id !== dueno.id) receptor.plantilla = receptor.plantilla.filter(id => id !== j.id);
      if (dueno) { dueno.plantilla.push(j.id); j.clubId = dueno.id; }
      j.cedidoA = null; j.cedidoDe = null;
    }
    if (j.historial) j.historial.push({ temporada: JG.temporada, club: j.clubId, media: j.mediaBase, pj: j.pj, goles: j.goles });
    const varFija = evolucionMedia(j);
    j.mediaBase = clamp(j.mediaBase + varFija, 40, Math.max(40, Math.min(95, j.potencial)));
    j.valor = valorDesdeMedia(j.mediaBase, j.edad);
    j.edad++;
    j.pj = 0; j.minutos = 0; j.goles = 0; j.asist = 0; j.tarjetasA = 0; j.tarjetasR = 0;
    j.notas = []; j.notaMedia = 0;
    j.energia = 100; j.forma = clamp(50 + rnd(-10, 10), 0, 100);
    j.lesionDias = 0; j.lesionTipo = null; j.sancionPartidos = 0;
    if (j.contrato > 0) j.contrato = Math.max(0, j.contrato);
    // fin de contrato
    if (j.contrato <= 0 && j.clubId != null && j.clubId > 0) {
      const c = JG.clubes[j.clubId];
      const enPlantilla = c && c.plantilla.includes(j.id);
      const perdidos = c ? c.plantilla.filter(id => JG.jugadores[id] && JG.jugadores[id].contrato <= 0).length : 0;
      const probRenovar = perdidos > 5 ? 0.85 : 0.6;   // si se queda sin plantilla, renueva casi todo
      if (c && !c.esUsuario && enPlantilla && Math.random() < probRenovar && j.mediaBase >= c.fuerza - 10) {
        j.contrato = rndInt(2, 4) * DIAS_ANIO;
      } else if (enPlantilla) {
        j.clubId = null; j.sueldo = 0; j.contrato = 0;
        j.cedidoA = null; j.cedidoDe = null;
        c.plantilla = c.plantilla.filter(id => id !== j.id);
      }
    }
    if (j.clubId == null && j.edad > 38) delete JG.jugadores[j.id];
  }

  // canteranos de 18: promoción o salida (clubes IA), aviso al usuario
  for (const c of Object.values(JG.clubes)) {
    for (const id of c.cantera.slice()) {
      const j = JG.jugadores[id];
      if (!j) { c.cantera = c.cantera.filter(x => x !== id); continue; }
      if (j.edad >= 18) {
        if (!c.esUsuario) {
          if (j.mediaBase >= c.fuerza - 12 || c.plantilla.length < 20) promoverCanterano(c, j, "plantilla");
          else liberarCanterano(c, j);
        } else {
          liberarCanterano(c, j);
          JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: j.nombre + " deja la cantera",
            texto: j.nombre + " cumplió 18 años sin ser promocionado y queda como agente libre." });
        }
      }
    }
  }
  // sanear clubes IA endeudados: VENDER (no liberar) hasta -5M€ como mucho,
  // respetando siempre un mínimo de 16 jugadores; después reponer con agentes
  // libres baratos si hiciera falta.
  for (const c of Object.values(JG.clubes)) {
    if (c.esUsuario) continue;
    let guard = 0;
    while (c.dinero < -5 && guard++ < 10 && c.plantilla.length > 16) {
      const vendible = c.plantilla.map(id => JG.jugadores[id])
        .filter(j => j && j.cedidoA == null && !j.cedidoDe)
        .sort((a, b) => b.valor - a.valor)[0];
      if (!vendible) break;
      const compradores = Object.values(JG.clubes).filter(x =>
        !x.esUsuario && x.id !== c.id && x.nivel <= c.nivel && x.dinero > 25 &&
        presupuestoDisponible(x) > valorReal(vendible) && x.plantilla.length < 26);
      if (compradores.length) {
        ejecutarTraspaso(c, compradores[0], vendible, valorReal(vendible), { sueldo: null, anios: 3 });
      } else {
        // sin comprador: bajar sueldo del caro (renovación a la baja)
        vendible.sueldo = +(vendible.sueldo * 0.5).toFixed(3);
        break;   // evitar bucles: una renovación a la baja por temporada
      }
    }
    // reponer si el saneamiento dejó la plantilla corta
    if (c.plantilla.length < 16) rellenarPlantilla(c, 17);
  }

  evaluarDirectivas(resumen);
  // relleno final de emergencia para TODOS los clubes (incluido el usuario)
  for (const c of Object.values(JG.clubes)) {
    if (c.plantilla.length < 15) {
      const antes = c.plantilla.length;
      rellenarPlantilla(c, 16);
      if (c.esUsuario && c.plantilla.length > antes) {
        JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Fichajes de urgencia",
          texto: "La plantilla quedó en " + antes + " jugadores tras el mercado de verano y el club ha incorporado " + (c.plantilla.length - antes) + " refuerzos de emergencia." });
      }
    }
  }
  JG.temporada++;
  iniciarTemporada();
  return resumen;
}

function premiosIndividuales() {
  const premios = { pichichi: null, mejorJoven: null, porComp: {} };
  const jugadores = Object.values(JG.jugadores).filter(j => j.pj >= 10);
  const goleadores = jugadores.slice().sort((a, b) => b.goles - a.goles);
  if (goleadores.length) premios.pichichi = { id: goleadores[0].id, nombre: goleadores[0].nombre, goles: goleadores[0].goles };
  const jovenes = jugadores.filter(j => j.edad <= 21).sort((a, b) => b.notaMedia - a.notaMedia);
  if (jovenes.length) premios.mejorJoven = { id: jovenes[0].id, nombre: jovenes[0].nombre, nota: +jovenes[0].notaMedia.toFixed(1) };
  for (const comp of COMPETICIONES) {
    const idsClub = new Set(Object.values(JG.clubes).filter(cl => cl.comp === comp.id).map(cl => cl.id));
    const g = jugadores.filter(j => j.clubId != null && idsClub.has(j.clubId))
      .sort((a, b) => b.goles - a.goles).slice(0, 3)
      .map(j => ({ id: j.id, nombre: j.nombre, goles: j.goles, club: j.clubId }));
    if (g.length) premios.porComp[comp.id] = g;
  }
  return premios;
}
function fijarObjetivos() {
  for (const c of Object.values(JG.clubes)) {
    const tam = clasificacion(c.comp).length || 20;
    const fuerzaRel = c.fuerza - (c.nivel === 1 ? 80 : c.nivel === 2 ? 66 : 59);
    let objetivo;
    if (fuerzaRel > 5) objetivo = { tipo: "titulo", texto: "luchar por el título", umbral: 3 };
    else if (fuerzaRel > 0) objetivo = { tipo: "arriba", texto: "clasificarse en la parte alta", umbral: Math.ceil(tam * 0.25) };
    else if (fuerzaRel > -5) objetivo = { tipo: "mitad", texto: "quedar en la mitad de la tabla", umbral: Math.ceil(tam * 0.55) };
    else objetivo = { tipo: "salvacion", texto: "mantener la categoría", umbral: tam - 3 };
    c.directiva.objetivo = objetivo;
  }
}
function evaluarDirectivas(resumen) {
  for (const c of Object.values(JG.clubes)) {
    const orden = clasificacion(c.comp);
    const pos = orden.findIndex(e => e.id === c.id) + 1;
    const obj = c.directiva.objetivo;
    if (!pos || !obj) continue;
    const cumplido = pos <= obj.umbral;
    if (c.esUsuario) {
      const delta = cumplido ? 10 + (obj.umbral - pos) : -(6 + (pos - obj.umbral) * 0.8);
      c.directiva.confianza = clamp(c.directiva.confianza + delta, 0, 100);
      if (c.directiva.confianza <= 20) {
        JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "⚠️ La directiva está muy molesta",
          texto: "El presidente " + c.directiva.presidente + " amenaza con destituirte si no mejoran los resultados." });
      }
    } else {
      c.reputacion = clamp(c.reputacion + (cumplido ? 3 : -4) + (pos === 1 ? 8 : 0), 5, 95);
    }
    resumen.variaciones.push({ id: c.id, nombre: c.nombre, pos, objetivo: obj.texto, cumplido, confianza: c.directiva.confianza });
  }
}

function gruposDeNivel(nivel) {
  if (nivel === 3) return ["R1G1","R1G2"];
  if (nivel === 4) return ["R2G1","R2G2","R2G3","R2G4","R2G5"];
  return null;
}
function reequilibrarLigas() {
  // ESTRATEGIA POR NIVELES (determinista):
  // 1) Ajustar filiales (siempre por debajo del padre).
  // 2) Por cada nivel de 1 a 4, ajustar el TOTAL de clubes del nivel al
  //    tamaño requerido (20 + 22 + 40 + 90 = 172):
  //      - sobra: bajar al último clasificado no filial-conflictivo
  //      - falta: subir al mejor clasificado de la categoría inferior
  // 3) Repartir los grupos RFEF por CCAA manteniendo sus tamaños exactos.
  // 4) Verificación final grupo a grupo.
  const meta = { L1: 20, L2: 22, R1G1: 20, R1G2: 20, R2G1: 18, R2G2: 18, R2G3: 18, R2G4: 18, R2G5: 18 };
  const contar = (g) => Object.values(JG.clubes).filter(c => c.comp === g && !c.soloGestion).length;
  const nivelDe = (g) => COMPETICIONES.find(x => x.id === g).nivel;
  const ordenMerito = (g) => clasificacion(g).map(e => e.id);

  // ---- 1) filiales ----
  for (let guard = 0; guard < 6; guard++) {
    let movido = false;
    for (const fil of Object.values(JG.clubes)) {
      if (!fil.filialDe || fil.soloGestion) continue;
      const padre = Object.values(JG.clubes).find(p => p.nombre === fil.filialDe);
      if (!padre || fil.nivel > padre.nivel) continue;
      const nivelDestino = padre.nivel + 1;
      if (nivelDestino > 4) {
        if (padre.nivel === 4 && fil.comp === padre.comp) {
          const otros = gruposDeNivel(4).filter(g => g !== padre.comp && contar(g) < meta[g]);
          if (otros.length) { fil.comp = otros[0]; movido = true; }
        }
        continue;
      }
      const grupos = gruposDeNivel(nivelDestino);
      if (grupos) {
        const destino = grupos.reduce((best, g) =>
          Object.values(JG.clubes).filter(x => x.comp === g && x.ccaa === fil.ccaa).length * 3 - contar(g) * 0.5
          > Object.values(JG.clubes).filter(x => x.comp === best && x.ccaa === fil.ccaa).length * 3 - contar(best) * 0.5 ? g : best, grupos[0]);
        if (destino !== fil.comp) { fil.comp = destino; fil.nivel = nivelDestino; movido = true; }
      } else if (nivelDestino === 2 && fil.comp !== "L2") {
        fil.comp = "L2"; fil.nivel = 2; movido = true;
      }
    }
    if (!movido) break;
  }

  // ---- 2) ajuste por niveles de arriba abajo ----
  const totalNivel = (n) => Object.values(JG.clubes).filter(c => c.nivel === n && !c.soloGestion).length;
  const metaNivel = { 1: 20, 2: 22, 3: 40, 4: 90 };
  for (const nivel of [1, 2, 3]) {
    let guard = 0;
    // sobra en el nivel: bajar al peor
    while (totalNivel(nivel) > metaNivel[nivel] && guard++ < 30) {
      const grupos = nivel === 1 ? ["L1"] : nivel === 2 ? ["L2"] : ["R1G1","R1G2"];
      // elegir el club peor clasificado de todo el nivel (último de la peor tabla)
      let victima = null;
      for (const g of grupos) {
        const orden = ordenMerito(g);
        for (let i = orden.length - 1; i >= 0; i--) {
          const c = JG.clubes[orden[i]];
          if (!c || c.nivel !== nivel || c.soloGestion) continue;
          const padre = c.filialDe ? Object.values(JG.clubes).find(p => p.nombre === c.filialDe) : null;
          if (padre && nivel + 1 <= padre.nivel) continue;   // conflicto filial
          victima = c; break;
        }
        if (victima) break;
      }
      if (!victima) break;
      // destino: grupo del nivel+1 con hueco (por CCAA)
      const gruposDest = nivel + 1 === 2 ? ["L2"] : gruposDeNivel(nivel + 1);
      let destino = gruposDest[0];
      if (gruposDest.length > 1) {
        destino = gruposDest.reduce((best, g) =>
          Object.values(JG.clubes).filter(x => x.comp === g && x.ccaa === victima.ccaa).length * 3 - contar(g) * 0.5
          > Object.values(JG.clubes).filter(x => x.comp === best && x.ccaa === victima.ccaa).length * 3 - contar(best) * 0.5 ? g : best, gruposDest[0]);
      }
      victima.comp = destino;
      victima.nivel = nivel + 1;
    }
    guard = 0;
    // falta en el nivel: subir al mejor de la inferior
    while (totalNivel(nivel) < metaNivel[nivel] && guard++ < 30) {
      const grupos = nivel === 1 ? ["L1"] : nivel === 2 ? ["L2"] : ["R1G1","R1G2"];
      const gruposAbajo = nivel === 1 ? ["L2"] : nivel === 2 ? ["R1G1","R1G2"] : gruposDeNivel(4);
      let mejorCand = null, mejorPts = -1;
      for (const g of gruposAbajo) {
        for (const id of ordenMerito(g)) {
          const c = JG.clubes[id];
          if (!c || c.nivel !== nivel + 1 || c.soloGestion) continue;
          const e = JG.tablas[g] && JG.tablas[g][id];
          const pts = e ? e.pts : 0;
          if (pts <= mejorPts) continue;
          if (c.filialDe) {
            const padre = Object.values(JG.clubes).find(p => p.nombre === c.filialDe);
            if (padre && nivel <= padre.nivel) continue;
          }
          mejorCand = c; mejorPts = pts;
        }
      }
      if (!mejorCand) break;
      const destino = grupos.reduce((best, g) => contar(g) < contar(best) ? g : best, grupos[0]);
      mejorCand.comp = destino;
      mejorCand.nivel = nivel;
    }
  }

  // ---- 3) reparto de grupos RFEF por CCAA (tamaños exactos) ----
  for (const nivel of [3, 4]) {
    const grupos = gruposDeNivel(nivel);
    const metaG = nivel === 3 ? 20 : 18;
    let guard = 0;
    while (guard++ < 40) {
      const tams = grupos.map(g => contar(g));
      if (tams.every(t => t === metaG)) break;
      const iMax = tams.indexOf(Math.max(...tams)), iMin = tams.indexOf(Math.min(...tams));
      if (iMax === iMin || tams[iMax] <= metaG) break;
      const miembros = Object.values(JG.clubes).filter(c => c.comp === grupos[iMax]);
      const candidato = miembros.slice().sort((a, b) =>
        miembros.filter(x => x.ccaa === a.ccaa).length - miembros.filter(x => x.ccaa === b.ccaa).length)[0];
      if (!candidato) break;
      candidato.comp = grupos[iMin];
    }
  }

  // ---- 4) verificación grupo a grupo (garantía) ----
  for (let guard = 0; guard < 40; guard++) {
    const grupos = ["L1","L2","R1G1","R1G2","R2G1","R2G2","R2G3","R2G4","R2G5"];
    const conExceso = grupos.filter(g => contar(g) > meta[g]);
    const conHueco = grupos.filter(g => contar(g) < meta[g]);
    if (!conExceso.length || !conHueco.length) break;
    const destino = conHueco[0];
    const origen = conExceso.reduce((best, g) =>
      Math.abs(nivelDe(g) - nivelDe(destino)) < Math.abs(nivelDe(best) - nivelDe(destino)) ? g : best, conExceso[0]);
    const orden = ordenMerito(origen);
    let movido = null;
    for (let i = orden.length - 1; i >= 0; i--) {
      const c = JG.clubes[orden[i]];
      const padre = c.filialDe ? Object.values(JG.clubes).find(p => p.nombre === c.filialDe) : null;
      if (padre && nivelDe(destino) <= padre.nivel) continue;
      movido = c; break;
    }
    if (!movido) break;
    movido.comp = destino;
    movido.nivel = nivelDe(destino);
  }
}

function evolucionMedia(j) {
  const minJugados = j.minutos > 900 ? 15 : j.minutos > 300 ? 5 : j.pj >= 5 ? 3 : 0;
  let d = 0;
  if (j.edad <= 21) d = minJugados >= 15 ? rnd(1, 3.5) : minJugados >= 5 ? rnd(0.5, 2) : rnd(-0.5, 1.2);
  else if (j.edad <= 24) d = minJugados >= 15 ? rnd(0.5, 2.2) : minJugados >= 5 ? rnd(0, 1.5) : rnd(-0.5, 0.5);
  else if (j.edad <= 28) d = minJugados >= 10 ? rnd(-0.3, 1.2) : rnd(-1, 0.5);
  else if (j.edad <= 31) d = minJugados >= 10 ? rnd(-1.5, 0.6) : rnd(-2, 0);
  else d = minJugados >= 10 ? rnd(-3, 0) : rnd(-3.5, -0.5);
  if (j.mediaBase >= j.potencial) d = Math.min(d, 0);
  if (j.notaMedia >= 7.2 && j.pj >= 10) d += 0.8;
  if (j.notaMedia < 5.8 && j.pj >= 10) d -= 0.8;
  return Math.round(d);
}

// ============================================================
// ARRANQUE DE TEMPORADA E INICIO DE PARTIDA
// ============================================================
function caducarOfertasRecibidas() {
  if (!Array.isArray(JG.ofertasRecibidas)) return;
  const clubId = JG.clubUsuario;
  for (const of of JG.ofertasRecibidas) {
    if (of.estado === "pendiente") {
      const j = JG.jugadores && JG.jugadores[of.jugador];
      if ((of.expira != null && JG.dia > of.expira) || !j || j.clubId !== clubId) {
        of.estado = "caducada";
      }
    }
    if (of.tipo === "cesion" && !of.resuelta) {
      const j = JG.jugadores && JG.jugadores[of.jugador];
      if (!j || j.clubId !== clubId || j.cedidoA != null || (of.dia != null && JG.dia - of.dia > 30)) {
        of.resuelta = true;
      }
    }
  }
}

function iniciarTemporada() {
  JG.dia = 1;
  JG.resultados = [];
  JG.resultadosPlayoff = [];
  JG.tablas = {};
  JG.calendarios = {};
  JG.jornadas = {};
  JG.plan = planificarTemporada();     // días ALEATORIOS por jornada (feedback usuario)
  for (const comp of COMPETICIONES) {
    const ids = Object.values(JG.clubes).filter(c => c.comp === comp.id && !c.soloGestion).map(c => c.id);
    if (ids.length < 2) continue;
    const ida = generarCalendario(ids);
    const vuelta = ida.map(jor => jor.map(p => [p[1], p[0]]));
    // barajar el orden de las jornadas de ida y vuelta para más variedad
    for (const bloq of [ida, vuelta]) {
      for (let i = bloq.length - 1; i > 0; i--) {
        const k = Math.floor(Math.random() * (i + 1));
        [bloq[i], bloq[k]] = [bloq[k], bloq[i]];
      }
    }
    JG.calendarios[comp.id] = ida.concat(vuelta);
    JG.jornadas[comp.id] = 0;
    JG.tablas[comp.id] = {};
    for (const id of ids) {
      JG.tablas[comp.id][id] = { id, nombre: JG.clubes[id].nombre, pj: 0, pg: 0, pe: 0, pp: 0, gf: 0, gc: 0, pts: 0 };
    }
  }
  for (const c of Object.values(JG.clubes)) {
    const tv = ingresosTV(c);
    registrarMovimiento(c, "Ingresos de TV y patrocinios (inicio de temporada)", tv, "tv");
    c.presupuestoFichajes = +(Math.max(1, c.presupuestoFichajes * 0.4 + tv * 0.25)).toFixed(2);
    c.presupuestoSalarial = calcularPresupuestoSalarial(c);
    c.finanzas.porConcepto = {};
    c.obras = [];
  }
  fijarObjetivos();
  iniciarCopa();
  JG.supercopaPendiente = false;
  JG.transferencias = JG.transferencias || [];
  JG.ofertasRecibidas = JG.ofertasRecibidas || [];
  caducarOfertasRecibidas();
  JG._mediaEstrellas = null;   // recalcular estrellas
  JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "Empieza la temporada " + nombreTemporada(JG.temporada),
    texto: "Nuevos calendarios con jornadas en fechas aleatorias, mercado abierto hasta el día 30 y Copa del Rey en el horizonte." });
}

function nuevaPartida(config) {
  CONT._pid = 1; CONT._cid = 1; CONT._tid = 1;
  JG.jugadores = {};
  JG.clubes = {};
  JG.transferencias = [];
  JG.ofertasRecibidas = [];
  JG.noticias = [];
  JG.temporada = 1;
  JG.dificultad = config.dificultad || "normal";
  for (const comp of COMPETICIONES) {
    for (const def of EQUIPOS_POR_COMP[comp.id]) nuevoClub(def, comp.id);
  }
  for (const c of Object.values(JG.clubes)) {
    if (c.filialDe) {
      const padre = Object.values(JG.clubes).find(p => p.nombre === c.filialDe);
      if (!padre) continue;
      // con varios filiales reales (Castilla + Real Madrid C), el
      // filial PRINCIPAL es el de categoría más alta (nivel más bajo)
      const actual = padre.filialId ? JG.clubes[padre.filialId] : null;
      if (!actual || c.nivel < actual.nivel) padre.filialId = c.id;
    }
  }
  // v2.0: filial para TODOS los clubes de nivel 1-2 sin filial propio.
  // Los filiales reales (31) ya están enlazados. Los que faltan se
  // generan como filial "amistoso": existe para la gestión (subir,
  // bajar, ceder, cantera) pero NO compite en liga, para no alterar
  // los tamaños reales de las categorías.
  for (const c of Object.values(JG.clubes)) {
    if (c.nivel > 3 || c.filialId || c.filialDe) continue;
    const nombreFil = (c.nombre.length > 18 ? c.nombre.split(" ")[0] : c.nombre) + " B";
    let nFinal = nombreFil, k = 2;
    while (Object.values(JG.clubes).some(x => x.nombre === nFinal)) nFinal = nombreFil + " " + (k++);
    const def = [nFinal, c.ciudad, "Ciudad Deportiva " + c.nombre.split(" ")[0], 3, 1, Math.max(50, c.fuerza - 14), c.nombre, c.ccaa];
    const fil = nuevoClub(def, c.nivel === 1 ? "R1G1" : c.nivel === 2 ? "R2G1" : "R2G1");
    fil.inventado = true;
    fil.plantillaGenerada = true;
    fil.soloGestion = true;          // compite en nada: existe para la gestión
    fil.nivel = c.nivel + 2;         // nivel deportivo aproximado del filial
    generarPlantilla(fil, 18);
    generarCantera(fil, 8);
    fil.tactica.formacion = c.tactica.formacion;
    c.filialId = fil.id;
  }
  // plantillas: reales en L1 + Barça Atlètic; procedurales en el resto.
  // Las cesiones reales pueden dejar clubes de 2ª División con pocos jugadores:
  // rellenar hasta un mínimo con procedurales marcados (plantillaGenerada=true).
  cargarPlantillasReales();
  for (const c of Object.values(JG.clubes)) {
    if (c.plantilla.length === 0) {
      generarPlantilla(c, c.nivel === 1 ? 22 : 20);
    } else if (c.plantilla.length < 18 && c.nivel <= 2) {
      // completar por posiciones que falten
      rellenarPlantilla(c, 20);
    }
    if (c.cantera.length === 0) generarCantera(c, 11);   // ~11 iniciales (feedback)
  }
  // ~100 agentes libres al empezar (feedback: mercado de libres con contenido)
  generarLibresIniciales();
  // v2.4: entrenadores para todo el mundo + capitanes
  asignarEntrenadoresMundo();
  for (const c of Object.values(JG.clubes)) elegirCapitanes(c);
  if (config.sustituirNombreClub && config.nombreEquipoInventado) {
    const objetivo = Object.values(JG.clubes).find(c => c.nombre === config.sustituirNombreClub);
    if (objetivo) {
      const inventado = sustituirPorInventado(objetivo.id, config.nombreEquipoInventado, config.ciudadInventada || "Villa Nueva", config.ccaaInventada);
      config.equipoUsuario = inventado.id;
    }
  }
  if (config.equipoUsuario == null && config.equipoUsuarioNombre) {
    const club = Object.values(JG.clubes).find(c => c.nombre === config.equipoUsuarioNombre);
    if (club) config.equipoUsuario = club.id;
  }
  if (config.equipoUsuario != null) {
    JG.clubes[config.equipoUsuario].esUsuario = true;
    JG.clubUsuario = config.equipoUsuario;
    if (JG.dificultad === "dificil") JG.clubes[config.equipoUsuario].directiva.confianza = 50;
    else if (JG.dificultad === "facil") JG.clubes[config.equipoUsuario].directiva.confianza = 80;
  }
  iniciarTemporada();
}

function sustituirPorInventado(clubId, nombre, ciudad, ccaaInv) {
  const c = JG.clubes[clubId];
  for (const id of c.plantilla) JG.jugadores[id].clubId = null;
  c.plantilla = [];
  for (const id of c.cantera) JG.jugadores[id].clubId = null;
  c.cantera = [];
  c.nombre = nombre;
  c.ciudad = ciudad;
  c.ccaa = ccaaInv || "Madrid";
  c.estadio = { nombre: "Estadio " + ciudad, aforo: Math.max(5000, Math.round(c.estadio.aforo * 0.8)), nivel: 1 };
  c.inventado = true;
  c.esUsuario = true;
  c.plantillaGenerada = true;
  c.colores = ["#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0").toUpperCase(),
               "#" + Math.floor(Math.random() * 0xffffff).toString(16).padStart(6, "0").toUpperCase()];
  generarPlantilla(c, 20);
  generarCantera(c, 11);
  return c;
}

// ---------- acciones del usuario ----------
function ponerTransferible(clubId, jugadorId, estado) {
  const j = JG.jugadores[jugadorId];
  if (!j || j.clubId !== clubId) return { ok: false, msg: "No encontrado." };
  j.transferible = estado;
  return { ok: true, msg: j.nombre + (estado ? " marcado como transferible." : " retirado del mercado.") };
}
function renovarJugador(clubId, jugadorId, anios, sueldo) {
  const c = JG.clubes[clubId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j) return { ok: false, msg: "No encontrado." };
  // v2.1: también se renueva a jugadores del FILIAL propio (no es fichaje)
  const esMio = j.clubId === clubId || (c.filialId && j.clubId === c.filialId);
  if (!esMio) return { ok: false, msg: "No es jugador de tu club." };
  // el mínimo de sueldo lo marca el club donde juega (el filial paga menos)
  const clubReal = JG.clubes[j.clubId];
  const min = sueldoDesdeMedia(j.mediaBase, clubReal ? clubReal.nivel : c.nivel, j.mediaBase >= 85);
  const pide = min * (j.contrato <= DIAS_ANIO * 0.5 ? 1.15 : 1.0) * (j.edad > 32 ? 0.8 : 1);
  const nuevaMasa = masaSalarialAnual(c) - j.sueldo + sueldo;
  if (nuevaMasa > c.presupuestoSalarial) {
    return { ok: false, msg: "La renovación supera tu presupuesto salarial (" + fmtM(c.presupuestoSalarial) + "/año)." };
  }
  if (sueldo >= pide) {
    j.sueldo = sueldo;
    j.contrato = anios * DIAS_ANIO;
    j.moral = clamp(j.moral + 0.5, 0, 10);
    return { ok: true, msg: j.nombre + " renueva " + anios + " año(s) por " + fmtM(sueldo) + "/año." };
  }
  return { ok: false, msg: j.nombre + " pide al menos " + fmtM(pide) + "/año.", pide: +pide.toFixed(2) };
}
function promoverCanteranoUsuario(clubId, jugadorId, destino) {
  const c = JG.clubes[clubId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j) return { ok: false, msg: "No encontrado." };
  if (!c.cantera.includes(jugadorId)) return { ok: false, msg: "No está en tu cantera." };
  if (j.edad < 16) return { ok: false, msg: "Debe tener al menos 16 años." };
  if (destino === "filial") {
    if (!c.filialId || !JG.clubes[c.filialId]) return { ok: false, msg: "Tu club no tiene filial en el juego." };
    c.cantera = c.cantera.filter(id => id !== jugadorId);
    const fil = JG.clubes[c.filialId];
    j.canterano = false;
    j.contrato = rndInt(2, 4) * DIAS_ANIO;
    fil.plantilla.push(jugadorId);
    j.clubId = fil.id;
    j.sueldo = sueldoDesdeMedia(j.mediaBase, fil.nivel, false);
    return { ok: true, msg: j.nombre + " promocionado al filial (" + fil.nombre + ")." };
  }
  c.cantera = c.cantera.filter(id => id !== jugadorId);
  j.canterano = false;
  j.contrato = rndInt(2, 4) * DIAS_ANIO;
  c.plantilla.push(jugadorId);
  j.sueldo = sueldoDesdeMedia(j.mediaBase, c.nivel, false);
  return { ok: true, msg: j.nombre + " promocionado al primer equipo." };
}
function promoverCanterano(club, j, destino) {
  club.cantera = club.cantera.filter(id => id !== j.id);
  j.canterano = false;
  j.contrato = rndInt(2, 4) * DIAS_ANIO;
  if (destino === "filial" && club.filialId && JG.clubes[club.filialId]) {
    const fil = JG.clubes[club.filialId];
    fil.plantilla.push(j.id);
    j.clubId = fil.id;
    j.sueldo = sueldoDesdeMedia(j.mediaBase, fil.nivel, false);
  } else {
    club.plantilla.push(j.id);
    j.clubId = club.id;
    j.sueldo = sueldoDesdeMedia(j.mediaBase, club.nivel, false);
  }
}
function liberarCanterano(club, j) {
  club.cantera = club.cantera.filter(id => id !== j.id);
  j.clubId = null;
  j.contrato = 0;
  j.sueldo = 0;
  j.canterano = false;
}

// ---------- validador ----------
function validarEstado() {
  const errores = [];
  validarEstado._avisos = [];
  const enPlantillas = {};
  for (const c of Object.values(JG.clubes)) {
    for (const id of c.plantilla) {
      if (enPlantillas[id] != null && enPlantillas[id] !== c.id) errores.push("Jugador " + id + " en dos plantillas (" + JG.clubes[enPlantillas[id]].nombre + " y " + c.nombre + ")");
      enPlantillas[id] = c.id;
    }
    for (const id of c.cantera) {
      if (enPlantillas[id] != null) errores.push("Canterano " + id + " duplicado en " + JG.clubes[enPlantillas[id]].nombre + " y " + c.nombre);
      enPlantillas[id] = c.id;
    }
  }
  for (const j of Object.values(JG.jugadores)) {
    if (j.clubId != null && j.clubId > 0 && enPlantillas[j.id] !== j.clubId) {
      errores.push("Jugador " + j.nombre + ": clubId " + j.clubId + " ≠ plantilla " + enPlantillas[j.id]);
    }
  }
  for (const c of Object.values(JG.clubes)) {
    if (c.soloGestion) continue;   // clubes de fondo (canteras externas, filiales inventados): no se simulan
    if (c.plantilla.length < 13) errores.push(c.nombre + ": plantilla con solo " + c.plantilla.length + " jugadores");
    const alin = alineacion(c);
    if (alin.once.length !== 11) errores.push(c.nombre + ": alineación con " + alin.once.length + " jugadores");
  }
  const muestra = JG.resultados.slice(-30);
  for (const r of muestra) {
    const gc = r.eventos.filter(e => e.tipo === "gol" && e.esCasa).length;
    const gf = r.eventos.filter(e => e.tipo === "gol" && !e.esCasa).length;
    if (gc !== r.gC || gf !== r.gF) errores.push("Partido " + r.id + ": " + r.gC + "-" + r.gF + " ≠ goles " + gc + "-" + gf);
  }
  const meta = { L1: 20, L2: 22, R1G1: 20, R1G2: 20, R2G1: 18, R2G2: 18, R2G3: 18, R2G4: 18, R2G5: 18 };
  for (const k in meta) {
    const n = Object.values(JG.clubes).filter(c => c.comp === k && !c.soloGestion).length;
    if (n !== meta[k]) errores.push(k + ": " + n + " equipos (esperados " + meta[k] + ")");
  }
  for (const fil of Object.values(JG.clubes)) {
    if (!fil.filialDe) continue;
    const padre = Object.values(JG.clubes).find(p => p.nombre === fil.filialDe);
    if (!padre) continue;
    if (padre.nivel === 4 && fil.nivel === 4) {
      if (fil.comp === padre.comp) errores.push("Filial " + fil.nombre + " en el MISMO grupo que " + padre.nombre);
    } else if (fil.nivel <= padre.nivel) {
      errores.push("Filial " + fil.nombre + " (nivel " + fil.nivel + ") no está por debajo de " + padre.nombre + " (nivel " + padre.nivel + ")");
    }
  }
  for (const c of Object.values(JG.clubes)) {
    if (c.dinero < -50) errores.push(c.nombre + ": deuda extrema " + fmtM(c.dinero));
  }
  // ---- v2.8 AUD-005: verificación por subsistemas ----
  // (los problemas críticos van a errores[]; los cosméticos a avisos)
  validarEstadoSubsistemas(errores, validarEstado._avisos, enPlantillas);
  return errores;
}
// v2.8 AUD-005: checks por subsistema. errores = bloqueantes, avisos = revisar.
function validarEstadoSubsistemas(errores, avisos, enPlantillas) {
  // 1) contratos: sin números absurdos
  let sinContrato = 0;
  for (const j of Object.values(JG.jugadores)) {
    const enPlantillaActiva = enPlantillas[j.id] != null && !JG.clubes[enPlantillas[j.id]].soloGestion;
    if (enPlantillaActiva) {
      // -1 = cantera latente sin debutar (válido); null/negativo otro/6+ años = error
      if (j.contrato == null || j.contrato < -1 || j.contrato > DIAS_ANIO * 6) {
        errores.push("Jugador " + j.nombre + ": contrato inválido (" + j.contrato + ")");
      }
      if (j.contrato === 0) sinContrato++;
    }
    // los sub-16 solo existen en cantera (válido); 46+ sería dato corrupto
    if (j.edad == null || j.edad < 12 || j.edad > 45) avisos.push("Jugador " + j.nombre + ": edad sospechosa (" + j.edad + ")");
    if (j.mediaBase == null || j.mediaBase < 30 || j.mediaBase > 99) avisos.push("Jugador " + j.nombre + ": media fuera de rango (" + j.mediaBase + ")");
  }
  if (sinContrato > 5) avisos.push(sinContrato + " jugadores con plantilla activa con contrato a 0");
  // 2) cesiones: coherencia cedidoA/cedidoDe
  for (const j of Object.values(JG.jugadores)) {
    if (typeof j.cedidoA === "number" && j.cedidoA > 0) {
      const destino = JG.clubes[j.cedidoA];
      if (!destino) errores.push("Cesión de " + j.nombre + ": club destino inexistente");
      else if (!destino.plantilla.includes(j.id)) errores.push("Cesión de " + j.nombre + ": no está en la plantilla de " + destino.nombre);
    }
    if (typeof j.cedidoDe === "number" && j.cedidoDe > 0) {
      const dueño = JG.clubes[j.cedidoDe];
      if (!dueño) errores.push("Cesión de " + j.nombre + ": dueño inexistente");
      else if (dueño.plantilla.includes(j.id)) avisos.push(j.nombre + ": sigue en plantilla de su dueño " + dueño.nombre + " estando cedido");
    }
  }
  // 3) rumores: referencias y estados coherentes (v2.8)
  if (JG.prensa && Array.isArray(JG.prensa.rumores)) {
    for (const r of JG.prensa.rumores) {
      if (r.jugadorId != null && !JG.jugadores[r.jugadorId]) {
        errores.push("Rumor " + r.id + ": jugador inexistente (" + r.jugadorId + ")");
      }
      if (r.clubId != null && !JG.clubes[r.clubId]) avisos.push("Rumor " + r.id + ": club inexistente (" + r.clubId + ")");
      if (r.credibilidad == null || r.credibilidad < 0 || r.credibilidad > 100) errores.push("Rumor " + r.id + ": credibilidad fuera de rango");
      // nota: r.dia es el día DENTRO de la temporada del rumor; tras
      // finDeTemporada los rumores históricos pueden tener dia > JG.dia
      // (solo aplica a vivos de la temporada actual)
      const estaVivo = !["confirmado","desmentido","caducado","cerrado","reconciliado"].includes(r.estado);
      if (r.dia == null || (estaVivo && r.temporada === JG.temporada && r.dia > JG.dia)) {
        errores.push("Rumor " + r.id + ": fecha futura (" + r.dia + " > " + JG.dia + ")");
      }
    }
    // sin efectos económicos de rumores cerrados (regla de oro v2.8)
    const vivosJug = new Set(JG.prensa.rumores.filter(r => !["confirmado","desmentido","caducado","cerrado","reconciliado"].includes(r.estado)).map(r => r.jugadorId));
    for (const j of Object.values(JG.jugadores)) {
      if ((j._precioEndurecido != null || j._extraSalario != null) && !vivosJug.has(j.id)) {
        errores.push("Jugador " + j.nombre + ": efectos de rumor activos sin rumor vivo");
      }
    }
  }
  // 4) calendario: jornadas jugadas dentro de rango
  for (const comp of COMPETICIONES) {
    const jugadas = JG.jornadas[comp.id] || 0;
    if (jugadas > comp.jornadas) errores.push(comp.id + ": " + jugadas + " jornadas jugadas de " + comp.jornadas);
    const plan = JG.plan[comp.id];
    if (plan && plan.some(d => d == null || d <= 0 || d > DIAS_TEMPORADA)) {
      avisos.push(comp.id + ": día de jornada fuera de rango");
    }
  }
  // 5) estadísticas de jugadores: coherencia básica con partidos
  for (const j of Object.values(JG.jugadores)) {
    if (j.goles < 0 || j.asist < 0 || j.minutos < 0 || j.pj < 0) {
      errores.push("Jugador " + j.nombre + ": estadísticas negativas");
    }
    if (j.pj > 0 && j.minutos === 0 && j.clubId === JG.clubUsuario) {
      avisos.push(j.nombre + ": " + j.pj + " partidos con 0 minutos");
    }
  }
  // 6) IDs: sin duplicados (el generador global es compartido)
  const vistos = new Set();
  for (const j of Object.values(JG.jugadores)) {
    if (vistos.has(j.id)) errores.push("ID de jugador duplicado: " + j.id);
    vistos.add(j.id);
  }
  // 7) prensa: periodistas con confianza/relación en rango
  if (JG.prensa && JG.prensa.periodistas) {
    for (const [pid, per] of Object.entries(JG.prensa.periodistas)) {
      if (per.con != null && (per.con < 0 || per.con > 100)) errores.push("Periodista " + pid + ": confianza fuera de rango (" + per.con + ")");
    }
  }
}
// (v3.3 migración ES) validarEstado._avisos se inicializa DENTRO de la
// función (línea de reset); la asignación top-level redundante se retiró
// porque los módulos ES no permiten escribir imports en top-level.

// ============================================================
// v1.4 — ENTRENAMIENTOS INDIVIDUALES
// Cada jugador tiene un foco de entrenamiento:
//   fisico | tecnico | defensivo | ofensivo | forma | recuperacion | ninguno
// Los focos de cualidad suben atributos despacio (con techo en el potencial),
// "forma" sube la forma (0-100%), "recuperacion" recupera energía extra.
// El entrenamiento consume energía salvo "recuperacion", que la repone.
// ============================================================
const FOCOS_ENTRENO = [
  { id: "ninguno", nombre: "Normal", desc: "Sin foco especial: reparto equilibrado", energia: 0 },
  { id: "fisico", nombre: "Físico", desc: "Mejora ritmo y físico", attrs: ["ritmo", "fisico"], energia: -1.2 },
  { id: "tecnico", nombre: "Técnico", desc: "Mejora pase y regate", attrs: ["pase", "regate"], energia: -1.0 },
  { id: "defensivo", nombre: "Defensivo", desc: "Mejora defensa", attrs: ["defensa"], energia: -1.0 },
  { id: "ofensivo", nombre: "Ofensivo", desc: "Mejora tiro", attrs: ["tiro"], energia: -1.2 },
  { id: "forma", nombre: "Puesta a punto", desc: "Sube el estado de forma", attrs: [], energia: -0.8, forma: +1.5 },
  { id: "recuperacion", nombre: "Recuperación", desc: "Recupera energía extra", attrs: [], energia: +2.5 },
  // v3.2 (feedback usuario): reentrenar una posición secundaria/afín
  { id: "posicion", nombre: "Posición", desc: "Adapta al jugador a una nueva posición (tiempo según cercanía)", attrs: [], energia: -1.0 },
];
// días de adaptación necesarios para reentrenar una posición: depende de
// la CERCANÍA (misma banda/línea rápido; cambio de línea mucho más lento),
// de la polivalencia actual y de la edad (jóvenes se adaptan antes)
function diasAdaptacionPosicion(j, posObjetivo) {
  if (posObjetivo === j.pos) return 0;
  if ((j.posicionesAlt || []).includes(posObjetivo)) return 0;   // ya la domina
  const dl = Math.abs(POS_LINEA[j.pos] - POS_LINEA[posObjetivo]);
  const mismaBanda = (["LD", "ED"].includes(j.pos) && ["LD", "ED"].includes(posObjetivo)) ||
    (["LI", "EI"].includes(j.pos) && ["LI", "EI"].includes(posObjetivo));
  let base = dl === 0 ? 10 : dl === 1 ? 28 : 56;          // misma línea / 1 línea / 2 líneas
  if (mismaBanda && dl <= 1) base = 14;                   // extremo↔lateral rápido
  if ((j.posicionesAlt || []).length) base = Math.round(base * 0.75);   // polivalente aprende antes
  const fEdad = j.edad <= 21 ? 0.7 : j.edad <= 25 ? 1.0 : j.edad <= 29 ? 1.35 : 1.8;
  return Math.max(5, Math.round(base * fEdad));
}
function entrenamientoDiario(j, club) {
  if (j.lesionDias > 0) return;
  const foco = FOCOS_ENTRENO.find(f => f.id === j.entreno) || FOCOS_ENTRENO[0];
  if (foco.id === "ninguno") return;
  // coste/beneficio de energía
  j.energia = clamp(j.energia + foco.energia, 5, 100);
  // forma
  if (foco.forma) j.forma = clamp(j.forma + foco.forma, 0, 100);
  // v3.2: foco POSICIÓN — acumula días de adaptación hasta dominarla
  if (foco.id === "posicion" && j.entrenoPos && j.entrenoPos !== j.pos) {
    const total = diasAdaptacionPosicion(j, j.entrenoPos);
    j._diasPos = (j._diasPos || 0) + 1;
    if (j._diasPos >= total) {
      j.posicionesAlt = j.posicionesAlt || [];
      if (!j.posicionesAlt.includes(j.entrenoPos)) j.posicionesAlt.push(j.entrenoPos);
      j._diasPos = 0; j.entrenoPos = null; j.entreno = "ninguno";
      JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🎯 " + j.nombre + " domina una nueva posición",
        texto: j.nombre + " ya está adaptado como " + (POS_NOMBRE[j.posicionesAlt[j.posicionesAlt.length - 1]] || j.posicionesAlt[j.posicionesAlt.length - 1]) + " tras el entrenamiento específico." });
    }
  }
  // atributos: probabilidad diaria de +1, mayor con CD alta y margen de potencial
  const margen = j.potencial - j.mediaBase;
  if (foco.attrs.length && margen > 0 && j.edad <= 29) {
    const p = 0.011 * (1 + (club.instalaciones.ciudadDeportiva.nivel - 1) * 0.04)
      * (j.edad <= 21 ? 1.35 : j.edad <= 25 ? 1.1 : 0.8);
    if (Math.random() < p) {
      const attr = pick(foco.attrs);
      j.attrs[attr] = clamp(j.attrs[attr] + 1, 30, 97);
      // recalcular media base para que el atributo cuente
      recalcularMediaBase(j);
    }
  }
}
function recalcularMediaBase(j) {
  const nueva = Math.round(mediaDesdeAtributos(j.pos, j.attrs));
  if (nueva > j.mediaBase && nueva <= Math.max(j.mediaBase, j.potencial)) {
    j.mediaBase = nueva;
  }
}
function asignarEntreno(jugadorId, focoId) {
  const j = JG.jugadores[jugadorId];
  if (!j) return { ok: false, msg: "Jugador no encontrado." };
  if (!FOCOS_ENTRENO.some(f => f.id === focoId)) return { ok: false, msg: "Foco no válido." };
  j.entreno = focoId;
  if (focoId !== "posicion") j.entrenoPos = null;
  const f = FOCOS_ENTRENO.find(x => x.id === focoId);
  return { ok: true, msg: j.nombre + " entrena con foco " + f.nombre + (focoId === "posicion" && j.entrenoPos ? " (" + (POS_NOMBRE[j.entrenoPos] || j.entrenoPos) + ", " + Math.max(0, diasAdaptacionPosicion(j, j.entrenoPos) - (j._diasPos || 0)) + " días)" : "") + "." };
}
// v3.2: elegir la posición objetivo del reentrenamiento
function asignarEntrenoPosicion(jugadorId, posObjetivo) {
  const j = JG.jugadores[jugadorId];
  if (!j) return { ok: false, msg: "Jugador no encontrado." };
  const TODAS = Object.keys(POS_LINEA);
  if (!TODAS.includes(posObjetivo)) return { ok: false, msg: "Posición no válida." };
  if (posObjetivo === j.pos) return { ok: false, msg: j.nombre + " ya juega de " + (POS_NOMBRE[j.pos] || j.pos) + "." };
  if ((j.posicionesAlt || []).includes(posObjetivo)) return { ok: false, msg: j.nombre + " ya domina esa posición." };
  if (posObjetivo === "POR" || j.pos === "POR") return { ok: false, msg: "Un portero no se reentrena (y nadie llega a portero)." };
  j.entreno = "posicion"; j.entrenoPos = posObjetivo; j._diasPos = 0;
  const dias = diasAdaptacionPosicion(j, posObjetivo);
  return { ok: true, msg: j.nombre + " empezará a adaptarse a " + (POS_NOMBRE[posObjetivo] || posObjetivo) + ": unos " + dias + " días de entrenamiento específico." };
}

// ============================================================
// v1.4 — RECUPERAR UN CEDIDO pagando penalización
// Coste = parte proporcional del salario que falta pagar al club receptor
//         + indemnización según calidad (media y edad)
// ============================================================
function costeRecuperarCedido(j, miClub) {
  // días que quedan de temporada
  const diasRestantes = Math.max(0, DIAS_TEMPORADA - JG.dia);
  // parte proporcional del salario que el receptor aún paga (la mitad del
  // sueldo diario restante, como penalización administrativa)
  const salarioRestante = j.sueldo / DIAS_ANIO * diasRestantes * 0.5;
  // indemnización por calidad: proporcional a media y valor, inversa a edad
  const factorEdad = j.edad <= 23 ? 1.3 : j.edad <= 27 ? 1.0 : j.edad <= 30 ? 0.7 : 0.45;
  const indemnizacion = j.valor * 0.06 * factorEdad * (j.mediaBase / 80);
  return +(salarioRestante + indemnizacion).toFixed(2);
}
function recuperarCedido(clubUsuarioId, jugadorId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j) return { ok: false, msg: "Datos inválidos." };
  if (j.cedidoDe !== c.id) return { ok: false, msg: "Ese jugador no es tuyo ni está cedido." };
  if (j.cedidoA == null || j.cedidoA <= 0) return { ok: false, msg: "No está cedido a un club del juego." };
  const destino = JG.clubes[j.cedidoA];
  if (!destino) return { ok: false, msg: "Club de cesión no encontrado." };
  const coste = costeRecuperarCedido(j, c);
  if (c.dinero < coste) return { ok: false, msg: "La recuperación cuesta " + fmtM(coste) + " y la caja no llega." };
  // ejecutar: vuelve al club propietario
  destino.plantilla = destino.plantilla.filter(id => id !== j.id);
  c.plantilla.push(j.id);
  j.clubId = c.id;
  j.cedidoA = null; j.cedidoDe = null;
  registrarMovimiento(c, "Penalización por recuperar a " + j.nombre + " (cesión)", -coste, "cesiones");
  j.moral = clamp(j.moral + 0.4, 0, 10);   // vuelve contento
  return { ok: true, msg: j.nombre + " vuelve del " + destino.nombre + " tras pagar " + fmtM(coste) + " de penalización." };
}

// ============================================================
// v1.4 — MERCADO DE CEDIBLES: jugadores que otros clubes
// prestarían a nuestro club (cesión entrante)
// ============================================================
function listarCedibles(miClub) {
  const c = miClub || JG.clubes[JG.clubUsuario];
  const candidatos = [];
  for (const j of Object.values(JG.jugadores)) {
    if (j.clubId == null || j.clubId === c.id || j.canterano) continue;
    if (j.cedidoA != null) continue;                     // ya cedido
    const dueño = JG.clubes[j.clubId];
    if (!dueño || dueño.filialDe) continue;              // no del filial
    // el dueño presta si: sobra en su posición, es joven sin sitio, o es transferible
    const mismaPos = dueño.plantilla.filter(id => {
      const x = JG.jugadores[id];
      return x && x.cedidoA == null && posicionesDe(x).includes(j.pos);
    }).length;
    const cedible = (j.transferible && j.mediaBase <= c.fuerza + 6)
      || (j.edad <= 22 && mismaPos >= 3 && j.mediaBase <= dueño.fuerza)
      || (j.mediaBase <= dueño.fuerza - 6 && dueño.plantilla.length >= 22);
    if (cedible && j.mediaBase <= c.fuerza + 8) candidatos.push(j);
  }
  return candidatos;
}
// v2.2 D8: pedir una cesión NEGOCIANDO con el club dueño.
//  · El dueño evalúa: puede considerarlo imprescindible y rechazar.
//  · Se negocia el % de sueldo que paga cada club, la duración
//    (media temporada / 1 / 2 temporadas) y una opción de compra
//    opcional a precio cerrado.
function pedirCesion(clubUsuarioId, jugadorId, condiciones) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j || j.clubId == null) return { ok: false, msg: "Datos inválidos." };
  if (j.cedidoA != null) return { ok: false, msg: "Ya está cedido." };
  const dueño = JG.clubes[j.clubId];
  if (!dueño) return { ok: false, msg: "Club propietario no encontrado." };
  if (dueño.nivel < c.nivel - 1) return { ok: false, msg: "Un club de categoría superior no cede hacia abajo." };
  if (!enVentanaFichajes()) return { ok: false, msg: "Fuera de ventana de fichajes." };
  const cond = condiciones || { pctSueldoMio: 100, duracion: "media", opcionCompra: 0 };
  const pct = clamp(cond.pctSueldoMio == null ? 100 : cond.pctSueldoMio, 10, 100);
  const duracion = cond.duracion || "media";
  const opcion = +cond.opcionCompra || 0;

  // 1) ¿el dueño lo considera imprescindible?
  let imprescindible = 0;
  if (j.mediaBase >= dueño.fuerza + 3) imprescindible += 0.45;      // estrella
  if (j.edad <= 23 && j.potencial - j.mediaBase >= 8) imprescindible += 0.25;  // joya
  const mismaPos = dueño.plantilla.filter(id => {
    const x = JG.jugadores[id];
    return x && x.cedidoA == null && x.clubId === dueño.id && posicionesDe(x).includes(j.pos);
  }).length;
  if (mismaPos <= 2) imprescindible += 0.25;
  if (j.transferible) imprescindible -= 0.4;
  if (j.edad >= 29) imprescindible -= 0.15;
  if (Math.random() < clamp(imprescindible, 0, 0.85)) {
    return { ok: false, msg: dueño.nombre + " considera a " + j.nombre + " imprescindible: no lo cederá.", rechazado: true };
  }
  // 2) el dueño evalúa las condiciones
  let puntos = 0;
  puntos += (pct - 50) / 50 * 0.35;                     // % de sueldo que pagas
  if (duracion === "media") puntos += 0.15;              // prefiere cesiones cortas
  else if (duracion === "2") puntos -= 0.1;
  const joya = j.edad <= 22 && j.potencial - j.mediaBase >= 6;
  if (joya) {
    if (opcion > 0 && opcion >= valorReal(j) * 1.4) puntos += 0.3;
    else if (opcion > 0) puntos += 0.1;
    else puntos -= 0.15;                                 // joven sin opción: recela
  } else if (opcion > 0) {
    puntos += 0.1;
  }
  if (dueño.nivel > c.nivel) puntos += 0.1;
  if (j.mediaBase >= c.fuerza) puntos += 0.15;           // le viene bien que juegue aquí
  if (Math.random() > clamp(0.35 + puntos, 0.05, 0.95)) {
    // contraoferta del dueño: pide más % de sueldo (y opción si es joya)
    const pctPide = Math.min(100, Math.round(pct + 25 + rnd(0, 15)));
    const opPide = joya ? Math.max(opcion, +(valorReal(j) * rnd(1.3, 1.8)).toFixed(1)) : opcion;
    return { ok: false, contra: { pctSueldoMio: pctPide, duracion, opcionCompra: opPide },
      msg: dueño.nombre + " aceptaría la cesión si pagas el " + pctPide + "% del sueldo" + (opPide > 0 ? " con opción de compra por " + fmtM(opPide) : "") + "." };
  }
  // 3) cesión ejecutada con las condiciones
  dueño.plantilla = dueño.plantilla.filter(id => id !== j.id);
  c.plantilla.push(j.id);
  j.cedidoA = c.id;
  j.cedidoDe = dueño.id;
  j.clubId = c.id;
  j.cesionPct = pct;                                   // % que pago yo
  j.cesionOpcion = opcion > 0 ? opcion : null;          // opción de compra (M€)
  j.cesionHasta = duracion === "media" ? "fin de temporada" : duracion === "1" ? "1 temporada" : "2 temporadas";
  JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: j.id,
    de: dueño.id, a: c.id, coste: 0, tipo: "cesion",
    detalle: "pago " + pct + "% sueldo" + (opcion > 0 ? " · opción " + fmtM(opcion) : "") + " · " + j.cesionHasta });
  return { ok: true, msg: j.nombre + " llega cedido por " + dueño.nombre + ": pagas el " + pct + "% de su sueldo" +
    (opcion > 0 ? " con opción de compra por " + fmtM(opcion) : "") + " (" + j.cesionHasta + ")." };
}

// ============================================================
// v1.4 — FILIAL: sin duplicados, subida temporal y definitiva
// Reglas:
//  · Un jugador pertenece a UNA sola plantilla (filial o primer equipo).
//  · "subirPartido": juega el próximo partido con el primer equipo y
//    vuelve automáticamente al filial después (flag temporal).
//  · "subirDefinitivo": pasa al primer equipo (no puede volver al filial
//    salvo que el usuario lo baje con "bajarFilial").
//  · "fijarPrimerEquipo": jugador del filial con ficha del primer equipo
//    para siempre (no puede volver a bajar).
// ============================================================
// v2.1 A3 — flujo único de filial:
//  · subirAlPrimerEquipo: el jugador SALE de la plantilla del filial y
//    ENTRA en la del primer equipo (marcado delFilial=true).
//  · Solo los marcados delFilial pueden "Bajar al filial" o "Fijar en
//    el primer equipo". Fijado = no puede volver a bajar jamás.
//  · Los veteranos/fichajes del primer equipo (Szczęsny y cia.) NUNCA
//    pueden bajar: no vienen del filial.
function subirAlPrimerEquipo(clubUsuarioId, jugadorId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j || !c.filialId) return { ok: false, msg: "Sin filial disponible." };
  const fil = JG.clubes[c.filialId];
  if (j.clubId !== fil.id) return { ok: false, msg: "Ese jugador no está en el filial." };
  fil.plantilla = fil.plantilla.filter(id => id !== j.id);
  c.plantilla.push(j.id);
  j.clubId = c.id;
  j.delFilial = true;          // subido desde el filial: puede bajar o fijarse
  j.fijoPrimero = false;
  j.sueldo = sueldoDesdeMedia(j.mediaBase, c.nivel, false);
  j.contrato = Math.max(j.contrato, 2 * DIAS_ANIO);
  return { ok: true, msg: j.nombre + " sube al primer equipo. Podrás bajarlo al filial o fijarlo." };
}
function bajarAlFilial(clubUsuarioId, jugadorId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j || !c.filialId) return { ok: false, msg: "Sin filial disponible." };
  const fil = JG.clubes[c.filialId];
  if (j.clubId !== c.id) return { ok: false, msg: "Ese jugador no está en tu plantilla." };
  if (!j.delFilial) return { ok: false, msg: j.nombre + " es jugador del primer equipo: solo pueden bajar al filial los subidos desde allí." };
  if (j.fijoPrimero) return { ok: false, msg: j.nombre + " quedó fijado en el primer equipo: no puede volver al filial." };
  if (j.cedidoA != null || j.cedidoDe != null) return { ok: false, msg: "Gestiona primero su cesión." };
  c.plantilla = c.plantilla.filter(id => id !== j.id);
  fil.plantilla.push(j.id);
  j.clubId = fil.id;
  j.delFilial = false;
  j.sueldo = sueldoDesdeMedia(j.mediaBase, fil.nivel, false);
  return { ok: true, msg: j.nombre + " baja al filial (" + fil.nombre + ")." };
}
function fijarEnPrimerEquipo(clubUsuarioId, jugadorId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  if (!c || !j) return { ok: false, msg: "Datos inválidos." };
  if (j.clubId !== c.id) return { ok: false, msg: "No está en el primer equipo." };
  if (!j.delFilial) return { ok: false, msg: "Solo se fijan los jugadores subidos desde el filial." };
  j.fijoPrimero = true;      // para siempre en el primer equipo
  j.delFilial = false;
  return { ok: true, msg: j.nombre + " queda fijado en el primer equipo: ya no podrá bajar al filial." };
}

// v2.1: días desde el último partido del jugador
function minDesdeUltimoPartido(j) {
  if (j._ultimoPartidoDia == null) return 99;
  return JG.dia - j._ultimoPartidoDia;
}

// v2.1 A11: la confianza del presidente cambia CADA MES según la
// posición real en la tabla frente al objetivo, no solo al fin de
// temporada. Líder con ventaja = confianza alta; hundido = cae.
function evaluarConfianzaMensual() {
  for (const c of Object.values(JG.clubes)) {
    if (!c.esUsuario || !c.directiva || !c.directiva.objetivo) continue;
    const orden = clasificacion(c.comp);
    const pos = orden.findIndex(e => e.id === c.id) + 1;
    if (!pos) continue;
    const obj = c.directiva.objetivo;
    const tam = orden.length;
    // puntos mensuales: comparar posición con objetivo
    let delta = 0;
    if (pos <= obj.umbral) {
      delta = 3 + (obj.umbral - pos) * 1.2;         // cumpliendo o mejor
      if (pos === 1) delta += 3;                     // líder
    } else {
      delta = -(2 + (pos - obj.umbral) * 0.9);       // por debajo
    }
    // tendencia de últimos 5 partidos
    const mios = JG.resultados.filter(r => r.comp === c.comp && (r.casa === c.id || r.fuera === c.id)).slice(-5);
    if (mios.length >= 3) {
      let pts = 0;
      for (const r of mios) {
        const esCasa = r.casa === c.id;
        const gf = esCasa ? r.gC : r.gF, gc = esCasa ? r.gF : r.gC;
        pts += gf > gc ? 3 : gf === gc ? 1 : 0;
      }
      delta += (pts / (mios.length * 3) - 0.45) * 8;   // racha reciente
    }
    const antes = c.directiva.confianza;
    c.directiva.confianza = clamp(c.directiva.confianza + delta, 0, 100);
    if (antes < 100 && c.directiva.confianza >= 100) {
      JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "🎉 Plena confianza", texto: "El presidente " + c.directiva.presidente + " está encantado con el trabajo." });
    }
    if (c.directiva.confianza <= 20 && antes > 20) {
      JG.noticias.push({ dia: JG.dia, temporada: JG.temporada, titulo: "⚠️ La directiva está muy molesta",
        texto: "El presidente " + c.directiva.presidente + " amenaza con destituirte si no mejoran los resultados." });
    }
  }
}
