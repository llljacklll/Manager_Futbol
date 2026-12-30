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
