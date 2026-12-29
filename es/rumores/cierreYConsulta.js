// FASES 3-5 — rumores.js (5/5). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 5/5 de rumores: cierre de filtraciones, poda anual y consultas de texto para la UI.
// Procede del monolítico rumores.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - cerrarFiltracion: cierra la filtración al terminar la negociación y limpia pujas.
//   - rumoresFinTemporada: poda el histórico a 8 y purga efectos huérfanos.
//   - rumoresVivos: rumores no cerrados para la UI.
//   - estadoRumorTxt: texto legible del estado del rumor.
//   - fuenteTxt: texto legible de la fuente del rumor.
import { PERIODISTAS } from "../prensa/index.js";
import { rumoresInit } from "./estadoYFiabilidad.js";
import { purgarEfectosRumor } from "./evolucionYEfectos.js";
import { JG, clamp } from "../core/index.js";

function cerrarFiltracion(jugadorId, resultado) {
  const rumores = rumoresInit();
  for (const r of rumores) {
    if (r.jugadorId === jugadorId && r.tipo === "filtracion" && !["confirmado", "desmentido", "caducado", "cerrado"].includes(r.estado)) {
      if (resultado === "fichaje") {
        r.estado = "confirmado";
        r.evolucion.push({ dia: JG.dia, hito: "fichaje completado" });
      } else if (resultado === "rotas") {
        r.estado = "desmentido";
        r.evolucion.push({ dia: JG.dia, hito: "negociación rota" });
        // si era interesada (falsa), el periodista pierde credibilidad
        const p = PERIODISTAS.find(x => x.id === r.periodistaId);
        if (p && r.interesada) JG.prensa.periodistas[p.id].con = clamp(JG.prensa.periodistas[p.id].con - 5, 0, 100);
      } else {
        r.estado = "cerrado";
      }
    }
  }
  // Recalcular una sola vez: los rumores cerrados ya no deben
  // mantener efectos económicos sobre el jugador.
  purgarEfectosRumor({ jugadorId });

  // Retirar exclusivamente la puja de este jugador.
  if (JG.prensa._pujasAbiertas && JG.prensa._pujasAbiertas[jugadorId]) {
    delete JG.prensa._pujasAbiertas[jugadorId];
  }
  if (JG.prensa._pujaAbierta && JG.prensa._pujaAbierta.jugadorId === jugadorId) {
    JG.prensa._pujaAbierta = null;
  }
}

// ---------- fin de temporada: podar rumores (no acumular infinito) ----------

function rumoresFinTemporada() {
  if (!JG.prensa || !JG.prensa.rumores) return;
  // conservar solo los 8 más recientes como historial
  JG.prensa.rumores = JG.prensa.rumores.slice(-8).map(r => {
    if (!["confirmado", "desmentido", "reconciliado"].includes(r.estado)) {
      r.estado = "caducado";
      purgarEfectosRumor(r);   // v2.8 auditoría: sin efectos huérfanos
    }
    return r;
  });
  // seguridad extra: recalcular cualquier efecto residual sin rumor vivo
  for (const j of Object.values(JG.jugadores)) {
    if (j._precioEndurecido != null || j._extraSalario != null) {
      const vivo = JG.prensa.rumores.find(r => r.jugadorId === j.id &&
        !["confirmado", "desmentido", "caducado", "cerrado", "reconciliado"].includes(r.estado));
      if (!vivo) { j._precioEndurecido = null; j._extraSalario = null; }
    }
  }
}

// ---------- consultas para la UI ----------

function rumoresVivos() {
  return rumoresInit().filter(r => !["confirmado", "desmentido", "caducado", "cerrado", "reconciliado"].includes(r.estado));
}

function estadoRumorTxt(e) {
  return ({ rumor: "Rumor", negociacion: "Negociación", acuerdo: "Acuerdo próximo",
    confirmado: "Confirmado", desmentido: "Desmentido", caducado: "Caducado",
    cerrado: "Cerrado", reconciliado: "Reconciliado" })[e] || e;
}

function fuenteTxt(f) {
  return ({ periodista: "Periodista", representante: "Representante", club: "Club", desconocida: "Fuente desconocida" })[f] || f;
}

export { cerrarFiltracion, estadoRumorTxt, fuenteTxt, rumoresFinTemporada, rumoresVivos };
