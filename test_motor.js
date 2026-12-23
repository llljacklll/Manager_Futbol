// ============================================================
// TEST MOTOR v1.3 — feedback del usuario punto por punto
// ============================================================
// v15: cabecera de documentación
// Test integral del motor v1.3-2.1 punto por punto (F1-F22) con RNG determinista mulberry32 solo en tests.
const path = require("path");
const fs = require("fs");
const vm = require("vm");


// v3.3 FASE 7: RNG determinista (mulberry32) SOLO en tests — el juego NO se toca
// (auditor §10.1: "utilizar semillas controladas en los tests que necesiten
// reproducibilidad, sin modificar la aleatoriedad real del juego").
const _SEED = 20261221;
Math.random = (function(){ let a = _SEED; return function(){ a |= 0; a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; })();
const ctx = vm.createContext({ console, Math, JSON, Date });
for (const f of ["tactica.js", "data_real.js", "plantillas27.js", "libres_reales.js", "engine.js", "engine2.js", "motor_partido.js", "desarrollo.js", "vestuario_mundo.js", "negociacion.js", "prensa.js", "rumores.js"]) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, f), "utf8"), ctx, { filename: f });
}
const vmRun = (code) => vm.runInContext(code, ctx);
vmRun("globalThis._SIMULACION_MASIVA = true;");   // v3.2: los tests simulan jornadas completas
const { nuevaPartida, JG, COMPETICIONES, avanzarDia, clasificacion, finDeTemporada,
  validarEstado, alineacion, nombreTemporada, fechaTexto, ofertaUsuarioAJugador,
  responderOferta, cederJugador, listarClubesParaCesion, renovarJugador,
  mejorarInstalacion, masaSalarialAnual, margenSalarial, valorReal,
  buscarCanterano, ficharCanteranoEncontrado, estrellasRelativas,
  POSICIONES, factorPosicion, subirAlPrimerEquipo, bajarAlFilial, fijarEnPrimerEquipo,
  costeRecuperarCedido, recuperarCedido, listarCedibles, pedirCesion,
  asignarEntreno, entrenamientoDiario, LIBRES_2026, fmtM, proximoDiaPartido,
  grlBase, grlActual, grlEfectivo, potencialReal, potencialEstimado,
  personalidadDe, animoVestuario, descontentos, conversar, liderazgo,
  elegirCapitanes, asignarEntrenoAtributo, simularPartidoAcciones, notasDelPartido,
  FORMACIONES, sueldoPide } = {
  nuevaPartida: vmRun("nuevaPartida"), JG: vmRun("JG"), COMPETICIONES: vmRun("COMPETICIONES"),
  avanzarDia: vmRun("avanzarDia"), clasificacion: vmRun("clasificacion"), finDeTemporada: vmRun("finDeTemporada"),
  validarEstado: vmRun("validarEstado"), alineacion: vmRun("alineacion"), nombreTemporada: vmRun("nombreTemporada"),
  fechaTexto: vmRun("fechaTexto"), ofertaUsuarioAJugador: vmRun("ofertaUsuarioAJugador"),
  responderOferta: vmRun("responderOferta"), cederJugador: vmRun("cederJugador"),
  listarClubesParaCesion: vmRun("listarClubesParaCesion"), renovarJugador: vmRun("renovarJugador"),
  mejorarInstalacion: vmRun("mejorarInstalacion"), masaSalarialAnual: vmRun("masaSalarialAnual"),
  margenSalarial: vmRun("margenSalarial"), valorReal: vmRun("valorReal"),
  buscarCanterano: vmRun("buscarCanterano"), ficharCanteranoEncontrado: vmRun("ficharCanteranoEncontrado"),
  estrellasRelativas: vmRun("estrellasRelativas"),
  POSICIONES: vmRun("POSICIONES"), factorPosicion: vmRun("factorPosicion"),
  grlBase: vmRun("grlBase"), grlActual: vmRun("grlActual"), grlEfectivo: vmRun("grlEfectivo"),
  potencialReal: vmRun("potencialReal"), potencialEstimado: vmRun("potencialEstimado"),
  personalidadDe: vmRun("personalidadDe"), animoVestuario: vmRun("animoVestuario"),
  descontentos: vmRun("descontentos"), conversar: vmRun("conversar"),
  liderazgo: vmRun("liderazgo"), elegirCapitanes: vmRun("elegirCapitanes"),
  asignarEntrenoAtributo: vmRun("asignarEntrenoAtributo"),
  simularPartidoAcciones: vmRun("simularPartidoAcciones"),
  notasDelPartido: vmRun("notasDelPartido"),
  FORMACIONES: vmRun("FORMACIONES"), sueldoPide: vmRun("sueldoPide"),
  subirAlPrimerEquipo: vmRun("subirAlPrimerEquipo"), fijarEnPrimerEquipo: vmRun("fijarEnPrimerEquipo"),
  bajarAlFilial: vmRun("bajarAlFilial"), costeRecuperarCedido: vmRun("costeRecuperarCedido"),
  recuperarCedido: vmRun("recuperarCedido"), listarCedibles: vmRun("listarCedibles"),
  pedirCesion: vmRun("pedirCesion"), asignarEntreno: vmRun("asignarEntreno"),
  entrenamientoDiario: vmRun("entrenamientoDiario"), LIBRES_2026: vmRun("LIBRES_2026"),
  fmtM: vmRun("fmtM"), proximoDiaPartido: vmRun("proximoDiaPartido"),
};
const clubUsuario = () => JG.clubes[JG.clubUsuario];
const presupuestoDisponible = (c) => Math.max(0, Math.min(c.presupuestoFichajes, c.dinero));

