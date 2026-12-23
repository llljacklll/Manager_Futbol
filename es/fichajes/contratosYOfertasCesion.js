// FASES 3-5 — negociacion.js (2/3). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Fase 2 de transferencias (contrato con jugador y agentes libres) y generación de ofertas de cesión de la IA.
// Procede del monolítico negociacion.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - negociarContratoJugador: fase 2: contrato con el jugador (contraofertas convergentes, máx 4 rondas).
//   - negociarLibre: negociación convergente con agente libre por sueldo.
//   - iaOfertasCesiones: oferta de cesión de un club IA por un jugador cedible del usuario.
import { diasCooldown, negDe, negEnCooldown, sueldoPide } from "./negociacionClubVendedor.js";
import { JG, clamp, clubUsuario, enVentanaFichajes, fmtM, pick, rnd, sueldoDesdeMedia, valorReal } from "../core/index.js";
import { ejecutarTraspaso, margenSalarial, presupuestoDisponible, traspasoLibre } from "../temporada/index.js";

function negociarContratoJugador(jugadorId, sueldo, anios, paraFilial) {
  const c = JG.clubes[JG.clubUsuario];
  const comprador = paraFilial && c.filialId ? JG.clubes[c.filialId] : c;
  const j = JG.jugadores[jugadorId];
  if (!j) return { ok: false, msg: "Jugador no encontrado." };
  const neg = negDe(j);
  if (neg.fase !== "jugador") return { ok: false, msg: "No hay acuerdo con su club todavía." };
  const vendedor = JG.clubes[j.clubId];
  if (sueldo > margenSalarial(comprador)) {
    return { ok: false, msg: "No cabe en el presupuesto salarial: margen " + fmtM(margenSalarial(comprador)) + "/año." };
  }
  // estabilidad de la negociación con el jugador (su paciencia)
  if (neg.rondasJug == null) { neg.rondasJug = 0; }
  neg.rondasJug++;
  if (neg.sueldoPide == null) neg.sueldoPide = sueldoPide(j, comprador);
  if (sueldo >= neg.sueldoPide * 0.97) {
    // ¡acuerdo total! ejecutar traspaso
    const precio = neg.precioAcordado || 0;
    if (vendedor && precio > presupuestoDisponible(comprador)) {
      return { ok: false, msg: "El presupuesto ya no cubre el traspaso (" + fmtM(precio) + ")." };
    }
    if (vendedor) ejecutarTraspaso(vendedor, comprador, j, precio, { sueldo, anios });
    else traspasoLibre(j, comprador, sueldo, anios);
    // limpiar negociación y oferta
    JG.negociaciones[j.id] = { rondas: 0, estabilidad: 100, fase: "club" };
    const of = JG.ofertasRecibidas.find(o => o.jugador === j.id && o.tipo === "miFichaje" && !o.resuelta);
    if (of) of.resuelta = true;
    return { ok: true, msg: "¡Fichaje cerrado! " + j.nombre + (precio > 0 ? " por " + fmtM(precio) : "") + " · " + fmtM(sueldo) + "/año · " + anios + " año(s)." };
  }
  // contraoferta convergente del jugador
  const atractivo = comprador.nivel === 1 ? 0.5 : comprador.nivel === 2 ? 0.55 : 0.6;
  let nuevoPide = neg.sueldoPide * (1 - atractivo) + sueldo * atractivo;
  nuevoPide = Math.min(neg.sueldoPide, Math.max(nuevoPide, sueldo * 1.03, neg.sueldoPide * 0.9));
  neg.sueldoPide = +nuevoPide.toFixed(2);
  // paciencia del jugador: 3-5 rondas
  if (neg.rondasJug >= 4) {
    JG.negociaciones[j.id] = { rondas: 0, estabilidad: 100, fase: "club", cooldownHasta: JG.dia + 7 };
    const of = JG.ofertasRecibidas.find(o => o.jugador === j.id && o.tipo === "miFichaje" && !o.resuelta);
    if (of) of.resuelta = true;
    return { ok: false, msg: j.nombre + " se marcha sin acuerdo: no ha aceptado el contrato. Espera 7 días para volver a intentarlo.", roto: true };
  }
  return { ok: false, msg: j.nombre + " quiere más: pide unos " + fmtM(neg.sueldoPide) + "/año.", pideSueldo: neg.sueldoPide, rondas: neg.rondasJug };
}

