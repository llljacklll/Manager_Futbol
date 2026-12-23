// FASES 3-5 — engine2.js (7/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Módulo 7/19 de temporada: ventana de fichajes, oferta del usuario a club/jugador y ejecución de traspasos y cesiones.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - ofertaUsuarioAJugador: oferta del usuario: agente libre (negociarLibre) o club (fase 1 negociarConClub).
//   - traspasoLibre: ficha un agente libre (contrato en días, noticia, cierre de filtración).
//   - ejecutarTraspaso: traspaso entre clubes: plantillas, contrato, movimientos financieros y registro.
//   - cederJugador: cesión a destino elegido (delega en negociación).
//   - listarClubesParaCesion: destinos válidos de cesión para el usuario.
//   - generarLibresIniciales: crea los ~50 agentes libres 2026/27 desde LIBRES_2026.
import { cederJugadorNegociado, sueldoPide } from "../fichajes/index.js";
import { prensaFichaje } from "../prensa/index.js";
import { cerrarFiltracion, rumorFichajeReal } from "../rumores/index.js";
import { CONT, DIAS_ANIO, JG, POSICIONES, POS_NOMBRE, clubUsuario, enVentanaFichajes, fmtM, pick, rellenarPlantilla, rnd, rndInt, sueldoDesdeMedia, valorReal } from "../core/index.js";
import { margenSalarial, registrarMovimiento } from "./economiaDiariaYEventos.js";
import { jugadoresLibres, presupuestoDisponible } from "./instalacionesYMercado.js";

function traspasoLibre(j, club, sueldo, anios) {
  prensaFichaje(j, 0, club.esUsuario);   // v2.3: expectación de la afición
  try { rumorFichajeReal(j.id); cerrarFiltracion(j.id, "fichaje"); } catch (e) {}   // v2.8
  j.clubId = club.id;
  j.sueldo = sueldo != null ? sueldo : Math.max(j.sueldo, (j.sueldoPide || 1) * 0.9);
  j.contrato = (anios != null ? anios : rndInt(1, 3)) * DIAS_ANIO;
  if (!club.plantilla.includes(j.id)) club.plantilla.push(j.id);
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
  if (!comprador.plantilla.includes(jugador.id)) comprador.plantilla.push(jugador.id);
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

export { analizarNecesidades, cederJugador, decisionVendedor, ejecutarTraspaso, iaFichajes, iaOfertasAUsuario, iaRefuerzo, listarClubesParaCesion, registrarOfertaRecibida, traspasoLibre };