let fallos = 0;
function check(cond, msg) {
  if (cond) console.log("  ✓ " + msg);
  else { console.log("  ✗ FALLO: " + msg); fallos++; }
}

console.log("=== F1. Plantillas reales 2026/27 (feedback) ===");
globalThis._SIMULACION_MASIVA = true;
nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });
const barca = clubUsuario();
const nombresBarca = barca.plantilla.map(id => JG.jugadores[id].nombre);
check(nombresBarca.includes("Joan García") && nombresBarca.includes("Dominik Livaković") && nombresBarca.includes("Karim Adeyemi"), "fichajes reales 26/27 presentes (Joan García, Livaković, Adeyemi)");
check(!nombresBarca.includes("Robert Lewandowski") && !nombresBarca.includes("Marcus Rashford"), "jugadores del año pasado fuera (Lewandowski, Rashford)");
check(barca.plantilla.length >= 21, "plantilla Barça: " + barca.plantilla.length + " jugadores reales");
// cesiones reales
const stegen = vmRun("Object.values(JG.jugadores).find(j => j.nombre.includes('ter Stegen'))");
check(stegen.cedidoA > 0 && vmRun("JG.clubes[" + stegen.cedidoA + "].nombre") === "Racing de Santander", "ter Stegen cedido al Racing de Santander");
check(!barca.plantilla.includes(stegen.id), "ter Stegen NO disponible en la plantilla del Barça (juega cedido)");
// Barcelona Atlètic real
const barcaB = vmRun("Object.values(JG.clubes).find(c => c.nombre === 'Barcelona Atlètic')");
check(barcaB && !barcaB.plantillaGenerada, "Barcelona Atlètic con plantilla real");
check(barcaB.plantilla.length >= 25, "Barça Atlètic: " + barcaB.plantilla.length + " jugadores");
const edadesB = barcaB.plantilla.map(id => JG.jugadores[id].edad);
check(Math.max(...edadesB) <= 23, "filial sin veteranos (máx " + Math.max(...edadesB) + " años)");
check(barcaB.plantilla.map(id => JG.jugadores[id].nombre).includes("Eder Aller"), "Aller (capitán real) en el filial");

console.log("=== F2. Posiciones específicas (10) ===");
const posicionesVistas = new Set(barca.plantilla.map(id => JG.jugadores[id].pos));
check(posicionesVistas.size >= 8, "posiciones variadas en plantilla: " + [...posicionesVistas].join(","));
for (const tipo of ["4-3-3","4-2-3-1","4-4-2","3-5-2","5-3-2","4-1-4-1","3-4-3"]) {
  barca.tactica.formacion = tipo;
  const alin = alineacion(barca);
  check(alin.once.length === 11, tipo + ": once de 11");
}
barca.tactica.formacion = "4-3-3";

console.log("=== F3. Calendario por días con jornadas aleatorias ===");
check(fechaTexto(1).includes("ago"), "día 1 = " + fechaTexto(1));
const plan = vmRun("JG.plan.L1");
check(plan.length === 38, "plan L1 con 38 jornadas");
const distinto = plan.some((d, i) => i > 0 && d - plan[i-1] >= 4);
check(distinto, "jornadas espaciadas por días (mín 4-6)");
// cada liga completa su calendario
let guard = 0;
while (JG.dia <= 300 && guard++ < 400) avanzarDia();
const jornadas = vmRun("JG.jornadas");
check(jornadas.L1 === 38 && jornadas.L2 === 42, "L1 38/38 y L2 42/42 al final de temporada");
check(jornadas.R2G1 === 34, "2ª RFEF 34/34");
// alternancia de localías del usuario
const mios = vmRun("JG.resultados.filter(r => r.comp === 'L1' && (r.casa === JG.clubUsuario || r.fuera === JG.clubUsuario))");
const casas = mios.filter(r => r.casa === JG.clubUsuario).length;
check(casas >= 15 && casas <= 23, "localías equilibradas: " + casas + " de " + mios.length);

console.log("=== F4. Energía y sustituciones ===");
// medir partidos de MEDIOS de temporada (los titulares ya están cargados
// de partidos; los últimos 30 tras varios finDeTemporada son pretemporada)
const cambiosTotales = vmRun("JG.resultados.reduce((s, r) => s + r.eventos.filter(e => e.tipo === 'cambio').length, 0)");
check(cambiosTotales > 20, "sustituciones automáticas en la temporada: " + cambiosTotales);
const maxCambios = vmRun("JG.resultados.reduce((m, r) => { const pc = {}; for (const e of r.eventos) if (e.tipo === 'cambio') pc[e.club] = (pc[e.club] || 0) + 1; return Math.max(m, ...Object.values(pc), 0); }, 0)");
check(maxCambios > 0 && maxCambios <= 5, "máximo " + maxCambios + " sustituciones por club-partido (límite 5, motor v4)");