// ===== AGENTE LIBRE: negociación convergente con estabilidad =====

function negociarLibre(j, comprador, sueldo, anios) {
  const neg = negDe(j);
  if (negEnCooldown(j)) {
    return { estado: "cooldown", msg: j.nombre + " no quiere hablar contigo todavía (" + diasCooldown(j) + " día(s) más)." };
  }
  if (neg.rondas === 0 || neg.sueldoPide == null) {
    neg.sueldoPide = j.sueldoPide || sueldoDesdeMedia(j.mediaBase, comprador.nivel, j.mediaBase >= 85);
  }
  neg.rondas++;
  if (sueldo >= neg.sueldoPide * 0.97) {
    neg.rondas = 0;
    return { estado: "acepta", msg: j.nombre + " acepta " + fmtM(sueldo) + "/año." };
  }
  // estabilidad baja si ofreces muy poco
  if (sueldo < neg.sueldoPide * 0.7) neg.estabilidad -= 25;
  else neg.estabilidad -= 8;
  neg.estabilidad = clamp(neg.estabilidad, 0, 100);
  if (neg.estabilidad <= 0 || neg.rondas > 4) {
    neg.cooldownHasta = JG.dia + 7;
    neg.rondas = 0; neg.estabilidad = 60;
    return { estado: "rompe", msg: j.nombre + " pierde la paciencia y corta la negociación. Espera 7 días." };
  }
  // contraoferta CONVERGENTE: se acerca a tu oferta, nunca sube
  const atractivo = comprador.nivel === 1 ? 0.5 : 0.55;
  let nuevoPide = neg.sueldoPide * (1 - atractivo) + sueldo * atractivo;
  nuevoPide = Math.min(neg.sueldoPide, Math.max(nuevoPide, sueldo * 1.04));
  neg.sueldoPide = +nuevoPide.toFixed(2);
  return { estado: "contraoferta", pide: neg.sueldoPide, estabilidad: neg.estabilidad,
    msg: j.nombre + " pide " + fmtM(neg.sueldoPide) + "/año." };
}

// ============================================================
// CESIONES v2.2 — ofertas de la IA y ejecución
// ============================================================
// IA: clubes interesados en ceder a jugadores del club del usuario.

function iaOfertasCesiones() {
  const c = JG.clubes[JG.clubUsuario];
  if (!c || !enVentanaFichajes()) return;
  if (Math.random() > 0.12) return;    // ~cada 8 días una oferta
  const candidatos = c.plantilla.map(id => JG.jugadores[id]).filter(j =>
    j && j.cedidoA == null && j.lesionDias === 0 && j.clubId === c.id &&
    (j.transferible || (j.pj <= 2 && j.edad <= 24) || (j.mediaBase < c.fuerza - 6 && j.edad <= 26))
  );
  if (!candidatos.length) return;
  const j = pick(candidatos);
  const posibles = Object.values(JG.clubes).filter(x =>
    x.id !== c.id && !x.esUsuario && !x.soloGestion && x.nivel >= c.nivel - 1 && x.nivel <= c.nivel + 1 &&
    x.plantilla.length < 24);
  if (!posibles.length) return;
  const destino = pick(posibles);
  const coste = +(valorReal(j) * rnd(0.05, 0.15)).toFixed(2);
  const idOferta = "ces" + JG.dia + "_" + j.id;
  if (JG.ofertasRecibidas.some(o => o.jugador === j.id && o.tipo === "cesion" && !o.resuelta)) return;
  JG.ofertasRecibidas.push({
    id: idOferta, tipo: "cesion", jugador: j.id, de: destino.id,
    coste, dia: JG.dia, resuelta: false, rondas: 0,
    msg: destino.nombre + " quiere llevarse a " + j.nombre + " cedido hasta final de temporada y paga " + fmtM(coste) + ".",
  });
}

// aceptar una oferta de cesión recibida (negociación por rondas, D9)

export { iaOfertasCesiones, negociarContratoJugador, negociarLibre };
