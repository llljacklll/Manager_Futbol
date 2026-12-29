// FASES 3-5 — rumores.js (3/5). Conversión desde el monolítico
// con cortes en fronteras de declaración VALIDADAS POR PARSER. Paridad:
// tools/test_paridad_logica.js. El juego real carga los monolíticos.
// v15: cabecera de documentación
// Parte 3/5 de rumores: evolución diaria (caducidad, reconciliación, cadena rumor→negociación→acuerdo) y purga idempotente de efectos.
// Procede del monolítico rumores.js (misma lógica, paridad verificada por tests).
// Contenido clave:
//   - evolucionarRumores: evolución diaria: caducidad, apagado si el motivo desaparece, cadena de estados.
//   - purgarEfectosRumor: recalcula idempotentemente _precioEndurecido/_extraSalario desde los vivos.
//   - rumorFichajeReal: hook del motor: cierra como confirmado el rumor de un fichaje real.
import { PERIODISTAS, noticia } from "../prensa/index.js";
import { rumoresInit } from "./estadoYFiabilidad.js";
import { rumoresVivos } from "./cierreYConsulta.js";
import { JG, clamp, clubUsuario, moralPct } from "../core/index.js";
;

function evolucionarRumores() {
  const rumores = rumoresInit();
  for (const r of rumores) {
    if (["desmentido", "confirmado", "caducado", "cerrado", "reconciliado"].includes(r.estado)) continue;
    const edad = JG.dia - r.dia;

    // URGENCIA: caducar rumores viejos
    if (edad > r.urgencia) {
      r.estado = "caducado";
      purgarEfectosRumor(r);
      continue;
    }

    // el estado REAL sigue existiendo: si desaparece, el rumor se apaga
    const j = JG.jugadores[r.jugadorId];
    const c = JG.clubes[r.clubId];
    if (!j || !c) { r.estado = "caducado"; purgarEfectosRumor(r); continue; }
    let estadoReal = true;
    if (r.tipo === "descontento" && (j.moralPct != null ? j.moralPct : j.moral * 10) > 45) estadoReal = false;
    if (r.tipo === "sinminutos" && !(j.pj >= 5 && j.minutos / j.pj < 25)) estadoReal = false;
    if (r.tipo === "contrato" && j.contrato > 200) estadoReal = false;
    if (r.tipo === "economia" && c.dinero > 2) estadoReal = false;
    if (r.tipo === "canterano" && j.clubId !== JG.clubUsuario) estadoReal = false;
    if (r.tipo === "insistencia" && j.clubId !== JG.clubUsuario) estadoReal = false;
    if (!estadoReal) {
      // si el motivo real desapareció: puede reconciliarse (¡buena noticia!)
      if ((r.tipo === "descontento" || r.tipo === "sinminutos") && Math.random() < 0.5) {
        r.estado = "reconciliado";
        r.evolucion.push({ dia: JG.dia, hito: "reconciliación" });
        if (r.clubId === JG.clubUsuario) {
          JG.noticias.unshift(noticia("rumor", "Se apaga el rumor: " + j.nombre + " sonríe de nuevo",
            "La recuperación del estado anímico de " + j.nombre + " ha desactivado las especulaciones sobre su salida. " +
            "El jugador vuelve a entrenar con la mejor disposición.",
            { tono: "positivo", rumorId: r.id }));
        }
      } else {
        r.estado = "cerrado";
      }
      purgarEfectosRumor(r);
      continue;
    }

    // el rumor FALSO puede desmentirse solo (los hechos no lo respaldan)
    if (r.esFalso && edad >= 3 && Math.random() < 0.18 * (1 + edad / 10)) {
      r.estado = "desmentido";
      const p = PERIODISTAS.find(x => x.id === r.periodistaId);
      JG.noticias.unshift(noticia("rumor", "DESMENTIDO | " + j.nombre + " no sale del " + c.nombre,
        "El rumor publicado por " + (p ? p.nombre : "la prensa") + " ha quedado desmentido: " +
        "no hay ninguna negociación en curso. " + (p && p.profesionalidad < 50 ? "El medio recula sin dar explicaciones." : "Las fuentes iniciales no eran fiables."),
        { tono: "neutral", rumorId: r.id, periodista: r.periodistaId }));
      JG.noticias = JG.noticias.slice(0, 120);
      // el periodista poco fiable pierde credibilidad ante sus colegas
      if (p) JG.prensa.periodistas[p.id].con = clamp(JG.prensa.periodistas[p.id].con - 4, 0, 100);
      purgarEfectosRumor(r);
      continue;
    }

    // cadena de EVOLUCIÓN real (solo rumores VERDADEROS con credibilidad)
    if (!r.esFalso && r.credibilidad >= 45 && edad >= 2) {
      if (r.estado === "rumor" && Math.random() < 0.10) {
        r.estado = "negociacion";
        r.evolucion.push({ dia: JG.dia, hito: "interés formal" });
        // CONSECUENCIA REAL: el club vendedor endurece — recalculado desde
        // los rumores vivos (idempotente: no se apila en cada evaluación)
        if (r.tipo === "descontento" || r.tipo === "contrato") {
          purgarEfectosRumor(r);
        }
      } else if (r.estado === "negociacion" && Math.random() < 0.06) {
        r.estado = "acuerdo";
        r.evolucion.push({ dia: JG.dia, hito: "acuerdo próximo" });
      }
      // de "acuerdo" a "confirmado" NO llega el rumor: lo confirma un
      // FICHAJE REAL del motor (hookFichaje) — regla de oro de la v2.8
    }
  }
}

// v2.8 auditoría: al cerrarse un rumor (confirmado/desmentido/caducado/
// cerrado/reconciliado) se purgan sus consecuencias económicas para que no
// sigan aplicando sobre negociaciones futuras (precio/salario del jugador).
// Los multiplicadores se recalculan desde los rumores VIVOS del jugador.

function purgarEfectosRumor(rumor) {
  const j = JG.jugadores[rumor.jugadorId];
  if (!j) return;
  const vivos = rumoresVivos().filter(x => x.jugadorId === rumor.jugadorId);
  // recalcular desde cero con los rumores que SIGUEN vivos
  let precio = 1, extra = 0;
  for (const v of vivos) {
    if (v.estado === "negociacion" || v.estado === "acuerdo") {
      if (v.tipo === "descontento" || v.tipo === "contrato") precio *= 1.12;
    }
    if (v.tipo === "filtracion") {
      if (v.interesada && v.esFalso) {
        precio *= 1.05;
        extra += 0.05;
      } else {
        precio *= 1.15;
        extra += 0.15;
      }
    }
  }
  j._precioEndurecido = precio > 1 ? precio : null;
  j._extraSalario = extra > 0 ? extra : null;
}

// hook: cuando el motor ejecuta un fichaje real, cierra el rumor asociado

function rumorFichajeReal(jugadorId) {
  const rumores = rumoresInit();
  for (const r of rumores) {
    if (r.jugadorId === jugadorId && !["confirmado", "desmentido", "caducado", "cerrado", "reconciliado"].includes(r.estado)) {
      r.estado = "confirmado";
      r.evolucion.push({ dia: JG.dia, hito: "fichaje real" });
      purgarEfectosRumor(r);
    }
  }
}

// ---------- RESPUESTA del entrenador a un rumor (5 opciones) ----------
// efectos en credibilidad del rumor + memoria del periodista + moral del jugador

export { evolucionarRumores, purgarEfectosRumor, rumorFichajeReal };
