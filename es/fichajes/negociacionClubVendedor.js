// FASES 3-5 — negociacion.js (1/3). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Fase 1 de las transferencias: negociación multi-ronda con el club vendedor (precios, estabilidad, cooldown y rupturas).
// Procede del monolítico negociacion.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - precioSolicitado: precio de partida del vendedor (valor ×1.25 ajustado por rumor/nivel/estrella).
//   - flexibilidadVendedor: margen máximo de bajada del vendedor (5-45%).
//   - sueldoPide: sueldo que pide el jugador según destino, personalidad y exposición.
//   - negDe: estado persistente de la negociación por jugador (rondas, estabilidad, fase).
//   - negEnCooldown: true si la negociación está en espera (7 días) tras ruptura.
//   - diasCooldown: días restantes de cooldown.
//   - negociarConClub: fase 1 con el vendedor: acepta/contraroferta/rechaza/rompe según estabilidad.
import { cerrarFiltracion, filtrarNegociacion } from "../rumores/index.js";
import { DIAS_ANIO, JG, clamp, fmtM, personalidadDe, rndInt, sueldoDesdeMedia, valorReal } from "../core/index.js";
;
;

// ============================================================
// NEGOCIACIONES v2.1 — transferencias y cesiones realistas
//
// Transferencias:
//  · Multi-ronda: club y jugador responden con contraofertas.
//  · Estabilidad de la negociación (0-100%): baja si tus ofertas
//    se alejan de lo que piden o llevas muchas rondas. Si llega a
//    0, el club corta la conversación ("negociación rota") unos
//    días. Paciencia y margen dependen del club y del jugador.
//  · El sueldo y los años también negocian con el jugador y con
//    su moral/ambición (personalidad ambiciosa pide más).
//
// Cesiones:
//  · Al poner un jugador cedible, LLEGAN ofertas de cesión de
//    clubes IA (coste de cesión negociable, aceptar/rechazar).
//  · Al pedir una cesión, el club dueño puede pedir un coste y
//    negociar; también puede rechazar.
// ============================================================
// ---------- utilidades de negociación ----------
// valor de mercado de referencia para un club vendedor
function precioSolicitado(j, vendedor, comprador) {
  let p = valorReal(j) * 1.25;
  // v2.8: un rumor/filtración viva endurece la posición del vendedor
  if (j._precioEndurecido) p *= j._precioEndurecido;
  if (j.transferible) p *= 0.85;
  // valorReal(j) ya descuenta contrato corto y edad >= 32; solo ajuste leve por situación
  if (j.contrato <= DIAS_ANIO * 0.5) p *= 0.90;
  if (j.edad >= 31) p *= 0.92;
  if (vendedor.nivel > comprador.nivel) p *= 1.3;        // no quiere vender a un rival de arriba
  if (vendedor.nivel < comprador.nivel) p *= 1.1;
  if (j.mediaBase >= vendedor.fuerza + 4) p *= 1.5;      // estrella del equipo
  return +(p).toFixed(1);
}
// margen de flexibilidad del vendedor según su "necesidad" de vender

function flexibilidadVendedor(j, vendedor) {
  let f = 0.10;   // puede bajar hasta un 10% de lo pedido
  if (j.transferible) f += 0.20;
  if (j.contrato <= DIAS_ANIO * 0.5) f += 0.15;
  if (vendedor.dinero < 0) f += 0.15;                     // apuros económicos
  if (j.edad >= 30) f += 0.05;
  if (vendedor.nivel === 1 && j.mediaBase < 78) f += 0.05;
  return clamp(f, 0.05, 0.45);
}
// sueldo que pide el jugador según club destino y su personalidad

function sueldoPide(j, comprador) {
  let s = sueldoDesdeMedia(j.mediaBase, comprador.nivel, j.mediaBase >= 85);
  // v2.8: la exposición mediática (filtración viva) sube sus exigencias
  if (j._extraSalario) s *= (1 + j._extraSalario);
  if (j.contrato <= DIAS_ANIO * 0.5) s *= 1.15;
  if (personalidadDe(j) === "ambicioso" && comprador.nivel > 1) s *= 1.1;
  if (personalidadDe(j) === "leal" && j.clubId != null) s *= 0.95;
  if (j.mediaBase >= 88) s *= 1.12;
  return +s.toFixed(2);
}

// ---------- estado de negociación (persistente) ----------
// JG.negociaciones[idJugador] = { rondas, estabilidad, precioPide, sueldoPide,
//                                 rotaHasta, fase: "club"|"jugador"|"acuerdo" }

function negDe(j) {
  if (!JG.negociaciones) JG.negociaciones = {};
  if (!JG.negociaciones[j.id]) {
    JG.negociaciones[j.id] = { rondas: 0, estabilidad: 100, fase: "club" };
  }
  return JG.negociaciones[j.id];
}
// ¿está en cooldown este jugador? (7 días tras ruptura o no-acuerdo)