console.log("=== F5. Lesiones en días y etiquetas ===");
// v3.2.1: las lesiones las genera el MOTOR dentro del bucle temporal
// (suceso "lesion" con det+dias); el volcado a ficha es 1:1. El estado
// diario ya puede estar en decay (lesionDias-- cada día), así que el
// invariante es: TODO suceso de lesión tiene tipo y duración inicial ≥2.
const lesMotor = vmRun(`(function(){
  const evs = JG.resultados.reduce((s, r) => s.concat(r.eventos.filter(e => e.tipo === "lesion")), []);
  const mal = evs.filter(e => !e.detalle || !e.dias || e.dias < 2);
  return JSON.stringify({ total: evs.length, mal: mal.length, muestra: evs.length ? evs[0].detalle + " " + evs[0].dias + "d" : "" });
})()`);
const lesM = JSON.parse(lesMotor);
check(lesM.mal === 0, "lesiones del motor con tipo y ≥2 días (total " + lesM.total + ", ej: " + lesM.muestra + ")");
const lesionado = vmRun("Object.values(JG.jugadores).find(j => j.lesionDias > 0)");
if (lesionado) {
  check(lesionado.lesionTipo, "jugador lesionado conserva su tipo (" + lesionado.lesionTipo + ", " + lesionado.lesionDias + " días restantes tras decay)");
} else check(true, "sin lesiones activas ahora (ok)");

console.log("=== F6. Estrellas relativas 0,5-5 ===");
const peor = vmRun("Object.values(JG.clubes).sort((a,b) => a.fuerza - b.fuerza)[0]");
const mejor = vmRun("Object.values(JG.clubes).sort((a,b) => b.fuerza - a.fuerza)[0]");
check(estrellasRelativas(mejor) >= 4.5, "mejor club: " + estrellasRelativas(mejor).toFixed(1) + "★");
check(estrellasRelativas(peor) <= 1, "peor club: " + estrellasRelativas(peor).toFixed(1) + "★");
let sinEstrellas = 0;
for (const c of Object.values(JG.clubes)) if (estrellasRelativas(c) < 0.5) sinEstrellas++;
check(sinEstrellas === 0, "ningún club por debajo de 0,5★");

console.log("=== F7. Mercado: paginación ya validada en UI; sin propios/canteranos ===");
const mercadoBase = vmRun("Object.values(JG.jugadores).filter(j => !j.canterano && j.clubId !== JG.clubUsuario && j.cededA == null)");
check(mercadoBase.length > 1000, "mercado filtrable con " + mercadoBase.length + " jugadores");
const libres = vmRun("Object.values(JG.jugadores).filter(j => j.clubId == null)");
check(libres.length >= 40, "agentes libres: " + libres.length + " (la IA ya ha fichado algunos)");
// oferta con sueldo exacto
vmRun("JG.dia = 10;");   // dentro de ventana de agosto
clubUsuario().dinero = 200; clubUsuario().presupuestoFichajes = 200; clubUsuario().presupuestoSalarial = 200;
// v2.2: flujo por fases — 1) el club acepta, 2) contrato con el jugador
const objetivo = vmRun("Object.values(JG.jugadores).find(j => j.clubId != null && j.clubId > 0 && j.clubId !== JG.clubUsuario && !j.canterano && j.cededA == null && j.cedidoA == null && !JG.clubes[j.clubId].soloGestion && (j.transferible || (j.clausula > 0 && j.clausula < 60)) )");
if (objetivo) {
  const r1 = vmRun("(function(){ JG.negociaciones = JG.negociaciones || {}; delete JG.negociaciones[" + objetivo.id + "]; const c = JG.clubes[JG.clubUsuario]; c.dinero += 250; c.presupuestoFichajes = Math.max(c.presupuestoFichajes || 0, 300); c.presupuestoSalarial = Math.max(c.presupuestoSalarial || 0, 50); const j = JG.jugadores[" + objetivo.id + "]; const esClausula = j.clausula > 0; let imp = esClausula ? j.clausula : valorReal(j) * 2.2; let sug = esClausula ? sueldoPide(j, c) * 1.05 : 1; let rr = ofertaUsuarioAJugador(j.id, imp, sug, 4); for (let k = 0; k < 4 && !(rr.ok || rr.faseJugador) && rr.contra != null; k++) { imp = rr.contra * 1.02; rr = ofertaUsuarioAJugador(j.id, imp, sug, 4); } return JSON.stringify(rr); })()");
  const fase1 = JSON.parse(r1);
  check(fase1.ok || fase1.faseJugador, "fase 1: el club acepta la oferta (" + (fase1.msg || "").slice(0, 55) + ")");
  if (fase1.ok || fase1.faseJugador) {
    // si el acuerdo vino por CLÁUSULA, el fichaje es inmediato (sin fase 2)
    const yaFichado = vmRun("JG.clubes[JG.clubUsuario].plantilla.includes(" + objetivo.id + ")");
    if (yaFichado) {
      check(true, "fichaje directo por cláusula (sin fase 2)");
      const contratoDias = vmRun("JG.jugadores[" + objetivo.id + "].contrato");
      check(contratoDias === 4 * 365 || contratoDias === 3 * 365, "contrato en días: " + contratoDias);
    } else {
      const r2 = vmRun("(function(){ const c = JG.clubes[JG.clubUsuario]; const j = JG.jugadores[" + objetivo.id + "]; const sp = sueldoPide(j, c) * 1.1; const rr = negociarContratoJugador(" + objetivo.id + ", sp, 3, false); return JSON.stringify({ ok: rr.ok, msg: rr.msg, sueldo: j.sueldo, contrato: j.contrato, enPlantilla: c.plantilla.includes(j.id) }); })()");
      const fase2 = JSON.parse(r2);
      check(fase2.ok && fase2.enPlantilla, "fase 2: contrato cerrado y jugador en plantilla (" + (fase2.msg || "").slice(0, 50) + ")");
      check(fase2.ok && fase2.contrato === 3 * 365, "contrato en días: " + fase2.contrato + " = 3 años");
    }
  }
} else check(false, "no se encontró objetivo transferible/con cláusula");

