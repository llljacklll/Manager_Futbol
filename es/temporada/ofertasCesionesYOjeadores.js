// FASES 3-5 — engine2.js (8/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Módulo 8/19 de temporada: IA de mercado (necesidades, refuerzos, ofertas al usuario), bandeja de ofertas, cesiones IA y ojeadores.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - iaFichajes: mercado IA: refuerzos probabilísticos por necesidad + relleno de emergencia.
//   - analizarNecesidades: posición más necesitada del club IA (ideal, edad, contratos).
//   - iaRefuerzo: la IA ficha agente libre o paga por un transferible/fin de contrato asequible.
//   - decisionVendedor: umbral de venta del club IA según nivel, estrella, transferible y contrato.
//   - registrarOfertaRecibida: crea oferta pendiente en la bandeja del usuario (expira a 30 días).
//   - iaOfertasAUsuario: cada 14 días un club IA oferta por un transferible/barato del usuario.
//   - responderOferta: acepta/rechaza una oferta recibida (ejecuta traspaso o baja moral).
//   - iaCesiones: cada 60 días los clubes IA ceden jóvenes sin sitio a categorías afines.
//   - nivelOjeadores: nivel de ojeo 1-5 derivado de la cantera.
//   - buscarCanterano: lanza búsqueda de ojeadores por zona/posición con coste y espera.
import { potencialEstimado, potencialReal } from "../cantera/index.js";
import { JG, POSICIONES, POS_NOMBRE, clamp, clubUsuario, disponible, fechaTexto, fmtM, nombreAleatorio, nuevoJugador, pick, rnd, rndInt } from "../core/index.js";
import { registrarMovimiento } from "./economiaDiariaYEventos.js";
import { ejecutarTraspaso } from "./traspasos.js";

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

export { buscarCanterano, ficharCanteranoEncontrado, iaCesiones, nivelOjeadores, resolverBusquedaOjeadores, responderOferta };