function negEnCooldown(j) {
  const neg = JG.negociaciones && JG.negociaciones[j.id];
  if (!neg) return false;
  const hasta = Math.max(neg.cooldownHasta || 0, neg.rotaHasta || 0);
  return hasta > 0 && JG.dia < hasta;
}

function diasCooldown(j) {
  const neg = JG.negociaciones && JG.negociaciones[j.id];
  if (!neg) return 0;
  const hasta = Math.max(neg.cooldownHasta || 0, neg.rotaHasta || 0);
  return hasta > 0 ? Math.max(0, hasta - JG.dia) : 0;
}

// ===== FASE 1: negociar SOLO con el CLUB vendedor =====
// Devuelve { estado: "acepta"|"contraoferta"|"rechaza"|"rompe"|"cooldown",
//            pide, estabilidad, msg }

function negociarConClub(j, vendedor, comprador, importe) {
  if (typeof enVentanaFichajes === "function" && !enVentanaFichajes()) {
    return { estado: "cooldown", msg: "El mercado está cerrado (ventanas: agosto y enero)." };
  }
  // v2.8: la puja puede filtrarse (club vendedor/representante/periodista)
  if (comprador && comprador.esUsuario && typeof filtrarNegociacion === "function") {
    filtrarNegociacion(j.id, comprador.nombre, "oferta");
  }
  const neg = negDe(j);
  if (negEnCooldown(j)) {
    return { estado: "cooldown", msg: "Tendrás que esperar " + diasCooldown(j) + " día(s) para volver a negociar por " + j.nombre + "." };
  }
  if (neg.fase === "jugador") {
    return { estado: "ya-club-aceptado", msg: vendedor.nombre + " ya aceptó: la oferta pendiente es para el jugador (pestaña Ofertas).", pide: neg.precioAcordado };
  }
  if (neg.rondas === 0) {
    neg.precioPide = precioSolicitado(j, vendedor, comprador);
    neg.precioMin = +(neg.precioPide * (1 - flexibilidadVendedor(j, vendedor))).toFixed(1);
  }
  neg.rondas++;
  const flex = flexibilidadVendedor(j, vendedor);
  const paciencia = 2 + Math.round(flex * 6);
  // ¿acepta?
  if (importe >= neg.precioPide * 0.98) {
    neg.fase = "jugador";
    neg.precioAcordado = +importe.toFixed(1);
    neg.sueldoPide = sueldoPide(j, comprador);
    // crear oferta visible en la pestaña Ofertas (negociación con el jugador)
    if (!JG.ofertasRecibidas.some(o => o.jugador === j.id && o.tipo === "miFichaje" && !o.resuelta)) {
      JG.ofertasRecibidas.push({
        id: "mi" + JG.dia + "_" + j.id, tipo: "miFichaje", jugador: j.id,
        de: vendedor.id, importe: neg.precioAcordado, dia: JG.dia, resuelta: false,
        msg: "Acuerdo con " + vendedor.nombre + " por " + fmtM(neg.precioAcordado) + ": negocia el contrato con " + j.nombre + ".",
      });
    }
    return { estado: "acepta", pide: neg.precioAcordado, estabilidad: neg.estabilidad,
      msg: "¡" + vendedor.nombre + " acepta " + fmtM(importe) + "! Ahora negocia el contrato con " + j.nombre + " desde la pestaña Ofertas." };
  }
  // ¿ofensivamente baja? → enfado
  if (importe < neg.precioMin * 0.75) neg.estabilidad -= 30;
  else if (importe < neg.precioMin) neg.estabilidad -= 12;
  else neg.estabilidad -= 5;
  neg.estabilidad = clamp(neg.estabilidad, 0, 100);
  if (neg.estabilidad <= 0 || neg.rondas > paciencia) {
    neg.rotaHasta = JG.dia + rndInt(10, 25);
    neg.cooldownHasta = Math.max(neg.cooldownHasta || 0, JG.dia + 7);
    neg.rondas = 0; neg.estabilidad = 60; neg.fase = "club";
    if (typeof cerrarFiltracion === "function") cerrarFiltracion(j.id, "rotas");   // v2.8
    return { estado: "rompe", msg: "La negociación con " + vendedor.nombre + " por " + j.nombre + " se ha roto. Podrás volver a intentarlo en 7 días." };
  }
  // contraofuesta: cede según cercanía
  const cercania = importe / neg.precioPide;
  const bajada = clamp((cercania - 0.8) * 0.5 + 0.04, 0.02, flex);
  neg.precioPide = +Math.max(neg.precioMin, neg.precioPide * (1 - bajada)).toFixed(1);
  return { estado: "contraoferta", pide: neg.precioPide, estabilidad: neg.estabilidad,
    msg: vendedor.nombre + " no acepta: pide " + fmtM(neg.precioPide) + " por " + j.nombre + "." };
}

// ===== FASE 2: negociar SOLO con el JUGADOR (contrato) =====
// Se llama desde la pestaña Ofertas (oferta tipo miFichaje).

export { diasCooldown, flexibilidadVendedor, negDe, negEnCooldown, negociarConClub, precioSolicitado, sueldoPide };