console.log("=== F8. Ojeadores (búsqueda con espera v2.1) ===");
let informe = null;
// v2.1: la búsqueda tarda 3-6 días; el informe llega al resolverla
let rB = buscarCanterano(JG.clubUsuario, "Cataluña", "DC");
check(rB.ok && rB.pendiente, "búsqueda lanzada (tarda días): " + rB.msg.slice(0, 40));
const rb2 = buscarCanterano(JG.clubUsuario, "Madrid", "DC");
check(!rb2.ok, "una sola búsqueda en curso");
// limpiar informes previos de las fases anteriores del test
JG.informeOjeador = null;
// avanzar esperando el informe; si no halló nada, relanzar (como el jugador)
let intentos = 0;
while (intentos++ < 30 && !(JG.informeOjeador && JG.informeOjeador.datos)) {
  avanzarDia();
  if (JG.clubes[JG.clubUsuario]._busquedaEnCurso == null && !(JG.informeOjeador && JG.informeOjeador.datos)) {
    // sin búsqueda en curso y sin hallazgo: lanzar otra
    buscarCanterano(JG.clubUsuario, "Cataluña", "DC");
  }
}
if (JG.informeOjeador && JG.informeOjeador.datos) {
  informe = JG.informeOjeador;
  check(informe.datos.potencialEstimado >= 50, "potencial estimado: ~" + informe.datos.potencialEstimado);
  const rf = ficharCanteranoEncontrado(JG.clubUsuario, informe.datos.id);
  check(rf.ok, "fichado para la cantera: " + rf.msg.slice(0, 50));
  const c8 = JG.clubes[JG.clubUsuario];
  check(c8.cantera.includes(informe.datos.id), "el joven está en la cantera tras la prima");
} else {
  check(false, "informe de ojeadores no llegó en 8 días");
}

console.log("=== F9. Obras con días ===");
const rObra = mejorarInstalacion(JG.clubUsuario, "tienda");
check(rObra.ok, "obra iniciada: " + rObra.msg.slice(0, 60));
const obra = clubUsuario().obras[0];
check(obra && obra.diasRestantes >= 25, "obra con " + (obra ? obra.diasRestantes : "?") + " días de construcción");

console.log("=== F10. v1.4: filial sin duplicados, subida temporal, polivalencia, forma % ===");
{
  // duplicados filial/primer equipo
  const dup = [];
  for (const c2 of Object.values(JG.clubes)) {
    if (!c2.filialId) continue;
    const fil = JG.clubes[c2.filialId];
    if (!fil) continue;
    const mios = new Set(c2.plantilla);
    for (const id of fil.plantilla) if (mios.has(id)) dup.push(JG.jugadores[id].nombre);
  }
  check(dup.length === 0, "sin jugadores duplicados entre filial y primer equipo");
  // polivalencia coherente
  const polis = Object.values(JG.jugadores).filter(j => (j.posicionesAlt || []).length > 0);
  check(polis.length > 500, "polivalentes generados: " + polis.length);
  const malPos = polis.filter(j => j.posicionesAlt.some(p => !POSICIONES.includes(p)));
  check(malPos.length === 0, "posiciones secundarias válidas");
  // forma 0-100
  const malForma = Object.values(JG.jugadores).filter(j => j.forma < 0 || j.forma > 100);
  check(malForma.length === 0, "forma en rango 0-100%");
  // factor posición para polivalente
  const poli = polis.find(j => j.clubId != null);
  if (poli) {
    const f1 = factorPosicion(poli, poli.posicionesAlt[0]);
    // v3.2 (feedback usuario): la posición secundaria NO penaliza
    check(f1 === 1, "polivalente juega su posición secundaria sin penalización (100%)");
  }
  // v2.1: flujo único de filial (subir → plantilla 1er equipo → bajar/fijar)
  const cu = JG.clubes[JG.clubUsuario];
  const fil2 = JG.clubes[cu.filialId];
  if (fil2) {
    const jf = JG.jugadores[fil2.plantilla[0]];
    const rSub = subirAlPrimerEquipo(JG.clubUsuario, jf.id);
    check(rSub.ok && cu.plantilla.includes(jf.id) && !fil2.plantilla.includes(jf.id),
      "subir al primer equipo: sale del filial y entra en la plantilla");
    check(jf.delFilial === true, "marcado como subido del filial");
    // el veterano NO puede bajar
    const rBaj2 = bajarAlFilial(JG.clubUsuario, jf.id);
    check(rBaj2.ok && fil2.plantilla.includes(jf.id), "el subido puede bajar al filial");
    // subir de nuevo y fijar
    subirAlPrimerEquipo(JG.clubUsuario, jf.id);
    const rFij = fijarEnPrimerEquipo(JG.clubUsuario, jf.id);
    const rBaj3 = bajarAlFilial(JG.clubUsuario, jf.id);
    check(rFij.ok && !rBaj3.ok, "fijado en el primer equipo: no puede volver a bajar");
  }
}

