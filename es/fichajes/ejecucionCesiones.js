// FASES 3-5 — negociacion.js (3/3). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Ejecución de cesiones: aceptación negociada de ofertas recibidas y cesión directa al club elegido por el usuario.
// Procede del monolítico negociacion.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - aceptarOfertaCesion: acepta/negocia oferta de cesión recibida (máx 3 rondas).
//   - cederJugadorNegociado: cede al club elegido si el destino muestra interés.
;
import { JG, clamp, clubUsuario, disponible, enVentanaFichajes, fmtM, rnd, valorReal } from "../core/index.js";
import { registrarMovimiento } from "../temporada/index.js";

function aceptarOfertaCesion(ofertaId, contraCoste) {
  const c = JG.clubes[JG.clubUsuario];
  const of = JG.ofertasRecibidas.find(o => o.id === ofertaId && !o.resuelta);
  if (!of || of.tipo !== "cesion") return { ok: false, msg: "Oferta no disponible." };
  const j = JG.jugadores[of.jugador];
  const destino = JG.clubes[of.de];
  if (!j || !destino) return { ok: false, msg: "Datos inválidos." };
  if (j.clubId !== c.id || j.cedidoA != null) { of.resuelta = true; return { ok: false, msg: "El jugador ya no está disponible." }; }
  let coste = of.coste;
  // v2.2 D9: negociación por rondas. El club sube su oferta si pides un
  // poco más; se retira si abusas. Máximo 3 rondas.
  if (contraCoste != null && contraCoste > coste) {
    of.rondas = (of.rondas || 0) + 1;
    const margen = coste * 1.9;
    if (contraCoste > margen) {
      of.resuelta = true;
      return { ok: false, msg: destino.nombre + " retira su interés por " + j.nombre + ": " + fmtM(contraCoste) + " es demasiado.", retirada: true };
    }
    if (of.rondas >= 3 && Math.random() < 0.5) {
      of.resuelta = true;
      return { ok: false, msg: destino.nombre + " se cansa de negociar y retira su oferta por " + j.nombre + ".", retirada: true };
    }
    if (Math.random() < 0.45 && contraCoste > coste * 1.35) {
      coste = contraCoste;   // acepta pagar lo que pides
    } else {
      const nuevo = +(coste + (contraCoste - coste) * rnd(0.35, 0.6)).toFixed(2);
      of.coste = nuevo;
      return { ok: false, msg: destino.nombre + " sube su oferta a " + fmtM(nuevo) + " por la cesión de " + j.nombre + " (ronda " + of.rondas + "/3).", contra: nuevo };
    }
  }
  // ejecutar cesión
  c.plantilla = c.plantilla.filter(id => id !== j.id);
  destino.plantilla.push(j.id);
  j.cedidoA = destino.id;
  j.cedidoDe = c.id;
  j.clubId = destino.id;
  j.cesionPct = 100;
  j.cesionOpcion = null;
  j.cesionHasta = "fin de temporada";
  registrarMovimiento(c, "Cesión: " + j.nombre + " (" + destino.nombre + ")", coste, "ventas");
  JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: j.id, de: c.id, a: destino.id, coste, tipo: "cesion" });
  of.resuelta = true;
  return { ok: true, msg: j.nombre + " cedido a " + destino.nombre + " por " + fmtM(coste) + "." };
}

// ceder a un club elegido por el usuario (el destino evalúa y paga coste)

function cederJugadorNegociado(clubUsuarioId, jugadorId, clubDestinoId) {
  const c = JG.clubes[clubUsuarioId];
  const j = JG.jugadores[jugadorId];
  const destino = JG.clubes[clubDestinoId];
  if (!c || !j || !destino) return { ok: false, msg: "Datos inválidos." };
  if (j.clubId !== c.id || j.cedidoA != null) return { ok: false, msg: "El jugador no está disponible en tu plantilla." };
  if (!enVentanaFichajes()) return { ok: false, msg: "Fuera de ventana de fichajes." };
  if (destino.nivel < c.nivel - 1 || destino.nivel > c.nivel) return { ok: false, msg: "Solo cesiones a categoría igual o una inferior." };
  let interes = 0.5;
  if (j.mediaBase >= destino.fuerza + 3) interes += 0.3;
  if (j.edad <= 23) interes += 0.1;
  if (j.transferible) interes += 0.1;
  if (Math.random() > clamp(interes, 0.1, 0.95)) {
    return { ok: false, msg: destino.nombre + " no ve sitio para " + j.nombre + " en su equipo." };
  }
  const coste = +(valorReal(j) * rnd(0.03, 0.12)).toFixed(2);
  c.plantilla = c.plantilla.filter(id => id !== jugadorId);
  destino.plantilla.push(jugadorId);
  j.cedidoA = destino.id;
  j.cedidoDe = c.id;
  j.clubId = destino.id;
  j.cesionPct = 100;
  j.cesionOpcion = null;
  j.cesionHasta = "fin de temporada";
  registrarMovimiento(c, "Cesión: " + j.nombre + " (" + destino.nombre + ")", coste, "ventas");
  JG.transferencias.push({ temporada: JG.temporada, dia: JG.dia, jugador: jugadorId, de: c.id, a: destino.id, coste, tipo: "cesion" });
  return { ok: true, msg: j.nombre + " cedido a " + destino.nombre + " (ingresas " + fmtM(coste) + " por la cesión)." };
}

export { aceptarOfertaCesion, cederJugadorNegociado };
