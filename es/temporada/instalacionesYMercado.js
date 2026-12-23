// FASES 3-5 — engine2.js (6/19). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Módulo 6/19 de temporada: definiciones de instalaciones, costes/duración de obras, mejoras y arranque del mercado de libres.
// Procede del monolítico engine2.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - costeMejora: coste de subir un nivel de instalación (crecimiento exponencial).
//   - diasObra: duración de la obra según nivel actual.
//   - factorNivelDinero: factor de precios por nivel de categoría del club.
//   - mejorarInstalacion: inicia una obra validando duplicado, máximo, coste y caja.
//   - avanzarObras: descuenta días de obras y aplica niveles terminados (estadio +5000 localidades).
//   - jugadoresLibres: agentes libres de 16-38 años.
//   - presupuestoDisponible: min(presupuestoFichajes, dinero).
//   - enVentanaFichajes: true en ventanas de agosto (días ≤30) y enero (180-225).
import { diasCooldown, negDe, negEnCooldown, negociarConClub, negociarLibre, sueldoPide } from "../fichajes/index.js";
import { DIAS_ANIO, JG, clubUsuario, disponible, fmtM, nuevoJugador } from "../core/index.js";
import { INSTALACIONES_DEF, margenSalarial, registrarMovimiento } from "./economiaDiariaYEventos.js";
import { ejecutarTraspaso, traspasoLibre } from "./traspasos.js";
import { LIBRES_2026 } from "../datos/index.js";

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
          JG.noticias.unshift({ dia: JG.dia, temporada: JG.temporada, titulo: "Obra terminada", texto: INSTALACIONES_DEF[o.tipo].nombre + " ha alcanzado el nivel " + o.nivelFinal + "." });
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
    if (sueldoOfrecido > margenSalarial(comprador)) {
      return { ok: false, msg: "No cabe en el presupuesto salarial: margen " + fmtM(margenSalarial(comprador)) + "/año." };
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

export { avanzarObras, costeMejora, diasObra, enVentanaFichajes, factorNivelDinero, generarLibresIniciales, jugadoresLibres, mejorarInstalacion, negCooldownMsg, ofertaUsuarioAJugador, presupuestoDisponible, valorReal };