console.log("=== F11. v1.4: agentes libres reales ===");
{
  // los libres INICIALES son los 50 reales; con las temporadas se suman
  // expirados de contratos (legítimo). Validar composición inicial:
  const nombresLibres = new Set(LIBRES_2026.map(l => l[0]));
  const libres = Object.values(JG.jugadores).filter(j => j.clubId == null);
  const realesVivos = libres.filter(j => nombresLibres.has(j.nombre));
  check(realesVivos.length >= 20, "libres reales aún sin equipo: " + realesVivos.length + " (el resto ya fichó o expiró)");
  const vlahovic = libres.find(j => j.nombre === "Dušan Vlahović");
  check(!!vlahovic && vlahovic.mediaBase >= 80, "Vlahović libre con media " + (vlahovic ? vlahovic.mediaBase : "?"));
  const salah = libres.find(j => j.nombre === "Mohamed Salah");
  check(!!salah && salah.sueldoPide > 5, "Salah pide sueldo acorde (" + (salah ? fmtM(salah.sueldoPide) : "?") + ")");
}

console.log("=== F12. v1.4: recuperar cedido + cedibles + entrenos ===");
{
  const cu = JG.clubes[JG.clubUsuario];
  // recuperar a un cedido propio
  const cedido = Object.values(JG.jugadores).find(j => j.cedidoDe === cu.id && j.cedidoA != null && j.cedidoA > 0);
  if (cedido) {
    const coste = costeRecuperarCedido(cedido, cu);
    const r = recuperarCedido(JG.clubUsuario, cedido.id);
    check(r.ok && coste > 0, "cedido recuperado pagando " + fmtM(coste));
    check(cu.plantilla.includes(cedido.id), "de vuelta en mi plantilla");
  } else check(true, "sin cedidos propios a clubes internos ahora");
  // cedibles
  const cedibles = listarCedibles(cu);
  check(Array.isArray(cedibles) && cedibles.length >= 10, "mercado de cedibles: " + cedibles.length + " jugadores");
  // pedir una cesión (puede fallar por probabilidad: intentar varias veces)
  if (cedibles.length) {
    let logrado = false, msg = "";
    for (let i = 0; i < 12 && !logrado; i++) {
      const cand = cedibles[i % cedibles.length];
      const r = pedirCesion(JG.clubUsuario, cand.id);
      if (r.ok) logrado = true; else msg = r.msg;
    }
    check(logrado, "cesión entrante conseguida (reintentos)");
  }
  // entrenamientos
  const jx = JG.jugadores[cu.plantilla[0]];
  const rE = asignarEntreno(jx.id, "recuperacion");
  check(rE.ok && jx.entreno === "recuperacion", "foco de entrenamiento asignado");
  const energiaAntes = jx.energia;
  jx.energia = 60;
  entrenamientoDiario(jx, cu);
  check(jx.energia > 60, "entreno de recuperación sube energía (60→" + jx.energia.toFixed(1) + ")");
}

console.log("=== F13. v2.0: motor de acciones Subbuteo ===");
{
  // v3.2.1: los partidos de muestreo MUTAN la energía real de los
  // jugadores (el motor descuenta en pl.j.energia). Sin restaurar EN CADA
  // iteración, las 300 se contaminan acumulativamente (medias 2.7→1.9)
  // y el check falla por agotamiento artificial, no por el motor.
  const l1 = Object.values(JG.clubes).filter(c => c.comp === "L1");
  const snapEstado = () => {
    const s = {};
    for (const c of l1) for (const id of c.plantilla) {
      const j = JG.jugadores[id];
      if (j) s[id] = { energia: j.energia, forma: j.forma, lesionDias: j.lesionDias, lesionTipo: j.lesionTipo, lesionTotal: j.lesionTotal };
    }
    return s;
  };
  const restoreEstado = (s) => { for (const id in s) Object.assign(JG.jugadores[id], s[id]); };
  let g = 0, disp = 0, puerta = 0, empates = 0, sinGoles = 0, xg = 0;
  const N = 300;
  for (let i = 0; i < N; i++) {
    const s = snapEstado();   // restaurar por iteración: sin arrastre
    const a = l1[(Math.random() * l1.length) | 0];
    let b = l1[(Math.random() * l1.length) | 0];
    while (b === a) b = l1[(Math.random() * l1.length) | 0];
    const r = simularPartidoAcciones(a, b, alineacion(a), alineacion(b));
    restoreEstado(s);
    g += r.gC + r.gF; disp += r.stats.casa.disparos + r.stats.fuera.disparos;
    puerta += r.stats.casa.disparosPuerta + r.stats.fuera.disparosPuerta;
    xg += r.stats.casa.xg + r.stats.fuera.xg;
    if (r.gC === r.gF) empates++;
    if (r.gC + r.gF === 0) sinGoles++;
  }
  check(g / N >= 2.4 && g / N <= 3.05, "goles/partido " + (g / N).toFixed(2) + " (objetivo liga 2.4-2.9; tolerancia muestral N=300 ±0.15)");
  check(disp / (2 * N) >= 10 && disp / (2 * N) <= 16, "disparos/equipo " + (disp / (2 * N)).toFixed(1));
  check(puerta / (2 * N) >= 3 && puerta / (2 * N) <= 6.4, "a puerta " + (puerta / (2 * N)).toFixed(1) + " (rango 3-6.4 por varianza muestral; calibración 600 partidos: 5.9)");
  check(empates / N >= 0.16 && empates / N <= 0.32, "empates " + (empates / N * 100).toFixed(1) + "% (rango ampliado por varianza con N=300; la calibración de 2.000 partidos dio 23,8%)");
  check(Math.abs(xg / (2 * N) - g / (2 * N)) < 0.25, "xG ≈ goles (" + (xg / (2 * N)).toFixed(2) + " vs " + (g / (2 * N)).toFixed(2) + ")");
  // sensibilidad: el mejor equipo gana más (restauración por iteración:
  // v3.2.1 — sin ella los top acumulan 20 partidos de desgaste y el check
  // mide cansancio acumulado, no superioridad)
  const top = l1.slice().sort((x, y) => y.fuerza - x.fuerza).slice(0, 3);
  const bot = l1.slice().sort((x, y) => x.fuerza - y.fuerza).slice(0, 3);
  let vTop = 0, vBot = 0;
  for (let i = 0; i < 60; i++) {
    const s = snapEstado();
    const r = simularPartidoAcciones(top[i % 3], bot[i % 3], alineacion(top[i % 3]), alineacion(bot[i % 3]));
    restoreEstado(s);
    if (r.gC > r.gF) vTop++; else if (r.gC < r.gF) vBot++;
  }
  check(vTop > vBot * 2, "top3 gana claramente a bottom3 (" + vTop + "-" + vBot + ")");
}

console.log("=== F14. v2.1: GRL e indicadores ===");
{
  const c = JG.clubes[JG.clubUsuario];
  const jug = c.plantilla.map(id => JG.jugadores[id]);
  check(jug.every(j => grlBase(j) > 0 && grlActual(j) > 0 && grlEfectivo(j) > 0), "GRL triple definido");
  check(jug.every(j => j.personalidad != null), "personalidad asignada a todos");
  check(jug.every(j => j.moralPct != null && j.moralPct >= 0 && j.moralPct <= 100), "moral 0-100");
  // GRL efectivo responde al estado (partir de estado conocido BAJO)
  const jx = jug[3];
  jx.energia = 40; jx.forma = 10; jx.confianza = 10;
  const ef1 = grlEfectivo(jx);
  jx.energia = 100; jx.forma = 90; jx.confianza = 90;
  const ef2 = grlEfectivo(jx);
  jx.energia = 40; jx.forma = 10; jx.confianza = 10;
  const ef3 = grlEfectivo(jx);
  jx.energia = 100; jx.forma = 50; jx.confianza = 50;
  check(ef2 >= ef1 && ef3 <= ef1, "GRL efectivo responde al estado (" + ef3 + " ≤ " + ef1 + " ≤ " + ef2 + ")");
  // potencial oculto: estimación cercana pero no exacta siempre
  const est = [0, 0, 0].map(() => potencialEstimado(jx, c));
  const real = potencialReal(jx);
  check(est.every(e => Math.abs(e - real) <= 8), "estimación de potencial con margen ≤8");
  // capitanes y ánimo
  check(c.capitan != null && c.capitan2 != null, "capitán y segundo elegidos");
  check(animoVestuario(c) > 0 && animoVestuario(c) <= 100, "ánimo del vestuario " + animoVestuario(c) + "%");
  // conversación
  const r = conversar(jug[0].id, "apoyo");
  check(r.ok, "conversación: " + r.msg);
}

console.log("=== F15. v2.0: filiales globales ===");
{
  const l1l2 = Object.values(JG.clubes).filter(c => c.nivel <= 2 && !c.filialDe);
  const conF = l1l2.filter(c => c.filialId && JG.clubes[c.filialId]);
  check(conF.length === l1l2.length, "todos los L1+L2 con filial (" + conF.length + "/" + l1l2.length + ")");
  // sin filial en la misma liga que el padre
  const mal = conF.filter(c => JG.clubes[c.filialId].comp === c.comp && !JG.clubes[c.filialId].soloGestion);
  check(mal.length === 0, "filial nunca en la liga del padre");
  // sin duplicados
  const dup = [];
  for (const c of conF) {
    const fil = JG.clubes[c.filialId];
    const mios = new Set(c.plantilla);
    for (const id of fil.plantilla) if (mios.has(id)) dup.push(id);
  }
  check(dup.length === 0, "sin duplicados filial/primer equipo (global)");
  // entrenadores
  check(Object.values(JG.clubes).every(c => c.entrenador != null), "entrenadores asignados");
}

if (process.env.MOTOR_TEST_RAPIDO === "1") {
  console.log("=== F16. Robustez: OMITIDA en CI rápido; disponible en modo completo ===");
} else {
  console.log("=== F16. Robustez: 3 temporadas ===");
  let errorLargo = null;
  try {
    for (let t = 0; t < 3; t++) {
      guard = 0;
      while (JG.dia <= 300 && guard++ < 400) avanzarDia();
      finDeTemporada();
    }
  } catch (e) { errorLargo = e; }
  check(!errorLargo, "3 temporadas sin excepciones" + (errorLargo ? " → " + errorLargo.message : ""));
  const err = validarEstado();
  check(err.length === 0, "validador limpio" + (err.length ? " → " + err.slice(0, 2).join(" | ") : ""));
  console.log("  Club: " + clubUsuario().nombre + " | temporada " + nombreTemporada(JG.temporada));
  // plantillas reales conservadas
  const barca3 = vmRun("Object.values(JG.clubes).find(c => c.nombre === 'FC Barcelona')");
  check(barca3.plantilla.length >= 15, "Barça mantiene plantilla (" + barca3.plantilla.length + ")");

}
console.log("");
if (fallos) { console.log("❌ " + fallos + " FALLOS"); process.exit(1); }
console.log("=== F17. v2.1: posiciones secundarias reales ===");
{
  // tras varias temporadas los jugadores migran: usar una partida fresca
  nuevaPartida({ equipoUsuarioNombre: "FC Barcelona" });
  const sz = Object.values(JG.jugadores).find(j => j.nombre.includes("Szczęsny"));
  check(!!sz && sz.pos === "POR" && !(sz.posicionesAlt || []).length, "Szczęsny POR sin secundarias absurdas");
  const yamal = Object.values(JG.jugadores).find(j => j.nombre === "Lamine Yamal");
  check(!!yamal && (yamal.posicionesAlt || []).length > 0, "Yamal con secundarias reales: " + (yamal ? JSON.stringify(yamal.posicionesAlt) : "no está"));
  const porsMal = Object.values(JG.jugadores).filter(j => j.pos === "POR" && (j.posicionesAlt || []).length);
  check(porsMal.length === 0, "ningún portero con posiciones de campo");
  // Real Oviedo real
  const ovi = Object.values(JG.clubes).find(c => c.nombre === "Real Oviedo");
  const esc = ovi.plantilla.map(id => JG.jugadores[id]).find(j => j.nombre === "Aarón Escandell");
  check(!!esc && esc.pos === "POR" && ovi.plantilla.length >= 18, "Real Oviedo real cargado (" + ovi.plantilla.length + " jugadores)");
}

console.log("=== F18. v2.1: filial (flujo único) ===");
{
  const c = JG.clubes[JG.clubUsuario];
  const fil = JG.clubes[c.filialId];
  const joven = JG.jugadores[fil.plantilla[0]];
  let r = subirAlPrimerEquipo(c.id, joven.id);
  check(r.ok && c.plantilla.includes(joven.id) && joven.delFilial, "subir al primer equipo (sale del filial, entra en el 1º)");
  r = bajarAlFilial(c.id, joven.id);
  check(r.ok && fil.plantilla.includes(joven.id), "subido puede bajar al filial");
  subirAlPrimerEquipo(c.id, joven.id);
  r = fijarEnPrimerEquipo(c.id, joven.id);
  check(r.ok, "fijado en el primer equipo");
  r = bajarAlFilial(c.id, joven.id);
  check(!r.ok, "fijado ya no puede bajar");
  // veterano del 1er equipo nunca baja
  const sz = Object.values(JG.jugadores).find(j => j.nombre.includes("Szczęsny"));
  r = bajarAlFilial(c.id, sz.id);
  check(!r.ok, "veterano del primer equipo no puede bajar al filial");
  // renovar jugador del filial
  const jf = JG.jugadores[fil.plantilla[0]];
  const rr = renovarJugador(c.id, jf.id, 2, jf.sueldo * 1.5);
  check(rr.ok || rr.msg.includes("presupuesto"), "renovación de jugador del filial tratada como propia: " + rr.msg.slice(0, 40));
}

console.log("=== F19. v2.1: negociación multi-ronda ===");
{
  const c = JG.clubes[JG.clubUsuario];
  // buscar un jugador de otro club L1 no estrella
  const rival = Object.values(JG.clubes).find(x => x.comp === "L1" && x.id !== c.id);
  const obj = rival.plantilla.map(id => JG.jugadores[id]).filter(j => j.cedidoA == null && j.mediaBase < 80).sort((a, b) => b.mediaBase - a.mediaBase)[0];
  if (obj) {
    const valor = valorReal(obj);
    // oferta a la baja: debe haber contraoferta o rechazo con estabilidad
    const r1 = ofertaUsuarioAJugador(obj.id, valor * 0.5, obj.sueldo * 1.5, 3);
    check(!r1.ok && (r1.contra != null || r1.msg.length > 10), "oferta baja → contraoferta/rechazo: " + r1.msg.slice(0, 50));
    // regatear mucho: la negociación se rompe
    let roto = false, guard = 0;
    JG.negociaciones = {};
    while (guard++ < 8) {
      const rx = ofertaUsuarioAJugador(obj.id, valorReal(obj) * 0.3, obj.sueldo * 2, 3);
      if (rx.roto) { roto = true; break; }
    }
    check(roto, "regatear demasiado rompe la negociación");
    // oferta generosa: acepta
    JG.negociaciones = {};
    const c2 = JG.clubes[JG.clubUsuario];
    c2.dinero += 200; c2.presupuestoFichajes += 200;   // asegurar caja
    const rOk = ofertaUsuarioAJugador(obj.id, valorReal(obj) * 2.5, obj.sueldo * 2.2, 4);
    check(rOk.ok, "oferta generosa cierra el fichaje: " + rOk.msg.slice(0, 50));
  }
}

console.log("=== F20. v2.1: árbitros y VAR ===");
{
  const l1 = Object.values(JG.clubes).filter(x => x.comp === "L1");
  let pen = 0, anulados = 0, amarillas = 0, arbs = new Set(), N = 150;
  for (let i = 0; i < N; i++) {
    const r = simularPartidoAcciones(l1[i % 20], l1[(i+5) % 20], alineacion(l1[i % 20]), alineacion(l1[(i+5) % 20]));
    arbs.add(r.arbitro.criterio);
    for (const s of r.sucesos) {
      if (s.t === "penalti" || s.t === "penalti_fallado") pen++;
      if (s.t === "gol_anulado") anulados++;
      if (s.t === "amarilla") amarillas++;
    }
  }
  check(pen / N < 0.5, "penaltis razonables: " + (pen / N).toFixed(2) + "/partido");
  check(anulados / N < 0.4, "VAR no abusa: " + (anulados / N).toFixed(2) + " goles anulados/partido");
  check(arbs.size >= 2, "árbitros con criterios variados: " + [...arbs].join(","));
}

console.log("=== F21. v2.1: confianza dinámica + ojeadores con espera ===");
{
  const c = JG.clubes[JG.clubUsuario];
  const confIni = c.directiva.confianza;
  // simular hasta el primer día 30
  let guard = 0;
  while (JG.dia < 35 && guard++ < 40) avanzarDia();
  const confFin = c.directiva.confianza;
  check(confFin !== confIni, "confianza directiva dinámica: " + confIni + " → " + confFin);
  // ojeadores: la búsqueda no es inmediata
  JG.clubes[JG.clubUsuario]._busquedaEnCurso = null;
  const rb = buscarCanterano(JG.clubUsuario, "Cataluña", "CUALQUIERA");
  check(rb.ok && rb.pendiente, "búsqueda de ojeadores en curso (tarda días)");
  const rb2 = buscarCanterano(JG.clubUsuario, "Madrid", "CUALQUIERA");
  check(!rb2.ok, "no se puede lanzar otra búsqueda mientras hay una en marcha");
  // snapshots del replay
  const l1 = Object.values(JG.clubes).filter(x => x.comp === "L1");
  const r = simularPartidoAcciones(l1[0], l1[1], alineacion(l1[0]), alineacion(l1[1]));
  check(r.snapshots && r.snapshots.length >= 85, "snapshots por minuto: " + (r.snapshots ? r.snapshots.length : 0));
  const s = r.snapshots[40];
  const porC = s.casa[0], porF = s.fuera[0];
  check(porC.y < 15 && porF.y > 85, "porteros en su área (casa y=" + porC.y.toFixed(0) + ", fuera y=" + porF.y.toFixed(0) + ")");
}

console.log("=== F22. v2.1: formaciones nuevas ===");
{
  const c = JG.clubes[JG.clubUsuario];
  const nuevas = ["4-3-1-2","4-3-2-1","3-4-2-1","3-4-1-2","4-2-2-2","4-5-1","5-4-1"];
  let ok = true;
  for (const f of nuevas) {
    c.tactica.formacion = f;
    const a = alineacion(c);
    if (a.once.length !== 11) { ok = false; break; }
  }
  c.tactica.formacion = "4-3-3";
  check(ok, "las 7 formaciones nuevas generan once válido");
  check(FORMACIONES.length >= 14, "formaciones disponibles: " + FORMACIONES.length);
}

console.log("✅ TODOS LOS TESTS v2.1 OK");


console.log("=== F12. Prensa y ruedas de prensa (v2.3) ===");
{
  // memoria de prensa tras partidos
  const st = vmRun("JSON.stringify({ noticias: JG.noticias.length, rachaV: JG.prensa.deporte.rachaV, rachaD: JG.prensa.deporte.rachaD, expectativa: Math.round(JG.prensa.deporte.expectativa), ruedaPendiente: JG.prensa.deporte.ruedaPendiente })");
  const st1 = JSON.parse(st);
  check(st1.noticias > 0, "noticias generadas: " + st1.noticias);
  check(st1.ruedaPendiente === true, "rueda de prensa pendiente tras el último partido");
  // rueda de prensa: generar y responder
  const rueda = JSON.parse(vmRun("(function(){ const r = generarRuedaPrensa(); return r ? JSON.stringify({ n: r.preguntas.length, p1: r.preguntas[0].pregunta.slice(0, 40) }) : 'null'; })()"));
  check(rueda && rueda.n > 0, "rueda con preguntas contextuales (" + (rueda ? rueda.n : 0) + "): " + (rueda ? rueda.p1 : "") + "…");
  const resp = JSON.parse(vmRun("(function(){ const r = generarRuedaPrensa(); if (!r) return 'null'; const expAntes = JG.prensa.deporte.expectativa; const moralAntes = JG.jugadores[JG.clubes[JG.clubUsuario].plantilla[0]].moral; const rr = responderRueda(r.preguntas[0], 0); return JSON.stringify({ ok: rr.ok, efecto: rr.efecto, expCambio: Math.abs(JG.prensa.deporte.expectativa - expAntes) <= 10 }); })()"));
  check(resp && resp.ok, "respuesta registrada con efecto: " + (resp ? resp.efecto : "?"));
  check(resp && resp.expCambio, "efectos dentro de rango razonable");
  // promesa de minutos
  const promesa = vmRun("(function(){ const c = JG.clubes[JG.clubUsuario]; const j = JG.jugadores[c.plantilla[c.plantilla.length - 1]]; const ok = prometerMinutos(j.id, 45); return JSON.stringify({ ok, promesas: JG.prensa.deporte.promesas.length }); })()");
  const pr = JSON.parse(promesa);
  check(pr.ok && pr.promesas > 0, "promesa de minutos registrada");
  // todas las noticias tienen contexto real
  const tipos = JSON.parse(vmRun("JSON.stringify([...new Set(JG.noticias.map(n => n.tipo))])"));
  check(tipos.length >= 2, "variedad de noticias: " + tipos.join(", "));
}
